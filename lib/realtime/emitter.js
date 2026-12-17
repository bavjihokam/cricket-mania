/**
 * Thin bridge to emit real-time Socket.IO events from Next.js Server Actions
 * and Route Handlers when running under the custom `server.js` runtime.
 * Safe no-op during static builds or standalone serverless execution.
 */
export function getIO() {
  return global.__cricketManiaIO || null;
}

export function emitMatchUpdate(matchId, payload) {
  const io = getIO();
  if (!io || !matchId) return;
  io.to(`match:${String(matchId)}`).emit("match:update", {
    matchId: String(matchId),
    ...payload,
    emittedAt: new Date().toISOString(),
  });
  io.to("admin:live").emit("admin:match-update", {
    matchId: String(matchId),
    ...payload,
    emittedAt: new Date().toISOString(),
  });
}

export function emitLeaderboardUpdate(contestId, payload) {
  const io = getIO();
  if (!io || !contestId) return;
  io.to(`contest:${String(contestId)}`).emit("leaderboard:update", {
    contestId: String(contestId),
    ...payload,
    emittedAt: new Date().toISOString(),
  });
}

export function emitUserNotification(userId, notification) {
  const io = getIO();
  if (!io || !userId) return;
  io.to(`user:${String(userId)}`).emit("notification:new", notification);
}

export function emitGroupMessage(groupId, message) {
  const io = getIO();
  if (!io || !groupId) return;
  io.to(`group:${String(groupId)}`).emit("group:message", {
    groupId: String(groupId),
    ...message,
  });
}
