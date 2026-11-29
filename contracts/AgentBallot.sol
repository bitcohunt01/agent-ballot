// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice Minimal read interface for the Binance Agent ID contract.
/// @dev Agent ID is the "SPACE ID Agent ID" ERC-721 (symbol AI) on BNB Chain:
///      a non-transferable identity NFT where each holder owns a `name.ai`
///      identity. Production address: 0x60b9262456de011f7d15a54cdd8c48baaa8b022f.
///      The only thing Agent Ballot ever asks of it is `balanceOf` —
///      holding at least one Agent ID (balance > 0) is the gate for voting.
interface IAgentID {
    function balanceOf(address owner) external view returns (uint256);
}

/// @title Agent Ballot — Community Choice vote for the Binance Agent ID Hackathon
/// @notice Holders of a Binance Agent ID can vote once for their favourite
///         participating project. One identity = one vote, counted on-chain.
/// @dev Design constraints, on purpose (same pattern as Agent Roll Call):
///      - No payable functions: this contract never receives or moves assets.
///      - No custody, no approvals, no token transfers of any kind.
///      - The only external call is a read-only `balanceOf` on the Agent ID contract.
///      - The only owner permission is `addProject` (adding a candidate to the
///        ballot). It is disclosed in the README and in the BscScan source
///        verification. The owner cannot vote on anyone's behalf, cannot
///        change or delete votes, and cannot remove projects.
///      - Votes are final: one vote per address, no changing, no withdrawing.
contract AgentBallot {
    // ------------------------------------------------------------------
    // Agent ID integration
    // ------------------------------------------------------------------

    /// @notice The Agent ID contract checked for the holder gate.
    /// @dev Immutable and injected via the constructor so tests can pass a
    ///      mock; production passes 0x60b9262456de011f7d15a54cdd8c48baaa8b022f.
    IAgentID public immutable agentId;

    /// @notice Deployer of the contract. The ONLY owner permission is
    ///         `addProject` — see the function docs and the README.
    address public immutable owner;

    /// @notice True if `user` currently holds at least one Agent ID.
    function hasAgentId(address user) public view returns (bool) {
        return agentId.balanceOf(user) > 0;
    }

    // ------------------------------------------------------------------
    // Ballot state
    // ------------------------------------------------------------------

    struct Project {
        string name;
        string url;
        address contractAddress;
        uint256 votes;
    }

    Project[] private _projects;

    mapping(address => bool) private _hasVoted;
    mapping(address => uint256) private _voteOf;

    /// @notice Total votes cast (equals the number of distinct Agent ID voters).
    uint256 public totalVoters;

    event ProjectAdded(uint256 indexed projectId, string name, address contractAddress);
    event Vote(address indexed voter, uint256 indexed projectId, uint256 projectVotes, uint256 totalVoters);

    constructor(address agentIdContract) {
        require(agentIdContract != address(0), "AgentBallot: zero address");
        agentId = IAgentID(agentIdContract);
        owner = msg.sender;
    }

    // ------------------------------------------------------------------
    // Ballot management (owner only — see the design constraints above)
    // ------------------------------------------------------------------

    /// @notice Add a candidate project to the ballot. Owner only.
    /// @dev Projects can only be added, never removed or edited, so the
    ///      ballot cannot be rewritten after voting starts.
    function addProject(string calldata name, string calldata url, address contractAddress)
        external
        returns (uint256 projectId)
    {
        require(msg.sender == owner, "AgentBallot: not owner");
        require(bytes(name).length > 0, "AgentBallot: empty name");
        projectId = _projects.length;
        _projects.push(Project({name: name, url: url, contractAddress: contractAddress, votes: 0}));
        emit ProjectAdded(projectId, name, contractAddress);
    }

    /// @notice Number of candidate projects on the ballot.
    function projectCount() public view returns (uint256) {
        return _projects.length;
    }

    /// @notice Full details of one candidate project.
    function project(uint256 projectId)
        public
        view
        returns (string memory name, string memory url, address contractAddress, uint256 votes)
    {
        require(projectId < _projects.length, "AgentBallot: invalid project");
        Project storage p = _projects[projectId];
        return (p.name, p.url, p.contractAddress, p.votes);
    }

    /// @notice Votes received by one candidate project.
    function votesOf(uint256 projectId) public view returns (uint256) {
        require(projectId < _projects.length, "AgentBallot: invalid project");
        return _projects[projectId].votes;
    }

    // ------------------------------------------------------------------
    // Voting
    // ------------------------------------------------------------------

    /// @notice True if `user` has already cast their (single) vote.
    function hasVoted(address user) public view returns (bool) {
        return _hasVoted[user];
    }

    /// @notice The project `user` voted for. Only meaningful when
    ///         `hasVoted(user)` is true; returns 0 otherwise.
    function voteOf(address user) public view returns (uint256) {
        return _voteOf[user];
    }

    /// @notice Vote for a candidate project. Requires holding an Agent ID;
    ///         one vote per address, final — no changing, no withdrawing.
    function vote(uint256 projectId) external {
        // The Agent ID gate: only holders can take part.
        require(hasAgentId(msg.sender), "AgentBallot: no Agent ID");
        require(projectId < _projects.length, "AgentBallot: invalid project");
        require(!_hasVoted[msg.sender], "AgentBallot: already voted");

        _hasVoted[msg.sender] = true;
        _voteOf[msg.sender] = projectId;
        _projects[projectId].votes += 1;
        totalVoters += 1;

        emit Vote(msg.sender, projectId, _projects[projectId].votes, totalVoters);
    }
}
