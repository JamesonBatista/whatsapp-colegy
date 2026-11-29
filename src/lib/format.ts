const ONLINE_WINDOW_MS = 100_000;

export function directChatId(a: string, b: string): string {
  return [a, b].sort().join("_");
}

export function otherMemberOfDirect(chatId: string, selfUid: string): string | null {
  const parts = chatId.split("_");
  if (parts.length !== 2 || !parts.includes(selfUid)) return null;
  return parts[0] === selfUid ? parts[1] : parts[0];
}

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function formatClock(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function dayDiff(date: Date, now: Date): number {
  return Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);
}

const WEEKDAYS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];

export function formatDayLabel(date: Date, now: Date = new Date()): string {
  const diff = dayDiff(date, now);
  if (diff === 0) return "Hoje";
  if (diff === 1) return "Ontem";
  if (diff > 1 && diff < 7) return WEEKDAYS[date.getDay()];
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

export function formatListTime(date: Date, now: Date = new Date()): string {
  const diff = dayDiff(date, now);
  if (diff === 0) return formatClock(date);
  if (diff === 1) return "Ontem";
  if (diff > 1 && diff < 7) return WEEKDAYS[date.getDay()].replace("-feira", "");
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${String(date.getFullYear()).slice(-2)}`;
}

export function isOnline(lastSeen: Date | null, now: Date = new Date()): boolean {
  if (!lastSeen) return false;
  return now.getTime() - lastSeen.getTime() < ONLINE_WINDOW_MS;
}

export function formatLastSeen(lastSeen: Date | null, now: Date = new Date()): string {
  if (!lastSeen) return "";
  if (isOnline(lastSeen, now)) return "online";
  const diff = dayDiff(lastSeen, now);
  if (diff === 0) return `visto por último hoje às ${formatClock(lastSeen)}`;
  if (diff === 1) return `visto por último ontem às ${formatClock(lastSeen)}`;
  return `visto por último em ${pad(lastSeen.getDate())}/${pad(lastSeen.getMonth() + 1)} às ${formatClock(lastSeen)}`;
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${Math.floor(s / 60)}:${pad(s % 60)}`;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return (parts[0].slice(0, 1) + parts[parts.length - 1].slice(0, 1)).toUpperCase();
}

const AVATAR_COLORS = ["#6a7cff", "#e5567d", "#f09a37", "#2fa58b", "#9b59d0", "#3b9ae1", "#d9534f", "#5aa469"];

export function avatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

export function messagePreview(type: "text" | "image" | "audio" | "sticker", text: string): string {
  if (type === "sticker") return "Figurinha";
  if (type === "image") return text ? `Foto: ${text}` : "Foto";
  if (type === "audio") return "Mensagem de voz";
  return text;
}
