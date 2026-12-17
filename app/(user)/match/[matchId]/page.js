import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getMatchDetailBundle } from "@/lib/db/queries";
import { getAppSettings, isMatchDeadlinePassed } from "@/lib/utils/helpers";
import MatchDetailClient from "@/components/matches/MatchDetailClient";

export const dynamic = "force-dynamic";

export default async function MatchDetailPage({ params, searchParams }) {
  const user = await requireUser();
  const { matchId } = await params;
  const sp = await searchParams;
  const [bundle, settings] = await Promise.all([
    getMatchDetailBundle(matchId, user._id),
    getAppSettings(),
  ]);
  if (!bundle) notFound();

  const deadlinePassed = isMatchDeadlinePassed(bundle.match, settings.deadlineMinutesBeforeStart);
  return (
    <MatchDetailClient
      bundle={bundle}
      deadlinePassed={deadlinePassed}
      initialTab={sp?.tab || "contests"}
      autoJoinContestId={sp?.autoJoinContestId || null}
    />
  );
}
