"use client";

import { useEffect, useState } from "react";
import type { Client } from "@stomp/stompjs";
import { createStompClient } from "@/lib/stomp";

/**
 * Opens ONE WebSocket connection for the session room and shares it with the
 * editor (and later chat + video). Closes it when you leave the page.
 */
export function useStomp(enabled: boolean) {
  const [client, setClient] = useState<Client | null>(null);
  const [connected, setConnected] = useState(false);
  const [everConnected, setEverConnected] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    const c = createStompClient();
    // onConnect also runs after every automatic reconnect.
    c.onConnect = () => {
      setClient(c);
      setConnected(true);
      setEverConnected(true);
    };
    c.onWebSocketClose = () => setConnected(false);
    c.onStompError = (frame) => console.error("STOMP error:", frame.headers["message"]);
    c.activate();
    return () => {
      c.deactivate();
      setClient(null);
      setConnected(false);
    };
  }, [enabled]);

  // "reconnecting" = we were connected before and lost it; show a banner while it retries.
  return { client, connected, reconnecting: everConnected && !connected };
}
