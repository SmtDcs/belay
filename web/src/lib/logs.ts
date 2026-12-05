import { createPublicClient, fallback, http, type Address } from "viem";
import { avalancheFuji } from "viem/chains";
import {
  flashRescueAbi,
  fujiConfig,
  isFlashRescueDeployed,
  isBelayDeployed,
  belayAbi,
} from "@/config/abis";

// The official Fuji RPC caps eth_getLogs at 100 blocks; publicnode and drpc serve wide ranges reliably.
export const LOGS_RPC_URL = "https://avalanche-fuji-c-chain-rpc.publicnode.com";
const logsClient = createPublicClient({
  chain: avalancheFuji,
  transport: fallback([
    http(LOGS_RPC_URL, { retryCount: 1, timeout: 10_000 }),
    http("https://avalanche-fuji.drpc.org", { retryCount: 1, timeout: 10_000 }),
  ]),
});
const MAX_CHUNK_SIZE = 50000n;
const CONCURRENCY = 4;

export interface ActiveBorrowerEvent {
  user: Address;
  collateral: Address;
  debt: Address;
  triggerHFBps: number;
  targetHFBps: number;
  minBonusBps: number;
  maxBonusBps: number;
  maxSeizePerRescue: bigint;
  blockNumber: bigint;
  logIndex: number;
  transactionHash: `0x${string}`;
}

export interface FlashRescueDetails {
  keeper: Address;
  borrowed: bigint;
  repaid: bigint;
  collateralSold: bigint;
  debtOut: bigint;
  premium: bigint;
  profit: bigint;
}

export interface RescuedEventEntry {
  user: Address;
  keeper: Address;
  repaid: bigint;
  seized: bigint;
  keeperCollateralOut: bigint;
  protocolFee: bigint;
  bonusBps: bigint;
  hfBefore: bigint;
  hfAfter: bigint;
  blockNumber: bigint;
  logIndex: number;
  transactionHash: `0x${string}`;
  flash?: FlashRescueDetails;
}

export interface BelayLogsResult {
  borrowers: ActiveBorrowerEvent[];
  rescues: RescuedEventEntry[];
  latestBlock: bigint;
  scannedFromBlock: bigint;
}

interface BlockRange {
  fromBlock: bigint;
  toBlock: bigint;
}

function buildBlockRangesNewestFirst(
  fromBlock: bigint,
  toBlock: bigint,
): BlockRange[] {
  if (toBlock < fromBlock) return [];
  const ranges: BlockRange[] = [];
  let end = toBlock;
  while (end >= fromBlock) {
    const start =
      end - fromBlock >= MAX_CHUNK_SIZE ? end - MAX_CHUNK_SIZE + 1n : fromBlock;
    ranges.push({ fromBlock: start, toBlock: end });
    if (start === 0n || start <= fromBlock) break;
    end = start - 1n;
  }
  return ranges;
}

function isAfter(
  aBlock: bigint,
  aIndex: number,
  bBlock: bigint,
  bIndex: number,
): boolean {
  if (aBlock !== bBlock) return aBlock > bBlock;
  return aIndex > bIndex;
}

