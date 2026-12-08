/**
 * ICE servers help two browsers find a path to each other.
 *  - STUN (free, Google): tells your browser its public address. Works on most home Wi-Fi.
 *  - TURN (optional, free tier from Metered Open Relay): relays the video when a strict
 *    network (college/office Wi-Fi) blocks direct connections.
 *    Set NEXT_PUBLIC_TURN_CREDENTIALS_URL in frontend/.env.local to turn it on.
 */
const STUN: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
];

export async function getIceServers(): Promise<RTCIceServer[]> {
  const turnUrl = process.env.NEXT_PUBLIC_TURN_CREDENTIALS_URL;
  if (!turnUrl) return STUN;
  try {
    const res = await fetch(turnUrl);
    const turn: RTCIceServer[] = await res.json();
    return [...STUN, ...turn];
  } catch {
    console.warn("Could not load TURN credentials, using STUN only");
    return STUN;
  }
}
