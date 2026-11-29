// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice Minimal mock of the Binance Agent ID registry, for local tests ONLY.
/// @dev Never deployed to mainnet. Mirrors the real registry's `balanceOf`
///      gate so the AgentBallot tests can mint Agent IDs to test accounts.
contract MockAgentID {
    mapping(address => uint256) private _balances;

    function mint(address to) external {
        _balances[to] += 1;
    }

    function balanceOf(address owner) external view returns (uint256) {
        return _balances[owner];
    }
}
