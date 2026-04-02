// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

/**
 * @title Voting
 * @dev Implements a secure e-voting system with a fixed 8-hour window.
 */
contract Voting {
    struct Candidate {
        uint256 id;
        string name;
        uint256 voteCount;
    }

    address public admin;
    mapping(address => bool) public hasVoted;
    Candidate[] public candidates;
    
    uint256 public startTime;
    uint256 public endTime;
    bool public electionStarted;

    event Voted(address indexed voter, uint256 candidateId);
    event ElectionStarted(uint256 startTime, uint256 endTime);

    modifier onlyAdmin() {
        require(msg.sender == admin, "Only admin can perform this action");
        _;
    }

    modifier electionActive() {
        require(electionStarted, "Election has not started");
        require(block.timestamp >= startTime && block.timestamp <= endTime, "Election is not active");
        _;
    }

    constructor() {
        admin = msg.sender;
    }

    /**
     * @dev Starts the election and adds candidates.
     * @param _candidateNames Names of the candidates.
     */
    function startElection(string[] memory _candidateNames) public onlyAdmin {
        require(!electionStarted, "Election already started");
        
        for (uint256 i = 0; i < _candidateNames.length; i++) {
            candidates.push(Candidate({
                id: i,
                name: _candidateNames[i],
                voteCount: 0
            }));
        }

        startTime = block.timestamp;
        endTime = startTime + 8 hours;
        electionStarted = true;

        emit ElectionStarted(startTime, endTime);
    }

    /**
     * @dev Casts a vote for a candidate.
     * @param _candidateId The ID of the candidate.
     */
    function vote(uint256 _candidateId) public electionActive {
        require(!hasVoted[msg.sender], "You have already voted");
        require(_candidateId < candidates.length, "Invalid candidate ID");

        candidates[_candidateId].voteCount++;
        hasVoted[msg.sender] = true;

        emit Voted(msg.sender, _candidateId);
    }

    /**
     * @dev Returns the list of candidates and their vote counts.
     */
    function getResults() public view returns (Candidate[] memory) {
        return candidates;
    }

    /**
     * @dev Returns election status.
     */
    function getStatus() public view returns (bool active, uint256 remainingTime) {
        if (!electionStarted) return (false, 0);
        if (block.timestamp > endTime) return (false, 0);
        return (true, endTime - block.timestamp);
    }
}
