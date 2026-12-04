// Zero-faucet live Fuji demo runner for FlashRescue:
// 1. Consolidates idle KEEPER/BORROWER funds into DEPLOYER so KEEPER starts at 0.000000 USDC.
// 2. Creates and seeds LFJ V2.2 (CircleUSDC, WAVAX, binStep=25) at the live Aave/Chainlink oracle price.
// 3. Re-levers BORROWER to ~79% LTV (HF ~1.09) with a limited aWAVAX approval on RescueBid.
// 4. Executes FlashRescue.flashRescue from KEEPER with 0 USDC balance and saves deployments/fuji-flash.json.
// Usage: pnpm demo:flash
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { erc20Abi, formatEther, formatUnits, maxUint256, parseAbi, parseEther, parseUnits, zeroAddress } from "viem";
import { publicClient, wallet } from "./env.mjs";
import {
  deployment,
  flashRescueAbi,
  lbFactoryAbi,
  lbPairAbi,
  lbRouterAbi,
  oracleAbi,
  poolAbi,
  rescueBidAbi,
  wavaxAbi,
} from "./config.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");

const deployer = wallet("DEPLOYER");
const borrower = wallet("BORROWER");
const keeper = wallet("KEEPER");

const dAddr = deployer.account.address;
const bAddr = borrower.account.address;
const kAddr = keeper.account.address;

const { pool, oracle, wavax, aWavax, usdc, rescueBid, flashRescue, lbFactory, lbRouter } = deployment;
const binStep = deployment.defaultBinStep ?? 25;
if (!flashRescue) throw new Error("flashRescue missing from deployments/fuji.json");

const poolExtraAbi = parseAbi([
  "function withdraw(address asset, uint256 amount, address to) returns (uint256)",
]);

const txs = [];
async function sendTx(client, label, req) {
  const hash = await client.writeContract(req);
  const r = await publicClient.waitForTransactionReceipt({ hash });
  console.log(`${label.padEnd(42)} ${r.status} ${hash}`);
  if (r.status !== "success") throw new Error(`${label} reverted (${hash})`);
  txs.push({ what: label, txHash: hash });
  return { hash, receipt: r };
}

// ── Step 1: Empty KEEPER to 0 USDC / 0 WAVAX / 0 aWAVAX & consolidate to DEPLOYER ──
const kAwavax = await publicClient.readContract({ address: aWavax, abi: erc20Abi, functionName: "balanceOf", args: [kAddr] });
if (kAwavax > 0n) {
  await sendTx(keeper, "Keeper withdraws idle aWAVAX from Aave", {
    address: pool,
    abi: poolExtraAbi,
    functionName: "withdraw",
    args: [wavax, maxUint256, kAddr],
  });
}

const kWavax = await publicClient.readContract({ address: wavax, abi: erc20Abi, functionName: "balanceOf", args: [kAddr] });
if (kWavax > 0n) {
  await sendTx(keeper, "Keeper transfers WAVAX to Deployer LP", {
    address: wavax,
    abi: erc20Abi,
    functionName: "transfer",
    args: [dAddr, kWavax],
  });
}

const kUsdc = await publicClient.readContract({ address: usdc, abi: erc20Abi, functionName: "balanceOf", args: [kAddr] });
if (kUsdc > 0n) {
  await sendTx(keeper, "Keeper transfers USDC to Deployer LP", {
    address: usdc,
    abi: erc20Abi,
    functionName: "transfer",
    args: [dAddr, kUsdc],
  });
}

const kAvax = await publicClient.getBalance({ address: kAddr });
if (kAvax > parseEther("0.025")) {
  const sendAvax = kAvax - parseEther("0.02");
  const hash = await keeper.sendTransaction({ to: dAddr, value: sendAvax });
  const r = await publicClient.waitForTransactionReceipt({ hash });
  console.log(`${"Keeper transfers excess AVAX to Deployer".padEnd(42)} ${r.status} ${hash}`);
  if (r.status !== "success") throw new Error("AVAX transfer failed");
  txs.push({ what: "Keeper transfers excess AVAX to Deployer", txHash: hash });
}

