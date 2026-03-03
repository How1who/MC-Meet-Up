import type { Express } from "express";
import type { Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { api, ws as wsSchemas } from "@shared/routes";
import { z } from "zod";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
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

  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  // Matching queue
  const waitingUsers: Set<number> = new Set();
  const clients: Map<number, WebSocket> = new Map();
  const activeMatches: Map<number, number> = new Map(); // userId -> matchId

  wss.on('connection', (ws) => {
    let currentUserId: number | null = null;

    ws.on('message', async (data) => {
      try {
        const message = JSON.parse(data.toString());
        const payloadData = message.payload || message.data;
        
        if (message.type === 'joinQueue') {
          const payload = wsSchemas.send.joinQueue.parse(payloadData);
          currentUserId = payload.userId;
          clients.set(currentUserId, ws);
          
          if (waitingUsers.size > 0) {
            // Find a partner
            const iterator = waitingUsers.values();
            const partnerId = iterator.next().value;
            waitingUsers.delete(partnerId);
            
            // Create match in DB
            const match = await storage.createMatch({
              user1Id: partnerId,
              user2Id: currentUserId,
              status: "active"
            });
            
            activeMatches.set(partnerId, match.id);
            activeMatches.set(currentUserId, match.id);
            
            const partnerSocket = clients.get(partnerId);
            
            const user1 = await storage.getUser(partnerId);
            const user2 = await storage.getUser(currentUserId);
            
            if (partnerSocket && user1 && user2) {
              partnerSocket.send(JSON.stringify({
                type: 'matchFound',
                payload: { matchId: match.id, partner: { id: user2.id, username: user2.username } }
              }));
              ws.send(JSON.stringify({
                type: 'matchFound',
                payload: { matchId: match.id, partner: { id: user1.id, username: user1.username } }
              }));
            }
          } else {
            waitingUsers.add(currentUserId);
          }
        }
        
        else if (message.type === 'leaveQueue') {
          if (currentUserId) {
            waitingUsers.delete(currentUserId);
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
              const messageData = {
                type: 'receiveMessage',
                payload: {
                  id: dbMessage.id,
                  matchId: dbMessage.matchId,
                  senderId: dbMessage.senderId,
                  content: dbMessage.content,
                  createdAt: dbMessage.createdAt ? dbMessage.createdAt.toISOString() : new Date().toISOString()
                }
              };
              
              if (partnerSocket) {
                partnerSocket.send(JSON.stringify(messageData));
              }
              // Send back to sender too
              ws.send(JSON.stringify(messageData));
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
              if (partnerSocket) {
                partnerSocket.send(JSON.stringify({
                  type: 'partnerDisconnected',
                  payload: { matchId: payload.matchId }
                }));
              }
            }
          }
          activeMatches.delete(payload.userId);
        }
        
      } catch (err) {
        console.error("WebSocket message error:", err);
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
              if (partnerSocket) {
                partnerSocket.send(JSON.stringify({
                  type: 'partnerDisconnected',
                  payload: { matchId: matchId }
                }));
              }
            }
          }
        }
      }
    });
  });

  return httpServer;
}
