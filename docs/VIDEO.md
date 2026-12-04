# Demo video script (2.5 minutes at most)

**0:00–0:20 · Problem.** "On Avalanche, Aave V3 holds about $110M of loans. When a position's health factor drops below 1, a liquidator takes collateral with a 5% penalty. On Ethereum borrowers use DeFi Saver to deleverage first; on Avalanche that does not exist."

**0:20–0:45 · Idea.** "RescueBid: the borrower sets a rule once. When HF falls below their trigger, any keeper can repay part of the debt and take the equivalent collateral plus 0.5–2%, stopping exactly at the target HF. The bonus grows as HF falls, so keepers compete. The position stays open."

**0:45–1:45 · Live demo (frontend on Fuji).**
1. My position: borrower wallet, 0.25 WAVAX collateral, USDC debt, HF 1.10 (red zone).
2. Protection: limited aWAVAX approval, rule trigger 1.20 / target 1.45 / bonus 0.5–2%, registered.
3. Keeper desk: the position shows as rescuable, repay ≈ 0.74 USDC, bonus ≈ 1.23%. Press Rescue (or show the keeper bot output).
4. HF moves to 1.45; Rescue history links to the transaction on Snowtrace.

**1:45–2:15 · Why it is safe.** "Collateral is computed from what Aave actually repaid, never the keeper's input. A keeper cannot overshoot the target or leave the position half-rescued. No admin, no upgrade, no funds held. Fork tests cover 8% and 40% price drops; Gemini audited it twice, all findings fixed."

**2:15–2:30 · Close.** "Real Aave, real Chainlink price, real Circle USDC, nothing mocked. Next: mainnet on Avalanche and an Aave V4 adapter."
