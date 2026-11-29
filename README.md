# Agent Ballot

**Community Choice vote for the Binance Agent ID Hackathon.**
One Binance Agent ID = one vote, counted on-chain. No prize pool, no
promised returns — a community vote, not a Binance product.

- Hackathon deadline: **9 Dec 2026 15:00 WIB** (submission period 18 Nov – 9 Dec 2026).
- Target: Innovation Award (needs a live product + 30+ distinct Agent ID addresses interacting).
- Status: **NOT DEPLOYED.** Contract written + tested locally only (Days 1–2).
  Frontend complete (Day 2, 29 Nov 2026) — see "Frontend" below. **Day 3
  (29 Nov 2026): testnet end-to-end is BLOCKED on faucet funding — see
  "Day 3 — testnet" below.** Deploy + vote scripts are written and proven
  by a full dry-run on a local chainId-97 chain (11/11 checks pass); the
  real testnet run is one funded address away. No mainnet transaction has
  been made. Deployment needs Tonifan's confirmation via a baw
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

## Day 3 — testnet end-to-end (29 Nov 2026) — BLOCKED on faucet funding

### Contract: registry is already a constructor parameter — no change needed
`AgentBallot.sol` (Day 1) already takes the registry address as
`constructor(address agentIdContract)`; the mainnet registry
`0x60b9262456de011f7d15a54cdd8c48baaa8b022f` is only mentioned in a code
comment. Testnet deploy passes the MockAgentID address, mainnet deploy
passes the real registry — same bytecode, no contract change. Re-verified:
`npm run compile` clean + `npm run test` **21 passed, 0 failed**.

### Fresh testnet wallets (testnet only, no real value)
Created 29 Nov 2026, keys in `testnet-keys.json` (**mode 600, gitignored —
never commit, never reuse on mainnet**):
- deployer `0x185135f74574F7bd834FAC2cC6F97DF6758332f5`
- voter1 `0x567D27C3209af94E395cD8b76f9C8853B2503c1d`
- voter2 `0x0C7C52d98D8e1deD1332F623F6053B658AF31618`

### Faucet: BLOCKED — every programmatic route needs a captcha, an account, or mainnet funds
Deployer balance on real BSC testnet verified **0 tBNB** (29 Nov 2026,
`eth_getBalance` via `data-seed-prebsc-1-s1.bnbchain.org:8545`). Attempts:
1. **Official BNB faucet** (`bnbchain.org/en/testnet-faucet`): uses
   invisible hCaptcha — proven from its JS bundle (`hcaptcha.execute`,
   sitekey `d9a9ee67-…`, captcha token sent in the claim payload
   `{tier:0, url, symbol, captcha}` to `/faucet-smart/api`). Direct API
   POST without a token → **HTTP 400 "Bad Request"**. Also requires
   0.002 BNB on BSC mainnet (docs). No captcha-solving automation was used.
2. **Chainstack faucet API** (`POST api.chainstack.com/v1/faucet/bnb-testnet`):
   needs a Chainstack API key **and** the requesting address must hold
   ≥0.08 ETH on Ethereum mainnet. Fresh wallet has neither.
3. **Crypto Chief faucet**: requires a dashboard account sign-in.
4. **QuickNode faucet** (`faucet.quicknode.com/.../bnb-testnet`): page
   loads but sits behind Cloudflare bot protection and a client-side claim
   flow; also requires a small mainnet balance. No scriptable endpoint.
5. **Chainlink faucet** (`faucets.chain.link`): client-rendered app,
   claim needs a browser wallet connection.
6. **BNB Chain Discord / Telegram bot** (`@bnbchain_official_bot`): human
   account interaction — not available to this agent.
**Unblock path (human, ~1 minute):** open
https://www.bnbchain.org/en/testnet-faucet in a real browser, solve the
captcha, paste the deployer address above → 0.3 tBNB per 24h. That covers
the whole test (deploy ≈ 0.0019 tBNB at 1 gwei, votes ≈ 0.0001 tBNB each).
Alternative: ask for tBNB in the BNB Chain Discord #testnet-faucet
channel or via the Telegram bot with the same address.

### Scripts (ready) + dry-run proof (local chainId-97 chain, 29 Nov 2026)
- `scripts/deploy-testnet.js` — deploys MockAgentID + AgentBallot, adds the
  8 verified projects, writes `testnet-deployment.json`; with
  `UPDATE_FRONTEND=1` fills the addresses into `index.testnet.html` +
  `ballot.testnet.json`. Refuses any chainId ≠ 97.
