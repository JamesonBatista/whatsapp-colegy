import { useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { Avatar } from "../components/Avatar";
import { Icon } from "../components/Icons";
import { prepareProfilePhoto, prepareWallpaper } from "../lib/media";
import { WALLPAPER_PRESETS, useSettings, wallpaperStyle } from "../lib/settings";
import { authErrorMessage, validateDisplayName, validatePassword } from "../lib/username";

export function ProfilePage() {
  const { profile, updateDisplayName, changePassword, updatePhoto } = useAuth();
  const { wallpaper, saveWallpaper } = useSettings();
  const photoInput = useRef<HTMLInputElement>(null);
  const wallpaperInput = useRef<HTMLInputElement>(null);
  const [photoMessage, setPhotoMessage] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [wallpaperMessage, setWallpaperMessage] = useState<string | null>(null);
  const [wallpaperBusy, setWallpaperBusy] = useState(false);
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

  async function choosePhoto(file: File | undefined) {
    if (!file) return;
    setPhotoBusy(true);
    setPhotoMessage(null);
    try {
      await updatePhoto(await prepareProfilePhoto(file));
      setPhotoMessage("Foto atualizada.");
    } catch {
      setPhotoMessage("Não foi possível usar essa foto.");
    } finally {
      setPhotoBusy(false);
      if (photoInput.current) photoInput.current.value = "";
    }
  }

  async function removePhoto() {
    setPhotoBusy(true);
    setPhotoMessage(null);
    try {
      await updatePhoto(null);
      setPhotoMessage("Foto removida.");
    } catch {
      setPhotoMessage("Não foi possível remover a foto.");
    } finally {
      setPhotoBusy(false);
    }
  }

  async function chooseWallpaper(next: Parameters<typeof saveWallpaper>[0]) {
    setWallpaperBusy(true);
    setWallpaperMessage(null);
    try {
      await saveWallpaper(next);
      setWallpaperMessage("Plano de fundo atualizado.");
    } catch {
      setWallpaperMessage("Não foi possível salvar o plano de fundo.");
    } finally {
      setWallpaperBusy(false);
    }
  }

  async function chooseWallpaperPhoto(file: File | undefined) {
    if (!file) return;
    setWallpaperBusy(true);
    setWallpaperMessage(null);
    try {
      await saveWallpaper({ kind: "image", value: await prepareWallpaper(file) });
      setWallpaperMessage("Plano de fundo atualizado.");
    } catch {
      setWallpaperMessage("Não foi possível usar essa imagem.");
    } finally {
      setWallpaperBusy(false);
      if (wallpaperInput.current) wallpaperInput.current.value = "";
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
            <button
              type="button"
              className="avatar-edit"
              onClick={() => photoInput.current?.click()}
              disabled={photoBusy}
              aria-label="Trocar foto de perfil"
            >
              <Avatar name={profile?.displayName ?? "?"} seed={profile?.uid} size={96} photo={profile?.photoData} />
              <span className="avatar-edit-badge">
                <Icon name="camera" size={18} />
              </span>
            </button>
            <input
              ref={photoInput}
              type="file"
              accept="image/*"
              hidden
              data-testid="profile-photo-input"
              onChange={(e) => void choosePhoto(e.target.files?.[0])}
            />
            <p>@{profile?.username}</p>
            {profile?.photoData && (
              <button type="button" className="link-button" onClick={() => void removePhoto()} disabled={photoBusy}>
                Remover foto
              </button>
            )}
            {photoMessage && <p className="hint">{photoMessage}</p>}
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

        <section className="profile-form">
          <h3 className="form-title">Plano de fundo das conversas</h3>
          <div className="wallpaper-preview" style={wallpaperStyle(wallpaper)} aria-label="Prévia do plano de fundo" />
          <div className="wallpaper-grid">
            {WALLPAPER_PRESETS.map((preset) => {
              const selected =
                (wallpaper === null && preset.id === "padrao") || (wallpaper?.kind === "preset" && wallpaper.value === preset.id);
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={`wallpaper-swatch ${selected ? "selected" : ""}`}
                  style={{ background: preset.css }}
                  onClick={() => void chooseWallpaper(preset.id === "padrao" ? null : { kind: "preset", value: preset.id })}
                  disabled={wallpaperBusy}
                  aria-label={`Plano de fundo ${preset.label}`}
                  aria-pressed={selected}
                />
              );
            })}
          </div>
          <button type="button" className="secondary" onClick={() => wallpaperInput.current?.click()} disabled={wallpaperBusy}>
            Escolher uma foto
          </button>
          <input
            ref={wallpaperInput}
            type="file"
            accept="image/*"
            hidden
            data-testid="wallpaper-input"
            onChange={(e) => void chooseWallpaperPhoto(e.target.files?.[0])}
          />
          {wallpaperMessage && <p className="hint">{wallpaperMessage}</p>}
        </section>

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
