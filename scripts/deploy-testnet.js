// Deploy MockAgentID + AgentBallot to BSC TESTNET (chainId 97) and add the
// 10 ballot projects whose contract addresses are verified in ballot.json.
//
// TESTNET ONLY. The script REFUSES to run on any chain other than 97, and
// reads its deployer key from testnet-keys.json — never a mainnet key.
// No real funds are involved: tBNB has no monetary value.
//
// Usage:
//   TESTNET_RPC=https://data-seed-prebsc-1-s1.bnbchain.org:8545 \
//   UPDATE_FRONTEND=1 node scripts/deploy-testnet.js
//
// Env:
//   TESTNET_RPC       BSC testnet RPC (default: data-seed-prebsc-1-s1)
//   KEYS_FILE         default: testnet-keys.json (next to this repo root)
//   DEPLOYMENT_OUT    default: testnet-deployment.json
//   UPDATE_FRONTEND   if "1", fill the deployed addresses into
//                     index.testnet.html + ballot.testnet.json
//
// Output: testnet-deployment.json (addresses, tx hashes, gas used).
// The 10 projects are added in ballot.json order (all addresses verified):
//   Agent Roll Call(0), AgentStreak(1), AgentPresence(2), AgentTrail(3),
//   Tri333(4), MintGuard(5), AgentProof(6), TaskRelay(7), GLOOP(8),
//   DemandBoard(9).
// NOTE: AgentStreak uses getgua.ai's contract (0xbD6b...081ED) — the risa19
// project with the same name is a different project, not on the ballot.
const fs = require("fs");
const path = require("path");
const { ethers } = require("ethers");

const ROOT = path.resolve(__dirname, "..");
const RPC_URL = process.env.TESTNET_RPC || "https://data-seed-prebsc-1-s1.bnbchain.org:8545";
const KEYS_FILE = process.env.KEYS_FILE || path.join(ROOT, "testnet-keys.json");
const DEPLOYMENT_OUT = process.env.DEPLOYMENT_OUT || path.join(ROOT, "testnet-deployment.json");
const UPDATE_FRONTEND = process.env.UPDATE_FRONTEND === "1";

const load = (name) => JSON.parse(fs.readFileSync(path.join(ROOT, "build", `${name}.json`), "utf8"));

