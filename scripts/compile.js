// Compile contracts/AgentBallot.sol + contracts/test/MockAgentID.sol with solc-js.
// Output: build/AgentBallot.json and build/MockAgentID.json ({ abi, bytecode }).
// Usage: node scripts/compile.js
const fs = require("fs");
const path = require("path");
const solc = require("solc");

const ROOT = path.resolve(__dirname, "..");
const BUILD_DIR = path.join(ROOT, "build");
fs.mkdirSync(BUILD_DIR, { recursive: true });

const sources = {
  "AgentBallot.sol": fs.readFileSync(path.join(ROOT, "contracts", "AgentBallot.sol"), "utf8"),
  "MockAgentID.sol": fs.readFileSync(path.join(ROOT, "contracts", "test", "MockAgentID.sol"), "utf8"),
};

const input = {
  language: "Solidity",
  sources: Object.fromEntries(Object.entries(sources).map(([name, content]) => [name, { content }])),
  settings: {
    // Pin the EVM version: solc's default for 0.8.39 targets a hardfork newer
    // than this VM's local ganache, whose code paths (string returns) use
    // opcodes ganache does not implement. BSC mainnet supports these opcodes
    // and beyond, so targeting Shanghai loses nothing on deployment.
    evmVersion: process.env.EVM_VERSION || "shanghai",
    optimizer: { enabled: true, runs: 200 },
    outputSelection: { "*": { "*": ["abi", "evm.bytecode.object", "evm.deployedBytecode.object"] } },
  },
};

const output = JSON.parse(solc.compile(JSON.stringify(input)));

const errors = (output.errors || []).filter((e) => e.severity === "error");
const warnings = (output.errors || []).filter((e) => e.severity === "warning");
for (const w of warnings) console.log("warning:", w.formattedMessage.trim());
if (errors.length > 0) {
  for (const e of errors) console.error("error:", e.formattedMessage.trim());
  process.exit(1);
}

for (const [file, contracts] of Object.entries(output.contracts)) {
  for (const [name, c] of Object.entries(contracts)) {
    const out = {
      contractName: name,
      source: file,
      abi: c.abi,
      bytecode: "0x" + c.evm.bytecode.object,
      deployedBytecode: "0x" + c.evm.deployedBytecode.object,
    };
    fs.writeFileSync(path.join(BUILD_DIR, `${name}.json`), JSON.stringify(out, null, 2));
    console.log(`compiled ${name} (${file}): bytecode ${c.evm.bytecode.object.length / 2} bytes`);
  }
}
console.log("OK: compile clean, no errors.");
