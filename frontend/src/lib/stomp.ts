import { Client } from "@stomp/stompjs";
import SockJS from "sockjs-client";
import { API_URL } from "./api";
import { getToken } from "./auth";

/**
 * Creates a STOMP client that talks to Spring's /ws endpoint.
 * - SockJS gives a fallback when a network blocks WebSockets.
 * - The JWT goes in the CONNECT frame (browsers can't set headers on WebSockets).
 * - If the connection drops, it reconnects automatically every 3 seconds.
 * - Heartbeats notice a dead connection (sleeping laptop, lost Wi-Fi) within ~20 seconds.
 */
export function createStompClient(): Client {
  return new Client({
    webSocketFactory: () => new SockJS(`${API_URL}/ws`),
    // Read the token right before every (re)connect, in case it changed.
    beforeConnect: (client) => {
      client.connectHeaders = { Authorization: `Bearer ${getToken()}` };
    },
    reconnectDelay: 3000,
    // "Still here" pings every 10 s both ways, so dead connections are detected quickly.
    heartbeatIncoming: 10000,
    heartbeatOutgoing: 10000,
    debug: () => {}, // change to (msg) => console.log(msg) to see every frame
  });
}
