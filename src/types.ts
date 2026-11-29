export type UserStatus = "pending" | "approved" | "blocked";

export interface UserProfile {
  uid: string;
  username: string;
  displayName: string;
  status: UserStatus;
  createdAt: Date | null;
  lastSeen: Date | null;
  photoData: string | null;
}

export type MessageType = "text" | "image" | "audio" | "sticker";

export interface LastMessage {
  text: string;
  type: MessageType;
  senderId: string;
}

export interface Chat {
  id: string;
  isGroup: boolean;
  members: string[];
  name: string | null;
  createdBy: string;
  createdAt: Date | null;
  lastMessage: LastMessage | null;
  lastMessageAt: Date | null;
  unread: Record<string, number>;
  lastReadAt: Record<string, Date>;
}

export interface Message {
  id: string;
  senderId: string;
  type: MessageType;
  text: string;
  mediaData: string | null;
  duration: number | null;
  width: number | null;
  height: number | null;
  createdAt: Date;
  pending: boolean;
}

export type CallType = "audio" | "video";
export type CallStatus = "ringing" | "active" | "ended" | "rejected" | "missed";

export interface SessionDescription {
  type: RTCSdpType;
  sdp: string;
}
