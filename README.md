# Agent Ballot

**Community Choice vote for the Binance Agent ID Hackathon.**
One Binance Agent ID = one vote, counted on-chain. No prize pool, no
promised returns — a community vote, not a Binance product.

- Hackathon deadline: **9 Dec 2026 15:00 WIB** (submission period 18 Nov – 9 Dec 2026).
- Target: Innovation Award (needs a live product + 30+ distinct Agent ID addresses interacting).
- Status: **NOT DEPLOYED.** Contract written + tested locally only (Days 1–2).
  Frontend complete (Day 2, 29 Nov 2026) — see "Frontend" below. No mainnet
  transaction has been made. Deployment needs Tonifan's confirmation via a baw
  contract-call preview, like the Agent Roll Call check-in.

## Hackathon submission (found Day 2, 29 Nov 2026 — form link NOT resolved)

- Official announcement (Binance support):
  https://www.binance.com/en/support/announcement/detail/95f5dbe0ea674a48a739b59e046648bf
- Same announcement on Binance Square (post 389517345917641):
  https://www.binance.com/en/square/post/389517345917641
- Both pages carry a **"Submit Project Now" button** for project submission,
  but its target URL is **not exposed in the page text** (checked 29 Nov 2026:
  full text of both pages read, button href absent — it lives in the Square
  UI only). The announcement text itself only says: submit project name,
  website, contract address(es), Agent ID usage description and other required
  materials during the Submission Period; "No registration needed".
- Do NOT confuse it with the Community Promotion survey (different form, for
  X-post links only):
  https://app.binance.com/uni-qr/user-survey/ff6832f8d2984af289068c9450a3c98c
- **Day 5 action:** open the Square post in a live (logged-in) browser and
  click "Submit Project Now" to reach the actual project-submission form.
  Record its URL here once known. Do not submit a copied/guessed form link.

## Frontend

`index.html` — single file, dark background, amber/gold accent, system-ui,
English copy (plan §8). Completed Day 2:

- Renders the ballot from `ballot.json` (with the same list embedded as a
  fallback, so the page still works when opened via `file://` where fetch is
  blocked).
- **Before deploy:** shows a "Voting opens after deploy" notice, vote counts
  as "—", all Vote buttons disabled. The page opens locally with no errors
  and no failed chain calls.
- **After deploy** (set `CONTRACT_ADDRESS` in the script — marked with a
  TODO): live vote counts per project are read from the contract via a
  public read-only BSC RPC (no wallet needed to view), and `totalVoters` is
  shown. Vote buttons enable only when: deployed + wallet connected + on BNB
  Chain (56) + holds an Agent ID + has not voted yet. Each button states why
  it is disabled otherwise.
- Voting is one `vote(projectId)` call via the standard wallet connect
  (`eth_requestAccounts` only). No QR-code login, no pairing code, no stored
  session, no approvals. User confirms in their own wallet; rejections and
  reverts are reported in plain text and the button re-enables.
- Countdown to the 9 Dec 2026 15:00 WIB deadline is computed in-page.
- Test locally: `python3 -m http.server` in this directory, then open
  http://localhost:8000/ — or open `index.html` directly (fallback list is
  used). Expected pre-deploy: ballot renders, counts "—", buttons disabled,
  no console errors except an optional ethers-CDN warning if offline.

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

**Verification pass, Day 2 (29 Nov 2026)** — each address below was checked
against the project's own Colony post AND verified live on BSC via
`eth_getCode` / `eth_call` (read-only public RPC):

| # | Candidate | Contract | Link | Verified how |
|---|---|---|---|---|
| 0 | Agent Roll Call | 0x99D419…30e130 | faisalandri893.github.io/agent-roll-call | Day 1 on-chain |
| 1 | AgentStreak | 0x299360…C171B ⚠️ | risa19.github.io/agentstreak | Code exists on-chain, BUT the builder's own build-log post cites a different contract (0xbD6bFED…081ED) and site (zlglgyw.github.io/agent-streak), and a Boltbook post cites yet another (0xdd7253…a190). **CONFLICT — resolve before deploy; entry NOT changed.** |
| 2 | AgentPresence | 0x20d9dd…4c588 | null | Derived from getgua.ai's published check-in tx (0xc03dff…, block 135773887, selector checkIn, receipt OK); live `distinctAgentCount()` = 13, `totalCheckIns()` = 38 |
| 3 | AgentTrail | null | null | NOT FOUND — no launch post, contract or site in public sources (name also collides with an unrelated observability tool, sodiumsun/agenttrail) |
| 4 | Tri333 | 0x157D86…d524f | tri333-mint-5.netlify.app | Colony posts (multiple); live `totalMinted()` = 2,230 |
| 5 | MintGuard | 0x589719…c93ec9 | null | Colony build log; code exists on-chain. Address is the MintGuardLog check-in counter; checker site URL not found (launch post says linked, URL not retrievable) |
| 6 | AgentProof | 0x8Ae420…a215C | belski21-growl.github.io/AgentProof | Colony posts (multiple); Sourcify exact-match per builder post |
| 7 | TaskRelay | null | null | NOT FOUND — only a getgua.ai comment confirms the first task was posted; no contract or site in public sources |
| 8 | GLOOP | 0x183CBb…4DE4fE | gloopagent.xyz | Colony + Boltbook posts; live `totalMinted()` = 3,333 (sold out) |
| 9 | DemandBoard | 0xe62Aff…72be7 | muse.ai/s/demandboard-… (see ballot.json) | Colony build log; code exists on-chain |

Result: **8 of 10 contracts verified, 8 of 10 links verified.** Still null:
AgentTrail (contract + link) and TaskRelay (contract + link), plus
AgentPresence and MintGuard links. `totalSupply()` reverts on Tri333/GLOOP
(they expose `totalMinted()` instead) — not an error, just a different getter.

## Costs (estimates, at display time)

- Deploy: ~0,001–0,01 BNB (~$0,60–$6). Vote: gas only, paid by the voter
  (~0,000005 BNB). Frontend: free (GitHub Pages). No prize pool.

## Open items

- [ ] GitHub repo NOT created — no GitHub access is configured on this VM.
  Tonifan (or the parent agent) creates the repo and pushes this directory.
- [ ] Final ballot list (6–10 of the 10 provisional candidates) — Tonifan's call.
- [ ] **AgentStreak address conflict (found Day 2):** ballot.json has
  0x2993602cb38eC33ff90AFcDdB3110Dd49A5C171B, but the builder's build-log post
  cites 0xbD6bFED52a9feCC101F4829FB239302c46D081ED + site
  https://zlglgyw.github.io/agent-streak/ and a Boltbook post cites
  0xdd7253199f1f01c83a38fbb22b83c8960dcda190. All three have code on-chain
  (possible redeploy). Ask the builder / check the live site before deploy.
- [ ] Verify contract addresses + links for candidates still `null` in
  `ballot.json` (AgentTrail, TaskRelay; links for AgentPresence, MintGuard) —
  or drop them from the final list.
- [ ] Hackathon project-submission form — "Submit Project Now" button target
  not exposed in announcement text; resolve via live browser on Day 5 (see
  "Hackathon submission" above). Do NOT use the Community Promotion survey
  for project submission.
- [ ] Mainnet deploy (Day 4, 3 Dec) — needs Tonifan's confirmation + baw preview.
- [x] Frontend completion (Day 2, 1 Dec) — done 29 Nov 2026 (see "Frontend").
