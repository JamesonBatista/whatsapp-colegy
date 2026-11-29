import { doc, onSnapshot, type Unsubscribe } from "firebase/firestore";
import { useSyncExternalStore } from "react";
import { db } from "../firebase";
import { toUser } from "./convert";
import type { UserProfile } from "../types";

const profiles = new Map<string, UserProfile | null>();
const unsubscribes = new Map<string, Unsubscribe>();
const listeners = new Set<() => void>();
let version = 0;

function notify() {
  version++;
  listeners.forEach((listener) => listener());
}

function ensureSubscribed(uid: string) {
  if (unsubscribes.has(uid)) return;
  const unsubscribe = onSnapshot(
    doc(db, "users", uid),
    (snap) => {
      profiles.set(uid, snap.exists() ? toUser(snap) : null);
      notify();
    },
    () => {
      profiles.set(uid, null);
      notify();
    },
  );
  unsubscribes.set(uid, unsubscribe);
}

export function clearUserStore() {
  unsubscribes.forEach((unsubscribe) => unsubscribe());
  unsubscribes.clear();
  profiles.clear();
  notify();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getVersion() {
  return version;
}

export function useUserProfile(uid: string | null | undefined): UserProfile | null | undefined {
  useSyncExternalStore(subscribe, getVersion);
  if (!uid) return null;
  ensureSubscribed(uid);
  return profiles.has(uid) ? profiles.get(uid) : undefined;
}

export function useUserName(uid: string | null | undefined, fallback = "Contato"): string {
  const profile = useUserProfile(uid);
  return profile?.displayName ?? fallback;
}
