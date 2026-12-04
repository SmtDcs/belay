// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {FlashRescue} from "../src/FlashRescue.sol";
import {Belay} from "../src/Belay.sol";
import {IPool} from "../src/interfaces/IAaveV3.sol";
import {ILBRouter} from "../src/interfaces/ILFJ.sol";

/// @notice Deploys FlashRescue on Avalanche Fuji against live Aave V3, Belay, and LFJ V2.2 LBRouter.
contract DeployFlashRescue is Script {
    address constant POOL = 0x8B9b2AF4afB389b4a70A474dfD4AdCD4a302bb40;
    address constant BELAY = 0x9910d3d88cd9343366f337e546364ac4c302011e;
    address constant LB_ROUTER = 0x18556DA13313f3532c54711497A8FedAC273220E;

    function run() external returns (FlashRescue fr) {
        uint256 pk = vm.envUint("DEPLOYER_PRIVATE_KEY");
        vm.startBroadcast(pk);
        fr = new FlashRescue(IPool(POOL), Belay(BELAY), ILBRouter(LB_ROUTER));
        vm.stopBroadcast();
        console2.log("FlashRescue", address(fr));
        console2.log("LBFactory", address(fr.LB_FACTORY()));
    }
}
