# Belay · interfaces (frozen for the frontend and keeper)

Network: Avalanche Fuji (chainId 43113). Single source of addresses: `deployments/fuji.json`.

## External contracts (live on Fuji)

| Name | Address |
|---|---|
| Aave V3 Pool | `0x8B9b2AF4afB389b4a70A474dfD4AdCD4a302bb40` |
| AaveOracle | `0xd36338d0F231446b36008310f1DE0812784ADeBC` |
| WAVAX (collateral) | `0xd00ae08403B9bbb9124bB305C09058E32C39A48c` |
| aWAVAX | `0x50902e21C8CfB5f2e45127c1Bbcd6B985119b433` |
| Circle USDC (debt) | `0x5425890298aed601595a70AB815c96711a31Bc65` |
| LFJ V2.2 `LBFactory` | `0xb43120c4745967fa9b93E79C149E66B0f2D6Fe0c` |
| LFJ V2.2 `LBRouter` | `0x18556DA13313f3532c54711497A8FedAC273220E` |
| LFJ V2.2 `LBPair` (`CircleUSDC / WAVAX`, `binStep=25`) | `0x758eEBa79e2a8E8dbb5eB24EF62F214F98aEd8af` |

Aave `getUserAccountData(user)` returns `(totalCollateralBase, totalDebtBase, availableBorrowsBase, currentLiquidationThreshold, ltv, healthFactor)`. Base currency = USD with 8 decimals, HF with 18 decimals, thresholds in bps.

## Belay

Deployed at `0x9910d3d88cd9343366f337e546364ac4c302011e` (Fuji).

Units: HF and bonus parameters in basis points (HF 1.20 = `12000`, 1.25% = `125`). Token amounts in token units (USDC 6 decimals, aWAVAX 18 decimals).

```solidity
struct Rule {
    address collateral;        // Aave reserve used as collateral (WAVAX)
    address debt;              // Aave reserve borrowed (USDC)
    uint16 triggerHFBps;       // rescue allowed when HF < trigger (e.g. 12000)
    uint16 targetHFBps;        // rescue lifts HF up to this (e.g. 14500)
    uint16 minBonusBps;        // keeper bonus at HF == trigger (e.g. 50)
    uint16 maxBonusBps;        // keeper bonus at HF == 1.00 (e.g. 200)
    uint128 maxSeizePerRescue; // cap on collateral (aToken units) taken in one rescue
    bool active;
}

struct Quote {
    bool rescuable;            // rule active, HF < trigger, HF > floor, user eligible
    uint256 healthFactor;      // Aave HF, 1e18
    uint256 bonusBps;          // current keeper bonus (before protocol fee)
    uint256 maxRepay;          // debt-token units a keeper can repay now (already capped)
    uint256 keeperCollateralOut; // aToken units the keeper receives for maxRepay (net of protocol fee)
    uint256 protocolFee;       // aToken units to treasury for maxRepay
}

function register(
    address collateral,
    address debt,
    uint16 triggerHFBps,
    uint16 targetHFBps,
    uint16 minBonusBps,
    uint16 maxBonusBps,
    uint128 maxSeizePerRescue
) external;
function unregister() external;
function getRule(address user) external view returns (Rule memory);
function quote(address user) external view returns (Quote memory);
function rescue(address user, uint256 repayAmount, uint256 minCollateralOut)
    external
    returns (uint256 repaid, uint256 keeperCollateralOut);

event Registered(address indexed user, address collateral, address debt, uint16 triggerHFBps, uint16 targetHFBps, uint16 minBonusBps, uint16 maxBonusBps, uint128 maxSeizePerRescue);
event Unregistered(address indexed user);
event Rescued(address indexed user, address indexed keeper, uint256 repaid, uint256 seized, uint256 keeperCollateralOut, uint256 protocolFee, uint256 bonusBps, uint256 hfBefore, uint256 hfAfter);
```

Immutables: `POOL`, `ORACLE`, `TREASURY`, `PROTOCOL_FEE_BPS` (1000 = 10% of the bonus). Constants: `PROTOCOL = "Belay"`, `MIN_REPAY_BASE`, `HF_TOLERANCE_BPS`, `FLOOR_HF_BPS = 10000`.

### User flow
1. Borrower has an Aave position (WAVAX collateral, USDC debt).
2. `aWAVAX.approve(Belay, amount)` (limited approval; UI default = one full rescue + 15%).
3. `register(WAVAX, USDC, 12000, 14500, 50, 200, maxSeize)`.
4. Disable: `unregister()` and `aWAVAX.approve(Belay, 0)`.

### Keeper flow (standard USDC)
1. `quote(user)` → if `rescuable`, `USDC.approve(Belay, maxRepay)`.
2. `rescue(user, maxRepay, keeperCollateralOut * 99 / 100)`.
3. Keeper receives aWAVAX (can withdraw WAVAX from Aave).

## FlashRescue

Zero-capital execution wrapper deployed at `0xbfb5f09018c23abae4cae4823f5774b32c42c7da` (Fuji). Allows any keeper with `0 USDC` (AVAX gas only) to execute `Belay.rescue()` atomically via Aave V3 `flashLoanSimple` (5 bps fee) and LFJ V2.2 Liquidity Book (`binStep = 25`).

Immutables: `POOL`, `BELAY`, `LB_ROUTER`, `LB_FACTORY`.

```solidity
function flashRescue(
    address user,
    uint256 maxRepayAmount,
    uint16 binStep,
    uint256 minProfit
) external returns (uint256 profit);

function previewFlashRescue(
    address user,
    uint256 maxRepayAmount,
    uint16 binStep
) external view returns (
    bool ok,
    uint256 borrow,
    uint256 collOut,
    uint256 swapOut,
    uint256 premium,
    int256 profit
);

event FlashRescued(
    address indexed keeper,
    address indexed user,
    uint256 borrowed,
    uint256 repaid,
    uint256 collateralSold,
    uint256 debtOut,
    uint256 premium,
    uint256 profit
);
```

### Keeper flow (`$0 USDC` flash rescue / `pnpm keeper:flash`)
1. `previewFlashRescue(user, 0, 25)` (`maxRepayAmount = 0` uses the full `quote(user).maxRepay`; `binStep = 25` selects the LFJ V2.2 `(CircleUSDC, WAVAX, binStep=25)` pool).
2. If `ok == true` and `profit > 0`, call `flashRescue(user, 0, 25, 1)`.
3. Inside `executeOperation`, `FlashRescue` approves `Belay` for `repay`, calls `Belay.rescue()`, withdraws seized `aWAVAX` to `WAVAX`, swaps via `LBRouter.swapExactTokensForTokens` (`Version.V2_2`), enforces `balanceOf(debt) >= amount + premium + minProfit`, resets all approvals (`BELAY`, `LB_ROUTER`, `POOL`) to `0`, and sweeps net USDC profit to the keeper.
