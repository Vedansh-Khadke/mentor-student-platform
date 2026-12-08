package com.mentor.platform.realtime;

import java.security.Principal;

import org.springframework.messaging.MessageDeliveryException;
import org.springframework.security.core.Authentication;

import com.mentor.platform.auth.AuthUser;

public final class RealtimeUtils {

    private RealtimeUtils() {
    }

    /** Gets our AuthUser back out of the WebSocket connection's Principal. */
    public static AuthUser authUser(Principal principal) {
        if (principal instanceof Authentication auth && auth.getPrincipal() instanceof AuthUser user) {
            return user;
        }
        throw new MessageDeliveryException("Not authenticated");
    }
}
