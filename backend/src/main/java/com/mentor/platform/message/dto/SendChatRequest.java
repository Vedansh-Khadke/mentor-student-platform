package com.mentor.platform.message.dto;

/** What the browser sends: {"content": "hello"}. */
public record SendChatRequest(String content) {
}
