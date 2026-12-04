# Jury Q&A prep

**Why would a borrower pay a keeper at all?** Because the alternative is 5% to a liquidator on up to half the debt. Belay costs 0.5–2% on just enough debt to reach the target HF.

**Why would a keeper do it — and do they need upfront USDC?** With `FlashRescue`, keepers need **$0 USDC** (only AVAX gas). In one atomic transaction, `FlashRescue` takes a 5 bps Aave V3 `flashLoanSimple`, executes `RescueBid.rescue()`, withdraws `WAVAX`, swaps it on Avalanche-native **LFJ V2.2 Liquidity Book** (`binStep = 25`), repays the flash loan, and sends net USDC profit to the keeper. On Fuji, a 0-USDC keeper earned `+0.002885 USDC` net profit on a `0.390965 USDC` rescue (`0x0885d0…8e35`).

**Why Avalanche specifically?** Four concrete reasons: (1) Helicon's ~1.5–2s finality lets tight pre-liquidation auctions clear before HF drops below 1.00; (2) ~$0.001 C-Chain fees keep sub-dollar rescues net-profitable; (3) `FlashRescue` composes natively with Avalanche's **LFJ V2.2 Liquidity Book** discrete bins; (4) ~$110M of Aave V3 borrows on Avalanche currently lack DeFi Saver automation.

**What stops a keeper from draining the borrower's approval?** Collateral is computed from the amount Aave actually repaid, the repay is capped at the quote, each rescue is capped by `maxSeizePerRescue`, and the HF must improve and must not overshoot the target. In `FlashRescue`, `executeOperation` enforces `msg.sender == POOL`, `initiator == address(this)`, `_inFlightUser`, and post-swap profitability, resetting all approvals to 0.

**What if the price crashes through the trigger?** If HF is above `(1 + bonus) × LT_col` (≈ 0.88 for WAVAX), a rescue still improves health. Below that, or if the LFJ V2.2 swap is unprofitable, `FlashRescue` reverts atomically without touching the borrower and Aave's normal liquidation applies. Tested with 8% and 40% drops.

**Oracle risk?** The same AaveOracle (Chainlink) that Aave's own liquidations use, plus post-swap `balanceOf >= amount + premium + minProfit` slippage enforcement against live LFJ V2.2 bins.

**Isn't this Morpho's pre-liquidation / DeFi Saver?** Same mechanism family as Morpho pre-liquidation, which exists only on Morpho Blue. DeFi Saver is not on Avalanche and requires smart-wallet migration; Belay works on existing Aave V3 positions with one approval, and adds $0-capital LFJ V2.2 flash execution.

**Doesn't Aave V4 fix this?** V4's variable liquidation bonus starts below HF 1. Belay acts before that; a V4 adapter is next.

**Business model?** 10% of each keeper bonus goes to the treasury (`PROTOCOL_FEE_BPS = 1000`, immutable in `RescueBid.sol`).

**What is mocked?** Nothing. Aave V3, Chainlink AVAX/USD, Circle USDC, and our LFJ V2.2 `(CircleUSDC, WAVAX, binStep=25)` pool are all live on Fuji. Only the starting HF is opened at ~78–79% LTV because the live oracle price cannot be moved.

**Why only one keeper on Fuji?** It is a testnet; competition is shown by the bonus curve and the 28 fork tests. Anyone with only AVAX gas can run `pnpm keeper:flash` or click **Flash Rescue ($0)** in the UI.
