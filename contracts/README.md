# contracts/

Foundry project for RescueBid.

| Path | What |
|---|---|
| `src/RescueBid.sol` | The protocol: rules, quotes, keeper rescues against Aave V3 |
| `src/interfaces/IAaveV3.sol` | Minimal Aave V3 Pool, AaveOracle and WAVAX interfaces |
| `test/RescueBid.t.sol` | 15 tests on a Fuji fork, including a fuzz test |
| `test/AaveSpike.t.sol` | 3 tests proving the Aave behaviour the design relies on |
| `test/FujiAddresses.sol` | Live Fuji addresses and the pinned fork block |
| `script/Deploy.s.sol` | Foundry deploy script (the live deploy used `keeper/src/deploy.mjs`) |

```sh
pnpm install          # OpenZeppelin Contracts 5.1
forge build
forge test -vv        # forks Fuji at a pinned block over the public RPC
```

Deployed on Avalanche Fuji at `0x28a8e7c3a02649dc466fea66c1b6f755b417f6b4` (see `../deployments/fuji.json`).
