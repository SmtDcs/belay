# Belay

**Pre-liquidation protection for Aave V3 borrowers on Avalanche: keepers save at-risk positions for a 0.5–2% bonus instead of Aave's 5–9% liquidation penalty, and the position stays open.**

---

## 1. At a glance

| | |
|---|---|
| **Event** | DeFi Hackathon · 4Vision × Team1 Türkiye · 2–5 Dec 2026 · Arkhaus İstanbul |
| **Challenge / track** | Lending & Yield (secondary: DeFi Infrastructure & Risk) |
| **Short description** | When an Aave borrower's health factor (HF) drops below 1, liquidators repay up to half the debt and take collateral with a 5% bonus on Fuji (and 5–9% across Avalanche mainnet markets, e.g. 9% on WAVAX). Belay lets a borrower pre-register a rule; once HF falls below their trigger, any keeper can repay part of the debt and receive collateral plus a small bonus that grows linearly from 0.5% to 2% as HF falls, stopping at the target HF. With `FlashRescue`, keepers execute the entire rescue with **$0 upfront USDC** in one atomic transaction using an Aave V3 `flashLoanSimple` and Avalanche-native **LFJ V2.2 Liquidity Book**. Automated protection tools like DeFi Saver are not available on Avalanche, where Aave V3 holds about $110M of active loans. |
| **Repository** | https://github.com/SmtDcs/belay |
| **Live demo** | App: [belay-fi.vercel.app/app](https://belay-fi.vercel.app/app) (live Aave V3 + LFJ V2.2 on Fuji, Core or MetaMask; without a wallet it opens a read-only preview of the real demo borrower). Intro walkthrough: [belay-fi.vercel.app](https://belay-fi.vercel.app) |
| **Demo video** | TODO: link (2.5 minutes at most) |
| **Pitch deck** | N/A |
| **Network** | Avalanche Fuji (43113) |
| **L1 bonus claimed** | No |
| **Tech stack** | Solidity 0.8.24, Foundry, OpenZeppelin, Aave V3 (Pool + FlashLoanSimple), LFJ V2.2 Liquidity Book, Chainlink (via Aave oracle), Next.js 16, wagmi 3, viem 2 |
| **Team** | [Samet](#14-team) |
| **Status** | Working end to end on Fuji: `Belay` and `FlashRescue` deployed and Routescan-verified; real standard rescue (HF 1.0886 → 1.4474) and real **$0-capital** flash rescue via LFJ V2.2 (HF 1.0886 → 1.4474, +0.010615 USDC profit net of Aave/LFJ/protocol fees; Fuji gas <$0.000001 paid in AVAX) executed on chain |

## 2. Event partner technologies

**Partner(s) of this event:** Avalanche (main). DT Cloud and Boundless (supporters).

**Did you use the partner's products?** Yes: Avalanche C-Chain (Fuji), Avalanche-native **LFJ V2.2 Liquidity Book** (Fuji `LBFactory` + `LBRouter` discrete-bin pool for zero-capital flash rescues), the Avalanche Builder Console faucet and C/P bridge for test AVAX, and the Avalanche MCP server for docs and lookups. DT Cloud and Boundless were not needed.

**What Avalanche does in this product:** Belay fills an active ecosystem gap directly on C-Chain alongside Aave V3 (and Avalanche's Aave V4 deployment) and **LFJ V2.2 Liquidity Book**. In `FlashRescue`, a keeper starting with 0 USDC atomically borrows Circle USDC via Aave `flashLoanSimple`, rescues the borrower through `Belay`, withdraws `WAVAX`, and swaps it through discrete **LFJ V2.2** liquidity bins (`binStep = 25`, 25 bps base fee on Fuji; mainnet `WAVAX/USDC` `binStep = 10` at 10 bps, ~$122k liquidity at `0x864d4e5Ee7318e97483DB7EB0912E09F161516EA`) to repay the flash loan and pocket the spread in one C-Chain transaction. Avalanche's Granite dynamic sub-second block times and Helicon continuous execution (ACP-194) let tight trigger windows clear before HF crosses 1.00, while `~$0.06` mainnet C-Chain gas (at 1.29M gas, `7.5 nAVAX`, `$6` AVAX) keeps any rescue above `~$10` net-profitable — on a `$10,000` mainnet rescue (from a `$20,000` debt position) at 1.25% bonus, a 0-USDC keeper nets `~$82.44` (before price impact; larger rescues can be split via `maxRepayAmount`) after flash, LFJ, protocol, and gas fees.

**What you would lose on another EVM chain:** First, the underserved market itself: DeFi Saver automates Aave on Ethereum, Arbitrum, Optimism, and Base, leaving Avalanche's ~$110M in Aave V3 borrows unprotected today. Second, `FlashRescue` composes natively with Avalanche's **LFJ V2.2 Liquidity Book** discrete bins rather than generic continuous-curve AMMs. Third, high-gas L1s price out mid-size partial repayments that stay profitable with ~$0.06 C-Chain execution.

| Partner | Product | What it does in your project | How central is it? |
|---|---|---|---|
| Avalanche | C-Chain (Fuji) + Aave V3 market on Avalanche | Holds the borrower positions Belay protects and supplies flash-loan liquidity; every rescue settles atomically on C-Chain | Core (the project does not work without it) |
| Avalanche ecosystem | LFJ V2.2 Liquidity Book (`LBFactory`, `LBRouter`, `binStep = 25` pair) | Converts seized `WAVAX` collateral back to Circle USDC inside `FlashRescue` so keepers need $0 upfront USDC | Core (zero-capital keeper execution) |
| Avalanche | Chainlink AVAX/USD feed (Aave oracle source on Fuji) | Prices repaid debt and seized collateral | Core |
| Avalanche | Builder Console (faucet, C/P bridge), Avalanche MCP | Test AVAX for demo wallets; docs and RPC lookups while building | Supporting |

**Bonus tasks attempted:** None.

## 3. Onchain deployments

### 3.1 Contracts

| Network | Contract / purpose | Address | Explorer link | Verified source |
|---|---|---|---|---|
| Avalanche Fuji | `Belay`: core rescue rules, quotes and keeper rescues against Aave V3 | `0x9910d3d88cd9343366f337e546364ac4c302011e` | [Snowtrace](https://testnet.snowtrace.io/address/0x9910d3d88cd9343366f337e546364ac4c302011e) | Yes (Routescan) |
| Avalanche Fuji | `FlashRescue`: zero-capital wrapper using Aave V3 `flashLoanSimple` + LFJ V2.2 Liquidity Book | `0xbfb5f09018c23abae4cae4823f5774b32c42c7da` | [Snowtrace](https://testnet.snowtrace.io/address/0xbfb5f09018c23abae4cae4823f5774b32c42c7da) | Yes (Routescan) |

External contracts used (already live on Fuji, not deployed by us): Aave V3 Pool `0x8B9b2AF4afB389b4a70A474dfD4AdCD4a302bb40`, AaveOracle `0xd36338d0F231446b36008310f1DE0812784ADeBC`, WAVAX `0xd00ae08403B9bbb9124bB305C09058E32C39A48c`, aWAVAX `0x50902e21C8CfB5f2e45127c1Bbcd6B985119b433`, Circle USDC `0x5425890298aed601595a70AB815c96711a31Bc65`, LFJ V2.2 `LBFactory` `0xb43120c4745967fa9b93E79C149E66B0f2D6Fe0c`, LFJ V2.2 `LBRouter` `0x18556DA13313f3532c54711497A8FedAC273220E`, and our factory-created `(CircleUSDC, WAVAX, binStep = 25)` LFJ V2.2 LBPair `0x758eEBa79e2a8E8dbb5eB24EF62F214F98aEd8af` (factory clone, excluded from `hackathon.json.deployments` because factory clones cannot be verified directly on Routescan).

### 3.2 Transactions the demo shows

Real runs on Fuji (4–5 Dec 2026). All hashes are also in [`deployments/fuji-demo.json`](deployments/fuji-demo.json) and [`deployments/fuji-flash.json`](deployments/fuji-flash.json).

| What happens | Network | Explorer link |
|---|---|---|
| Deploy `Belay` | Avalanche Fuji | [0x42edf9…121d](https://testnet.snowtrace.io/tx/0x42edf9802793b1d909f93b4d9026575620c0fca18dd526701259531c83ac121d) |
| Deploy `FlashRescue` | Avalanche Fuji | [0x8dc265…b70](https://testnet.snowtrace.io/tx/0x8dc265aa6e750c72a5b225b57ddcbb2559b0eaae5542f0638e329ffda9702b70) |
| Borrower gives `Belay` a limited aWAVAX approval | Avalanche Fuji | [0x70af46…69b](https://testnet.snowtrace.io/tx/0x70af4630b837a8e58bc72bf3899e8a9e34bcbde745b703a3ea56aecb44d5669b) |
| Borrower registers a rule: trigger 1.20, target 1.45, bonus 0.5–2% | Avalanche Fuji | [0x465d67…79fd](https://testnet.snowtrace.io/tx/0x465d6767243be9fd349f66dde5ec8077845f0aa51fc72e841139f931e05179fd) |
| Borrower draws Circle USDC to ~79% LTV | Avalanche Fuji | [0x14019e…5a7c](https://testnet.snowtrace.io/tx/0x14019e5896fb74d2cbd505a2eb42661c3be05b99122fe162db80acd5b8195a7c) |
| Keeper bot rescues (standard USDC): repays 0.275688 USDC, HF 1.0886 → 1.4474, bonus 1.33% | Avalanche Fuji | [0x233661…6f27](https://testnet.snowtrace.io/tx/0x23366108dc906eb06d931f1d7e5838ba8af94ae05eb618524f98afb405e26f27) |
| Create LFJ V2.2 `(CircleUSDC, WAVAX, binStep=25)` pair at live oracle price | Avalanche Fuji | [0x15432c…8edc](https://testnet.snowtrace.io/tx/0x15432cebc8ca18df49de1e8ed128740c57295d8259b1a2059b98cc628c648edc) |
| Seed LFJ V2.2 Liquidity Book (1.40 Circle USDC + 0.04 WAVAX across 15 bins) | Avalanche Fuji | [0xa9753e…8cd2](https://testnet.snowtrace.io/tx/0xa9753e05763ccbbed6fcb40d8bf89ebaa502f49338460a8642eaa39667818cd2) |
| Borrower draws Circle USDC for zero-capital flash run (~79% LTV) | Avalanche Fuji | [0xa4c15c…8e99](https://testnet.snowtrace.io/tx/0xa4c15c8d9095924d03a585a06c9d08554acd28a46180797a82ae3d2962698e99) |
| **Zero-capital `FlashRescue` (`0 USDC` keeper):** flash-borrows 0.275504 USDC, swaps via LFJ V2.2, HF 1.0886 → 1.4474, bonus 1.33%, **+0.010615 USDC net profit** | Avalanche Fuji | [0x6d0bea…b442](https://testnet.snowtrace.io/tx/0x6d0bea12633a9a8b6fafed09e4ca2e78f97ceeecaea6e8354c90223d8ce1b442) |

### 3.3 Own Avalanche L1

N/A: we run on C-Chain, directly next to the Aave V3 market and LFJ V2.2 Liquidity Book pools we compose with atomically.

## 4. Built at the event

- **First commit of the project:** 4 Dec 2026, shortly after 01:00 Istanbul (UTC+3), commit `8b7aa35`; everything in this repo after the three template commits was written after kickoff.
- **Repo & commit hygiene:** Originally prototyped under the working name RescueBid and fully rebranded to Belay on 5 Dec with fresh Fuji deployments and Routescan verification (superseding earlier Fuji test contracts). Post-kickoff commit messages were normalized for style on 5 Dec; all commit contents, file trees, and post-kickoff timestamps are unchanged.
- **Open-source libraries / starter kits:** [OpenZeppelin Contracts 5.1](https://github.com/OpenZeppelin/openzeppelin-contracts), [forge-std](https://github.com/foundry-rs/forge-std) (`forge init`), [create-next-app](https://nextjs.org/docs/app/api-reference/cli/create-next-app), [wagmi](https://wagmi.sh), [viem](https://viem.sh), [TanStack Query](https://tanstack.com/query).
- **How you used AI:** Claude Code (Claude Opus 5.5) designed `Belay`, co-designed `FlashRescue`, wrote `Belay.sol`, the initial deploy/keeper scripts and baseline docs, and ran the initial Fuji deploy. Claude Sonnet 5.5 (High) conducted an AI-assisted security review of `FlashRescue.sol` (`VERDICT: PASS`, 0 High/Medium). Gemini 4 Neon (XHigh/High) performed two AI-assisted security reviews of `Belay.sol` (fixed in `b2e3e37`), co-designed and implemented `FlashRescue.sol`, its Foundry test suite, LFJ V2.2 pool/flash-keeper scripts, frontend `Flash Rescue ($0)` integration, and ran the live zero-capital Fuji demo. Gemini 4 Hydrogen generated the initial Next.js frontend and landing motion architecture. DeepSeek V4.1 Flash drafted the initial `Belay` Foundry tests. Grok was used earlier for ecosystem research. The Avalanche MCP server is configured for docs and RPC lookups.

---

## 5. Problem

Aave V3 is a cornerstone lending market on Avalanche (~$110M of active V3 loans, DefiLlama, 3 Dec 2026). When a borrower's health factor falls below 1, any liquidator can repay up to 50% of the debt and take collateral worth that amount **plus a steep liquidation penalty**: **5.0%** on Fuji WAVAX and mainnet WETH.e, and **9.0% on mainnet WAVAX**, **10.0% on sAVAX**, and **6.5% on BTC.b** (live Aave V3 Avalanche PoolDataProvider, 4 Dec 2026). The borrower loses 5–9%+ on everything repaid at the worst moment, and often more than was needed to become safe again.

On other chains borrowers avoid this with automation such as DeFi Saver: a bot deleverages the position before it reaches liquidation. DeFi Saver's automation runs on Ethereum, Arbitrum, Optimism and Base; **it is not available on Avalanche**. An Avalanche Aave borrower today either watches the position 24/7 or accepts the liquidation penalty.

Scaled mainnet example: a borrower with `$20,000` debt near HF 1.00 faces up to a `$900` penalty on a 50% (`$10,000`) WAVAX liquidation (9% bonus). Repaying **`~$10,000`** via Belay at HF 1.10 (`1.25%` bonus) restores HF to `~1.45` for a total bonus of **`$125`** (`$112.50` gross to keeper, `$12.50` protocol fee) — saving the borrower **`$775`** compared to a 9% penalty on that size (or **`$375`** vs 5%), while a `$0`-USDC keeper nets **`~$82.44`** before price impact (larger rescues can be split via `maxRepayAmount`) after Aave's 5 bps flash fee (`$5.00`), LFJ swap fees (`~$25.00` at 25 bps), and C-Chain gas (`~$0.06`). (On Fuji testnet, `1 WAVAX` prices at `~$5.43–6.02` on the testnet AaveOracle, so our live tx repaid `0.2755 USDC` for proof of execution; `gasUsed = 1,293,466` cost `<$0.000001` in AVAX at Fuji gas price.)

## 6. Solution

1. **The borrower** opens or already has an Aave V3 position (WAVAX collateral, USDC debt), gives `Belay` a **limited** aWAVAX approval and registers a rule: trigger HF (e.g. 1.20), target HF (e.g. 1.45) and a bonus range (e.g. 0.5%–2%).
2. **The contract** quotes every registered position. Once HF is below the trigger, `quote()` returns how much debt a keeper may repay so that HF lands at the target, and the bonus for the current HF: it grows linearly from the minimum at the trigger to the maximum at HF 1.00. Anyone can execute the rescue, so permissionless keepers compete on the linear bonus curve.
3. **Any keeper** calls either `Belay.rescue()` (with wallet USDC) or **`FlashRescue.flashRescue()` (with $0 upfront USDC)**: `FlashRescue` flash-borrows Circle USDC from Aave V3 (`flashLoanSimple`, 5 bps fee), calls `Belay.rescue()`, withdraws the seized `aWAVAX` to `WAVAX`, swaps it to Circle USDC on Avalanche-native **LFJ V2.2 Liquidity Book** (`binStep = 25` on Fuji; `binStep = 10` pool `0x864d4e5Ee7318e97483DB7EB0912E09F161516EA` with `~$122k` liquidity on mainnet), repays the flash loan + fee, and sends the net USDC profit to the keeper in one atomic transaction.
4. **The result:** the borrower is back at the target HF, paid 0.5–2% instead of 5–9%, and the position stays open — while keepers need zero capital to compete.

**What makes it different:**
- No new wallet, proxy or migration: it works on the borrower's existing Aave V3 position with one approval and one registration. DeFi Saver and Instadapp require moving the position into their smart wallets.
- **Zero-capital keeper competition:** `FlashRescue` pairs Aave `flashLoanSimple` with LFJ V2.2 Liquidity Book so anyone with only AVAX gas can compete permissionlessly along the linear bonus curve.
- Zero custody: no user funds stay in `Belay` or `FlashRescue` after any call. No admin, no upgrade, no pause.

**Business model & sustainability:** 10% of every keeper bonus goes to the treasury (`PROTOCOL_FEE_BPS = 1000`, immutable — equating to 5–20 bps of rescued debt volume). If Belay protects **$25M–$50M/year** in pre-liquidation repayments across Avalanche Aave V3/V4 (saving borrowers **$1.25M–$3.5M/year** in avoided 5–9% penalties), protocol fees generate **~$30k–$65k/year** with zero token emissions or manual ops. Distribution scales B2B by embedding `register()` into Avalanche lending dashboards and wallets, backed by Avalanche Foundation / Team1 / lending ecosystem grants. Next: Avalanche mainnet rollout (Aave V3 + deep LFJ V2.2 pools) and an Aave V4 Spoke adapter.

## 7. Demo

![Belay app on belay-fi.vercel.app](docs/assets/belay-app.png)

The demo flow ran on Fuji with real transactions (section 3.2), including both standard USDC rescue (`0x233661…6f27`) and **$0-capital `FlashRescue` (`0x6d0bea…b442`)**. Because Fuji testnet lacked an active Oracle-aligned `(CircleUSDC, WAVAX)` LFJ V2.2 pool, our script transparently emptied the keeper wallet to `0 USDC / 0 WAVAX`, created and seeded a `binStep = 25` LFJ V2.2 pool (`1.40 USDC + 0.04 WAVAX`) at the live oracle price, and executed `flashRescue` cleanly (`+0.010615 USDC` profit, `0/0/0` leftovers).

Because the live demo borrower has already been rescued to HF `1.4474` (above the `1.20` trigger), **Keeper Desk** currently displays that borrower in **Standby** with rescue buttons disabled — open **History** to inspect the confirmed `FLASH · $0 CAP` row (`0x6d0bea…b442`), or open a fresh high-LTV position via `pnpm demo:borrower` to activate **Flash Rescue ($0)** and **Rescue** live.

**How to try it:**
1. Get test AVAX from https://build.avax.network/console/primary-network/faucet and open an Aave V3 position on Fuji (WAVAX collateral, Circle USDC debt) at a high LTV, or use the script: `cd keeper && pnpm demo:borrower 0.25` (uses your own Fuji-only keys from `.env`).
2. Open the live demo, connect Core or MetaMask on Fuji, and in **Protect** approve aWAVAX and enable protection (defaults: trigger 1.20, target 1.45, bonus 0.5–2%).
3. In **Keeper Desk**, any wallet with **0 USDC** (only AVAX gas) can click **Flash Rescue ($0)** (via Aave V3 flash loan + LFJ V2.2), or click **Rescue** using Circle USDC (`https://faucet.circle.com`). CLI bots: `pnpm keeper:flash` (zero capital) or `pnpm keeper`.
4. See the HF move to ≈ 1.45 in **Aave V3 Position** and the `FLASH · $0 CAP` row + net USDC profit in **History**.

Nothing in this flow is mocked: Aave V3, Chainlink AVAX/USD, Circle USDC, and the LFJ V2.2 Liquidity Book `(CircleUSDC, WAVAX, binStep=25)` pair are all live Fuji deployments. Because the oracle price cannot be moved on a live testnet, the demo position is opened at a high LTV (HF ≈ 1.09) instead of waiting for a price drop; price drops are covered by fork tests (section 8.1).

## 8. Architecture

```mermaid
flowchart LR
    Borrower([Borrower]) --> Frontend[Next.js frontend<br/>wagmi + viem]
    Keeper([Keeper · $0 USDC]) --> Frontend
    Keeper --> FlashBot[keeper/flash-keeper.mjs]
    Frontend --> Wallet[Core / MetaMask]
    Wallet --> FR[(FlashRescue.sol · Fuji<br/>flashLoanSimple + LFJ swap)]
    FlashBot --> FR
    Wallet --> BL[(Belay.sol · Fuji)]
    FR --> BL
    FR --> Pool[(Aave V3 Pool<br/>Fuji · repay + flash + withdraw)]
    FR --> LFJ[(LFJ V2.2 Liquidity Book<br/>binStep=25 WAVAX→USDC)]
    BL --> Pool
    BL --> Oracle[AaveOracle<br/>Chainlink AVAX/USD]
    Pool --> Oracle
```

**Components**

| Component | Responsibility | Tech |
|---|---|---|
| `contracts/src/Belay.sol` | Rules, quotes, rescues; bonus curve; safety checks | Solidity 0.8.24, OpenZeppelin (SafeERC20, ReentrancyGuard, Math) |
| `contracts/src/FlashRescue.sol` | Zero-capital keeper execution: Aave `flashLoanSimple` → `Belay.rescue` → `withdraw` → LFJ V2.2 swap → profit sweep | Solidity 0.8.24, OpenZeppelin (SafeERC20, ReentrancyGuard, Math) |
| `web/` | Tabbed workspace: Protect (position + guardrail), Keeper Desk (`Flash Rescue ($0)` + `Rescue`), History (`FLASH · $0 CAP` ledger) | Next.js 16, wagmi 3, viem 2, Tailwind 4 |
| `keeper/` | Standard keeper bot, zero-capital flash keeper bot, LFJ V2.2 pool setup, Fuji deploy & demo scripts | Node.js, viem |
| Aave V3 Pool (external) | Holds positions; `repay`, `flashLoanSimple` (5 bps), `withdraw`; aToken HF checks | Aave V3 on Avalanche Fuji |
| LFJ V2.2 Liquidity Book (external) | `(CircleUSDC, WAVAX, binStep=25)` pool (`0x758e…d8af`) via `LBFactory` / `LBRouter` | LFJ V2.2 on Avalanche Fuji |
| AaveOracle (external) | USD prices (Chainlink AVAX/USD for WAVAX) | Chainlink via Aave |

**Key flows:** In `rescue(user, repayAmount, minCollateralOut)` the contract re-quotes the user, caps the repayment at the quote, pulls the keeper's USDC, calls `Pool.repay(USDC, amount, variable, user)` and uses the amount Aave actually repaid (never the keeper's input) to compute the collateral: repaid value × (1 + bonus) at the Aave oracle prices, rounded down. It pulls that aWAVAX from the borrower in a single `transferFrom` (Aave checks the borrower's HF stays ≥ 1), sends the treasury share, sweeps the rest to the keeper, and finally checks that HF improved and did not overshoot the target.

**Design decisions:**
- **Repay size from the HF formula.** With collateral C, debt D, weighted threshold LT_w and the collateral's own threshold LT_col, repaying x with bonus b gives HF' = (C·LT_w − x(1+b)·LT_col)/(D − x). Belay solves for x at the target HF (aiming 25 bps below it to absorb Aave's rounding) and only allows a rescue while HF > (1+b)·LT_col (`0.877` on Fuji WAVAX at `86%` LT; `0.745` on mainnet WAVAX at `73%` LT at 2% bonus), so every rescue strictly improves health.
- **Keep the borrower's position, not a new wallet.** Aave lets anyone repay on behalf of a user, and aTokens are transferable with an HF check, so a plain approval is enough; no proxy, no migration.
- **Zero custody, no admin.** Treasury and fee are immutable; there is nothing to pause or upgrade, and nothing to steal from the contract itself.

### 8.1 Security and risks

All tests run on a fork of Avalanche Fuji (`forge test`): **28 Fuji fork tests** (15 `Belay` tests including a 256-run fuzz test, 1 Aave spike test, 1 `FlashRescue` end-to-end spike test, and 11 `FlashRescue` security & edge-case tests).

| Risk | Applies? | How it is handled | Test |
|---|---|---|---|
| Reentrancy | Yes | `nonReentrant` on `Belay.rescue` and `FlashRescue.flashRescue`, plus `_inFlightUser` lock in `executeOperation` | `test_revert_directExecuteOperation`, all `rescue`/`flashRescue` tests |
| Flash loan callback spoofing | Yes | `executeOperation` enforces `msg.sender == POOL`, `initiator == address(this)`, `_inFlightUser == decodedUser`, and `asset == rule.debt` | `test_revert_directExecuteOperation`, `test_revert_externalFlashLoanInitiator` |
| Oracle manipulation / stale prices | Yes | Uses the same Aave oracle (Chainlink) that Aave's own liquidations use; `FlashRescue` enforces post-swap debt balance ≥ `amount + premium + minProfit` against live LFJ V2.2 bins | `test_priceDrop40_rescueOrLiquidation`, `test_priceDrop40Percent_cleanBehavior`, `test_revert_staleOrWrongBinStep` |
| Liquidation / insolvency / bad debt | Yes | Rescue only while HF > (1+b)·LT_col, so it always improves health; projected HF must end ≥ 1.00; unprofitable swaps revert atomically leaving the borrower untouched | `test_priceDrop40_rescueOrLiquidation`, `test_revert_unprofitableMinProfitTooHigh` |
| Access control (admin, upgrade, pause) | No | Neither `Belay` nor `FlashRescue` has an owner, admin functions, or upgradeability; dependencies and fees are immutable | `test_constructor_reverts`, `test_constructorZeroAddressReverts` |
| Approval draining & leftover dust | Yes | `Belay` prices collateral from `actualRepaid`, caps by quote and `maxSeizePerRescue`; `FlashRescue` resets every approval (`BELAY`, `LB_ROUTER`, `POOL`) to 0 and sweeps all profit/dust to the keeper | `test_repayAmountAboveDebt_capped`, `test_seizeCap_scalesRepayDown`, `test_flashRescue_zeroCapitalHappyPath` |
| Decimals and rounding | Yes | `Math.mulDiv` everywhere; `FlashRescue` computes swap `amountOutMin` from actual post-rescue `balanceOf(debt)` (covering partial-repay refunds and 1-wei aToken scaled-balance rounding) | `test_rescue_economics`, `test_partialFlashRescue_viaMaxRepayAmount`, `test_partialRepayRefund_fromBelaySettledCleanly` |
| Front-running / MEV / griefing | Yes | HF capped at target + 1%; no partial rescue dead-zone; `minCollateralOut` / `minProfit` slippage guards; linear bonus curve in HF with permissionless zero-capital `FlashRescue` competition | `test_partialRescues_noDeadZone`, `test_secondRescue_afterTarget_reverts`, `test_slippage_reverts` |
| First-depositor / share inflation (vaults) | No | Belay is not a vault and issues no shares | N/A |
| E-mode / disabled collateral | Yes | Users in e-mode are refused at `register` and on every quote; `previewFlashRescue` checks Aave reserve active/paused/frozen/flashLoanEnabled flags and liquidity | `_eligible` path, `test_revert_notRescuableUser` |

**Static analysis & AI-assisted security reviews:**
- `slither src/Belay.sol --exclude-dependencies`: **0 exploitable High/Medium findings** (raw output reports 1 triaged `arbitrary-send-erc20` false positive on explicit borrower `aToken` approval, 2 benign Medium notes on `reentrancy-balance` inside `nonReentrant` and `unused-return` on Aave tuple reads, and 6 informational notes).
- `slither src/FlashRescue.sol --exclude-dependencies`: **0 exploitable High/Medium findings** (triaged detectors: inherited `Belay` `arbitrary-send-erc20`, `reentrancy-balance` under `nonReentrant` + `_inFlightUser`, `unused-return` on Aave/LFJ calls, and `incorrect-equality` on `collBal == 0`, plus informational notes).
- Two AI-assisted security reviews by Gemini 4 Neon on `Belay.sol`: 2 high and 3 medium findings identified and fixed in `b2e3e37`.
- AI-assisted security review by Claude Sonnet 5.5 (High) on `FlashRescue.sol`: **`VERDICT: PASS`** (0 High/Critical/Medium; 5 LOW — reserve configuration and liquidity checks added to `previewFlashRescue` in `74fe4d5`).

## 9. Tech stack

| Layer | Technology | Why this choice |
|---|---|---|
| Contracts | Solidity 0.8.24 (via-IR), Foundry, OpenZeppelin 5.1 | Fork tests against live Aave on Fuji; audited building blocks |
| Frontend | Next.js 16, React 19, wagmi 3, viem 2, Tailwind 4 | Typed contract calls straight from the ABI, deploys on Vercel |
| Backend / indexing | None; the frontend and the keeper read events and state over RPC | Fewer moving parts for a hackathon |
| Oracles / data | AaveOracle (Chainlink AVAX/USD on Fuji) | The same prices Aave liquidations use |
| AI / ML | N/A in the product | AI was used to build it (section 4) |
| Blockchain | Avalanche Fuji C-Chain, Aave V3, LFJ V2.2 Liquidity Book | Where the ~$110M protection gap and discrete-bin liquidity live |

## 10. AI and agents

N/A: the product has no AI component. The keeper bot is deterministic: it quotes registered positions and rescues the rescuable ones.

## 11. Getting started

**Prerequisites:** Node.js 22+, pnpm, Foundry, and Fuji test AVAX from https://build.avax.network/console/primary-network/faucet.

```bash
git clone --recurse-submodules https://github.com/SmtDcs/belay.git
cd belay
cp .env.example .env            # then add your own Fuji-only keys

# contracts
cd contracts && pnpm install && forge build && forge test && cd ..

# keeper bot, deploy and demo scripts
cd keeper && pnpm install && pnpm keeper && cd ..

# frontend
cd web && pnpm install && pnpm dev
```

**Environment variables:** values stay in your own `.env`, which is never committed.

| Variable | Required | What it is for |
|---|---|---|
| `FUJI_RPC_URL` | Yes | Fuji RPC endpoint |
| `DEPLOYER_PRIVATE_KEY`, `DEPLOYER_ADDRESS` | Only to deploy | Fuji-only deployer key; also the treasury |
| `BORROWER_PRIVATE_KEY`, `BORROWER_ADDRESS` | Only for `demo:borrower` / `demo:flash` | Fuji-only demo borrower (also reads `KEEPER_ADDRESS` for `demo:flash`) |
| `KEEPER_PRIVATE_KEY`, `KEEPER_ADDRESS` | Only for `pnpm keeper` / `demo:flash` | Fuji-only keeper |
| `FUNDER_PRIVATE_KEY`, `FUNDER_ADDRESS` | Only for `keeper/src/fund.mjs` | Optional Fuji wallet funding helper |

**Event scans:** the official Fuji RPC caps `eth_getLogs` at 100 blocks, so the frontend and the keeper bot read `Registered` / `Rescued` events through `https://avalanche-fuji-c-chain-rpc.publicnode.com` in 50,000-block chunks; contract reads and writes use `FUJI_RPC_URL`.

**Tests:** `cd contracts && forge test` runs **28 Fuji fork tests** (pinned blocks): 15 `Belay` tests, 1 Aave spike test, 1 `FlashRescue` end-to-end spike test, and 11 `FlashRescue` tests (0-capital execution, `previewFlashRescue` accuracy, callback auth, external flash initiator rejection, profitability/slippage floor, drained/missing LFJ V2.2 pool handling, partial repay refund, 40% price crash, and zero-address constructor checks).

## 12. Project structure

```text
.
├── contracts/            Foundry project
│   ├── src/Belay.sol             core pre-liquidation rescue contract
│   ├── src/FlashRescue.sol       zero-capital Aave flashLoanSimple + LFJ V2.2 wrapper
│   ├── src/interfaces/           minimal IAaveV3.sol and ILFJ.sol interfaces
│   ├── test/                     28 Fuji fork tests (Belay, FlashRescue, spikes)
│   └── script/                   Deploy.s.sol, DeployFlashRescue.s.sol
├── keeper/               viem scripts: keeper, flash-keeper, LFJ pool setup, deploy, demo
├── web/                  Next.js frontend
├── deployments/          fuji.json (addresses), fuji-demo.json, fuji-flash.json
├── docs/INTERFACES.md    contract interface used by the frontend and the keeper
└── hackathon.json        facts for the jury and the judge tool
```

## 13. What works, what does not

| Feature | Status | Notes |
|---|---|---|
| Register / unregister a rescue rule | ✅ Working | On Fuji, real transaction |
| Quote (repay size, bonus, keeper payout) | ✅ Working | Live from Aave and the Chainlink price |
| Keeper rescue against live Aave V3 | ✅ Working | HF 1.0886 → 1.4474 on Fuji (`0x233661…6f27`) |
| Zero-capital `FlashRescue` via Aave flash loan + LFJ V2.2 | ✅ Working | 0 USDC keeper earns +0.010615 USDC, HF 1.0886 → 1.4474 (`0x6d0bea…b442`) |
| Keeper bots | ✅ Working | `keeper/src/keeper.mjs` and `keeper/src/flash-keeper.mjs` (one pass or `--watch`) |
| Frontend | ✅ Working | Intro page at https://belay-fi.vercel.app, app at /app: Protect (position + guardrail), Keeper Desk (`Flash Rescue ($0)` + `Rescue`), History (`FLASH · $0 CAP` ledger); the no-wallet preview reads the demo borrower's live position from Fuji, nothing is mocked |
| Multiple collateral / debt assets per rule | 🟡 Partial | One collateral and one debt asset per rule; other collateral in the account is accounted for in the HF math |
| Aave V4 | ❌ Not started | Planned adapter |

Nothing in the contracts, Fuji demo transactions, or `/app` workspace is mocked (landing page diagrams and drop simulator are illustrative).

**Known limitations:** One rule per borrower; e-mode positions are not supported; on Fuji there is a single keeper (us), so keeper competition is shown by the bonus curve and tests, not by live bidding; the demo opens the position at a high LTV because the live oracle price cannot be moved.

**Next steps:** Mainnet deployment on Avalanche Aave V3 + LFJ V2.2, an Aave V4 Spoke adapter, `registerWithPermit` (one-signature setup), a public keeper leaderboard and notifications. Funding target: Team1 Mini Grants.

## 14. Team

| Name | Role in this project | GitHub | Contact (X / LinkedIn) |
|---|---|---|---|
| Samet | Builder (product, contracts, frontend, with AI agents) | [SmtDcs](https://github.com/SmtDcs) | via GitHub |

**After the hackathon:** Yes, we plan to keep building: mainnet launch on Avalanche Aave V3 + LFJ V2.2, the Aave V4 adapter and a Team1 Mini Grants application.

## 15. Anything else

**Answers to the questions judges usually ask**
- *What is real and what is mocked?* Everything is real: Aave V3 (`flashLoanSimple` + `repay` + `withdraw`), LFJ V2.2 Liquidity Book (`binStep = 25`), Chainlink AVAX/USD and Circle USDC on Fuji. Only the starting HF is set by opening the position at ~78–79% LTV.
- *Biggest security risk?* The borrower's aWAVAX approval and flash-loan callback spoofing. Mitigated by computing collateral from what Aave actually repaid, per-rescue caps, limited approvals, `nonReentrant` + `_inFlightUser` + `initiator == address(this)` checks, zero custody, and no admin.
- *Why Avalanche?* Four concrete reasons: (1) ~$110M of active Aave V3 loans on Avalanche lack DeFi Saver automation; (2) `FlashRescue` composes natively with Avalanche's **LFJ V2.2 Liquidity Book** (`0x864d4e5Ee7318e97483DB7EB0912E09F161516EA` live on mainnet) so zero-capital keepers clear rescues atomically; (3) Granite sub-second blocks + Helicon continuous execution (ACP-194) settle pre-liquidation exits rapidly before HF drops below 1.00; (4) ~$0.06 C-Chain gas at 7.5 nAVAX keeps `$10+` rescues profitable, whereas a `$10k` rescue (on `$20k` debt) nets a keeper `~$82.44` before price impact.
- *Isn't this Morpho's pre-liquidation?* Same family of mechanism, proven on Morpho Blue; Aave V3 has nothing equivalent, and Avalanche has no automation either.
- *Doesn't Aave V4 solve this?* Aave V4 launched its multi-chain Hub-and-Spoke deployment on Avalanche in July 2026, and its variable liquidation penalty still only triggers *below* HF 1.00. Belay prevents reaching HF 1.00 altogether, protects Avalanche's existing Aave V3 liquidity today, and adds an Aave V4 Spoke adapter next.

## 16. License

MIT, see [LICENSE](LICENSE).

---

<sub>Built at the DeFi Hackathon by 4Vision × Team1 Türkiye. Started from the DeFi Hackathon template, based on the <a href="https://github.com/Team1-Turkiye/hackathon-template">Team1 Türkiye hackathon template</a>.</sub>
