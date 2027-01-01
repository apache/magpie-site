import HomeNavigation from "./HomeNavigation";
import { ChevronDown, Menu, Search, Moon, Sun } from "lucide-react";
import { IS_DEV_SITE, SITE_VERSION, STABLE_URL, VERSION_OPTIONS } from "@/ui/lib/channel";
import { withBase } from "@/ui/lib/utils";

export function SiteHeader({ search = false, currentPath = "", homepage = false }: { search?: boolean; currentPath?: string; homepage?: boolean }) {
  const installing = currentPath.replace(/\/$/, "") === "/start";
  const currentVersion = VERSION_OPTIONS.find(option => option.isCurrent)?.version ?? SITE_VERSION;
  const themeToggle = <button className="button button-quiet button-icon theme-toggle" type="button" aria-label="Switch to dark mode" aria-pressed="false"><Moon className="theme-moon" size={18} aria-hidden="true" /><Sun className="theme-sun" size={18} aria-hidden="true" /></button>;
  return <>
    <header className="site-header">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <div className="header-inner">
        <a className="brand-lockup" href={withBase("/")} aria-label="Apache Magpie home"><img className="official-wordmark" src={withBase("/wordmark.svg")} alt="Apache Magpie" width="160" height="45" /></a>
        {search ? <div className="header-actions">
          <button className="button button-quiet button-icon docs-menu-toggle" aria-label="Browse documentation" aria-expanded="false" aria-controls="docs-sidebar"><Menu size={21} aria-hidden="true" /><span>Browse</span></button>
          <button className="docs-search-trigger" aria-label="Search docs" data-search-open><Search size={18} aria-hidden="true" /><span>Search docs</span><kbd>⌘ K</kbd></button>
          {themeToggle}
        </div> : <nav className="site-navigation" aria-label="Main navigation">
          <HomeNavigation homepage={homepage} />
          <a className="home-header-docs" href={withBase("/docs")} target="_blank" rel="noreferrer">Docs</a>
          <a className="home-header-docs" href={withBase("/wrapped")}>Wrapped</a>
          {themeToggle}
          {!installing && <a className="button button-small home-header-start" href={withBase("/start")} target="_blank" rel="noreferrer">Get started</a>}
        </nav>}
      </div>
    </header>
    {IS_DEV_SITE && (
      <div className="channel-banner" role="region" aria-label="Development version notice">
        <div className="container channel-banner-inner">
          <p>
            You are reading the documentation for {SITE_VERSION === "main" ? "the unreleased development version" : <>the <code>{SITE_VERSION}</code> branch, where the next release is tested</>}; for the current release see{" "}
            <a href={STABLE_URL}>magpie.apache.org</a>.
          </p>
        </div>
      </div>
    )}
    {!IS_DEV_SITE && (SITE_VERSION || VERSION_OPTIONS.length > 1) && (
      <div
        className="version-bar"
        hidden={VERSION_OPTIONS.length < 2}
        role="region"
        aria-label="Documentation version"
        data-current-version={currentVersion}
        data-site-base={withBase("/")}
      >
        <div className="container version-bar-inner">
          <details className="version-picker">
            <summary className="button button-small button-secondary">
              <span>Version {currentVersion}</span>
              <ChevronDown size={18} aria-hidden="true" />
            </summary>
            <nav aria-label="Available versions">
              {VERSION_OPTIONS.map(option => (
                <a
                  key={option.version}
                  href={option.homeHref}
                  data-version-target={option.version}
                  aria-current={option.isCurrent ? "page" : undefined}
                >
                  {option.label}
                </a>
              ))}
            </nav>
          </details>
        </div>
      </div>
    )}
  </>;
}
