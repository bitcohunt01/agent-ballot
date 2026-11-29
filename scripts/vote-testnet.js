// End-to-end vote test on BSC TESTNET against a deployed AgentBallot.
// Reads testnet-deployment.json (from deploy-testnet.js) + testnet-keys.json.
//
// Flow:
//   1. Deployer funds voter1 + voter2 with 0.02 tBNB each (gas for voting).
//   2. Deployer mints a mock Agent ID to voter1 and voter2.
//   3. voter1 votes project 0 (Agent Roll Call); voter2 votes project 3 (AgentTrail).
//   4. Verifies on-chain via the testnet RPC: votesOf, totalVoters,
//      hasVoted, voteOf, project().
//   5. Negative checks (expect reverts): double-vote by voter1,
//      vote by a non-holder (deployer holds no mock Agent ID).
//   6. Re-reads the same values the frontend reads (projectCount/votesOf/
//      totalVoters over the public testnet RPC) — the read path index.html uses.
//
// Usage:  TESTNET_RPC=https://data-seed-prebsc-1-s1.bnbchain.org:8545 node scripts/vote-testnet.js
// Exits non-zero if any check fails. TESTNET ONLY (chainId 97 enforced).
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const { ethers } = require("ethers");

const ROOT = path.resolve(__dirname, "..");
const RPC_URL = process.env.TESTNET_RPC || "https://data-seed-prebsc-1-s1.bnbchain.org:8545";
const KEYS_FILE = process.env.KEYS_FILE || path.join(ROOT, "testnet-keys.json");
const DEPLOYMENT_FILE = process.env.DEPLOYMENT_FILE || path.join(ROOT, "testnet-deployment.json");

const load = (name) => JSON.parse(fs.readFileSync(path.join(ROOT, "build", `${name}.json`), "utf8"));
const FUND = ethers.parseEther("0.02"); // tBNB per voter, for vote gas

let passed = 0;
let failed = 0;
async function check(label, fn) {
  try {
    await fn();
    passed++;
    console.log(`  PASS  ${label}`);
  } catch (e) {
    failed++;
    console.log(`  FAIL  ${label}\n        ${String(e.message || e).split("\n")[0]}`);
  }
}

async function expectRevert(promise, reason) {
  try {
    await promise;
  } catch (e) {
    const msg = String((e && e.reason) || (e && e.message) || e);
    if (!msg.includes(reason)) throw new Error(`expected revert "${reason}", got: ${msg}`);
    return;
  }
  throw new Error(`expected revert "${reason}", but the call succeeded`);
}

