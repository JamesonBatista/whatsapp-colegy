function list(text: string): string[] {
  return text.trim().split(/\s+/);
}

export interface EmojiCategory {
  id: string;
  label: string;
  icon: string;
  emojis: string[];
}

export const EMOJI_CATEGORIES: EmojiCategory[] = [
  {
    id: "faces",
    label: "Carinhas",
    icon: "😀",
    emojis: list(`
      😀 😃 😄 😁 😆 😅 😂 🤣 🥲 😊 😇 🙂 🙃 😉 😌 😍 🥰 😘 😗 😙 😚 😋 😛 😝 😜 🤪 🤨 🧐 🤓 😎
      🥸 🤩 🥳 😏 😒 😞 😔 😟 😕 🙁 ☹️ 😣 😖 😫 😩 🥺 😢 😭 😤 😠 😡 🤬 🤯 😳 🥵 🥶 😱 😨
      😰 😥 😓 🤗 🤔 🫣 🤭 🤫 🤥 😶 😐 😑 😬 🫠 🙄 😯 😦 😧 😮 😲 🥱 😴 🤤 😪 😵 🤐 🥴 🤢 🤮
      🤧 😷 🤒 🤕 🤑 🤠 😈 👿 👹 👺 🤡 💩 👻 💀 👽 🤖 🎃 😺 😸 😹 😻 😼 😽 🙀 😿 😾
    `),
  },
  {
    id: "gestures",
    label: "Gestos",
    icon: "👍",
    emojis: list(`
      👍 👎 👌 🤌 🤏 ✌️ 🤞 🫰 🤟 🤘 🤙 👈 👉 👆 👇 ☝️ ✋ 🤚 🖐️ 🖖 👋 🤝 🙏 ✍️ 💪 🦾 🙌 👏 🫶
      🤲 👐 🫱 🫲 💅 🤳 🙋 🙋‍♀️ 🙆‍♀️ 🙅‍♀️ 💁‍♀️ 🤷‍♀️ 🤦‍♀️ 🙇‍♀️ 💃 🕺 👯‍♀️ 🧍‍♀️ 🚶‍♀️ 🏃‍♀️
    `),
  },
  {
    id: "hearts",
    label: "Corações",
    icon: "❤️",
    emojis: list(`
      ❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💔 ❤️‍🔥 ❣️ 💕 💞 💓 💗 💖 💘 💝 💟 ♥️ 💌 💋 😍 🥰 😘 💑 💏
      ✨ 🌟 ⭐ 💫 🔥 💥 🎉 🎊 🎈 🎁 🏆 🥇 👑 💎 🌈 ☀️ 🌙 ⚡ ❄️ ☁️
    `),
  },
  {
    id: "animals",
    label: "Bichos",
    icon: "🐶",
    emojis: list(`
      🐶 🐱 🐭 🐹 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🙈 🙉 🙊 🐔 🐧 🐦 🐤 🦆 🦅 🦉 🦇 🐺 🐗 🐴 🦄
      🐝 🐛 🦋 🐌 🐞 🐜 🐢 🐍 🦎 🐙 🦑 🦐 🐠 🐟 🐬 🐳 🐋 🦈 🐊 🐘 🦒 🦓 🦘 🐕 🐈 🐇 🐿️ 🦔
      🌸 🌼 🌻 🌹 🌷 🌺 🍀 🌿 🌴 🌵 🍄 🌎
    `),
  },
  {
    id: "food",
    label: "Comida",
    icon: "🍕",
    emojis: list(`
      🍎 🍐 🍊 🍋 🍌 🍉 🍇 🍓 🫐 🍒 🍑 🥭 🍍 🥥 🥝 🍅 🥑 🥕 🌽 🥦 🥔 🍞 🥐 🧀 🥚 🍳 🥞 🧇 🥓 🍔
      🍟 🍕 🌭 🥪 🌮 🌯 🍝 🍜 🍣 🍤 🍙 🍚 🍰 🎂 🧁 🍩 🍪 🍫 🍬 🍭 🍿 🥤 🧋 ☕ 🍵 🥛 🍦 🍨 🍧
    `),
  },
  {
    id: "fun",
    label: "Diversão",
    icon: "⚽",
    emojis: list(`
      ⚽ 🏀 🏈 ⚾ 🎾 🏐 🏓 🏸 🥊 🎯 🎮 🕹️ 🎲 🧩 🎨 🎬 🎤 🎧 🎸 🎹 🥁 🎻 📚 ✏️ 📝 🎒 🧸 🪁
      📱 💻 📷 🎥 📺 🔔 💡 🔑 🚲 🛴 🚗 🚌 ✈️ 🚀 🏠 🏫 ⛱️ 🏖️ 🎡 🎢 🎠
    `),
  },
];

export const BUILT_IN_STICKERS: string[] = list(`
  😂 😍 🥰 😘 😎 🤩 🥳 😭 😡 🤯 😴 🤔 🙄 😱 🤗 🥺
  👍 👏 🙏 💪 🙌 ✌️ 🤝 🫶 ❤️ 💔 🔥 ✨ 🎉 🎂 💯 🌈
  🦄 🐶 🐱 🐼 🦋 🌸 🍕 🍦
`);

const RECENT_KEY = "conversas.recentEmojis";

export function loadRecentEmojis(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string").slice(0, 24) : [];
  } catch {
    return [];
  }
}

export function rememberEmoji(emoji: string): string[] {
  const next = [emoji, ...loadRecentEmojis().filter((item) => item !== emoji)].slice(0, 24);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // Sem armazenamento local disponível: as recentes só não persistem.
  }
  return next;
}
