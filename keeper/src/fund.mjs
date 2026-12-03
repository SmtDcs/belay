// One-off: distributes test AVAX from the FUNDER wallet to the deployer, borrower and keeper wallets.
import { parseEther, formatEther } from "viem";
import { publicClient, wallet, address } from "./env.mjs";

const funder = wallet("FUNDER");
const plan = [
  ["BORROWER", "0.30"],
  ["KEEPER", "0.10"],
  ["DEPLOYER", "0.0985"],
];

console.log("funder", funder.account.address, formatEther(await publicClient.getBalance({ address: funder.account.address })), "AVAX");
for (const [role, amount] of plan) {
  const to = address(role);
  const hash = await funder.sendTransaction({ to, value: parseEther(amount) });
  const r = await publicClient.waitForTransactionReceipt({ hash });
  console.log(role, to, amount, "AVAX", r.status, hash);
}
for (const [role] of plan) {
  console.log(role, formatEther(await publicClient.getBalance({ address: address(role) })), "AVAX");
}
