# contracts/

Foundry project for Belay.

| Path | What |
|---|---|
| `src/Belay.sol` | The protocol: rules, quotes, keeper rescues against Aave V3 |
| `src/FlashRescue.sol` | Zero-capital flash-loan wrapper using Aave V3 `flashLoanSimple` and LFJ V2.2 |
| `src/interfaces/IAaveV3.sol` | Minimal Aave V3 Pool, AaveOracle, and WAVAX interfaces |
| `test/Belay.t.sol` | 15 tests on a Fuji fork, including a fuzz test |
| `test/FlashRescue.t.sol` | 11 tests for zero-capital flash rescues and revert paths |
| `test/FlashRescueSpike.t.sol` | Fuji fork integration test for LFJ V2.2 swap + Aave flash loan |
| `test/AaveSpike.t.sol` | 1 test verifying the Aave V3 behaviour the design relies on |
| `test/FujiAddresses.sol` | Live Fuji addresses and the pinned fork block |
| `script/Deploy.s.sol` | Foundry deploy script for `Belay` |
| `script/DeployFlashRescue.s.sol` | Foundry deploy script for `FlashRescue` |

```sh
pnpm install          # OpenZeppelin Contracts 5.1
forge build
forge test -vv        # forks Fuji at a pinned block over the public RPC
```

Deployed on Avalanche Fuji:
- `Belay`: `0x9910d3d88cd9343366f337e546364ac4c302011e`
- `FlashRescue`: `0xbfb5f09018c23abae4cae4823f5774b32c42c7da`
(See `../deployments/fuji.json` and `../deployments/fuji-flash.json`.)
