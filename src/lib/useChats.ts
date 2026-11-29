import { useEffect, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "../firebase";
import { chatSortTime, toChat } from "./convert";
import type { Chat } from "../types";

export function useChats(uid: string | undefined): { chats: Chat[]; loading: boolean } {
  const [chats, setChats] = useState<Chat[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!uid) return;
    setLoading(true);
    return onSnapshot(
      query(collection(db, "chats"), where("members", "array-contains", uid)),
      (snap) => {
        const next = snap.docs
          .map((d) => toChat(d))
          .filter((chat): chat is Chat => chat !== null)
          .filter((chat) => chat.lastMessageAt !== null || chat.isGroup)
          .sort((a, b) => chatSortTime(b) - chatSortTime(a));
        setChats(next);
        setLoading(false);
      },
      () => setLoading(false),
    );
  }, [uid]);

  return { chats, loading };
}
