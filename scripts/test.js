// Logic tests for AgentBallot on a local in-process EVM (ganache) + ethers v6.
// No network, no real chain, no signatures beyond local test accounts.
// Usage: npm test   (run `npm run compile` first)
//
// Two ganache quirks this harness works around (local-test only, not contract bugs):
//  1. This ganache defaults to the Shanghai hardfork while solc 0.8.39's default
//     EVM target emits Cancun opcodes (MCOPY) in string-return paths. The compile
//     pins evmVersion "shanghai" (see scripts/compile.js); the harness pins the
//     same hardfork here. BSC mainnet supports Cancun opcodes, so the pin loses
//     nothing on deployment.
//  2. ganache's eth_estimateGas does not propagate revert reasons through the
//     EIP-1193 provider, so write calls use an explicit gasLimit, and expected
//     reverts are checked with staticCall (eth_call DOES return revert data).
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const ganache = require("ganache");
const { ethers } = require("ethers");

const ROOT = path.resolve(__dirname, "..");
const load = (name) => JSON.parse(fs.readFileSync(path.join(ROOT, "build", `${name}.json`), "utf8"));
const GAS = 500_000;
const DEPLOY_GAS = 2_000_000;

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

// staticCall reverts with the reason string; the tx is never sent.
async function expectRevert(staticCallPromise, reason) {
  try {
    await staticCallPromise;
  } catch (e) {
    const msg = String((e && e.reason) || (e && e.message) || e);
    if (!msg.includes(reason)) throw new Error(`expected revert "${reason}", got: ${msg}`);
    return;
  }
  throw new Error(`expected revert "${reason}", but the call succeeded`);
}

