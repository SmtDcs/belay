// Loads the repo-root environment file (Fuji-only throwaway keys). Never prints secrets.
import { config } from "dotenv";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { createPublicClient, createWalletClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { avalancheFuji } from "viem/chains";

const here = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(here, "../..", ".env"), quiet: true });

export const RPC = process.env.FUJI_RPC_URL || "https://api.avax-test.network/ext/bc/C/rpc";
export const publicClient = createPublicClient({ chain: avalancheFuji, transport: http(RPC) });

export function wallet(role) {
  const pk = process.env[`${role}_PRIVATE_KEY`];
  if (!pk) throw new Error(`${role}_PRIVATE_KEY missing`);
  const account = privateKeyToAccount(pk.startsWith("0x") ? pk : `0x${pk}`);
  return createWalletClient({ account, chain: avalancheFuji, transport: http(RPC) });
}

export function address(role) {
  return process.env[`${role}_ADDRESS`];
}
