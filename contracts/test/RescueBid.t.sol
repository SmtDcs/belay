// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "openzeppelin-contracts/token/ERC20/IERC20.sol";
import {IPool, IAaveOracle, IWAVAX} from "../src/interfaces/IAaveV3.sol";
import {RescueBid} from "../src/RescueBid.sol";
import {FujiAddresses as A} from "./FujiAddresses.sol";

/// @notice Integration tests for RescueBid against a pinned Avalanche Fuji fork.
/// Positions are opened for real on Aave V3 (see AaveSpike.t.sol): no `deal` on USDC,
/// the keeper actually borrows it.
contract RescueBidTest is Test {
    uint256 internal constant TRIGGER_BPS = 12_000;
    uint256 internal constant TARGET_BPS = 14_500;
    uint256 internal constant MIN_BONUS_BPS = 50;
    uint256 internal constant MAX_BONUS_BPS = 200;

    IPool internal pool = IPool(A.POOL);
    IAaveOracle internal oracle = IAaveOracle(A.ORACLE);
    IERC20 internal usdc = IERC20(A.USDC);
    IERC20 internal aWavax = IERC20(A.A_WAVAX);

    RescueBid internal rb;
    address internal treasury;
    address internal borrower;
    address internal keeper;

    /// @dev Local copy of RescueBid.Rescued so `vm.expectEmit` can match the log.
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

    function setUp() public {
        vm.createSelectFork(vm.rpcUrl("fuji"), A.FORK_BLOCK);

        treasury = makeAddr("treasury");
        borrower = makeAddr("borrower");
        keeper = makeAddr("keeper");

        rb = new RescueBid(IPool(A.POOL), IAaveOracle(A.ORACLE), treasury, 1_000);
    }

    // ------------------------------------------------------------------ helpers

    /// @dev Same as AaveSpike.t.sol: wrap AVAX, supply, borrow USDC at `ltvBps` of the collateral value.
    function _openPosition(address who, uint256 wavaxAmount, uint256 ltvBps) internal returns (uint256 borrowed) {
        vm.deal(who, wavaxAmount);
        vm.startPrank(who);
        IWAVAX(A.WAVAX).deposit{value: wavaxAmount}();
        IWAVAX(A.WAVAX).approve(A.POOL, wavaxAmount);
        pool.supply(A.WAVAX, wavaxAmount, who, 0);
        (uint256 collBase,,,,,) = pool.getUserAccountData(who);
        // USDC has 6 decimals, base currency 8 decimals.
        borrowed = collBase * ltvBps / 10_000 * 1e6 / oracle.getAssetPrice(A.USDC);
        pool.borrow(A.USDC, borrowed, 2, 0, who);
        vm.stopPrank();
    }

    function _hf(address who) internal view returns (uint256 hf) {
        (,,,,, hf) = pool.getUserAccountData(who);
    }

    function _registerBorrower() internal {
        vm.prank(borrower);
        rb.register(A.WAVAX, A.USDC, uint16(TRIGGER_BPS), uint16(TARGET_BPS), 50, 200, type(uint128).max);
    }

    /// @dev Borrower opens 1 WAVAX at `ltvBps`, grants a limited aToken approval, registers a rule.
    function _setupBorrower(uint256 ltvBps) internal {
        _openPosition(borrower, 1 ether, ltvBps);
        uint256 bal = aWavax.balanceOf(borrower);
        vm.prank(borrower);
        aWavax.approve(address(rb), bal);
        _registerBorrower();
    }

    /// @dev The keeper gets real USDC from Aave (3 WAVAX at 50% LTV) and approves RescueBid.
    function _fundKeeper() internal {
        _openPosition(keeper, 3 ether, 5_000);
        vm.prank(keeper);
        usdc.approve(address(rb), type(uint256).max);
    }

    function _approveAndRegister(address who) internal {
        uint256 bal = aWavax.balanceOf(who);
        vm.prank(who);
        aWavax.approve(address(rb), bal);
        vm.prank(who);
        rb.register(A.WAVAX, A.USDC, uint16(TRIGGER_BPS), uint16(TARGET_BPS), 50, 200, type(uint128).max);
    }

    /// @dev Bonus curve of the contract, mirrored for assertions (trigger 1.20, floor 1.00, 50..200 bps).
    function _expectedBonus(uint256 hf) internal pure returns (uint256) {
        uint256 trigger = TRIGGER_BPS * 1e14;
        uint256 floor = 10_000 * 1e14;
        if (hf <= floor) return MAX_BONUS_BPS;
        if (hf >= trigger) return MIN_BONUS_BPS;
        return MIN_BONUS_BPS + (MAX_BONUS_BPS - MIN_BONUS_BPS) * (trigger - hf) / (trigger - floor);
    }

    function _clampLtv(uint256 ltvBps) internal view returns (uint256) {
        IPool.ReserveConfigurationMap memory cfg = pool.getConfiguration(A.WAVAX);
        uint256 maxLtv = cfg.data & 0xFFFF;
        if (ltvBps > maxLtv) return maxLtv > 100 ? maxLtv - 100 : 1;
        return ltvBps;
    }

    /// @dev Collateral value (base currency, 8 decimals) of `amount` aWAVAX.
    function _collValue(uint256 amount) internal view returns (uint256) {
        return amount * oracle.getAssetPrice(A.WAVAX) / 1e18;
    }

    // ------------------------------------------------------------------ 1

    function test_quote_rescuableBelowTrigger() public {
        _setupBorrower(7_800);

        RescueBid.Quote memory q = rb.quote(borrower);
        assertTrue(q.rescuable, "HF ~1.10 must be rescuable below the 1.20 trigger");
        assertLt(q.healthFactor, 1.2e18, "HF below trigger");
        assertGt(q.healthFactor, 1.05e18, "HF around 1.10");
        assertGe(q.bonusBps, 50, "bonus >= minBonus");
        assertLe(q.bonusBps, 200, "bonus <= maxBonus");
        // HF 1.10 sits just below mid-curve: ~125 bps (allowing for the exact on-chain HF).
        assertApproxEqAbs(q.bonusBps, 125, 10, "bonus ~125 bps at HF 1.10");
        assertEq(q.bonusBps, _expectedBonus(q.healthFactor), "bonus follows the linear curve");
        assertGt(q.maxRepay, 0, "maxRepay > 0");
        assertGt(q.keeperCollateralOut, 0, "keeperCollateralOut > 0");
    }

    // ------------------------------------------------------------------ 2

    function test_rescue_liftsHFToTarget() public {
        _setupBorrower(7_800);
        _fundKeeper();

        RescueBid.Quote memory q = rb.quote(borrower);
        assertTrue(q.rescuable, "setup must be rescuable");
        uint256 hfBefore = q.healthFactor;

        uint256 treasuryBefore = aWavax.balanceOf(treasury);
        uint256 keeperBefore = aWavax.balanceOf(keeper);

        vm.prank(keeper);
        vm.expectEmit(true, true, false, false, address(rb));
        emit Rescued(borrower, keeper, 0, 0, 0, 0, 0, 0, 0);

        (uint256 repaid, uint256 keeperOut) = rb.rescue(borrower, q.maxRepay, q.keeperCollateralOut * 99 / 100);

        uint256 hfAfter = _hf(borrower);
        assertEq(repaid, q.maxRepay, "repaid the full quoted amount");
        assertGe(hfAfter, 1.44e18, "HF lifted to target 1.45 (lower bound)");
        assertLe(hfAfter, 1.46e18, "HF lifted to target 1.45 (upper bound)");
        assertGt(hfAfter, hfBefore, "HF improved");
        assertApproxEqAbs(aWavax.balanceOf(keeper) - keeperBefore, q.keeperCollateralOut, 2, "keeper aWAVAX out");
        assertEq(keeperOut, aWavax.balanceOf(keeper) - keeperBefore, "return value == balance delta");
        assertGt(aWavax.balanceOf(treasury) - treasuryBefore, 0, "treasury received a fee");
        assertEq(aWavax.balanceOf(address(rb)), 0, "zero aWAVAX custody");
        assertEq(usdc.balanceOf(address(rb)), 0, "zero USDC custody");
    }

    // ------------------------------------------------------------------ 3

    function test_rescue_economics() public {
        _setupBorrower(7_800);
        _fundKeeper();

        RescueBid.Quote memory q = rb.quote(borrower);
        uint256 treasuryBefore = aWavax.balanceOf(treasury);

        vm.prank(keeper);
        (uint256 repaid, uint256 keeperOut) = rb.rescue(borrower, q.maxRepay, 0);
        uint256 fee = aWavax.balanceOf(treasury) - treasuryBefore;

        uint256 repaidValue = repaid * oracle.getAssetPrice(A.USDC) / 1e6;
        uint256 keeperValue = _collValue(keeperOut);
        uint256 feeValue = _collValue(fee);

        assertGt(keeperValue, repaidValue, "keeper received more value than repaid");
        uint256 premiumBps = (keeperValue - repaidValue) * 10_000 / repaidValue;
        assertGe(premiumBps, 40, "keeper premium >= 0.4%");
        assertLe(premiumBps, 210, "keeper premium <= 2.1%");

        uint256 costBps = (keeperValue + feeValue - repaidValue) * 10_000 / repaidValue;
        assertLt(costBps, 500, "borrower total cost < 5% (Aave liquidation bonus)");
    }

    // ------------------------------------------------------------------ 4

    function test_revert_aboveTrigger() public {
        _setupBorrower(6_000); // HF = LT / 0.60, well above 1.20
        _fundKeeper();

        assertGt(_hf(borrower), 1.2e18, "HF above trigger");

        RescueBid.Quote memory q = rb.quote(borrower);
        assertFalse(q.rescuable, "quote must not be rescuable above the trigger");

        vm.prank(keeper);
        vm.expectRevert(RescueBid.NotRescuable.selector);
        rb.rescue(borrower, 1e6, 0);
    }

    // ------------------------------------------------------------------ 5

    function test_repayAmountAboveDebt_capped() public {
        _setupBorrower(7_800);
        _fundKeeper();

        RescueBid.Quote memory q = rb.quote(borrower);
        uint256 keeperUsdcBefore = usdc.balanceOf(keeper);

        vm.prank(keeper);
        (uint256 repaid, uint256 keeperOut) = rb.rescue(borrower, 1_000_000e6, 0);

        uint256 spent = keeperUsdcBefore - usdc.balanceOf(keeper);
        assertEq(repaid, q.maxRepay, "repay capped at the quoted maxRepay");
        assertEq(spent, repaid, "only the repaid amount was pulled from the keeper");
        assertApproxEqAbs(keeperOut, q.keeperCollateralOut, 2, "seized collateral follows the repaid amount");
        assertLe(_hf(borrower), 1.46e18, "HF at/below target tolerance");
    }

    // ------------------------------------------------------------------ 6

    function test_secondRescue_afterTarget_reverts() public {
        _setupBorrower(7_800);
        _fundKeeper();

        RescueBid.Quote memory q = rb.quote(borrower);
        vm.prank(keeper);
        rb.rescue(borrower, q.maxRepay, 0);

        assertGt(_hf(borrower), 1.2e18, "HF above trigger after the rescue");
        assertFalse(rb.quote(borrower).rescuable, "position no longer rescuable");

        vm.prank(keeper);
        vm.expectRevert(RescueBid.NotRescuable.selector);
        rb.rescue(borrower, 1e6, 0);
    }

    // ------------------------------------------------------------------ 7

    function test_partialRescues_noDeadZone() public {
        _setupBorrower(7_800);
        _fundKeeper();

        RescueBid.Quote memory q0 = rb.quote(borrower);
        // a small partial rescue that keeps HF below the trigger is allowed
        uint256 small = q0.maxRepay / 10;
        vm.prank(keeper);
        rb.rescue(borrower, small, 0);
        assertLt(_hf(borrower), 1.2e18, "small partial rescue stays below the trigger");

        // a partial rescue that would park HF between trigger and target is refused (griefing guard)
        RescueBid.Quote memory q1 = rb.quote(borrower);
        assertTrue(q1.rescuable, "still rescuable");
        assertLe(q1.bonusBps, q0.bonusBps, "bonus never increases as HF rises");
        vm.prank(keeper);
        vm.expectRevert(RescueBid.PartialRescueInDeadZone.selector);
        rb.rescue(borrower, q1.maxRepay / 2, 0);

        // the full quoted rescue lands in the target band
        vm.prank(keeper);
        rb.rescue(borrower, q1.maxRepay, 0);
        uint256 hf = _hf(borrower);
        assertGe(hf, 1.44e18, "reaches target band");
        assertLe(hf, 1.46e18, "never above target + tolerance");
    }

    // ------------------------------------------------------------------ 8

    function test_revert_noApproval() public {
        _openPosition(borrower, 1 ether, 7_800);
        _registerBorrower(); // deliberately no aWAVAX approval
        _fundKeeper();

        RescueBid.Quote memory q = rb.quote(borrower);
        assertFalse(q.rescuable, "zero allowance caps maxSeize to 0 -> below MIN_REPAY");
        assertEq(q.maxRepay, 0, "nothing can be pulled");

        vm.prank(keeper);
        vm.expectRevert(RescueBid.NotRescuable.selector);
        rb.rescue(borrower, 1e6, 0);
    }

    // ------------------------------------------------------------------ 9

    function test_revert_unregistered() public {
        _setupBorrower(7_800);
        _fundKeeper();

        vm.prank(borrower);
        rb.unregister();

        vm.prank(keeper);
        vm.expectRevert(RescueBid.NoActiveRule.selector);
        rb.rescue(borrower, 1e6, 0);

        vm.prank(borrower);
        vm.expectRevert(RescueBid.NoActiveRule.selector);
        rb.unregister();
    }

    // ------------------------------------------------------------------ 10

    function test_register_invalidParams() public {
        uint16 trigger = uint16(TRIGGER_BPS);
        uint16 target = uint16(TARGET_BPS);
        uint128 seize = type(uint128).max;

        vm.startPrank(borrower);

        vm.expectRevert(RescueBid.InvalidParams.selector);
        rb.register(A.WAVAX, A.USDC, 10_000, target, 50, 200, seize); // trigger <= 1.00

        vm.expectRevert(RescueBid.InvalidParams.selector);
        rb.register(A.WAVAX, A.USDC, trigger, trigger, 50, 200, seize); // target <= trigger

        vm.expectRevert(RescueBid.InvalidParams.selector);
        rb.register(A.WAVAX, A.USDC, trigger, target, 300, 200, seize); // minBonus > maxBonus

        vm.expectRevert(RescueBid.InvalidParams.selector);
        rb.register(A.WAVAX, A.USDC, trigger, target, 50, 1_001, seize); // maxBonus > 10% cap

        vm.expectRevert(RescueBid.InvalidParams.selector);
        rb.register(A.WAVAX, A.USDC, trigger, target, 50, 200, 0); // maxSeize == 0

        vm.expectRevert(RescueBid.InvalidParams.selector);
        rb.register(A.USDC, A.USDC, trigger, target, 50, 200, seize); // collateral == debt

        // The health-improvement guard is (1 + maxBonus) * LT_col < 1. With WAVAX LT = 86%,
        // even the 1000 bps hard cap gives 1.10 * 0.86 = 0.946 < 1, so that guard is unreachable
        // for this collateral: the MAX_BONUS_CAP check above is the effective bound (covered).

        vm.stopPrank();
    }

    // ------------------------------------------------------------------ 11

    function test_slippage_reverts() public {
        _setupBorrower(7_800);
        _fundKeeper();

        RescueBid.Quote memory q = rb.quote(borrower);

        vm.prank(keeper);
        vm.expectRevert(RescueBid.Slippage.selector);
        rb.rescue(borrower, q.maxRepay, q.keeperCollateralOut * 2);
    }

    // ------------------------------------------------------------------ 12

    function test_priceDrop40_rescueOrLiquidation() public {
        _setupBorrower(7_800);
        _fundKeeper();

        uint256 price = oracle.getAssetPrice(A.WAVAX);

        // --- -40%: the position is (nearly) liquidatable and a rescue cannot improve it.
        vm.mockCall(
            A.ORACLE, abi.encodeWithSelector(IAaveOracle.getAssetPrice.selector, A.WAVAX), abi.encode(price * 60 / 100)
        );
        assertLt(_hf(borrower), 0.877e18, "HF below 0.877 after a 40% drop");

        RescueBid.Quote memory qCrash = rb.quote(borrower);
        assertFalse(qCrash.rescuable, "rescue cannot help, Aave liquidation path applies");

        vm.prank(keeper);
        vm.expectRevert(RescueBid.NotRescuable.selector);
        rb.rescue(borrower, type(uint256).max, 0);

        vm.clearMockedCalls();

        // --- -8%: still rescuable, bonus is close to the max of the curve.
        vm.mockCall(
            A.ORACLE, abi.encodeWithSelector(IAaveOracle.getAssetPrice.selector, A.WAVAX), abi.encode(price * 92 / 100)
        );
        RescueBid.Quote memory qDip = rb.quote(borrower);
        assertTrue(qDip.rescuable, "still rescuable after a mild 8% drop");
        assertGe(qDip.bonusBps, 170, "bonus near maxBonus");
        assertLe(qDip.bonusBps, 200, "bonus within the cap");

        vm.prank(keeper);
        rb.rescue(borrower, qDip.maxRepay, 0);
        assertApproxEqAbs(_hf(borrower), 1.45e18, 1e16, "HF restored to the 1.45 target");

        vm.clearMockedCalls();
    }

    // ------------------------------------------------------------------ 13

    function testFuzz_bonusMonotonic(uint256 ltvBps) public {
        ltvBps = bound(ltvBps, 7_400, 8_200);

        address low = makeAddr("fuzzLow");
        address high = makeAddr("fuzzHigh");

        uint256 ltvHigh = _clampLtv(ltvBps);
        uint256 ltvLow = _clampLtv(ltvBps <= 7_800 ? ltvBps + 300 : ltvBps - 300);

        _openPosition(low, 1 ether, ltvLow);
        _openPosition(high, 1 ether, ltvHigh);
        _approveAndRegister(low);
        _approveAndRegister(high);

        RescueBid.Quote memory qLow = rb.quote(low);
        RescueBid.Quote memory qHigh = rb.quote(high);
        if (!qLow.rescuable || !qHigh.rescuable) return;

        assertGe(qLow.bonusBps, 50, "bonus >= minBonus");
        assertLe(qLow.bonusBps, 200, "bonus <= maxBonus");
        assertGe(qHigh.bonusBps, 50, "bonus >= minBonus");
        assertLe(qHigh.bonusBps, 200, "bonus <= maxBonus");
        assertEq(qLow.bonusBps, _expectedBonus(qLow.healthFactor), "bonus follows the curve");
        assertEq(qHigh.bonusBps, _expectedBonus(qHigh.healthFactor), "bonus follows the curve");

        if (qLow.healthFactor < qHigh.healthFactor) {
            assertGe(qLow.bonusBps, qHigh.bonusBps, "lower HF never gives a lower bonus");
        } else if (qHigh.healthFactor < qLow.healthFactor) {
            assertGe(qHigh.bonusBps, qLow.bonusBps, "lower HF never gives a lower bonus");
        }
    }

    // ------------------------------------------------------------------ 14

    function test_constructor_reverts() public {
        vm.expectRevert(RescueBid.InvalidParams.selector);
        new RescueBid(IPool(address(0)), IAaveOracle(A.ORACLE), treasury, 1_000);

        vm.expectRevert(RescueBid.InvalidParams.selector);
        new RescueBid(IPool(A.POOL), IAaveOracle(address(0)), treasury, 1_000);

        vm.expectRevert(RescueBid.InvalidParams.selector);
        new RescueBid(IPool(A.POOL), IAaveOracle(A.ORACLE), address(0), 1_000);

        vm.expectRevert(RescueBid.InvalidParams.selector);
        new RescueBid(IPool(A.POOL), IAaveOracle(A.ORACLE), treasury, 5_001);

        // 5000 bps is the inclusive ceiling.
        RescueBid edge = new RescueBid(IPool(A.POOL), IAaveOracle(A.ORACLE), treasury, 5_000);
        assertEq(edge.PROTOCOL_FEE_BPS(), 5_000, "5000 bps accepted");
    }

    function test_seizeCap_scalesRepayDown() public {
        uint256 debt = _openPosition(borrower, 1 ether, 7_800);
        debt;
        _fundKeeper();
        uint256 cap = aWavax.balanceOf(borrower) / 10; // far below a full rescue (~47%)
        vm.prank(borrower);
        aWavax.approve(address(rb), cap);
        vm.prank(borrower);
        rb.register(A.WAVAX, A.USDC, 12000, 14500, 50, 200, uint128(cap));

        RescueBid.Quote memory q = rb.quote(borrower);
        assertTrue(q.rescuable, "rescuable within the cap");
        assertLe(q.keeperCollateralOut + q.protocolFee, cap, "quote respects the seize cap");

        uint256 before = aWavax.balanceOf(borrower);
        vm.prank(keeper);
        rb.rescue(borrower, q.maxRepay, 0);
        assertLe(before - aWavax.balanceOf(borrower), cap, "never seizes more than the cap");
        assertLt(_hf(borrower), 1.2e18, "a capped rescue stays below the trigger, so it stays rescuable");
    }
}
