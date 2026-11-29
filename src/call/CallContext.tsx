import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type DocumentReference,
  type Unsubscribe,
} from "firebase/firestore";
import { useAuth } from "../auth/AuthContext";
import { db } from "../firebase";
import { startRingtone, stopRingtone } from "../lib/ringtone";
import type { CallStatus, CallType, SessionDescription } from "../types";

export type CallPhase = "calling" | "connecting" | "active";

export interface CallSession {
  id: string;
  role: "caller" | "callee";
  type: CallType;
  peerUid: string;
  peerName: string;
  phase: CallPhase;
  startedAt: number | null;
  localStream: MediaStream;
  remoteStream: MediaStream;
  muted: boolean;
  cameraOff: boolean;
}

export interface IncomingCall {
  id: string;
  callerId: string;
  callerName: string;
  type: CallType;
  offer: SessionDescription;
}

interface CallValue {
  session: CallSession | null;
  incoming: IncomingCall | null;
  notice: string | null;
  startCall: (peerUid: string, peerName: string, type: CallType) => Promise<void>;
  acceptCall: () => Promise<void>;
  rejectCall: () => Promise<void>;
  hangup: () => Promise<void>;
  toggleMute: () => void;
  toggleCamera: () => void;
}

interface Runtime {
  id: string;
  role: "caller" | "callee";
  pc: RTCPeerConnection;
  callRef: DocumentReference;
  unsubscribes: Unsubscribe[];
  pendingRemote: RTCIceCandidateInit[];
  remoteDescriptionSet: boolean;
  docReady: boolean;
  localQueue: RTCIceCandidateInit[];
  localStream: MediaStream;
  ringTimeout: number | null;
}

const RING_TIMEOUT_MS = 45_000;
const STALE_RING_MS = 60_000;

function rtcConfiguration(): RTCConfiguration {
  const iceServers: RTCIceServer[] = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];
  const turnUrl = import.meta.env.VITE_TURN_URL as string | undefined;
  if (turnUrl) {
    iceServers.push({
      urls: turnUrl.split(",").map((url) => url.trim()),
      username: import.meta.env.VITE_TURN_USERNAME as string | undefined,
      credential: import.meta.env.VITE_TURN_CREDENTIAL as string | undefined,
    });
  }
  return { iceServers };
}

async function getMedia(type: CallType): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true },
    video: type === "video" ? { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } } : false,
  });
}

const CallContext = createContext<CallValue | null>(null);

