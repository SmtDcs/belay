// Deploys FlashRescue to Avalanche Fuji against the live RescueBid deployment and updates
// deployments/fuji.json and web/src/config/fuji.json without altering RescueBid.
// Usage: pnpm deploy:flash
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { encodeAbiParameters } from "viem";
import { publicClient, wallet } from "./env.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const artifact = JSON.parse(readFileSync(resolve(root, "contracts/out/FlashRescue.sol/FlashRescue.json"), "utf8"));
const existing = JSON.parse(readFileSync(resolve(root, "deployments/fuji.json"), "utf8"));

const LB_FACTORY = "0xb43120c4745967fa9b93E79C149E66B0f2D6Fe0c";
const LB_ROUTER = "0x18556DA13313f3532c54711497A8FedAC273220E";
const DEFAULT_BIN_STEP = 25;

const deployer = wallet("DEPLOYER");
const args = [existing.pool, existing.rescueBid, LB_ROUTER];

const hash = await deployer.deployContract({
  abi: artifact.abi,
  bytecode: artifact.bytecode.object,
  args,
});
const receipt = await publicClient.waitForTransactionReceipt({ hash });
if (receipt.status !== "success" || !receipt.contractAddress) throw new Error(`deploy failed ${hash}`);
console.log("FlashRescue", receipt.contractAddress, "block", receipt.blockNumber, "tx", hash);

const updated = {
  ...existing,
  flashRescue: receipt.contractAddress,
  flashRescueDeployTx: hash,
  flashRescueDeployBlock: Number(receipt.blockNumber),
  lbFactory: LB_FACTORY,
  lbRouter: LB_ROUTER,
  defaultBinStep: DEFAULT_BIN_STEP,
};
writeFileSync(resolve(root, "deployments/fuji.json"), JSON.stringify(updated, null, 2) + "\n");
writeFileSync(resolve(root, "web/src/config/fuji.json"), JSON.stringify(updated, null, 2) + "\n");
console.log("updated deployments/fuji.json and web/src/config/fuji.json");
console.log(
  "constructor-args",
  encodeAbiParameters(
    [
      { type: "address" },
      { type: "address" },
      { type: "address" },
    ],
    args,
  ),
);