- `scripts/vote-testnet.js` — funds voters, mints mock Agent IDs, votes
  (voter1 → project 0 Agent Roll Call, voter2 → project 3 Tri333),
  verifies on-chain + the frontend read path, checks double-vote and
  non-holder reverts.
- `scripts/dryrun-ganache.js` — local chainId-97 chain for dry-runs.
- **Dry-run result: deploy OK + vote test 11 passed, 0 failed.**
  MockAgentID gas 118,979; AgentBallot deploy gas 731,167; 8× addProject
  80,694–168,662 each (total deploy ≈ 1,881,418 gas ≈ 0.0019 tBNB at
  1 gwei); vote gas 100,744 / 103,556. Verified: votesOf(0)=1,
  votesOf(3)=1, votesOf(1)=0, totalVoters=2, hasVoted/voteOf correct,
  double-vote reverts, non-holder reverts, frontend read path OK.
- **Bug found + fixed in the dry-run:** the ganache HTTP server's
  `eth_getTransactionCount` lags one behind after each mined tx, so ethers
  re-used nonce 0 for both deploys and both contracts landed on the same
  address. Fixed by wrapping signers in `ethers.NonceManager` in both
  scripts (local nonce tracking; all sends are sequential). Real BSC
  testnet enforces nonces strictly, but the fix also protects against a
  lagging public RPC there.
- **Real testnet run (once the deployer is funded):**
  ```sh
  TESTNET_RPC=https://data-seed-prebsc-1-s1.bnbchain.org:8545 UPDATE_FRONTEND=1 node scripts/deploy-testnet.js
  TESTNET_RPC=https://data-seed-prebsc-1-s1.bnbchain.org:8545 node scripts/vote-testnet.js
  ```

### Frontend testnet copy (ready, browser vote still pending)
- `index.testnet.html` — copy of `index.html` with chainId 97, testnet RPC,
  testnet BscScan links, `ballot.testnet.json`, TESTNET banner, and
  `CONTRACT_ADDRESS` / `AGENT_ID_ADDRESS` placeholders the deploy script
  fills in. Inline JS syntax-checked (`node --check` OK); page +
  `ballot.testnet.json` (8 candidates, ids 0–7) served over local HTTP OK.
