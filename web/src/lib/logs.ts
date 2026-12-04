import { createPublicClient, http, type Address, type PublicClient } from "viem";
import { avalancheFuji } from "viem/chains";
import { fujiConfig, isRescueBidDeployed, rescueBidAbi } from "@/config/abis";

// The official Fuji RPC caps eth_getLogs at 100 blocks; publicnode serves wide ranges, so event scans use it.
export const LOGS_RPC_URL = "https://avalanche-fuji-c-chain-rpc.publicnode.com";
const logsClient = createPublicClient({ chain: avalancheFuji, transport: http(LOGS_RPC_URL) });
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
}

export interface RescueBidLogsResult {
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

export async function fetchRescueBidLogs(
  publicClient: PublicClient,
): Promise<RescueBidLogsResult> {
  if (!isRescueBidDeployed) {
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

  const registeredEvent = rescueBidAbi.find(
    (item) => item.type === "event" && item.name === "Registered",
  )!;
  const unregisteredEvent = rescueBidAbi.find(
    (item) => item.type === "event" && item.name === "Unregistered",
  )!;
  const rescuedEvent = rescueBidAbi.find(
    (item) => item.type === "event" && item.name === "Rescued",
  )!;

  for (let i = 0; i < ranges.length; i += CONCURRENCY) {
    const batch = ranges.slice(i, i + CONCURRENCY);
    const batchResults = await Promise.all(
      batch.map(async ({ fromBlock, toBlock }) => {
        const [regLogs, unregLogs, resLogs] = await Promise.all([
          logsClient.getLogs({
            address: fujiConfig.rescueBid,
            event: registeredEvent,
            fromBlock,
            toBlock,
          }),
          logsClient.getLogs({
            address: fujiConfig.rescueBid,
            event: unregisteredEvent,
            fromBlock,
            toBlock,
          }),
          logsClient.getLogs({
            address: fujiConfig.rescueBid,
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

  return {
    borrowers: activeBorrowers,
    rescues: rescuesRaw,
    latestBlock,
    scannedFromBlock,
  };
}
