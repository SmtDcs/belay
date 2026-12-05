// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice Live Avalanche Fuji addresses (verified with eth_call on 2026-12-03/04).
library FujiAddresses {
    address internal constant POOL = 0x8B9b2AF4afB389b4a70A474dfD4AdCD4a302bb40;
    address internal constant ORACLE = 0xd36338d0F231446b36008310f1DE0812784ADeBC;
    address internal constant WAVAX = 0xd00ae08403B9bbb9124bB305C09058E32C39A48c;
    address internal constant A_WAVAX = 0x50902e21C8CfB5f2e45127c1Bbcd6B985119b433;
    address internal constant USDC = 0x5425890298aed601595a70AB815c96711a31Bc65;
    address internal constant A_USDC = 0x9CFcc1B289E59FBe1E769f020C77315DF8473760;
    /// @dev Live Fuji Belay deployment (block 62109938, after pinned fork blocks below; fork tests deploy fresh Belay instances).
    address internal constant BELAY = 0x9910d3d88cd9343366f337e546364ac4c302011e;
    address internal constant LB_FACTORY = 0xb43120c4745967fa9b93E79C149E66B0f2D6Fe0c;
    address internal constant LB_ROUTER = 0x18556DA13313f3532c54711497A8FedAC273220E;
    /// @dev Pinned fork block for reproducible Belay core tests (Fuji, 2026-12-04).
    uint256 internal constant FORK_BLOCK = 62046000;
    /// @dev Pinned fork block for FlashRescue tests (Fuji, 2026-12-04).
    uint256 internal constant FLASH_FORK_BLOCK = 62091300;
}
