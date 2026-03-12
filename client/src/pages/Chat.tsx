import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { useChatWebSocket } from "@/hooks/use-websocket";
import { McButton, McInput, McPanel, McSpinner } from "@/components/McComponents";
import type { User } from "@shared/schema";
import { Send, Users, XSquare, LogOut, UserPlus, CheckCircle, Video, History, MessageSquare } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useQuery } from "@tanstack/react-query";

export default function Chat() {
  const [, setLocation] = useLocation();
  const [user, setUser] = useState<User | null>(null);
  const [draft, setDraft] = useState("");
  const [friendRequested, setFriendRequested] = useState(false);
  const [view, setView] = useState<"chat" | "history">("chat");
  const [useCamera, setUseCamera] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);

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

  const { data: history } = useQuery({
    queryKey: ["/api/matches/history", user?.id],
    enabled: !!user?.id && view === "history"
  });

  useEffect(() => {
    if (status === "matched") {
      setFriendRequested(false);
    }
  }, [status]);

  useEffect(() => {
    if (useCamera && localVideoRef.current) {
      navigator.mediaDevices.getUserMedia({ video: true, audio: true })
        .then(stream => {
          if (localVideoRef.current) localVideoRef.current.srcObject = stream;
        })
        .catch(err => console.error("Camera error:", err));
    }
  }, [useCamera, status]);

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
    if (user) {
      localStorage.setItem("mc_saved_username", user.username);
      localStorage.setItem("mc_saved_traits", JSON.stringify(user.traits || []));
      localStorage.setItem("mc_saved_looking_for", JSON.stringify(user.lookingFor || []));
    }
    sessionStorage.removeItem("mc_user");
    setLocation("/");
  };

  if (!user) return null;

  return (
    <div className="h-screen flex flex-col overflow-hidden relative">
      {/* Pixel Trees Background */}
      <div className="pixel-tree" style={{ left: '5%', bottom: '10%' }} />
      <div className="pixel-tree" style={{ right: '5%', bottom: '10%' }} />

      {/* Navbar */}
      <header className="bg-[#c6c6c6] border-b-4 border-[#555] p-4 flex justify-between items-center z-10 shrink-0 shadow-lg">
        <div className="flex items-center gap-4">
          <h1 className="font-display text-xl hidden sm:block text-[#111]">MC MEETUP</h1>
          <div className="mc-panel-inset px-3 py-1 text-sm font-display bg-[#313131] flex gap-4">
            <div><span className="text-green-400">PLAYING AS:</span> {user.username}</div>
          </div>
        </div>
        <div className="flex gap-2">
          <McButton onClick={() => setView(view === "chat" ? "history" : "chat")} className="!py-2 !px-4 !text-xs">
            {view === "chat" ? <History className="w-4 h-4 mr-2" /> : <MessageSquare className="w-4 h-4 mr-2" />}
            {view === "chat" ? "HISTORY" : "CHAT"}
          </McButton>
          <McButton onClick={handleLogout} className="!py-2 !px-4 !text-xs bg-[#e74c3c] hover:bg-[#c0392b]">
            <LogOut className="w-4 h-4 mr-2" />
            QUIT
          </McButton>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex items-center justify-center p-4 md:p-8 relative z-10">
        <McPanel className="w-full max-w-6xl h-full max-h-[800px] flex flex-col p-2 md:p-4">
          
          {view === "history" ? (
            <div className="flex-1 flex flex-col overflow-hidden">
              <h2 className="font-display text-xl mb-4">MATCH HISTORY</h2>
              <div className="flex-1 overflow-y-auto space-y-4">
                {history?.map((match: any) => (
                  <div key={match.id} className="mc-panel-inset p-4">
                    <div className="flex justify-between font-display text-xs mb-2">
                      <span>WITH: {match.partnerName}</span>
                      <span>{new Date(match.createdAt).toLocaleDateString()}</span>
                    </div>
                    <div className="font-body text-lg opacity-80">
                      {match.messages.slice(-1)[0]?.content || "No messages"}
                    </div>
                  </div>
                ))}
                {!history?.length && <div className="text-center py-20 font-body text-2xl">No history yet!</div>}
              </div>
            </div>
          ) : (
            <>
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
                <div className="flex-1 flex flex-col md:flex-row gap-4 min-h-0">
                  {/* Video Area */}
                  <div className="md:w-1/3 flex flex-col gap-4">
                    <div className="relative aspect-video bg-black rounded-lg overflow-hidden border-4 border-[#555]">
                      <video ref={localVideoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                      <div className="absolute bottom-2 left-2 bg-black/50 px-2 py-1 text-xs font-display text-white">YOU</div>
                    </div>
                    <div className="relative aspect-video bg-black rounded-lg overflow-hidden border-4 border-[#555]">
                      <video ref={remoteVideoRef} autoPlay playsInline className="w-full h-full object-cover" />
                      <div className="absolute bottom-2 left-2 bg-black/50 px-2 py-1 text-xs font-display text-white">{partner?.username.toUpperCase()}</div>
                    </div>
                    <McButton onClick={() => setUseCamera(!useCamera)} className={`!py-2 ${useCamera ? "bg-green-600" : ""}`}>
                      <Video className="w-4 h-4 mr-2" />
                      {useCamera ? "CAMERA ON" : "CAMERA OFF"}
                    </McButton>
                  </div>

                  {/* Chat Area */}
                  <div className="flex-1 flex flex-col min-h-0">
                    <div className="shrink-0 pb-2 border-b-4 border-[#8b8b8b] mb-4 flex justify-between items-center">
                      <h3 className="font-display text-sm md:text-base">
                        CHAT WITH <span className="text-blue-800">{partner?.username.toUpperCase()}</span>
                      </h3>
                      <McButton onClick={handleAddFriend} disabled={friendRequested} className={`!py-1 !px-3 !text-[10px] ${friendRequested ? "bg-[#528d36]" : "bg-[#3498db]"}`}>
                        {friendRequested ? <><CheckCircle className="w-3 h-3 mr-1" /> ADDED</> : <><UserPlus className="w-3 h-3 mr-1" /> ADD FRIEND</>}
                      </McButton>
                    </div>

                    <div ref={scrollRef} className="flex-1 overflow-y-auto mc-panel-inset p-4 space-y-3 mb-4 bg-[#2b2b2b]">
                      {messages.map((msg) => (
                        <div key={msg.id} className="font-body text-xl break-words">
                          {msg.isSystem ? <span className="text-yellow-400 font-bold block text-center my-4">*** {msg.content} ***</span> : (
                            <div>
                              <span className={msg.senderId === user.id ? "text-blue-400" : "text-red-400"}>{msg.senderId === user.id ? "You" : partner?.username}</span>
                              <span className="text-gray-400">: </span>
                              <span className="text-white">{msg.content}</span>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    <form onSubmit={handleSend} className="shrink-0 flex gap-2 md:gap-4">
                      <McButton type="button" onClick={disconnectMatch} className="!px-3" title="Disconnect">
                        <XSquare className="w-5 h-5" />
                      </McButton>
                      <McInput autoFocus className="flex-1 min-w-0" placeholder="Type a message..." value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={500} />
                      <McButton type="submit" disabled={!draft.trim()} className="!px-3">
                        <Send className="w-5 h-5" />
                      </McButton>
                    </form>
                  </div>
                </div>
              )}
            </>
          )}
        </McPanel>
      </main>
    </div>
  );
}
