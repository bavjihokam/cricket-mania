"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import PitchPreviewModal from "@/components/teams/PitchPreviewModal";
import GreenPitchTeamCard from "@/components/teams/GreenPitchTeamCard";
import BackupsModal from "@/components/teams/BackupsModal";
import EmptyState from "@/components/common/EmptyState";
import { cloneFantasyTeamAction, deleteFantasyTeamAction } from "@/app/actions/teams";
import { useUIStore } from "@/stores/useUIStore";
import { useLang } from "@/components/common/LangProvider";
import { Users } from "lucide-react";

export default function MyTeamsClient({ teams }) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const { isHi, tx, translateStatus } = useLang();
  const [preview, setPreview] = useState(null);
  const [backupsTeam, setBackupsTeam] = useState(null);

  async function onClone(id) {
    const res = await cloneFantasyTeamAction(id);
    addToast(
      res.ok
        ? isHi
          ? "टीम सफलतापूर्वक क्लोन हो गई!"
          : res.message
        : res.error || tx("Failed to clone team.", "टीम क्लोन नहीं हो सकी।"),
      res.ok ? "success" : "error"
    );
    if (res.ok) router.refresh();
  }

  async function onDelete(id) {
    const res = await deleteFantasyTeamAction(id);
    addToast(
      res.ok
        ? isHi
          ? "फ़ैंटेसी टीम हटा दी गई।"
          : res.message
        : res.error || tx("Failed to delete team.", "टीम हटाई नहीं जा सकी।"),
      res.ok ? "success" : "error"
    );
    if (res.ok) router.refresh();
  }

  if (!teams?.length) {
    return (
      <EmptyState
        icon={Users}
        title={tx("No Fantasy Teams Yet", "अभी कोई फ़ैंटेसी टीम नहीं है")}
        description={tx(
          "Pick an upcoming cricket match and build your 11-player Fantasy XI.",
          "कोई भी आने वाला क्रिकेट मैच चुनें और अपनी 11 खिलाड़ियों की फ़ैंटेसी XI बनाएं।"
        )}
        actionHref="/home"
        actionLabel={tx("Browse Matches", "मैच देखें")}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {teams.map((t) => {
          const editable =
            t.match?.status === "UPCOMING" &&
            (!t.match?.deadlineAt || new Date(t.match.deadlineAt).getTime() > Date.now());
          return (
            <GreenPitchTeamCard
              key={t._id}
              team={t}
              players={t.players}
              team1Short={t.match?.team1Short || "T1"}
              team2Short={t.match?.team2Short || "T2"}
              matchLabel={`${t.match?.team1Short || ""} ${tx("vs", "बनाम")} ${t.match?.team2Short || ""} • ${translateStatus(t.match?.status)}`}
              editable={editable}
              onPreview={() => setPreview(t)}
              onClone={() => onClone(t._id)}
              onDelete={() => onDelete(t._id)}
              onEditBackups={() => setBackupsTeam(t)}
            />
          );
        })}
      </div>

      <PitchPreviewModal
        open={Boolean(preview)}
        onClose={() => setPreview(null)}
        players={preview?.players || []}
        captainId={preview?.captainId}
        viceCaptainId={preview?.viceCaptainId}
        teamName={preview?.teamName}
        team1Short={preview?.match?.team1Short}
        team2Short={preview?.match?.team2Short}
        creditsUsed={preview?.creditsUsed || 0}
      />

      <BackupsModal
        open={Boolean(backupsTeam)}
        onClose={() => setBackupsTeam(null)}
        team={backupsTeam}
        allMatchPlayers={backupsTeam?.matchSquadPlayers || []}
      />
    </div>
  );
}
