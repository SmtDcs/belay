// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "openzeppelin-contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "openzeppelin-contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "openzeppelin-contracts/utils/ReentrancyGuard.sol";
import {Math} from "openzeppelin-contracts/utils/math/Math.sol";
import {IPool, IAaveOracle} from "./interfaces/IAaveV3.sol";

/// @title Belay
/// @notice Pre-liquidation rescue market for Aave V3 borrowers.
/// A borrower registers a rule (trigger HF, target HF, bonus range) and grants a limited aToken approval.
/// When the borrower's health factor falls below the trigger, any keeper can repay part of the borrower's
/// variable debt and receive the equivalent collateral (as aTokens) plus a bonus that grows linearly from
/// `minBonus` at the trigger to `maxBonus` at HF = 1.00. The rescue stops at the target HF, so the position
/// stays open and the borrower pays 0.5-2% instead of Aave's liquidation penalty.
/// @dev Zero custody: no user funds stay in this contract after a call. No admin, no upgrade, no pause.
contract Belay is ReentrancyGuard {
    using SafeERC20 for IERC20;

    struct Rule {
        address collateral;
        address debt;
        uint16 triggerHFBps;
        uint16 targetHFBps;
        uint16 minBonusBps;
        uint16 maxBonusBps;
        uint128 maxSeizePerRescue;
        bool active;
    }

    struct Quote {
        bool rescuable;
        uint256 healthFactor;
        uint256 bonusBps;
        uint256 maxRepay;
        uint256 keeperCollateralOut;
        uint256 protocolFee;
    }

    uint256 internal constant BPS = 10_000;
    uint256 internal constant WAD = 1e18;
    string public constant PROTOCOL = "Belay";
    /// @notice HF floor of the bonus curve (1.00).
    uint256 public constant FLOOR_HF_BPS = 10_000;
    /// @notice Tolerance above the target HF accepted after a rescue (rounding, interest).
    uint256 public constant HF_TOLERANCE_BPS = 100;
    /// @notice Smallest repayment worth a rescue, in Aave base currency (USD, 8 decimals): $0.05.
    uint256 public constant MIN_REPAY_BASE = 5e6;
    /// @notice Hard cap on any bonus (10%).
    uint256 public constant MAX_BONUS_CAP_BPS = 1_000;
    /// @notice The repay size aims this far below the target HF, so Aave's integer rounding of the
    /// weighted liquidation threshold never pushes a rescue above the target band.
    uint256 public constant TARGET_AIM_BUFFER_BPS = 25;

    IPool public immutable POOL;
    IAaveOracle public immutable ORACLE;
    address public immutable TREASURY;
    /// @notice Share of the keeper bonus that goes to the treasury, in bps of the bonus.
    uint256 public immutable PROTOCOL_FEE_BPS;

    mapping(address user => Rule) internal _rules;

    event Registered(
        address indexed user,
        address collateral,
        address debt,
        uint16 triggerHFBps,
        uint16 targetHFBps,
        uint16 minBonusBps,
        uint16 maxBonusBps,
        uint128 maxSeizePerRescue
    );
    event Unregistered(address indexed user);
    event Rescued(
        address indexed user,
        address indexed keeper,
        uint256 repaid,
        uint256 seized,
        uint256 keeperCollateralOut,
        uint256 protocolFee,
        uint256 bonusBps,
        uint256 hfBefore,
        uint256 hfAfter
    );

    error InvalidParams();
    error EModeNotSupported();
    error NoActiveRule();
    error NotRescuable();
    error RepayTooSmall();
    error Slippage();
    error HealthNotImproved();
    error OverRescued();
    error SeizeCapExceeded();
    error PartialRescueInDeadZone();

    constructor(IPool pool, IAaveOracle oracle, address treasury, uint256 protocolFeeBps) {
        if (address(pool) == address(0) || address(oracle) == address(0) || treasury == address(0)) {
            revert InvalidParams();
        }
        if (protocolFeeBps > 5_000) revert InvalidParams();
        POOL = pool;
        ORACLE = oracle;
        TREASURY = treasury;
        PROTOCOL_FEE_BPS = protocolFeeBps;
    }

    // ------------------------------------------------------------------ borrower

    /// @notice Register or replace the caller's rescue rule. The caller must also approve this contract
    /// on the collateral's aToken (limited amount recommended).
    function register(
        address collateral,
        address debt,
        uint16 triggerHFBps,
        uint16 targetHFBps,
        uint16 minBonusBps,
        uint16 maxBonusBps,
        uint128 maxSeizePerRescue
    ) external {
        if (collateral == debt || collateral == address(0) || debt == address(0)) revert InvalidParams();
        if (!(triggerHFBps > FLOOR_HF_BPS && targetHFBps >= triggerHFBps + 2 * HF_TOLERANCE_BPS)) {
            revert InvalidParams();
        }
        if (minBonusBps > maxBonusBps || maxBonusBps > MAX_BONUS_CAP_BPS) revert InvalidParams();
        if (maxSeizePerRescue == 0) revert InvalidParams();
        // A rescue must always improve health: (1 + maxBonus) * LT_col < 1.
        uint256 ltCol = _liquidationThresholdBps(collateral);
        if (ltCol == 0 || (BPS + maxBonusBps) * ltCol >= BPS * BPS) revert InvalidParams();
        if (POOL.getUserEMode(msg.sender) != 0) revert EModeNotSupported();
        // Both reserves must exist on Aave.
        if (_aToken(collateral) == address(0) || _variableDebtToken(debt) == address(0)) revert InvalidParams();

        _rules[msg.sender] = Rule({
            collateral: collateral,
            debt: debt,
            triggerHFBps: triggerHFBps,
            targetHFBps: targetHFBps,
            minBonusBps: minBonusBps,
            maxBonusBps: maxBonusBps,
            maxSeizePerRescue: maxSeizePerRescue,
            active: true
        });
        emit Registered(
            msg.sender, collateral, debt, triggerHFBps, targetHFBps, minBonusBps, maxBonusBps, maxSeizePerRescue
        );
    }

    /// @notice Disable the caller's rule. Revoking the aToken approval is done on the aToken itself.
    function unregister() external {
        if (!_rules[msg.sender].active) revert NoActiveRule();
        delete _rules[msg.sender];
        emit Unregistered(msg.sender);
    }

    function getRule(address user) external view returns (Rule memory) {
        return _rules[user];
    }

    // ------------------------------------------------------------------ keeper

    /// @notice Current rescue terms for `user`. `maxRepay` is already capped by debt, target HF,
    /// aToken balance, remaining approval and `maxSeizePerRescue`.
    function quote(address user) public view returns (Quote memory q) {
        Rule memory r = _rules[user];
        (uint256 collBase, uint256 debtBase,, uint256 ltW,, uint256 hf) = POOL.getUserAccountData(user);
        q.healthFactor = hf;
        if (!r.active || debtBase == 0) return q;
        if (!_eligible(user, r)) return q;
        if (hf >= uint256(r.triggerHFBps) * 1e14) return q;

        uint256 ltCol = _liquidationThresholdBps(r.collateral);
        uint256 bonus = _bonusBps(r, hf);
        // health must improve: HF > (1 + b) * LT_col
        if (hf * BPS * BPS <= (BPS + bonus) * ltCol * WAD) return q;

        uint256 repayBase = _maxRepayBase(r, collBase, debtBase, ltW, ltCol, bonus);
        uint256 debtPrice = ORACLE.getAssetPrice(r.debt);
        uint256 collPrice = ORACLE.getAssetPrice(r.collateral);
        if (debtPrice == 0 || collPrice == 0) return q;

        uint256 debtUnit = 10 ** _decimals(r.debt);
        uint256 collUnit = 10 ** _decimals(r.collateral);
        uint256 maxRepay = Math.mulDiv(repayBase, debtUnit, debtPrice);
        uint256 debtBal = IERC20(_variableDebtToken(r.debt)).balanceOf(user);
        if (maxRepay > debtBal) maxRepay = debtBal;

        // cap by collateral that can actually be taken
        address aToken = _aToken(r.collateral);
        uint256 seizable = Math.min(
            IERC20(aToken).balanceOf(user),
            Math.min(IERC20(aToken).allowance(user, address(this)), uint256(r.maxSeizePerRescue))
        );
        uint256 seize = _seizeFor(maxRepay, bonus, debtPrice, collPrice, debtUnit, collUnit);
        if (seize > seizable) {
            // scale repay down to what the seizable collateral covers; rounding can leave `seize` a few
            // wei above `seizable`, so step down until it fits
            maxRepay = Math.mulDiv(maxRepay, seizable, seize);
            seize = _seizeFor(maxRepay, bonus, debtPrice, collPrice, debtUnit, collUnit);
            for (uint256 i = 0; i < 4 && seize > seizable && maxRepay > 0; ++i) {
                maxRepay -= 1;
                seize = _seizeFor(maxRepay, bonus, debtPrice, collPrice, debtUnit, collUnit);
            }
            if (seize > seizable) return q;
        }
        uint256 repayB = Math.mulDiv(maxRepay, debtPrice, debtUnit);
        if (repayB < MIN_REPAY_BASE) return q;
        // the borrower must end with HF >= 1.00 or Aave rejects the aToken transfer
        if (repayB < debtBase) {
            uint256 weighted = collBase * ltW;
            uint256 lost = Math.mulDiv(seize, collPrice, collUnit) * ltCol;
            if (lost >= weighted || weighted - lost < (debtBase - repayB) * FLOOR_HF_BPS) return q;
        }

        uint256 fee = _feeFor(maxRepay, bonus, debtPrice, collPrice, debtUnit, collUnit);
        q.rescuable = true;
        q.bonusBps = bonus;
        q.maxRepay = maxRepay;
        q.protocolFee = fee;
        q.keeperCollateralOut = seize - fee;
    }

    /// @notice Repay up to `repayAmount` of `user`'s variable debt and receive collateral aTokens plus bonus.
    /// @param minCollateralOut minimum aTokens the keeper must receive (net of protocol fee).
    function rescue(address user, uint256 repayAmount, uint256 minCollateralOut)
        external
        nonReentrant
        returns (uint256 repaid, uint256 keeperCollateralOut)
    {
        Rule memory r = _rules[user];
        if (!r.active) revert NoActiveRule();
        Quote memory q = quote(user);
        if (!q.rescuable) revert NotRescuable();
        uint256 hfBefore = q.healthFactor;

        uint256 amount = Math.min(repayAmount, q.maxRepay);

        IERC20 debtToken = IERC20(r.debt);
        debtToken.safeTransferFrom(msg.sender, address(this), amount);
        debtToken.forceApprove(address(POOL), amount);
        repaid = POOL.repay(r.debt, amount, 2, user);
        debtToken.forceApprove(address(POOL), 0);
        if (repaid < amount) debtToken.safeTransfer(msg.sender, amount - repaid);

        uint256 debtPrice = ORACLE.getAssetPrice(r.debt);
        if (Math.mulDiv(repaid, debtPrice, 10 ** _decimals(r.debt)) < MIN_REPAY_BASE) revert RepayTooSmall();

        // collateral is computed from what Aave actually repaid, never from the keeper's input
        uint256 collPrice = ORACLE.getAssetPrice(r.collateral);
        uint256 debtUnit = 10 ** _decimals(r.debt);
        uint256 collUnit = 10 ** _decimals(r.collateral);
        uint256 seized = _seizeFor(repaid, q.bonusBps, debtPrice, collPrice, debtUnit, collUnit);
        if (seized > r.maxSeizePerRescue) revert SeizeCapExceeded();
        uint256 fee = _feeFor(repaid, q.bonusBps, debtPrice, collPrice, debtUnit, collUnit);

        IERC20 aToken = IERC20(_aToken(r.collateral));
        // single pull from the borrower: Aave validates the borrower's HF once (must stay >= 1)
        aToken.safeTransferFrom(user, address(this), seized);
        // this contract never borrows, so outgoing transfers skip Aave's HF validation
        if (fee > 0) aToken.safeTransfer(TREASURY, fee);
        keeperCollateralOut = aToken.balanceOf(address(this)); // sweep: absorbs aToken scaled-balance rounding
        if (keeperCollateralOut < minCollateralOut) revert Slippage();
        aToken.safeTransfer(msg.sender, keeperCollateralOut);

        (,,,,, uint256 hfAfter) = POOL.getUserAccountData(user);
        if (hfAfter <= hfBefore) revert HealthNotImproved();
        if (hfAfter != type(uint256).max && hfAfter > (uint256(r.targetHFBps) + HF_TOLERANCE_BPS) * 1e14) {
            revert OverRescued();
        }
        // a voluntary partial rescue may not park the borrower just above the trigger (griefing):
        // either stay rescuable (below the trigger) or reach the target band
        if (
            repaid < q.maxRepay && hfAfter >= uint256(r.triggerHFBps) * 1e14
                && hfAfter < (uint256(r.targetHFBps) - HF_TOLERANCE_BPS) * 1e14
        ) revert PartialRescueInDeadZone();

        emit Rescued(user, msg.sender, repaid, seized, keeperCollateralOut, fee, q.bonusBps, hfBefore, hfAfter);
    }

    // ------------------------------------------------------------------ internals

    /// @dev Bonus grows linearly from minBonus at the trigger to maxBonus at the floor (HF 1.00).
    function _bonusBps(Rule memory r, uint256 hf) internal pure returns (uint256) {
        uint256 trigger = uint256(r.triggerHFBps) * 1e14;
        uint256 floor = FLOOR_HF_BPS * 1e14;
        if (hf <= floor) return r.maxBonusBps;
        if (hf >= trigger) return r.minBonusBps;
        uint256 span = uint256(r.maxBonusBps) - r.minBonusBps;
        return r.minBonusBps + Math.mulDiv(span, trigger - hf, trigger - floor);
    }

    /// @dev Repayment (base currency) that brings HF to the target:
    /// x* = (Ht*D - C*LT_w) / (Ht - (1+b)*LT_col). Values in bps where needed.
    /// While HF > (1+b)*LT_col this is always < D, so a rescue never fully closes the debt.
    function _maxRepayBase(
        Rule memory r,
        uint256 collBase,
        uint256 debtBase,
        uint256 ltW,
        uint256 ltCol,
        uint256 bonus
    ) internal pure returns (uint256) {
        uint256 ht = uint256(r.targetHFBps) - TARGET_AIM_BUFFER_BPS; // bps
        uint256 num1 = ht * debtBase; // bps * base
        uint256 num2 = collBase * ltW; // base * bps
        if (num1 <= num2) return 0;
        uint256 k = Math.mulDiv(BPS + bonus, ltCol, BPS); // (1+b)*LT_col in bps
        if (ht <= k) return debtBase;
        uint256 x = (num1 - num2) / (ht - k);
        return x >= debtBase ? debtBase : x;
    }

    /// @dev Collateral (token units) worth `repaid` debt plus the full bonus, rounded down.
    function _seizeFor(
        uint256 repaid,
        uint256 bonus,
        uint256 debtPrice,
        uint256 collPrice,
        uint256 debtUnit,
        uint256 collUnit
    ) internal pure returns (uint256) {
        uint256 valueBase = Math.mulDiv(repaid, debtPrice, debtUnit);
        uint256 withBonus = Math.mulDiv(valueBase, BPS + bonus, BPS);
        return Math.mulDiv(withBonus, collUnit, collPrice);
    }

    /// @dev Treasury share of the bonus, in collateral token units, rounded down.
    function _feeFor(
        uint256 repaid,
        uint256 bonus,
        uint256 debtPrice,
        uint256 collPrice,
        uint256 debtUnit,
        uint256 collUnit
    ) internal view returns (uint256) {
        uint256 valueBase = Math.mulDiv(repaid, debtPrice, debtUnit);
        uint256 bonusBase = Math.mulDiv(valueBase, bonus * PROTOCOL_FEE_BPS, BPS * BPS);
        return Math.mulDiv(bonusBase, collUnit, collPrice);
    }

    function _eligible(address user, Rule memory r) internal view returns (bool) {
        if (POOL.getUserEMode(user) != 0) return false;
        // collateral must be enabled as collateral for the user
        uint256 id = POOL.getReserveData(r.collateral).id;
        uint256 cfg = POOL.getUserConfiguration(user).data;
        return (cfg >> (id * 2 + 1)) & 1 == 1;
    }

    function _liquidationThresholdBps(address asset) internal view returns (uint256) {
        return (POOL.getConfiguration(asset).data >> 16) & 0xFFFF;
    }

    function _decimals(address asset) internal view returns (uint256) {
        return (POOL.getConfiguration(asset).data >> 48) & 0xFF;
    }

    function _aToken(address asset) internal view returns (address) {
        return POOL.getReserveData(asset).aTokenAddress;
    }

    function _variableDebtToken(address asset) internal view returns (address) {
        return POOL.getReserveData(asset).variableDebtTokenAddress;
    }
}
