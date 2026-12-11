// Ensure proxyFetch is loaded to patch globalThis.fetch
import "open-sse/index.js";

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { getProviderConnectionById, updateProviderConnection } from "@/lib/localDb";
import { inferAntigravityAccountType, normalizeAntigravityAccountType } from "@/lib/antigravity/accountType";
import { removeModels } from "@/mitm/unsupportedModels";
import { getUsageForProvider } from "open-sse/services/usage.js";
import { isUnrecoverableRefreshError } from "open-sse/services/tokenRefresh.js";
import { getExecutor } from "open-sse/executors/index.js";
import { resolveConnectionProxyConfig } from "@/lib/network/connectionProxy";
import { USAGE_APIKEY_PROVIDERS } from "@/shared/constants/providers";
import { isLeaseConnection } from "open-sse/services/minimaxCodeLease.js";

// Detect auth-expired messages returned by usage providers instead of throwing
const AUTH_EXPIRED_PATTERNS = ["expired", "authentication", "unauthorized", "401", "re-authorize"];
function isAuthExpiredMessage(usage) {
  if (!usage?.message) return false;
  const msg = usage.message.toLowerCase();
  return AUTH_EXPIRED_PATTERNS.some((p) => msg.includes(p));
}

function clampPercentage(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function getRemainingPercentage(quota) {
  const direct = clampPercentage(quota?.remainingPercentage);
  if (direct != null) return direct;

  const total = typeof quota?.total === "number" ? quota.total : null;
  const used = typeof quota?.used === "number" ? quota.used : null;
  if (total == null || total <= 0 || used == null) return null;

  return clampPercentage(((total - used) / total) * 100);
}

function buildModelQuotaStatus(usage) {
  if (!usage?.quotas || typeof usage.quotas !== "object") return null;

  const status = {};

  for (const [modelKey, quota] of Object.entries(usage.quotas)) {
    if (!quota || typeof quota !== "object") continue;

    const remainingPercentage = getRemainingPercentage(quota);
    status[modelKey] = {
      displayName: quota.displayName || modelKey,
      resetAt: quota.resetAt || null,
      remainingPercentage,
      exhausted: remainingPercentage === 0,
    };
  }

  return Object.keys(status).length > 0 ? status : null;
}

function shouldUseAntigravityLocalFallback(usage) {
  if (!usage || typeof usage !== "object") return true;
  if (usage.quotas && Object.keys(usage.quotas).length > 0) return false;
  return true;
}

function readAntigravityLocalQuota(connection) {
  const email = connection?.email ? String(connection.email).trim().toLowerCase() : "";
  if (!email) return null;

  const accountsDir = path.join(os.homedir(), ".antigravity_tools", "accounts");
  if (!fs.existsSync(accountsDir)) return null;

  const files = fs.readdirSync(accountsDir).filter((file) => file.endsWith(".json"));
  for (const file of files) {
    try {
      const filePath = path.join(accountsDir, file);
      const raw = JSON.parse(fs.readFileSync(filePath, "utf8"));
      if (String(raw?.email || "").trim().toLowerCase() !== email) continue;

      const quotaModels = Array.isArray(raw?.quota?.models) ? raw.quota.models : [];
      const quotas = {};

      quotaModels.forEach((model) => {
        const remainingPercentage = typeof model?.percentage === "number" ? model.percentage : null;
        if (!model?.name || remainingPercentage == null) return;

        const total = 1000;
        const used = total - Math.round((total * remainingPercentage) / 100);

        quotas[model.name] = {
          used,
          total,
          resetAt: model.reset_time || null,
          remainingPercentage,
          unlimited: false,
          displayName: model.display_name || model.name,
        };
      });

      const snapshotDate = new Date(Number(raw?.quota?.last_updated) * 1000);
      return {
        cachedAccountType: normalizeAntigravityAccountType(raw?.quota?.subscription_tier),
        quotas,
        quotaSnapshotAt: snapshotDate.getTime() > 0 ? snapshotDate.toISOString() : null,
        source: "local-agt",
      };
    } catch {
      // Ignore malformed local files and continue scanning.
    }
  }

  return null;
}

/**
 * Refresh credentials using executor and update database
 * @param {boolean} force - Skip needsRefresh check and always attempt refresh
 * @returns Promise<{ connection, refreshed: boolean }>
 */
export async function refreshAndUpdateCredentials(connection, force = false, proxyOptions = null) {
  // Re-read latest tokens: OpenAI rotates the refresh token on every refresh, and
  // refreshing with a stale snapshot (reuse) revokes the whole session → account logout.
  const latest = connection.id ? await getProviderConnectionById(connection.id) : null;
  if (latest) connection = latest;

  const executor = getExecutor(connection.provider);

  // Build credentials object from connection
  const credentials = {
    accessToken: connection.accessToken,
    refreshToken: connection.refreshToken,
    idToken: connection.idToken,
    expiresAt: connection.expiresAt || connection.tokenExpiresAt,
    lastRefreshAt: connection.lastRefreshAt,
    connectionId: connection.id,
    providerSpecificData: connection.providerSpecificData,
    // For GitHub
    copilotToken: connection.providerSpecificData?.copilotToken,
    copilotTokenExpiresAt: connection.providerSpecificData?.copilotTokenExpiresAt,
  };

  // Check if refresh is needed (skip when force=true)
  const needsRefresh = force || executor.needsRefresh(credentials);

  if (!needsRefresh) {
    return { connection, refreshed: false };
  }

  // Use executor's refreshCredentials method (with optional proxy)
  const refreshResult = await executor.refreshCredentials(credentials, console, proxyOptions);

  // Refresh token reused/invalidated — token family is revoked; do not continue with the dead token.
  if (refreshResult && isUnrecoverableRefreshError(refreshResult)) {
    throw new Error("Refresh token invalid or reused. Please re-authorize the connection.");
  }

  if (!refreshResult) {
    // Refresh failed but we still have an accessToken — try with existing token
    if (connection.accessToken) {
      return { connection, refreshed: false };
    }
    throw new Error("Failed to refresh credentials. Please re-authorize the connection.");
  }

  // Build update object
  const now = new Date().toISOString();
  const updateData = {
    updatedAt: now,
  };

  // Update accessToken if present
  if (refreshResult.accessToken) {
    updateData.accessToken = refreshResult.accessToken;
  }

  // Update refreshToken if present
  if (refreshResult.refreshToken) {
    updateData.refreshToken = refreshResult.refreshToken;
  }

  if (refreshResult.idToken) {
    updateData.idToken = refreshResult.idToken;
  }

  if (refreshResult.lastRefreshAt) {
    updateData.lastRefreshAt = refreshResult.lastRefreshAt;
  }

  // Update token expiry
  if (refreshResult.expiresIn) {
    updateData.expiresAt = new Date(Date.now() + refreshResult.expiresIn * 1000).toISOString();
    updateData.expiresIn = refreshResult.expiresIn;
  } else if (refreshResult.expiresAt) {
    updateData.expiresAt = refreshResult.expiresAt;
  }

  // Handle provider-specific data (copilotToken for GitHub, etc.)
  const providerSpecificUpdates = {
    ...(refreshResult.providerSpecificData || {}),
    ...(refreshResult.copilotToken ? { copilotToken: refreshResult.copilotToken } : {}),
    ...(refreshResult.copilotTokenExpiresAt ? { copilotTokenExpiresAt: refreshResult.copilotTokenExpiresAt } : {}),
  };
  if (Object.keys(providerSpecificUpdates).length > 0) {
    updateData.providerSpecificData = {
      ...(connection.providerSpecificData || {}),
      ...providerSpecificUpdates,
    };
  }

  // Update database
  await updateProviderConnection(connection.id, updateData);

  // Return updated connection
  const updatedConnection = {
    ...connection,
    ...updateData,
    providerSpecificData: updateData.providerSpecificData || connection.providerSpecificData,
  };

  return {
    connection: updatedConnection,
    refreshed: true,
  };
}

/**
 * GET /api/usage/[connectionId] - Get usage data for a specific connection
 */
export async function GET(request, { params }) {
  let connection;
  try {
    const { connectionId } = await params;
    const force = new URL(request.url).searchParams.get("force") === "1";


    // Get connection from database
    connection = await getProviderConnectionById(connectionId);
    if (!connection) {
      return Response.json({ error: "Connection not found" }, { status: 404 });
    }

    // Allow OAuth connections, plus whitelisted apikey providers (glm/minimax/kiro/...)
    // Kiro's headless api-key flow persists authType "api_key" (underscore) while
    // generic apikey providers persist "apikey" — accept both spellings here.
    const isOAuth = connection.authType === "oauth";
    const isApikeyAuth =
      connection.authType === "apikey" || connection.authType === "api_key";
    const isApikeyEligible =
      isApikeyAuth && USAGE_APIKEY_PROVIDERS.includes(connection.provider);
    // Lease connections borrow the desktop app's token inside the usage handler.
    const isLease = isLeaseConnection(connection);

    if (!isOAuth && !isApikeyEligible && !isLease) {
      return Response.json({ message: "Usage not available for this connection" });
    }

    // Resolve connection proxy config; force strictProxy=false so quota/refresh fall back to direct on failure
    const proxyConfig = await resolveConnectionProxyConfig(connection.providerSpecificData);
    const proxyOptions = {
      connectionProxyEnabled: proxyConfig.connectionProxyEnabled === true,
      connectionProxyUrl: proxyConfig.connectionProxyUrl || "",
      connectionNoProxy: proxyConfig.connectionNoProxy || "",
      vercelRelayUrl: proxyConfig.vercelRelayUrl || "",
      strictProxy: false,
    };

    // Refresh credentials only for OAuth connections (apikey has no token refresh)
    if (isOAuth) {
      try {
        const result = await refreshAndUpdateCredentials(connection, false, proxyOptions);
        connection = result.connection;
      } catch (refreshError) {
        console.error("[Usage API] Credential refresh failed:", refreshError);
        return Response.json({
          error: `Credential refresh failed: ${refreshError.message}`
        }, { status: 401 });
      }
    }

    // Fetch usage from provider API
    let usage = await getUsageForProvider(connection, proxyOptions, { force });

    // If provider returned an auth-expired message instead of throwing,
    // force-refresh token and retry once (OAuth only)
    if (isOAuth && isAuthExpiredMessage(usage) && connection.refreshToken) {
      try {
        const retryResult = await refreshAndUpdateCredentials(connection, true, proxyOptions);
        connection = retryResult.connection;
        usage = await getUsageForProvider(connection, proxyOptions, { force });
      } catch (retryError) {
        console.warn(`[Usage] ${connection.provider}: force refresh failed: ${retryError.message}`);
      }
    }

    if (connection.provider === "antigravity") {
      const accountType = inferAntigravityAccountType(usage);
      const ineligibleTiers = usage?.subscriptionInfo?.ineligibleTiers;
      const accountVerificationRequired = !accountType && Array.isArray(ineligibleTiers) &&
        ineligibleTiers.some((tier) => tier?.reasonCode === "VALIDATION_REQUIRED");

      if (shouldUseAntigravityLocalFallback(usage)) {
        const fallbackUsage = readAntigravityLocalQuota(connection);
        if (fallbackUsage) {
          usage = { ...usage, ...fallbackUsage, message: usage?.message || null };
        }
      }

      usage = { ...usage, accountType, accountVerificationRequired };
      const modelQuotaStatus = buildModelQuotaStatus(usage);
      const updates = {};

      if (accountType && accountType !== connection.accountType) {
        updates.accountType = accountType;
      }

      if (modelQuotaStatus) {
        updates.modelQuotaStatus = modelQuotaStatus;
        // Quota listing a model proves the account can use it: drop token-swap 404 marks.
        const unsupported = removeModels(connection.unsupportedModels, Object.keys(modelQuotaStatus));
        if (unsupported.changed) updates.unsupportedModels = unsupported.map ?? undefined;
      }

      if (Object.keys(updates).length > 0) {
        await updateProviderConnection(connection.id, updates);
      }
    }

    return Response.json(usage);
  } catch (error) {
    const provider = connection?.provider ?? "unknown";
    console.warn(`[Usage] ${provider}: ${error.message}`);
    return Response.json({ error: error.message }, { status: 500 });
  }
}
