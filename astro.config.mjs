// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { satteri } from '@astrojs/markdown-satteri';
import callouts from './scripts/markdown-callouts.mjs';
import projectFiles from './scripts/markdown-project-files.mjs';
import tableLabels from './scripts/markdown-table-labels.mjs';
import { frontmatterBlock } from './scripts/markdown-frontmatter.mjs';
import { markdownSemantics, taskLabels } from './scripts/markdown-semantics.mjs';
import { mermaidDiagrams } from './scripts/markdown-mermaid.mjs';
import islandStyle from './scripts/quality/hoist-island-style.mjs';
import publishDocAssets from './scripts/quality/prune-doc-assets.mjs';
import { readFile, writeFile } from 'node:fs/promises';
import { resolveSiteChannel } from './scripts/versions.mjs';
import * as vite from 'vite';

// Production is served directly at the apex https://magpie.apache.org/ (root path).
// Override SITE_URL / SITE_BASE / MAGPIE_SITE_CHANNEL for dev or versioned subpath builds.
const channel = resolveSiteChannel(process.env);
const site = channel.siteUrl;
const base = channel.base;

/** @returns {import('astro').AstroIntegration} */
function devRobotsHeader() {
  return {
    name: 'magpie-dev-htaccess',
    hooks: {
      'astro:build:done': async ({ dir }) => {
        if (!channel.isDev) return;
        const htaccess = new URL('.htaccess', dir);
        const current = await readFile(htaccess, 'utf8');
        if (!current.includes('Header set X-Robots-Tag "noindex"')) {
          await writeFile(
            htaccess,
            `${current.trimEnd()}\n\n# Keep the entire development site out of search results.\nHeader set X-Robots-Tag "noindex"\n`,
          );
        }
      },
    },
  };
}
// Preview builds only: the preview-annotate action (apache/infrastructure-actions
// website-comment) hands over its Vite plugin, which stamps data-preview-src so
// the review overlay can map a marked region back to a diff line.
const previewSrc =
  process.env.PREVIEW_ANNOTATE === '1'
    ? (await import(String(process.env.PREVIEW_VITE_PLUGIN))).default
    : null;
// Astro/Vite's default dependency cache is shared by dev and build. A build
// can invalidate modules still used by an open dev page, freezing React islands.
// Quality runs also get their own cache so parallel processes cannot overwrite it.
const cache = process.env.MAGPIE_CACHE_DIR ?? `node_modules/.cache/magpie-${process.env.NODE_ENV === 'production' ? 'build' : 'dev'}`;

// Internal `.md` links in the synced docs are rewritten to site routes by
// scripts/rewrite-doc-links.mjs (run from scripts/sync-docs.sh at build time).

// Back-compat redirects from the pre-rename routes (/skills → /docs, the whole
// Documentation site). Emitted as static meta-refresh HTML pages so they work on
// ASF's static host. The dynamic `/skills/[...slug]` mapping reuses the
// /docs/[...slug] route's getStaticPaths, so every old doc URL — including the
// per-tool pages that were at /skills/tools/<name> — redirects to its /docs
// equivalent.
//
// Note: /tools is now a real page (the tools browser, src/pages/tools.astro), so
// it is no longer redirected to /architecture.
const redirects = {
  // The framework overview, docs/index.md, is published at /docs/about
  // (DOC_ROUTES in src/lib/site.ts); its old URLs follow it there.
  "/docs/index": "/docs/about",
  "/docs/index.md": "/docs/about",
  "/skills/index": "/docs/about",
  "/skills": "/docs",
  "/skills/[...slug]": "/docs/[...slug]",
  // The repository tasks moved into the Repository health section, whose
  // overview replaces their own index page.
  "/docs/tasks": "/docs/repo-health/readme",
  "/docs/tasks/[task]": "/docs/repo-health/[task]",
  // The family specs moved into the spec-loop (tools/spec-loop/specs/), which
  // keeps them current; they are published under /docs/specs/. The section
  // anchors those pages are linked by carry over.
  "/docs/mentoring/spec": "/docs/specs/mentoring-mode",
  "/docs/release-management/spec": "/docs/specs/release-management-skills",
  // Implementation plans are no longer kept; each follows its design.
  "/docs/designs/2026-10-15-security-tracker-backends-plan": "/docs/designs/2026-10-15-security-tracker-backends",
  "/docs/designs/2026-12-12-repo-hardening-plan": "/docs/designs/2026-12-12-repo-hardening",
};

// https://astro.build/config
export default defineConfig({
  site,
  base,
  redirects,
  cacheDir: `${cache}/astro`,
  // The dev test server (playwright.dev.config.mjs) sets MAGPIE_DEV_TOOLBAR=0.
  // Its tests install Playwright's fake clock, whose stand-in `performance`
  // has no addEventListener, and Astro's toolbar calls it on load (7.4.13+),
  // so every faked page would throw. Interactive dev keeps the toolbar.
  devToolbar: { enabled: process.env.MAGPIE_DEV_TOOLBAR !== '0' },
  markdown: {
    shikiConfig: { theme:'github-dark-high-contrast' },
    processor: satteri({ mdastPlugins: [frontmatterBlock, markdownSemantics, mermaidDiagrams], hastPlugins: [callouts, projectFiles, taskLabels, tableLabels] }),
  },
  // Markdown twins of docs pages (/docs/<page>.md) are alternates of the HTML
  // page, not pages, so they stay out of the sitemap.
  integrations: [
    sitemap({ filter: (page) => !page.endsWith('.md') }),
    islandStyle(),
    publishDocAssets(),
    devRobotsHeader(),
    react(),
  ],
  vite: {
    cacheDir: `${cache}/vite`,
    define: {
      __MAGPIE_CHANNEL__: JSON.stringify(channel.channel),
      __MAGPIE_SITE_VERSION__: JSON.stringify(channel.siteVersion),
      __MAGPIE_DOCS_REF__: JSON.stringify(channel.docsRef),
      __MAGPIE_STABLE_URL__: JSON.stringify(channel.stableSiteUrl),
    },
    server: { strictPort:true, watch:{ignored:['**/.builds/**']} },
    plugins: [
      tailwindcss(),
      previewSrc && previewSrc({ vite }),
    ],
  },
});
