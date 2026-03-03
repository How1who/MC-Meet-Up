import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { useChatWebSocket } from "@/hooks/use-websocket";
import { McButton, McInput, McPanel, McSpinner } from "@/components/McComponents";
import type { User } from "@shared/schema";
import { Send, Users, XSquare, LogOut, UserPlus, CheckCircle } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

export default function Chat() {
  const [, setLocation] = useLocation();
  const [user, setUser] = useState<User | null>(null);
  const [draft, setDraft] = useState("");
  const [friendRequested, setFriendRequested] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const savedUser = sessionStorage.getItem("mc_user");
    if (!savedUser) {
      setLocation("/");
      return;
    }
    setUser(JSON.parse(savedUser));
  }, [setLocation]);

  const {
    status,
    partner,
    messages,
    joinQueue,
    leaveQueue,
    sendMessage,
    disconnectMatch,
  } = useChatWebSocket(user?.id || null);

  useEffect(() => {
    if (status === "matched") {
      setFriendRequested(false);
    }
  }, [status]);

  // Auto scroll chat to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    sendMessage(draft.trim());
    setDraft("");
  };

  const handleAddFriend = async () => {
    if (!user || !partner) return;
    try {
      await apiRequest("POST", "/api/friends/request", {
        senderId: user.id,
        receiverId: partner.id
      });
      setFriendRequested(true);
    } catch (error) {
      console.error("Failed to send friend request:", error);
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem("mc_user");
    setLocation("/");
  };

  if (!user) return null;

  return (
    <div className="h-screen flex flex-col overflow-hidden">
      {/* Navbar */}
      <header className="bg-[#c6c6c6] border-b-4 border-[#555] p-4 flex justify-between items-center z-10 shrink-0 shadow-lg">
        <div className="flex items-center gap-4">
          <h1 className="font-display text-xl hidden sm:block text-[#111]">MC MEETUP</h1>
          <div className="mc-panel-inset px-3 py-1 text-sm font-display bg-[#313131] flex gap-4">
            <div><span className="text-green-400">PLAYING AS:</span> {user.username}</div>
            {user.traits && user.traits.length > 0 && (
              <div className="hidden md:block"><span className="text-blue-400">TRAITS:</span> {user.traits.join(", ")}</div>
            )}
          </div>
        </div>
        <McButton onClick={handleLogout} className="!py-2 !px-4 !text-xs bg-[#e74c3c] hover:bg-[#c0392b]">
          <LogOut className="w-4 h-4 mr-2" />
          QUIT
        </McButton>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex items-center justify-center p-4 md:p-8 relative">
        <McPanel className="w-full max-w-4xl h-full max-h-[800px] flex flex-col p-2 md:p-4">
          
          {/* Queuing State */}
          {status === "queueing" && (
            <div className="flex-1 flex flex-col items-center justify-center space-y-8 animate-in fade-in">
              <McSpinner />
              <h2 className="font-display text-xl text-center leading-loose">
                SEARCHING FOR<br/>ANOTHER PLAYER...
              </h2>
              <McButton onClick={leaveQueue}>CANCEL</McButton>
            </div>
          )}

          {/* Idle State */}
          {(status === "idle" || status === "connected" || status === "disconnected") && (
            <div className="flex-1 flex flex-col items-center justify-center space-y-8 animate-in fade-in text-center">
              <Users className="w-24 h-24 opacity-50" />
              <h2 className="font-display text-xl text-[#3c3c3c]">
                {status === "disconnected" ? "CONNECTING TO SERVER..." : "READY TO CHAT?"}
              </h2>
              <p className="font-body text-xl max-w-md">
                We'll try to match you with players who have the traits you're looking for!
              </p>
              <McButton 
                onClick={joinQueue} 
                disabled={status === "disconnected"}
                className="text-xl py-6 px-8"
              >
                FIND A MATCH
              </McButton>
            </div>
          )}

          {/* Matched / Chat State */}
          {status === "matched" && (
            <div className="flex-1 flex flex-col min-h-0">
              {/* Chat Header */}
              <div className="shrink-0 pb-2 border-b-4 border-[#8b8b8b] mb-4 flex justify-between items-center">
                <h3 className="font-display text-sm md:text-base">
                  CHAT WITH <span className="text-blue-800">{partner?.username.toUpperCase()}</span>
                </h3>
                
                <McButton 
                  onClick={handleAddFriend} 
                  disabled={friendRequested}
                  className={`!py-1 !px-3 !text-[10px] ${friendRequested ? "bg-[#528d36]" : "bg-[#3498db]"}`}
                >
                  {friendRequested ? (
                    <><CheckCircle className="w-3 h-3 mr-1" /> REQUESTED</>
                  ) : (
                    <><UserPlus className="w-3 h-3 mr-1" /> ADD FRIEND</>
                  )}
                </McButton>
              </div>

              {/* Chat Log */}
              <div 
                ref={scrollRef}
                className="flex-1 overflow-y-auto mc-panel-inset p-4 space-y-3 mb-4 bg-[#2b2b2b]"
              >
                {messages.map((msg) => (
                  <div key={msg.id} className="font-body text-xl md:text-2xl break-words">
                    {msg.isSystem ? (
                      <span className="text-yellow-400 font-bold block text-center my-4">
                        *** {msg.content} ***
                      </span>
                    ) : (
                      <div>
                        <span className={msg.senderId === user.id ? "text-blue-400" : "text-red-400"}>
                          {msg.senderId === user.id ? "You" : partner?.username}
                        </span>
                        <span className="text-gray-400">: </span>
                        <span className="text-white">{msg.content}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Chat Input */}
              <form onSubmit={handleSend} className="shrink-0 flex gap-2 md:gap-4">
                <McButton 
                  type="button" 
                  onClick={disconnectMatch}
                  className="!px-3 md:!px-6"
                  title="Disconnect"
                >
                  <XSquare className="w-5 h-5 md:mr-2" />
                  <span className="hidden md:inline">STOP</span>
                </McButton>
                
                <McInput
                  autoFocus
                  className="flex-1 min-w-0"
                  placeholder="Type a message..."
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  maxLength={500}
                />
                
                <McButton type="submit" disabled={!draft.trim()} className="!px-3 md:!px-6">
                  <span className="hidden md:inline">SEND</span>
                  <Send className="w-5 h-5 md:ml-2" />
                </McButton>
              </form>
            </div>
          )}
        </McPanel>
      </main>
    </div>
  );
}
