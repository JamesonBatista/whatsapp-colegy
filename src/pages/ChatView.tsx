import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { collection, doc, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useCall } from "../call/CallContext";
import { Avatar } from "../components/Avatar";
import { EmojiPanel, type StickerChoice } from "../components/EmojiPanel";
import { Icon } from "../components/Icons";
import { db } from "../firebase";
import { ensureDirectChat, markChatRead, sendMessage } from "../lib/chats";
import { toChat, toMessage } from "../lib/convert";
import {
  formatClock,
  formatDayLabel,
  formatDuration,
  formatLastSeen,
  isOnline,
  otherMemberOfDirect,
} from "../lib/format";
import {
  MAX_GIF_BYTES,
  MAX_RECORDING_SECONDS,
  prepareImage,
  prepareSticker,
  readGif,
  startRecording,
  type Recording,
} from "../lib/media";
import { useSettings, wallpaperIsDark, wallpaperStyle } from "../lib/settings";
import { useUserName, useUserProfile } from "../lib/userStore";
import type { Chat, Message } from "../types";

type ChatState = Chat | "missing" | "denied" | undefined;

function MemberName({ uid }: { uid: string }) {
  return <>{useUserName(uid, "...")}</>;
}

function MemberList({ members, selfUid }: { members: string[]; selfUid: string }) {
  const others = members.filter((m) => m !== selfUid);
  return (
    <>
      {others.map((uid, index) => (
        <Fragment key={uid}>
          {index > 0 && ", "}
          <MemberName uid={uid} />
        </Fragment>
      ))}
      {others.length > 0 ? ", Você" : "Você"}
    </>
  );
}

function SenderName({ uid }: { uid: string }) {
  const name = useUserName(uid, "...");
  return <div className="sender-name">{name}</div>;
}

function Ticks({ message, chat, selfUid }: { message: Message; chat: Chat | null; selfUid: string }) {
  if (message.pending) return <span className="ticks" aria-label="Enviando"><Icon name="check" size={16} /></span>;
  const others = chat ? chat.members.filter((m) => m !== selfUid) : [];
  const read =
    others.length > 0 &&
    others.every((uid) => {
      const at = chat?.lastReadAt[uid];
      return !!at && at.getTime() >= message.createdAt.getTime();
    });
  return (
    <span className={`ticks ${read ? "read" : ""}`} aria-label={read ? "Lida" : "Enviada"}>
      <Icon name={read ? "checkAll" : "check"} size={16} />
    </span>
  );
}

function Bubble({
  message,
  chat,
  selfUid,
  showSender,
  onOpenImage,
}: {
  message: Message;
  chat: Chat | null;
  selfUid: string;
  showSender: boolean;
  onOpenImage: (url: string) => void;
}) {
  const mine = message.senderId === selfUid;

  if (message.type === "sticker") {
    return (
      <div className={`bubble-row ${mine ? "mine" : "theirs"}`}>
        <div className="sticker-message">
          {showSender && !mine && <SenderName uid={message.senderId} />}
          {message.mediaData ? (
            <img src={message.mediaData} alt="Figurinha" className="sticker-image" />
          ) : (
            <div className="sticker-big-emoji" role="img" aria-label="Figurinha">
              {message.text}
            </div>
          )}
          <div className="sticker-meta">
            <span>{formatClock(message.createdAt)}</span>
            {mine && <Ticks message={message} chat={chat} selfUid={selfUid} />}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`bubble-row ${mine ? "mine" : "theirs"}`}>
      <div className={`bubble ${message.type}`}>
        {showSender && !mine && <SenderName uid={message.senderId} />}
        {message.type === "image" && message.mediaData && (
          <button className="image-button" onClick={() => onOpenImage(message.mediaData!)} aria-label="Abrir foto">
            <img
              src={message.mediaData}
              alt="Foto enviada"
              loading="lazy"
              style={message.width && message.height ? { aspectRatio: `${message.width} / ${message.height}` } : undefined}
            />
          </button>
        )}
        {message.type === "audio" && message.mediaData && (
          <div className="audio-message">
            <audio controls preload="metadata" src={message.mediaData} />
            {message.duration ? <span className="audio-duration">{formatDuration(message.duration)}</span> : null}
          </div>
        )}
        {message.text && <div className="bubble-text">{message.text}</div>}
        <div className="bubble-meta">
          <span>{formatClock(message.createdAt)}</span>
          {mine && <Ticks message={message} chat={chat} selfUid={selfUid} />}
        </div>
      </div>
    </div>
  );
}

