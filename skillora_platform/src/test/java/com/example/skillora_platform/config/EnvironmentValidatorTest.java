package com.example.skillora_platform.config;

import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class EnvironmentValidatorTest {

    private static final String SANDBOX = "https://sandbox.vnpayment.vn/";
    private static final String LIVE = "https://pay.vnpay.vn/";

    @Test
    void shouldRefuseToMixSandboxAndLiveVnPay() {
        assertThatCode(() -> validate(SANDBOX, SANDBOX)).doesNotThrowAnyException();
        assertThatCode(() -> validate(LIVE, LIVE)).doesNotThrowAnyException();
        assertThatThrownBy(() -> validate(LIVE, SANDBOX))
                .isInstanceOf(IllegalStateException.class).hasMessageContaining("VNPAY_API_URL");
        assertThatThrownBy(() -> validate(SANDBOX, LIVE)).isInstanceOf(IllegalStateException.class);
    }

    private void validate(String paymentUrl, String apiUrl) {
        MockEnvironment environment = new MockEnvironment()
                .withProperty("skillora.security.jwt.secret", "a-test-secret-that-is-long-enough-1234")
                .withProperty("DB_HOST", "db")
                .withProperty("DB_PASSWORD", "test")
                .withProperty("FRONTEND_URL", "https://skillora.example")
                .withProperty("spring.mail.host", "mail")
                .withProperty("skillora.payment.vnpay.tmn-code", "test")
                .withProperty("skillora.payment.vnpay.hash-secret", "test")
                .withProperty("skillora.payment.vnpay.payment-url", paymentUrl)
                .withProperty("skillora.payment.vnpay.api-url", apiUrl)
                .withProperty("skillora.payment.momo.partner-code", "test")
                .withProperty("skillora.payment.momo.access-key", "test")
                .withProperty("skillora.payment.momo.secret-key", "test");
        environment.setActiveProfiles("prod");
        new EnvironmentValidator(environment).run(null);
    }
}
