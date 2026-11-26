/**
 * Per-account "model not supported" list for token-swap.
 *
 * Antigravity accounts on different tiers expose different models (e.g. a Pro
 * account may lack gemini-4-carbon-*). When upstream answers 404 for a model,
 * token-swap records it on the connection as
 *   unsupportedModels: { [model]: { since: ISO, until: ISO } }
 * and skips that account for that model until the entry expires. Expiry
 * matters because Google rolls models out per account gradually.
 *
 * Pure helpers, shared by the MITM process (CJS) and the dashboard.
 */

const UNSUPPORTED_MODEL_TTL_MS = 24 * 60 * 60 * 1000;

function isEntryActive(entry, now) {
  const until = new Date(entry?.until).getTime();
  return Number.isFinite(until) && until > now;
}

function isModelUnsupported(connection, model, now = Date.now()) {
  if (!model) return false;
  return isEntryActive(connection?.unsupportedModels?.[model], now);
}

function getActiveUnsupportedModels(unsupportedModels, now = Date.now()) {
  if (!unsupportedModels || typeof unsupportedModels !== "object") return [];
  return Object.entries(unsupportedModels)
    .filter(([, entry]) => isEntryActive(entry, now))
    .map(([model, entry]) => ({ model, since: entry.since, until: entry.until }))
    .sort((a, b) => a.model.localeCompare(b.model));
}

/** Return a new map with `model` marked for the TTL; expired entries are dropped. */
function markUnsupported(unsupportedModels, model, now = Date.now()) {
  const next = {};
  for (const { model: key, since, until } of getActiveUnsupportedModels(unsupportedModels, now)) {
    next[key] = { since, until };
  }
  next[model] = {
    since: new Date(now).toISOString(),
    until: new Date(now + UNSUPPORTED_MODEL_TTL_MS).toISOString(),
  };
  return next;
}

/** Remove `models` from the map. `map` is null when nothing is left. */
function removeModels(unsupportedModels, models) {
  if (!unsupportedModels || typeof unsupportedModels !== "object") {
    return { changed: false, map: null };
  }
  const next = { ...unsupportedModels };
  let changed = false;
  for (const model of models) {
    if (model in next) {
      delete next[model];
      changed = true;
    }
  }
  if (!changed) return { changed: false, map: unsupportedModels };
  return { changed: true, map: Object.keys(next).length > 0 ? next : null };
}

module.exports = {
  UNSUPPORTED_MODEL_TTL_MS,
  getActiveUnsupportedModels,
  isModelUnsupported,
  markUnsupported,
  removeModels,
};