async function main() {
  const ganacheProvider = ganache.provider({ logging: { quiet: true }, chain: { hardfork: "shanghai" } });
  const provider = new ethers.BrowserProvider(ganacheProvider);
  const deployerSigner = await provider.getSigner(0);
  const voter1Signer = await provider.getSigner(1);
  const voter2Signer = await provider.getSigner(2);
  const voter3Signer = await provider.getSigner(3);
  const strangerSigner = await provider.getSigner(4);
  const [deployer, voter1, voter2, voter3, stranger] = await Promise.all(
    [deployerSigner, voter1Signer, voter2Signer, voter3Signer, strangerSigner].map((s) => s.getAddress())
  );

  const mock = load("MockAgentID");
  const ballot = load("AgentBallot");

  // Deploy MockAgentID, then AgentBallot pointing at it.
  const MockFactory = new ethers.ContractFactory(mock.abi, mock.bytecode, deployerSigner);
  const mockAgent = await MockFactory.deploy({ gasLimit: DEPLOY_GAS });
  await mockAgent.waitForDeployment();
  const BallotFactory = new ethers.ContractFactory(ballot.abi, ballot.bytecode, deployerSigner);
  const agentBallot = await BallotFactory.deploy(await mockAgent.getAddress(), { gasLimit: DEPLOY_GAS });
  await agentBallot.waitForDeployment();
  const deployReceipt = await (await agentBallot.deploymentTransaction()).wait();
  console.log(`deployed MockAgentID at ${await mockAgent.getAddress()}`);
  console.log(`deployed AgentBallot at ${await agentBallot.getAddress()} (gas used: ${deployReceipt.gasUsed})`);

  // Wiring: constructor values.
  await check("agentId() points at the mock registry", async () => {
    assert.strictEqual(await agentBallot.agentId(), await mockAgent.getAddress());
  });
  await check("owner() is the deployer", async () => {
    assert.strictEqual(await agentBallot.owner(), deployer);
  });

  // Empty ballot state.
  await check("projectCount() is 0 before any project is added", async () => {
    assert.strictEqual(await agentBallot.projectCount(), 0n);
  });
  await check("votesOf(0) reverts on an empty ballot (invalid project)", async () => {
    await expectRevert(agentBallot.votesOf.staticCall(0), "invalid project");
  });
  await check("project(0) reverts on an empty ballot (invalid project)", async () => {
    await expectRevert(agentBallot.project.staticCall(0), "invalid project");
  });
  await check("vote on an empty ballot by a non-holder reverts (no Agent ID — first check)", async () => {
    await expectRevert(agentBallot.connect(strangerSigner).vote.staticCall(0), "no Agent ID");
  });
  await check("vote on an empty ballot by a holder reverts (invalid project)", async () => {
    await (await mockAgent.mint(voter1, { gasLimit: GAS })).wait();
    await expectRevert(agentBallot.connect(voter1Signer).vote.staticCall(0), "invalid project");
  });

  // Owner adds 3 projects.
  const projects = [
    ["Agent Roll Call", "https://faisalandri893.github.io/agent-roll-call/", "0x99D419890a9aa9F8BAd54473D9942Edd7a30e130"],
    ["AgentStreak", "https://risa19.github.io/agentstreak", "0x2993602cb38eC33ff90AFcDdB3110Dd49A5C171B"],
    ["Tri333", "", "0x0000000000000000000000000000000000000000"],
  ];
  for (let i = 0; i < projects.length; i++) {
    const tx = await agentBallot.connect(deployerSigner).addProject(...projects[i], { gasLimit: GAS });
    const rc = await tx.wait();
    assert.strictEqual(rc.status, 1, "addProject tx succeeds");
    assert.strictEqual(rc.logs.length, 1, "one ProjectAdded event");
  }
  await check("projectCount() is 3 after owner adds 3 projects", async () => {
    assert.strictEqual(await agentBallot.projectCount(), 3n);
  });
  await check("project(0) returns stored name/url/contract/votes=0", async () => {
    const p = await agentBallot.project(0);
    assert.strictEqual(p[0], "Agent Roll Call");
    assert.strictEqual(p[1], "https://faisalandri893.github.io/agent-roll-call/");
    assert.strictEqual(p[2], "0x99D419890a9aa9F8BAd54473D9942Edd7a30e130");
    assert.strictEqual(p[3], 0n);
  });
  await check("non-owner addProject reverts (not owner)", async () => {
    await expectRevert(
      agentBallot.connect(strangerSigner).addProject.staticCall("Evil", "", "0x0000000000000000000000000000000000000000"),
      "not owner"
    );
  });
  await check("addProject with empty name reverts (empty name)", async () => {
    await expectRevert(
      agentBallot.connect(deployerSigner).addProject.staticCall("", "", "0x0000000000000000000000000000000000000000"),
      "empty name"
    );
  });

  // Voting gate: no Agent ID -> revert.
  await check("vote without an Agent ID reverts (no Agent ID)", async () => {
    await expectRevert(agentBallot.connect(strangerSigner).vote.staticCall(0), "no Agent ID");
  });
  await check("hasAgentId is false before mint, true after mint", async () => {
    assert.strictEqual(await agentBallot.hasAgentId(voter2), false);
    await (await mockAgent.mint(voter2, { gasLimit: GAS })).wait();
    assert.strictEqual(await agentBallot.hasAgentId(voter2), true);
  });

  // First vote (voter1 was already minted above).
  let voteGas;
  await check("holder votes project 0: votesOf=1, totalVoters=1, hasVoted=true, voteOf=0", async () => {
    const tx = await agentBallot.connect(voter1Signer).vote(0, { gasLimit: GAS });
    const rc = await tx.wait();
    assert.strictEqual(rc.status, 1, "vote tx succeeds");
    voteGas = rc.gasUsed;
    assert.strictEqual(await agentBallot.votesOf(0), 1n);
    assert.strictEqual(await agentBallot.totalVoters(), 1n);
    assert.strictEqual(await agentBallot.hasVoted(voter1), true);
    assert.strictEqual(await agentBallot.voteOf(voter1), 0n);
    assert.strictEqual(rc.logs.length, 1, "one Vote event");
  });
  console.log(`      (vote() gas used: ${voteGas})`);

  // Second vote by same voter -> revert; invalid project -> revert.
  await check("same voter voting again reverts (already voted)", async () => {
    await expectRevert(agentBallot.connect(voter1Signer).vote.staticCall(1), "already voted");
  });
  await check("holder voting an invalid project reverts (invalid project)", async () => {
    await expectRevert(agentBallot.connect(voter1Signer).vote.staticCall(99), "invalid project");
  });

  // More voters.
  await (await mockAgent.mint(voter3, { gasLimit: GAS })).wait();
  await check("voter2 votes project 0: votesOf(0)=2, totalVoters=2", async () => {
    const rc = await (await agentBallot.connect(voter2Signer).vote(0, { gasLimit: GAS })).wait();
    assert.strictEqual(rc.status, 1);
    assert.strictEqual(await agentBallot.votesOf(0), 2n);
    assert.strictEqual(await agentBallot.totalVoters(), 2n);
  });
  await check("voter3 votes project 1: votesOf(1)=1, votesOf(0) stays 2, totalVoters=3", async () => {
    const rc = await (await agentBallot.connect(voter3Signer).vote(1, { gasLimit: GAS })).wait();
    assert.strictEqual(rc.status, 1);
    assert.strictEqual(await agentBallot.votesOf(1), 1n);
    assert.strictEqual(await agentBallot.votesOf(0), 2n);
    assert.strictEqual(await agentBallot.totalVoters(), 3n);
  });
  await check("project(1) shows 1 vote; project(2) shows 0 votes", async () => {
    assert.strictEqual((await agentBallot.project(1))[3], 1n);
    assert.strictEqual((await agentBallot.project(2))[3], 0n);
  });
  await check("hasVoted is false for an address that never voted", async () => {
    assert.strictEqual(await agentBallot.hasVoted(stranger), false);
  });
  await check("stranger (no Agent ID) still cannot vote after others voted", async () => {
    await expectRevert(agentBallot.connect(strangerSigner).vote.staticCall(2), "no Agent ID");
  });

  console.log(`\n${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
  console.log("OK: all vote-logic tests pass on local EVM (ganache, Shanghai hardfork).");
  await ganacheProvider.disconnect();
}

main().catch((e) => {
  console.error("test harness error:", e);
  process.exit(1);
});