const bUsdc = await publicClient.readContract({ address: usdc, abi: erc20Abi, functionName: "balanceOf", args: [bAddr] });
if (bUsdc > 0n) {
  await sendTx(borrower, "Borrower sends idle USDC to Deployer LP", {
    address: usdc,
    abi: erc20Abi,
    functionName: "transfer",
    args: [dAddr, bUsdc],
  });
}

// Wrap 0.14 AVAX on DEPLOYER, supply 0.215 WAVAX to Aave V3, borrow 0.95 USDC for LFJ LP seeding
const dAvax = await publicClient.getBalance({ address: dAddr });
if (dAvax > parseEther("0.05")) {
  const wrapAmt = dAvax - parseEther("0.035");
  await sendTx(deployer, "Deployer wraps AVAX -> WAVAX", {
    address: wavax,
    abi: wavaxAbi,
    functionName: "deposit",
    value: wrapAmt,
  });
}

const supplyAmt = parseEther("0.215");
const dWavaxNow = await publicClient.readContract({ address: wavax, abi: erc20Abi, functionName: "balanceOf", args: [dAddr] });
if (dWavaxNow >= supplyAmt + parseEther("0.04")) {
  await sendTx(deployer, "Deployer approves WAVAX to Aave", {
    address: wavax,
    abi: erc20Abi,
    functionName: "approve",
    args: [pool, supplyAmt],
  });
  await sendTx(deployer, "Deployer supplies WAVAX to Aave for LP", {
    address: pool,
    abi: poolAbi,
    functionName: "supply",
    args: [wavax, supplyAmt, dAddr, 0],
  });
  await sendTx(deployer, "Deployer borrows Circle USDC for LFJ LP", {
    address: pool,
    abi: poolAbi,
    functionName: "borrow",
    args: [usdc, parseUnits("0.95", 6), 2n, 0, dAddr],
  });
}

// ── Step 2: Create & seed LFJ V2.2 (CircleUSDC, WAVAX, binStep=25) pool ──
const wavaxPriceRaw = await publicClient.readContract({ address: oracle, abi: oracleAbi, functionName: "getAssetPrice", args: [wavax] });
const usdPerAvax = Number(wavaxPriceRaw) / 1e8;
const activeId = 2 ** 23 + Math.round(Math.log(1e12 / usdPerAvax) / Math.log(1 + binStep / 10_000));
console.log(`Live Aave Oracle WAVAX $${usdPerAvax.toFixed(4)} -> exact activeId=${activeId}`);

let info = await publicClient.readContract({
  address: lbFactory,
  abi: lbFactoryAbi,
  functionName: "getLBPairInformation",
  args: [usdc, wavax, BigInt(binStep)],
});

if (info.LBPair.toLowerCase() === zeroAddress.toLowerCase()) {
  await sendTx(deployer, `Create LFJ V2.2 pair (binStep=${binStep})`, {
    address: lbFactory,
    abi: lbFactoryAbi,
    functionName: "createLBPair",
    args: [usdc, wavax, activeId, binStep],
  });
  info = await publicClient.readContract({
    address: lbFactory,
    abi: lbFactoryAbi,
    functionName: "getLBPairInformation",
    args: [usdc, wavax, BigInt(binStep)],
  });
}

const lbPair = info.LBPair;
const tokenX = await publicClient.readContract({ address: lbPair, abi: lbPairAbi, functionName: "getTokenX" });
if (tokenX.toLowerCase() !== usdc.toLowerCase()) throw new Error(`unexpected tokenX ${tokenX}`);
const currentActive = Number(await publicClient.readContract({ address: lbPair, abi: lbPairAbi, functionName: "getActiveId" }));

