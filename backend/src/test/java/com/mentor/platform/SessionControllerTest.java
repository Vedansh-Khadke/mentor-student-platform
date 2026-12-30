package com.mentor.platform;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import com.jayway.jsonpath.JsonPath;

@SpringBootTest
@AutoConfigureMockMvc
class SessionControllerTest {

    @Autowired
    private MockMvc mockMvc;

    private String signup(String role) throws Exception {
        String email = role.toLowerCase() + "-" + UUID.randomUUID() + "@test.com";
        String body = """
                {"name":"%s user","email":"%s","password":"password123","role":"%s"}
                """.formatted(role, email, role);
        String json = mockMvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON).content(body))
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(json, "$.token");
    }

    private ResultActions postJson(String path, String token, String body) throws Exception {
        return mockMvc.perform(post(path).header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private String createSession(String mentorToken) throws Exception {
        String json = postJson("/api/sessions/create", mentorToken, "{\"title\":\"Java basics\"}")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("WAITING"))
                .andExpect(jsonPath("$.student").doesNotExist())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(json, "$.id");
    }

    private String idBody(String id) {
        return "{\"sessionId\":\"" + id + "\"}";
    }

    @Test
    void fullSessionFlow() throws Exception {
        String mentor = signup("MENTOR");
        String student = signup("STUDENT");
        String id = createSession(mentor);

        postJson("/api/sessions/join", student, idBody(id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACTIVE"))
                .andExpect(jsonPath("$.student.role").value("STUDENT"));

        // re-joining (page refresh) is fine
        postJson("/api/sessions/join", student, idBody(id)).andExpect(status().isOk());

        mockMvc.perform(get("/api/sessions/" + id).header("Authorization", "Bearer " + mentor))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Java basics"));

        mockMvc.perform(get("/api/sessions/mine").header("Authorization", "Bearer " + student))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(id));

        postJson("/api/sessions/end", mentor, idBody(id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ENDED"));
    }

    @Test
    void studentsCannotCreateSessions() throws Exception {
        postJson("/api/sessions/create", signup("STUDENT"), "{\"title\":\"x\"}")
                .andExpect(status().isForbidden());
    }

    @Test
    void secondStudentGetsSessionFull() throws Exception {
        String id = createSession(signup("MENTOR"));
        postJson("/api/sessions/join", signup("STUDENT"), idBody(id)).andExpect(status().isOk());
        postJson("/api/sessions/join", signup("STUDENT"), idBody(id))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("This session already has a student"));
    }

    @Test
    void endedSessionCannotBeJoined() throws Exception {
        String mentor = signup("MENTOR");
        String id = createSession(mentor);
        postJson("/api/sessions/end", mentor, idBody(id)).andExpect(status().isOk());
        postJson("/api/sessions/join", signup("STUDENT"), idBody(id)).andExpect(status().isGone());
    }

    @Test
    void bothPeopleCanReopenAnEndedSessionButOthersCannot() throws Exception {
        String mentor = signup("MENTOR");
        String student = signup("STUDENT");
        String other = signup("STUDENT");
        String id = createSession(mentor);
        postJson("/api/sessions/join", student, idBody(id)).andExpect(status().isOk());
        postJson("/api/sessions/end", mentor, idBody(id)).andExpect(status().isOk());

        for (String person : new String[] {mentor, student}) {
            // Reopening must not bring the session back to life.
            postJson("/api/sessions/join", person, idBody(id))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.status").value("ENDED"));
            for (String part : new String[] {"/code", "/messages"}) {
                mockMvc.perform(get("/api/sessions/" + id + part).header("Authorization", "Bearer " + person))
                        .andExpect(status().isOk());
            }
        }

        postJson("/api/sessions/join", other, idBody(id)).andExpect(status().isGone());
        for (String part : new String[] {"", "/code", "/messages"}) {
            mockMvc.perform(get("/api/sessions/" + id + part).header("Authorization", "Bearer " + other))
                    .andExpect(status().isNotFound());
        }
    }

    @Test
    void strangersCannotSeeOrEndASession() throws Exception {
        String id = createSession(signup("MENTOR"));
        String stranger = signup("MENTOR");
        mockMvc.perform(get("/api/sessions/" + id).header("Authorization", "Bearer " + stranger))
                .andExpect(status().isNotFound());
        postJson("/api/sessions/end", stranger, idBody(id)).andExpect(status().isNotFound());
        postJson("/api/sessions/join", stranger, idBody(id)).andExpect(status().isForbidden());
    }

    @Test
    void unknownSessionIs404() throws Exception {
        postJson("/api/sessions/join", signup("STUDENT"), idBody(UUID.randomUUID().toString()))
                .andExpect(status().isNotFound());
    }
}
