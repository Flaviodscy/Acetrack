import { safeRandomId } from "./safeId";
import { getFirebaseDb } from "../backend/firebaseClient";

const DEFAULT_RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" }
  ]
};

let cachedRtcConfigPromise: Promise<RTCConfiguration> | undefined;

async function getRtcConfig(): Promise<RTCConfiguration> {
  if (cachedRtcConfigPromise) return cachedRtcConfigPromise;
  cachedRtcConfigPromise = (async () => {
    try {
      const res = await fetch("/api/turn-credentials", { cache: "no-store" });
      if (!res.ok) return DEFAULT_RTC_CONFIG;
      const data = (await res.json()) as { iceServers?: RTCIceServer[] };
      if (Array.isArray(data?.iceServers) && data.iceServers.length > 0) {
        return { iceServers: data.iceServers };
      }
      return DEFAULT_RTC_CONFIG;
    } catch {
      return DEFAULT_RTC_CONFIG;
    }
  })();
  return cachedRtcConfigPromise;
}

const RTC_CHANNEL_PREFIX = "acetrack-rtc:";

type SignalEnvelope =
  | { type: "rtc-offer"; broadcastId: string; viewerId: string; sdp: RTCSessionDescriptionInit }
  | { type: "rtc-answer"; broadcastId: string; viewerId: string; sdp: RTCSessionDescriptionInit };

function waitForIceComplete(pc: RTCPeerConnection, timeoutMs = 900): Promise<void> {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      pc.removeEventListener("icegatheringstatechange", onChange);
      resolve();
    }, timeoutMs);
    const onChange = () => {
      if (pc.iceGatheringState === "complete") {
        window.clearTimeout(timer);
        pc.removeEventListener("icegatheringstatechange", onChange);
        resolve();
      }
    };
    pc.addEventListener("icegatheringstatechange", onChange);
  });
}

async function postSignal(action: "rtc-offer" | "rtc-answer", id: string, viewerId: string, sdp: RTCSessionDescriptionInit) {
  try {
    let writeToken: string | undefined;
    if (action === "rtc-answer" && typeof window !== "undefined") {
      try {
        writeToken = window.localStorage.getItem(`acetrack:broadcast-token:${id}`) || undefined;
      } catch {
        writeToken = undefined;
      }
    }
    await fetch("/api/live-broadcast", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, id, viewerId, sdp, ...(writeToken ? { writeToken } : {}) })
    });
  } catch {
    // Ignore network errors; BroadcastChannel & Firestore also relay signaling
  }
}

async function postFirestoreOffer(broadcastId: string, viewerId: string, sdp: RTCSessionDescriptionInit) {
  try {
    const db = await getFirebaseDb();
    if (!db) return;
    const { doc, setDoc } = await import("firebase/firestore");
    await setDoc(doc(db, "liveBroadcasts", broadcastId, "rtcOffers", viewerId), {
      viewerId,
      sdp: { type: sdp.type, sdp: sdp.sdp || "" },
      createdAt: Date.now()
    });
  } catch {
    // Ignore when offline or Firestore rules disallow
  }
}

async function pollFirestoreOffers(
  broadcastId: string
): Promise<Array<{ viewerId: string; sdp: RTCSessionDescriptionInit }>> {
  try {
    const db = await getFirebaseDb();
    if (!db) return [];
    const { collection, getDocs } = await import("firebase/firestore");
    const snap = await getDocs(collection(db, "liveBroadcasts", broadcastId, "rtcOffers"));
    return snap.docs
      .map((d) => d.data() as { viewerId?: string; sdp?: RTCSessionDescriptionInit })
      .filter((d): d is { viewerId: string; sdp: RTCSessionDescriptionInit } => Boolean(d.viewerId && d.sdp?.sdp));
  } catch {
    return [];
  }
}

async function postFirestoreAnswer(broadcastId: string, viewerId: string, sdp: RTCSessionDescriptionInit) {
  try {
    const db = await getFirebaseDb();
    if (!db) return;
    const { doc, setDoc } = await import("firebase/firestore");
    await setDoc(doc(db, "liveBroadcasts", broadcastId, "rtcAnswers", viewerId), {
      viewerId,
      sdp: { type: sdp.type, sdp: sdp.sdp || "" },
      createdAt: Date.now()
    });
  } catch {
    // Ignore when offline or unauthenticated
  }
}

