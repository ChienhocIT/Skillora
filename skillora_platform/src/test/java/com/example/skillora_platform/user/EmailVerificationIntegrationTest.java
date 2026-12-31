package com.example.skillora_platform.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDateTime;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.example.skillora_platform.user.entity.EmailVerificationToken;
import com.example.skillora_platform.user.repository.EmailVerificationTokenRepository;
import com.example.skillora_platform.user.repository.InstructorProfileRepository;
import com.example.skillora_platform.user.repository.RefreshTokenRepository;
import com.example.skillora_platform.user.repository.UserProfileRepository;
import com.example.skillora_platform.user.repository.UserRepository;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class EmailVerificationIntegrationTest {

    private static final String EMAIL = "verify@example.com";

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private JdbcTemplate jdbcTemplate;
    @Autowired private UserRepository userRepository;
    @Autowired private UserProfileRepository userProfileRepository;
    @Autowired private InstructorProfileRepository instructorProfileRepository;
    @Autowired private RefreshTokenRepository refreshTokenRepository;
    @Autowired private EmailVerificationTokenRepository tokenRepository;

    @MockitoBean private JavaMailSender mailSender;

    @BeforeEach
    @AfterEach
    void cleanDatabase() {
        tokenRepository.deleteAll();
        refreshTokenRepository.deleteAll();
        instructorProfileRepository.deleteAll();
        userProfileRepository.deleteAll();
        userRepository.deleteAll();
    }

    @Test
    void shouldMailHashedSingleUseTokenOnRegistration() throws Exception {
        String accessToken = register();
        String rawToken = mailedToken();

        assertThat(tokenRepository.findAll()).singleElement()
                .extracting(EmailVerificationToken::getTokenHash).isNotEqualTo(rawToken);
        me(accessToken, false);

        verifyEmail(rawToken, 200);
        me(accessToken, true);
        verifyEmail(rawToken, 400);
    }

    @Test
    void shouldGiveTheSameAnswerForUnknownAndExpiredTokens() throws Exception {
        String accessToken = register();
        String rawToken = mailedToken();
        jdbcTemplate.update("update email_verification_tokens set expires_at = ?", LocalDateTime.now().minusSeconds(1));

        String expired = verifyEmail(rawToken, 400);
        String unknown = verifyEmail("unknown-token", 400);

        assertThat(objectMapper.readTree(expired).get("message"))
                .isEqualTo(objectMapper.readTree(unknown).get("message"));
        me(accessToken, false);
    }

    @Test
    void shouldEnforceResendCooldownAndInvalidateTheOlderLink() throws Exception {
        String accessToken = register();
        String firstToken = mailedToken();

        resend(accessToken, 429);
        jdbcTemplate.update("update email_verification_tokens set created_at = ?", LocalDateTime.now().minusMinutes(2));
        String secondToken = resend(accessToken, 200).at("/data/verificationToken").asText();

        verifyEmail(firstToken, 400);
        verifyEmail(secondToken, 200);
        assertThat(resend(accessToken, 200).at("/data/emailVerified").asBoolean()).isTrue();
    }

    @Test
    void shouldRequireAuthenticationToResend() throws Exception {
        mockMvc.perform(post("/api/v1/auth/verify-email/resend")).andExpect(status().isUnauthorized());
    }

    @Test
    void shouldKeepRegistrationWhenMailDeliveryFails() throws Exception {
        doThrow(new MailSendException("smtp down")).when(mailSender).send(any(SimpleMailMessage.class));

        me(register(), false);

        assertThat(userRepository.existsByEmailIgnoreCase(EMAIL)).isTrue();
    }

    private String register() throws Exception {
        String body = mockMvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + EMAIL + "\",\"password\":\"Password@123\",\"fullName\":\"Verify User\"}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        assertThat(body).doesNotContain("verificationToken");
        return objectMapper.readTree(body).at("/data/accessToken").asText();
    }

    private String mailedToken() {
        ArgumentCaptor<SimpleMailMessage> captor = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mailSender).send(captor.capture());
        assertThat(captor.getValue().getTo()).containsExactly(EMAIL);
        return captor.getValue().getText().split("/verify-email\\?token=")[1].split("\\s")[0];
    }

    private String verifyEmail(String token, int expectedStatus) throws Exception {
        return mockMvc.perform(post("/api/v1/auth/verify-email").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"token\":\"" + token + "\"}"))
                .andExpect(status().is(expectedStatus))
                .andReturn().getResponse().getContentAsString();
    }

    private JsonNode resend(String accessToken, int expectedStatus) throws Exception {
        return objectMapper.readTree(mockMvc.perform(post("/api/v1/auth/verify-email/resend")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().is(expectedStatus))
                .andReturn().getResponse().getContentAsString());
    }

    private void me(String accessToken, boolean verified) throws Exception {
        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.emailVerified").value(verified));
    }
}
