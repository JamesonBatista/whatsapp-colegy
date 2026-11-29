import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { Avatar } from "../components/Avatar";
import { Icon } from "../components/Icons";
import { validateDisplayName } from "../lib/username";

export function ProfilePage() {
  const { profile, updateDisplayName } = useAuth();
  const [name, setName] = useState(profile?.displayName ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    const problem = validateDisplayName(name);
    if (problem) {
      setMessage(problem);
      return;
    }
    setBusy(true);
    try {
      await updateDisplayName(name);
      setMessage("Nome atualizado.");
    } catch {
      setMessage("Não foi possível salvar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <header className="topbar chat-topbar">
        <Link to="/" className="icon-button back-always" aria-label="Voltar">
          <Icon name="back" />
        </Link>
        <h2>Meu perfil</h2>
      </header>

      <form className="profile-form" onSubmit={save}>
        <div className="profile-avatar">
          <Avatar name={profile?.displayName ?? "?"} seed={profile?.uid} size={96} />
          <p>@{profile?.username}</p>
        </div>
        <label>
          Seu nome
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
        </label>
        {message && <p className="hint">{message}</p>}
        <button className="primary" type="submit" disabled={busy}>
          Salvar
        </button>
      </form>
    </div>
  );
}
