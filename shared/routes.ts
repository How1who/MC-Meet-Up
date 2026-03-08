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
    },
    update: {
      method: 'PATCH' as const,
      path: '/api/users/:id' as const,
      input: insertUserSchema.partial(),
      responses: {
        200: z.custom<typeof users.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    }
  },
  friends: {
    sendRequest: {
      method: 'POST' as const,
      path: '/api/friends/request' as const,
      input: z.object({ senderId: z.number(), receiverId: z.number() }),
      responses: {
        201: z.object({ success: z.boolean() }),
        400: errorSchemas.validation,
      },
    },
    acceptRequest: {
      method: 'POST' as const,
      path: '/api/friends/accept' as const,
      input: z.object({ requestId: z.number() }),
      responses: {
        200: z.object({ success: z.boolean() }),
      },
    },
    declineRequest: {
      method: 'POST' as const,
      path: '/api/friends/decline' as const,
      input: z.object({ requestId: z.number() }),
      responses: {
        200: z.object({ success: z.boolean() }),
      },
    },
    pendingRequests: {
      method: 'GET' as const,
      path: '/api/friends/pending/:userId' as const,
      responses: {
        200: z.array(z.object({
          id: z.number(),
          senderId: z.number(),
          senderName: z.string(),
          createdAt: z.string(),
        })),
      },
    },
    list: {
      method: 'GET' as const,
      path: '/api/friends/:userId' as const,
      responses: {
        200: z.array(z.custom<typeof users.$inferSelect>()),
      },
    }
  },
  matches: {
    history: {
      method: 'GET' as const,
      path: '/api/matches/history/:userId' as const,
      responses: {
        200: z.array(z.object({
          id: z.number(),
          partnerName: z.string(),
          createdAt: z.string(),
          messages: z.array(z.object({
            senderId: z.number(),
            content: z.string(),
            createdAt: z.string()
          }))
        })),
      },
    }
  }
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
    friendMessage: z.object({ senderId: z.number(), receiverId: z.number(), content: z.string() }),
  },
  receive: {
    matchFound: z.object({ matchId: z.number(), partner: z.object({ id: z.number(), username: z.string() }) }),
    receiveMessage: z.object({ id: z.number(), matchId: z.number(), senderId: z.number(), content: z.string(), createdAt: z.string() }),
    partnerDisconnected: z.object({ matchId: z.number() }),
    friendRequest: z.object({ requestId: z.number(), senderId: z.number(), senderName: z.string() }),
    friendMessage: z.object({ senderId: z.number(), senderName: z.string(), content: z.string() }),
  },
};
