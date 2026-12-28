import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("./gen-tools.mjs", import.meta.url));

function generate(readmes) {
  const root = mkdtempSync(join(tmpdir(), "magpie-tools-"));
  mkdirSync(join(root, "docs"));
  writeFileSync(
    join(root, "docs", "labels-and-capabilities.md"),
    "| Label | Kind | Meaning |\n|---|---|---|\n| `contract:source-control` | contract | Work with a repository. |\n",
  );
  for (const [name, vendor] of Object.entries(readmes)) {
    mkdirSync(join(root, "tools", name), { recursive: true });
    writeFileSync(
      join(root, "tools", name, "README.md"),
      `# ${name}\n\n**Capability:** contract:source-control\n\n**Kind:** implementation\n\n**Vendor:** ${vendor}\n\nA tool.\n`,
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
