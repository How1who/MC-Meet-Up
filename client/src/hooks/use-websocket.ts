import { useEffect, useRef, useState, useCallback } from "react";
import { ws as wsSchemas } from "@shared/routes";
import { z } from "zod";

export type ChatMessage = {
  id: number;
  senderId: number;
  content: string;
  createdAt: string;
  isSystem?: boolean;
};

export type ConnectionStatus = "disconnected" | "connected" | "queueing" | "matched";

export function useChatWebSocket(userId: number | null) {
  const [status, setStatus] = useState<ConnectionStatus>("disconnected");
  const [matchId, setMatchId] = useState<number | null>(null);
  const [partner, setPartner] = useState<{ id: number; username: string } | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const wsRef = useRef<WebSocket | null>(null);
  const matchIdRef = useRef<number | null>(null);

  // Keep ref in sync for callbacks
  useEffect(() => {
    matchIdRef.current = matchId;
  }, [matchId]);

  useEffect(() => {
    if (!userId) return;

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const url = `${protocol}//${window.location.host}/ws?userId=${userId}`;
    const socket = new WebSocket(url);

    socket.onopen = () => {
      setStatus("connected");
    };

    socket.onclose = () => {
      setStatus("disconnected");
      setMatchId(null);
      setPartner(null);
    };

    socket.onmessage = (e) => {
      try {
        const message = JSON.parse(e.data);
        const type = message.type;
        const data = message.payload || message.data;

        if (type === "matchFound") {
          const parsed = wsSchemas.receive.matchFound.parse(data);
          setMatchId(parsed.matchId);
          setPartner(parsed.partner);
          setStatus("matched");
          setMessages([
            {
              id: Date.now(),
              senderId: 0,
              content: `You are now connected with ${parsed.partner.username}. Say hi!`,
              createdAt: new Date().toISOString(),
              isSystem: true,
            },
          ]);
        } else if (type === "receiveMessage") {
          const parsed = wsSchemas.receive.receiveMessage.parse(data);
          setMessages((prev) => [...prev, parsed]);
        } else if (type === "partnerDisconnected") {
          const parsed = wsSchemas.receive.partnerDisconnected.parse(data);
          if (parsed.matchId === matchIdRef.current) {
            setMessages((prev) => [
              ...prev,
              {
                id: Date.now(),
                senderId: 0,
                content: `Stranger has disconnected.`,
                createdAt: new Date().toISOString(),
                isSystem: true,
              },
            ]);
            setStatus("connected");
            setMatchId(null);
            setPartner(null);
          }
        }
      } catch (err) {
        console.error("[WS] Failed to parse message:", err);
      }
    };

    wsRef.current = socket;

    return () => {
      socket.close();
    };
  }, [userId]);

  const emit = <K extends keyof typeof wsSchemas.send>(
    event: K,
    payload: z.infer<typeof wsSchemas.send[K]>
  ) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: event, data: payload }));
    }
  };

  const joinQueue = useCallback(() => {
    if (!userId) return;
    setStatus("queueing");
    setMessages([]);
    emit("joinQueue", { userId });
  }, [userId]);

  const leaveQueue = useCallback(() => {
    if (!userId) return;
    setStatus("connected");
    emit("leaveQueue", { userId });
  }, [userId]);

  const sendMessage = useCallback(
    (content: string) => {
      if (!userId || !matchIdRef.current) return;
      emit("sendMessage", { matchId: matchIdRef.current, senderId: userId, content });
      // Optimistic UI update
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now(),
          senderId: userId,
          content,
          createdAt: new Date().toISOString(),
        },
      ]);
    },
    [userId]
  );

  const disconnectMatch = useCallback(() => {
    if (!userId || !matchIdRef.current) return;
    emit("endMatch", { matchId: matchIdRef.current, userId });
    setStatus("connected");
    setMatchId(null);
    setPartner(null);
    setMessages((prev) => [
      ...prev,
      {
        id: Date.now(),
        senderId: 0,
        content: "You disconnected.",
        createdAt: new Date().toISOString(),
        isSystem: true,
      },
    ]);
  }, [userId]);

  return {
    status,
    matchId,
    partner,
    messages,
    joinQueue,
    leaveQueue,
    sendMessage,
    disconnectMatch,
  };
}
