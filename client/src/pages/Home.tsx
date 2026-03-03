import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useCreateUser } from "@/hooks/use-users";
import { McButton, McInput, McPanel } from "@/components/McComponents";
import { Pickaxe } from "lucide-react";

export default function Home() {
  const [username, setUsername] = useState("");
  const [, setLocation] = useLocation();
  const createUser = useCreateUser();

  // Redirect if already logged in for this session
  useEffect(() => {
    const savedUser = sessionStorage.getItem("mc_user");
    if (savedUser) {
      setLocation("/chat");
    }
  }, [setLocation]);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim()) return;

    try {
      const user = await createUser.mutateAsync({ username: username.trim() });
      sessionStorage.setItem("mc_user", JSON.stringify(user));
      setLocation("/chat");
    } catch (error) {
      console.error("Failed to join:", error);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4">
      {/* Decorative top bar like grass */}
      <div className="fixed top-0 left-0 right-0 h-4 bg-[#528d36] border-b-4 border-[#3c6b24] shadow-lg z-10" />

      <div className="max-w-md w-full text-center space-y-12">
        <div className="space-y-4 animate-in fade-in slide-in-from-bottom-8 duration-700">
          <h1 className="text-5xl md:text-6xl text-white mc-text-shadow tracking-widest leading-tight">
            MC<br />MEETUP
          </h1>
          <p className="font-body text-2xl text-gray-200">
            Connect with random Minecrafters!
          </p>
        </div>

        <McPanel className="animate-in fade-in zoom-in-95 duration-500 delay-200 fill-mode-both">
          <form onSubmit={handleJoin} className="flex flex-col gap-6">
            <div className="space-y-2 text-left">
              <label className="font-display text-xs text-[#3c3c3c]">
                ENTER YOUR USERNAME
              </label>
              <McInput
                autoFocus
                maxLength={20}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Steve..."
                className="w-full"
              />
              {createUser.isError && (
                <p className="font-body text-red-600 text-lg">
                  {createUser.error?.message || "Something went wrong."}
                </p>
              )}
            </div>
            
            <McButton 
              type="submit" 
              isLoading={createUser.isPending}
              disabled={!username.trim() || createUser.isPending}
              className="w-full text-lg"
            >
              <Pickaxe className="w-5 h-5 mr-2" />
              JOIN SERVER
            </McButton>
          </form>
        </McPanel>
      </div>
    </div>
  );
}
