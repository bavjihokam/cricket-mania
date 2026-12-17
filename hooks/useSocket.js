"use client";

import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";

let sharedSocket = null;
let socketDisabled = false;

function getSharedSocket() {
  if (typeof window === "undefined" || socketDisabled) return null;
  if (!sharedSocket) {
    sharedSocket = io({
      path: "/socket.io",
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: 1,
      reconnectionDelay: 2000,
    });
    sharedSocket.on("connect_error", () => {
      // On serverless hosts (e.g. Vercel), /socket.io is not mounted — fail silently without retry spam
      socketDisabled = true;
      try {
        sharedSocket.disconnect();
      } catch {}
    });
  }
  return sharedSocket;
}

/**
 * React hook for subscribing to Cricket Mania real-time Socket.IO events.
 */
export function useSocket({ matchId, contestId, userId, groupId, adminLive = false, onEvent } = {}) {
  const [connected, setConnected] = useState(false);
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  useEffect(() => {
    const socket = getSharedSocket();
    if (!socket) return;

    const handleConnect = () => {
      setConnected(true);
      if (matchId) socket.emit("subscribe:match", matchId);
      if (contestId) socket.emit("subscribe:contest", contestId);
      if (userId) socket.emit("subscribe:user", userId);
      if (groupId) socket.emit("subscribe:group", groupId);
      if (adminLive) socket.emit("subscribe:admin-live");
    };

    const handleDisconnect = () => setConnected(false);

    const handleMatchUpdate = (data) => onEventRef.current?.("match:update", data);
    const handleLeaderboardUpdate = (data) => onEventRef.current?.("leaderboard:update", data);
    const handleNotification = (data) => onEventRef.current?.("notification:new", data);
    const handleAdminUpdate = (data) => onEventRef.current?.("admin:match-update", data);
    const handleGroupMessage = (data) => onEventRef.current?.("group:message", data);

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("match:update", handleMatchUpdate);
    socket.on("leaderboard:update", handleLeaderboardUpdate);
    socket.on("notification:new", handleNotification);
    socket.on("admin:match-update", handleAdminUpdate);
    socket.on("group:message", handleGroupMessage);

    if (socket.connected) {
      handleConnect();
    }

    return () => {
      if (matchId) socket.emit("unsubscribe:match", matchId);
      if (contestId) socket.emit("unsubscribe:contest", contestId);
      if (groupId) socket.emit("unsubscribe:group", groupId);
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("match:update", handleMatchUpdate);
      socket.off("leaderboard:update", handleLeaderboardUpdate);
      socket.off("notification:new", handleNotification);
      socket.off("admin:match-update", handleAdminUpdate);
      socket.off("group:message", handleGroupMessage);
    };
  }, [matchId, contestId, userId, groupId, adminLive]);

  return { connected };
}
