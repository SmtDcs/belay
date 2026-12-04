import { erc20Abi, zeroAddress, type Address } from "viem";
import fujiJson from "./fuji.json";

export interface FujiConfig {
  chainId: number;
  belay: Address;
  deployBlock: number;
  flashRescue: Address;
  flashRescueDeployBlock: number;
  lbFactory: Address;
  lbRouter: Address;
  defaultBinStep: number;
  pool: Address;
  oracle: Address;
  wavax: Address;
  aWavax: Address;
  usdc: Address;
  explorer: string;
}

export const fujiConfig: FujiConfig = {
  chainId: fujiJson.chainId,
  belay: fujiJson.belay as Address,
  deployBlock: fujiJson.deployBlock,
  flashRescue: (fujiJson.flashRescue ?? zeroAddress) as Address,
  flashRescueDeployBlock: fujiJson.flashRescueDeployBlock ?? fujiJson.deployBlock,
  lbFactory: (fujiJson.lbFactory ?? zeroAddress) as Address,
  lbRouter: (fujiJson.lbRouter ?? zeroAddress) as Address,
  defaultBinStep: fujiJson.defaultBinStep ?? 25,
  pool: fujiJson.pool as Address,
  oracle: fujiJson.oracle as Address,
  wavax: fujiJson.wavax as Address,
  aWavax: fujiJson.aWavax as Address,
  usdc: fujiJson.usdc as Address,
  explorer: fujiJson.explorer,
};

export const isBelayDeployed =
  fujiConfig.belay.toLowerCase() !== zeroAddress.toLowerCase();

export const isFlashRescueDeployed =
  fujiConfig.flashRescue.toLowerCase() !== zeroAddress.toLowerCase();

export { erc20Abi };

