import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("./gen-tools.mjs", import.meta.url));

// Each tool is its vendor line, or [vendor line, coverage line].
function generate(readmes) {
  const root = mkdtempSync(join(tmpdir(), "magpie-tools-"));
  mkdirSync(join(root, "docs"));
  writeFileSync(
    join(root, "docs", "labels-and-capabilities.md"),
    "| Label | Kind | Meaning |\n|---|---|---|\n| `contract:source-control` | contract | Work with a repository. |\n| `contract:hook-manager` | contract | Git hook managers. |\n",
  );
  for (const [name, declared] of Object.entries(readmes)) {
    const [vendor, coverage] = [declared].flat();
    mkdirSync(join(root, "tools", name), { recursive: true });
    writeFileSync(
      join(root, "tools", name, "README.md"),
      `# ${name}\n\n**Capability:** contract:source-control\n\n**Kind:** implementation\n\n**Vendor:** ${vendor}\n\n${coverage ? `**Coverage:** ${coverage}\n\n` : ""}A tool.\n`,
    );
  }
  const out = join(root, "tools.json");
  execFileSync(process.execPath, [script, root, out], { stdio: "pipe" });
  return JSON.parse(readFileSync(out, "utf8"));
}

test("a tool with several backends joined by + lists each vendor, and each counts once in the score", () => {
  const data = generate({ vcs: "Git + Mercurial + Subversion", "asf-svn": "Subversion", forge: "Forgejo / Gitea" });
  const vendors = Object.fromEntries(data.tools.map((t) => [t.name, t.vendors]));
  assert.deepEqual(vendors, {
    "asf-svn": ["Subversion"],
    forge: ["Forgejo / Gitea"],
    vcs: ["Git", "Mercurial", "Subversion"],
  });
  const contract = data.vendorNeutrality.contracts.find((c) => c.contract === "contract:source-control");
  assert.deepEqual(contract.vendors, ["Forgejo / Gitea", "Git", "Mercurial", "Subversion"]);
  assert.equal(contract.basis, "4 backend vendors: Forgejo / Gitea, Git, Mercurial, Subversion");
});

test("one tool that ships two backends makes its contract neutral", () => {
  const [contract] = generate({ vcs: "Git + Mercurial" }).vendorNeutrality.contracts;
  assert.equal(contract.green, true);
});

test("a partial backend is named but not counted, with or without code marks", () => {
  const [contract] = generate({
    vcs: "Git",
    gitlab: ["GitLab", "`partial`"],
    forgejo: ["Forgejo / Gitea", "partial-read-only"],
    svn: ["Subversion", "complete"],
  }).vendorNeutrality.contracts;
  assert.deepEqual(contract.vendors, ["Git", "Subversion"]);
  assert.equal(contract.basis, "2 backend vendors: Git, Subversion; partial foundation, not counted: forgejo, gitlab");
});

test("a partial backend does not make its contract neutral", () => {
  const [contract] = generate({ vcs: "Git", gitlab: ["GitLab", "partial"] }).vendorNeutrality.contracts;
  assert.equal(contract.green, false);
});

function generateHookManager({ adapters, registryPath = "registry.json", registryText, declareRegistry = true, symlinkRegistryOutside = false } = {}) {
  const root = mkdtempSync(join(tmpdir(), "magpie-hook-manager-"));
  mkdirSync(join(root, "docs"));
  writeFileSync(
    join(root, "docs", "labels-and-capabilities.md"),
    "| Label | Kind | Meaning |\n|---|---|---|\n| `contract:hook-manager` | contract | Git hook managers. |\n",
  );
  mkdirSync(join(root, "tools", "hook-manager"), { recursive: true });
  writeFileSync(
    join(root, "tools", "hook-manager", "README.md"),
    `# hook-manager\n\n**Capability:** contract:hook-manager\n\n**Kind:** interface\n\n**Vendor:** agnostic\n\n${declareRegistry ? `**Registry:** ${registryPath}\n\n` : ""}The contract.\n`,
  );
  if (registryText !== undefined || adapters !== undefined) {
    const target = join(root, "tools", "hook-manager", registryPath);
    mkdirSync(join(target, ".."), { recursive: true });
    const contents = registryText ?? JSON.stringify({ adapters });
    if (symlinkRegistryOutside) {
      const outside = `${root}-outside.json`;
      writeFileSync(outside, contents);
      symlinkSync(outside, target);
    } else {
      writeFileSync(target, contents);
    }
  }
  const out = join(root, "tools.json");
  const result = spawnSync(process.execPath, [script, root, out], { encoding: "utf8" });
  return result.status === 0
    ? { data: JSON.parse(readFileSync(out, "utf8")), error: "" }
    : { data: null, error: result.stderr };
}

