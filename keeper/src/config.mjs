// Addresses come from the single source of truth: deployments/fuji.json (written after the Fuji deploy).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { parseAbi } from "viem";

const here = dirname(fileURLToPath(import.meta.url));
export const deployment = JSON.parse(readFileSync(resolve(here, "../../deployments/fuji.json"), "utf8"));

export const rescueBidAbi = parseAbi([
  "struct Quote { bool rescuable; uint256 healthFactor; uint256 bonusBps; uint256 maxRepay; uint256 keeperCollateralOut; uint256 protocolFee; }",
  "function quote(address user) view returns (Quote)",
  "function rescue(address user, uint256 repayAmount, uint256 minCollateralOut) returns (uint256 repaid, uint256 keeperCollateralOut)",
  "function register(address collateral, address debt, uint16 triggerHFBps, uint16 targetHFBps, uint16 minBonusBps, uint16 maxBonusBps, uint128 maxSeizePerRescue)",
  "event Registered(address indexed user, address collateral, address debt, uint16 triggerHFBps, uint16 targetHFBps, uint16 minBonusBps, uint16 maxBonusBps, uint128 maxSeizePerRescue)",
  "event Unregistered(address indexed user)",
  "event Rescued(address indexed user, address indexed keeper, uint256 repaid, uint256 seized, uint256 keeperCollateralOut, uint256 protocolFee, uint256 bonusBps, uint256 hfBefore, uint256 hfAfter)",
]);

export const poolAbi = parseAbi([
  "function supply(address asset, uint256 amount, address onBehalfOf, uint16 referralCode)",
  "function borrow(address asset, uint256 amount, uint256 interestRateMode, uint16 referralCode, address onBehalfOf)",
  "function getUserAccountData(address user) view returns (uint256 totalCollateralBase, uint256 totalDebtBase, uint256 availableBorrowsBase, uint256 currentLiquidationThreshold, uint256 ltv, uint256 healthFactor)",
]);

export const oracleAbi = parseAbi(["function getAssetPrice(address asset) view returns (uint256)"]);
export const wavaxAbi = parseAbi(["function deposit() payable"]);
