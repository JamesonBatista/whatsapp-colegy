import { useEffect, useMemo, useRef, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { Avatar } from "../components/Avatar";
import { Icon } from "../components/Icons";
import { db } from "../firebase";
import { formatListTime, isOnline, messagePreview, otherMemberOfDirect } from "../lib/format";
import { useChats } from "../lib/useChats";
import { useUserProfile } from "../lib/userStore";
import type { Chat } from "../types";

function useChatDisplay(chat: Chat, selfUid: string) {
  const otherUid = chat.isGroup ? null : (chat.members.find((m) => m !== selfUid) ?? otherMemberOfDirect(chat.id, selfUid));
  const other = useUserProfile(otherUid);
  const name = chat.isGroup ? (chat.name ?? "Grupo") : (other?.displayName ?? "Contato");
  return { name, other, otherUid };
}

function ChatRow({ chat, selfUid, active }: { chat: Chat; selfUid: string; active: boolean }) {
  const { name, other } = useChatDisplay(chat, selfUid);
  const unread = chat.unread[selfUid] ?? 0;
  const last = chat.lastMessage;

  return (
    <Link to={`/c/${chat.id}`} className={`chat-row ${active ? "active" : ""}`}>
      <Avatar name={name} seed={other?.uid ?? chat.id} group={chat.isGroup} photo={other?.photoData} online={!chat.isGroup && isOnline(other?.lastSeen ?? null)} />
      <div className="chat-row-body">
        <div className="chat-row-top">
          <span className="chat-row-name">{name}</span>
          {chat.lastMessageAt && <span className={`chat-row-time ${unread > 0 ? "unread" : ""}`}>{formatListTime(chat.lastMessageAt)}</span>}
        </div>
        <div className="chat-row-bottom">
          <span className="chat-row-preview">
            {last ? (
              <>
                {chat.isGroup && last.senderId !== selfUid && <GroupSender uid={last.senderId} />}
                {last.senderId === selfUid && "Você: "}
                {messagePreview(last.type, last.text)}
              </>
            ) : (
              "Grupo criado"
            )}
          </span>
          {unread > 0 && <span className="badge">{unread > 99 ? "99+" : unread}</span>}
        </div>
      </div>
    </Link>
  );
}

function GroupSender({ uid }: { uid: string }) {
  const profile = useUserProfile(uid);
  const first = profile?.displayName.split(" ")[0];
  return <>{first ? `${first}: ` : ""}</>;
}

function useNotifications(chats: Chat[], selfUid: string, activeChatId: string | undefined) {
  const seen = useRef<Map<string, number> | null>(null);

  useEffect(() => {
    const previous = seen.current;
    const next = new Map<string, number>();
    for (const chat of chats) {
      next.set(chat.id, chat.lastMessageAt?.getTime() ?? 0);
    }
    seen.current = next;
    if (!previous) return;

    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    for (const chat of chats) {
      const before = previous.get(chat.id) ?? 0;
      const at = chat.lastMessageAt?.getTime() ?? 0;
      const last = chat.lastMessage;
      if (!last || last.senderId === selfUid || at <= before) continue;
      if (!document.hidden && activeChatId === chat.id) continue;
      new Notification(chat.isGroup ? (chat.name ?? "Grupo") : "Nova mensagem", {
        body: messagePreview(last.type, last.text),
        tag: chat.id,
        icon: "/pwa-192.png",
      });
    }
  }, [chats, selfUid, activeChatId]);
}

function usePendingCount(enabled: boolean): number {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    return onSnapshot(
      query(collection(db, "users"), where("status", "==", "pending")),
      (snap) => setCount(snap.size),
      () => setCount(0),
    );
  }, [enabled]);
  return count;
}

export function ChatList() {
  const { user, profile, isAdmin, signOut } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const selfUid = user!.uid;
  const { chats, loading } = useChats(selfUid);
  const [menuOpen, setMenuOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const pending = usePendingCount(isAdmin);
  const activeChatId = pathname.startsWith("/c/") ? pathname.slice(3) : undefined;

  useNotifications(chats, selfUid, activeChatId);

  useEffect(() => {
    if (typeof Notification !== "undefined" && Notification.permission === "default") {
      const ask = () => {
        void Notification.requestPermission();
        window.removeEventListener("pointerdown", ask);
      };
      window.addEventListener("pointerdown", ask, { once: true });
      return () => window.removeEventListener("pointerdown", ask);
    }
  }, []);

  const total = useMemo(() => chats.reduce((sum, chat) => sum + (chat.unread[selfUid] ?? 0), 0), [chats, selfUid]);
  useEffect(() => {
    document.title = total > 0 ? `(${total}) Conversas` : "Conversas";
  }, [total]);

  return (
    <div className="chat-list">
      <header className="topbar">
        <h1>Conversas</h1>
        <div className="topbar-actions">
          <button className="icon-button" onClick={() => navigate("/novo")} aria-label="Nova conversa">
            <Icon name="add" />
          </button>
          <div className="menu-wrap">
            <button className="icon-button" onClick={() => setMenuOpen((open) => !open)} aria-label="Menu" aria-expanded={menuOpen}>
              <Icon name="more" />
              {pending > 0 && <span className="dot" />}
            </button>
            {menuOpen && (
              <>
                <div className="menu-backdrop" onClick={() => setMenuOpen(false)} />
                <div className="menu" role="menu">
                  <div className="menu-title">{profile?.displayName}</div>
                  <button role="menuitem" onClick={() => { setMenuOpen(false); navigate("/grupo/novo"); }}>
                    Novo grupo
                  </button>
                  <button role="menuitem" onClick={() => { setMenuOpen(false); navigate("/perfil"); }}>
                    Meu perfil
                  </button>
                  {isAdmin && (
                    <button role="menuitem" onClick={() => { setMenuOpen(false); navigate("/admin"); }}>
                      Administração{pending > 0 ? ` (${pending})` : ""}
                    </button>
                  )}
                  <button role="menuitem" onClick={() => { setMenuOpen(false); void signOut(); }}>
                    Sair
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="search">
        <Icon name="search" size={20} />
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Pesquisar conversas" aria-label="Pesquisar conversas" />
      </div>

      <div className="chat-rows">
        {loading && <div className="empty">Carregando...</div>}
        {!loading && chats.length === 0 && (
          <div className="empty">
            <p>Nenhuma conversa ainda.</p>
            <button className="primary" onClick={() => navigate("/novo")}>
              Começar uma conversa
            </button>
          </div>
        )}
        <FilteredRows chats={chats} filter={filter} selfUid={selfUid} activeChatId={activeChatId} />
      </div>
    </div>
  );
}

function FilteredRows({ chats, filter, selfUid, activeChatId }: { chats: Chat[]; filter: string; selfUid: string; activeChatId: string | undefined }) {
  return (
    <>
      {chats.map((chat) => (
        <FilterableRow key={chat.id} chat={chat} filter={filter} selfUid={selfUid} active={chat.id === activeChatId} />
      ))}
    </>
  );
}

function FilterableRow({ chat, filter, selfUid, active }: { chat: Chat; filter: string; selfUid: string; active: boolean }) {
  const { name } = useChatDisplay(chat, selfUid);
  const term = filter.trim().toLowerCase();
  if (term && !name.toLowerCase().includes(term)) return null;
  return <ChatRow chat={chat} selfUid={selfUid} active={active} />;
}
