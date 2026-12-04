// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "openzeppelin-contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "openzeppelin-contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "openzeppelin-contracts/utils/ReentrancyGuard.sol";
import {Math} from "openzeppelin-contracts/utils/math/Math.sol";
import {RescueBid} from "./RescueBid.sol";
import {IPool, IFlashLoanSimpleReceiver} from "./interfaces/IAaveV3.sol";
import {ILBFactory, ILBPair, ILBRouter} from "./interfaces/ILFJ.sol";

/// @title FlashRescue
/// @notice Zero-capital keeper execution wrapper for RescueBid using Aave V3 flashLoanSimple
/// and Avalanche-native LFJ V2.2 Liquidity Book swaps in one atomic transaction.
/// @dev Immutable, no admin, no upgradeability, zero custody after every call.
contract FlashRescue is IFlashLoanSimpleReceiver, ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint256 internal constant BPS = 10_000;

    IPool public immutable POOL;
    RescueBid public immutable RESCUE_BID;
    ILBRouter public immutable LB_ROUTER;
    ILBFactory public immutable LB_FACTORY;

    address internal _inFlightUser;
    uint256 internal _lastRepaid;
    uint256 internal _lastCollateralSold;
    uint256 internal _lastDebtOut;
    uint256 internal _lastPremium;

    event FlashRescued(
        address indexed keeper,
        address indexed user,
        uint256 borrowed,
        uint256 repaid,
        uint256 collateralSold,
        uint256 debtOut,
        uint256 premium,
        uint256 profit
    );

    error InvalidParams();
    error NotRescuable();
    error UnauthorizedCallback();
    error InvalidInitiator();
    error UnexpectedAsset();
    error NoCollateralReceived();
    error Unprofitable();

    constructor(IPool pool, RescueBid rescueBid, ILBRouter lbRouter) {
        if (address(pool) == address(0) || address(rescueBid) == address(0) || address(lbRouter) == address(0)) {
            revert InvalidParams();
        }
        ILBFactory factory = lbRouter.getFactory();
        if (address(factory) == address(0)) revert InvalidParams();

        POOL = pool;
        RESCUE_BID = rescueBid;
        LB_ROUTER = lbRouter;
        LB_FACTORY = factory;
    }

    /// @notice Execute a zero-capital rescue for `user` via Aave V3 flashLoanSimple + LFJ V2.2.
    /// @param user Borrower address registered on RescueBid.
    /// @param maxRepayAmount Optional cap on borrowed debt; pass 0 to rescue full `quote(user).maxRepay`.
    /// @param binStep LFJ V2.2 Liquidity Book bin step for the `(collateral, debt)` pool.
    /// @param minProfit Minimum net debt token profit transferred to `msg.sender`.
    function flashRescue(address user, uint256 maxRepayAmount, uint16 binStep, uint256 minProfit)
        external
        nonReentrant
        returns (uint256 profit)
    {
        RescueBid.Rule memory r = RESCUE_BID.getRule(user);
        RescueBid.Quote memory q = RESCUE_BID.quote(user);
        if (!r.active || !q.rescuable) revert NotRescuable();

        uint256 borrow = (maxRepayAmount == 0 || maxRepayAmount > q.maxRepay) ? q.maxRepay : maxRepayAmount;
        if (borrow == 0) revert InvalidParams();

        _inFlightUser = user;
        POOL.flashLoanSimple(address(this), r.debt, borrow, abi.encode(user, binStep, minProfit), 0);
        _inFlightUser = address(0);

        IERC20(r.debt).forceApprove(address(POOL), 0);

        profit = IERC20(r.debt).balanceOf(address(this));
        if (profit > 0) IERC20(r.debt).safeTransfer(msg.sender, profit);

        uint256 collDust = IERC20(r.collateral).balanceOf(address(this));
        if (collDust > 0) IERC20(r.collateral).safeTransfer(msg.sender, collDust);

        address aToken = POOL.getReserveData(r.collateral).aTokenAddress;
        if (aToken != address(0)) {
            uint256 aDust = IERC20(aToken).balanceOf(address(this));
            if (aDust > 0) IERC20(aToken).safeTransfer(msg.sender, aDust);
        }

        emit FlashRescued(
            msg.sender, user, borrow, _lastRepaid, _lastCollateralSold, _lastDebtOut, _lastPremium, profit
        );

        _lastRepaid = 0;
        _lastCollateralSold = 0;
        _lastDebtOut = 0;
        _lastPremium = 0;
    }

    /// @inheritdoc IFlashLoanSimpleReceiver
    function executeOperation(address asset, uint256 amount, uint256 premium, address initiator, bytes calldata params)
        external
        override
        returns (bool)
    {
        if (msg.sender != address(POOL)) revert UnauthorizedCallback();
        if (initiator != address(this)) revert InvalidInitiator();

        address inFlight = _inFlightUser;
        if (inFlight == address(0)) revert UnauthorizedCallback();

        (address user, uint16 binStep, uint256 minProfit) = abi.decode(params, (address, uint16, uint256));
        if (user != inFlight) revert UnauthorizedCallback();

        RescueBid.Rule memory r = RESCUE_BID.getRule(user);
        if (asset != r.debt) revert UnexpectedAsset();

        // RescueBid transfers its entire aToken balance back and refunds any unspent debt.
        // We pass minCollateralOut = 0 because profitability is strictly enforced after the LFJ swap.
        IERC20(r.debt).forceApprove(address(RESCUE_BID), amount);
        (uint256 repaid,) = RESCUE_BID.rescue(user, amount, 0);
        IERC20(r.debt).forceApprove(address(RESCUE_BID), 0);

        POOL.withdraw(r.collateral, type(uint256).max, address(this));
        uint256 collBal = IERC20(r.collateral).balanceOf(address(this));
        if (collBal == 0) revert NoCollateralReceived();

        uint256 need = amount + premium + minProfit;
        uint256 have = IERC20(r.debt).balanceOf(address(this));
        uint256 amountOutMin = need > have ? need - have : 0;

        uint256[] memory pairBinSteps = new uint256[](1);
        pairBinSteps[0] = binStep;
        ILBRouter.Version[] memory versions = new ILBRouter.Version[](1);
        versions[0] = ILBRouter.Version.V2_2;
        IERC20[] memory tokenPath = new IERC20[](2);
        tokenPath[0] = IERC20(r.collateral);
        tokenPath[1] = IERC20(r.debt);

        IERC20(r.collateral).forceApprove(address(LB_ROUTER), collBal);
        uint256 debtOut = LB_ROUTER.swapExactTokensForTokens(
            collBal,
            amountOutMin,
            ILBRouter.Path({pairBinSteps: pairBinSteps, versions: versions, tokenPath: tokenPath}),
            address(this),
            block.timestamp
        );
        IERC20(r.collateral).forceApprove(address(LB_ROUTER), 0);

        if (IERC20(r.debt).balanceOf(address(this)) < need) revert Unprofitable();

        _lastRepaid = repaid;
        _lastCollateralSold = collBal;
        _lastDebtOut = debtOut;
        _lastPremium = premium;

        IERC20(r.debt).forceApprove(address(POOL), amount + premium);
        return true;
    }

    /// @notice Off-chain preview of a zero-capital flash rescue via LFJ V2.2. Never reverts for missing pools or unrescuable rules.
    function previewFlashRescue(address user, uint256 maxRepayAmount, uint16 binStep)
        external
        view
        returns (bool ok, uint256 borrow, uint256 collOut, uint256 swapOut, uint256 premium, int256 profit)
    {
        RescueBid.Rule memory r = RESCUE_BID.getRule(user);
        RescueBid.Quote memory q = RESCUE_BID.quote(user);
        if (!r.active || !q.rescuable) return (false, 0, 0, 0, 0, 0);

        borrow = (maxRepayAmount == 0 || maxRepayAmount > q.maxRepay) ? q.maxRepay : maxRepayAmount;
        if (borrow == 0) return (false, 0, 0, 0, 0, 0);

        collOut = borrow == q.maxRepay ? q.keeperCollateralOut : Math.mulDiv(q.keeperCollateralOut, borrow, q.maxRepay);

        ILBFactory.LBPairInformation memory info =
            LB_FACTORY.getLBPairInformation(IERC20(r.collateral), IERC20(r.debt), binStep);
        if (address(info.LBPair) == address(0) || collOut == 0 || collOut > type(uint128).max) {
            return (false, borrow, collOut, 0, 0, 0);
        }

        // Verify Aave reserves are active, unpaused, flash-loan enabled, and have sufficient liquidity
        if (!_reserveReady(r.debt, borrow, true) || !_reserveReady(r.collateral, collOut, false)) {
            return (false, borrow, collOut, 0, 0, 0);
        }

        uint256 premBps = POOL.FLASHLOAN_PREMIUM_TOTAL();
        premium = Math.mulDiv(borrow, premBps, BPS, Math.Rounding.Ceil);

        bool swapForY = (r.debt == address(info.LBPair.getTokenY()));
        try LB_ROUTER.getSwapOut(info.LBPair, uint128(collOut), swapForY) returns (
            uint128 amountInLeft, uint128 out, uint128
        ) {
            swapOut = out;
            profit = int256(uint256(out)) - int256(borrow + premium);
            ok = (amountInLeft == 0 && profit >= 0);
        } catch {
            return (false, borrow, collOut, 0, premium, 0);
        }
    }

    function _reserveReady(address asset, uint256 needed, bool requireFlashLoan) internal view returns (bool) {
        IPool.ReserveData memory data = POOL.getReserveData(asset);
        uint256 cfg = data.configuration.data;
        bool isActive = ((cfg >> 56) & 1) == 1;
        bool isFrozen = ((cfg >> 57) & 1) == 1;
        bool isPaused = ((cfg >> 60) & 1) == 1;
        bool flashEnabled = ((cfg >> 63) & 1) == 1;
        if (!isActive || isPaused) return false;
        if (requireFlashLoan && (isFrozen || !flashEnabled)) return false;
        return data.aTokenAddress != address(0) && IERC20(asset).balanceOf(data.aTokenAddress) >= needed;
    }
}
