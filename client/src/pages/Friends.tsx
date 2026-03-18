import { useEffect, useRef, useState } from "react";
import { McButton, McInput, McSpinner } from "@/components/McComponents";
import type { User, DirectMessage } from "@shared/schema";
import { Send, Video } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

interface FriendMessage {
  senderId: number;
  senderName: string;
  content: string;
}

interface FriendsProps {
  user: User;
  onStartCall: (friend: User) => void;
}

async function requestNotificationPermission() {
  if ("Notification" in window && Notification.permission === "default") {
    await Notification.requestPermission();
  }
}

function showBrowserNotification(title: string, body: string) {
  if ("Notification" in window && Notification.permission === "granted" && document.hidden) {
    new Notification(title, { body, icon: "/favicon.ico" });
  }
}

export default function Friends({ user, onStartCall }: FriendsProps) {
  const [selectedFriend, setSelectedFriend] = useState<User | null>(null);
  const [draft, setDraft] = useState("");
  const [rtMessages, setRtMessages] = useState<Record<number, FriendMessage[]>>({});
  const [wsReady, setWsReady] = useState(false);
  const [unreadFrom, setUnreadFrom] = useState<Set<number>>(new Set());
  const scrollRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const selectedFriendRef = useRef<User | null>(null);
  const queryClient = useQueryClient();

  useEffect(() => { selectedFriendRef.current = selectedFriend; }, [selectedFriend]);

  const { data: friends = [], isLoading } = useQuery<User[]>({
    queryKey: ["/api/friends", user.id],
    enabled: !!user.id,
    staleTime: 0,
    refetchInterval: 5000,
  });

  // Load DM history from DB when a friend is selected
  const { data: history = [], isLoading: historyLoading } = useQuery<DirectMessage[]>({
    queryKey: ["/api/dm", user.id, selectedFriend?.id],
    enabled: !!selectedFriend,
    staleTime: 0,
    queryFn: async () => {
      const res = await fetch(`/api/dm/${user.id}/${selectedFriend!.id}`);
      return res.json();
    }
  });

  useEffect(() => {
    requestNotificationPermission();
  }, []);

  // WebSocket for real-time messages
  useEffect(() => {
    if (!user?.id) return;
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const socket = new WebSocket(`${protocol}//${window.location.host}/ws`);

    socket.onopen = () => {
      socket.send(JSON.stringify({ type: "register", data: { userId: user.id } }));
      setWsReady(true);
    };

    socket.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data);
        const data = msg.payload || msg.data;
        if (msg.type === "friendMessage") {
          const { senderId, senderName, content } = data;
          setRtMessages(prev => ({
            ...prev,
            [senderId]: [...(prev[senderId] || []), { senderId, senderName, content }]
          }));
          // Show notification + unread dot if not currently chatting with them
          if (selectedFriendRef.current?.id !== senderId) {
            setUnreadFrom(prev => new Set([...prev, senderId]));
            showBrowserNotification(`${senderName} sent you a message`, content);
          } else {
            // Invalidate DM history so it re-fetches
            queryClient.invalidateQueries({ queryKey: ["/api/dm", user.id, senderId] });
          }
        }
      } catch {}
    };

    socket.onclose = () => setWsReady(false);
    wsRef.current = socket;
    return () => { socket.close(); };
  }, [user.id, queryClient]);

  // Merge DB history + real-time messages for selected friend
  const dbMsgs: FriendMessage[] = history.map(m => ({
    senderId: m.senderId,
    senderName: m.senderId === user.id ? user.username : (selectedFriend?.username || ""),
    content: m.content,
  }));

  // Deduplicate: rt messages already in DB should not be shown twice
  // We key by content+senderId since we don't store rt msg IDs
  const dbKeys = new Set(dbMsgs.map(m => `${m.senderId}:${m.content}`));
  const rtOnly = (rtMessages[selectedFriend?.id ?? -1] || []).filter(m => {
    const key = `${m.senderId}:${m.content}`;
    return !dbKeys.has(key);
  });

  const currentMessages = selectedFriend ? [...dbMsgs, ...rtOnly] : [];

  const handleSelectFriend = (friend: User) => {
    setSelectedFriend(friend);
    setUnreadFrom(prev => { const next = new Set(prev); next.delete(friend.id); return next; });
    queryClient.invalidateQueries({ queryKey: ["/api/dm", user.id, friend.id] });
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || !selectedFriend || !wsRef.current) return;
    const content = draft.trim();
    wsRef.current.send(JSON.stringify({
      type: "friendMessage",
      data: { senderId: user.id, receiverId: selectedFriend.id, content }
    }));
    // Optimistically add to rt messages (will be deduped after DB fetch)
    setRtMessages(prev => ({
      ...prev,
      [selectedFriend.id]: [...(prev[selectedFriend.id] || []), {
        senderId: user.id, senderName: user.username, content
      }]
    }));
    setDraft("");
    // Refresh history after a short delay to pick up the saved message
    setTimeout(() => {
      queryClient.invalidateQueries({ queryKey: ["/api/dm", user.id, selectedFriend.id] });
    }, 500);
  };

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [currentMessages.length]);

  return (
    <div className="flex-1 flex gap-4 min-h-0 overflow-hidden">
      {/* Friends List */}
      <div className="w-1/3 flex flex-col">
        <h3 className="font-display text-xs mb-4 text-[#3c3c3c]">YOUR FRIENDS</h3>
        <div className="flex-1 overflow-y-auto space-y-2">
          {isLoading && <McSpinner />}
          {!isLoading && friends.map((friend) => (
            <button
              key={friend.id}
              onClick={() => handleSelectFriend(friend)}
              className={`w-full mc-panel-inset p-3 text-left font-body text-lg transition-all border-0 flex justify-between items-center ${
                selectedFriend?.id === friend.id ? "!bg-[#528d36] text-white" : "text-white hover:opacity-80"
              }`}
            >
              <span>{friend.username}</span>
              {unreadFrom.has(friend.id) && (
                <span className="w-2.5 h-2.5 bg-yellow-400 rounded-full shrink-0 animate-pulse" />
              )}
            </button>
          ))}
          {!isLoading && friends.length === 0 && (
            <div className="mc-panel-inset p-4 text-center font-body text-xl text-gray-300">
              No friends yet.<br />
              <span className="text-sm">Add friends in chat!</span>
            </div>
          )}
        </div>
      </div>

      {/* Chat Area */}
      {selectedFriend ? (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="shrink-0 pb-2 border-b-4 border-[#8b8b8b] mb-4 flex justify-between items-center">
            <h3 className="font-display text-sm">{selectedFriend.username.toUpperCase()}</h3>
            <McButton onClick={() => onStartCall(selectedFriend)} className="!py-1 !px-3 !text-xs bg-[#3498db]">
              <Video className="w-4 h-4 mr-1" />
              CALL
            </McButton>
          </div>

          <div ref={scrollRef} className="flex-1 overflow-y-auto mc-panel-inset p-4 space-y-3 mb-4 bg-[#2b2b2b]">
            {historyLoading && <McSpinner />}
            {!historyLoading && currentMessages.length === 0 && (
              <div className="text-center font-body text-lg text-gray-400 py-4">Say hello!</div>
            )}
            {currentMessages.map((msg, i) => (
              <div key={i} className="font-body text-xl break-words">
                <span className={msg.senderId === user.id ? "text-blue-400" : "text-red-400"}>
                  {msg.senderName}
                </span>
                <span className="text-gray-400">: </span>
                <span className="text-white">{msg.content}</span>
              </div>
            ))}
          </div>

          <form onSubmit={handleSend} className="shrink-0 flex gap-2">
            <McInput
              autoFocus
              className="flex-1 min-w-0"
              placeholder="Type a message..."
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={500}
            />
            <McButton type="submit" disabled={!draft.trim() || !wsReady} className="!px-3">
              <Send className="w-5 h-5" />
            </McButton>
          </form>
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center font-display text-sm text-[#3c3c3c]">
            SELECT A FRIEND<br />
            <span className="font-body text-xl mt-2 block">to chat or call</span>
          </div>
        </div>
      )}
    </div>
  );
}
