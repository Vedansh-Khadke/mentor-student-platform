import { Client } from "@stomp/stompjs";
import SockJS from "sockjs-client";
import { API_URL } from "./api";
import { getToken } from "./auth";

/**
 * Creates a STOMP client that talks to Spring's /ws endpoint.
 * - SockJS gives a fallback when a network blocks WebSockets.
 * - The JWT goes in the CONNECT frame (browsers can't set headers on WebSockets).
 * - If the connection drops, it reconnects automatically every 3 seconds.
 */
export function createStompClient(): Client {
  return new Client({
    webSocketFactory: () => new SockJS(`${API_URL}/ws`),
    connectHeaders: { Authorization: `Bearer ${getToken()}` },
    reconnectDelay: 3000,
    debug: () => {}, // change to (msg) => console.log(msg) to see every frame
  });
}
