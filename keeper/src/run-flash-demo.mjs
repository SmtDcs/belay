// End-to-end live Fuji demo runner for Belay + FlashRescue (zero faucet needed):
// Part A: Opens/tops up BORROWER on Aave V3 (~79% LTV), registers on Belay, sends USDC to KEEPER, runs standard Belay.rescue().
// Part B: Recycles seized WAVAX back to BORROWER, empties KEEPER to strictly 0 USDC / 0 WAVAX, re-levers BORROWER (~79% LTV),
//         previews & executes zero-capital FlashRescue.flashRescue via the live LFJ V2.2 (CircleUSDC, WAVAX, binStep=25) pool,
//         and writes deployments/fuji-demo.json and deployments/fuji-flash.json.
// Usage: pnpm demo:flash
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { decodeEventLog, erc20Abi, formatEther, formatUnits, maxUint256, parseAbi, parseEther } from "viem";
import { publicClient, wallet } from "./env.mjs";
import {
  belayAbi,
  deployment,
  flashRescueAbi,
  oracleAbi,
  poolAbi,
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

const { pool, oracle, wavax, aWavax, usdc, belay, flashRescue, lbFactory, lbRouter, lbPair } = deployment;
const binStep = deployment.defaultBinStep ?? 25;
if (!belay || !flashRescue) throw new Error("belay / flashRescue missing from deployments/fuji.json");

const poolExtraAbi = parseAbi([
  "function withdraw(address asset, uint256 amount, address to) returns (uint256)",
]);

const allTxs = [];
async function sendTx(client, label, req) {
  const hash = await client.writeContract(req);
  const r = await publicClient.waitForTransactionReceipt({ hash });
  console.log(`${label.padEnd(46)} ${r.status} ${hash}`);
  if (r.status !== "success") throw new Error(`${label} reverted (${hash})`);
  allTxs.push({ what: label, txHash: hash });
  return { hash, receipt: r };
}

function decodeRescueEvent(receipt) {
  for (const log of receipt.logs) {
    if (log.address.toLowerCase() !== belay.toLowerCase()) continue;
    try {
      const ev = decodeEventLog({ abi: belayAbi, data: log.data, topics: log.topics });
      if (ev.eventName === "Rescued") return ev.args;
    } catch {
      // ignore unrelated logs
    }
  }
  return null;
}

function decodeFlashEvent(receipt) {
  for (const log of receipt.logs) {
    if (log.address.toLowerCase() !== flashRescue.toLowerCase()) continue;
    try {
      const ev = decodeEventLog({ abi: flashRescueAbi, data: log.data, topics: log.topics });
      if (ev.eventName === "FlashRescued") return ev.args;
    } catch {
      // ignore unrelated logs
    }
  }
  return null;
}

// ── Part A: Register BORROWER on new Belay contract & run standard Belay.rescue() ──
const wrapTopUp = parseEther("0.03");
await sendTx(borrower, "Borrower wraps 0.03 AVAX -> WAVAX", {
  address: wavax,
  abi: wavaxAbi,
  functionName: "deposit",
  value: wrapTopUp,
});
await sendTx(borrower, "Borrower approves WAVAX to Aave V3", {
  address: wavax,
  abi: erc20Abi,
  functionName: "approve",
  args: [pool, wrapTopUp],
});
await sendTx(borrower, "Borrower supplies WAVAX collateral to Aave V3", {
  address: pool,
  abi: poolAbi,
  functionName: "supply",
  args: [wavax, wrapTopUp, bAddr, 0],
});

const bAwavaxA = await publicClient.readContract({ address: aWavax, abi: erc20Abi, functionName: "balanceOf", args: [bAddr] });
const capA = (bAwavaxA * 75n) / 100n;
const approveBelayTx = (
  await sendTx(borrower, "Borrower gives Belay limited aWAVAX approval", {
    address: aWavax,
    abi: erc20Abi,
    functionName: "approve",
    args: [belay, capA],
  })
).hash;

const registerTx = (
  await sendTx(borrower, "Borrower registers rescue rule (1.20 -> 1.45, 0.5-2%)", {
    address: belay,
    abi: belayAbi,
    functionName: "register",
    args: [wavax, usdc, 12000, 14500, 50, 200, capA],
  })
).hash;

const usdcPrice = await publicClient.readContract({ address: oracle, abi: oracleAbi, functionName: "getAssetPrice", args: [usdc] });

async function borrowTo79Ltv(label) {
  const [collBase, debtBase, availBase] = await publicClient.readContract({
    address: pool,
    abi: poolAbi,
    functionName: "getUserAccountData",
    args: [bAddr],
  });
  const targetDebtBase = (collBase * 7900n) / 10000n;
  const maxSafeBase = debtBase + (availBase * 95n) / 100n;
  const desiredDebtBase = targetDebtBase < maxSafeBase ? targetDebtBase : maxSafeBase;
  if (desiredDebtBase <= debtBase) return null;
  const extraUsdc = ((desiredDebtBase - debtBase) * 1_000_000n) / usdcPrice;
  if (extraUsdc <= 10_000n) return null;
  return (
    await sendTx(borrower, label, {
      address: pool,
      abi: poolAbi,
      functionName: "borrow",
      args: [usdc, extraUsdc, 2n, 0, bAddr],
    })
  ).hash;
}

const borrowATx = await borrowTo79Ltv("Borrower draws Circle USDC to ~79% LTV");
const qA = await publicClient.readContract({ address: belay, abi: belayAbi, functionName: "quote", args: [bAddr] });
if (!qA.rescuable) throw new Error(`Part A not rescuable (HF ${formatUnits(qA.healthFactor, 18)})`);

const kUsdcNow = await publicClient.readContract({ address: usdc, abi: erc20Abi, functionName: "balanceOf", args: [kAddr] });
if (kUsdcNow < qA.maxRepay + 20_000n) {
  const sendNeed = qA.maxRepay + 20_000n - kUsdcNow;
  await sendTx(borrower, "Borrower funds Keeper with Circle USDC for rescue", {
    address: usdc,
    abi: erc20Abi,
    functionName: "transfer",
    args: [kAddr, sendNeed],
  });
}

await sendTx(keeper, "Keeper approves USDC to Belay", {
  address: usdc,
  abi: erc20Abi,
  functionName: "approve",
  args: [belay, maxUint256],
});

const minOutA = (qA.keeperCollateralOut * 99n) / 100n;
const simRescueA = await publicClient.simulateContract({
  address: belay,
  abi: belayAbi,
  functionName: "rescue",
  args: [bAddr, qA.maxRepay, minOutA],
  account: keeper.account,
});
const { hash: stdRescueTx, receipt: stdReceipt } = await sendTx(
  keeper,
  "Standard Belay.rescue()",
  simRescueA.request,
);
const evA = decodeRescueEvent(stdReceipt);
if (!evA) throw new Error("Rescued event missing from standard rescue tx");

console.log(
  `Part A done: repaid ${formatUnits(evA.repaid, 6)} USDC · bonus ${Number(evA.bonusBps) / 100}% · HF ${Number(formatUnits(evA.hfBefore, 18)).toFixed(4)} -> ${Number(formatUnits(evA.hfAfter, 18)).toFixed(4)}`,
);

// ── Part B: Recycle collateral to BORROWER, empty KEEPER to 0 USDC, run FlashRescue ──
const kAwavaxB = await publicClient.readContract({ address: aWavax, abi: erc20Abi, functionName: "balanceOf", args: [kAddr] });
if (kAwavaxB > 0n) {
  await sendTx(keeper, "Keeper unwraps seized aWAVAX -> WAVAX", {
    address: pool,
    abi: poolExtraAbi,
    functionName: "withdraw",
    args: [wavax, maxUint256, kAddr],
  });
}

const kWavaxB = await publicClient.readContract({ address: wavax, abi: erc20Abi, functionName: "balanceOf", args: [kAddr] });
if (kWavaxB > 0n) {
  await sendTx(keeper, "Keeper returns WAVAX collateral for flash run", {
    address: wavax,
    abi: erc20Abi,
    functionName: "transfer",
    args: [bAddr, kWavaxB],
  });
  await sendTx(borrower, "Borrower approves recycled WAVAX to Aave V3", {
    address: wavax,
    abi: erc20Abi,
    functionName: "approve",
    args: [pool, kWavaxB],
  });
  await sendTx(borrower, "Borrower supplies recycled WAVAX to Aave V3", {
    address: pool,
    abi: poolAbi,
    functionName: "supply",
    args: [wavax, kWavaxB, bAddr, 0],
  });
}

const kUsdcLeft = await publicClient.readContract({ address: usdc, abi: erc20Abi, functionName: "balanceOf", args: [kAddr] });
if (kUsdcLeft > 0n) {
  await sendTx(keeper, "Keeper clears idle USDC to Deployer before flash run", {
    address: usdc,
    abi: erc20Abi,
    functionName: "transfer",
    args: [dAddr, kUsdcLeft],
  });
}

await borrowTo79Ltv("Borrower draws USDC to ~79% LTV for flash rescue");

const bAwavaxB = await publicClient.readContract({ address: aWavax, abi: erc20Abi, functionName: "balanceOf", args: [bAddr] });
await sendTx(borrower, "Borrower refreshes limited aWAVAX approval", {
  address: aWavax,
  abi: erc20Abi,
  functionName: "approve",
  args: [belay, bAwavaxB],
});

const kUsdcZero = await publicClient.readContract({ address: usdc, abi: erc20Abi, functionName: "balanceOf", args: [kAddr] });
const kWavaxZero = await publicClient.readContract({ address: wavax, abi: erc20Abi, functionName: "balanceOf", args: [kAddr] });
if (kUsdcZero !== 0n || kWavaxZero !== 0n) {
  throw new Error(`keeper not at zero capital: USDC=${kUsdcZero} WAVAX=${kWavaxZero}`);
}

const qB = await publicClient.readContract({ address: belay, abi: belayAbi, functionName: "quote", args: [bAddr] });
const [ok, borrowAmt, collOut, swapOut, premium, estProfit] = await publicClient.readContract({
  address: flashRescue,
  abi: flashRescueAbi,
  functionName: "previewFlashRescue",
  args: [bAddr, 0n, binStep],
});
console.log(
  `Pre-flash check: HF=${Number(formatUnits(qB.healthFactor, 18)).toFixed(4)} bonus=${Number(qB.bonusBps) / 100}% borrow=${formatUnits(borrowAmt, 6)} coll=${formatEther(collOut)} swapOut=${formatUnits(swapOut, 6)} prem=${formatUnits(premium, 6)} estProfit=${formatUnits(estProfit, 6)} ok=${ok}`,
);
if (!qB.rescuable || !ok) throw new Error("not rescuable or previewFlashRescue ok=false");

const simFlash = await publicClient.simulateContract({
  address: flashRescue,
  abi: flashRescueAbi,
  functionName: "flashRescue",
  args: [bAddr, 0n, binStep, 1n],
  account: keeper.account,
});
const { hash: flashRescueTx, receipt: flashReceipt } = await sendTx(
  keeper,
  "Zero-capital FlashRescue via Aave + LFJ V2.2",
  simFlash.request,
);
const evFlashRescue = decodeFlashEvent(flashReceipt);
const evBelayFlash = decodeRescueEvent(flashReceipt);
if (!evFlashRescue || !evBelayFlash) throw new Error("Missing events from flashRescue tx");

const kUsdcAfter = await publicClient.readContract({ address: usdc, abi: erc20Abi, functionName: "balanceOf", args: [kAddr] });
const frUsdc = await publicClient.readContract({ address: usdc, abi: erc20Abi, functionName: "balanceOf", args: [flashRescue] });
const frWavax = await publicClient.readContract({ address: wavax, abi: erc20Abi, functionName: "balanceOf", args: [flashRescue] });
const frAwavax = await publicClient.readContract({ address: aWavax, abi: erc20Abi, functionName: "balanceOf", args: [flashRescue] });

console.log(
  `Part B SUCCESS! Keeper USDC: 0 -> ${formatUnits(kUsdcAfter, 6)} USDC | HF: ${Number(formatUnits(evBelayFlash.hfBefore, 18)).toFixed(4)} -> ${Number(formatUnits(evBelayFlash.hfAfter, 18)).toFixed(4)} | bonus ${Number(evBelayFlash.bonusBps) / 100}% | leftovers: ${frUsdc}/${frWavax}/${frAwavax}`,
);

writeFileSync(
  resolve(root, "deployments/fuji-demo.json"),
  JSON.stringify(
    {
      chainId: deployment.chainId,
      belay,
      deployTx: deployment.deployTx,
      borrower: bAddr,
      keeper: kAddr,
      borrowedUsdc: formatUnits(evA.repaid, 6),
      repaidUsdc: formatUnits(evA.repaid, 6),
      bonusBps: Number(evA.bonusBps),
      hfBefore: Number(formatUnits(evA.hfBefore, 18)).toFixed(4),
      hfAfter: Number(formatUnits(evA.hfAfter, 18)).toFixed(4),
      transactions: {
        borrow: borrowATx,
        approveBelay: approveBelayTx,
        register: registerTx,
        rescue: stdRescueTx,
      },
    },
    null,
    2,
  ) + "\n",
);

writeFileSync(
  resolve(root, "deployments/fuji-flash.json"),
  JSON.stringify(
    {
      network: "fuji",
      timestamp: new Date().toISOString(),
      belay,
      flashRescue,
      lbFactory,
      lbRouter,
      lbPair,
      binStep,
      borrower: bAddr,
      keeper: kAddr,
      keeperUsdcBefore: "0",
      keeperUsdcAfter: formatUnits(kUsdcAfter, 6),
      borrowedUsdc: formatUnits(evFlashRescue.borrowed, 6),
      repaidUsdc: formatUnits(evBelayFlash.repaid, 6),
      bonusBps: Number(evBelayFlash.bonusBps),
      hfBefore: Number(formatUnits(evBelayFlash.hfBefore, 18)).toFixed(4),
      hfAfter: Number(formatUnits(evBelayFlash.hfAfter, 18)).toFixed(4),
      gasUsed: flashReceipt.gasUsed.toString(),
      flashRescueTx,
      transactions: allTxs,
    },
    null,
    2,
  ) + "\n",
);
console.log("Wrote deployments/fuji-demo.json and deployments/fuji-flash.json");
