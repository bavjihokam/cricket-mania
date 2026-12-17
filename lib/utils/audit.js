import { getDb } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";

/**
 * Records an immutable audit trail entry for admin, scoring, wallet, and security actions.
 */
export async function logAuditEvent({
  actorId,
  actorUsername = "system",
  actorRole = "SYSTEM",
  action,
  entityType,
  entityId = null,
  reason = "",
  before = null,
  after = null,
  metadata = {},
  ip = "server",
}) {
  try {
    const db = await getDb();
    await db.collection(COLLECTIONS.AUDIT_LOGS).insertOne({
      actorId: actorId ? String(actorId) : "system",
      actorUsername,
      actorRole,
      action,
      entityType,
      entityId: entityId ? String(entityId) : null,
      reason: String(reason || "").trim(),
      before,
      after,
      metadata,
      ip,
      immutable: true,
      createdAt: new Date(),
    });
  } catch (err) {
    console.error("[CricketMania AuditLog Error]", err);
  }
}
