import { useEffect, useRef, useState } from "react";
import { McButton, McInput, McSpinner } from "@/components/McComponents";
import type { User } from "@shared/schema";
import { Send, Video } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

interface FriendsProps {
  user: User;
  onStartCall: (friend: User) => void;
}

export default function Friends({ user, onStartCall }: FriendsProps) {
  const [selectedFriend, setSelectedFriend] = useState<User | null>(null);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<Array<{ senderId: number; senderName: string; content: string }>>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  const { data: friends = [], isLoading, refetch } = useQuery<User[]>({
    queryKey: ["/api/friends", user.id],
    enabled: !!user.id,
    staleTime: 0,
    refetchInterval: 5000,
  });

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || !selectedFriend) return;
    const newMsg = { senderId: user.id, senderName: user.username, content: draft };
    setMessages(prev => [...prev, newMsg]);
    setDraft("");
  };

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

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
              onClick={() => {
                setSelectedFriend(friend);
                setMessages([]);
              }}
              className={`w-full mc-panel-inset p-3 text-left font-body text-lg transition-all border-0 ${
                selectedFriend?.id === friend.id
                  ? "!bg-[#528d36] text-white"
                  : "text-white hover:opacity-80"
              }`}
            >
              {friend.username}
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
            {messages.length === 0 && (
              <div className="text-center font-body text-lg text-gray-400 py-4">Say hello!</div>
            )}
            {messages.map((msg, i) => (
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
            <McButton type="submit" disabled={!draft.trim()} className="!px-3">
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
