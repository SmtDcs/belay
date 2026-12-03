// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test, console2} from "forge-std/Test.sol";
import {IERC20} from "openzeppelin-contracts/token/ERC20/IERC20.sol";
import {IPool, IAaveOracle, IWAVAX} from "../src/interfaces/IAaveV3.sol";
import {FujiAddresses as A} from "./FujiAddresses.sol";

/// @notice Spike: proves the three Aave V3 (Fuji, Pool revision 5) behaviours RescueBid relies on.
///  1. `repay` with an amount larger than the debt only pulls the debt and returns the amount actually repaid.
///  2. After a third party repays part of the debt, `aToken.transferFrom(user -> x)` works and Aave enforces HF >= 1.
///  3. When the debt is fully repaid, `getUserAccountData` reports HF = type(uint256).max.
contract AaveSpikeTest is Test {
    IPool pool = IPool(A.POOL);
    IAaveOracle oracle = IAaveOracle(A.ORACLE);
    IERC20 usdc = IERC20(A.USDC);
    IERC20 aWavax = IERC20(A.A_WAVAX);

    address user = makeAddr("user");
    address keeper = makeAddr("keeper");

    function setUp() public {
        vm.createSelectFork(vm.rpcUrl("fuji"), A.FORK_BLOCK);
    }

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

    function test_spike_repayReturnsActualAndTransferChecksHF() public {
        uint256 debt = _openPosition(user, 1 ether, 7_800);
        uint256 hf0 = _hf(user);
        console2.log("HF after open (1e18)", hf0);
        assertLt(hf0, 1.2e18);

        // keeper gets USDC by opening its own position
        uint256 keeperUsdc = _openPosition(keeper, 3 ether, 5_000);
        assertGt(keeperUsdc, debt);

        // (1) repay more than the debt: only the debt is pulled, return value = actual
        address vDebt = pool.getReserveData(A.USDC).variableDebtTokenAddress;
        uint256 userDebt = IERC20(vDebt).balanceOf(user);
        vm.startPrank(keeper);
        usdc.approve(A.POOL, type(uint256).max);
        uint256 half = userDebt / 2;
        uint256 repaid = pool.repay(A.USDC, half, 2, user);
        assertEq(repaid, half, "partial repay amount");
        vm.stopPrank();

        uint256 hf1 = _hf(user);
        console2.log("HF after partial repay", hf1);
        assertGt(hf1, hf0);

        // (2) aToken transferFrom user -> keeper after the repay, within HF bounds
        uint256 seize = aWavax.balanceOf(user) / 4;
        vm.prank(user);
        aWavax.approve(address(this), type(uint256).max);
        aWavax.transferFrom(user, keeper, seize);
        uint256 hf2 = _hf(user);
        console2.log("HF after seizing 1/4 collateral", hf2);
        assertGe(hf2, 1e18);

        // (2b) a transfer that would push HF below 1 must revert inside Aave
        uint256 tooMuch = aWavax.balanceOf(user) * 95 / 100;
        vm.expectRevert();
        aWavax.transferFrom(user, keeper, tooMuch);

        // (1b) repay with an amount far above the remaining debt
        uint256 remaining = IERC20(vDebt).balanceOf(user);
        vm.prank(keeper);
        uint256 repaid2 = pool.repay(A.USDC, remaining * 10, 2, user);
        assertEq(repaid2, remaining, "repay is capped at the debt and returns the actual amount");

        // (3) debt fully repaid -> HF = max
        assertEq(IERC20(vDebt).balanceOf(user), 0);
        assertEq(_hf(user), type(uint256).max, "HF is uint max with zero debt");
    }
}
