import { useEffect, useRef, useState, type ReactNode } from "react";
import { Avatar } from "../components/Avatar";
import { Icon } from "../components/Icons";
import { formatDuration } from "../lib/format";
import { useCall, type CallSession } from "./CallContext";

function MediaView({ stream, muted, className }: { stream: MediaStream; muted?: boolean; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (element && element.srcObject !== stream) {
      element.srcObject = stream;
    }
  }, [stream]);
  return <video ref={ref} className={className} autoPlay playsInline muted={muted} />;
}

function Timer({ startedAt }: { startedAt: number | null }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);
  return <>{startedAt ? formatDuration((now - startedAt) / 1000) : ""}</>;
}

function statusText(session: CallSession): ReactNode {
  if (session.phase === "calling") return "Chamando...";
  if (session.phase === "connecting") return "Conectando...";
  return <Timer startedAt={session.startedAt} />;
}

export function CallOverlay() {
  const { session, incoming, notice, acceptCall, rejectCall, hangup, toggleMute, toggleCamera } = useCall();

  return (
    <>
      {notice && !session && !incoming && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}

      {incoming && !session && (
        <div className="call-screen incoming" role="dialog" aria-label="Chamada recebida">
          <div className="call-peer">
            <Avatar name={incoming.callerName} size={120} />
            <h2>{incoming.callerName}</h2>
            <p>{incoming.type === "video" ? "Chamada de vídeo recebida" : "Chamada de voz recebida"}</p>
          </div>
          <div className="call-actions">
            <button className="call-button reject" onClick={() => void rejectCall()} aria-label="Recusar">
              <Icon name="callEnd" size={30} />
            </button>
            <button className="call-button accept" onClick={() => void acceptCall()} aria-label="Atender">
              <Icon name={incoming.type === "video" ? "video" : "call"} size={30} />
            </button>
          </div>
        </div>
      )}

      {session && (
        <div className="call-screen" role="dialog" aria-label="Chamada em andamento">
          {session.type === "video" ? (
            <>
              <MediaView stream={session.remoteStream} className="remote-video" />
              <MediaView stream={session.localStream} muted className="local-video" />
              <div className="call-overlay-top">
                <h2>{session.peerName}</h2>
                <p>{statusText(session)}</p>
              </div>
            </>
          ) : (
            <>
              <MediaView stream={session.remoteStream} className="hidden-audio" />
              <div className="call-peer">
                <Avatar name={session.peerName} size={120} />
                <h2>{session.peerName}</h2>
                <p>{statusText(session)}</p>
              </div>
            </>
          )}

          <div className="call-actions">
            <button
              className={`call-button neutral ${session.muted ? "on" : ""}`}
              onClick={toggleMute}
              aria-label={session.muted ? "Ativar microfone" : "Silenciar microfone"}
            >
              <Icon name={session.muted ? "micOff" : "mic"} size={28} />
            </button>
            {session.type === "video" && (
              <button
                className={`call-button neutral ${session.cameraOff ? "on" : ""}`}
                onClick={toggleCamera}
                aria-label={session.cameraOff ? "Ligar câmera" : "Desligar câmera"}
              >
                <Icon name={session.cameraOff ? "videoOff" : "video"} size={28} />
              </button>
            )}
            <button className="call-button reject" onClick={() => void hangup()} aria-label="Encerrar chamada">
              <Icon name="callEnd" size={30} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
