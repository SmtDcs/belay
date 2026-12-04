# Jury Q&A prep

**Why would a borrower pay a keeper at all?** Because the alternative is 5% to a liquidator on up to half the debt. RescueBid costs 0.5–2% on just enough debt to reach the target HF.

**Why would a keeper do it?** Collateral worth the repaid USDC plus the bonus, in one transaction, with no capital locked. The bonus rises as HF falls, so the first keeper at an acceptable price wins.

**What stops a keeper from draining the borrower's approval?** Collateral is computed from the amount Aave actually repaid, the repay is capped at the quote, each rescue is capped by `maxSeizePerRescue`, and the HF must improve and must not overshoot the target. The borrower chooses the approval size and can revoke it.

**What if the price crashes through the trigger?** If HF is above (1 + bonus) × LT of the collateral (≈ 0.88 for WAVAX), a rescue still improves health. Below that, or if the projected HF would stay below 1, RescueBid refuses and Aave's normal liquidation applies. Tested with 8% and 40% drops.

**Oracle risk?** The same AaveOracle (Chainlink) that Aave's own liquidations use, so no new oracle surface.

**Isn't this Morpho's pre-liquidation / DeFi Saver?** Same mechanism family as Morpho pre-liquidation, which exists only on Morpho Blue. DeFi Saver is not on Avalanche and needs a smart-wallet migration; RescueBid works on the existing Aave position with one approval.

**Doesn't Aave V4 fix this?** V4's variable liquidation bonus starts below HF 1. RescueBid acts before that; a V4 adapter is next.

**Business model?** 10% of each keeper bonus to the treasury, immutable in the contract.

**What is mocked?** Nothing. The demo position is opened at 78% LTV because the live testnet oracle price cannot be moved.

**Why only one keeper on Fuji?** It is a testnet; competition is shown by the bonus curve and the tests. Anyone can run `pnpm keeper` or press Rescue in the UI.
