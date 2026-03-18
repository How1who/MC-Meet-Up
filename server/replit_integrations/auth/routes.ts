import type { Express } from "express";
import { authStorage } from "./storage";
import { isAuthenticated } from "./replitAuth";

export function registerAuthRoutes(app: Express): void {
  app.get("/api/auth/user", isAuthenticated, async (req: any, res) => {
    try {
      const claims = req.user.claims;
      const googleId = claims.sub;
      let user = await authStorage.getUserByGoogleId(googleId);
      if (!user) {
        const rawName = claims.first_name || claims.name || claims.email?.split("@")[0] || "Player";
        const username = rawName.replace(/\s+/g, "").slice(0, 20) || "Player";
        const avatarUrl = claims.profile_image_url;
        user = await authStorage.createGoogleUser(googleId, claims.email || "", username, avatarUrl);
      }
      res.json(user);
    } catch (error) {
      console.error("Error fetching auth user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });
}
