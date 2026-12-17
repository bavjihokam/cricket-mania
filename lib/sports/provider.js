import { getDb } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";

/**
 * Server-side Sports Data Provider Adapter.
 * Resolves credentials strictly on the server from `.env.local` OR Admin `appSettings`
 * (never exposed to the browser). Supports CricketData.org / CricAPI v1 format.
 * Logs every request/failure to `sportsApiLogs`. Never fabricates live match data.
 */
export async function resolveSportsProviderConfig() {
  let baseUrl = (process.env.SPORTS_API_BASE_URL || "").trim();
  let apiKey = (process.env.SPORTS_API_KEY || "").trim();
  let source = baseUrl && apiKey ? "ENV" : "NONE";

  if (!baseUrl || !apiKey) {
    try {
      const db = await getDb();
      const settings = await db.collection(COLLECTIONS.APP_SETTINGS).findOne({ key: "global" });
      if (!baseUrl && settings?.sportsApiBaseUrl) baseUrl = String(settings.sportsApiBaseUrl).trim();
      if (!apiKey && settings?.sportsApiKey) apiKey = String(settings.sportsApiKey).trim();
      if (baseUrl && apiKey && source === "NONE") source = "ADMIN_SETTINGS";
    } catch {
      // Ignore DB lookup failures during build
    }
  }

  let providerLabel = "Unconfigured (Sample/Demo Mode)";
  if (baseUrl) {
    try {
      providerLabel = new URL(baseUrl).hostname;
    } catch {
      providerLabel = baseUrl;
    }
  }

  return {
    configured: Boolean(baseUrl && apiKey),
    baseUrl: baseUrl ? baseUrl.replace(/\/+$/, "") : null,
    apiKey: apiKey || null,
    source,
    providerLabel,
  };
}

export function getSportsProviderStatus() {
  const baseUrl = (process.env.SPORTS_API_BASE_URL || "").trim();
  const apiKey = (process.env.SPORTS_API_KEY || "").trim();
  return {
    configured: Boolean(baseUrl && apiKey),
    baseUrl: baseUrl ? baseUrl.replace(/\/+$/, "") : null,
    providerLabel: baseUrl ? new URL(baseUrl).hostname : "Unconfigured (Demo/Sample Mode)",
  };
}

export async function sportsApiRequest(endpoint, queryParams = {}) {
  const status = await resolveSportsProviderConfig();
  const db = await getDb();
  const startedAt = Date.now();

  if (!status.configured) {
    const logDoc = {
      endpoint,
      status: "UNCONFIGURED",
      httpStatus: null,
      latencyMs: 0,
      errorMessage: "SPORTS_API_BASE_URL or SPORTS_API_KEY not configured",
      createdAt: new Date(),
    };
    await db.collection(COLLECTIONS.SPORTS_API_LOGS).insertOne(logDoc);
    return {
      ok: false,
      unconfigured: true,
      data: null,
      error:
        "Sports API is not configured. Add a free CricketData.org (CricAPI) key in Admin Settings or .env.local to sync real fixtures.",
    };
  }

  try {
    const url = new URL(`${status.baseUrl}/${endpoint.replace(/^\/+/, "")}`);
    url.searchParams.set("apikey", status.apiKey);
    for (const [k, v] of Object.entries(queryParams)) {
      if (v !== undefined && v !== null && v !== "") {
        url.searchParams.set(k, String(v));
      }
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    const res = await fetch(url.toString(), {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: controller.signal,
    });
    clearTimeout(timeout);

    const latencyMs = Date.now() - startedAt;
    const json = await res.json().catch(() => null);

    const ok = res.ok && json && json.status !== "failure";
    await db.collection(COLLECTIONS.SPORTS_API_LOGS).insertOne({
      endpoint,
      status: ok ? "SUCCESS" : "ERROR",
      httpStatus: res.status,
      latencyMs,
      errorMessage: ok ? null : json?.reason || json?.message || `HTTP ${res.status}`,
      recordsCount: Array.isArray(json?.data) ? json.data.length : json?.data ? 1 : 0,
      hitsToday: json?.info?.hitsToday ?? null,
      hitsLimit: json?.info?.hitsLimit ?? null,
      createdAt: new Date(),
    });

    if (!ok) {
      return {
        ok: false,
        unconfigured: false,
        data: null,
        error: json?.reason || json?.message || `Sports API returned HTTP ${res.status}`,
      };
    }

    return { ok: true, unconfigured: false, data: json.data, info: json.info || null, raw: json };
  } catch (err) {
    const latencyMs = Date.now() - startedAt;
    await db.collection(COLLECTIONS.SPORTS_API_LOGS).insertOne({
      endpoint,
      status: "ERROR",
      httpStatus: null,
      latencyMs,
      errorMessage: err?.message || "Network error",
      createdAt: new Date(),
    });
    return {
      ok: false,
      unconfigured: false,
      data: null,
      error: err?.message || "Failed to reach Sports API",
    };
  }
}
