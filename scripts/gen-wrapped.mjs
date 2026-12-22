// Generate public/data/wrapped.json with per-contributor Magpie Wrapped stats
// at build time so the browser never calls api.github.com or
// avatars.githubusercontent.com directly (satisfying ASF CSP and privacy policy).
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const REPOS = ["apache/magpie", "apache/magpie-site"];
const YEAR = Number(process.env.WRAPPED_YEAR || new Date().getUTCFullYear());
const OUT = resolve(process.argv[2] || "public/data/wrapped.json");
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "";

const headers = {
  Accept: "application/vnd.github+json",
  "User-Agent": "apache-magpie-site-wrapped-generator",
  ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
};

async function fetchJson(url, retries = 3) {
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const response = await fetch(url, { headers });
    if (response.ok) return response.json();

    const remaining = response.headers.get("x-ratelimit-remaining");
    if (
      attempt < retries &&
      (response.status === 429 || (response.status === 403 && remaining === "0"))
    ) {
      const reset = Number(response.headers.get("x-ratelimit-reset"));
      const waitMs = reset
        ? Math.min(Math.max(1000, reset * 1000 - Date.now() + 1000), 65000)
        : 10000;
      await new Promise((resolve) => setTimeout(resolve, waitMs));
      continue;
    }

    throw new Error(`GitHub API ${response.status} for ${url}`);
  }
}

async function fetchAllSearchItems(query) {
  const items = [];
  for (let page = 1; page <= 10; page += 1) {
    const url = `https://api.github.com/search/issues?q=${encodeURIComponent(query)}&per_page=100&page=${page}`;
    const data = await fetchJson(url);
    const batch = Array.isArray(data.items) ? data.items : [];
    items.push(...batch);
    if (batch.length < 100 || items.length >= (data.total_count || 0)) break;
  }
  return items;
}

async function fetchRepoCount(repo, qualifier) {
  const data = await fetchJson(
    `https://api.github.com/search/issues?q=${encodeURIComponent(`repo:${repo} ${qualifier}`)}&per_page=1`,
  );
  if (data.incomplete_results) {
    const retry = await fetchJson(
      `https://api.github.com/search/issues?q=${encodeURIComponent(`repo:${repo} ${qualifier}`)}&per_page=1`,
    );
    return typeof retry.total_count === "number" ? retry.total_count : 0;
  }
  return typeof data.total_count === "number" ? data.total_count : 0;
}

async function fetchTotalCount(qualifier) {
  let total = 0;
  for (const repo of REPOS) {
    total += await fetchRepoCount(repo, qualifier);
  }
  return total;
}

async function main() {
  const contributors = new Map();
  const ensure = (login) => {
    const key = login.toLowerCase();
    if (!contributors.has(key)) {
      contributors.set(key, { login, name: login, merged: 0, reviews: 0, issues: 0 });
    }
    return contributors.get(key);
  };

  try {
    const repoFilter = REPOS.map((repo) => `repo:${repo}`).join(" ");
    const [mergedItems, issueItems] = await Promise.all([
      fetchAllSearchItems(`${repoFilter} is:pr is:merged merged:${YEAR}-01-01..${YEAR}-12-31`),
      fetchAllSearchItems(`${repoFilter} is:issue created:${YEAR}-01-01..${YEAR}-12-31`),
    ]);

    for (const item of mergedItems) {
      const login = item.user?.login;
      if (login) ensure(login).merged += 1;
    }
    for (const item of issueItems) {
      const login = item.user?.login;
      if (login) ensure(login).issues += 1;
    }

    // Fetch exact per-contributor totals per repo sequentially (avoids both the
    // 1,000-item pagination cap and concurrent Search API count anomalies).
    if (TOKEN) {
      const entries = [...contributors.values()].slice(0, 200);
      for (const entry of entries) {
        try {
          entry.merged = await fetchTotalCount(`author:${entry.login} is:pr is:merged merged:${YEAR}-01-01..${YEAR}-12-31`);
          entry.reviews = await fetchTotalCount(`is:pr reviewed-by:${entry.login} updated:${YEAR}-01-01..${YEAR}-12-31`);
        } catch {
          // Keep partial values if a single contributor query fails
        }
        try {
          const profile = await fetchJson(
            `https://api.github.com/users/${encodeURIComponent(entry.login)}`,
          );
          if (profile.name) entry.name = profile.name;
          if (profile.avatar_url) {
            const avatarDir = resolve(dirname(OUT), "wrapped-avatars");
            const avatarFile = resolve(avatarDir, `${entry.login.toLowerCase()}.png`);
            const avatarRes = await fetch(`${profile.avatar_url}${profile.avatar_url.includes("?") ? "&" : "?"}s=200`);
            if (avatarRes.ok) {
              await mkdir(avatarDir, { recursive: true });
              const buffer = Buffer.from(await avatarRes.arrayBuffer());
              await writeFile(avatarFile, buffer);
              entry.avatar = `/data/wrapped-avatars/${entry.login.toLowerCase()}.png`;
            }
          }
        } catch {
          // Keep login/initials fallback if profile or avatar download fails
        }
      }
    }

    const payload = {
      year: YEAR,
      generatedAt: new Date().toISOString(),
      repos: REPOS,
      contributors: Object.fromEntries(contributors),
    };
    await mkdir(dirname(OUT), { recursive: true });
    await writeFile(OUT, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
    console.log(`→ Generated ${OUT} (${contributors.size} contributors for ${YEAR})`);
  } catch (error) {
    console.warn(`⚠ Could not generate ${OUT}: ${error instanceof Error ? error.message : error}`);
    try {
      await readFile(OUT, "utf8");
      console.warn("→ Keeping existing wrapped.json");
    } catch {
      await mkdir(dirname(OUT), { recursive: true });
      const fallback = {
        year: YEAR,
        generatedAt: new Date().toISOString(),
        repos: REPOS,
        contributors: {},
      };
      await writeFile(OUT, `${JSON.stringify(fallback, null, 2)}\n`, "utf8");
      console.warn(`→ Wrote empty fallback ${OUT}`);
    }
  }
}

await main();
