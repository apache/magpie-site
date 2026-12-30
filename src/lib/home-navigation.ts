import { versionSelectorOptions } from "../../scripts/versions.mjs";

type RootVersionEntry = {
  version: string;
  label?: string;
  homeHref?: string;
  isLatest?: boolean;
};

type RootVersionsPayload = {
  latest?: string | null;
  versions?: RootVersionEntry[];
};

function relativePagePath(pathname: string, siteBase: string): string {
  const normalizedBase = siteBase.endsWith('/') ? siteBase : `${siteBase}/`;
  let rel = pathname;
  if (rel.startsWith(normalizedBase)) {
    rel = rel.slice(normalizedBase.length);
  } else {
    const trimmedBase = normalizedBase.replace(/\/$/, '');
    if (trimmedBase && rel === trimmedBase) rel = '';
  }
  rel = rel.replace(/^\/+/, '');
  if (!rel || rel === 'index.html') return '';
  return rel;
}

function ssrHrefMatchesHome(href: string, homeHref: string, otherSubpaths: string[]): boolean {
  if (!href.startsWith('/') || href.startsWith('//')) return false;
  const normalizedHome = homeHref.endsWith('/') ? homeHref : `${homeHref}/`;
  if (normalizedHome === '/') {
    if (otherSubpaths.some(base => href === base.slice(0, -1) || href.startsWith(base))) return false;
    return !/^\/\d+\.\d+\.\d+(?:[-+][^/]*)?(?:\/|$)/.test(href);
  }
  const trimmedHome = normalizedHome.slice(0, -1);
  return href === trimmedHome || href.startsWith(normalizedHome);
}

async function resolveTargetHref(link: HTMLAnchorElement, candidateHref: string, homeHref: string) {
  try {
    const response = await fetch(candidateHref, { method: 'HEAD' });
    if (response.ok) link.href = candidateHref;
    else link.href = homeHref;
  } catch {
    link.href = homeHref;
  }
}

async function syncVersionBar() {
  const bar = document.querySelector<HTMLElement>('.version-bar[data-current-version]');
  const nav = bar?.querySelector<HTMLElement>('.version-picker nav');
  const labelSpan = bar?.querySelector<HTMLElement>('.version-picker summary > span');
  if (!bar || !nav) return;

  const currentVersion = bar.dataset.currentVersion || '';
  const siteBase = bar.dataset.siteBase || '/';
  const ssrLinks = new Map<string, string>();
  for (const anchor of nav.querySelectorAll<HTMLAnchorElement>('a[data-version-target]')) {
    const target = anchor.dataset.versionTarget;
    const href = anchor.getAttribute('href');
    if (target && href) ssrLinks.set(target, href);
  }

  let payload: RootVersionsPayload;
  try {
    const response = await fetch('/versions.json');
    if (!response.ok) return;
    payload = (await response.json()) as RootVersionsPayload;
  } catch {
    return;
  }

  const options = versionSelectorOptions({
    versions: (payload.versions ?? []).map(entry => ({ version: entry.version })),
    latest: payload.latest ?? null,
    currentVersion,
  });
  if (options.length < 2) {
    bar.hidden = true;
    return;
  }

  if (labelSpan && currentVersion) labelSpan.textContent = `Version ${currentVersion}`;
  const pageRel = relativePagePath(window.location.pathname, siteBase);
  const subpathBases = options
    .map(option => option.homeHref)
    .filter(home => home !== '/')
    .map(home => (home.endsWith('/') ? home : `${home}/`));
  const pending: Promise<void>[] = [];
  const nextLinks = options.map(option => {
    const link = document.createElement('a');
    link.textContent = option.label;
    link.setAttribute('data-version-target', option.version);
    const savedHref = ssrLinks.get(option.version);
    if (option.isCurrent) {
      link.setAttribute('aria-current', 'page');
      link.href = window.location.pathname;
    } else if (savedHref && ssrHrefMatchesHome(savedHref, option.homeHref, subpathBases)) {
      link.href = savedHref;
    } else {
      link.href = option.homeHref;
      if (pageRel) {
        const candidateHref = `${option.homeHref.replace(/\/$/, '')}/${pageRel}`;
        pending.push(resolveTargetHref(link, candidateHref, option.homeHref));
      }
    }
    return link;
  });

  nav.replaceChildren(...nextLinks);
  bar.hidden = false;
  if (pending.length) await Promise.all(pending);
}

export function setupHomeNavigation() {
  const copyStatus = document.createElement('div');
  copyStatus.className = 'copy-link-status';
  copyStatus.setAttribute('role', 'status');
  document.body.append(copyStatus);
  let statusTimer: ReturnType<typeof setTimeout>;
  document.addEventListener('click', async event => {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('.section-heading > a[href]') : null;
    if (!link) return;
    // Keep the native hash navigation, query string, history and keyboard path.
    // Delegation includes headings mounted later by the React walkthroughs.
    try {
      await navigator.clipboard.writeText(link.href);
      copyStatus.textContent = 'Link copied';
    } catch {
      copyStatus.textContent = 'Copy the link from the address bar';
    }
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => { copyStatus.textContent = ''; }, 2000);
  });
  const menus = [...document.querySelectorAll<HTMLDetailsElement>('.home-navigation, .version-picker')];
  for (const menu of menus) {
    const summary = menu.querySelector('summary');
    menu.addEventListener('click', event => {
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
      if (!link) return;
      menu.open = false;
      if (event instanceof MouseEvent && (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return;
      if (link.getAttribute('href')?.startsWith('#')) {
        const section = document.getElementById(link.hash.slice(1));
        section?.setAttribute('tabindex', '-1');
        section?.focus({preventScroll:true});
      }
    });
    document.addEventListener('click', event => {
      if (event.target instanceof Node && !menu.contains(event.target)) menu.open = false;
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && menu.open) {
        menu.open = false;
        summary?.focus({preventScroll:true});
      }
    });
  }
  void syncVersionBar();
}
