// Demo setup on Fuji: the borrower opens a real Aave V3 position (WAVAX collateral, Circle USDC debt) at ~78% LTV,
// sends part of the borrowed USDC to the keeper (so the keeper can repay without a faucet), approves a limited
// amount of aWAVAX and registers a RescueBid rule. Every step prints its transaction hash.
// Usage: pnpm demo:borrower [wavaxAmount=0.25]
import { erc20Abi, formatUnits, parseEther } from "viem";
import { publicClient, wallet, address } from "./env.mjs";
import { deployment, poolAbi, oracleAbi, rescueBidAbi, wavaxAbi } from "./config.mjs";

const borrower = wallet("BORROWER");
const me = borrower.account.address;
const amount = parseEther(process.argv[2] ?? "0.25");
const { pool, oracle, wavax, aWavax, usdc, rescueBid } = deployment;

async function send(label, req) {
  const hash = await borrower.writeContract(req);
  const r = await publicClient.waitForTransactionReceipt({ hash });
  console.log(`${label.padEnd(26)} ${r.status} ${hash}`);
  if (r.status !== "success") throw new Error(`${label} failed`);
  return hash;
}

await send("wrap AVAX -> WAVAX", { address: wavax, abi: wavaxAbi, functionName: "deposit", value: amount });
await send("approve WAVAX to Aave", { address: wavax, abi: erc20Abi, functionName: "approve", args: [pool, amount] });
await send("supply WAVAX to Aave", { address: pool, abi: poolAbi, functionName: "supply", args: [wavax, amount, me, 0] });

const [collBase] = await publicClient.readContract({ address: pool, abi: poolAbi, functionName: "getUserAccountData", args: [me] });
const usdcPrice = await publicClient.readContract({ address: oracle, abi: oracleAbi, functionName: "getAssetPrice", args: [usdc] });
const borrowAmt = (collBase * 7800n / 10000n) * 1_000_000n / usdcPrice;
await send("borrow USDC (78% LTV)", { address: pool, abi: poolAbi, functionName: "borrow", args: [usdc, borrowAmt, 2n, 0, me] });

const toKeeper = borrowAmt * 80n / 100n;
await send("send USDC to keeper", { address: usdc, abi: erc20Abi, functionName: "transfer", args: [address("KEEPER"), toKeeper] });

const aBal = await publicClient.readContract({ address: aWavax, abi: erc20Abi, functionName: "balanceOf", args: [me] });
const approval = aBal * 60n / 100n; // limited: comfortably covers one full rescue (~47% of collateral) + margin
await send("approve aWAVAX (limited)", { address: aWavax, abi: erc20Abi, functionName: "approve", args: [rescueBid, approval] });
await send("register rescue rule", {
  address: rescueBid, abi: rescueBidAbi, functionName: "register",
  args: [wavax, usdc, 12000, 14500, 50, 200, approval],
});

const [, , , , , hf] = await publicClient.readContract({ address: pool, abi: poolAbi, functionName: "getUserAccountData", args: [me] });
const q = await publicClient.readContract({ address: rescueBid, abi: rescueBidAbi, functionName: "quote", args: [me] });
console.log(`borrowed ${formatUnits(borrowAmt, 6)} USDC · HF ${formatUnits(hf, 18)} · rescuable ${q.rescuable} · bonus ${Number(q.bonusBps) / 100}%`);