export function CallProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth();
  const [session, setSession] = useState<CallSession | null>(null);
  const [incoming, setIncoming] = useState<IncomingCall | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const runtime = useRef<Runtime | null>(null);
  const incomingRef = useRef<IncomingCall | null>(null);
  const noticeTimer = useRef<number | null>(null);

  const showNotice = useCallback((message: string) => {
    setNotice(message);
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), 4000);
  }, []);

  const cleanup = useCallback(() => {
    const rt = runtime.current;
    runtime.current = null;
    if (rt) {
      if (rt.ringTimeout) window.clearTimeout(rt.ringTimeout);
      rt.unsubscribes.forEach((unsubscribe) => unsubscribe());
      rt.localStream.getTracks().forEach((track) => track.stop());
      rt.pc.onicecandidate = null;
      rt.pc.ontrack = null;
      rt.pc.onconnectionstatechange = null;
      rt.pc.close();
    }
    stopRingtone();
    setSession(null);
  }, []);

  const addRemoteCandidate = useCallback((rt: Runtime, candidate: RTCIceCandidateInit) => {
    if (rt.remoteDescriptionSet) {
      rt.pc.addIceCandidate(candidate).catch(() => undefined);
    } else {
      rt.pendingRemote.push(candidate);
    }
  }, []);

  const markRemoteDescriptionSet = useCallback((rt: Runtime) => {
    rt.remoteDescriptionSet = true;
    for (const candidate of rt.pendingRemote.splice(0)) {
      rt.pc.addIceCandidate(candidate).catch(() => undefined);
    }
  }, []);

  const createRuntime = useCallback(
    (id: string, role: "caller" | "callee", localStream: MediaStream, remoteStream: MediaStream): Runtime => {
      const pc = new RTCPeerConnection(rtcConfiguration());
      const callRef = doc(db, "calls", id);
      const rt: Runtime = {
        id,
        role,
        pc,
        callRef,
        unsubscribes: [],
        pendingRemote: [],
        remoteDescriptionSet: false,
        docReady: role === "callee",
        localQueue: [],
        localStream,
        ringTimeout: null,
      };

      localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));

      pc.ontrack = (event) => {
        remoteStream.addTrack(event.track);
      };

      pc.onicecandidate = (event) => {
        if (!event.candidate) return;
        const init = event.candidate.toJSON();
        if (!rt.docReady) {
          rt.localQueue.push(init);
        } else {
          void addDoc(collection(callRef, "candidates"), { from: role, candidate: init });
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "connected") {
          setSession((current) =>
            current && current.id === id ? { ...current, phase: "active", startedAt: current.startedAt ?? Date.now() } : current,
          );
        } else if (pc.connectionState === "failed") {
          void updateDoc(callRef, { status: "ended" }).catch(() => undefined);
          showNotice("A conexão da chamada falhou.");
          cleanup();
        }
      };

      runtime.current = rt;
      return rt;
    },
    [cleanup, showNotice],
  );

  // Só pode ser chamado depois que o documento da chamada existe, porque as
  // regras de segurança consultam a chamada para liberar a leitura dos candidatos.
  const watchCandidates = useCallback(
    (rt: Runtime) => {
      const otherRole = rt.role === "caller" ? "callee" : "caller";
      rt.unsubscribes.push(
        onSnapshot(query(collection(rt.callRef, "candidates"), where("from", "==", otherRole)), (snap) => {
          snap.docChanges().forEach((change) => {
            if (change.type === "added") {
              addRemoteCandidate(rt, change.doc.data().candidate as RTCIceCandidateInit);
            }
          });
        }),
      );
    },
    [addRemoteCandidate],
  );

  const watchCallDoc = useCallback(
    (rt: Runtime) => {
      rt.unsubscribes.push(
        onSnapshot(rt.callRef, (snap) => {
          const data = snap.data();
          if (!data || runtime.current !== rt) return;

          if (rt.role === "caller" && data.answer && !rt.pc.currentRemoteDescription) {
            if (rt.ringTimeout) {
              window.clearTimeout(rt.ringTimeout);
              rt.ringTimeout = null;
            }
            setSession((current) => (current && current.id === rt.id ? { ...current, phase: "connecting" } : current));
            rt.pc
              .setRemoteDescription(data.answer as SessionDescription)
              .then(() => markRemoteDescriptionSet(rt))
              .catch(() => undefined);
          }

          const status = data.status as CallStatus;
          if (status === "rejected") {
            showNotice("Chamada recusada.");
            cleanup();
          } else if (status === "missed") {
            showNotice(rt.role === "caller" ? "Sem resposta." : "Chamada perdida.");
            cleanup();
          } else if (status === "ended") {
            showNotice("Chamada encerrada.");
            cleanup();
          }
        }),
      );
    },
    [cleanup, markRemoteDescriptionSet, showNotice],
  );

  const startCall = useCallback(
    async (peerUid: string, peerName: string, type: CallType) => {
      if (!user || runtime.current) return;
      if (!navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection === "undefined") {
        showNotice("Este navegador não suporta chamadas.");
        return;
      }

      let localStream: MediaStream;
      try {
        localStream = await getMedia(type);
      } catch {
        showNotice(type === "video" ? "Permita o acesso à câmera e ao microfone para ligar." : "Permita o acesso ao microfone para ligar.");
        return;
      }

      const callRef = doc(collection(db, "calls"));
      const remoteStream = new MediaStream();
      const rt = createRuntime(callRef.id, "caller", localStream, remoteStream);
      setSession({
        id: callRef.id,
        role: "caller",
        type,
        peerUid,
        peerName,
        phase: "calling",
        startedAt: null,
        localStream,
        remoteStream,
        muted: false,
        cameraOff: false,
      });

      try {
        const offer = await rt.pc.createOffer();
        await rt.pc.setLocalDescription(offer);
        await setDoc(callRef, {
          callerId: user.uid,
          callerName: profile?.displayName ?? user.displayName ?? "Contato",
          calleeId: peerUid,
          type,
          status: "ringing",
          offer: { type: offer.type, sdp: offer.sdp },
          createdAt: serverTimestamp(),
        });
        rt.docReady = true;
        for (const candidate of rt.localQueue.splice(0)) {
          void addDoc(collection(callRef, "candidates"), { from: "caller", candidate });
        }
        watchCallDoc(rt);
        watchCandidates(rt);
        rt.ringTimeout = window.setTimeout(() => {
          void updateDoc(callRef, { status: "missed" }).catch(() => undefined);
        }, RING_TIMEOUT_MS);
      } catch {
        showNotice("Não foi possível iniciar a chamada.");
        cleanup();
      }
    },
    [cleanup, createRuntime, profile?.displayName, showNotice, user, watchCallDoc, watchCandidates],
  );

  const acceptCall = useCallback(async () => {
    const call = incomingRef.current;
    if (!call || runtime.current) return;
    incomingRef.current = null;
    setIncoming(null);
    stopRingtone();

    const callRef = doc(db, "calls", call.id);
    let localStream: MediaStream;
    try {
      localStream = await getMedia(call.type);
    } catch {
      await updateDoc(callRef, { status: "rejected" }).catch(() => undefined);
      showNotice("Permita o acesso ao microfone e à câmera para atender.");
      return;
    }

    const remoteStream = new MediaStream();
    const rt = createRuntime(call.id, "callee", localStream, remoteStream);
    setSession({
      id: call.id,
      role: "callee",
      type: call.type,
      peerUid: call.callerId,
      peerName: call.callerName,
      phase: "connecting",
      startedAt: null,
      localStream,
      remoteStream,
      muted: false,
      cameraOff: false,
    });

    try {
      watchCandidates(rt);
      await rt.pc.setRemoteDescription(call.offer);
      markRemoteDescriptionSet(rt);
      const answer = await rt.pc.createAnswer();
      await rt.pc.setLocalDescription(answer);
      await updateDoc(callRef, { answer: { type: answer.type, sdp: answer.sdp }, status: "active" });
      watchCallDoc(rt);
    } catch {
      showNotice("Não foi possível atender a chamada.");
      await updateDoc(callRef, { status: "ended" }).catch(() => undefined);
      cleanup();
    }
  }, [cleanup, createRuntime, markRemoteDescriptionSet, showNotice, watchCallDoc, watchCandidates]);

  const rejectCall = useCallback(async () => {
    const call = incomingRef.current;
    if (!call) return;
    incomingRef.current = null;
    setIncoming(null);
    stopRingtone();
    await updateDoc(doc(db, "calls", call.id), { status: "rejected" }).catch(() => undefined);
  }, []);

  const hangup = useCallback(async () => {
    const rt = runtime.current;
    if (!rt) return;
    const ref = rt.callRef;
    cleanup();
    await updateDoc(ref, { status: "ended" }).catch(() => undefined);
  }, [cleanup]);

  const toggleMute = useCallback(() => {
    setSession((current) => {
      if (!current) return current;
      const muted = !current.muted;
      current.localStream.getAudioTracks().forEach((track) => {
        track.enabled = !muted;
      });
      return { ...current, muted };
    });
  }, []);

  const toggleCamera = useCallback(() => {
    setSession((current) => {
      if (!current || current.type !== "video") return current;
      const cameraOff = !current.cameraOff;
      current.localStream.getVideoTracks().forEach((track) => {
        track.enabled = !cameraOff;
      });
      return { ...current, cameraOff };
    });
  }, []);

  const uid = user?.uid;
  const approved = profile?.status === "approved";

  useEffect(() => {
    if (!uid || !approved) return;
    let staleTimer: number | null = null;

    const unsubscribe = onSnapshot(
      query(collection(db, "calls"), where("calleeId", "==", uid), where("status", "==", "ringing")),
      (snap) => {
        if (staleTimer) window.clearTimeout(staleTimer);

        const fresh = snap.docs
          .map((d) => {
            const data = d.data({ serverTimestamps: "estimate" });
            const createdAt = data.createdAt?.toMillis?.() ?? Date.now();
            return { id: d.id, data, createdAt };
          })
          .filter((item) => Date.now() - item.createdAt < STALE_RING_MS)
          .sort((a, b) => b.createdAt - a.createdAt);

        const [latest, ...others] = fresh;
        others.forEach((item) => void updateDoc(doc(db, "calls", item.id), { status: "rejected" }).catch(() => undefined));

        if (!latest) {
          incomingRef.current = null;
          setIncoming(null);
          stopRingtone();
          return;
        }

        if (runtime.current) {
          void updateDoc(doc(db, "calls", latest.id), { status: "rejected" }).catch(() => undefined);
          return;
        }

        const call: IncomingCall = {
          id: latest.id,
          callerId: latest.data.callerId,
          callerName: latest.data.callerName ?? "Contato",
          type: latest.data.type,
          offer: latest.data.offer,
        };
        incomingRef.current = call;
        setIncoming(call);
        startRingtone();
        staleTimer = window.setTimeout(() => {
          if (incomingRef.current?.id === call.id) {
            incomingRef.current = null;
            setIncoming(null);
            stopRingtone();
          }
        }, STALE_RING_MS - (Date.now() - latest.createdAt));
      },
      () => undefined,
    );

    return () => {
      unsubscribe();
      if (staleTimer) window.clearTimeout(staleTimer);
      stopRingtone();
    };
  }, [uid, approved]);

  useEffect(() => {
    if (uid) return;
    cleanup();
    incomingRef.current = null;
    setIncoming(null);
  }, [uid, cleanup]);

  const value = useMemo<CallValue>(
    () => ({ session, incoming, notice, startCall, acceptCall, rejectCall, hangup, toggleMute, toggleCamera }),
    [session, incoming, notice, startCall, acceptCall, rejectCall, hangup, toggleMute, toggleCamera],
  );

  return <CallContext.Provider value={value}>{children}</CallContext.Provider>;
}

export function useCall(): CallValue {
  const value = useContext(CallContext);
  if (!value) throw new Error("useCall must be used inside CallProvider");
  return value;
}
