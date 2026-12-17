"use server";

import { revalidatePath } from "next/cache";
import { getDb, toObjectId } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { assertServerActionUser, assertServerActionAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { generateCode } from "@/lib/utils/helpers";
import { checkRateLimit } from "@/lib/utils/rate-limit";
import { emitUserNotification } from "@/lib/realtime/emitter";
import { logAuditEvent } from "@/lib/utils/audit";

const VALID_CATEGORIES = [
  "DEPOSIT_UPI",
  "WITHDRAWAL",
  "KYC",
  "POINTS_SCORING",
  "CONTEST",
  "ACCOUNT",
];

export async function createSupportTicketAction({
  category = "DEPOSIT_UPI",
  subject,
  reference = "",
  message,
}) {
  try {
    const user = await assertServerActionUser();
    const rl = checkRateLimit(`support:${user._id}`, 8, 10 * 60_000);
    if (!rl.allowed) return { ok: false, error: "Please wait before raising another ticket." };

    const cleanSubject = String(subject || "").trim();
    const cleanMsg = String(message || "").trim();
    if (cleanSubject.length < 4 || cleanSubject.length > 100) {
      return { ok: false, error: "Subject must be 4–100 characters." };
    }
    if (cleanMsg.length < 10 || cleanMsg.length > 1000) {
      return { ok: false, error: "Describe your issue in 10–1000 characters." };
    }

    const db = await getDb();
    const uid = toObjectId(user._id);
    const now = new Date();
    const ticketNo = generateCode("TKT", 6);

    await db.collection(COLLECTIONS.SUPPORT_TICKETS).insertOne({
      ticketNo,
      userId: uid,
      username: user.username,
      displayName: user.displayName,
      email: user.email,
      category: VALID_CATEGORIES.includes(category) ? category : "ACCOUNT",
      subject: cleanSubject,
      reference: String(reference || "").trim().slice(0, 60),
      status: "OPEN",
      messages: [
        {
          sender: "USER",
          senderName: user.displayName || user.username,
          text: cleanMsg,
          createdAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    });

    revalidatePath("/support");
    revalidatePath("/admin/support");
    return { ok: true, ticketNo, message: `Support Ticket ${ticketNo} raised! Our team will respond shortly.` };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to submit ticket." };
  }
}

export async function replySupportTicketAction({ ticketId, message }) {
  try {
    const user = await assertServerActionUser();
    const cleanMsg = String(message || "").trim();
    if (cleanMsg.length < 2 || cleanMsg.length > 800) {
      return { ok: false, error: "Reply must be 2–800 characters." };
    }

    const db = await getDb();
    const tid = toObjectId(ticketId);
    const uid = toObjectId(user._id);
    if (!tid) return { ok: false, error: "Invalid ticket ID." };

    const now = new Date();
    const res = await db.collection(COLLECTIONS.SUPPORT_TICKETS).updateOne(
      { _id: tid, userId: uid },
      {
        $push: {
          messages: {
            sender: "USER",
            senderName: user.displayName || user.username,
            text: cleanMsg,
            createdAt: now,
          },
        },
        $set: { status: "OPEN", updatedAt: now },
      }
    );
    if (!res.matchedCount) return { ok: false, error: "Ticket not found." };

    revalidatePath("/support");
    revalidatePath("/admin/support");
    return { ok: true, message: "Reply sent to support team." };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to send reply." };
  }
}

export async function adminReplySupportTicketAction({ ticketId, message, status = "IN_PROGRESS" }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.USERS_VIEW);
    const cleanMsg = String(message || "").trim();
    if (cleanMsg.length < 2 || cleanMsg.length > 1000) {
      return { ok: false, error: "Admin reply must be 2–1000 characters." };
    }
    const nextStatus = ["OPEN", "IN_PROGRESS", "RESOLVED"].includes(status) ? status : "IN_PROGRESS";

    const db = await getDb();
    const tid = toObjectId(ticketId);
    if (!tid) return { ok: false, error: "Invalid ticket ID." };

    const now = new Date();
    const updated = await db.collection(COLLECTIONS.SUPPORT_TICKETS).findOneAndUpdate(
      { _id: tid },
      {
        $push: {
          messages: {
            sender: "ADMIN",
            senderName: `Support (@${admin.username})`,
            text: cleanMsg,
            createdAt: now,
          },
        },
        $set: { status: nextStatus, handledBy: admin.username, updatedAt: now },
      },
      { returnDocument: "after" }
    );
    if (!updated) return { ok: false, error: "Ticket not found." };

    const notif = {
      userId: updated.userId,
      category: "SUPPORT",
      title: `Support Reply on ${updated.ticketNo} (${nextStatus})`,
      message: cleanMsg.slice(0, 140),
      link: "/support",
      isRead: false,
      createdAt: now,
    };
    await db.collection(COLLECTIONS.NOTIFICATIONS).insertOne(notif);
    emitUserNotification(updated.userId.toString(), notif);

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "SUPPORT_TICKET_REPLIED",
      entityType: "supportTicket",
      entityId: updated.ticketNo,
      reason: `Status -> ${nextStatus}`,
    });

    revalidatePath("/admin/support");
    revalidatePath("/support");
    return { ok: true, message: `Replied & marked ${updated.ticketNo} as ${nextStatus}.` };
  } catch (err) {
    return { ok: false, error: err?.message || "Admin reply failed." };
  }
}
