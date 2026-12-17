"use server";

import { revalidatePath } from "next/cache";
import { getDb, toObjectId } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { assertServerActionUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/utils/rate-limit";

export async function createFeedPostAction({
  postType = "POST",
  content,
  matchTag = "",
  pollQuestion = "",
  pollOptions = [],
}) {
  try {
    const user = await assertServerActionUser();
    const rl = checkRateLimit(`feed:${user._id}`, 12, 10 * 60_000);
    if (!rl.allowed) return { ok: false, error: "Please wait before posting again." };

    const cleanText = String(content || "").trim();
    const isPoll = postType === "POLL";
    const cleanQuestion = String(pollQuestion || cleanText).trim();
    const cleanOptions = (pollOptions || [])
      .map((o) => String(o || "").trim().slice(0, 60))
      .filter(Boolean)
      .slice(0, 4);

    if (isPoll) {
      if (cleanQuestion.length < 5) return { ok: false, error: "Enter a poll question (min 5 chars)." };
      if (cleanOptions.length < 2) return { ok: false, error: "Add at least 2 poll options." };
    } else {
      if (cleanText.length < 4 || cleanText.length > 500) {
        return { ok: false, error: "Post text must be 4–500 characters." };
      }
    }

    const db = await getDb();
    const now = new Date();
    await db.collection(COLLECTIONS.SOCIAL_POSTS).insertOne({
      userId: toObjectId(user._id),
      username: user.username,
      displayName: user.displayName,
      avatarColor: user.profile?.avatarColor || "#00B86B",
      postType: isPoll ? "POLL" : "POST",
      matchTag: String(matchTag || "").trim().slice(0, 50),
      content: cleanText.slice(0, 500),
      poll: isPoll
        ? {
            question: cleanQuestion.slice(0, 140),
            options: cleanOptions.map((label, idx) => ({ id: `opt_${idx}`, label, votes: 0 })),
            voters: [],
          }
        : null,
      likedBy: [],
      comments: [],
      createdAt: now,
      updatedAt: now,
    });

    revalidatePath("/feed");
    return { ok: true, message: isPoll ? "Match Poll published to Feed!" : "Post shared on Cricket Mania Feed!" };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to publish post." };
  }
}

export async function votePollAction({ postId, optionId }) {
  try {
    const user = await assertServerActionUser();
    const db = await getDb();
    const pid = toObjectId(postId);
    if (!pid) return { ok: false, error: "Invalid poll ID." };

    const post = await db.collection(COLLECTIONS.SOCIAL_POSTS).findOne({ _id: pid, postType: "POLL" });
    if (!post?.poll) return { ok: false, error: "Poll not found." };
    if ((post.poll.voters || []).includes(user._id)) {
      return { ok: false, error: "You have already voted in this poll." };
    }

    const res = await db.collection(COLLECTIONS.SOCIAL_POSTS).updateOne(
      { _id: pid, "poll.voters": { $ne: user._id }, "poll.options.id": optionId },
      {
        $inc: { "poll.options.$.votes": 1 },
        $addToSet: { "poll.voters": user._id },
        $set: { updatedAt: new Date() },
      }
    );
    if (!res.modifiedCount) return { ok: false, error: "Already voted or invalid option." };

    revalidatePath("/feed");
    return { ok: true, message: "Vote recorded!" };
  } catch (err) {
    return { ok: false, error: err?.message || "Vote failed." };
  }
}

export async function toggleLikePostAction({ postId }) {
  try {
    const user = await assertServerActionUser();
    const db = await getDb();
    const pid = toObjectId(postId);
    if (!pid) return { ok: false, error: "Invalid post ID." };

    const post = await db.collection(COLLECTIONS.SOCIAL_POSTS).findOne({ _id: pid });
    if (!post) return { ok: false, error: "Post not found." };

    const already = (post.likedBy || []).includes(user._id);
    await db.collection(COLLECTIONS.SOCIAL_POSTS).updateOne(
      { _id: pid },
      already
        ? { $pull: { likedBy: user._id }, $set: { updatedAt: new Date() } }
        : { $addToSet: { likedBy: user._id }, $set: { updatedAt: new Date() } }
    );

    revalidatePath("/feed");
    return { ok: true, liked: !already };
  } catch (err) {
    return { ok: false, error: err?.message || "Like failed." };
  }
}

export async function commentPostAction({ postId, text }) {
  try {
    const user = await assertServerActionUser();
    const clean = String(text || "").trim();
    if (clean.length < 1 || clean.length > 260) {
      return { ok: false, error: "Comment must be 1–260 characters." };
    }

    const db = await getDb();
    const pid = toObjectId(postId);
    if (!pid) return { ok: false, error: "Invalid post ID." };

    await db.collection(COLLECTIONS.SOCIAL_POSTS).updateOne(
      { _id: pid },
      {
        $push: {
          comments: {
            id: `${Date.now()}`,
            userId: user._id,
            username: user.username,
            displayName: user.displayName,
            text: clean,
            createdAt: new Date(),
          },
        },
        $set: { updatedAt: new Date() },
      }
    );

    revalidatePath("/feed");
    return { ok: true, message: "Comment added!" };
  } catch (err) {
    return { ok: false, error: err?.message || "Comment failed." };
  }
}
