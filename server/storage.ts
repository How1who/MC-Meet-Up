import { db } from "./db";
import { users, matches, messages, directMessages, friendRequests, type InsertUser, type User, type Match, type Message, type DirectMessage } from "@shared/schema";
import { eq, or, and, inArray, desc } from "drizzle-orm";

export interface IStorage {
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: number, updates: Partial<InsertUser>): Promise<User>;
  
  createMatch(match: { user1Id: number; user2Id: number; status: string }): Promise<Match>;
  getMatch(id: number): Promise<Match | undefined>;
  updateMatchStatus(id: number, status: string): Promise<Match>;
  
  createMessage(message: { matchId: number; senderId: number; content: string }): Promise<Message>;
  getMessagesByMatchId(matchId: number): Promise<Message[]>;
  
  saveDirectMessage(senderId: number, receiverId: number, content: string): Promise<DirectMessage>;
  getDirectMessages(userId1: number, userId2: number): Promise<DirectMessage[]>;
  markDirectMessagesRead(senderId: number, receiverId: number): Promise<void>;
  getUnreadCount(receiverId: number): Promise<number>;

  createFriendRequest(senderId: number, receiverId: number): Promise<void>;
  getFriendRequest(senderId: number, receiverId: number): Promise<any>;
  getFriendRequestById(id: number): Promise<any>;
  acceptFriendRequest(id: number): Promise<void>;
  declineFriendRequest(id: number): Promise<void>;
  getPendingFriendRequests(userId: number): Promise<any[]>;
  getFriends(userId: number): Promise<User[]>;
  getMatchHistory(userId: number): Promise<any[]>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async updateUser(id: number, updates: Partial<InsertUser>): Promise<User> {
    const [user] = await db.update(users).set(updates).where(eq(users.id, id)).returning();
    return user;
  }

  async createMatch(insertMatch: { user1Id: number; user2Id: number; status: string }): Promise<Match> {
    const [match] = await db.insert(matches).values(insertMatch).returning();
    return match;
  }

  async getMatch(id: number): Promise<Match | undefined> {
    const [match] = await db.select().from(matches).where(eq(matches.id, id));
    return match;
  }

  async updateMatchStatus(id: number, status: string): Promise<Match> {
    const [match] = await db.update(matches)
      .set({ status })
      .where(eq(matches.id, id))
      .returning();
    return match;
  }

  async createMessage(insertMessage: { matchId: number; senderId: number; content: string }): Promise<Message> {
    const [msg] = await db.insert(messages).values(insertMessage).returning();
    return msg;
  }

  async getMessagesByMatchId(matchId: number): Promise<Message[]> {
    return await db.select().from(messages).where(eq(messages.matchId, matchId)).orderBy(messages.createdAt);
  }

  async saveDirectMessage(senderId: number, receiverId: number, content: string): Promise<DirectMessage> {
    const [msg] = await db.insert(directMessages).values({ senderId, receiverId, content }).returning();
    return msg;
  }

  async getDirectMessages(userId1: number, userId2: number): Promise<DirectMessage[]> {
    return await db.select().from(directMessages).where(
      or(
        and(eq(directMessages.senderId, userId1), eq(directMessages.receiverId, userId2)),
        and(eq(directMessages.senderId, userId2), eq(directMessages.receiverId, userId1))
      )
    ).orderBy(directMessages.createdAt);
  }

  async markDirectMessagesRead(senderId: number, receiverId: number): Promise<void> {
    await db.update(directMessages)
      .set({ read: true })
      .where(and(eq(directMessages.senderId, senderId), eq(directMessages.receiverId, receiverId)));
  }

  async getUnreadCount(receiverId: number): Promise<number> {
    const rows = await db.select().from(directMessages).where(
      and(eq(directMessages.receiverId, receiverId), eq(directMessages.read, false))
    );
    return rows.length;
  }

  async createFriendRequest(senderId: number, receiverId: number): Promise<void> {
    await db.insert(friendRequests).values({ senderId, receiverId }).returning();
  }

  async getFriendRequest(senderId: number, receiverId: number): Promise<any> {
    const [req] = await db.select().from(friendRequests).where(
      and(eq(friendRequests.senderId, senderId), eq(friendRequests.receiverId, receiverId))
    );
    return req;
  }

  async getFriendRequestById(id: number): Promise<any> {
    const [req] = await db.select().from(friendRequests).where(eq(friendRequests.id, id));
    return req;
  }

  async acceptFriendRequest(id: number): Promise<void> {
    await db.update(friendRequests).set({ status: 'accepted' }).where(eq(friendRequests.id, id));
  }

  async declineFriendRequest(id: number): Promise<void> {
    await db.delete(friendRequests).where(eq(friendRequests.id, id));
  }

  async getPendingFriendRequests(userId: number): Promise<any[]> {
    const reqs = await db.select().from(friendRequests).where(
      and(eq(friendRequests.receiverId, userId), eq(friendRequests.status, 'pending'))
    );
    const result = [];
    for (const req of reqs) {
      const [sender] = await db.select().from(users).where(eq(users.id, req.senderId));
      result.push({
        id: req.id,
        senderId: req.senderId,
        senderName: sender?.username || "Unknown",
        createdAt: req.createdAt?.toISOString()
      });
    }
    return result;
  }

  async getFriends(userId: number): Promise<User[]> {
    const friendships = await db.select().from(friendRequests).where(
      and(
        or(eq(friendRequests.senderId, userId), eq(friendRequests.receiverId, userId)),
        eq(friendRequests.status, 'accepted')
      )
    );
    const friendIds = friendships.map(f => f.senderId === userId ? f.receiverId : f.senderId);
    if (friendIds.length === 0) return [];
    return await db.select().from(users).where(inArray(users.id, friendIds));
  }

  async getMatchHistory(userId: number): Promise<any[]> {
    const userMatches = await db.select().from(matches).where(
      or(eq(matches.user1Id, userId), eq(matches.user2Id, userId))
    );
    const history = [];
    for (const match of userMatches) {
      const partnerId = match.user1Id === userId ? match.user2Id : match.user1Id;
      if (!partnerId) continue;
      const [partner] = await db.select().from(users).where(eq(users.id, partnerId));
      const matchMessages = await db.select().from(messages).where(eq(messages.matchId, match.id)).orderBy(messages.createdAt);
      history.push({
        id: match.id,
        partnerName: partner?.username || "Unknown",
        createdAt: match.createdAt?.toISOString() || new Date().toISOString(),
        messages: matchMessages.map(m => ({
          senderId: m.senderId,
          content: m.content,
          createdAt: m.createdAt?.toISOString() || new Date().toISOString()
        }))
      });
    }
    return history;
  }
}

export const storage = new DatabaseStorage();
