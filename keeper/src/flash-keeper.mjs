// Zero-capital FlashRescue keeper bot: scans registered borrowers, previews profitability via
// FlashRescue.previewFlashRescue, and executes atomic flash-loan + LFJ V2.2 rescues with 0 USDC balance.
// Usage: pnpm keeper:flash            (one pass)
//        pnpm keeper:flash --watch    (poll every 15 s)
import { createPublicClient, erc20Abi, formatUnits, http } from "viem";
import { avalancheFuji } from "viem/chains";
import { publicClient, wallet } from "./env.mjs";
import { deployment, flashRescueAbi, rescueBidAbi } from "./config.mjs";

const keeper = wallet("KEEPER");
const RB = deployment.rescueBid;
const FR = deployment.flashRescue;
const BIN_STEP = deployment.defaultBinStep ?? 25;
if (!FR) throw new Error("flashRescue missing from deployments/fuji.json");

const CHUNK = 50_000n;
const logsClient = createPublicClient({ chain: avalancheFuji, transport: http("https://avalanche-fuji-c-chain-rpc.publicnode.com") });

async function borrowers() {
  const head = await logsClient.getBlockNumber();
  const active = new Map();
  for (let from = BigInt(deployment.deployBlock); from <= head; from += CHUNK) {
    const to = from + CHUNK - 1n > head ? head : from + CHUNK - 1n;
    const logs = await logsClient.getContractEvents({ address: RB, abi: rescueBidAbi, fromBlock: from, toBlock: to });
    for (const l of logs) {
      if (l.eventName === "Registered") active.set(l.args.user, true);
      if (l.eventName === "Unregistered") active.delete(l.args.user);
    }
  }
  return [...active.keys()];
}

async function pass() {
  const users = await borrowers();
  const usdcBal = await publicClient.readContract({ address: deployment.usdc, abi: erc20Abi, functionName: "balanceOf", args: [keeper.account.address] });
  console.log(`flash-keeper ${keeper.account.address} (USDC ${formatUnits(usdcBal, 6)}) · ${users.length} registered borrower(s)`);

  for (const user of users) {
    const q = await publicClient.readContract({ address: RB, abi: rescueBidAbi, functionName: "quote", args: [user] });
    const hf = Number(formatUnits(q.healthFactor, 18)).toFixed(4);
    if (!q.rescuable) {
      console.log(`  ${user} HF ${hf} · not rescuable`);
      continue;
    }

    const [ok, borrow, , swapOut, premium, profit] = await publicClient.readContract({
      address: FR,
      abi: flashRescueAbi,
      functionName: "previewFlashRescue",
      args: [user, 0n, BIN_STEP],
    });
    console.log(
      `  ${user} HF ${hf} · flash ${formatUnits(borrow, 6)} USDC -> swapOut ${formatUnits(swapOut, 6)} (fee ${formatUnits(premium, 6)}) · estProfit ${formatUnits(profit, 6)} USDC · ok=${ok}`,
    );
    if (!ok) continue;

    let sim;
    try {
      sim = await publicClient.simulateContract({
        address: FR,
        abi: flashRescueAbi,
        functionName: "flashRescue",
        args: [user, 0n, BIN_STEP, 1n],
        account: keeper.account,
      });
    } catch (e) {
      console.log(`    skip ${user}: ${e.shortMessage ?? e.message}`);
      continue;
    }
    const hash = await keeper.writeContract(sim.request);
    const r = await publicClient.waitForTransactionReceipt({ hash });
    const after = await publicClient.readContract({ address: RB, abi: rescueBidAbi, functionName: "quote", args: [user] });
    console.log(`    flashRescue ${r.status} ${hash} · HF ${hf} -> ${Number(formatUnits(after.healthFactor, 18)).toFixed(4)}`);
  }
}

await pass();
if (process.argv.includes("--watch")) setInterval(() => pass().catch((e) => console.error(e.shortMessage ?? e)), 15_000);
