import { test } from "node:test";
import assert from "node:assert/strict";
import { frontmatterAsBlock } from "./sync-specs.mjs";

const LICENCE = "<!-- SPDX-License-Identifier: Apache-2.0\n     https://www.apache.org/licenses/LICENSE-2.0 -->";
// Not valid YAML: the second item reads as a key ("ceiling") with a value.
const FRONTMATTER = "---\ntitle: Adoption & setup\nstatus: stable\nacceptance:\n  - A repo's default set is a floor, never a ceiling: it does\n    not limit installs.\n---";

test("frontmatter after the licence comment becomes a YAML block under the title", () => {
  const out = frontmatterAsBlock(`${LICENCE}\n\n${FRONTMATTER}\n\n# Adoption & setup\n\n## What it does\n`);
  assert.ok(out.startsWith(LICENCE), "the licence comment stays first, so nothing is read as frontmatter");
  assert.ok(!/^---$/m.test(out.split("```yaml")[0]), "no frontmatter delimiter before the block");
  assert.ok(out.includes(`# Adoption & setup\n\n\`\`\`yaml\n${FRONTMATTER}\n\`\`\`\n`));
  assert.ok(out.indexOf("```yaml") < out.indexOf("## What it does"));
});

test("a spec with frontmatter first and no H1 gets its title from the frontmatter", () => {
  const out = frontmatterAsBlock(`---\ntitle: "SBOM pipeline"\nstatus: proposed\n---\n\n${LICENCE}\n\n## What it does\n`);
  assert.ok(out.startsWith("# SBOM pipeline\n\n```yaml\n---\ntitle: \"SBOM pipeline\""));
  assert.ok(out.includes(LICENCE));
});

test("a file without frontmatter is left alone", () => {
  const readme = `${LICENCE}\n\n# Specs\n\n---\n\nnot frontmatter\n---\n`;
  assert.equal(frontmatterAsBlock(readme), readme);
});

test("a '# ' comment in a code block, or after the first section, is not the title", () => {
  const spec = `${LICENCE}\n\n---\ntitle: Organizations\n---\n\n## What it does\n\n\`\`\`bash\n# Validator passes\n\`\`\`\n\n# Late heading\n`;
  const out = frontmatterAsBlock(spec);
  assert.ok(out.startsWith(`${LICENCE}\n\n# Organizations\n\n\`\`\`yaml\n---\ntitle: Organizations\n---\n\`\`\`\n`));
  assert.ok(out.includes("```bash\n# Validator passes\n```"), "the code block is untouched");
});
