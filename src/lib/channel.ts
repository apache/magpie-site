import { STABLE_SITE_URL, versionSelectorOptions } from "../../scripts/versions.mjs";
import versionsConfig from "../data/versions.json";

export const SOURCE_REPO = "https://github.com/apache/magpie";
export const SITE_CHANNEL =
  (typeof __MAGPIE_CHANNEL__ !== "undefined" ? __MAGPIE_CHANNEL__ : undefined) ??
  "stable";
export const IS_DEV_SITE = SITE_CHANNEL === "dev";
export const SITE_VERSION =
  (typeof __MAGPIE_SITE_VERSION__ !== "undefined" ? __MAGPIE_SITE_VERSION__ : undefined) ??
  "";
export const DOCS_REF =
  (typeof __MAGPIE_DOCS_REF__ !== "undefined" ? __MAGPIE_DOCS_REF__ : undefined) ??
  "main";
export const STABLE_URL =
  (typeof __MAGPIE_STABLE_URL__ !== "undefined" ? __MAGPIE_STABLE_URL__ : undefined) ??
  STABLE_SITE_URL;

export type VersionOption = {
  version: string;
  label: string;
  homeHref: string;
  isLatest: boolean;
  isCurrent: boolean;
};

export const VERSION_OPTIONS: VersionOption[] = IS_DEV_SITE
  ? []
  : versionSelectorOptions({
      versions: versionsConfig.versions,
      latest: versionsConfig.latest,
      currentVersion: SITE_VERSION || versionsConfig.latest || "",
    });
