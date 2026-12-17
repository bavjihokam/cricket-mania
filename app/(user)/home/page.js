import { requireUser } from "@/lib/auth";
import {
  getHydratedMatches,
  getAllTournaments,
  getUserActiveMatchesStrip,
  getUserReminderMatchIds,
} from "@/lib/db/queries";
import HomeLobbyClient from "@/components/home/HomeLobbyClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await requireUser();
  const [matches, tournaments, myActiveMatches, reminderMatchIds] = await Promise.all([
    getHydratedMatches({ limit: 50 }),
    getAllTournaments(),
    getUserActiveMatchesStrip(user._id),
    getUserReminderMatchIds(user._id),
  ]);

  return (
    <HomeLobbyClient
      matches={matches}
      tournaments={tournaments}
      myActiveMatches={myActiveMatches}
      reminderMatchIds={reminderMatchIds}
      user={user}
      mode="home"
    />
  );
}
