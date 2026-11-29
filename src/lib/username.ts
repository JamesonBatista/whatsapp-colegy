const USERNAME_RE = /^[a-z0-9][a-z0-9._]{1,18}[a-z0-9]$/;

export const EMAIL_DOMAIN = "colegy.app";

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateUsername(raw: string): string | null {
  const username = normalizeUsername(raw);
  if (username.length < 3 || username.length > 20) {
    return "O nome de usuário deve ter de 3 a 20 caracteres.";
  }
  if (!USERNAME_RE.test(username) || username.includes("..") || username.includes("._") || username.includes("_.")) {
    return "Use apenas letras, números, ponto e sublinhado, começando e terminando com letra ou número.";
  }
  return null;
}

export function validatePassword(password: string): string | null {
  if (password.length < 6) {
    return "A senha deve ter pelo menos 6 caracteres.";
  }
  return null;
}

export function validateDisplayName(raw: string): string | null {
  const name = raw.trim();
  if (name.length < 1) return "Digite seu nome.";
  if (name.length > 40) return "O nome pode ter no máximo 40 caracteres.";
  return null;
}

export function usernameToEmail(username: string): string {
  return `${normalizeUsername(username)}@${EMAIL_DOMAIN}`;
}

export function authErrorMessage(code: string | undefined): string {
  switch (code) {
    case "auth/email-already-in-use":
      return "Esse nome de usuário já existe. Escolha outro.";
    case "auth/invalid-credential":
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-email":
      return "Nome de usuário ou senha incorretos.";
    case "auth/weak-password":
      return "A senha é muito fraca. Use pelo menos 6 caracteres.";
    case "auth/requires-recent-login":
      return "Entre de novo no app e tente trocar a senha outra vez.";
    case "auth/too-many-requests":
      return "Muitas tentativas. Aguarde um pouco e tente de novo.";
    case "auth/network-request-failed":
      return "Sem conexão com a internet.";
    case "auth/operation-not-allowed":
      return "O login por usuário e senha não está ativado no Firebase (Authentication > Método de login > E-mail/senha).";
    default:
      return "Algo deu errado. Tente novamente.";
  }
}
