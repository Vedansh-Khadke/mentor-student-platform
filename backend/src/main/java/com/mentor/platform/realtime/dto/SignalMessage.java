package com.mentor.platform.realtime.dto;

import java.util.UUID;

import tools.jackson.databind.JsonNode;

/**
 * A WebRTC signaling message. The server doesn't understand SDP or ICE; it just
 * passes them along, like a post office.
 *
 * type:
 *   "ready"  - I opened my camera and want to connect
 *   "offer"  - SDP offer   (data = {type, sdp})
 *   "answer" - SDP answer  (data = {type, sdp})
 *   "ice"    - one network candidate (data = {candidate, sdpMid, sdpMLineIndex})
 *   "leave"  - I hung up
 * senderId is filled in by the server.
 */
public record SignalMessage(String type, JsonNode data, UUID senderId) {
}
