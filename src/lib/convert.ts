import type { DocumentData, DocumentSnapshot, QueryDocumentSnapshot, Timestamp } from "firebase/firestore";
import type { Chat, Message, UserProfile } from "../types";

function toDate(value: unknown): Date | null {
  if (value && typeof (value as Timestamp).toDate === "function") {
    return (value as Timestamp).toDate();
  }
  return null;
}

type AnySnap = DocumentSnapshot<DocumentData> | QueryDocumentSnapshot<DocumentData>;

export function toUser(snap: AnySnap): UserProfile | null {
  const data = snap.data({ serverTimestamps: "estimate" });
  if (!data) return null;
  return {
    uid: snap.id,
    username: data.username ?? "",
    displayName: data.displayName ?? data.username ?? "",
    status: data.status ?? "pending",
    createdAt: toDate(data.createdAt),
    lastSeen: toDate(data.lastSeen),
    photoData: data.photoData ?? null,
  };
}

export function toChat(snap: AnySnap): Chat | null {
  const data = snap.data({ serverTimestamps: "estimate" });
  if (!data) return null;
  const lastReadAt: Record<string, Date> = {};
  for (const [uid, value] of Object.entries(data.lastReadAt ?? {})) {
    const date = toDate(value);
    if (date) lastReadAt[uid] = date;
  }
  return {
    id: snap.id,
    isGroup: data.isGroup === true,
    members: Array.isArray(data.members) ? data.members : [],
    name: data.name ?? null,
    createdBy: data.createdBy ?? "",
    createdAt: toDate(data.createdAt),
    lastMessage: data.lastMessage ?? null,
    lastMessageAt: toDate(data.lastMessageAt),
    unread: data.unread ?? {},
    lastReadAt,
  };
}

export function toMessage(snap: QueryDocumentSnapshot<DocumentData>): Message {
  const data = snap.data({ serverTimestamps: "estimate" });
  return {
    id: snap.id,
    senderId: data.senderId,
    type: data.type,
    text: data.text ?? "",
    mediaData: data.mediaData ?? null,
    duration: data.duration ?? null,
    width: data.width ?? null,
    height: data.height ?? null,
    createdAt: toDate(data.createdAt) ?? new Date(),
    pending: snap.metadata.hasPendingWrites,
  };
}

export function chatSortTime(chat: Chat): number {
  return (chat.lastMessageAt ?? chat.createdAt ?? new Date(0)).getTime();
}
