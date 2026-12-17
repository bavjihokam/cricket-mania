import { sportsApiRequest } from "@/lib/sports/provider";
import { normalizeExternalPlayer } from "@/lib/sports/normalizer";

/**
 * Fetches match squad players from the configured external Sports Data API.
 */
export async function fetchMatchSquadFromSportsApi(externalMatchId) {
  if (!externalMatchId) {
    return { ok: false, unconfigured: false, players: [], error: "No external match ID" };
  }

  const res = await sportsApiRequest("match_squad", { id: externalMatchId });
  if (!res.ok) {
    return { ok: false, unconfigured: res.unconfigured, players: [], error: res.error };
  }

  const normalized = [];
  const teams = Array.isArray(res.data) ? res.data : [];
  for (const teamBlock of teams) {
    for (const rawPlayer of teamBlock.players || []) {
      normalized.push({
        ...normalizeExternalPlayer(rawPlayer),
        teamName: teamBlock.teamName || "",
      });
    }
  }

  return { ok: true, unconfigured: false, players: normalized };
}
