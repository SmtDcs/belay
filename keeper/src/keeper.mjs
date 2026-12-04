// RescueBid keeper bot: finds registered borrowers, quotes them and rescues the ones that are rescuable.
// Usage: pnpm keeper            (one pass)
//        pnpm keeper --watch    (poll every 15 s)
import { createPublicClient, erc20Abi, formatUnits, http, maxUint256 } from "viem";
import { avalancheFuji } from "viem/chains";
import { publicClient, wallet } from "./env.mjs";
import { deployment, rescueBidAbi } from "./config.mjs";

const keeper = wallet("KEEPER");
const RB = deployment.rescueBid;
const CHUNK = 50_000n;
// The official Fuji RPC caps eth_getLogs at 100 blocks; publicnode serves wide ranges for event scans.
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
  console.log(`keeper ${keeper.account.address} · ${users.length} registered borrower(s)`);
  for (const user of users) {
    const q = await publicClient.readContract({ address: RB, abi: rescueBidAbi, functionName: "quote", args: [user] });
    const hf = Number(formatUnits(q.healthFactor, 18)).toFixed(4);
    if (!q.rescuable) {
      console.log(`  ${user} HF ${hf} · not rescuable`);
      continue;
    }
    const balance = await publicClient.readContract({ address: deployment.usdc, abi: erc20Abi, functionName: "balanceOf", args: [keeper.account.address] });
    const repay = q.maxRepay > balance ? balance : q.maxRepay;
    console.log(`  ${user} HF ${hf} · bonus ${Number(q.bonusBps) / 100}% · repay ${formatUnits(repay, 6)} USDC`);
    if (repay === 0n) continue;
    const allowance = await publicClient.readContract({ address: deployment.usdc, abi: erc20Abi, functionName: "allowance", args: [keeper.account.address, RB] });
    if (allowance < repay) {
      const h = await keeper.writeContract({ address: deployment.usdc, abi: erc20Abi, functionName: "approve", args: [RB, maxUint256] });
      await publicClient.waitForTransactionReceipt({ hash: h });
      console.log(`    approve USDC ${h}`);
    }
    const minOut = (q.keeperCollateralOut * repay) / q.maxRepay * 99n / 100n;
    let sim;
    try {
      sim = await publicClient.simulateContract({
        address: RB,
        abi: rescueBidAbi,
        functionName: "rescue",
        args: [user, repay, minOut],
        account: keeper.account,
      });
    } catch (e) {
      console.log(`    skip ${user}: ${e.shortMessage ?? e.message}`);
      continue;
    }
    const hash = await keeper.writeContract(sim.request);
    const r = await publicClient.waitForTransactionReceipt({ hash });
    const after = await publicClient.readContract({ address: RB, abi: rescueBidAbi, functionName: "quote", args: [user] });
    console.log(`    rescue ${r.status} ${hash} · HF ${hf} -> ${Number(formatUnits(after.healthFactor, 18)).toFixed(4)}`);
  }
}

await pass();
if (process.argv.includes("--watch")) setInterval(() => pass().catch((e) => console.error(e.shortMessage ?? e)), 15_000);