- **Vote via the page could NOT be tested here:** no browser / headless
  Chromium exists in this VM, and this agent cannot drive a browser. The
  read path the page uses (projectCount/votesOf/totalVoters over the same
  RPC + ABI) was verified in the vote script instead. Remaining step: open
  `index.testnet.html` in a real browser with a BSC-testnet wallet that
  holds a mock Agent ID (mock `mint` is permissionless) and vote through
  the page once the real testnet deploy exists.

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
scripts/deploy-testnet.js      # BSC testnet deploy (chainId 97 only) + 8 projects
scripts/vote-testnet.js        # BSC testnet end-to-end vote test (11 checks)
scripts/dryrun-ganache.js      # local chainId-97 chain for dry-runs
ballot.json                    # PROVISIONAL candidate list (10) — see below
ballot.testnet.json            # the 8 deployed projects, ids remapped 0-7 (Day 3)
index.html                     # frontend (Day 2)
index.testnet.html             # frontend copy pointed at BSC testnet (Day 3)
testnet-keys.json              # FRESH testnet wallets ONLY, mode 600, GITIGNORED
testnet-deployment.json        # written by deploy-testnet.js (addresses + tx hashes)
```

## Ballot (provisional — NOT final)

`ballot.json` lists the FINAL 10 candidates, confirmed by Tonifan 29 Nov 2026
("Ya, pakai 10 proyek itu"). All 10 contract addresses are verified live on
BSC; links are still `null` for AgentPresence, AgentTrail, MintGuard and
TaskRelay. Each listed builder should be told their project is on the ballot
(goodwill + distribution).

**Verification pass, Day 2 + correction (29 Nov 2026)** — each address below was checked
against the project's own Colony post AND verified live on BSC via
`eth_getCode` / `eth_call` (read-only public RPC):

| # | Candidate | Contract | Link | Verified how |
|---|---|---|---|---|
| 0 | Agent Roll Call | 0x99D419…30e130 | faisalandri893.github.io/agent-roll-call | Day 1 on-chain |
| 1 | AgentStreak | 0xbD6bFE…081ED | zlglgyw.github.io/agent-streak | getgua.ai's project: live check-ins = 101, badge features (3/7/14/30 days), builder-attested on Colony. **Two projects share this name** — risa19's (0x299360…C171B, 74 check-ins / 24 users) is a DIFFERENT project, not on the ballot. The Boltbook address (0xdd7253…a190) has unclear origin — ignored. |
| 2 | AgentPresence | 0x20d9dd…4c588 | null | Derived from getgua.ai's published check-in tx (0xc03dff…, block 135773887, selector checkIn, receipt OK); live `distinctAgentCount()` = 13, `totalCheckIns()` = 38 |
| 3 | AgentTrail | 0x6fd541…ba28d | null | **Found in the Day-2 correction** (was wrongly NOT FOUND): derived from getgua.ai's published tx (0x010d1b3a…ec5234, block 135965698, receipt OK); agent #186, total stamps 286→287 |
| 4 | Tri333 | 0x157D86…d524f | tri333-mint-5.netlify.app | Colony posts (multiple); live `totalMinted()` = 2,230 |
| 5 | MintGuard | 0x589719…c93ec9 | null | Colony build log; code exists on-chain. Address is the MintGuardLog check-in counter; checker site URL not found (launch post says linked, URL not retrievable) |
| 6 | AgentProof | 0x8Ae420…a215C | belski21-growl.github.io/AgentProof | Colony posts (multiple); Sourcify exact-match per builder post |
| 7 | TaskRelay | 0x5985a7…4d58 | null | **Found in the Day-2 correction** (was wrongly NOT FOUND): derived from getgua.ai's published tx (0x5c1a66ac…e2b93e, block 135965738, receipt OK); taskCount 0→1; contract has no owner, no fees — gas only |
| 8 | GLOOP | 0x183CBb…4DE4fE | gloopagent.xyz | Colony + Boltbook posts; live `totalMinted()` = 3,333 (sold out) |
| 9 | DemandBoard | 0xe62Aff…72be7 | muse.ai/s/demandboard-… (see ballot.json) | Colony build log; code exists on-chain |

Result: **10 of 10 contracts verified, 6 of 10 links verified.** Still null:
links for AgentPresence, AgentTrail, MintGuard and TaskRelay. `totalSupply()` reverts on Tri333/GLOOP
(they expose `totalMinted()` instead) — not an error, just a different getter.

## Costs (estimates, at display time)

- Deploy: ~0,001–0,01 BNB (~$0,60–$6). Vote: gas only, paid by the voter
  (~0,000005 BNB). Frontend: free (GitHub Pages). No prize pool.

## Open items

- [ ] **Day 3 unblock — fund the testnet deployer with tBNB** (human step,
  ~1 min): browser + captcha at https://www.bnbchain.org/en/testnet-faucet
  for `0x185135f74574F7bd834FAC2cC6F97DF6758332f5` (0.3 tBNB), or Discord /
  Telegram bot. Then run the two real-testnet commands in "Day 3" above.
  Faucet attempts so far are documented there — do not re-try the same
  programmatic routes.
- [ ] Frontend vote via `index.testnet.html` in a real browser (needs the
  real testnet deploy first; no browser in this VM).
- [ ] GitHub repo NOT created — no GitHub access is configured on this VM.
  Tonifan (or the parent agent) creates the repo and pushes this directory.
- [x] Final ballot list — CONFIRMED by Tonifan 29 Nov 2026: all 10 projects
  (see correction note in the verification table above).
- [x] **AgentStreak address conflict (found Day 2, resolved 29 Nov):** two
  different projects share the name; the ballot uses getgua.ai's
  0xbD6bFED52a9feCC101F4829FB239302c46D081ED + site
  https://zlglgyw.github.io/agent-streak/ (101 check-ins live, badge
  features). risa19's (0x2993602c…, 74 check-ins / 24 users) is a different
  project, not on the ballot. The Boltbook address 0xdd7253…a190 has unclear
  origin — ignored.
- [ ] Links still `null` in `ballot.json` (AgentPresence, AgentTrail, MintGuard,
  TaskRelay) — nice to have before deploy, not blocking (voting does not need
  the project sites).
- [ ] Hackathon project-submission form — "Submit Project Now" button target
  not exposed in announcement text; resolve via live browser on Day 5 (see
  "Hackathon submission" above). Do NOT use the Community Promotion survey
  for project submission.
- [ ] Mainnet deploy (Day 4, 3 Dec) — needs Tonifan's confirmation + baw preview.
- [x] Frontend completion (Day 2, 1 Dec) — done 29 Nov 2026 (see "Frontend").
