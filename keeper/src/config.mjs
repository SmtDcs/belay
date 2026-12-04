// Addresses come from the single source of truth: deployments/fuji.json (written after the Fuji deploy).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { parseAbi } from "viem";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
export const deployment = JSON.parse(readFileSync(resolve(root, "deployments/fuji.json"), "utf8"));

export const flashRescueAbi = parseAbi([
  "function previewFlashRescue(address user, uint256 maxRepayAmount, uint16 binStep) view returns (bool ok, uint256 borrow, uint256 collOut, uint256 swapOut, uint256 premium, int256 profit)",
  "function flashRescue(address user, uint256 maxRepayAmount, uint16 binStep, uint256 minProfit) returns (uint256 profit)",
  "event FlashRescued(address indexed keeper, address indexed user, uint256 borrowed, uint256 repaid, uint256 collateralSold, uint256 debtOut, uint256 premium, uint256 profit)",
]);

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

export const lbFactoryAbi = parseAbi([
  "struct LBPairInformation { uint16 binStep; address LBPair; bool createdByOwner; bool ignoredForRouting; }",
  "function createLBPair(address tokenX, address tokenY, uint24 activeId, uint16 binStep) returns (address pair)",
  "function getLBPairInformation(address tokenA, address tokenB, uint256 binStep) view returns (LBPairInformation)",
]);

export const lbPairAbi = parseAbi([
  "function getTokenX() view returns (address)",
  "function getTokenY() view returns (address)",
  "function getActiveId() view returns (uint24)",
  "function getBinStep() view returns (uint16)",
]);

export const lbRouterAbi = parseAbi([
  "struct LiquidityParameters { address tokenX; address tokenY; uint256 binStep; uint256 amountX; uint256 amountY; uint256 amountXMin; uint256 amountYMin; uint256 activeIdDesired; uint256 idSlippage; int256[] deltaIds; uint256[] distributionX; uint256[] distributionY; address to; address refundTo; uint256 deadline; }",
  "function addLiquidity(LiquidityParameters liquidityParameters) returns (uint256 amountXAdded, uint256 amountYAdded, uint256 amountXLeft, uint256 amountYLeft, uint256[] depositIds, uint256[] liquidityMinted)",
]);