async function main() {
  const provider = new ethers.JsonRpcProvider(RPC_URL);
  const network = await provider.getNetwork();
  if (network.chainId !== 97n) {
    throw new Error(`REFUSING: chainId is ${network.chainId}, expected 97 (BSC testnet).`);
  }
  const deployment = JSON.parse(fs.readFileSync(DEPLOYMENT_FILE, "utf8"));
  const keys = JSON.parse(fs.readFileSync(KEYS_FILE, "utf8"));
  // NonceManager per signer: see deploy-testnet.js — a lagging provider
  // count makes ethers re-use a nonce on rapid sequential sends.
  const deployer = new ethers.NonceManager(new ethers.Wallet(keys.deployer.privateKey, provider));
  const voter1 = new ethers.NonceManager(new ethers.Wallet(keys.voter1.privateKey, provider));
  const voter2 = new ethers.NonceManager(new ethers.Wallet(keys.voter2.privateKey, provider));
  const deployerAddr = await deployer.getAddress();
  const voter1Addr = await voter1.getAddress();
  const voter2Addr = await voter2.getAddress();
  console.log(`AgentBallot (testnet): ${deployment.agentBallot.address}`);
  console.log(`MockAgentID (testnet): ${deployment.mockAgentId.address}`);
  console.log(`voter1: ${voter1Addr}\nvoter2: ${voter2Addr}`);

  const mock = load("MockAgentID");
  const ballot = load("AgentBallot");
  const mockAgent = new ethers.Contract(deployment.mockAgentId.address, mock.abi, deployer);
  const agentBallot = new ethers.Contract(deployment.agentBallot.address, ballot.abi, deployer);

  // 1. Fund the voters (deployer -> voters, gas money only).
  for (const { signer: v, address: vAddr } of [{ signer: voter1, address: voter1Addr }, { signer: voter2, address: voter2Addr }]) {
    const before = await provider.getBalance(vAddr);
    if (before < ethers.parseEther("0.001")) {
      const tx = await deployer.sendTransaction({ to: vAddr, value: FUND });
      const rc = await tx.wait();
      console.log(`funded ${vAddr} with 0.02 tBNB (tx ${rc.hash})`);
    } else {
      console.log(`${vAddr} already funded (${ethers.formatEther(before)} tBNB) — skipping top-up`);
    }
  }

  // 2. Mint mock Agent IDs to both voters.
  for (const { address: vAddr } of [{ address: voter1Addr }, { address: voter2Addr }]) {
    if (!(await agentBallot.hasAgentId(vAddr))) {
      const tx = await mockAgent.mint(vAddr);
      const rc = await tx.wait();
      console.log(`minted mock Agent ID to ${vAddr} (tx ${rc.hash}, gas ${rc.gasUsed})`);
    } else {
      console.log(`${vAddr} already holds a mock Agent ID — skipping mint`);
    }
  }

  // 3. Votes: voter1 -> project 0 (Agent Roll Call), voter2 -> project 3 (Tri333).
  const votes = [
    { wallet: voter1, address: voter1Addr, projectId: 0, name: "Agent Roll Call" },
    { wallet: voter2, address: voter2Addr, projectId: 3, name: "AgentTrail" },
  ];
  for (const { wallet, address, projectId, name } of votes) {
    if (await agentBallot.hasVoted(address)) {
      console.log(`${address} already voted — skipping vote for ${name}`);
      continue;
    }
    const tx = await agentBallot.connect(wallet).vote(projectId);
    const rc = await tx.wait();
    console.log(`vote: ${address} -> project ${projectId} (${name}) — tx ${rc.hash}, gas ${rc.gasUsed}, status ${rc.status}`);
    assert.strictEqual(rc.status, 1, "vote tx must succeed");
  }

  // 4. On-chain verification (fresh reads from the testnet RPC).
  await check("votesOf(0) [Agent Roll Call] = 1", async () => {
    assert.strictEqual(await agentBallot.votesOf(0), 1n);
  });
  await check("votesOf(3) [AgentTrail] = 1", async () => {
    assert.strictEqual(await agentBallot.votesOf(3), 1n);
  });
  await check("votesOf(1) [AgentStreak] = 0", async () => {
    assert.strictEqual(await agentBallot.votesOf(1), 0n);
  });
  await check("totalVoters() = 2", async () => {
    assert.strictEqual(await agentBallot.totalVoters(), 2n);
  });
  await check("hasVoted(voter1) = true, voteOf(voter1) = 0", async () => {
    assert.strictEqual(await agentBallot.hasVoted(voter1Addr), true);
    assert.strictEqual(await agentBallot.voteOf(voter1Addr), 0n);
  });
  await check("hasVoted(voter2) = true, voteOf(voter2) = 3", async () => {
    assert.strictEqual(await agentBallot.hasVoted(voter2Addr), true);
    assert.strictEqual(await agentBallot.voteOf(voter2Addr), 3n);
  });
  await check("project(0) returns Agent Roll Call with 1 vote", async () => {
    const p = await agentBallot.project(0);
    assert.strictEqual(p[0], "Agent Roll Call");
    assert.strictEqual(p[3], 1n);
  });
  await check(`projectCount() = ${deployment.projects.length}`, async () => {
    assert.strictEqual(await agentBallot.projectCount(), BigInt(deployment.projects.length));
  });

  // 5. Negative checks.
  await check("voter1 voting again reverts (already voted)", async () => {
    await expectRevert(agentBallot.connect(voter1).vote.staticCall(1), "already voted");
  });
  await check("deployer (no mock Agent ID) voting reverts (no Agent ID)", async () => {
    assert.strictEqual(await agentBallot.hasAgentId(deployerAddr), false);
    await expectRevert(agentBallot.connect(deployer).vote.staticCall(0), "no Agent ID");
  });

  // 6. Frontend read path: same calls index.testnet.html makes over the public RPC.
  await check("frontend read path: projectCount + votesOf + totalVoters via fresh provider", async () => {
    const readProvider = new ethers.JsonRpcProvider(RPC_URL);
    const readBallot = new ethers.Contract(deployment.agentBallot.address, ballot.abi, readProvider);
    assert.strictEqual(await readBallot.projectCount(), BigInt(deployment.projects.length));
    assert.strictEqual(await readBallot.votesOf(0), 1n);
    assert.strictEqual(await readBallot.votesOf(3), 1n);
    assert.strictEqual(await readBallot.totalVoters(), 2n);
  });

  console.log(`\n${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
  console.log("OK: end-to-end vote test passes on BSC testnet.");
  console.log(`Verify on explorer: https://testnet.bscscan.com/address/${deployment.agentBallot.address}`);
}

main().catch((e) => {
  console.error("vote test failed:", e.message || e);
  process.exit(1);
});
