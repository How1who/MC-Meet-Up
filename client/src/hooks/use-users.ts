import { useMutation } from "@tanstack/react-query";
import { api } from "@shared/routes";
import type { InsertUser, User } from "@shared/schema";

export function useCreateUser() {
  return useMutation({
    mutationFn: async (data: InsertUser): Promise<User> => {
      const validated = api.users.create.input.parse(data);
      const res = await fetch(api.users.create.path, {
        method: api.users.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated),
        credentials: "include",
      });
      
      if (!res.ok) {
        if (res.status === 400) {
          const error = api.users.create.responses[400].parse(await res.json());
          throw new Error(error.message);
        }
        throw new Error("Failed to create user");
      }
      
      return api.users.create.responses[201].parse(await res.json());
    },
  });
}
