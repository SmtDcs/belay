# Demo video script (2.5 minutes at most)

**0:00–0:20 · Problem.** "On Avalanche, Aave V3 holds about $110M of loans. When a position's health factor drops below 1, a liquidator takes collateral with a 5% penalty. On Ethereum borrowers use DeFi Saver; on Avalanche that does not exist."

**0:20–0:50 · Idea & Avalanche Architecture.** "Belay solves this in two layers. First, `RescueBid`: the borrower sets a rule once, and keepers repay just enough debt to lift HF back to target for a 0.5–2% linear bonus. Second, `FlashRescue`: any keeper starting with **zero USDC** atomically flash-borrows USDC from Aave V3, rescues the borrower, and swaps the seized WAVAX through Avalanche-native **LFJ V2.2 Liquidity Book** in one sub-2-second C-Chain transaction."

**0:50–1:55 · Live demo (frontend on Fuji).**
1. **Your Aave position** (no wallet needed, preview mode of our live Fuji borrower): WAVAX collateral, Circle USDC debt.
2. **Protection**: limited aWAVAX approval, trigger 1.20 / target 1.45, bonus 0.5–2%.
3. **Keeper desk**: live `quote()` and `previewFlashRescue()` estimates, with the **Flash Rescue ($0)** button alongside standard **Rescue**.
4. **Rescue history**: point to the top **`FLASH · $0 CAP`** row (`0x0885d0…8e35`): a keeper starting with `0 USDC` flash-borrowed `0.39 USDC`, swapped collateral via LFJ V2.2, earned `+0.0029 USDC` net profit, and lifted HF from `1.09` to `1.45` in one transaction. Click **View transaction ↗** to show Snowtrace (`Success`). Do not quote the live drifting HF.

**1:55–2:15 · Security.** "Collateral is computed from what Aave actually repaid, never the keeper's input. `FlashRescue` enforces callback authenticity, `nonReentrant` + in-flight locks, zero leftover approvals, and atomic profit checks. 28 Fuji fork tests pass, Slither is clean, and independent AI security audits passed."

**2:15–2:30 · Close.** "Real Aave V3 flash loans, real LFJ V2.2 Liquidity Book, real Chainlink price, real Circle USDC — nothing mocked. Next: Avalanche mainnet and an Aave V4 adapter."