async function pollFirestoreAnswer(
  broadcastId: string,
  viewerId: string
): Promise<RTCSessionDescriptionInit | undefined> {
  try {
    const db = await getFirebaseDb();
    if (!db) return undefined;
    const { doc, getDoc } = await import("firebase/firestore");
    const snap = await getDoc(doc(db, "liveBroadcasts", broadcastId, "rtcAnswers", viewerId));
    if (!snap.exists()) return undefined;
    const data = snap.data() as { sdp?: RTCSessionDescriptionInit };
    return data?.sdp?.sdp ? data.sdp : undefined;
  } catch {
    return undefined;
  }
}

export function startLiveVideoBroadcaster(
  broadcastId: string,
  getStream: () => MediaStream | null
): { updateStream: (stream: MediaStream | null) => void; stop: () => void } {
  let stopped = false;
  let currentStream: MediaStream | null = getStream();
  const peers = new Map<string, RTCPeerConnection>();
  const handledOfferKeys = new Set<string>();

  let channel: BroadcastChannel | undefined;
  if (typeof BroadcastChannel !== "undefined") {
    try {
      channel = new BroadcastChannel(`${RTC_CHANNEL_PREFIX}${broadcastId}`);
      channel.onmessage = (event) => {
        const msg = event.data as SignalEnvelope | undefined;
        if (msg?.type === "rtc-offer" && msg.broadcastId === broadcastId) {
          void handleOffer(msg.viewerId, msg.sdp);
        }
      };
    } catch {
      channel = undefined;
    }
  }

  async function handleOffer(viewerId: string, sdp: RTCSessionDescriptionInit) {
    if (stopped || typeof RTCPeerConnection === "undefined") return;
    const stream = currentStream ?? getStream();
    if (!stream) return;

    const offerKey = `${viewerId}:${sdp.sdp?.slice(0, 64) ?? ""}`;
    if (handledOfferKeys.has(offerKey)) return;
    handledOfferKeys.add(offerKey);

    const existing = peers.get(viewerId);
    if (existing) {
      try {
        existing.close();
      } catch {
        // Ignore close error
      }
      peers.delete(viewerId);
    }

    const rtcConfig = await getRtcConfig();
    const pc = new RTCPeerConnection(rtcConfig);
    peers.set(viewerId, pc);

    for (const track of stream.getTracks()) {
      pc.addTrack(track, stream);
    }

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed" || pc.connectionState === "closed") {
        pc.close();
        if (peers.get(viewerId) === pc) peers.delete(viewerId);
      }
    };

    try {
      await pc.setRemoteDescription(new RTCSessionDescription(sdp));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await waitForIceComplete(pc);
      if (stopped || !pc.localDescription) return;
      const localSdp: RTCSessionDescriptionInit = {
        type: pc.localDescription.type,
        sdp: pc.localDescription.sdp
      };
      channel?.postMessage({
        type: "rtc-answer",
        broadcastId,
        viewerId,
        sdp: localSdp
      } satisfies SignalEnvelope);
      await Promise.allSettled([
        postSignal("rtc-answer", broadcastId, viewerId, localSdp),
        postFirestoreAnswer(broadcastId, viewerId, localSdp)
      ]);
    } catch {
      pc.close();
      peers.delete(viewerId);
    }
  }

  const pollOffers = async () => {
    if (stopped) return;
    const stream = currentStream ?? getStream();
    if (!stream) return;
    try {
      const [relayOffers, firestoreOffers] = await Promise.all([
        fetch(`/api/live-broadcast?id=${encodeURIComponent(broadcastId)}&rtc=offers`, {
          cache: "no-store"
        })
          .then(async (res) => {
            if (!res.ok) return [];
            const data = (await res.json()) as {
              offers?: Array<{ viewerId: string; sdp: RTCSessionDescriptionInit }>;
            };
            return data.offers ?? [];
          })
          .catch(() => []),
        pollFirestoreOffers(broadcastId)
      ]);
      for (const offer of [...relayOffers, ...firestoreOffers]) {
        await handleOffer(offer.viewerId, offer.sdp);
      }
    } catch {
      // Ignore transient poll errors
    }
  };

  void pollOffers();
  const timer = window.setInterval(() => void pollOffers(), 1200);

  return {
    updateStream(nextStream: MediaStream | null) {
      currentStream = nextStream;
      if (!nextStream) return;
      const videoTrack = nextStream.getVideoTracks()[0];
      if (!videoTrack) return;
      for (const pc of peers.values()) {
        const sender = pc.getSenders().find((s) => s.track?.kind === "video");
        if (sender) {
          void sender.replaceTrack(videoTrack).catch(() => undefined);
        }
      }
      void pollOffers();
    },
    stop() {
      stopped = true;
      window.clearInterval(timer);
      for (const pc of peers.values()) {
        try {
          pc.close();
        } catch {
          // Ignore close error
        }
      }
      peers.clear();
      try {
        channel?.close();
      } catch {
        // Ignore close error
      }
    }
  };
}

