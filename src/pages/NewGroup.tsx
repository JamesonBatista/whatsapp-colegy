import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { Avatar } from "../components/Avatar";
import { Icon } from "../components/Icons";
import { createGroup } from "../lib/chats";
import { useApprovedContacts } from "./NewChat";

export function NewGroup() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const selfUid = user!.uid;
  const { contacts, loading } = useApprovedContacts(selfUid);
  const [name, setName] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = (uid: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(uid)) next.delete(uid);
      else next.add(uid);
      return next;
    });

  const canCreate = name.trim().length > 0 && selected.size > 0 && !busy;

  const create = async () => {
    setBusy(true);
    setError(null);
    try {
      const id = await createGroup(selfUid, name, Array.from(selected));
      navigate(`/c/${id}`, { replace: true });
    } catch {
      setError("Não foi possível criar o grupo.");
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <header className="topbar chat-topbar">
        <Link to="/novo" className="icon-button back-always" aria-label="Voltar">
          <Icon name="back" />
        </Link>
        <h2>Novo grupo</h2>
      </header>

      <div className="group-name">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome do grupo" maxLength={50} aria-label="Nome do grupo" />
      </div>

      <div className="list">
        {loading && <div className="empty">Carregando...</div>}
        {contacts.map((contact) => (
          <label key={contact.uid} className="chat-row selectable">
            <Avatar name={contact.displayName} seed={contact.uid} photo={contact.photoData} />
            <div className="chat-row-body">
              <div className="chat-row-name">{contact.displayName}</div>
              <div className="chat-row-preview">@{contact.username}</div>
            </div>
            <input type="checkbox" checked={selected.has(contact.uid)} onChange={() => toggle(contact.uid)} />
          </label>
        ))}
      </div>

      {error && (
        <div className="error-bar" role="alert">
          {error}
        </div>
      )}

      <div className="page-footer">
        <button className="primary" disabled={!canCreate} onClick={() => void create()}>
          {busy ? "Criando..." : `Criar grupo (${selected.size})`}
        </button>
      </div>
    </div>
  );
}
