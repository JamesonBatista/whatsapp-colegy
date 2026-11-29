import { useEffect, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { Avatar } from "../components/Avatar";
import { Icon } from "../components/Icons";
import { db } from "../firebase";
import { toUser } from "../lib/convert";
import { directChatId, formatLastSeen } from "../lib/format";
import type { UserProfile } from "../types";

export function useApprovedContacts(selfUid: string): { contacts: UserProfile[]; loading: boolean } {
  const [contacts, setContacts] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return onSnapshot(
      query(collection(db, "users"), where("status", "==", "approved")),
      (snap) => {
        const list = snap.docs
          .map((d) => toUser(d))
          .filter((u): u is UserProfile => u !== null && u.uid !== selfUid)
          .sort((a, b) => a.displayName.localeCompare(b.displayName, "pt-BR"));
        setContacts(list);
        setLoading(false);
      },
      () => setLoading(false),
    );
  }, [selfUid]);

  return { contacts, loading };
}

export function NewChat() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const selfUid = user!.uid;
  const { contacts, loading } = useApprovedContacts(selfUid);
  const [filter, setFilter] = useState("");

  const term = filter.trim().toLowerCase();
  const visible = contacts.filter(
    (c) => !term || c.displayName.toLowerCase().includes(term) || c.username.includes(term),
  );

  return (
    <div className="page">
      <header className="topbar chat-topbar">
        <Link to="/" className="icon-button back-always" aria-label="Voltar">
          <Icon name="back" />
        </Link>
        <h2>Nova conversa</h2>
      </header>

      <div className="search">
        <Icon name="search" size={20} />
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Pesquisar nome ou usuário" aria-label="Pesquisar contatos" />
      </div>

      <div className="list">
        <button className="list-action" onClick={() => navigate("/grupo/novo")}>
          <span className="list-action-icon">
            <Icon name="group" />
          </span>
          Novo grupo
        </button>

        {loading && <div className="empty">Carregando...</div>}
        {!loading && visible.length === 0 && (
          <div className="empty">Nenhuma amiga encontrada. Quando o administrador aprovar novas contas, elas aparecem aqui.</div>
        )}
        {visible.map((contact) => (
          <button key={contact.uid} className="chat-row" onClick={() => navigate(`/c/${directChatId(selfUid, contact.uid)}`)}>
            <Avatar name={contact.displayName} seed={contact.uid} photo={contact.photoData} />
            <div className="chat-row-body">
              <div className="chat-row-name">{contact.displayName}</div>
              <div className="chat-row-preview">@{contact.username} {formatLastSeen(contact.lastSeen) && `· ${formatLastSeen(contact.lastSeen)}`}</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