const seedUsdc = parseUnits("1.40", 6);
const seedWavax = parseEther("0.04");
const dUsdcBal = await publicClient.readContract({ address: usdc, abi: erc20Abi, functionName: "balanceOf", args: [dAddr] });
const dWavaxBal = await publicClient.readContract({ address: wavax, abi: erc20Abi, functionName: "balanceOf", args: [dAddr] });
console.log(`Deployer LP balances: ${formatUnits(dUsdcBal, 6)} USDC, ${formatEther(dWavaxBal)} WAVAX`);
if (dUsdcBal < seedUsdc || dWavaxBal < seedWavax) {
  throw new Error(`insufficient Deployer LP balance (${formatUnits(dUsdcBal, 6)} USDC, ${formatEther(dWavaxBal)} WAVAX)`);
}

await sendTx(deployer, "Approve Circle USDC to LFJ LBRouter", {
  address: usdc,
  abi: erc20Abi,
  functionName: "approve",
  args: [lbRouter, seedUsdc],
});
await sendTx(deployer, "Approve WAVAX to LFJ LBRouter", {
  address: wavax,
  abi: erc20Abi,
  functionName: "approve",
  args: [lbRouter, seedWavax],
});

// 15 bins (-5..-1 WAVAX, 0..+1 60% USDC, +2..+9 40% USDC)
const deltaIds = [];
const distributionX = [];
const distributionY = [];
for (let i = 0; i < 15; i++) {
  const d = i - 5;
  deltaIds.push(BigInt(d));
  if (d < 0) {
    distributionX.push(0n);
    distributionY.push(200_000_000_000_000_000n); // 5 * 0.2e18 = 1e18
  } else if (d <= 1) {
    distributionX.push(300_000_000_000_000_000n); // 2 * 0.3e18 = 0.6e18
    distributionY.push(0n);
  } else {
    distributionX.push(50_000_000_000_000_000n); // 8 * 0.05e18 = 0.4e18
    distributionY.push(0n);
  }
}

await sendTx(deployer, "Seed LFJ V2.2 USDC/WAVAX Liquidity Book", {
  address: lbRouter,
  abi: lbRouterAbi,
  functionName: "addLiquidity",
  args: [
    {
      tokenX: usdc,
      tokenY: wavax,
      binStep: BigInt(binStep),
      amountX: seedUsdc,
      amountY: seedWavax,
      amountXMin: (seedUsdc * 95n) / 100n,
      amountYMin: (seedWavax * 95n) / 100n,
      activeIdDesired: BigInt(currentActive),
      idSlippage: 5n,
      deltaIds,
      distributionX,
      distributionY,
      to: dAddr,
      refundTo: dAddr,
      deadline: BigInt(Math.floor(Date.now() / 1000) + 600),
    },
  ],
});

// ── Step 3: Re-lever BORROWER to ~79% LTV (HF ~1.09) & refresh limited aWAVAX approval ──
const [bCollBase, bDebtBase, bAvailBase] = await publicClient.readContract({
  address: pool,
  abi: poolAbi,
  functionName: "getUserAccountData",
  args: [bAddr],
});
const usdcPrice = await publicClient.readContract({ address: oracle, abi: oracleAbi, functionName: "getAssetPrice", args: [usdc] });
const targetDebtBase = (bCollBase * 7900n) / 10000n;
const maxSafeBase = bDebtBase + (bAvailBase * 95n) / 100n;
const desiredDebtBase = targetDebtBase < maxSafeBase ? targetDebtBase : maxSafeBase;
if (desiredDebtBase > bDebtBase) {
  const extraUsdc = ((desiredDebtBase - bDebtBase) * 1_000_000n) / usdcPrice;
  if (extraUsdc > 10_000n) {
    await sendTx(borrower, "Borrower draws USDC to ~79% LTV (HF ~1.09)", {
      address: pool,
      abi: poolAbi,
      functionName: "borrow",
      args: [usdc, extraUsdc, 2n, 0, bAddr],
    });
  }
}

const bAwavaxBal = await publicClient.readContract({ address: aWavax, abi: erc20Abi, functionName: "balanceOf", args: [bAddr] });
const newAllow = (bAwavaxBal * 72n) / 100n;
await sendTx(borrower, "Borrower refreshes limited aWAVAX approval", {
  address: aWavax,
  abi: erc20Abi,
  functionName: "approve",
  args: [rescueBid, newAllow],
});

