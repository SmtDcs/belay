// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test, console2} from "forge-std/Test.sol";
import {IERC20} from "openzeppelin-contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "openzeppelin-contracts/token/ERC20/utils/SafeERC20.sol";
import {RescueBid} from "../src/RescueBid.sol";
import {IPool, IAaveOracle, IWAVAX, IFlashLoanSimpleReceiver} from "../src/interfaces/IAaveV3.sol";
import {ILBFactory, ILBPair, ILBRouter} from "../src/interfaces/ILFJ.sol";
import {FujiAddresses as A} from "./FujiAddresses.sol";

/// @notice Minimal spike receiver proving zero-capital flash rescue works end-to-end on Fuji fork
/// using live Aave V3 flashLoanSimple + live RescueBid + newly created LFJ V2.2 binStep=25 pool.
contract SpikeFlashReceiver is IFlashLoanSimpleReceiver {
    using SafeERC20 for IERC20;

    IPool public immutable POOL;
    RescueBid public immutable RESCUE_BID;
    ILBRouter public immutable LB_ROUTER;

    constructor(IPool pool, RescueBid rescueBid, ILBRouter lbRouter) {
        POOL = pool;
        RESCUE_BID = rescueBid;
        LB_ROUTER = lbRouter;
    }

    function run(address user, uint16 binStep) external returns (uint256 profit) {
        RescueBid.Rule memory r = RESCUE_BID.getRule(user);
        RescueBid.Quote memory q = RESCUE_BID.quote(user);
        require(r.active && q.rescuable, "not rescuable");
        POOL.flashLoanSimple(address(this), r.debt, q.maxRepay, abi.encode(user, binStep), 0);
        profit = IERC20(r.debt).balanceOf(address(this));
        IERC20(r.debt).safeTransfer(msg.sender, profit);
    }

    function executeOperation(address asset, uint256 amount, uint256 premium, address initiator, bytes calldata params)
        external
        override
        returns (bool)
    {
        require(msg.sender == address(POOL), "not pool");
        require(initiator == address(this), "bad initiator");
        (address user, uint16 binStep) = abi.decode(params, (address, uint16));
        RescueBid.Rule memory r = RESCUE_BID.getRule(user);
        require(asset == r.debt, "bad asset");

        IERC20(r.debt).forceApprove(address(RESCUE_BID), amount);
        RESCUE_BID.rescue(user, amount, 0);
        IERC20(r.debt).forceApprove(address(RESCUE_BID), 0);

        POOL.withdraw(r.collateral, type(uint256).max, address(this));
        uint256 collBal = IERC20(r.collateral).balanceOf(address(this));
        require(collBal > 0, "no collateral");

        uint256 need = amount + premium;
        uint256 have = IERC20(r.debt).balanceOf(address(this));
        uint256 minOut = need > have ? need - have : 0;

        uint256[] memory steps = new uint256[](1);
        steps[0] = binStep;
        ILBRouter.Version[] memory versions = new ILBRouter.Version[](1);
        versions[0] = ILBRouter.Version.V2_2;
        IERC20[] memory tokenPath = new IERC20[](2);
        tokenPath[0] = IERC20(r.collateral);
        tokenPath[1] = IERC20(r.debt);

        IERC20(r.collateral).forceApprove(address(LB_ROUTER), collBal);
        LB_ROUTER.swapExactTokensForTokens(
            collBal, minOut, ILBRouter.Path({pairBinSteps: steps, versions: versions, tokenPath: tokenPath}), address(this), block.timestamp
        );
        IERC20(r.collateral).forceApprove(address(LB_ROUTER), 0);

        require(IERC20(r.debt).balanceOf(address(this)) >= need, "unprofitable");
        IERC20(r.debt).forceApprove(address(POOL), need);
        return true;
    }
}