test("hook-manager registry adapters count as distinct implementations, not the interface", () => {
  const adapterNames = [
    "captainhook",
    "cargo-husky",
    "git-build-hook",
    "git-code-format-maven-plugin",
    "husky",
    "lefthook",
    "prek",
    "overcommit",
    "simple-git-hooks",
    "pre-commit",
  ];
  const { data } = generateHookManager({ adapters: Object.fromEntries(adapterNames.map((name) => [name, {}])) });
  const contract = data.vendorNeutrality.contracts.find(
    (c) => c.contract === "contract:hook-manager",
  );
  assert.deepEqual(contract.interfaces, ["hook-manager"]);
  assert.deepEqual(contract.vendors, [...adapterNames].sort());
  assert.deepEqual([...new Set(contract.implementations.map((implementation) => implementation.tool))], ["hook-manager/registry.json"]);
  assert.deepEqual(contract.implementations, adapterNames.map((vendor) => ({ tool: "hook-manager/registry.json", vendor })).sort((a, b) => a.vendor.localeCompare(b.vendor)));
  assert.equal(contract.green, true);
  assert.equal(contract.basis, `10 backend vendors: ${[...adapterNames].sort().join(", ")}`);
});

test("hook-manager interface without a registry is not a backend", () => {
  const { data } = generateHookManager({ declareRegistry: false });
  const contract = data.vendorNeutrality.contracts.find(
    (c) => c.contract === "contract:hook-manager",
  );
  assert.deepEqual(contract.interfaces, ["hook-manager"]);
  assert.deepEqual(contract.implementations, []);
  assert.deepEqual(contract.vendors, []);
  assert.equal(contract.green, false);
  assert.equal(contract.basis, "no backend implemented yet");
});

test("a declared but missing registry fails clearly", () => {
  const { error } = generateHookManager();
  assert.match(error, /declared registry 'registry.json' is missing/);
});

test("registry paths are read from the README", () => {
  const { data } = generateHookManager({ registryPath: "data/adapters.json", adapters: { " lefthook ": {}, prek: {} } });
  const contract = data.vendorNeutrality.contracts.find((c) => c.contract === "contract:hook-manager");
  assert.deepEqual(contract.vendors, ["lefthook", "prek"]);
  assert.deepEqual(contract.implementations, [{ tool: "hook-manager/data/adapters.json", vendor: "lefthook" }, { tool: "hook-manager/data/adapters.json", vendor: "prek" }]);
});

test("invalid registry JSON fails clearly", () => {
  const { error } = generateHookManager({ registryText: "{broken" });
  assert.match(error, /invalid registry JSON/);
});

test("invalid registry structure fails clearly", () => {
  const { error } = generateHookManager({ registryText: JSON.stringify({ adapters: [] }) });
  assert.match(error, /expected an 'adapters' object/);
});

test("empty adapters fail clearly", () => {
  const { error } = generateHookManager({ adapters: {} });
  assert.match(error, /'adapters' must not be empty/);
});

test("invalid adapter names and entries fail clearly", () => {
  for (const name of ["", "   ", "agnostic", "AGNOSTIC", "foo+bar"]) {
    const { error } = generateHookManager({ adapters: { [name]: {} } });
    assert.match(error, /invalid adapter name/);
  }
  const { error } = generateHookManager({ adapters: { valid: null } });
  assert.match(error, /adapter 'valid' must be an object/);
});

test("adapter names are trimmed before being emitted as vendors", () => {
  const { data } = generateHookManager({ adapters: { "  lefthook  ": {}, " prek": {} } });
  const contract = data.vendorNeutrality.contracts.find((c) => c.contract === "contract:hook-manager");
  assert.deepEqual(contract.vendors, ["lefthook", "prek"]);
});

test("registry paths cannot escape their tool directory", () => {
  const { error } = generateHookManager({ registryPath: "../outside.json", adapters: { one: {} } });
  assert.match(error, /registry path must stay inside the tool directory/);
});

test("registry symlinks cannot escape their tool directory", (t) => {
  let result;
  try {
    result = generateHookManager({ adapters: { outside: {} }, symlinkRegistryOutside: true });
  } catch (error) {
    if (["EACCES", "EPERM", "ENOSYS", "ENOTSUP", "EINVAL"].includes(error.code)) {
      t.skip(`symlink creation is unsupported: ${error.code}`);
      return;
    }
    throw error;
  }
  assert.match(result.error, /registry path must stay inside the tool directory/);
});