export function ChatView() {
  const { chatId = "" } = useParams();
  const { user } = useAuth();
  const { startCall } = useCall();
  const selfUid = user!.uid;

  const [chatState, setChatState] = useState<ChatState>(undefined);
  const [chatReady, setChatReady] = useState(false);
  const [retry, setRetry] = useState(0);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [recording, setRecording] = useState<{ handle: Recording; startedAt: number } | null>(null);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const { wallpaper, stickers, addSticker, removeSticker } = useSettings();
  const textInput = useRef<HTMLTextAreaElement>(null);
  const [visible, setVisible] = useState(document.visibilityState === "visible");
  const listRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  const fileInput = useRef<HTMLInputElement>(null);

  const chat = chatState && typeof chatState === "object" ? chatState : null;
  const directOtherUid = useMemo(() => otherMemberOfDirect(chatId, selfUid), [chatId, selfUid]);
  const otherUid = chat ? (chat.isGroup ? null : (chat.members.find((m) => m !== selfUid) ?? null)) : directOtherUid;
  const other = useUserProfile(otherUid);

  useEffect(() => {
    setChatState(undefined);
    setChatReady(false);
    setRetry(0);
    setMessages([]);
    setText("");
    setError(null);
    stickToBottom.current = true;
    return onSnapshot(
      doc(db, "chats", chatId),
      (snap) => {
        setChatState(snap.exists() ? toChat(snap)! : "missing");
        // As regras só liberam as mensagens depois que o servidor conhece a conversa;
        // por isso espera a primeira confirmação, sem escritas locais pendentes.
        if (snap.exists() && !snap.metadata.hasPendingWrites) setChatReady(true);
      },
      () => setChatState("denied"),
    );
  }, [chatId]);

  useEffect(() => {
    if (!chatReady) return;
    let retryTimer: number | undefined;
    const unsubscribe = onSnapshot(
      query(collection(db, "chats", chatId, "messages"), orderBy("createdAt", "desc"), limit(150)),
      (snap) => setMessages(snap.docs.map(toMessage).reverse()),
      () => {
        if (retry < 3) {
          retryTimer = window.setTimeout(() => setRetry((n) => n + 1), 1500);
        } else {
          setError("Não foi possível carregar as mensagens.");
        }
      },
    );
    return () => {
      unsubscribe();
      window.clearTimeout(retryTimer);
    };
  }, [chatId, chatReady, retry]);

  const chatExists = chat !== null;

  useEffect(() => {
    const update = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  const unread = chat?.unread[selfUid] ?? 0;
  useEffect(() => {
    if (chatExists && unread > 0 && visible) {
      void markChatRead(chatId, selfUid).catch(() => undefined);
    }
  }, [chatId, chatExists, unread, visible, selfUid]);

  useLayoutEffect(() => {
    const element = listRef.current;
    if (element && stickToBottom.current) {
      element.scrollTop = element.scrollHeight;
    }
  }, [messages]);

  useEffect(() => {
    if (!recording) return;
    const id = window.setInterval(() => setRecordSeconds(Math.floor((Date.now() - recording.startedAt) / 1000)), 250);
    return () => window.clearInterval(id);
  }, [recording]);

  const recordingRef = useRef(recording);
  recordingRef.current = recording;
  useEffect(() => () => recordingRef.current?.handle.cancel(), []);

  const onScroll = () => {
    const element = listRef.current;
    if (!element) return;
    stickToBottom.current = element.scrollHeight - element.scrollTop - element.clientHeight < 80;
  };

  const members = useMemo(() => {
    if (chat) return chat.members;
    if (directOtherUid) return [selfUid, directOtherUid].sort();
    return [];
  }, [chat, directOtherUid, selfUid]);

  const send = useCallback(
    async (message: Parameters<typeof sendMessage>[3]) => {
      setError(null);
      stickToBottom.current = true;
      try {
        if (!chat && directOtherUid) {
          await ensureDirectChat(selfUid, directOtherUid);
        }
        await sendMessage(chatId, members, selfUid, message);
      } catch {
        setError("Não foi possível enviar. Verifique a conexão e tente de novo.");
      }
    },
    [chat, chatId, directOtherUid, members, selfUid],
  );

  const sendText = () => {
    const value = text.trim();
    if (!value) return;
    setText("");
    void send({ type: "text", text: value });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendText();
    }
  };

  const insertEmoji = (emoji: string) => {
    const input = textInput.current;
    const start = input?.selectionStart ?? text.length;
    const end = input?.selectionEnd ?? text.length;
    const next = text.slice(0, start) + emoji + text.slice(end);
    setText(next);
    window.requestAnimationFrame(() => {
      input?.focus();
      const caret = start + emoji.length;
      input?.setSelectionRange(caret, caret);
    });
  };

  const sendSticker = (choice: StickerChoice) => {
    setPanelOpen(false);
    if (choice.kind === "emoji") void send({ type: "sticker", text: choice.text });
    else void send({ type: "sticker", mediaData: choice.data });
  };

  const createSticker = async (file: File) => {
    setUploading(true);
    setError(null);
    try {
      await addSticker(await prepareSticker(file));
    } catch {
      setError("Não foi possível criar a figurinha com essa imagem.");
    } finally {
      setUploading(false);
    }
  };

  const sendGif = async (file: File) => {
    setUploading(true);
    setError(null);
    try {
      const dataUrl = await readGif(file);
      setPanelOpen(false);
      await send({ type: "image", mediaData: dataUrl });
    } catch {
      setError(`Escolha um arquivo GIF de até ${Math.round(MAX_GIF_BYTES / 1000)} KB.`);
    } finally {
      setUploading(false);
    }
  };

  const onPickImage = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const prepared = await prepareImage(file);
      await send({ type: "image", mediaData: prepared.dataUrl, width: prepared.width, height: prepared.height });
    } catch {
      setError("Não foi possível enviar a foto. Tente uma imagem menor.");
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const beginRecording = async () => {
    setError(null);
    try {
      const handle = await startRecording(() => void finishRecordingRef.current());
      setRecordSeconds(0);
      setRecording({ handle, startedAt: Date.now() });
    } catch {
      setError("Permita o acesso ao microfone para gravar áudio.");
    }
  };

  const cancelRecording = () => {
    recording?.handle.cancel();
    setRecording(null);
  };

  const finishRecording = async () => {
    if (!recording) return;
    const current = recording;
    setRecording(null);
    setUploading(true);
    try {
      const { dataUrl, duration } = await current.handle.stop();
      await send({ type: "audio", mediaData: dataUrl, duration });
    } catch {
      setError("Não foi possível enviar o áudio. Tente uma gravação mais curta.");
    } finally {
      setUploading(false);
    }
  };
  const finishRecordingRef = useRef(finishRecording);
  finishRecordingRef.current = finishRecording;

  if (chatState === "denied" || (chatState === "missing" && !directOtherUid)) {
    return (
      <div className="chat-view">
        <header className="topbar chat-topbar">
          <Link to="/" className="icon-button back" aria-label="Voltar">
            <Icon name="back" />
          </Link>
          <h2>Conversa indisponível</h2>
        </header>
        <div className="empty">Você não tem acesso a esta conversa.</div>
      </div>
    );
  }

  const isGroup = chat?.isGroup === true;
  const title = isGroup ? (chat?.name ?? "Grupo") : (other?.displayName ?? "Contato");
  const subtitle = isGroup
    ? <MemberList members={members} selfUid={selfUid} />
    : other
      ? formatLastSeen(other.lastSeen)
      : "";

  const items: Array<{ type: "day"; label: string; key: string } | { type: "msg"; message: Message; showSender: boolean }> = [];
  let lastDay = "";
  messages.forEach((message, index) => {
    const day = formatDayLabel(message.createdAt);
    const dayKey = message.createdAt.toDateString();
    if (dayKey !== lastDay) {
      items.push({ type: "day", label: day, key: `day-${dayKey}` });
      lastDay = dayKey;
    }
    const previous = messages[index - 1];
    items.push({ type: "msg", message, showSender: isGroup && previous?.senderId !== message.senderId });
  });

  const hasText = text.trim().length > 0;

  return (
    <div className="chat-view">
      <header className="topbar chat-topbar">
        <Link to="/" className="icon-button back" aria-label="Voltar">
          <Icon name="back" />
        </Link>
        <Avatar name={title} seed={otherUid ?? chatId} size={40} group={isGroup} photo={other?.photoData} online={!isGroup && isOnline(other?.lastSeen ?? null)} />
        <div className="chat-title">
          <h2>{title}</h2>
          <div className="chat-subtitle">{subtitle}</div>
        </div>
        {!isGroup && otherUid && (
          <div className="topbar-actions">
            <button className="icon-button" aria-label="Chamada de vídeo" onClick={() => void startCall(otherUid, title, "video")}>
              <Icon name="video" />
            </button>
            <button className="icon-button" aria-label="Chamada de voz" onClick={() => void startCall(otherUid, title, "audio")}>
              <Icon name="call" />
            </button>
          </div>
        )}
      </header>

      <div
        className={`messages ${wallpaperIsDark(wallpaper) ? "dark-wallpaper" : ""}`}
        ref={listRef}
        onScroll={onScroll}
        style={wallpaperStyle(wallpaper)}
      >
        {chatState === undefined && <div className="empty">Carregando...</div>}
        {chatState === "missing" && <div className="empty hint-box">Diga oi para {title}!</div>}
        {items.map((item) =>
          item.type === "day" ? (
            <div className="day-chip" key={item.key}>
              <span>{item.label}</span>
            </div>
          ) : (
            <Bubble
              key={item.message.id}
              message={item.message}
              chat={chat}
              selfUid={selfUid}
              showSender={item.showSender}
              onOpenImage={setLightbox}
            />
          ),
        )}
      </div>

      {error && (
        <div className="error-bar" role="alert">
          {error}
          <button onClick={() => setError(null)} aria-label="Fechar aviso">
            <Icon name="close" size={18} />
          </button>
        </div>
      )}

      {panelOpen && !recording && (
        <EmojiPanel
          stickers={stickers}
          busy={uploading}
          onEmoji={insertEmoji}
          onSticker={sendSticker}
          onAddSticker={(file) => void createSticker(file)}
          onRemoveSticker={(id) => void removeSticker(id)}
          onGif={(file) => void sendGif(file)}
          onClose={() => setPanelOpen(false)}
        />
      )}

      <footer className="composer">
        {recording ? (
          <>
            <button className="icon-button danger" onClick={cancelRecording} aria-label="Cancelar gravação">
              <Icon name="trash" />
            </button>
            <div className="recording-indicator">
              <span className="rec-dot" />
              Gravando {formatDuration(recordSeconds)} / {formatDuration(MAX_RECORDING_SECONDS)}
            </div>
            <button className="send-button" onClick={() => void finishRecording()} aria-label="Enviar áudio">
              <Icon name="send" />
            </button>
          </>
        ) : (
          <>
            <button
              className={`icon-button ${panelOpen ? "active" : ""}`}
              onClick={() => setPanelOpen((open) => !open)}
              aria-label="Emojis, figurinhas e GIFs"
              aria-expanded={panelOpen}
            >
              <Icon name="emoji" />
            </button>
            <button className="icon-button" onClick={() => fileInput.current?.click()} disabled={uploading} aria-label="Enviar foto">
              <Icon name="image" />
            </button>
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => void onPickImage(e.target.files?.[0])}
            />
            <textarea
              ref={textInput}
              rows={1}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder={uploading ? "Enviando..." : "Digite uma mensagem"}
              aria-label="Mensagem"
              maxLength={4000}
            />
            {hasText ? (
              <button className="send-button" onClick={sendText} aria-label="Enviar">
                <Icon name="send" />
              </button>
            ) : (
              <button className="send-button" onClick={() => void beginRecording()} disabled={uploading} aria-label="Gravar áudio">
                <Icon name="mic" />
              </button>
            )}
          </>
        )}
      </footer>

      {lightbox && (
        <div className="lightbox" onClick={() => setLightbox(null)} role="dialog" aria-label="Foto">
          <button className="icon-button lightbox-close" aria-label="Fechar">
            <Icon name="close" />
          </button>
          <img src={lightbox} alt="Foto ampliada" />
        </div>
      )}
    </div>
  );
}
