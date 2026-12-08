package com.mentor.platform.realtime;

import org.springframework.messaging.handler.annotation.MessageExceptionHandler;
import org.springframework.messaging.simp.annotation.SendToUser;
import org.springframework.web.bind.annotation.ControllerAdvice;

/**
 * If any @MessageMapping method (editor, chat, ...) throws, the error text is sent
 * privately to the sender on /user/queue/errors instead of being lost.
 */
@ControllerAdvice
public class WebSocketErrorAdvice {

    @MessageExceptionHandler
    @SendToUser("/queue/errors")
    public String handleError(Exception e) {
        return e.getMessage();
    }
}
