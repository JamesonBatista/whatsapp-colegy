import { useState, type FormEvent } from "react";
import { useAuth } from "../auth/AuthContext";
import {
  authErrorMessage,
  validateDisplayName,
  validatePassword,
  validateUsername,
} from "../lib/username";

export function AuthScreen() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const problem =
      validateUsername(username) ??
      (mode === "register" ? validateDisplayName(displayName) : null) ??
      validatePassword(password);
    if (problem) {
      setError(problem);
      return;
    }

    setBusy(true);
    try {
      if (mode === "login") {
        await signIn(username, password);
      } else {
        await signUp(username, displayName, password);
      }
    } catch (err) {
      setError(authErrorMessage((err as { code?: string }).code));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="brand">
          <img src="/icon.svg" alt="" width={72} height={72} />
          <h1>Colegy Chat</h1>
          <p>Conversas entre amigas da escola</p>
        </div>

        <div className="tabs" role="tablist">
          <button
            role="tab"
            aria-selected={mode === "login"}
            className={mode === "login" ? "active" : ""}
            onClick={() => {
              setMode("login");
              setError(null);
            }}
          >
            Entrar
          </button>
          <button
            role="tab"
            aria-selected={mode === "register"}
            className={mode === "register" ? "active" : ""}
            onClick={() => {
              setMode("register");
              setError(null);
            }}
          >
            Criar conta
          </button>
        </div>

        <form onSubmit={submit} noValidate>
          <label>
            Nome de usuário
            <input
              name="username"
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="ex.: sophia.silva"
            />
          </label>

          {mode === "register" && (
            <label>
              Seu nome
              <input
                name="displayName"
                autoComplete="name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Como as amigas vão te ver"
                maxLength={40}
              />
            </label>
          )}

          <label>
            Senha
            <input
              name="password"
              type="password"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Pelo menos 6 caracteres"
            />
          </label>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <button className="primary" type="submit" disabled={busy}>
            {busy ? "Aguarde..." : mode === "login" ? "Entrar" : "Criar conta"}
          </button>
        </form>

        {mode === "register" && (
          <p className="hint">Depois de criar a conta, o administrador precisa aprovar seu acesso antes de você conversar.</p>
        )}
      </div>
    </div>
  );
}