export function startLiveVideoReceiver(
  broadcastId: string,
  callbacks: {
    onStream: (stream: MediaStream) => void;
    onStatus: (status: "connecting" | "live" | "waiting") => void;
  }
): () => void {
  if (typeof RTCPeerConnection === "undefined") {
    callbacks.onStatus("waiting");
    return () => undefined;
  }

  let stopped = false;
  const viewerId = safeRandomId();
  let pc: RTCPeerConnection | undefined;
  let answerApplied = false;
  let pollTimer: number | undefined;
  let retryTimer: number | undefined;
  let channel: BroadcastChannel | undefined;

  async function applyAnswer(sdp: RTCSessionDescriptionInit) {
    if (stopped || !pc || answerApplied) return;
    answerApplied = true;
    try {
      await pc.setRemoteDescription(new RTCSessionDescription(sdp));
    } catch {
      answerApplied = false;
    }
  }

  if (typeof BroadcastChannel !== "undefined") {
    try {
      channel = new BroadcastChannel(`${RTC_CHANNEL_PREFIX}${broadcastId}`);
      channel.onmessage = (event) => {
        const msg = event.data as SignalEnvelope | undefined;
        if (msg?.type === "rtc-answer" && msg.broadcastId === broadcastId && msg.viewerId === viewerId) {
          void applyAnswer(msg.sdp);
        }
      };
    } catch {
      channel = undefined;
    }
  }

  async function negotiate() {
    if (stopped) return;
    answerApplied = false;
    if (pc) {
      try {
        pc.close();
      } catch {
        // Ignore close error
      }
    }

    callbacks.onStatus("connecting");
    const rtcConfig = await getRtcConfig();
    pc = new RTCPeerConnection(rtcConfig);
    pc.addTransceiver("video", { direction: "recvonly" });

    pc.ontrack = (event) => {
      if (stopped) return;
      const stream = event.streams?.[0] ?? new MediaStream([event.track]);
      callbacks.onStream(stream);
      callbacks.onStatus("live");
    };

    pc.onconnectionstatechange = () => {
      if (stopped || !pc) return;
      if (pc.connectionState === "disconnected" || pc.connectionState === "failed") {
        callbacks.onStatus("waiting");
        window.clearTimeout(retryTimer);
        retryTimer = window.setTimeout(() => void negotiate(), 2500);
      }
    };

    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await waitForIceComplete(pc);
      if (stopped || !pc.localDescription) return;

      const localSdp: RTCSessionDescriptionInit = {
        type: pc.localDescription.type,
        sdp: pc.localDescription.sdp
      };
      channel?.postMessage({
        type: "rtc-offer",
        broadcastId,
        viewerId,
        sdp: localSdp
      } satisfies SignalEnvelope);
      await Promise.allSettled([
        postSignal("rtc-offer", broadcastId, viewerId, localSdp),
        postFirestoreOffer(broadcastId, viewerId, localSdp)
      ]);
    } catch {
      callbacks.onStatus("waiting");
    }
  }

  void negotiate();

  pollTimer = window.setInterval(async () => {
    if (stopped || answerApplied) return;
    try {
      const [relayAnswer, firestoreAnswer] = await Promise.all([
        fetch(
          `/api/live-broadcast?id=${encodeURIComponent(broadcastId)}&rtc=answer&viewerId=${encodeURIComponent(viewerId)}`,
          { cache: "no-store" }
        )
          .then(async (res) => {
            if (!res.ok) return undefined;
            const data = (await res.json()) as { answer?: { sdp: RTCSessionDescriptionInit } | null };
            return data.answer?.sdp;
          })
          .catch(() => undefined),
        pollFirestoreAnswer(broadcastId, viewerId)
      ]);
      const nextAnswer = relayAnswer ?? firestoreAnswer;
      if (nextAnswer) {
        await applyAnswer(nextAnswer);
      }
    } catch {
      // Ignore transient poll errors
    }
  }, 900);

  // Re-send an offer every 7s if still waiting for host to turn on camera
  const reofferTimer = window.setInterval(() => {
    if (!stopped && !answerApplied) {
      void negotiate();
    }
  }, 7000);

  return () => {
    stopped = true;
    window.clearInterval(pollTimer);
    window.clearInterval(reofferTimer);
    window.clearTimeout(retryTimer);
    try {
      pc?.close();
    } catch {
      // Ignore close error
    }
    try {
      channel?.close();
    } catch {
      // Ignore close error
    }
  };
}
