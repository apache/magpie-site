/**
 * The privilege boundary of this repository's preview workflows, checked
 * deterministically.
 *
 * The publisher itself — its GitHub projections, endpoint allowlist and
 * artifact screening — is the preview-publish action from
 * apache/infrastructure-actions (website-comment), tested there. What stays
 * here is the wrapper that holds the write token: it must never use
 * pull_request_target, never check out or fetch anything, and hand the action
 * no event data beyond the dispatch input. The signal workflow must hold no
 * permissions and run nothing.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { shardCount } from "./quality/select-tests.mjs";

const workflow = async (name) =>
  (await readFile(new URL(`../.github/workflows/${name}`, import.meta.url), "utf8"))
    .split("\n")
    // Drop comment lines and trailing comments; the header prose names the
    // forbidden things on purpose.
    .map((line) => line.replace(/(^|\s)#.*$/, ""))
    .join("\n");

test("preview workflows never use pull_request_target", async () => {
  assert.doesNotMatch(await workflow("preview-publish.yml"), /pull_request_target/);
  assert.doesNotMatch(await workflow("preview-signal.yml"), /pull_request_target/);
});

test("preview-publish.yml triggers only on signals that run default-branch code", async () => {
  const text = await workflow("preview-publish.yml");
  const on = /\n"?on"?:\n((?: {2}.*\n)+)/.exec(text)?.[1] ?? "";
  const triggers = [...on.matchAll(/^ {2}([a-z_]+):/gm)].map((m) => m[1]).sort();
  assert.deepEqual(triggers, ["issue_comment", "workflow_dispatch", "workflow_run"]);
});

test("preview-publish.yml runs only the pinned publisher, and fetches no code", async () => {
  const text = await workflow("preview-publish.yml");
  const uses = [...text.matchAll(/^\s+(?:-\s+)?uses:\s*(\S+)/gm)].map((m) => m[1]);
  assert.equal(uses.length, 1, "exactly one action");
  assert.match(
    uses[0],
    /^apache\/infrastructure-actions\/website-comment\/preview-publish@[0-9a-f]{40}$/,
    "the publisher, pinned to a full commit SHA",
  );
  assert.doesNotMatch(text, /actions\/checkout/, "the publisher needs no checkout");
  assert.doesNotMatch(text, /download-artifact/, "the artifact is fetched and screened by the action only");
  assert.doesNotMatch(text, /^\s+run:/m, "no inline scripts beside the action");
});

test("no step in the publisher receives event data", async () => {
  const text = await workflow("preview-publish.yml");

  // Every ${{ }} expression: the action may only see the dispatch input.
  const exprs = [...text.matchAll(/\$\{\{\s*(.*?)\s*\}\}/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(exprs)], ["inputs.pr"]);

  // Every github.* context read anywhere: only the job's bare `if:` gate.
  const contexts = new Set([...text.matchAll(/\bgithub\.[A-Za-z_.*]+/g)].map((m) => m[0]));
  assert.deepEqual([...contexts].sort(), [
    "github.event.issue.pull_request",
    "github.event.workflow_run.event",
    "github.event_name",
  ]);
});

test("preview-signal.yml has no permissions, no checkout and no expressions", async () => {
  const text = await workflow("preview-signal.yml");
  assert.match(text, /^permissions: \{\}$/m);
  assert.doesNotMatch(text, /uses:/, "the signal runs no action");
  assert.doesNotMatch(text, /\$\{\{/, "the signal reads nothing from the event");
});

test("previews are offered only for site changes, on both sides", async () => {
  // build.yml uploads a preview only when `changes` found a site change, and
  // the publisher explains previews only where one was uploaded. Either half
  // alone is wrong: the gate without the howto mode tells PRs with nothing to
  // preview how to preview it, and the mode without the gate changes nothing.
  const build = await workflow("build.yml");
  const publish = await workflow("preview-publish.yml");
  const upload = /- name: Upload the preview\n\s+if: (.*)\n\s+uses: apache\/infrastructure-actions\/website-comment\/preview-artifact@/.exec(build)?.[1];
  assert.equal(upload, "github.event_name == 'pull_request' && needs.changes.outputs.site == 'true'");
  assert.match(build, /^ {2}build:\n(?: *\n| {4}.*\n)*? {4}needs: \[upstream, changes, lint\]$/m, "build waits for the decisions, not for the browser suites");
  assert.match(publish, /^\s+howto: with-preview-artifact$/m);
});

test("the browser suites run on what `changes` decided, and on every other event but the hourly check", async () => {
  const build = await workflow("build.yml");
  const job = /^ {2}browser:\n((?: *\n| {4}.*\n)+)/m.exec(build)?.[1] ?? "";
  assert.match(job, /^ {4}needs: changes$/m);
  assert.match(
    job,
    /^ {4}if: \$\{\{ !cancelled\(\) && github\.event_name != 'push' && github\.event\.schedule != '17 \* \* \* \*' && \(github\.event_name != 'pull_request' \|\| needs\.changes\.outputs\.browser == 'true'\) \}\}$/m,
    "skipped on a push, on the hourly check, and on a pull request that changes neither the site nor the suites",
  );
});

test("the hourly run rebuilds the published site only when apache/magpie main moved", async () => {
  // #343: nothing in apache/magpie notifies this repository, so an hourly
  // schedule compares apache/magpie's main with the commit the live site was
  // built from. The full run (lint and browser suites) stays three times a week.
  const build = await workflow("build.yml");
  const HOURLY = "17 \\* \\* \\* \\*";
  const job = (name) => new RegExp(`^ {2}${name}:\\n((?: *\\n| {4}.*\\n)+)`, "m").exec(build)?.[1] ?? "";
  assert.match(build, /^ {4}- cron: "41 3 \* \* 1,3,5"\n {4}- cron: "17 \* \* \* \*"$/m, "full run three times a week, check hourly");
  assert.match(build, /^ {2}group: build-\$\{\{ github\.ref \}\}$/m, "deploys from main never overlap, or one could drop a newly frozen version");
  assert.match(build, new RegExp(`^ {2}cancel-in-progress: \\$\\{\\{ github\\.event\\.schedule != '${HOURLY}' \\}\\}$`, "m"), "an hourly run cannot cancel the full run");
  const upstream = job("upstream");
  assert.match(upstream, new RegExp(`^ {4}if: github\\.event\\.schedule == '${HOURLY}'$`, "m"), "the check runs only hourly");
  assert.match(upstream, /^ {4}permissions:\n {6}contents: read\n(?! {6})/m, "the check holds a read-only token");
  assert.match(job("lint"), new RegExp(`^ {4}if: github\\.event_name != 'push' && github\\.event\\.schedule != '${HOURLY}'$`, "m"), "no lint hourly");
  assert.match(job("build"), new RegExp(`&& \\(github\\.event\\.schedule != '${HOURLY}' \\|\\| needs\\.upstream\\.outputs\\.changed == 'true'\\) \\}\\}$`, "m"), "an hourly run builds only on change");
  // The commit the deploy names is the one the check reads back.
  const deploy = job("deploy");
  assert.match(deploy, /message="\$\{message\} from apache\/magpie@\$\{MAGPIE_SOURCE\}"/, "the deploy names the apache/magpie commit");
  assert.match(deploy, /^ {10}MAGPIE_SOURCE: \$\{\{ needs\.build\.outputs\.magpie-source \}\}$/m, "handed over by the build job");
  // The builds run tools from apache/magpie, so their output is not trusted.
  assert.match(deploy, /find dist dist-dev -iname \.git /, "a planted git directory fails the deploy");
  assert.match(deploy, /export GIT_DIR="\$\{RUNNER_TEMP\}\/\$2\.git" GIT_WORK_TREE="\$1"/, "git uses repositories outside the artifacts");
  const withToken = deploy.split(/\n {6}- /).filter((step) => step.includes("secrets.GITHUB_TOKEN"));
  assert.equal(withToken.length, 1, "one step holds the write token");
  assert.doesNotMatch(withToken[0], /git (?:init|add|commit)|\bdist\b/, "and it only pushes");
  const buildJob = job("build");
  assert.match(buildJob, /^ {6}magpie-source: \$\{\{ steps\.source\.outputs\.sha \}\}$/m, "the build job exports the commit");
  assert.match(buildJob, /sha="\$\(cat src\/data\/magpie-source\.txt\)"\n.*grep -Eqx '\[0-9a-f\]\{40\}'/, "only a full SHA is passed on");
  assert.match(upstream, /sed -n 's\|\.\*from apache\/magpie@\\\(\[0-9a-f\]\\\{40\\\}\\\)\.\*\|\\1\|p'/, "the check reads that commit back");
  const sync = await readFile(new URL("./sync-docs.sh", import.meta.url), "utf8");
  assert.match(sync, /^git -C "\$TMP" rev-parse HEAD > "\$SOURCE_FILE"$/m, "sync-docs records the commit it cloned");
  // Not under public/: a published file nothing links to fails the build
  // integrity check (orphan asset).
  assert.match(sync, /^SOURCE_FILE="\$\(dirname "\$0"\)\/\.\.\/src\/data\/magpie-source\.txt"$/m, "outside the published files");
});

test("the browser suites build the site once, select from it and fit ASF's concurrency limit", async () => {
  // ASF Infra: a workflow MUST run at most 20 jobs at once and SHOULD run at
  // most 15. `build` no longer waits for the suites, so it runs beside them.
  const suites = await workflow("browser-tests.yml");
  const job = (name) => new RegExp(`^ {2}${name}:\\n((?: *\\n| {4}.*\\n)+)`, "m").exec(suites)?.[1] ?? "";
  const shard = job("shard"), site = job("site");
  assert.match(shard, /^ {8}shard: \$\{\{ fromJSON\(needs\.site\.outputs\.shards\) \}\}$/m, "site decides the shards");
  assert.match(shard, /^ {4}if: needs\.site\.outputs\.count != '0'$/m, "no shard runs when no test was selected");
  assert.ok(shardCount(Infinity) + 1 /* dev */ + 1 /* build */ <= 15, "shards, dev and build stay within ASF's recommended 15 concurrent jobs");
  assert.match(shard, /^ {4}needs: site$/m, "shards test the one prepared build");
  assert.match(shard, /--prebuilt=\.builds\/site --select=\.builds\/site\/selected-tests\.txt --balanced-shard="\$\{SHARD\}"/, "shards run the selection from the prepared build, split round-robin");
  assert.doesNotMatch(shard, /sync-docs|--shard=|--workers=/, "shards neither rebuild, use Playwright's contiguous split, nor cap the runner's workers");
  assert.match(site, /--prepare=\.builds\/site/, "site builds and audits once");
  assert.match(site, /^ {10}fetch-depth: 2$/m, "site has the merge commit's base parent to compare with");
  assert.match(site, /select-tests\.mjs --head=\.builds\/site --out="\$\{out\}" --everything=/, "outside a pull request everything runs");
  for (const name of ["site", "shard", "dev"]) assert.match(job(name), /^ {4}runs-on: ubuntu-latest$/m, `${name} runs on a four-CPU runner`);
});

