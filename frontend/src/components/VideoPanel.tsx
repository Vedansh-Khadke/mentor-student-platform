"use client";

import type { Client } from "@stomp/stompjs";
import { useEffect, useRef, useState } from "react";
import { getIceServers } from "@/lib/webrtc";

type Signal = { type: "ready" | "offer" | "answer" | "ice" | "leave"; data?: unknown; senderId: string };

type Props = {
  sessionId: string;
  myUserId: string;
  isMentor: boolean;
  client: Client | null;
  connected: boolean;
  readOnly: boolean;
};

/**
 * 1-on-1 video call with WebRTC.
 *
 * The handshake (who calls whom) is kept simple: the MENTOR always makes the offer.
 *   1. Each person clicks "Join call" -> camera on -> sends "ready"
 *   2. Mentor gets the student's "ready" -> creates an OFFER -> sends it
 *      (if the student was already waiting, they answer the mentor's "ready" with their own "ready")
 *   3. Student gets the offer -> creates an ANSWER -> sends it
 *   4. Both send ICE candidates (possible network paths) until one works
 *   5. Video flows directly between the browsers, not through our server
 */
export function VideoPanel({ sessionId, myUserId, isMentor, client, connected, readOnly }: Props) {
  const localVideo = useRef<HTMLVideoElement>(null);
  const remoteVideo = useRef<HTMLVideoElement>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStream = useRef<MediaStream | null>(null);
  const pendingIce = useRef<RTCIceCandidateInit[]>([]);
  const iceServers = useRef<RTCIceServer[]>([]);
  const inCallRef = useRef(false);
  const clientRef = useRef<Client | null>(null);

  const [inCall, setInCall] = useState(false);
  const [remoteOn, setRemoteOn] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [error, setError] = useState<string | null>(null);

  function send(type: Signal["type"], data?: unknown) {
    clientRef.current?.publish({
      destination: `/app/session/${sessionId}/signal`,
      body: JSON.stringify({ type, data }),
    });
  }

  function closePeer() {
    pcRef.current?.close();
    pcRef.current = null;
    pendingIce.current = [];
    if (remoteVideo.current) remoteVideo.current.srcObject = null;
    setRemoteOn(false);
  }

  /** A fresh connection to the other person, with my camera + mic attached. */
  function createPeer() {
    closePeer();
    const pc = new RTCPeerConnection({ iceServers: iceServers.current });
    localStream.current?.getTracks().forEach((t) => pc.addTrack(t, localStream.current!));
    pc.onicecandidate = (e) => {
      if (e.candidate) send("ice", e.candidate.toJSON());
    };
    pc.ontrack = (e) => {
      if (remoteVideo.current) remoteVideo.current.srcObject = e.streams[0];
      setRemoteOn(true);
    };
    pc.onconnectionstatechange = () => {
      // "disconnected" = the other side vanished (closed tab, lost Wi-Fi)
      if (["disconnected", "failed", "closed"].includes(pc.connectionState)) setRemoteOn(false);
      if (pc.connectionState === "connected") setRemoteOn(true);
    };
    pcRef.current = pc;
    return pc;
  }

  async function flushPendingIce(pc: RTCPeerConnection) {
    for (const c of pendingIce.current) await pc.addIceCandidate(c);
    pendingIce.current = [];
  }

  async function handleSignal(msg: Signal) {
    if (msg.senderId === myUserId || !inCallRef.current) return;
    switch (msg.type) {
      case "ready":
        if (isMentor) {
          const pc = createPeer();
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          send("offer", offer);
        } else {
          closePeer();
          send("ready"); // "I'm here too" -> the mentor will send an offer
        }
        break;
      case "offer": {
        const pc = createPeer();
        await pc.setRemoteDescription(msg.data as RTCSessionDescriptionInit);
        await flushPendingIce(pc);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        send("answer", answer);
        break;
      }
      case "answer":
        if (pcRef.current) {
          await pcRef.current.setRemoteDescription(msg.data as RTCSessionDescriptionInit);
          await flushPendingIce(pcRef.current);
        }
        break;
      case "ice": {
        const pc = pcRef.current;
        // Candidates can arrive before the offer/answer; keep them until we're ready.
        if (pc && pc.remoteDescription) await pc.addIceCandidate(msg.data as RTCIceCandidateInit);
        else pendingIce.current.push(msg.data as RTCIceCandidateInit);
        break;
      }
      case "leave":
        closePeer();
        break;
    }
  }

  // Listen for signals on the shared WebSocket.
  useEffect(() => {
    clientRef.current = client;
    if (!client || !connected) return;
    const sub = client.subscribe(`/topic/session/${sessionId}/signal`, (m) => {
      handleSignal(JSON.parse(m.body)).catch((e) => console.error("Signal error", e));
    });
    // If the WebSocket reconnected while we're in a call, announce ourselves again.
    if (inCallRef.current) send("ready");
    return () => sub.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, connected, sessionId]);

  async function joinCall() {
    setError(null);
    try {
      iceServers.current = await getIceServers();
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      localStream.current = stream;
      if (localVideo.current) localVideo.current.srcObject = stream;
      inCallRef.current = true;
      setInCall(true);
      setMicOn(true);
      setCamOn(true);
      send("ready");
    } catch {
      setError("Could not open camera/microphone. Allow access in the browser and try again.");
    }
  }

  function leaveCall() {
    if (inCallRef.current) send("leave");
    inCallRef.current = false;
    closePeer();
    localStream.current?.getTracks().forEach((t) => t.stop()); // turns the camera light off
    localStream.current = null;
    if (localVideo.current) localVideo.current.srcObject = null;
    setInCall(false);
  }

  function toggle(kind: "audio" | "video") {
    const track = kind === "audio" ? localStream.current?.getAudioTracks()[0] : localStream.current?.getVideoTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled; // the other person sees black / hears silence
    if (kind === "audio") setMicOn(track.enabled);
    else setCamOn(track.enabled);
  }

  // Hang up automatically when the session ends or you leave the page.
  useEffect(() => {
    if (readOnly && inCallRef.current) leaveCall();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readOnly]);
  useEffect(() => {
    // Closing or refreshing the tab: tell the other person right away.
    const onPageHide = () => {
      if (inCallRef.current) send("leave");
    };
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      if (inCallRef.current) send("leave");
      inCallRef.current = false;
      pcRef.current?.close();
      localStream.current?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const btn = "rounded-md border border-zinc-300 px-2.5 py-1 text-xs hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900";

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-zinc-200 p-2 dark:border-zinc-800">
      <div className="relative aspect-video overflow-hidden rounded-md bg-zinc-900">
        <video ref={remoteVideo} autoPlay playsInline className="h-full w-full object-cover" data-testid="remote-video" />
        {!remoteOn && (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-zinc-400">
            {inCall ? "Waiting for the other person to join the call…" : "Video call"}
          </div>
        )}
        {/* My own camera, small in the corner. muted = don't play my own voice back to me. */}
        <video ref={localVideo} autoPlay playsInline muted
          className={`absolute bottom-2 right-2 w-1/3 rounded border border-zinc-700 bg-black ${inCall ? "" : "hidden"}`} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {!inCall ? (
          <button onClick={joinCall} disabled={!connected || readOnly}
            className="rounded-md bg-green-600 px-3 py-1 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50">
            Join call
          </button>
        ) : (
          <>
            <button onClick={() => toggle("audio")} className={btn}>{micOn ? "🎙️ Mute" : "🔇 Unmute"}</button>
            <button onClick={() => toggle("video")} className={btn}>{camOn ? "📷 Camera off" : "📷 Camera on"}</button>
            <button onClick={leaveCall} className="rounded-md bg-red-600 px-3 py-1 text-xs text-white hover:bg-red-700">Hang up</button>
          </>
        )}
        {inCall && <span className={`text-xs ${remoteOn ? "text-green-600" : "text-zinc-500"}`}>{remoteOn ? "● Connected" : "Connecting…"}</span>}
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
