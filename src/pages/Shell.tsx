import { useEffect } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { useAuth } from "../auth/AuthContext";
import { db } from "../firebase";
import { ChatList } from "./ChatList";
import { ChatView } from "./ChatView";
import { NewChat } from "./NewChat";
import { NewGroup } from "./NewGroup";
import { AdminPanel } from "./AdminPanel";
import { ProfilePage } from "./ProfilePage";

const HEARTBEAT_MS = 60_000;

function usePresence(uid: string) {
  useEffect(() => {
    const beat = () => {
      if (document.visibilityState === "visible") {
        void updateDoc(doc(db, "users", uid), { lastSeen: serverTimestamp() }).catch(() => undefined);
      }
    };
    beat();
    const id = window.setInterval(beat, HEARTBEAT_MS);
    document.addEventListener("visibilitychange", beat);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", beat);
    };
  }, [uid]);
}

function Placeholder() {
  return (
    <div className="placeholder">
      <img src="/icon.svg" alt="" width={96} height={96} />
      <h2>Colegy Chat</h2>
      <p>Escolha uma conversa ao lado ou comece uma nova.</p>
    </div>
  );
}

export function Shell() {
  const { user } = useAuth();
  const location = useLocation();
  usePresence(user!.uid);

  const hasDetail = location.pathname !== "/";

  return (
    <div className={`app ${hasDetail ? "has-detail" : ""}`}>
      <aside className="sidebar">
        <ChatList />
      </aside>
      <main className="main">
        <Routes>
          <Route path="/" element={<Placeholder />} />
          <Route path="/c/:chatId" element={<ChatView />} />
          <Route path="/novo" element={<NewChat />} />
          <Route path="/grupo/novo" element={<NewGroup />} />
          <Route path="/admin" element={<AdminPanel />} />
          <Route path="/perfil" element={<ProfilePage />} />
          <Route path="*" element={<Placeholder />} />
        </Routes>
      </main>
    </div>
  );
}
