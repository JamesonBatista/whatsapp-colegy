import { createContext, useContext, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { addDoc, collection, deleteDoc, doc, onSnapshot, orderBy, query, serverTimestamp, setDoc } from "firebase/firestore";
import { useAuth } from "../auth/AuthContext";
import { db } from "../firebase";

export interface Wallpaper {
  kind: "preset" | "image";
  value: string;
}

export interface WallpaperPreset {
  id: string;
  label: string;
  css: string;
  dark?: boolean;
}

export const DEFAULT_WALLPAPER_ID = "padrao";

export const WALLPAPER_PRESETS: WallpaperPreset[] = [
  { id: "padrao", label: "Padrão", css: "var(--chat-bg)" },
  { id: "menta", label: "Menta", css: "linear-gradient(160deg, #d7f5e8, #b4e8d1)" },
  { id: "ceu", label: "Céu", css: "linear-gradient(160deg, #d8ecff, #b5d6f8)" },
  { id: "rosa", label: "Rosa", css: "linear-gradient(160deg, #ffe0ec, #ffc2d8)" },
  { id: "lavanda", label: "Lavanda", css: "linear-gradient(160deg, #eadcff, #cfb8f5)" },
  { id: "sol", label: "Sol", css: "linear-gradient(160deg, #fff3c4, #ffd98a)" },
  { id: "noite", label: "Noite", css: "linear-gradient(160deg, #1d2b4a, #0e1630)", dark: true },
  { id: "floresta", label: "Floresta", css: "linear-gradient(160deg, #1f4a3a, #0f2a21)", dark: true },
];

export function wallpaperStyle(wallpaper: Wallpaper | null): CSSProperties {
  if (wallpaper?.kind === "image") {
    return {
      backgroundImage: `url("${wallpaper.value}")`,
      backgroundSize: "cover",
      backgroundPosition: "center",
    };
  }
  const preset = WALLPAPER_PRESETS.find((item) => item.id === wallpaper?.value) ?? WALLPAPER_PRESETS[0];
  return { background: preset.css };
}

export function wallpaperIsDark(wallpaper: Wallpaper | null): boolean {
  if (wallpaper?.kind !== "preset") return false;
  return WALLPAPER_PRESETS.find((item) => item.id === wallpaper.value)?.dark === true;
}

export interface CustomSticker {
  id: string;
  data: string;
}

interface SettingsValue {
  wallpaper: Wallpaper | null;
  stickers: CustomSticker[];
  saveWallpaper: (wallpaper: Wallpaper | null) => Promise<void>;
  addSticker: (data: string) => Promise<void>;
  removeSticker: (id: string) => Promise<void>;
}

const SettingsContext = createContext<SettingsValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth();
  const uid = user?.uid;
  const approved = profile?.status === "approved";
  const [wallpaper, setWallpaper] = useState<Wallpaper | null>(null);
  const [stickers, setStickers] = useState<CustomSticker[]>([]);

  useEffect(() => {
    if (!uid || !approved) {
      setWallpaper(null);
      setStickers([]);
      return;
    }
    const stopSettings = onSnapshot(
      doc(db, "userSettings", uid),
      (snap) => {
        const value = snap.data()?.wallpaper;
        setWallpaper(value && typeof value.value === "string" ? { kind: value.kind, value: value.value } : null);
      },
      () => setWallpaper(null),
    );
    const stopStickers = onSnapshot(
      query(collection(db, "users", uid, "stickers"), orderBy("createdAt", "desc")),
      (snap) => setStickers(snap.docs.map((d) => ({ id: d.id, data: d.data({ serverTimestamps: "estimate" }).data as string }))),
      () => setStickers([]),
    );
    return () => {
      stopSettings();
      stopStickers();
    };
  }, [uid, approved]);

  const value = useMemo<SettingsValue>(
    () => ({
      wallpaper,
      stickers,
      saveWallpaper: async (next) => {
        if (!uid) return;
        if (next === null) {
          await deleteDoc(doc(db, "userSettings", uid));
        } else {
          await setDoc(doc(db, "userSettings", uid), { wallpaper: next });
        }
      },
      addSticker: async (data) => {
        if (!uid) return;
        await addDoc(collection(db, "users", uid, "stickers"), { data, createdAt: serverTimestamp() });
      },
      removeSticker: async (id) => {
        if (!uid) return;
        await deleteDoc(doc(db, "users", uid, "stickers", id));
      },
    }),
    [wallpaper, stickers, uid],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsValue {
  const value = useContext(SettingsContext);
  if (!value) throw new Error("useSettings must be used inside SettingsProvider");
  return value;
}

