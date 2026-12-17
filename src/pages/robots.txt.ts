import type { APIRoute } from "astro";
import { IS_DEV_SITE } from "../lib/channel";
import { SITE_ROOT_URL } from "../lib/site";

export const GET: APIRoute = () => {
  const lines = ["User-agent: *", "Allow: /"];
  if (!IS_DEV_SITE) {
    lines.push("", `Sitemap: ${SITE_ROOT_URL}/sitemap-index.xml`);
  }
  return new Response(`${lines.join("\n")}\n`, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
