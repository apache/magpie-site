/*
 * Licensed to the Apache Software Foundation (ASF) under one
 * or more contributor license agreements.  See the NOTICE file
 * distributed with this work for additional information
 * regarding copyright ownership.  The ASF licenses this file
 * to you under the Apache License, Version 2.0 (the
 * "License"); you may not use this file except in compliance
 * with the License.  You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing,
 * software distributed under the License is distributed on an
 * "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
 * KIND, either express or implied.  See the License for the
 * specific language governing permissions and limitations
 * under the License.
 */

import { readFileSync } from "node:fs";
import { getCollection, type CollectionEntry } from "astro:content";
import { leadingFrontmatter } from "../../scripts/markdown-frontmatter.mjs";
import { repoDirOf } from "../../scripts/published-dirs.mjs";
import { STABLE_SITE_URL } from "../../scripts/versions.mjs";
import { DOCS_REF, SOURCE_REPO } from "./channel";

export { SOURCE_REPO };

export const SITE_URL = (import.meta.env.SITE || STABLE_SITE_URL).replace(/\/+$/, "");
export const BASE_PATH = import.meta.env.BASE_URL.replace(/\/+$/, "");
export const SITE_ROOT_URL = `${SITE_URL}${BASE_PATH}`;
export const SITE_NAME = "Apache Magpie";
export const SITE_DESCRIPTION =
  "AI-powered assistant for open-source maintainers. Triage, mentor, draft, and pair under Apache Software Foundation governance.";
export const SITE_REPO = "https://github.com/apache/magpie-site";
/** GitHub's editor for a file of this site, for the "Suggest a change" link. */
export const siteEditUrl = (path: string) => `${SITE_REPO}/edit/main/${path}`;
export const DEV_LIST = "dev@magpie.apache.org";

/**
 * Hand-written routes that no collection knows about. The sitemap integration
 * discovers pages from src/pages, so these only need listing for llms.txt.
 * Keep the descriptions to one line: agents read them verbatim.
 */
export const STATIC_ROUTES: { path: string; title: string; description: string }[] = [
  { path: "/", title: "Home", description: "Example maintenance workflows, the Apache Airflow case study, and how Magpie fits your project." },
  { path: "/start/", title: "Get started", description: "Choose an agent, install Magpie, and try a workflow on your project." },
  { path: "/docs/", title: "Documentation", description: "Setup, skill families, education stream, principles and RFCs." },
  { path: "/architecture/", title: "Architecture", description: "Organizations, tools and capability contracts behind vendor neutrality." },
  { path: "/tools/", title: "Tools", description: "The adapters that fulfil each capability, and which vendors each supports." },
  { path: "/downloads/", title: "Downloads", description: "Signed release artifacts and how to verify them." },
  { path: "/brand/", title: "Brand assets", description: "Logos, wordmark and usage rules for the Apache Magpie trademark." },
];

/**
 * Drafts and retired pages that are in the synced collection but must not
 * appear on the public site. src/pages/docs/[...slug].astro, llms.txt and the
 * Markdown twins all filter on this one set.
 */
export const HIDDEN_DOCS = new Set(["board-resolution-draft"]);

/**
 * Synced docs published under a route other than their file name. docs/index.md
 * would otherwise claim /docs/index beside the hand-written /docs landing, so
 * the framework overview lives at /docs/about. Its edit and Source links still
 * name docs/index.md (they use entry.filePath). Links to it in the synced docs
 * are rewritten to match by scripts/rewrite-doc-links.mjs.
 */
const DOC_ROUTES = new Map([["index", "about"]]);

export type DocEntry = CollectionEntry<"docs">;

/** The page's route under /docs: the entry id without .md, or its DOC_ROUTES name. */
export function docSlug(entry: { id: string }): string {
  const id = entry.id.replace(/\.md$/, "");
  return DOC_ROUTES.get(id) ?? id;
}

/** Path of the rendered HTML page, exactly as src/pages/docs/[...slug].astro emits it. */
export function docHtmlPath(entry: DocEntry): string {
  return `/docs/${docSlug(entry)}/`;
}

/** Path of the Markdown twin: same as the HTML path, .md in place of the slash. */
export function docMarkdownPath(entry: DocEntry): string {
  return `/docs/${docSlug(entry)}.md`;
}

/** Path of the synced file relative to apache/magpie/docs, original case preserved. */
function docRelPath(entry: DocEntry): string {
  return entry.filePath ? entry.filePath.replace(/^.*\/content\/docs\//, "") : `${docSlug(entry)}.md`;
}

/**
 * The page's file in apache/magpie: under docs/, or for a page copied from
 * elsewhere (a spec, see scripts/published-dirs.mjs) where it really lives.
 */
export function docSourcePath(entry: DocEntry): string {
  const rel = docRelPath(entry);
  const slash = rel.lastIndexOf("/");
  return `${repoDirOf(slash < 0 ? "" : rel.slice(0, slash))}/${rel.slice(slash + 1)}`;
}

/** Upstream file the page was synced from, so agents can read or edit the source. */
function docSourceUrl(entry: DocEntry): string {
  return `${SOURCE_REPO}/blob/${DOCS_REF}/${docSourcePath(entry)}`;
}

/** The body's first "# heading", wherever it sits: synced files open with a licence comment and a TOC. */
function leadingHeading(body: string): string | undefined {
  const m = body.match(/^#\s+(.+?)\s*$/m);
  return m ? m[1].trim() : undefined;
}

/**
 * Display title: frontmatter, else the body's opening H1, else the same
 * dash-to-space fallback the docs page uses.
 */
export function docTitle(entry: DocEntry): string {
  return (
    entry.data.title ??
    leadingHeading(entry.body ?? "") ??
    docSlug(entry).split("/").pop()!.replace(/-/g, " ")
  );
}

/** Public docs entries in stable order. */
export async function allDocs(): Promise<DocEntry[]> {
  const entries = await getCollection("docs", (e) => !HIDDEN_DOCS.has(docSlug(e)));
  return entries.sort((a, b) => a.id.localeCompare(b.id));
}

/**
 * The Markdown twin body. Mirrors the convention on iggy.apache.org: title,
 * one-line description as a blockquote, the rendered and source URLs, then
 * the body exactly as synced. If the body already opens with an H1 it becomes
 * the title rather than being printed twice. A source that opens with
 * frontmatter keeps it verbatim at the very top, where tools that read the
 * copied file (the pilot-report validator) expect it; entry.body drops it.
 */
export function docMarkdown(entry: DocEntry): string {
  let body = (entry.body ?? "").trim();
  if (!entry.data.title && leadingHeading(body)) {
    body = body.replace(/^#\s+.+?\s*$\n?/m, "").trimEnd();
  }
  const frontmatter = entry.filePath && leadingFrontmatter(readFileSync(entry.filePath, "utf8"));
  const lines = frontmatter ? [frontmatter, ""] : [];
  lines.push(`# ${docTitle(entry)}`, "");
  if (entry.data.description) lines.push(`> ${entry.data.description}`, "");
  lines.push(`Rendered page: ${SITE_ROOT_URL}${docHtmlPath(entry)}`, "", `Source: ${docSourceUrl(entry)}`, "", body, "");
  return lines.join("\n");
}
