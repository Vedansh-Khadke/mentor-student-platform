package com.mentor.platform;

import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import com.jayway.jsonpath.JsonPath;

@SpringBootTest
@AutoConfigureMockMvc
class AuthControllerTest {

    @Autowired
    private MockMvc mockMvc;

    private String signup(String email, String role) throws Exception {
        String body = """
                {"name":"Test","email":"%s","password":"password123","role":"%s"}
                """.formatted(email, role);
        String json = mockMvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.token", notNullValue()))
                .andExpect(jsonPath("$.user.role").value(role))
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(json, "$.token");
    }

    @Test
    void signupLoginAndMe() throws Exception {
        signup("mentor1@test.com", "MENTOR");

        String json = mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"MENTOR1@test.com\",\"password\":\"password123\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String token = JsonPath.read(json, "$.token");

        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("mentor1@test.com"))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());
    }

    @Test
    void wrongPasswordIsRejected() throws Exception {
        signup("student1@test.com", "STUDENT");
        mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"student1@test.com\",\"password\":\"wrong-password\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("Wrong email or password"));
    }

    @Test
    void duplicateEmailIsRejected() throws Exception {
        signup("dup@test.com", "STUDENT");
        mockMvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"X\",\"email\":\"dup@test.com\",\"password\":\"password123\",\"role\":\"MENTOR\"}"))
                .andExpect(status().isConflict());
    }

    @Test
    void invalidSignupGives400() throws Exception {
        mockMvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"X\",\"email\":\"not-an-email\",\"password\":\"short\",\"role\":\"MENTOR\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void rolesAreEnforced() throws Exception {
        String mentor = signup("mentor2@test.com", "MENTOR");
        String student = signup("student2@test.com", "STUDENT");

        mockMvc.perform(get("/api/auth/mentor-only").header("Authorization", "Bearer " + mentor))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/auth/mentor-only").header("Authorization", "Bearer " + student))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer fake.token.here"))
                .andExpect(status().isUnauthorized());
    }
}