export async function fetchBelayLogs(): Promise<BelayLogsResult> {
  if (!isBelayDeployed) {
    return {
      borrowers: [],
      rescues: [],
      latestBlock: 0n,
      scannedFromBlock: 0n,
    };
  }

  const latestBlock = await logsClient.getBlockNumber();
  const configuredStart = BigInt(fujiConfig.deployBlock);
  const scannedFromBlock =
    configuredStart > 0n
      ? configuredStart
      : latestBlock > 20000n
        ? latestBlock - 20000n
        : 0n;

  const ranges = buildBlockRangesNewestFirst(scannedFromBlock, latestBlock);

  const registeredRaw: ActiveBorrowerEvent[] = [];
  const unregisteredRaw: { user: Address; blockNumber: bigint; logIndex: number }[] = [];
  const rescuesRaw: RescuedEventEntry[] = [];

  const registeredEvent = belayAbi.find(
    (item) => item.type === "event" && item.name === "Registered",
  )!;
  const unregisteredEvent = belayAbi.find(
    (item) => item.type === "event" && item.name === "Unregistered",
  )!;
  const rescuedEvent = belayAbi.find(
    (item) => item.type === "event" && item.name === "Rescued",
  )!;

  for (let i = 0; i < ranges.length; i += CONCURRENCY) {
    const batch = ranges.slice(i, i + CONCURRENCY);
    const batchResults = await Promise.all(
      batch.map(async ({ fromBlock, toBlock }) => {
        const [regLogs, unregLogs, resLogs] = await Promise.all([
          logsClient.getLogs({
            address: fujiConfig.belay,
            event: registeredEvent,
            fromBlock,
            toBlock,
          }),
          logsClient.getLogs({
            address: fujiConfig.belay,
            event: unregisteredEvent,
            fromBlock,
            toBlock,
          }),
          logsClient.getLogs({
            address: fujiConfig.belay,
            event: rescuedEvent,
            fromBlock,
            toBlock,
          }),
        ]);
        return { regLogs, unregLogs, resLogs };
      }),
    );

    for (const { regLogs, unregLogs, resLogs } of batchResults) {
      for (const log of regLogs) {
        if (
          !log.args.user ||
          !log.args.collateral ||
          !log.args.debt ||
          log.args.triggerHFBps === undefined ||
          log.args.targetHFBps === undefined ||
          log.args.minBonusBps === undefined ||
          log.args.maxBonusBps === undefined ||
          log.args.maxSeizePerRescue === undefined
        ) {
          continue;
        }
        registeredRaw.push({
          user: log.args.user,
          collateral: log.args.collateral,
          debt: log.args.debt,
          triggerHFBps: log.args.triggerHFBps,
          targetHFBps: log.args.targetHFBps,
          minBonusBps: log.args.minBonusBps,
          maxBonusBps: log.args.maxBonusBps,
          maxSeizePerRescue: log.args.maxSeizePerRescue,
          blockNumber: log.blockNumber,
          logIndex: log.logIndex,
          transactionHash: log.transactionHash,
        });
      }

      for (const log of unregLogs) {
        if (!log.args.user) continue;
        unregisteredRaw.push({
          user: log.args.user,
          blockNumber: log.blockNumber,
          logIndex: log.logIndex,
        });
      }

      for (const log of resLogs) {
        if (
          !log.args.user ||
          !log.args.keeper ||
          log.args.repaid === undefined ||
          log.args.seized === undefined ||
          log.args.keeperCollateralOut === undefined ||
          log.args.protocolFee === undefined ||
          log.args.bonusBps === undefined ||
          log.args.hfBefore === undefined ||
          log.args.hfAfter === undefined
        ) {
          continue;
        }
        rescuesRaw.push({
          user: log.args.user,
          keeper: log.args.keeper,
          repaid: log.args.repaid,
          seized: log.args.seized,
          keeperCollateralOut: log.args.keeperCollateralOut,
          protocolFee: log.args.protocolFee,
          bonusBps: log.args.bonusBps,
          hfBefore: log.args.hfBefore,
          hfAfter: log.args.hfAfter,
          blockNumber: log.blockNumber,
          logIndex: log.logIndex,
          transactionHash: log.transactionHash,
        });
      }
    }
  }

  // Dedupe latest Registered per user
  const latestRegByUser = new Map<string, ActiveBorrowerEvent>();
  for (const reg of registeredRaw) {
    const key = reg.user.toLowerCase();
    const prev = latestRegByUser.get(key);
    if (!prev || isAfter(reg.blockNumber, reg.logIndex, prev.blockNumber, prev.logIndex)) {
      latestRegByUser.set(key, reg);
    }
  }

  // Track latest Unregistered per user
  const latestUnregByUser = new Map<string, { blockNumber: bigint; logIndex: number }>();
  for (const unreg of unregisteredRaw) {
    const key = unreg.user.toLowerCase();
    const prev = latestUnregByUser.get(key);
    if (!prev || isAfter(unreg.blockNumber, unreg.logIndex, prev.blockNumber, prev.logIndex)) {
      latestUnregByUser.set(key, {
        blockNumber: unreg.blockNumber,
        logIndex: unreg.logIndex,
      });
    }
  }

  // Keep only borrowers whose latest Registered is after any Unregistered, newest first
  const activeBorrowers: ActiveBorrowerEvent[] = [];
  for (const [key, reg] of latestRegByUser.entries()) {
    const unreg = latestUnregByUser.get(key);
    if (
      unreg &&
      isAfter(unreg.blockNumber, unreg.logIndex, reg.blockNumber, reg.logIndex)
    ) {
      continue;
    }
    activeBorrowers.push(reg);
  }

  activeBorrowers.sort((a, b) => {
    if (a.blockNumber !== b.blockNumber) return a.blockNumber > b.blockNumber ? -1 : 1;
    return b.logIndex - a.logIndex;
  });

  rescuesRaw.sort((a, b) => {
    if (a.blockNumber !== b.blockNumber) return a.blockNumber > b.blockNumber ? -1 : 1;
    return b.logIndex - a.logIndex;
  });

  if (isFlashRescueDeployed) {
    try {
      const flashStart =
        fujiConfig.flashRescueDeployBlock > 0
          ? BigInt(fujiConfig.flashRescueDeployBlock)
          : scannedFromBlock;
      const flashRanges = buildBlockRangesNewestFirst(flashStart, latestBlock);
      const flashEvent = flashRescueAbi.find(
        (item) => item.type === "event" && item.name === "FlashRescued",
      )!;
      const flashByTx = new Map<string, FlashRescueDetails>();

      for (let i = 0; i < flashRanges.length; i += CONCURRENCY) {
        const batch = flashRanges.slice(i, i + CONCURRENCY);
        const batchLogs = await Promise.all(
          batch.map(({ fromBlock, toBlock }) =>
            logsClient.getLogs({
              address: fujiConfig.flashRescue,
              event: flashEvent,
              fromBlock,
              toBlock,
            }),
          ),
        );
        for (const logs of batchLogs) {
          for (const log of logs) {
            if (
              !log.args.keeper ||
              log.args.borrowed === undefined ||
              log.args.repaid === undefined ||
              log.args.collateralSold === undefined ||
              log.args.debtOut === undefined ||
              log.args.premium === undefined ||
              log.args.profit === undefined
            ) {
              continue;
            }
            flashByTx.set(log.transactionHash.toLowerCase(), {
              keeper: log.args.keeper,
              borrowed: log.args.borrowed,
              repaid: log.args.repaid,
              collateralSold: log.args.collateralSold,
              debtOut: log.args.debtOut,
              premium: log.args.premium,
              profit: log.args.profit,
            });
          }
        }
      }

      for (const entry of rescuesRaw) {
        const flash = flashByTx.get(entry.transactionHash.toLowerCase());
        if (flash) entry.flash = flash;
      }
    } catch {
      // Keep Belay history and Keeper Desk working even if FlashRescued log scan fails
    }
  }

  return {
    borrowers: activeBorrowers,
    rescues: rescuesRaw,
    latestBlock,
    scannedFromBlock,
  };
}