// Generated from contracts/out/Belay.sol/Belay.json (forge build). Do not edit by hand.
export const belayAbi = [
  {
    "type": "constructor",
    "inputs": [
      {
        "name": "pool",
        "type": "address",
        "internalType": "contract IPool"
      },
      {
        "name": "oracle",
        "type": "address",
        "internalType": "contract IAaveOracle"
      },
      {
        "name": "treasury",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "protocolFeeBps",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "FLOOR_HF_BPS",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "HF_TOLERANCE_BPS",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "MAX_BONUS_CAP_BPS",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "MIN_REPAY_BASE",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "ORACLE",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "contract IAaveOracle"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "POOL",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "contract IPool"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "PROTOCOL",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "string",
        "internalType": "string"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "PROTOCOL_FEE_BPS",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "TARGET_AIM_BUFFER_BPS",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "TREASURY",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "address"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "getRule",
    "inputs": [
      {
        "name": "user",
        "type": "address",
        "internalType": "address"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "tuple",
        "internalType": "struct Belay.Rule",
        "components": [
          {
            "name": "collateral",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "debt",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "triggerHFBps",
            "type": "uint16",
            "internalType": "uint16"
          },
          {
            "name": "targetHFBps",
            "type": "uint16",
            "internalType": "uint16"
          },
          {
            "name": "minBonusBps",
            "type": "uint16",
            "internalType": "uint16"
          },
          {
            "name": "maxBonusBps",
            "type": "uint16",
            "internalType": "uint16"
          },
          {
            "name": "maxSeizePerRescue",
            "type": "uint128",
            "internalType": "uint128"
          },
          {
            "name": "active",
            "type": "bool",
            "internalType": "bool"
          }
        ]
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "quote",
    "inputs": [
      {
        "name": "user",
        "type": "address",
        "internalType": "address"
      }
    ],
    "outputs": [
      {
        "name": "q",
        "type": "tuple",
        "internalType": "struct Belay.Quote",
        "components": [
          {
            "name": "rescuable",
            "type": "bool",
            "internalType": "bool"
          },
          {
            "name": "healthFactor",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "bonusBps",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "maxRepay",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "keeperCollateralOut",
            "type": "uint256",
            "internalType": "uint256"
          },
          {
            "name": "protocolFee",
            "type": "uint256",
            "internalType": "uint256"
          }
        ]
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "register",
    "inputs": [
      {
        "name": "collateral",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "debt",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "triggerHFBps",
        "type": "uint16",
        "internalType": "uint16"
      },
      {
        "name": "targetHFBps",
        "type": "uint16",
        "internalType": "uint16"
      },
      {
        "name": "minBonusBps",
        "type": "uint16",
        "internalType": "uint16"
      },
      {
        "name": "maxBonusBps",
        "type": "uint16",
        "internalType": "uint16"
      },
      {
        "name": "maxSeizePerRescue",
        "type": "uint128",
        "internalType": "uint128"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "rescue",
    "inputs": [
      {
        "name": "user",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "repayAmount",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "minCollateralOut",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "repaid",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "keeperCollateralOut",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "unregister",
    "inputs": [],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "event",
    "name": "Registered",
    "inputs": [
      {
        "name": "user",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "collateral",
        "type": "address",
        "indexed": false,
        "internalType": "address"
      },
      {
        "name": "debt",
        "type": "address",
        "indexed": false,
        "internalType": "address"
      },
      {
        "name": "triggerHFBps",
        "type": "uint16",
        "indexed": false,
        "internalType": "uint16"
      },
      {
        "name": "targetHFBps",
        "type": "uint16",
        "indexed": false,
        "internalType": "uint16"
      },
      {
        "name": "minBonusBps",
        "type": "uint16",
        "indexed": false,
        "internalType": "uint16"
      },
      {
        "name": "maxBonusBps",
        "type": "uint16",
        "indexed": false,
        "internalType": "uint16"
      },
      {
        "name": "maxSeizePerRescue",
        "type": "uint128",
        "indexed": false,
        "internalType": "uint128"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "Rescued",
    "inputs": [
      {
        "name": "user",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "keeper",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "repaid",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "seized",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "keeperCollateralOut",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "protocolFee",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "bonusBps",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "hfBefore",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "hfAfter",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "Unregistered",
    "inputs": [
      {
        "name": "user",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      }
    ],
    "anonymous": false
  },
  {
    "type": "error",
    "name": "EModeNotSupported",
    "inputs": []
  },
  {
    "type": "error",
    "name": "HealthNotImproved",
    "inputs": []
  },
  {
    "type": "error",
    "name": "InvalidParams",
    "inputs": []
  },
  {
    "type": "error",
    "name": "NoActiveRule",
    "inputs": []
  },
  {
    "type": "error",
    "name": "NotRescuable",
    "inputs": []
  },
  {
    "type": "error",
    "name": "OverRescued",
    "inputs": []
  },
  {
    "type": "error",
    "name": "PartialRescueInDeadZone",
    "inputs": []
  },
  {
    "type": "error",
    "name": "ReentrancyGuardReentrantCall",
    "inputs": []
  },
  {
    "type": "error",
    "name": "RepayTooSmall",
    "inputs": []
  },
  {
    "type": "error",
    "name": "SafeERC20FailedOperation",
    "inputs": [
      {
        "name": "token",
        "type": "address",
        "internalType": "address"
      }
    ]
  },
  {
    "type": "error",
    "name": "SeizeCapExceeded",
    "inputs": []
  },
  {
    "type": "error",
    "name": "Slippage",
    "inputs": []
  }
] as const;

export const aavePoolAbi = [
  {
    type: "function",
    name: "getUserAccountData",
    stateMutability: "view",
    inputs: [{ name: "user", type: "address" }],
    outputs: [
      { name: "totalCollateralBase", type: "uint256" },
      { name: "totalDebtBase", type: "uint256" },
      { name: "availableBorrowsBase", type: "uint256" },
      { name: "currentLiquidationThreshold", type: "uint256" },
      { name: "ltv", type: "uint256" },
      { name: "healthFactor", type: "uint256" },
    ],
  },
] as const;

export const aaveOracleAbi = [
  {
    type: "function",
    name: "getAssetPrice",
    stateMutability: "view",
    inputs: [{ name: "asset", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
] as const;

// Generated from contracts/out/FlashRescue.sol/FlashRescue.json (forge build). Do not edit by hand.
export const flashRescueAbi = [
  {
    "type": "constructor",
    "inputs": [
      {
        "name": "pool",
        "type": "address",
        "internalType": "contract IPool"
      },
      {
        "name": "belay",
        "type": "address",
        "internalType": "contract Belay"
      },
      {
        "name": "lbRouter",
        "type": "address",
        "internalType": "contract ILBRouter"
      }
    ],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "BELAY",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "contract Belay"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "LB_FACTORY",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "contract ILBFactory"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "LB_ROUTER",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "contract ILBRouter"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "POOL",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "address",
        "internalType": "contract IPool"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "executeOperation",
    "inputs": [
      {
        "name": "asset",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "amount",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "premium",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "initiator",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "params",
        "type": "bytes",
        "internalType": "bytes"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "bool",
        "internalType": "bool"
      }
    ],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "flashRescue",
    "inputs": [
      {
        "name": "user",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "maxRepayAmount",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "binStep",
        "type": "uint16",
        "internalType": "uint16"
      },
      {
        "name": "minProfit",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "outputs": [
      {
        "name": "profit",
        "type": "uint256",
        "internalType": "uint256"
      }
    ],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "previewFlashRescue",
    "inputs": [
      {
        "name": "user",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "maxRepayAmount",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "binStep",
        "type": "uint16",
        "internalType": "uint16"
      }
    ],
    "outputs": [
      {
        "name": "ok",
        "type": "bool",
        "internalType": "bool"
      },
      {
        "name": "borrow",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "collOut",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "swapOut",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "premium",
        "type": "uint256",
        "internalType": "uint256"
      },
      {
        "name": "profit",
        "type": "int256",
        "internalType": "int256"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "event",
    "name": "FlashRescued",
    "inputs": [
      {
        "name": "keeper",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "user",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "borrowed",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "repaid",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "collateralSold",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "debtOut",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "premium",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      },
      {
        "name": "profit",
        "type": "uint256",
        "indexed": false,
        "internalType": "uint256"
      }
    ],
    "anonymous": false
  },
  {
    "type": "error",
    "name": "InvalidInitiator",
    "inputs": []
  },
  {
    "type": "error",
    "name": "InvalidParams",
    "inputs": []
  },
  {
    "type": "error",
    "name": "NoCollateralReceived",
    "inputs": []
  },
  {
    "type": "error",
    "name": "NotRescuable",
    "inputs": []
  },
  {
    "type": "error",
    "name": "ReentrancyGuardReentrantCall",
    "inputs": []
  },
  {
    "type": "error",
    "name": "SafeERC20FailedOperation",
    "inputs": [
      {
        "name": "token",
        "type": "address",
        "internalType": "address"
      }
    ]
  },
  {
    "type": "error",
    "name": "UnauthorizedCallback",
    "inputs": []
  },
  {
    "type": "error",
    "name": "UnexpectedAsset",
    "inputs": []
  },
  {
    "type": "error",
    "name": "Unprofitable",
    "inputs": []
  }
] as const;
