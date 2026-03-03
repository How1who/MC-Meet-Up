import { z } from 'zod';
import { insertUserSchema, users } from './schema';

export const errorSchemas = {
  validation: z.object({ message: z.string(), field: z.string().optional() }),
  notFound: z.object({ message: z.string() }),
  internal: z.object({ message: z.string() }),
};

export const api = {
  users: {
    create: {
      method: 'POST' as const,
      path: '/api/users' as const,
      input: insertUserSchema,
      responses: {
        201: z.custom<typeof users.$inferSelect>(),
        400: errorSchemas.validation,
      },
    }
  },
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}

export const ws = {
  send: {
    joinQueue: z.object({ userId: z.number() }),
    leaveQueue: z.object({ userId: z.number() }),
    sendMessage: z.object({ matchId: z.number(), senderId: z.number(), content: z.string() }),
    endMatch: z.object({ matchId: z.number(), userId: z.number() }),
  },
  receive: {
    matchFound: z.object({ matchId: z.number(), partner: z.object({ id: z.number(), username: z.string() }) }),
    receiveMessage: z.object({ id: z.number(), matchId: z.number(), senderId: z.number(), content: z.string(), createdAt: z.string() }),
    partnerDisconnected: z.object({ matchId: z.number() }),
  },
};
