import { useQuery } from "@tanstack/react-query";
import type { User } from "@shared/schema";

async function fetchGoogleUser(): Promise<User | null> {
  const response = await fetch("/api/auth/user", { credentials: "include" });
  if (response.status === 401) return null;
  if (!response.ok) return null;
  return response.json();
}

export function useGoogleAuth() {
  const { data: googleUser, isLoading } = useQuery<User | null>({
    queryKey: ["/api/auth/user"],
    queryFn: fetchGoogleUser,
    retry: false,
    staleTime: 1000 * 60 * 5,
  });

  return {
    googleUser: googleUser ?? null,
    isLoading,
    isAuthenticated: !!googleUser,
    login: () => { window.location.href = "/api/login"; },
    logout: () => { window.location.href = "/api/logout"; },
  };
}