// ── Step 4: Verify 0 USDC on KEEPER and execute FlashRescue.flashRescue ──
const kUsdcBefore = await publicClient.readContract({ address: usdc, abi: erc20Abi, functionName: "balanceOf", args: [kAddr] });
const kWavaxBefore = await publicClient.readContract({ address: wavax, abi: erc20Abi, functionName: "balanceOf", args: [kAddr] });
if (kUsdcBefore !== 0n || kWavaxBefore !== 0n) {
  throw new Error(`keeper not at 0 capital before flashRescue: USDC=${kUsdcBefore} WAVAX=${kWavaxBefore}`);
}

const qBefore = await publicClient.readContract({ address: rescueBid, abi: rescueBidAbi, functionName: "quote", args: [bAddr] });
const [ok, borrowAmt, collOut, swapOut, premium, estProfit] = await publicClient.readContract({
  address: flashRescue,
  abi: flashRescueAbi,
  functionName: "previewFlashRescue",
  args: [bAddr, 0n, binStep],
});
const hfBefore = Number(formatUnits(qBefore.healthFactor, 18)).toFixed(4);
console.log(
  `Pre-flash check: HF=${hfBefore} rescuable=${qBefore.rescuable} bonus=${Number(qBefore.bonusBps) / 100}% borrow=${formatUnits(borrowAmt, 6)} coll=${formatEther(collOut)} swapOut=${formatUnits(swapOut, 6)} prem=${formatUnits(premium, 6)} estProfit=${formatUnits(estProfit, 6)} ok=${ok}`,
);
if (!qBefore.rescuable || !ok) throw new Error("not rescuable or previewFlashRescue ok=false");

const simFlash = await publicClient.simulateContract({
  address: flashRescue,
  abi: flashRescueAbi,
  functionName: "flashRescue",
  args: [bAddr, 0n, binStep, 1n],
  account: keeper.account,
});
const { hash: flashTx } = await sendTx(keeper, "Zero-capital FlashRescue via Aave + LFJ V2.2", simFlash.request);

const kUsdcAfter = await publicClient.readContract({ address: usdc, abi: erc20Abi, functionName: "balanceOf", args: [kAddr] });
const qAfter = await publicClient.readContract({ address: rescueBid, abi: rescueBidAbi, functionName: "quote", args: [bAddr] });
const hfAfter = Number(formatUnits(qAfter.healthFactor, 18)).toFixed(4);

const frUsdc = await publicClient.readContract({ address: usdc, abi: erc20Abi, functionName: "balanceOf", args: [flashRescue] });
const frWavax = await publicClient.readContract({ address: wavax, abi: erc20Abi, functionName: "balanceOf", args: [flashRescue] });
const frAwavax = await publicClient.readContract({ address: aWavax, abi: erc20Abi, functionName: "balanceOf", args: [flashRescue] });
console.log(`SUCCESS! Keeper USDC: 0 -> ${formatUnits(kUsdcAfter, 6)} USDC | Borrower HF: ${hfBefore} -> ${hfAfter} | FlashRescue leftovers: ${frUsdc}/${frWavax}/${frAwavax}`);

const report = {
  network: "fuji",
  timestamp: new Date().toISOString(),
  flashRescue,
  lbFactory,
  lbRouter,
  lbPair,
  binStep,
  borrower: bAddr,
  keeper: kAddr,
  keeperUsdcBefore: formatUnits(kUsdcBefore, 6),
  keeperUsdcAfter: formatUnits(kUsdcAfter, 6),
  borrowedUsdc: formatUnits(borrowAmt, 6),
  bonusBps: Number(qBefore.bonusBps),
  hfBefore,
  hfAfter,
  flashRescueTx: flashTx,
  transactions: txs,
};
writeFileSync(resolve(root, "deployments/fuji-flash.json"), JSON.stringify(report, null, 2) + "\n");
console.log("wrote deployments/fuji-flash.json");
