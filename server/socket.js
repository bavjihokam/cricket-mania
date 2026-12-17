const { Server } = require("socket.io");

function attachSocketServer(httpServer) {
  const io = new Server(httpServer, {
    path: "/socket.io",
    cors: {
      origin: process.env.NEXT_PUBLIC_APP_URL || true,
      methods: ["GET", "POST"],
      credentials: true,
    },
    transports: ["websocket", "polling"],
  });

  io.on("connection", (socket) => {
    socket.on("subscribe:match", (matchId) => {
      if (matchId && typeof matchId === "string" && matchId.length <= 64) {
        socket.join(`match:${matchId}`);
      }
    });

    socket.on("unsubscribe:match", (matchId) => {
      if (matchId && typeof matchId === "string") {
        socket.leave(`match:${matchId}`);
      }
    });

    socket.on("subscribe:contest", (contestId) => {
      if (contestId && typeof contestId === "string" && contestId.length <= 64) {
        socket.join(`contest:${contestId}`);
      }
    });

    socket.on("unsubscribe:contest", (contestId) => {
      if (contestId && typeof contestId === "string") {
        socket.leave(`contest:${contestId}`);
      }
    });

    socket.on("subscribe:user", (userId) => {
      if (userId && typeof userId === "string" && userId.length <= 64) {
        socket.join(`user:${userId}`);
      }
    });

    socket.on("subscribe:group", (groupId) => {
      if (groupId && typeof groupId === "string" && groupId.length <= 64) {
        socket.join(`group:${groupId}`);
      }
    });

    socket.on("unsubscribe:group", (groupId) => {
      if (groupId && typeof groupId === "string") {
        socket.leave(`group:${groupId}`);
      }
    });

    socket.on("subscribe:admin-live", () => {
      socket.join("admin:live");
    });

    socket.on("ping:health", (cb) => {
      if (typeof cb === "function") {
        cb({ ok: true, serverTime: new Date().toISOString() });
      }
    });
  });

  global.__cricketManiaIO = io;
  return io;
}

module.exports = { attachSocketServer };
