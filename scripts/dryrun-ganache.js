// Local dry-run chain for the testnet scripts: ganache HTTP server on
// 127.0.0.1:8545, chainId 97 (BSC testnet), hardfork shanghai, accounts
// derived from the deployer mnemonic in testnet-keys.json (account 0 =
// the deployer, funded with 100 local ETH). Nothing here touches a real
// chain. The mnemonic is read from the file at runtime and never printed.
//
// Usage:
//   node scripts/dryrun-ganache.js            # runs until killed (Ctrl-C)
// In another shell, against this local chain:
//   TESTNET_RPC=http://127.0.0.1:8545 DEPLOYMENT_OUT=/tmp/dryrun-deployment.json \
//     node scripts/deploy-testnet.js
//   TESTNET_RPC=http://127.0.0.1:8545 DEPLOYMENT_FILE=/tmp/dryrun-deployment.json \
//     node scripts/vote-testnet.js
const fs = require("fs");
const path = require("path");
const ganache = require("ganache");

const ROOT = path.resolve(__dirname, "..");
const keys = JSON.parse(fs.readFileSync(path.join(ROOT, "testnet-keys.json"), "utf8"));

const server = ganache.server({
  logging: { quiet: true },
  chain: { chainId: 97, hardfork: "shanghai" },
  wallet: { mnemonic: keys.deployer.mnemonic, totalAccounts: 10 },
});

server.listen(8545, "127.0.0.1", (err) => {
  if (err) {
    console.error("ganache server failed to start:", err);
    process.exit(1);
  }
  console.log("dry-run chain up: http://127.0.0.1:8545 (chainId 97, shanghai)");
  console.log(`deployer (account 0): ${keys.deployer.address}`);
});
