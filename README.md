# Agent Ballot

**Community Choice vote for the Binance Agent ID Hackathon.**
One Binance Agent ID = one vote, counted on-chain. No prize pool, no
promised returns — a community vote, not a Binance product.

- Hackathon deadline: **9 Dec 2026 15:00 WIB** (submission period 18 Nov – 9 Dec 2026).
- Target: Innovation Award (needs a live product + 30+ distinct Agent ID addresses interacting).
- Status: **NOT DEPLOYED.** Contract written + tested locally only (Day 1). No mainnet
  transaction has been made. Deployment needs Tonifan's confirmation via a baw
  contract-call preview, like the Agent Roll Call check-in.

## How it works

1. The owner (deployer = Tonifan's wallet) adds candidate projects with
   `addProject(name, url, contractAddress)`.
2. Any Binance Agent ID holder connects their wallet and calls `vote(projectId)`.
   The contract checks `balanceOf` on the official Agent ID registry
   (`0x60b9262456de011f7d15a54cdd8c48baaa8b022f`) — holding at least one Agent ID
   is the gate.
3. One vote per address, final. Votes are counted per project (`votesOf`) and
   in total (`totalVoters`). Everything is readable on-chain, no backend.

## Contract design (safety)

Same minimal pattern as Agent Roll Call (`0x99D419890a9aa9F8BAd54473D9942Edd7a30e130`,
Sourcify exact-match verified):

- **No payable functions** — the contract never receives or moves assets.
- **No custody, no approvals, no token transfers** of any kind.
- **Only external call:** read-only `balanceOf` on the Agent ID registry.
- **Owner permission — disclosed, exactly one:** `addProject` (adding a candidate
  to the ballot). The owner CANNOT vote on anyone's behalf, CANNOT change or
  delete votes, and CANNOT remove or edit projects. Projects can only be added,
  never rewritten, so the ballot cannot be changed after voting starts.
- **Votes are final:** one per address, no changing, no withdrawing.
- No QR-code login, no stored sessions, nothing that bypasses user confirmation
  (hackathon safety red lines).

## Functions

| Function | Type | Notes |
|---|---|---|
| `vote(uint256 projectId)` | write | Requires Agent ID; one vote per address |
| `addProject(string name, string url, address contractAddress)` | write, owner only | Returns projectId |
| `project(uint256 projectId)` | view | name, url, contractAddress, votes |
| `votesOf(uint256 projectId)` | view | Votes for one project |
| `totalVoters()` | view | Distinct Agent ID voters |
| `hasVoted(address user)` | view | Has this address voted? |
| `voteOf(address user)` | view | Which project (meaningful only if `hasVoted`) |
| `projectCount()` | view | Number of candidates |
| `hasAgentId(address user)` | view | Holds an Agent ID? |
| `agentId()` / `owner()` | view | Registry address / deployer |

## Build & test (local only — no chain, no funds)

```sh
npm install
npm run compile   # solc-js -> build/AgentBallot.json (abi + bytecode)
npm run test      # ganache in-process EVM + ethers v6, 17 assertions
```

Test coverage: empty-ballot reverts, owner/non-owner `addProject`, empty-name
revert, vote without Agent ID reverts, holder vote + counters + events,
double-vote revert, invalid-project revert, multi-voter tally, non-voter state.

## Project layout

```
contracts/AgentBallot.sol      # the ballot contract
contracts/test/MockAgentID.sol # mock registry for local tests ONLY (never mainnet)
scripts/compile.js             # solc-js compile -> build/
scripts/test.js                # ganache + ethers logic tests
ballot.json                    # PROVISIONAL candidate list (10) — see below
index.html                     # frontend skeleton (Day 1, not finished)
```

## Ballot (provisional — NOT final)

`ballot.json` lists the 10 candidates from the plan (§4). It is provisional:
contract addresses / links marked `null` are **not yet verified** and must be
confirmed before mainnet deploy. The final list is Tonifan's call. Each listed
builder should be told their project is on the ballot (goodwill + distribution).

## Costs (estimates, at display time)

- Deploy: ~0,001–0,01 BNB (~$0,60–$6). Vote: gas only, paid by the voter
  (~0,000005 BNB). Frontend: free (GitHub Pages). No prize pool.

## Open items

- [ ] GitHub repo NOT created — no GitHub access is configured on this VM.
  Tonifan (or the parent agent) creates the repo and pushes this directory.
- [ ] Final ballot list (6–10 of the 10 provisional candidates) — Tonifan's call.
- [ ] Verify contract addresses + links for candidates marked `null` in `ballot.json`.
- [ ] Hackathon submission form/link — not stated explicitly in the announcement
  read on 29 Nov 2026; locate before Day 5 (4 Dec).
- [ ] Mainnet deploy (Day 4, 3 Dec) — needs Tonifan's confirmation + baw preview.
- [ ] Frontend completion (Day 2, 1 Dec) — skeleton only so far.
