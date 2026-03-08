import { McPanel, McButton } from "./McComponents";
import { X } from "lucide-react";

interface FriendRequest {
  id: number;
  senderId: number;
  senderName: string;
  createdAt: string;
}

export function FriendRequestModal({
  requests,
  onAccept,
  onDecline,
  onClose,
}: {
  requests: FriendRequest[];
  onAccept: (id: number) => void;
  onDecline: (id: number) => void;
  onClose: () => void;
}) {
  if (requests.length === 0) return null;

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <McPanel className="max-w-md w-full p-6 space-y-6">
        <div className="flex justify-between items-center">
          <h2 className="font-display text-xl">FRIEND REQUESTS</h2>
          <button onClick={onClose} className="text-[#3c3c3c] hover:text-black">
            <X className="w-6 h-6" />
          </button>
        </div>
        
        <div className="space-y-3 max-h-[400px] overflow-y-auto">
          {requests.map((req) => (
            <div key={req.id} className="mc-panel-inset p-4 flex justify-between items-center">
              <div className="text-white font-body text-lg">{req.senderName}</div>
              <div className="flex gap-2">
                <McButton
                  onClick={() => onAccept(req.id)}
                  className="!py-1 !px-2 !text-xs bg-[#528d36]"
                >
                  YES
                </McButton>
                <McButton
                  onClick={() => onDecline(req.id)}
                  className="!py-1 !px-2 !text-xs bg-[#e74c3c]"
                >
                  NO
                </McButton>
              </div>
            </div>
          ))}
        </div>
      </McPanel>
    </div>
  );
}
