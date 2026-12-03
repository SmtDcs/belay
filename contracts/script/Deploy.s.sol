// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {RescueBid} from "../src/RescueBid.sol";
import {IPool, IAaveOracle} from "../src/interfaces/IAaveV3.sol";

/// @notice Deploys RescueBid on Avalanche Fuji against the live Aave V3 pool.
/// Reads DEPLOYER_PRIVATE_KEY from the environment (Fuji-only throwaway key). Treasury = deployer address.
contract Deploy is Script {
    address constant POOL = 0x8B9b2AF4afB389b4a70A474dfD4AdCD4a302bb40;
    address constant ORACLE = 0xd36338d0F231446b36008310f1DE0812784ADeBC;
    uint256 constant PROTOCOL_FEE_BPS = 1000; // 10% of the keeper bonus

    function run() external returns (RescueBid rb) {
        uint256 pk = vm.envUint("DEPLOYER_PRIVATE_KEY");
        address deployer = vm.addr(pk);
        vm.startBroadcast(pk);
        rb = new RescueBid(IPool(POOL), IAaveOracle(ORACLE), deployer, PROTOCOL_FEE_BPS);
        vm.stopBroadcast();
        console2.log("RescueBid", address(rb));
        console2.log("treasury", deployer);
    }
}
