import { NextResponse } from "next/server";
import { getDb, toObjectId, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { getCurrentUser } from "@/lib/auth";

export async function GET(_request, { params }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }
    const { matchId } = await params;
    const mid = toObjectId(matchId);
    if (!mid) {
      return NextResponse.json({ ok: false, error: "Invalid matchId" }, { status: 400 });
    }

    const db = await getDb();
    const [match, playerPoints] = await Promise.all([
      db.collection(COLLECTIONS.MATCHES).findOne({ _id: mid }),
      db
        .collection(COLLECTIONS.PLAYER_POINTS)
        .find({ matchId: mid })
        .sort({ totalPoints: -1 })
        .toArray(),
    ]);

    if (!match) {
      return NextResponse.json({ ok: false, error: "Match not found" }, { status: 404 });
    }

    return NextResponse.json({
      ok: true,
      match: serializeDoc(match),
      playerPoints: serializeDoc(playerPoints),
    });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err?.message || "Error" }, { status: 500 });
  }
}
