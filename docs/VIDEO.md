# Demo video script (2.5 minutes at most)

**0:00–0:20 · Problem.** "On Avalanche, Aave V3 holds about $110M in active loans. When a position's health factor drops below 1, liquidators take collateral with a 5 to 9% penalty — 9% on Avalanche mainnet WAVAX. On other chains borrowers use DeFi Saver; on Avalanche that does not exist."

**0:20–0:55 · Idea & Avalanche Architecture.** "Belay solves this in two layers directly on C-Chain. First, `RescueBid`: borrowers keep their existing Aave V3 position, set one guardrail rule, and pay just a 0.5 to 2% bonus scaled linearly in health factor to restore safety. Second, `FlashRescue`: any keeper starting with **zero USDC** atomically flash-borrows USDC from Aave V3, rescues the borrower, and swaps the seized WAVAX through Avalanche-native **LFJ V2.2 Liquidity Book** in one transaction. At Avalanche C-Chain gas (~$0.06 on mainnet), a $10,000 rescue at 1.25% nets a keeper roughly $82 after flash, swap, and protocol fees while saving the borrower $775 versus a 9% liquidation."

**0:55–1:55 · Live demo (frontend on Fuji).**
1. **Protect tab (`https://rescuebid.vercel.app/app`)**: preview mode opens cleanly on our live Fuji borrower — left card shows WAVAX collateral, Circle USDC debt, and live Health Factor safety spectrum gauge; right card shows the Protection Guardrail (Balanced preset `1.20 → 1.45`, `0.5–2%` bonus, limited aWAVAX approval cap).
2. **Keeper Desk tab**: click `Keeper Desk` in the top header; note the `$0 USDC` FlashRescue route KPI and explain that our demo borrower is safely in `Standby` at HF 1.45 (fresh positions below 1.20 activate **Flash Rescue ($0)** and **Rescue**).
3. **History tab**: click `History` and point to the featured `LIVE FUJI PROOF` card and top **`FLASH · $0 CAP`** row (`0x0885d0…8e35`): we emptied the keeper wallet to `0 USDC` and seeded an oracle-aligned Fuji LFJ V2.2 pool (`binStep=25`), then `FlashRescue` flash-borrowed `0.39 USDC`, lifted HF from `1.09` to `1.45`, and swept `+0.0029 USDC` profit net of fees and Fuji gas. Click **View transaction ↗** to show Snowtrace (`Success`). Do not quote the live drifting HF.

**1:55–2:15 · Security.** "Seized collateral is computed strictly from what Aave actually repaid, never the keeper's input. `FlashRescue` enforces callback authenticity, `nonReentrant` + in-flight locks, zero leftover approvals, and atomic profit checks. All 28 Fuji fork tests pass, Slither reports 0 high or medium findings, and AI-assisted security reviews caught 0 high/medium issues."

**2:15–2:30 · Close.** "Real Aave V3 flash loans, real LFJ V2.2 Liquidity Book, real Chainlink oracle, real Circle USDC — nothing mocked. Next: Avalanche mainnet and an Aave V4 Spoke adapter."
