import { detectFormatByEndpoint, FORMATS } from "open-sse/translator/formats.js";
import { detectFormat } from "open-sse/services/provider.js";
import { errorResponse } from "open-sse/utils/error.js";
import { HTTP_STATUS } from "open-sse/config/runtimeConfig.js";
import * as log from "../utils/logger.js";

export const ANTIGRAVITY_CLIENT_ONLY_MESSAGE =
  "Antigravity provider is reserved for Antigravity clients (app, IDE, CLI). Requests from other tools are not allowed.";

/**
 * Always-on guard, called before credential selection. Antigravity clients
 * (app, IDE, `agy` CLI) reach 9router through the MITM with their native body,
 * which the pipeline detects as the `antigravity` source format. Any other
 * format, or a caller without a body (image, search, translator), gets a 403.
 */
export function checkAntigravityGuard({ provider, body, request }) {
  if (provider !== "antigravity") return null;

  const pathname = request?.url ? new URL(request.url).pathname : "";
  const format = body ? detectFormatByEndpoint(pathname, body) ?? detectFormat(body) : null;
  if (format === FORMATS.ANTIGRAVITY) return null;

  log.warn("AUTH", `[antigravity] blocked request from non-Antigravity client (format=${format || "none"})`);
  return errorResponse(HTTP_STATUS.FORBIDDEN, ANTIGRAVITY_CLIENT_ONLY_MESSAGE);
}