/// @notice Gate F0 spike test on pinned Fuji fork (block 62091300).
contract FlashRescueSpikeTest is Test {
    IPool pool = IPool(A.POOL);
    IAaveOracle oracle = IAaveOracle(A.ORACLE);
    RescueBid rescueBid = RescueBid(A.RESCUE_BID);
    ILBFactory lbFactory = ILBFactory(A.LB_FACTORY);
    ILBRouter lbRouter = ILBRouter(A.LB_ROUTER);
    IERC20 usdc = IERC20(A.USDC);
    IERC20 wavax = IERC20(A.WAVAX);
    IERC20 aWavax = IERC20(A.A_WAVAX);

    address lp = makeAddr("lp");
    address borrower = makeAddr("borrower");
    address keeper = makeAddr("keeper");

    // Oracle WAVAX price at block 62091300 is $6.1150 -> 1.0025^(8398949 - 2^23) = 1e12 / 6.1152
    uint24 constant ACTIVE_ID = 8_398_949;
    uint16 constant BIN_STEP = 25;

    function setUp() public {
        vm.createSelectFork(vm.rpcUrl("fuji"), A.FLASH_FORK_BLOCK);
    }

    function _createAndSeedPair() internal returns (ILBPair pair) {
        pair = lbFactory.createLBPair(usdc, wavax, ACTIVE_ID, BIN_STEP);
        assertEq(address(pair.getTokenX()), A.USDC, "tokenX must be Circle USDC");
        assertEq(address(pair.getTokenY()), A.WAVAX, "tokenY must be WAVAX");

        // Fund LP with 20 Circle USDC (via Aave borrow from excess collateral) and 0.2 WAVAX
        vm.deal(lp, 10 ether);
        vm.startPrank(lp);
        IWAVAX(A.WAVAX).deposit{value: 8.2 ether}();
        wavax.approve(A.POOL, 8 ether);
        pool.supply(A.WAVAX, 8 ether, lp, 0);
        pool.borrow(A.USDC, 20e6, 2, 0, lp);

        // Seed 20 USDC on deltaIds 0..+24 (60% on 0..+4, 40% on +5..+24) and 0.2 WAVAX on -1..-10
        // Total bins: 35 (-10 .. +24)
        int256[] memory deltaIds = new int256[](35);
        uint256[] memory distX = new uint256[](35);
        uint256[] memory distY = new uint256[](35);
        for (uint256 i = 0; i < 35; ++i) {
            int256 d = int256(i) - 10;
            deltaIds[i] = d;
            if (d < 0) {
                distY[i] = 1e17; // 10 bins * 0.1e18 = 1e18
            } else if (d <= 4) {
                distX[i] = 1.2e17; // 5 bins * 0.12e18 = 0.60e18
            } else {
                distX[i] = 2e16; // 20 bins * 0.02e18 = 0.40e18
            }
        }

        usdc.approve(A.LB_ROUTER, 20e6);
        wavax.approve(A.LB_ROUTER, 0.2 ether);
        lbRouter.addLiquidity(
            ILBRouter.LiquidityParameters({
                tokenX: usdc,
                tokenY: wavax,
                binStep: BIN_STEP,
                amountX: 20e6,
                amountY: 0.2 ether,
                amountXMin: 19e6,
                amountYMin: 0.19 ether,
                activeIdDesired: ACTIVE_ID,
                idSlippage: 5,
                deltaIds: deltaIds,
                distributionX: distX,
                distributionY: distY,
                to: lp,
                refundTo: lp,
                deadline: block.timestamp
            })
        );
        vm.stopPrank();
    }

    function test_spike_zeroCapitalFlashRescueViaLFJ() public {
        ILBPair pair = _createAndSeedPair();
        console2.log("Created LFJ V2.2 pair", address(pair));
        console2.log("Oracle WAVAX (1e8)", oracle.getAssetPrice(A.WAVAX));

        // Borrower opens 2 WAVAX position at 78% LTV on live Aave V3 + registers on live RescueBid
        vm.deal(borrower, 3 ether);
        vm.startPrank(borrower);
        IWAVAX(A.WAVAX).deposit{value: 2 ether}();
        wavax.approve(A.POOL, 2 ether);
        pool.supply(A.WAVAX, 2 ether, borrower, 0);
        (uint256 collBase,,,,,) = pool.getUserAccountData(borrower);
        uint256 borrowAmt = collBase * 7_800 / 10_000 * 1e6 / oracle.getAssetPrice(A.USDC);
        pool.borrow(A.USDC, borrowAmt, 2, 0, borrower);
        uint256 aBal = aWavax.balanceOf(borrower);
        uint256 cap = aBal * 60 / 100;
        aWavax.approve(A.RESCUE_BID, cap);
        rescueBid.register(A.WAVAX, A.USDC, 12_000, 14_500, 50, 200, uint128(cap));
        vm.stopPrank();

        (,,,,, uint256 hfBefore) = pool.getUserAccountData(borrower);
        console2.log("Borrower HF before", hfBefore);

        SpikeFlashReceiver receiver = new SpikeFlashReceiver(pool, rescueBid, lbRouter);
        assertEq(usdc.balanceOf(keeper), 0, "keeper starts with 0 USDC");

        vm.prank(keeper);
        uint256 profit = receiver.run(borrower, BIN_STEP);
        console2.log("Keeper net USDC profit (1e6)", profit);

        (,,,,, uint256 hfAfter) = pool.getUserAccountData(borrower);
        console2.log("Borrower HF after", hfAfter);
        assertGt(profit, 0, "keeper must earn positive USDC profit from 0 capital");
        assertGt(hfAfter, 1.4e18, "borrower HF restored near 1.45");
    }
}
