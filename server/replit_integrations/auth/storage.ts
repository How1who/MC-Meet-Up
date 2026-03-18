import { db } from "../../db";
import { users } from "@shared/schema";
import { eq } from "drizzle-orm";
import type { User } from "@shared/schema";

export interface IAuthStorage {
  getUserByGoogleId(googleId: string): Promise<User | undefined>;
  createGoogleUser(googleId: string, email: string, username: string, avatarUrl?: string): Promise<User>;
}

class AuthStorage implements IAuthStorage {
  async getUserByGoogleId(googleId: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.googleId, googleId));
    return user;
  }

  async createGoogleUser(googleId: string, email: string, username: string, avatarUrl?: string): Promise<User> {
    const [user] = await db
      .insert(users)
      .values({ googleId, email, username, avatarUrl, traits: [], lookingFor: [] })
      .returning();
    return user;
  }
}

export const authStorage = new AuthStorage();
