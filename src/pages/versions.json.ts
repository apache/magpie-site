import type { APIRoute } from "astro";
import { IS_DEV_SITE } from "../lib/channel";
import versionsConfig from "../data/versions.json";
import { versionsPayload } from "../../scripts/versions.mjs";

export const GET: APIRoute = () => {
  const payload = IS_DEV_SITE
    ? { latest: null, versions: [] }
    : versionsPayload(versionsConfig);
  return new Response(`${JSON.stringify(payload, null, 2)}\n`, {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
};
