"use client";

import type { Client } from "@stomp/stompjs";
import { useEffect, useRef, useState } from "react";
import { getIceServers } from "@/lib/webrtc";
import { Icon, lightButton, outlineButton } from "./ui";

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

  const btn = `${outlineButton} px-3! text-sm`;

  return (
    <section aria-label="Video call" className="flex flex-col gap-3 rounded-xl bg-plum-panel p-3">
      <div className="relative aspect-video overflow-hidden rounded-lg bg-plum-deep">
        {/* The frame colour shows who you see: coral = mentor, aqua = student */}
        <video ref={remoteVideo} autoPlay playsInline data-testid="remote-video"
          className={`h-full w-full rounded-lg object-cover ${remoteOn ? `border-3 ${isMentor ? "border-student" : "border-mentor"}` : ""}`} />
        {!remoteOn && (
          <div className="absolute inset-0 flex items-center justify-center px-6 pb-4 text-center text-sm text-haze">
            {inCall ? "Waiting for the other person to join the call" : "Join the call to turn on your camera"}
          </div>
        )}
        {/* My own camera, small in the corner. muted = don't play my own voice back to me. */}
        <video ref={localVideo} autoPlay playsInline muted
          className={`absolute right-3 bottom-3 w-1/4 rounded-md border-2 bg-black ${isMentor ? "border-mentor" : "border-student"} ${inCall ? "" : "hidden"}`} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {!inCall ? (
          <button onClick={joinCall} disabled={!connected || readOnly} className={`${lightButton} w-full`}>
            <Icon name="camera" /> Join call
          </button>
        ) : (
          <>
            <button onClick={() => toggle("audio")} className={btn}><Icon name={micOn ? "mic" : "micOff"} />{micOn ? "Mute" : "Unmute"}</button>
            <button onClick={() => toggle("video")} className={btn}><Icon name={camOn ? "camera" : "cameraOff"} />{camOn ? "Stop video" : "Start video"}</button>
            <button onClick={leaveCall} className={`${btn} ml-auto border-danger-soft! text-danger-soft!`}>Hang up</button>
          </>
        )}
      </div>
      {error && <p role="alert" className="text-sm text-danger-soft">{error}</p>}
    </section>
  );
}
