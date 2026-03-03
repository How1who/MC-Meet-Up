import { db } from "./db";
import { users, matches, messages, type InsertUser, type User, type Match, type Message, type InsertMatch, type InsertMessage } from "@shared/schema";
import { eq, or, and } from "drizzle-orm";

export interface IStorage {
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: number, updates: Partial<InsertUser>): Promise<User>;
  
  createMatch(match: InsertMatch): Promise<Match>;
  getMatch(id: number): Promise<Match | undefined>;
  updateMatchStatus(id: number, status: string): Promise<Match>;
  
  createMessage(message: InsertMessage): Promise<Message>;
  getMessagesByMatchId(matchId: number): Promise<Message[]>;
  
  createFriendRequest(senderId: number, receiverId: number): Promise<void>;
  getFriendRequest(senderId: number, receiverId: number): Promise<any>;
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

  async createMatch(insertMatch: InsertMatch): Promise<Match> {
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

  async createMessage(insertMessage: InsertMessage): Promise<Message> {
    const [msg] = await db.insert(messages).values(insertMessage).returning();
    return msg;
  }

  async getMessagesByMatchId(matchId: number): Promise<Message[]> {
    return await db.select().from(messages).where(eq(messages.matchId, matchId)).orderBy(messages.createdAt);
  }

  async createFriendRequest(senderId: number, receiverId: number): Promise<void> {
    // Import friendRequests inside method to avoid potential issues if it was moved
    const { friendRequests } = await import("@shared/schema");
    await db.insert(friendRequests).values({ senderId, receiverId }).returning();
  }

  async getFriendRequest(senderId: number, receiverId: number): Promise<any> {
    const { friendRequests } = await import("@shared/schema");
    const [req] = await db.select().from(friendRequests).where(
      and(
        eq(friendRequests.senderId, senderId),
        eq(friendRequests.receiverId, receiverId)
      )
    );
    return req;
  }
}

export const storage = new DatabaseStorage();
