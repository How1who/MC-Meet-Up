import { useState, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { useCreateUser } from "@/hooks/use-users";
import { McButton, McInput, McPanel } from "@/components/McComponents";
import { Pickaxe, Users, Bell, Download, X } from "lucide-react";
import { MINECRAFT_TRAITS } from "@shared/schema";
import type { User } from "@shared/schema";
import { useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { FriendRequestModal } from "@/components/FriendRequestModal";
import Friends from "./Friends";
import { useGoogleAuth } from "@/hooks/use-auth";
import { SiGoogle } from "react-icons/si";

export default function Home() {
  const [username, setUsername] = useState(() => localStorage.getItem("mc_saved_username") || "");
  const [myTraits, setMyTraits] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem("mc_saved_traits") || "[]"); } catch { return []; }
  });
  const [lookingFor, setLookingFor] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem("mc_saved_looking_for") || "[]"); } catch { return []; }
  });
  const [, setLocation] = useLocation();
  const [user, setUser] = useState<User | null>(null);
  const [view, setView] = useState<"login" | "friends">("login");
  const [pendingRequests, setPendingRequests] = useState<any[]>([]);
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [showInstallTip, setShowInstallTip] = useState(false);
  const createUser = useCreateUser();
  const queryClient = useQueryClient();
  const { googleUser, isLoading: googleLoading, login: googleLogin } = useGoogleAuth();

  // Capture the browser's install prompt
  useEffect(() => {
    const handler = (e: Event) => { e.preventDefault(); setInstallPrompt(e); };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleInstall = async () => {
    if (installPrompt) {
      installPrompt.prompt();
      const { outcome } = await installPrompt.userChoice;
      if (outcome === "accepted") setInstallPrompt(null);
    } else {
      setShowInstallTip(prev => !prev);
    }
  };

  const loginUser = useCallback((u: User) => {
    sessionStorage.setItem("mc_user", JSON.stringify(u));
    setUser(u);
    setView("friends");
    queryClient.invalidateQueries({ queryKey: ["/api/friends", u.id] });
  }, [queryClient]);

  const fetchPendingRequests = useCallback(async (userId: number) => {
    try {
      const res = await fetch(`/api/friends/pending/${userId}`);
      if (res.ok) {
        const data = await res.json();
        if (data.length > 0) setShowRequestModal(true);
        setPendingRequests(data);
      }
    } catch (err) {
      console.error("Failed to fetch pending requests:", err);
    }
  }, []);

  // Check sessionStorage first, then Google auth
  useEffect(() => {
    const savedUser = sessionStorage.getItem("mc_user");
    if (savedUser) {
      const parsed = JSON.parse(savedUser);
      setUser(parsed);
      setView("friends");
      fetchPendingRequests(parsed.id);
    }
  }, [fetchPendingRequests]);

  // If logged in via Google and no local session, auto-login
  useEffect(() => {
    if (googleLoading || user) return;
    if (googleUser) {
      loginUser(googleUser);
      fetchPendingRequests(googleUser.id);
    }
  }, [googleUser, googleLoading, user, loginUser, fetchPendingRequests]);

  // Poll for friend requests every 5 seconds
  useEffect(() => {
    if (!user) return;
    const interval = setInterval(() => fetchPendingRequests(user.id), 5000);
    return () => clearInterval(interval);
  }, [user, fetchPendingRequests]);

  const handleAcceptRequest = async (requestId: number) => {
    try {
      await apiRequest("POST", "/api/friends/accept", { requestId });
      setPendingRequests(p => {
        const remaining = p.filter(r => r.id !== requestId);
        if (remaining.length === 0) setShowRequestModal(false);
        return remaining;
      });
      if (user) queryClient.invalidateQueries({ queryKey: ["/api/friends", user.id] });
    } catch (err) {
      console.error("Failed to accept:", err);
    }
  };

  const handleDeclineRequest = async (requestId: number) => {
    try {
      await apiRequest("POST", "/api/friends/decline", { requestId });
      setPendingRequests(p => {
        const remaining = p.filter(r => r.id !== requestId);
        if (remaining.length === 0) setShowRequestModal(false);
        return remaining;
      });
    } catch (err) {
      console.error("Failed to decline:", err);
    }
  };

  const toggleTrait = (trait: string, list: string[], setList: (l: string[]) => void) => {
    setList(list.includes(trait) ? list.filter(t => t !== trait) : [...list, trait]);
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
      loginUser(newUser);
      fetchPendingRequests(newUser.id);
    } catch (error) {
      console.error("Failed to join:", error);
    }
  };

  const handleStartCall = (friend: User) => {
    sessionStorage.setItem("mc_friend_call", JSON.stringify(friend));
    setLocation("/chat");
  };

  const handleLogout = () => {
    if (user) {
      localStorage.setItem("mc_saved_username", user.username);
      localStorage.setItem("mc_saved_traits", JSON.stringify(user.traits || []));
      localStorage.setItem("mc_saved_looking_for", JSON.stringify(user.lookingFor || []));
    }
    sessionStorage.removeItem("mc_user");
    setUser(null);
    setView("login");
    setPendingRequests([]);
    setShowRequestModal(false);
    // If Google-authed, sign out from Google too
    if (googleUser) {
      window.location.href = "/api/logout";
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 py-20 relative overflow-hidden">
      <div className="fixed top-0 left-0 right-0 h-4 bg-[#528d36] border-b-4 border-[#3c6b24] shadow-lg z-10" />

      {/* Pixel Trees */}
      <div className="pixel-tree" style={{ left: '8%', bottom: '20%' }} />
      <div className="pixel-tree" style={{ left: '22%', bottom: '15%', transform: 'scale(1.3)' }} />
      <div className="pixel-tree" style={{ right: '12%', bottom: '25%', transform: 'scale(0.9)' }} />
      <div className="pixel-tree" style={{ right: '4%', bottom: '12%' }} />

      <div className="max-w-4xl w-full text-center space-y-8 relative z-10">
        <h1 className="text-5xl md:text-6xl text-white mc-text-shadow tracking-widest leading-tight">
          MC<br />MEETUP
        </h1>

        {view === "login" ? (
          <McPanel className="p-6">
            <form onSubmit={handleJoin} className="flex flex-col gap-8">

              {/* Install App button */}
              <button
                type="button"
                onClick={handleInstall}
                className="w-full flex items-center justify-center gap-3 bg-[#528d36] border-4 border-[#3c6b24] text-white font-display text-xs py-3 px-6 hover:bg-[#3c6b24] transition-colors active:translate-y-[2px]"
              >
                <Download className="w-5 h-5" />
                INSTALL APP
              </button>

              {/* Google Login */}
              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  onClick={googleLogin}
                  className="w-full flex items-center justify-center gap-3 bg-white text-[#3c3c3c] border-4 border-[#8b8b8b] py-3 px-6 font-display text-xs hover:bg-gray-100 transition-colors active:translate-y-[2px]"
                >
                  <SiGoogle className="w-5 h-5 text-[#4285F4]" />
                  SIGN IN WITH GOOGLE
                </button>

                <div className="flex items-center gap-3">
                  <div className="flex-1 h-[2px] bg-[#8b8b8b]" />
                  <span className="font-display text-[10px] text-[#3c3c3c]">OR</span>
                  <div className="flex-1 h-[2px] bg-[#8b8b8b]" />
                </div>
              </div>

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
                      <button key={trait} type="button"
                        onClick={() => toggleTrait(trait, myTraits, setMyTraits)}
                        className={`px-3 py-1 font-body text-lg border-2 transition-all ${myTraits.includes(trait) ? "bg-[#528d36] border-[#3c6b24] text-white" : "bg-[#c6c6c6] border-[#8b8b8b] text-[#3c3c3c]"}`}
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
                      <button key={trait} type="button"
                        onClick={() => toggleTrait(trait, lookingFor, setLookingFor)}
                        className={`px-3 py-1 font-body text-lg border-2 transition-all ${lookingFor.includes(trait) ? "bg-[#3498db] border-[#2980b9] text-white" : "bg-[#c6c6c6] border-[#8b8b8b] text-[#3c3c3c]"}`}
                      >
                        {trait.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <McButton type="submit" isLoading={createUser.isPending}
                disabled={!username.trim() || createUser.isPending}
                className="w-full text-xl py-4">
                <Pickaxe className="w-6 h-6 mr-2" />
                ENTER THE WORLD
              </McButton>
            </form>
          </McPanel>
        ) : (
          <McPanel className="p-6 h-[580px] flex flex-col">
            <div className="flex justify-between items-center mb-4 shrink-0">
              <div className="flex items-center gap-3">
                <h2 className="font-display text-sm text-[#111]">
                  {user?.username.toUpperCase()}
                </h2>
                {pendingRequests.length > 0 && (
                  <button onClick={() => setShowRequestModal(true)} className="relative">
                    <Bell className="w-5 h-5 text-yellow-600" />
                    <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] rounded-full w-4 h-4 flex items-center justify-center font-display">
                      {pendingRequests.length}
                    </span>
                  </button>
                )}
              </div>
              <div className="flex gap-2">
                <McButton onClick={() => setLocation("/chat")} className="!py-2 !px-3 !text-[10px] bg-[#3498db]">
                  <Users className="w-3 h-3 mr-1" />
                  FIND MATCH
                </McButton>
                <McButton onClick={handleLogout} className="!py-2 !px-3 !text-[10px] bg-[#e74c3c]">
                  LOGOUT
                </McButton>
              </div>
            </div>

            {user && <Friends user={user} onStartCall={handleStartCall} />}
          </McPanel>
        )}
      </div>

      {showRequestModal && (
        <FriendRequestModal
          requests={pendingRequests}
          onAccept={handleAcceptRequest}
          onDecline={handleDeclineRequest}
          onClose={() => setShowRequestModal(false)}
        />
      )}

      {/* Install instructions modal */}
      {showInstallTip && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-[#c6c6c6] border-4 border-[#8b8b8b] max-w-sm w-full shadow-2xl" style={{ boxShadow: "inset -2px -4px 0 #373737, inset 2px 2px 0 #fff" }}>
            <div className="bg-[#3c6b24] px-4 py-2 flex items-center justify-between">
              <span className="font-display text-[10px] text-white">INSTALL MC MEETUP</span>
              <button onClick={() => setShowInstallTip(false)} className="text-white hover:text-gray-300">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="flex items-center gap-3">
                <img src="/icons/icon-72.png" alt="MC MeetUp" className="w-12 h-12 border-2 border-[#8b8b8b]" />
                <div>
                  <p className="font-display text-xs text-[#1a1a1a]">MC MeetUp</p>
                  <p className="font-body text-lg text-[#555]">mcmeetup.replit.app</p>
                </div>
              </div>
              <p className="font-body text-xl text-[#3c3c3c]">Install this app on your device for quick access anytime.</p>
              <div className="space-y-2">
                <p className="font-display text-[9px] text-[#528d36]">ON PC (CHROME OR EDGE):</p>
                <p className="font-body text-lg text-[#3c3c3c]">Click the ⊕ icon in the address bar, or go to browser menu → "Install MC MeetUp"</p>
              </div>
              <div className="space-y-2">
                <p className="font-display text-[9px] text-[#3498db]">ON IPHONE / IPAD:</p>
                <p className="font-body text-lg text-[#3c3c3c]">Open in Safari → tap Share → "Add to Home Screen"</p>
              </div>
              <div className="space-y-2">
                <p className="font-display text-[9px] text-[#e67e22]">ON ANDROID:</p>
                <p className="font-body text-lg text-[#3c3c3c]">Open in Chrome → tap menu → "Add to Home Screen" or "Install app"</p>
              </div>
              <button
                onClick={() => setShowInstallTip(false)}
                className="w-full bg-[#8b8b8b] border-2 border-[#373737] text-white font-display text-[10px] py-2 hover:bg-[#6b6b6b] transition-colors"
              >
                CLOSE
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
