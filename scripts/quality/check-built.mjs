import { load } from 'cheerio';
import { HtmlValidate } from 'html-validate';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { files, readTree, fail } from './files.mjs';
import { leadingFrontmatter } from '../markdown-frontmatter.mjs';
import { STABLE_SITE_URL } from '../versions.mjs';

const origin = STABLE_SITE_URL;
const DEV_ORIGIN = 'https://magpie-dev.staged.apache.org';
function normBase(base = '/') {
  const trimmed = String(base || '/').replace(/^\/+|\/+$/g, '');
  return trimmed ? `/${trimmed}` : '';
}
export function routeOf(file) {
  return file === 'index.html' ? '/' : `/${file.replace(/\/index\.html$/, '/').replace(/\.html$/, '')}`;
}
export function resolveTarget(value, route, names, base = '/') {
  if (!value || /^(?:mailto:|tel:|data:|blob:)/i.test(value)) return null;
  const basePrefix = normBase(base);
  const fullRoute = `${basePrefix}${route}`;
  const url = new URL(value, `${origin}${fullRoute}`);
  if (url.origin !== origin) return null;
  let pathname = decodeURIComponent(url.pathname);
  if (basePrefix) {
    // Frozen subpath pages intentionally fetch the shared catalog at the site root.
    if (value === '/versions.json') return null;
    if (pathname === basePrefix || pathname.startsWith(`${basePrefix}/`)) {
      pathname = pathname.slice(basePrefix.length) || '/';
    } else if (/^\/(?!\/)/.test(value)) {
      return { file: null, hash: decodeURIComponent(url.hash.slice(1)), url: url.pathname, outsideBase: true };
    }
  }
  const path = pathname.replace(/^\//, '');
  const file = [path, `${path.replace(/\/$/, '')}/index.html`, `${path.replace(/\/$/, '')}.html`].find(p => names.has(p)) ?? (path === '' && names.has('index.html') ? 'index.html' : null);
  return { file, hash: decodeURIComponent(url.hash.slice(1)), url: url.pathname, outsideBase: false };
}

// Validate raw HTML, before the browser silently repairs invalid nesting.
const validator = new HtmlValidate({ elements: ['html5'], rules: {
  'close-order': 'error', 'element-permitted-content': 'error',
  'element-permitted-parent': 'error', 'element-permitted-occurrences': 'error',
  'no-dup-id': 'error', 'no-dup-attr': 'error', 'wcag/h32': 'error',
  'input-missing-label': 'error', 'wcag/h37': 'error'
} });

export async function auditBuild(tree, publicNames = [], { base = '/', allowVersionTargets = false } = {}) {
  const errors = [], names = new Set(tree.keys()), pages = new Map(), edges = new Map(), referenced = new Set();
  for (const [file, html] of tree) {
    if (!file.endsWith('.html')) continue;
    const $ = load(html), route = routeOf(file), redirect = $('meta[http-equiv="refresh" i]').attr('content');
    pages.set(file, { $, route, redirect }); edges.set(file, new Set());
    if ($('body style').length) errors.push(`${file}: element-permitted-content: styles must be in head`);
    // scripts/markdown-mermaid.mjs draws diagrams at build time; a fence that
    // reaches the page as highlighted code is one it could not draw.
    if ($('pre[data-language="mermaid"], pre > code.language-mermaid').length) errors.push(`${file}: mermaid diagram shown as source, not rendered`);
    const report = await validator.validateString(html, file);
    for (const result of report.results) for (const message of result.messages) errors.push(`${file}:${message.line}: ${message.ruleId}: ${message.message}`);
    // Browsers compile pattern with the v flag; one that does not compile logs
    // a SyntaxError and leaves the field unvalidated.
    $('input[pattern]').each((_, node) => {
      try { new RegExp(node.attribs.pattern, 'v'); }
      catch (error) { errors.push(`${file}: invalid pattern: ${error.message}`); }
    });
    if (!redirect) {
      for (const [selector, count] of [['html[lang]', 1], ['head > title', 1], ['main', 1], ['h1', 1]]) {
        if ($(selector).length !== count) errors.push(`${file}: expected ${count} ${selector}, got ${$(selector).length}`);
      }
      if (!$('head > title').text().trim()) errors.push(`${file}: empty title`);
      if (!$('a[href="#main-content"]').length || !$('#main-content').length) errors.push(`${file}: missing skip link or its destination`);
    }
  }
  function reference(value, from, isLink = false, fragment = true) {
    let target;
    try { target = resolveTarget(value, pages.get(from)?.route ?? `/${from}`, names, base); }
    catch { errors.push(`${from}: malformed URL ${value}`); return; }
    if (!target) return;
    if (target.outsideBase) { errors.push(`${from}: root-relative URL missing base prefix ${normBase(base)}: ${value}`); return; }
    if (!target.file) { errors.push(`${from}: missing target ${value}`); return; }
    referenced.add(target.file);
    if (isLink && pages.has(target.file)) edges.get(from)?.add(target.file);
    if (fragment && target.hash && pages.has(target.file) && !pages.get(target.file).$('[id]').toArray().some(node => node.attribs.id === target.hash)) errors.push(`${from}: missing fragment ${value}`);
  }
  for (const [file, { $, redirect }] of pages) {
    $('a[href],area[href]').each((_, node) => {
      if (allowVersionTargets && $(node).is('[data-version-target]')) return;
      reference($(node).attr('href'), file, true);
    });
    $('[src],link[href],image[href],use[href],video[poster],[data-index],[data-markdown]').each((_, node) => {
      for (const attr of ['src', 'href', 'poster', 'data-index', 'data-markdown']) if ($(node).attr(attr)) reference($(node).attr(attr), file, false, attr !== 'src');
    });
    $('[srcset]').each((_, node) => { for (const candidate of $(node).attr('srcset').split(',')) reference(candidate.trim().split(/\s+/)[0], file); });
    $('meta[property="og:image"],meta[name="twitter:image"]').each((_, node) => reference($(node).attr('content'), file));
    $('[aria-controls],[aria-labelledby],[aria-describedby],label[for]').each((_, node) => {
      for (const attr of ['aria-controls', 'aria-labelledby', 'aria-describedby', 'for']) for (const id of ($(node).attr(attr) ?? '').split(/\s+/).filter(Boolean)) if (!$('[id]').toArray().some(n => n.attribs.id === id)) errors.push(`${file}: ${attr} references missing #${id}`);
    });
    if (redirect) reference(redirect.replace(/^.*?url=/i, ''), file, true);
  }
  // Runtime assets in JS and CSS (including inactive themes and lazy imports).
  for (const [file, text] of tree) {
    if (/\.(?:css|js|html|json|md|svg)$/.test(file)) {
      if (file.endsWith('.svg')) load(text, {xml:true})('[href],[xlink\\:href]').each((_, node) => reference(node.attribs.href ?? node.attribs['xlink:href'],file,false,false));
      const runtime = file.endsWith('.html') ? load(text)('script').text() : file.endsWith('.js') ? text : '';
      for (const match of runtime.matchAll(/["'`]((?:\/(?!\/)|\.\.?\/)[^\s"'`()<>]+\.(?:png|svg|jpg|jpeg|webp|ico|woff2?|json|js|css))["'`]/g)) reference(match[1], file, false, false);
      if (file.endsWith('.css')) for (const match of text.matchAll(/url\(\s*["']?([^\s"'()]+)["']?\s*\)/g)) reference(match[1], file, false, false);
      // The build may emit public assets inside encoded Astro island props.
      for (const name of publicNames) if (text.includes(`/${name}`)) referenced.add(name);
    }
  }
  // Every docs page must be reachable from the shared docs sidebar, not only
  // through some in-body link: the sidebar is the docs' table of contents.
  const sidebar = new Set();
  for (const [file, { $ }] of pages) $('#docs-sidebar a[href]').each((_, node) => {
    try { const target = resolveTarget($(node).attr('href'), pages.get(file).route, names, base); if (target?.file) sidebar.add(target.file); } catch { /* reported above */ }
  });
  if (sidebar.size) for (const [file, page] of pages) if (!page.redirect && /^\/docs(?:\/|$)/.test(page.route) && !sidebar.has(file)) errors.push(`${file}: docs page is not linked from the docs sidebar`);
  const reached = new Set(), queue = ['index.html'];
  while (queue.length) { const file = queue.shift(); if (reached.has(file)) continue; reached.add(file); queue.push(...(edges.get(file) ?? [])); }
  for (const [file, page] of pages) if (!page.redirect && file !== '404.html' && !reached.has(file)) errors.push(`${file}: public page has no navigation path from /`);
  for (const name of publicNames) if (!referenced.has(name)) errors.push(`public/${name}: orphan asset (no build or runtime reference)`);
  return { errors: [...new Set(errors)], pages: [...pages].filter(([, p]) => !p.redirect).map(([file, p]) => ({ file, route: p.route })) };
}

// A synced doc's frontmatter is content (the pilot-report validator reads it),
// so its page shows it and its Markdown twin opens with it, byte for byte.
export function auditFrontmatter(tree, sources) {
  const errors = [];
  for (const [rel, text] of sources) {
    const block = leadingFrontmatter(text);
    const slug = rel.replace(/\.md$/, '').toLowerCase(), html = tree.get(`docs/${slug}/index.html`);
    if (!block || html === undefined) continue;
    if (!tree.get(`docs/${slug}.md`)?.startsWith(`${block}\n`)) errors.push(`docs/${slug}.md: Markdown twin does not open with the source frontmatter`);
    const $ = load(html);
    if (!$('article pre').toArray().some(node => $(node).text().trim() === block)) errors.push(`docs/${slug}/index.html: source frontmatter is not shown as a code block`);
  }
  return errors;
}

export function auditDevBuild(tree, { stableOrigin = origin, devOrigin = DEV_ORIGIN } = {}) {
  const errors = [];
  const htaccess = tree.get('.htaccess') ?? '';
  if (!/^Header set X-Robots-Tag "noindex"$/m.test(htaccess)) errors.push('.htaccess: missing top-level Header set X-Robots-Tag "noindex"');
  const robots = tree.get('robots.txt') ?? '';
  if (!/^Allow:\s*\/$/m.test(robots)) errors.push('robots.txt: dev build must allow crawlers to observe noindex headers');
  if (/^Sitemap:/im.test(robots)) errors.push('robots.txt: dev build must omit Sitemap');
  for (const [file, html] of tree) {
    if (!file.endsWith('.html')) continue;
    const $ = load(html);
    if ($('meta[http-equiv="refresh" i]').length) continue;
    if (!$('meta[name="robots"][content="noindex" i]').length) errors.push(`${file}: dev build missing <meta name="robots" content="noindex">`);
    const canonical = $('link[rel="canonical"]').attr('href') ?? '';
    if (!canonical.startsWith(`${stableOrigin}/`)) errors.push(`${file}: dev canonical must target ${stableOrigin}, got ${canonical || '(none)'}`);
    const ogUrl = $('meta[property="og:url"]').attr('content') ?? '';
    if (!ogUrl.startsWith(`${devOrigin}/`)) errors.push(`${file}: dev og:url must target ${devOrigin}, got ${ogUrl || '(none)'}`);
    if (!$('.channel-banner').length || !$(`.channel-banner a[href^="${stableOrigin}"]`).length) errors.push(`${file}: dev build missing channel banner linking to ${stableOrigin}`);
    if ($('.version-picker').length) errors.push(`${file}: dev build must not render version picker`);
  }
  return [...new Set(errors)];
}

export async function checkBuilt(root = process.cwd(), buildDir = resolve(root, 'dist'), options = {}) {
  const tree = await readTree(buildDir, p => /\.(html|css|js|json|txt|md|svg)$/.test(p) || /(?:^|[/\\])\.htaccess$/.test(p));
  // Binary resources participate in target resolution without being decoded.
  for (const path of await files(buildDir)) { const name = path.slice(buildDir.length + 1).replaceAll('\\', '/'); if (!tree.has(name)) tree.set(name, ''); }
  // Host configuration and asset provenance are not UI assets. Upstream asset
  // source files remain in the sync cache; every published one is audited.
  const publicNames = (await files(resolve(root, 'public'))).map(p => p.slice(resolve(root, 'public').length + 1).replaceAll('\\', '/')).filter(p => !p.startsWith('docs-assets/') && !/(?:^|\/)(?:README|SOURCES)\.md$/.test(p) && !['_headers', '.htaccess', 'robots.txt'].includes(p));
  publicNames.push(...[...tree.keys()].filter(p => p.startsWith('docs-assets/')));
  const result = await auditBuild(tree, publicNames, { base: process.env.SITE_BASE || '/', ...options });
  result.errors.push(...auditFrontmatter(tree, await readTree(resolve(root, 'src/content/docs'), p => p.endsWith('.md'))));
  if (options.dev) result.errors.push(...auditDevBuild(tree, options));
  fail(result.errors, 'Build integrity');
  console.log(`Build integrity: ${result.pages.length} HTML pages; links, fragments, structure, reachability and ${publicNames.length} assets passed.`);
  return result;
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const dev = args.includes('--dev');
  const dirArg = args.find(arg => !arg.startsWith('--'));
  await checkBuilt(process.cwd(), dirArg ? resolve(dirArg) : resolve(process.cwd(), 'dist'), { dev, devOrigin: process.env.SITE_URL || undefined });
}
