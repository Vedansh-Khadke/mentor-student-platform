package com.mentor.platform.realtime.dto;

import java.util.UUID;

/**
 * One editor change. The client sends {code, language}; the server fills in
 * senderId so each browser can ignore its own echo.
 */
public record CodeUpdate(String code, String language, UUID senderId) {
}
