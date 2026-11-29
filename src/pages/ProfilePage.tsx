import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { Avatar } from "../components/Avatar";
import { Icon } from "../components/Icons";
import { authErrorMessage, validateDisplayName, validatePassword } from "../lib/username";

export function ProfilePage() {
  const { profile, updateDisplayName, changePassword } = useAuth();
  const [name, setName] = useState(profile?.displayName ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [passwordBusy, setPasswordBusy] = useState(false);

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

  async function savePassword(event: FormEvent) {
    event.preventDefault();
    const problem = validatePassword(newPassword);
    if (problem) {
      setPasswordMessage(problem);
      return;
    }
    setPasswordBusy(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setPasswordMessage("Senha alterada.");
    } catch (err) {
      setPasswordMessage(authErrorMessage((err as { code?: string }).code));
    } finally {
      setPasswordBusy(false);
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

      <div className="profile-scroll">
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

        <form className="profile-form" onSubmit={savePassword}>
          <h3 className="form-title">Trocar senha</h3>
          <label>
            Senha atual
            <input
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </label>
          <label>
            Nova senha
            <input
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Pelo menos 6 caracteres"
            />
          </label>
          {passwordMessage && <p className="hint">{passwordMessage}</p>}
          <button className="primary" type="submit" disabled={passwordBusy || !currentPassword || !newPassword}>
            Trocar senha
          </button>
        </form>
      </div>
    </div>
  );
}