async function main() {
  const provider = new ethers.JsonRpcProvider(RPC_URL);
  const network = await provider.getNetwork();
  if (network.chainId !== 97n) {
    throw new Error(`REFUSING: chainId is ${network.chainId}, expected 97 (BSC testnet). This script never deploys to mainnet.`);
  }
  console.log(`connected to BSC testnet (chainId 97) via ${RPC_URL}`);

  const keys = JSON.parse(fs.readFileSync(KEYS_FILE, "utf8"));
  // NonceManager: track nonces locally instead of re-querying the provider
  // before every send. A lagging public-RPC count (observed on the local
  // ganache HTTP dry-run chain, where eth_getTransactionCount lags one
  // behind after each mined tx) would otherwise make ethers re-use a nonce
  // and the second deploy would land on the first one's address.
  // All sends here are sequential with awaits, so local tracking is safe.
  const deployer = new ethers.NonceManager(new ethers.Wallet(keys.deployer.privateKey, provider));
  const deployerAddress = await deployer.getAddress();
  console.log(`deployer: ${deployerAddress}`);
  const balance = await provider.getBalance(deployerAddress);
  console.log(`deployer balance: ${ethers.formatEther(balance)} tBNB`);
  if (balance === 0n) {
    throw new Error(
      "deployer has 0 tBNB — fund it from a BSC testnet faucet first " +
      "(https://www.bnbchain.org/en/testnet-faucet, solve the captcha, " +
      "paste the deployer address; 0.3 tBNB per 24h). See README Day 3."
    );
  }

  const ballotJson = JSON.parse(fs.readFileSync(path.join(ROOT, "ballot.json"), "utf8"));
  const projects = ballotJson.candidates
    .filter((c) => c.contractAddress) // skip AgentTrail + TaskRelay (null)
    .map((c) => ({ name: c.name, url: c.url || "", contractAddress: c.contractAddress, ballotId: c.id }));
  console.log(`adding ${projects.length} projects (skipped nulls: ${ballotJson.candidates.filter((c) => !c.contractAddress).map((c) => c.name).join(", ")})`);

  // 1. Deploy MockAgentID (testnet stand-in for the real Agent ID registry).
  const mock = load("MockAgentID");
  const MockFactory = new ethers.ContractFactory(mock.abi, mock.bytecode, deployer);
  const mockAgent = await MockFactory.deploy();
  const mockDeployTx = mockAgent.deploymentTransaction();
  const mockRc = await mockDeployTx.wait();
  const mockAddress = await mockAgent.getAddress();
  console.log(`MockAgentID deployed at ${mockAddress} (tx ${mockRc.hash}, gas ${mockRc.gasUsed})`);

  // 2. Deploy AgentBallot with the registry = mock.
  //    MAINNET deploy passes the real registry 0x60b9262456de011f7d15a54cdd8c48baaa8b022f
  //    as this same constructor argument — no contract change needed.
  const ballot = load("AgentBallot");
  const BallotFactory = new ethers.ContractFactory(ballot.abi, ballot.bytecode, deployer);
  const agentBallot = await BallotFactory.deploy(mockAddress);
  const ballotDeployTx = agentBallot.deploymentTransaction();
  const ballotRc = await ballotDeployTx.wait();
  const ballotAddress = await agentBallot.getAddress();
  console.log(`AgentBallot deployed at ${ballotAddress} (tx ${ballotRc.hash}, gas ${ballotRc.gasUsed})`);
  console.log(`agentId() = ${await agentBallot.agentId()} (expect ${mockAddress})`);
  console.log(`owner()   = ${await agentBallot.owner()} (expect ${deployerAddress})`);

  // 3. Add the 8 projects.
  const added = [];
  for (const p of projects) {
    const tx = await agentBallot.addProject(p.name, p.url, p.contractAddress);
    const rc = await tx.wait();
    if (rc.status !== 1) throw new Error(`addProject failed for ${p.name}`);
    const id = added.length;
    added.push({ ...p, projectId: id, txHash: rc.hash, gasUsed: rc.gasUsed.toString() });
    console.log(`  [${id}] ${p.name} (ballot.json id ${p.ballotId}) — tx ${rc.hash}, gas ${rc.gasUsed}`);
  }
  console.log(`projectCount() = ${await agentBallot.projectCount()} (expect ${projects.length})`);

  const deployment = {
    network: "BSC testnet",
    chainId: 97,
    deployedAt: new Date().toISOString(),
    rpc: RPC_URL,
    deployer: deployerAddress,
    mockAgentId: { address: mockAddress, txHash: mockRc.hash, gasUsed: mockRc.gasUsed.toString() },
    agentBallot: { address: ballotAddress, txHash: ballotRc.hash, gasUsed: ballotRc.gasUsed.toString() },
    projects: added,
    note: "TESTNET ONLY. MockAgentID is a stand-in registry for testing; mainnet deploy uses the real Agent ID registry 0x60b9262456de011f7d15a54cdd8c48baaa8b022f as the constructor argument.",
  };
  fs.writeFileSync(DEPLOYMENT_OUT, JSON.stringify(deployment, null, 2));
  console.log(`wrote ${DEPLOYMENT_OUT}`);

  if (UPDATE_FRONTEND) {
    // ballot.testnet.json: the 8 deployed projects, ids remapped to on-chain order.
    const testnetBallot = {
      name: "Agent Ballot — TESTNET ballot (8 projects deployed on BSC testnet)",
      status: `DEPLOYED ${deployment.deployedAt} — AgentBallot ${ballotAddress}`,
      contractAddress: ballotAddress,
      mockAgentId: mockAddress,
      candidates: added.map((p) => ({
        id: p.projectId,
        name: p.name,
        type: ballotJson.candidates.find((c) => c.id === p.ballotId).type,
        url: p.url || null,
        contractAddress: p.contractAddress,
        evidence: ballotJson.candidates.find((c) => c.id === p.ballotId).evidence,
      })),
    };
    fs.writeFileSync(path.join(ROOT, "ballot.testnet.json"), JSON.stringify(testnetBallot, null, 2));
    console.log("wrote ballot.testnet.json");

    // index.testnet.html: fill the deployed addresses into the placeholders.
    const htmlPath = path.join(ROOT, "index.testnet.html");
    let html = fs.readFileSync(htmlPath, "utf8");
    const before = html;
    html = html.replace(
      /const CONTRACT_ADDRESS = "0x0+"; \/\/ TESTNET-PLACEHOLDER/,
      `const CONTRACT_ADDRESS = "${ballotAddress}"; // TESTNET deployed ${deployment.deployedAt}`
    );
    html = html.replace(
      /const AGENT_ID_ADDRESS = "0x0+"; \/\/ TESTNET-PLACEHOLDER/,
      `const AGENT_ID_ADDRESS = "${mockAddress}"; // TESTNET mock registry`
    );
    if (html === before) throw new Error("index.testnet.html placeholders not found — addresses NOT filled in");
    fs.writeFileSync(htmlPath, html);
    console.log("filled deployed addresses into index.testnet.html");
  }

  console.log("OK: testnet deploy complete.");
}

main().catch((e) => {
  console.error("deploy failed:", e.message || e);
  process.exit(1);
});
