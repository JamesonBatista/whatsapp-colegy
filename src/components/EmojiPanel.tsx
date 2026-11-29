import { useRef, useState } from "react";
import { BUILT_IN_STICKERS, EMOJI_CATEGORIES, loadRecentEmojis, rememberEmoji } from "../lib/emojis";
import { MAX_GIF_BYTES } from "../lib/media";
import type { CustomSticker } from "../lib/settings";
import { Icon } from "./Icons";

type Tab = "emoji" | "stickers" | "gif";

export type StickerChoice = { kind: "emoji"; text: string } | { kind: "image"; data: string };

interface Props {
  stickers: CustomSticker[];
  busy: boolean;
  onEmoji: (emoji: string) => void;
  onSticker: (choice: StickerChoice) => void;
  onAddSticker: (file: File) => void;
  onRemoveSticker: (id: string) => void;
  onGif: (file: File) => void;
  onClose: () => void;
}

export function EmojiPanel({ stickers, busy, onEmoji, onSticker, onAddSticker, onRemoveSticker, onGif, onClose }: Props) {
  const [tab, setTab] = useState<Tab>("emoji");
  const [category, setCategory] = useState(EMOJI_CATEGORIES[0].id);
  const [recent, setRecent] = useState<string[]>(loadRecentEmojis);
  const stickerInput = useRef<HTMLInputElement>(null);
  const gifInput = useRef<HTMLInputElement>(null);

  const active = EMOJI_CATEGORIES.find((item) => item.id === category) ?? EMOJI_CATEGORIES[0];

  const pickEmoji = (emoji: string) => {
    setRecent(rememberEmoji(emoji));
    onEmoji(emoji);
  };

  return (
    <div className="emoji-panel" role="dialog" aria-label="Emojis, figurinhas e GIFs">
      <div className="emoji-tabs">
        <button className={tab === "emoji" ? "active" : ""} onClick={() => setTab("emoji")}>
          Emojis
        </button>
        <button className={tab === "stickers" ? "active" : ""} onClick={() => setTab("stickers")}>
          Figurinhas
        </button>
        <button className={tab === "gif" ? "active" : ""} onClick={() => setTab("gif")}>
          GIF
        </button>
        <button className="emoji-close" onClick={onClose} aria-label="Fechar painel">
          <Icon name="close" size={20} />
        </button>
      </div>

      {tab === "emoji" && (
        <>
          <div className="emoji-categories">
            {EMOJI_CATEGORIES.map((item) => (
              <button
                key={item.id}
                className={item.id === category ? "active" : ""}
                onClick={() => setCategory(item.id)}
                aria-label={item.label}
                title={item.label}
              >
                {item.icon}
              </button>
            ))}
          </div>
          <div className="emoji-scroll">
            {recent.length > 0 && (
              <>
                <div className="emoji-title">Recentes</div>
                <div className="emoji-grid">
                  {recent.map((emoji) => (
                    <button key={`recent-${emoji}`} onClick={() => pickEmoji(emoji)} aria-label={`Emoji ${emoji}`}>
                      {emoji}
                    </button>
                  ))}
                </div>
              </>
            )}
            <div className="emoji-title">{active.label}</div>
            <div className="emoji-grid">
              {active.emojis.map((emoji) => (
                <button key={emoji} onClick={() => pickEmoji(emoji)} aria-label={`Emoji ${emoji}`}>
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {tab === "stickers" && (
        <div className="emoji-scroll">
          <div className="emoji-title">Minhas figurinhas</div>
          <div className="sticker-grid">
            <button
              className="sticker-add"
              onClick={() => stickerInput.current?.click()}
              disabled={busy}
              aria-label="Criar figurinha de uma foto"
            >
              <Icon name="add" size={28} />
              <span>Nova</span>
            </button>
            <input
              ref={stickerInput}
              type="file"
              accept="image/*"
              hidden
              data-testid="sticker-input"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onAddSticker(file);
                e.target.value = "";
              }}
            />
            {stickers.map((sticker) => (
              <div className="sticker-item" key={sticker.id}>
                <button onClick={() => onSticker({ kind: "image", data: sticker.data })} aria-label="Enviar figurinha">
                  <img src={sticker.data} alt="Figurinha" />
                </button>
                <button className="sticker-remove" onClick={() => onRemoveSticker(sticker.id)} aria-label="Apagar figurinha">
                  <Icon name="close" size={14} />
                </button>
              </div>
            ))}
          </div>
          <div className="emoji-title">Figurinhas prontas</div>
          <div className="sticker-grid">
            {BUILT_IN_STICKERS.map((emoji) => (
              <button
                key={emoji}
                className="sticker-emoji"
                onClick={() => onSticker({ kind: "emoji", text: emoji })}
                aria-label={`Figurinha ${emoji}`}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      )}

      {tab === "gif" && (
        <div className="gif-tab">
          <p>Escolha um GIF do seu aparelho para enviar na conversa.</p>
          <button className="primary" onClick={() => gifInput.current?.click()} disabled={busy}>
            Escolher GIF
          </button>
          <input
            ref={gifInput}
            type="file"
            accept="image/gif"
            hidden
            data-testid="gif-input"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onGif(file);
              e.target.value = "";
            }}
          />
          <small>Tamanho máximo: {Math.round(MAX_GIF_BYTES / 1000)} KB.</small>
        </div>
      )}
    </div>
  );
}
