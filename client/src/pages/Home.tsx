import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useCreateUser } from "@/hooks/use-users";
import { McButton, McInput, McPanel } from "@/components/McComponents";
import { Pickaxe, Check, Users } from "lucide-react";
import { MINECRAFT_TRAITS } from "@shared/schema";
import type { User } from "@shared/schema";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { FriendRequestModal } from "@/components/FriendRequestModal";
import Friends from "./Friends";

export default function Home() {
  const [username, setUsername] = useState("");
  const [myTraits, setMyTraits] = useState<string[]>([]);
  const [lookingFor, setLookingFor] = useState<string[]>([]);
  const [, setLocation] = useLocation();
  const [user, setUser] = useState<User | null>(null);
  const [view, setView] = useState<"login" | "friends">("login");
  const [pendingRequests, setPendingRequests] = useState<any[]>([]);
  const createUser = useCreateUser();
  const queryClient = useQueryClient();

  useEffect(() => {
    const savedUser = sessionStorage.getItem("mc_user");
    if (savedUser) {
      const parsed = JSON.parse(savedUser);
      setUser(parsed);
      setView("friends");
      fetchPendingRequests(parsed.id);
      queryClient.invalidateQueries({ queryKey: ["/api/friends", parsed.id] });
    }
  }, [queryClient]);

  const fetchPendingRequests = async (userId: number) => {
    try {
      const res = await apiRequest("GET", `/api/friends/pending/${userId}`, undefined);
      setPendingRequests(res);
    } catch (err) {
      console.error("Failed to fetch pending requests:", err);
    }
  };

  const handleAcceptRequest = async (requestId: number) => {
    try {
      await apiRequest("POST", "/api/friends/accept", { requestId });
      setPendingRequests(p => p.filter(r => r.id !== requestId));
      if (user) {
        queryClient.invalidateQueries({ queryKey: ["/api/friends", user.id] });
        queryClient.invalidateQueries({ queryKey: ["/api/friends/pending", user.id] });
      }
    } catch (err) {
      console.error("Failed to accept:", err);
    }
  };

  const handleDeclineRequest = async (requestId: number) => {
    try {
      await apiRequest("POST", "/api/friends/decline", { requestId });
      setPendingRequests(p => p.filter(r => r.id !== requestId));
    } catch (err) {
      console.error("Failed to decline:", err);
    }
  };

  const toggleTrait = (trait: string, list: string[], setList: (l: string[]) => void) => {
    if (list.includes(trait)) {
      setList(list.filter(t => t !== trait));
    } else {
      setList([...list, trait]);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim()) return;

    try {
      const newUser = await createUser.mutateAsync({ 
        username: username.trim(),
        traits: myTraits,
        lookingFor: lookingFor
      });
      sessionStorage.setItem("mc_user", JSON.stringify(newUser));
      setUser(newUser);
      setView("friends");
    } catch (error) {
      console.error("Failed to join:", error);
    }
  };

  const handleStartCall = (friend: User) => {
    sessionStorage.setItem("mc_friend_call", JSON.stringify(friend));
    setLocation("/chat");
  };

  const handleGoToChat = () => {
    setLocation("/chat");
  };

  const handleLogout = () => {
    sessionStorage.removeItem("mc_user");
    setUser(null);
    setView("login");
    setPendingRequests([]);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 py-20 relative overflow-hidden">
      <div className="fixed top-0 left-0 right-0 h-4 bg-[#528d36] border-b-4 border-[#3c6b24] shadow-lg z-10" />
      
      {/* Pixel Trees */}
      <div className="pixel-tree" style={{ left: '10%', bottom: '20%' }} />
      <div className="pixel-tree" style={{ left: '25%', bottom: '15%', transform: 'scale(1.2)' }} />
      <div className="pixel-tree" style={{ right: '15%', bottom: '25%', transform: 'scale(0.8)' }} />
      <div className="pixel-tree" style={{ right: '5%', bottom: '10%' }} />

      <div className="max-w-4xl w-full text-center space-y-8 relative z-10">
        <div className="space-y-4">
          <h1 className="text-5xl md:text-6xl text-white mc-text-shadow tracking-widest leading-tight">
            MC<br />MEETUP
          </h1>
        </div>

        {view === "login" ? (
          <McPanel className="p-6">
            <form onSubmit={handleJoin} className="flex flex-col gap-8">
              <div className="space-y-2 text-left">
                <label className="font-display text-xs text-[#3c3c3c]">USERNAME</label>
                <McInput
                  autoFocus
                  maxLength={20}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Steve..."
                  className="w-full"
                />
              </div>

              <div className="grid md:grid-cols-2 gap-8 text-left">
                <div className="space-y-4">
                  <label className="font-display text-xs text-[#3c3c3c]">YOUR TRAITS</label>
                  <div className="flex flex-wrap gap-2">
                    {MINECRAFT_TRAITS.map(trait => (
                      <button
                        key={trait}
                        type="button"
                        onClick={() => toggleTrait(trait, myTraits, setMyTraits)}
                        className={`px-3 py-1 font-body text-lg border-2 transition-all ${
                          myTraits.includes(trait) 
                          ? "bg-[#528d36] border-[#3c6b24] text-white" 
                          : "bg-[#c6c6c6] border-[#8b8b8b] text-[#3c3c3c]"
                        }`}
                      >
                        {trait.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  <label className="font-display text-xs text-[#3c3c3c]">LOOKING FOR</label>
                  <div className="flex flex-wrap gap-2">
                    {MINECRAFT_TRAITS.map(trait => (
                      <button
                        key={trait}
                        type="button"
                        onClick={() => toggleTrait(trait, lookingFor, setLookingFor)}
                        className={`px-3 py-1 font-body text-lg border-2 transition-all ${
                          lookingFor.includes(trait) 
                          ? "bg-[#3498db] border-[#2980b9] text-white" 
                          : "bg-[#c6c6c6] border-[#8b8b8b] text-[#3c3c3c]"
                        }`}
                      >
                        {trait.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              
              <McButton 
                type="submit" 
                isLoading={createUser.isPending}
                disabled={!username.trim() || createUser.isPending}
                className="w-full text-xl py-4"
              >
                <Pickaxe className="w-6 h-6 mr-2" />
                ENTER THE WORLD
              </McButton>
            </form>
          </McPanel>
        ) : (
          <McPanel className="p-6 h-[600px] flex flex-col">
            <div className="flex justify-between items-center mb-6">
              <h2 className="font-display text-xl">
                WELCOME, {user?.username.toUpperCase()}
              </h2>
              <div className="flex gap-2">
                <McButton onClick={handleGoToChat} className="!py-2 !px-4 !text-xs bg-[#3498db]">
                  <Users className="w-4 h-4 mr-2" />
                  FIND MATCH
                </McButton>
                <McButton onClick={handleLogout} className="!py-2 !px-4 !text-xs bg-[#e74c3c]">
                  LOGOUT
                </McButton>
              </div>
            </div>
            
            {user && (
              <>
                <Friends user={user} onStartCall={handleStartCall} />
              </>
            )}
          </McPanel>
        )}
      </div>

      {/* Friend Request Modal */}
      <FriendRequestModal
        requests={pendingRequests}
        onAccept={handleAcceptRequest}
        onDecline={handleDeclineRequest}
        onClose={() => {}}
      />
    </div>
  );
}
