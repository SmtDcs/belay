// Creates (if absent) and seeds the LFJ V2.2 (CircleUSDC, WAVAX, binStep=25) pair on Avalanche Fuji
// anchored at the live Aave/Chainlink oracle price. Requires ~20 Circle USDC + ~0.25 AVAX on DEPLOYER.
// Usage: pnpm pool:setup [usdcAmount=20] [wavaxAmount=0.2]
import { erc20Abi, formatEther, formatUnits, parseEther, parseUnits, zeroAddress } from "viem";
import { publicClient, wallet } from "./env.mjs";
import { deployment, lbFactoryAbi, lbPairAbi, lbRouterAbi, oracleAbi, wavaxAbi } from "./config.mjs";

const signer = wallet("DEPLOYER");
const me = signer.account.address;
const binStep = deployment.defaultBinStep ?? 25;
const usdcAmount = parseUnits(process.argv[2] ?? "20", 6);
const wavaxAmount = parseEther(process.argv[3] ?? "0.2");
const { usdc, wavax, oracle, lbFactory, lbRouter } = deployment;

const wavaxPriceRaw = await publicClient.readContract({ address: oracle, abi: oracleAbi, functionName: "getAssetPrice", args: [wavax] });
const usdPerAvax = Number(wavaxPriceRaw) / 1e8;
const activeId = 2 ** 23 + Math.round(Math.log(1e12 / usdPerAvax) / Math.log(1 + binStep / 10_000));
console.log(`oracle WAVAX $${usdPerAvax.toFixed(4)} -> exact activeId=${activeId} (binStep=${binStep})`);

let info = await publicClient.readContract({
  address: lbFactory,
  abi: lbFactoryAbi,
  functionName: "getLBPairInformation",
  args: [usdc, wavax, BigInt(binStep)],
});

if (info.LBPair.toLowerCase() === zeroAddress.toLowerCase()) {
  const createHash = await signer.writeContract({
    address: lbFactory,
    abi: lbFactoryAbi,
    functionName: "createLBPair",
    args: [usdc, wavax, activeId, binStep],
  });
  const createRc = await publicClient.waitForTransactionReceipt({ hash: createHash });
  console.log(`createLBPair ${createRc.status} ${createHash}`);
  info = await publicClient.readContract({
    address: lbFactory,
    abi: lbFactoryAbi,
    functionName: "getLBPairInformation",
    args: [usdc, wavax, BigInt(binStep)],
  });
}
const pair = info.LBPair;
const tokenX = await publicClient.readContract({ address: pair, abi: lbPairAbi, functionName: "getTokenX" });
if (tokenX.toLowerCase() !== usdc.toLowerCase()) throw new Error(`unexpected tokenX ${tokenX}`);
const currentActive = Number(await publicClient.readContract({ address: pair, abi: lbPairAbi, functionName: "getActiveId" }));
console.log(`LFJ V2.2 pair ${pair} activeId=${currentActive}`);

const usdcBal = await publicClient.readContract({ address: usdc, abi: erc20Abi, functionName: "balanceOf", args: [me] });
if (usdcBal < usdcAmount) {
  throw new Error(`DEPLOYER ${me} needs ${formatUnits(usdcAmount, 6)} Circle USDC, has ${formatUnits(usdcBal, 6)}`);
}

const wavaxBal = await publicClient.readContract({ address: wavax, abi: erc20Abi, functionName: "balanceOf", args: [me] });
if (wavaxBal < wavaxAmount) {
  const wrapAmt = wavaxAmount - wavaxBal;
  const wrapHash = await signer.writeContract({ address: wavax, abi: wavaxAbi, functionName: "deposit", value: wrapAmt });
  await publicClient.waitForTransactionReceipt({ hash: wrapHash });
  console.log(`wrap ${formatEther(wrapAmt)} AVAX -> WAVAX ${wrapHash}`);
}

const usdcAllow = await publicClient.readContract({ address: usdc, abi: erc20Abi, functionName: "allowance", args: [me, lbRouter] });
if (usdcAllow < usdcAmount) {
  const h = await signer.writeContract({ address: usdc, abi: erc20Abi, functionName: "approve", args: [lbRouter, usdcAmount] });
  await publicClient.waitForTransactionReceipt({ hash: h });
  console.log(`approve USDC -> LBRouter ${h}`);
}

const wavaxAllow = await publicClient.readContract({ address: wavax, abi: erc20Abi, functionName: "allowance", args: [me, lbRouter] });
if (wavaxAllow < wavaxAmount) {
  const h = await signer.writeContract({ address: wavax, abi: erc20Abi, functionName: "approve", args: [lbRouter, wavaxAmount] });
  await publicClient.waitForTransactionReceipt({ hash: h });
  console.log(`approve WAVAX -> LBRouter ${h}`);
}

const deltaIds = [];
const distributionX = [];
const distributionY = [];
for (let i = 0; i < 35; i++) {
  const d = i - 10;
  deltaIds.push(BigInt(d));
  if (d < 0) {
    distributionX.push(0n);
    distributionY.push(100_000_000_000_000_000n); // 10 bins * 0.1e18 = 1e18
  } else if (d <= 4) {
    distributionX.push(120_000_000_000_000_000n); // 5 bins * 0.12e18 = 0.60e18
    distributionY.push(0n);
  } else {
    distributionX.push(20_000_000_000_000_000n); // 20 bins * 0.02e18 = 0.40e18
    distributionY.push(0n);
  }
}

const deadline = BigInt(Math.floor(Date.now() / 1000) + 600);
const addHash = await signer.writeContract({
  address: lbRouter,
  abi: lbRouterAbi,
  functionName: "addLiquidity",
  args: [
    {
      tokenX: usdc,
      tokenY: wavax,
      binStep: BigInt(binStep),
      amountX: usdcAmount,
      amountY: wavaxAmount,
      amountXMin: (usdcAmount * 95n) / 100n,
      amountYMin: (wavaxAmount * 95n) / 100n,
      activeIdDesired: BigInt(currentActive),
      idSlippage: 5n,
      deltaIds,
      distributionX,
      distributionY,
      to: me,
      refundTo: me,
      deadline,
    },
  ],
});
const addRc = await publicClient.waitForTransactionReceipt({ hash: addHash });
console.log(`addLiquidity ${addRc.status} ${addHash}`);