test("the published site and its preview build from the published docs ref, the development site from main", async () => {
  const build = await workflow("build.yml");
  const step = (name) => build.split(/\n {6}- /).find((s) => s.startsWith(`name: ${name}\n`)) ?? "";
  for (const name of ["Build the published site", "Build the preview site with source annotation"]) {
    assert.match(step(name), /^ {10}MAGPIE_DOCS_BRANCH: \$\{\{ steps\.docs\.outputs\.ref \}\}$/m, name);
    assert.match(step(name), /check-built\.mjs dist$/m, `${name} audits a release candidate's docs`);
  }
  assert.match(step("Sync docs from apache/magpie"), /^ {10}MAGPIE_DOCS_BRANCH: main$/m);
  // All builds share src/content/docs, so the development site is built first.
  assert.ok(build.indexOf("name: Build the development site\n") < build.indexOf("name: Build the published site\n"));
});

test("the test branch's site is built without a write token and deployed without running code", async () => {
  const text = await workflow("test-branch-site.yml");
  const job = (name) => new RegExp(`^ {2}${name}:\\n((?: *\\n| {4}.*\\n)+)`, "m").exec(text)?.[1] ?? "";
  assert.match(job("check"), /^ {4}if: github\.ref == 'refs\/heads\/main'$/m, "main alone deploys");
  for (const name of ["check", "build"]) assert.match(job(name), /^ {4}permissions:\n {6}contents: read\n(?! {6})/m, `${name} only reads`);
  assert.match(job("build"), /check-built\.mjs dist --dev$/m);
  for (const name of ["MAGPIE_SITE_VERSION", "MAGPIE_DOCS_BRANCH"]) assert.ok(job("build").includes(`      ${name}: \${{ needs.check.outputs.branch }}\n`), `${name} is the branch`);
  assert.doesNotMatch(job("deploy"), /actions\/checkout|npm |node /, "the job with the write token runs no repository code");
  // The build runs a tool from the test branch, so its output is not trusted.
  assert.match(job("deploy"), /find dist -iname \.git /, "a planted git directory fails the deploy");
  assert.equal(job("deploy").match(/^ {10}GIT_DIR: \$\{\{ runner\.temp \}\}\/publish\.git$/gm)?.length, 2, "git uses a repository outside the artifact");
  assert.doesNotMatch(text, /^ {10}cache: npm$/m, "no cache shared with the other workflows");
  // A failed scheduled run is reported; one cancelled as a whole is not.
  const notify = job("notify-failure");
  assert.match(notify, /^ {4}needs: \[check, build, deploy\]$/m);
  assert.match(notify, /^ {4}if: \$\{\{ !cancelled\(\) && github\.event_name == 'schedule' && /m);
  assert.match(notify, /^ {4}environment: discord-notifications$/m);
  assert.match(notify, /^ {4}permissions: \{\}$/m);
  assert.equal(text.match(/secrets\.DISCORD_WEBHOOK_URL/g)?.length, 1, "no other job reads the webhook");
  // The message the deploy writes is the one the check looks for.
  assert.ok(job("deploy").includes("(${GITHUB_SHA}) from apache/magpie@${MAGPIE_SOURCE}\""));
  assert.ok(job("check").includes("wanted=\"(${GITHUB_SHA}) from apache/magpie@${newest#* }\""));
});

test("ci-passed, the one required check, waits for every job and always runs", async () => {
  // A job left out of its needs could fail without blocking a merge.
  const build = await workflow("build.yml");
  const jobs = [...build.slice(build.indexOf("\njobs:\n")).matchAll(/^ {2}([a-z][\w-]*):$/gm)].map((m) => m[1]);
  const job = /^ {2}ci-passed:\n((?: *\n| {4}.*\n)+)/m.exec(build)?.[1] ?? "";
  const needs = /^ {4}needs: \[(.*)\]$/m.exec(job)?.[1].split(/,\s*/) ?? [];
  // deploy and notify-failure come after it, and gate nothing.
  assert.deepEqual(needs.sort(), jobs.filter((j) => !["ci-passed", "deploy", "notify-failure"].includes(j)).sort());
  assert.match(job, /^ {4}if: \$\{\{ always\(\) \}\}$/m);
  const asf = await readFile(new URL("../.asf.yaml", import.meta.url), "utf8");
  assert.match(asf, /^ {12}required_status_checks:\n {14}- context: ci-passed\n(?! {14}-)/m, ".asf.yaml requires ci-passed, and only it");
});

test("a failed scheduled run is reported from its own environment, which holds the webhook", async () => {
  const build = await workflow("build.yml");
  const job = /^ {2}notify-failure:\n((?: *\n| {4}.*\n)+)/m.exec(build)?.[1] ?? "";
  assert.match(job, /^ {4}environment: discord-notifications$/m, "the webhook is an environment secret");
  assert.match(job, /github\.event_name == 'schedule'/, "only scheduled runs report");
  // A run superseded by a push is cancelled as a whole, and is no failure. A
  // job that times out does not cancel the run, so it is still reported.
  assert.match(job, /^ {4}if: \$\{\{ !cancelled\(\) && /m, "a superseded run does not report");
  assert.match(job, /^ {4}permissions: \{\}$/m);
  // No other job names the environment, so none can read its secret.
  assert.equal(build.match(/environment: discord-notifications/g)?.length, 1);
  assert.equal(build.match(/secrets\.DISCORD_WEBHOOK_URL/g)?.length, 1);
  // .asf.yaml creates the environment, admitting main alone.
  const asf = await readFile(new URL("../.asf.yaml", import.meta.url), "utf8");
  assert.match(asf, /^ {2}environments:\n {4}discord-notifications:\n {6}deployment_branch_policy:\n {8}policies:\n {10}- name: main\n(?! {10}-)/m);
});

test("no ubuntu-slim job declares a timeout beyond the 15 minutes GitHub allows it", async () => {
  // GitHub stops an ubuntu-slim job at 15 minutes whatever timeout-minutes
  // says; a job that may need longer belongs on ubuntu-latest.
  const names = (await readdir(new URL("../.github/workflows/", import.meta.url))).filter((n) => /\.ya?ml$/.test(n));
  let slim = 0;
  for (const name of names) {
    const text = await workflow(name);
    for (const [, id, job] of text.matchAll(/^ {2}([a-z][\w-]*): *\n((?: *\n| {4}.*\n)+)/gm)) {
      if (!/^ {4}runs-on: ubuntu-slim *$/m.test(job)) continue;
      slim += 1;
      const minutes = /^ {4}timeout-minutes: (\d+)/m.exec(job)?.[1];
      if (minutes) assert.ok(Number(minutes) <= 15, `${name}: ${id} declares ${minutes} minutes on ubuntu-slim`);
    }
  }
  assert.ok(slim > 0, "found the ubuntu-slim jobs");
});
