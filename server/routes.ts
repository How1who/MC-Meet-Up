import type { Express } from "express";
import type { Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { api, ws as wsSchemas } from "@shared/routes";
import { z } from "zod";
import { setupAuth, registerAuthRoutes } from "./replit_integrations/auth";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  await setupAuth(app);
  registerAuthRoutes(app);

  // DM history between two users
  app.get("/api/dm/:userId/:friendId", async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      const friendId = parseInt(req.params.friendId);
      const msgs = await storage.getDirectMessages(userId, friendId);
      await storage.markDirectMessagesRead(friendId, userId);
      res.json(msgs);
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch messages" });
    }
  });

  // Unread DM count for a user
  app.get("/api/dm/unread/:userId", async (req, res) => {
    const count = await storage.getUnreadCount(parseInt(req.params.userId));
    res.json({ count });
  });

  app.post(api.users.create.path, async (req, res) => {
    try {
      const input = api.users.create.input.parse(req.body);
      let user = await storage.getUserByUsername(input.username);
      if (!user) {
        user = await storage.createUser(input);
      }
      res.status(201).json(user);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  app.patch(api.users.update.path, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const input = api.users.update.input.parse(req.body);
      const user = await storage.updateUser(id, input);
      res.json(user);
    } catch (err) {
      res.status(400).json({ message: "Update failed" });
    }
  });

  app.post(api.friends.sendRequest.path, async (req, res) => {
    try {
      const { senderId, receiverId } = api.friends.sendRequest.input.parse(req.body);
      const existing = await storage.getFriendRequest(senderId, receiverId);
      if (existing) {
        return res.status(400).json({ message: "Already friends" });
      }
      await storage.createFriendRequest(senderId, receiverId);
      res.status(201).json({ success: true });
    } catch (err) {
      res.status(400).json({ message: "Failed to add friend" });
    }
  });

  app.post(api.friends.acceptRequest.path, async (req, res) => {
    try {
      const { requestId } = api.friends.acceptRequest.input.parse(req.body);
      await storage.acceptFriendRequest(requestId);
      res.json({ success: true });
    } catch (err) {
      res.status(400).json({ message: "Failed to accept" });
    }
  });

  app.post(api.friends.declineRequest.path, async (req, res) => {
    try {
      const { requestId } = api.friends.declineRequest.input.parse(req.body);
      await storage.declineFriendRequest(requestId);
      res.json({ success: true });
    } catch (err) {
      res.status(400).json({ message: "Failed to decline" });
    }
  });

  app.get(api.friends.pendingRequests.path, async (req, res) => {
    const pending = await storage.getPendingFriendRequests(parseInt(req.params.userId));
    res.json(pending);
  });

  app.get(api.friends.list.path, async (req, res) => {
    const friends = await storage.getFriends(parseInt(req.params.userId));
    res.json(friends);
  });

  app.get(api.matches.history.path, async (req, res) => {
    const history = await storage.getMatchHistory(parseInt(req.params.userId));
    res.json(history);
  });

  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  const waitingUsers: Set<number> = new Set();
  const clients: Map<number, WebSocket> = new Map();
  const activeMatches: Map<number, number> = new Map();

  wss.on('connection', (ws) => {
    let currentUserId: number | null = null;

    ws.on('message', async (data) => {
      try {
        const message = JSON.parse(data.toString());
        const payloadData = message.payload || message.data;
        
        if (message.type === 'register') {
          const { userId } = payloadData;
          if (userId) {
            currentUserId = userId;
            clients.set(currentUserId, ws);
          }
        }
        else if (message.type === 'joinQueue') {
          const payload = wsSchemas.send.joinQueue.parse(payloadData);
          currentUserId = payload.userId;
          clients.set(currentUserId, ws);
          
          if (waitingUsers.size > 0) {
            const user2 = await storage.getUser(currentUserId);
            let partnerId: number | null = null;
            
            for (const id of waitingUsers) {
              const u1 = await storage.getUser(id);
              if (!u1 || !user2) continue;
              
              const matchByTraits = 
                (user2.lookingFor?.some(t => u1.traits?.includes(t))) ||
                (u1.lookingFor?.some(t => user2.traits?.includes(t))) ||
                (!user2.lookingFor?.length && !u1.lookingFor?.length);

              if (matchByTraits) {
                partnerId = id;
                break;
              }
            }

            if (!partnerId) {
              partnerId = waitingUsers.values().next().value;
            }

            if (partnerId) {
              waitingUsers.delete(partnerId);
              const match = await storage.createMatch({
                user1Id: partnerId,
                user2Id: currentUserId,
                status: "active"
              });
              
              activeMatches.set(partnerId, match.id);
              activeMatches.set(currentUserId, match.id);
              
              const partnerSocket = clients.get(partnerId);
              const user1 = await storage.getUser(partnerId);
              const u2 = await storage.getUser(currentUserId);
              
              if (partnerSocket && user1 && u2) {
                partnerSocket.send(JSON.stringify({
                  type: 'matchFound',
                  payload: { matchId: match.id, partner: { id: u2.id, username: u2.username } }
                }));
                ws.send(JSON.stringify({
                  type: 'matchFound',
                  payload: { matchId: match.id, partner: { id: user1.id, username: user1.username } }
                }));
              }
            }
          } else {
            waitingUsers.add(currentUserId);
          }
        }
        else if (message.type === 'sendMessage') {
          const payload = wsSchemas.send.sendMessage.parse(payloadData);
          const dbMessage = await storage.createMessage({
            matchId: payload.matchId,
            senderId: payload.senderId,
            content: payload.content
          });
          
          const match = await storage.getMatch(payload.matchId);
          if (match && match.status === 'active') {
            const partnerId = match.user1Id === payload.senderId ? match.user2Id : match.user1Id;
            if (partnerId) {
              const partnerSocket = clients.get(partnerId);
              const msgData = {
                type: 'receiveMessage',
                payload: {
                  id: dbMessage.id,
                  matchId: dbMessage.matchId,
                  senderId: dbMessage.senderId,
                  content: dbMessage.content,
                  createdAt: dbMessage.createdAt ? dbMessage.createdAt.toISOString() : new Date().toISOString()
                }
              };
              // Only send to partner — sender uses optimistic update to avoid duplicates
              if (partnerSocket) partnerSocket.send(JSON.stringify(msgData));
            }
          }
        }
        else if (message.type === 'friendMessage') {
          const payload = wsSchemas.send.friendMessage.parse(payloadData);
          // Save to DB regardless of receiver online status
          await storage.saveDirectMessage(payload.senderId, payload.receiverId, payload.content);
          // Deliver in real-time if receiver is online
          const receiver = clients.get(payload.receiverId);
          if (receiver && receiver.readyState === WebSocket.OPEN) {
            const sender = await storage.getUser(payload.senderId);
            receiver.send(JSON.stringify({
              type: 'friendMessage',
              payload: {
                senderId: payload.senderId,
                senderName: sender?.username || "Unknown",
                content: payload.content
              }
            }));
          }
        }
        else if (message.type === 'signal') {
          const { matchId, signal } = payloadData;
          const match = await storage.getMatch(matchId);
          if (match) {
            const partnerId = match.user1Id === currentUserId ? match.user2Id : match.user1Id;
            if (partnerId) {
              const partnerSocket = clients.get(partnerId);
              if (partnerSocket) {
                partnerSocket.send(JSON.stringify({ type: 'signal', payload: { signal, senderId: currentUserId } }));
              }
            }
          }
        }
        else if (message.type === 'endMatch') {
          const payload = wsSchemas.send.endMatch.parse(payloadData);
          await storage.updateMatchStatus(payload.matchId, 'ended');
          const match = await storage.getMatch(payload.matchId);
          if (match) {
            const partnerId = match.user1Id === payload.userId ? match.user2Id : match.user1Id;
            if (partnerId) {
              activeMatches.delete(partnerId);
              const partnerSocket = clients.get(partnerId);
              if (partnerSocket) partnerSocket.send(JSON.stringify({ type: 'partnerDisconnected', payload: { matchId: payload.matchId } }));
            }
          }
          activeMatches.delete(payload.userId);
        }
      } catch (err) {
        console.error("WS error:", err);
      }
    });

    ws.on('close', async () => {
      if (currentUserId) {
        waitingUsers.delete(currentUserId);
        clients.delete(currentUserId);
        const matchId = activeMatches.get(currentUserId);
        if (matchId) {
          activeMatches.delete(currentUserId);
          await storage.updateMatchStatus(matchId, 'ended');
          const match = await storage.getMatch(matchId);
          if (match) {
            const partnerId = match.user1Id === currentUserId ? match.user2Id : match.user1Id;
            if (partnerId) {
              activeMatches.delete(partnerId);
              const partnerSocket = clients.get(partnerId);
              if (partnerSocket) partnerSocket.send(JSON.stringify({ type: 'partnerDisconnected', payload: { matchId } }));
            }
          }
        }
      }
    });
  });

  return httpServer;
}
