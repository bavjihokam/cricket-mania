import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getMatchDetailBundle } from "@/lib/db/queries";
import { getAppSettings, isMatchDeadlinePassed } from "@/lib/utils/helpers";
import TeamBuilderClient from "@/components/teams/TeamBuilderClient";

export const dynamic = "force-dynamic";

export default async function CreateTeamPage({ params, searchParams }) {
  const user = await requireUser();
  const { matchId } = await params;
  const sp = await searchParams;
  const editTeamId = sp?.teamId || null;
  const autoJoinContestId = sp?.autoJoinContestId || null;
  const fixUnannounced = sp?.fixUnannounced === "1";

  const [bundle, settings] = await Promise.all([
    getMatchDetailBundle(matchId, user._id),
    getAppSettings(),
  ]);
  if (!bundle) notFound();

  const existingTeam = editTeamId
    ? bundle.userTeams.find((t) => t._id === editTeamId) || null
    : null;
  const autoJoinContest = autoJoinContestId
    ? bundle.contests.find((c) => c._id === autoJoinContestId) || null
    : null;

  const inningsMode =
    sp?.inningsMode === "SECOND_INNINGS" ||
    existingTeam?.inningsMode === "SECOND_INNINGS" ||
    autoJoinContest?.inningsMode === "SECOND_INNINGS"
      ? "SECOND_INNINGS"
      : "FULL_MATCH";

  const secondInningsOpen =
    inningsMode === "SECOND_INNINGS" &&
    bundle.match.status !== "COMPLETED" &&
    !bundle.match.isFinalized;

  const deadlinePassed = secondInningsOpen
    ? false
    : isMatchDeadlinePassed(bundle.match, settings.deadlineMinutesBeforeStart);

  return (
    <TeamBuilderClient
      match={bundle.match}
      players={bundle.players}
      teamRules={settings.teamRules}
      existingTeam={existingTeam}
      nextTeamNumber={bundle.userTeams.length + 1}
      deadlinePassed={deadlinePassed}
      autoJoinContest={autoJoinContest}
      inningsMode={inningsMode}
      fixUnannounced={fixUnannounced}
    />
  );
}
