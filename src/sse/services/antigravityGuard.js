import { detectFormatByEndpoint, FORMATS } from "open-sse/translator/formats.js";
import { detectFormat } from "open-sse/services/provider.js";
import { errorResponse } from "open-sse/utils/error.js";
import { HTTP_STATUS } from "open-sse/config/runtimeConfig.js";
import * as log from "../utils/logger.js";

/** Returns a 403 for non-native Antigravity calls, before credential selection. */
export function checkAntigravityGuard({ provider, body, request }) {
  if (provider !== "antigravity") return null;

  const isNativePayload = body?.userAgent === "antigravity"
    && typeof body.requestType === "string"
    && Array.isArray(body.request?.contents);
  if (isNativePayload && request?.url) {
    const format = detectFormatByEndpoint(new URL(request.url).pathname, body) ?? detectFormat(body);
    if (format === FORMATS.ANTIGRAVITY) return null;
  }

  log.warn("AUTH", "[antigravity] payload guard: request from non-IDE tool blocked");
  return errorResponse(HTTP_STATUS.FORBIDDEN, "Antigravity provider is reserved for the Antigravity IDE. Requests from other tools are not allowed.");
}
