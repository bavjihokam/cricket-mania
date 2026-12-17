import { requireUser } from "@/lib/auth";
import { getHydratedMatches, getAllTournaments, getUserReminderMatchIds } from "@/lib/db/queries";
import HomeLobbyClient from "@/components/home/HomeLobbyClient";
import { getServerLang } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export default async function MatchesPage() {
  const user = await requireUser();
  const [matches, tournaments, reminderMatchIds, { tx }] = await Promise.all([
    getHydratedMatches({ limit: 100 }),
    getAllTournaments(),
    getUserReminderMatchIds(user._id),
    getServerLang(),
  ]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-black text-[#071B2D]">
          {tx("All Cricket Matches", "सभी क्रिकेट मैच")}
        </h1>
        <p className="text-xs text-slate-500">
          {tx(
            "Filter live, upcoming, and completed fixtures across T20, ODI, and Test series.",
            "T20, ODI और टेस्ट सीरीज़ के लाइव, आने वाले और पूरे हुए मैच फ़िल्टर करें।"
          )}
        </p>
      </div>
      <HomeLobbyClient
        matches={matches}
        tournaments={tournaments}
        reminderMatchIds={reminderMatchIds}
        user={user}
        mode="matches"
      />
    </div>
  );
}
