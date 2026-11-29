import {
  collection,
  doc,
  getDoc,
  increment,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { db } from "../firebase";
import { directChatId } from "./format";
import type { MessageType } from "../types";

export interface OutgoingMessage {
  type: MessageType;
  text?: string;
  mediaData?: string;
  duration?: number;
  width?: number;
  height?: number;
}

export async function ensureDirectChat(selfUid: string, otherUid: string): Promise<string> {
  const id = directChatId(selfUid, otherUid);
  const chatRef = doc(db, "chats", id);
  const snap = await getDoc(chatRef);
  if (!snap.exists()) {
    await setDoc(chatRef, {
      isGroup: false,
      members: [selfUid, otherUid].sort(),
      name: null,
      createdBy: selfUid,
      createdAt: serverTimestamp(),
      lastMessage: null,
      lastMessageAt: null,
      unread: {},
      lastReadAt: {},
    });
  }
  return id;
}

export async function createGroup(selfUid: string, name: string, memberUids: string[]): Promise<string> {
  const members = Array.from(new Set([selfUid, ...memberUids]));
  const chatRef = doc(collection(db, "chats"));
  await setDoc(chatRef, {
    isGroup: true,
    members,
    name: name.trim(),
    createdBy: selfUid,
    createdAt: serverTimestamp(),
    lastMessage: null,
    lastMessageAt: null,
    unread: {},
    lastReadAt: {},
  });
  return chatRef.id;
}

export async function sendMessage(
  chatId: string,
  members: string[],
  senderId: string,
  message: OutgoingMessage,
): Promise<void> {
  const chatRef = doc(db, "chats", chatId);
  const messageRef = doc(collection(chatRef, "messages"));
  const text = message.text ?? "";

  const payload: Record<string, unknown> = {
    senderId,
    type: message.type,
    text,
    createdAt: serverTimestamp(),
  };
  if (message.mediaData) payload.mediaData = message.mediaData;
  if (message.duration !== undefined) payload.duration = message.duration;
  if (message.width !== undefined) payload.width = message.width;
  if (message.height !== undefined) payload.height = message.height;

  const chatUpdate: Record<string, unknown> = {
    lastMessage: { text, type: message.type, senderId },
    lastMessageAt: serverTimestamp(),
  };
  for (const member of members) {
    if (member !== senderId) chatUpdate[`unread.${member}`] = increment(1);
  }

  const batch = writeBatch(db);
  batch.set(messageRef, payload);
  batch.update(chatRef, chatUpdate);
  await batch.commit();
}

export async function markChatRead(chatId: string, uid: string): Promise<void> {
  await updateDoc(doc(db, "chats", chatId), {
    [`unread.${uid}`]: 0,
    [`lastReadAt.${uid}`]: serverTimestamp(),
  });
}
