// Deploys Belay to Avalanche Fuji from the Foundry build output and writes the single source of truth
// deployments/fuji.json (also copied to web/src/config/fuji.json for the frontend).
// Treasury = deployer address. Usage: pnpm deploy:fuji
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { encodeDeployData } from "viem";
import { publicClient, wallet } from "./env.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const artifact = JSON.parse(readFileSync(resolve(root, "contracts/out/Belay.sol/Belay.json"), "utf8"));

const POOL = "0x8B9b2AF4afB389b4a70A474dfD4AdCD4a302bb40";
const ORACLE = "0xd36338d0F231446b36008310f1DE0812784ADeBC";
const FEE_BPS = 1000n;

const deployer = wallet("DEPLOYER");
const treasury = deployer.account.address;
const hash = await deployer.deployContract({
  abi: artifact.abi,
  bytecode: artifact.bytecode.object,
  args: [POOL, ORACLE, treasury, FEE_BPS],
});
const receipt = await publicClient.waitForTransactionReceipt({ hash });
if (receipt.status !== "success" || !receipt.contractAddress) throw new Error(`deploy failed ${hash}`);
console.log("Belay", receipt.contractAddress, "block", receipt.blockNumber, "tx", hash);

let prev = {};
try {
  prev = JSON.parse(readFileSync(resolve(root, "deployments/fuji.json"), "utf8"));
} catch {
  prev = {};
}

const deployment = {
  chainId: 43113,
  belay: receipt.contractAddress,
  deployTx: hash,
  deployBlock: Number(receipt.blockNumber),
  treasury,
  protocolFeeBps: Number(FEE_BPS),
  pool: POOL,
  oracle: ORACLE,
  wavax: "0xd00ae08403B9bbb9124bB305C09058E32C39A48c",
  aWavax: "0x50902e21C8CfB5f2e45127c1Bbcd6B985119b433",
  usdc: "0x5425890298aed601595a70AB815c96711a31Bc65",
  explorer: "https://testnet.snowtrace.io",
  ...(prev.flashRescue ? { flashRescue: prev.flashRescue } : {}),
  ...(prev.flashRescueDeployTx
    ? { flashRescueDeployTx: prev.flashRescueDeployTx }
    : {}),
  ...(prev.flashRescueDeployBlock !== undefined
    ? { flashRescueDeployBlock: prev.flashRescueDeployBlock }
    : {}),
  ...(prev.lbFactory ? { lbFactory: prev.lbFactory } : {}),
  ...(prev.lbRouter ? { lbRouter: prev.lbRouter } : {}),
  ...(prev.lbPair ? { lbPair: prev.lbPair } : {}),
  ...(prev.defaultBinStep ? { defaultBinStep: prev.defaultBinStep } : {}),
};
mkdirSync(resolve(root, "deployments"), { recursive: true });
writeFileSync(resolve(root, "deployments/fuji.json"), JSON.stringify(deployment, null, 2) + "\n");
writeFileSync(resolve(root, "web/src/config/fuji.json"), JSON.stringify(deployment, null, 2) + "\n");
console.log("wrote deployments/fuji.json and web/src/config/fuji.json");
// constructor args for explorer verification
console.log("constructor-args", encodeDeployData({ abi: artifact.abi, bytecode: "0x", args: [POOL, ORACLE, treasury, FEE_BPS] }));
