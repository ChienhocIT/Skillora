package com.example.skillora_platform.config;

import java.time.Duration;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.util.ReflectionTestUtils;

import com.fasterxml.jackson.databind.ObjectMapper;

import static org.assertj.core.api.Assertions.assertThat;

class RateLimitFilterTest {

    @Test
    void shouldLimitEachForwardedClientSeparately() throws Exception {
        RateLimitFilter filter = filter(Duration.ofMinutes(1));
        assertThat(login(filter, "203.0.113.1")).isEqualTo(200);
        assertThat(login(filter, "203.0.113.1")).isEqualTo(200);
        assertThat(login(filter, "203.0.113.1")).isEqualTo(429);
        assertThat(login(filter, "203.0.113.2")).isEqualTo(200);
    }

    @Test
    void shouldForgetClientsWhoseWindowHasEnded() throws Exception {
        RateLimitFilter filter = filter(Duration.ofMillis(200));
        for (int i = 0; i < 20; i++) {
            login(filter, "203.0.113." + i);
        }
        Thread.sleep(450);
        login(filter, "198.51.100.1");
        assertThat((Map<?, ?>) ReflectionTestUtils.getField(filter, "counters")).hasSize(1);
    }

    private RateLimitFilter filter(Duration window) {
        return new RateLimitFilter(new RateLimitProperties(true, window, 2, 2, 2, 2, 2), new ObjectMapper().findAndRegisterModules());
    }

    private int login(RateLimitFilter filter, String clientIp) throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/v1/auth/login");
        request.addHeader("X-Forwarded-For", clientIp);
        MockHttpServletResponse response = new MockHttpServletResponse();
        filter.doFilter(request, response, new MockFilterChain());
        return response.getStatus();
    }
}
