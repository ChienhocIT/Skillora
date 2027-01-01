package com.example.skillora_platform.config;

import java.net.ServerSocket;
import java.time.Duration;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.boot.autoconfigure.http.client.HttpClientAutoConfiguration;
import org.springframework.boot.autoconfigure.jackson.JacksonAutoConfiguration;
import org.springframework.boot.autoconfigure.http.HttpMessageConvertersAutoConfiguration;
import org.springframework.boot.autoconfigure.web.client.RestClientAutoConfiguration;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.http.client.ClientHttpRequestFactorySettings;
import org.springframework.boot.test.context.ConfigDataApplicationContextInitializer;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;

import com.example.skillora_platform.chat.entity.ChatRole;
import com.example.skillora_platform.chat.service.DefaultGeminiClient;
import com.example.skillora_platform.chat.service.GeminiMessage;
import com.example.skillora_platform.commerce.service.DefaultMomoClient;
import com.example.skillora_platform.commerce.service.MomoQueryPayload;
import com.example.skillora_platform.exception.BusinessException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.junit.jupiter.api.Assertions.assertTimeoutPreemptively;

/** A provider that accepts the connection and then says nothing must not hold the request forever. */
class ProviderTimeoutTest {

    private final ApplicationContextRunner runner = new ApplicationContextRunner()
            .withInitializer(new ConfigDataApplicationContextInitializer())
            .withConfiguration(AutoConfigurations.of(JacksonAutoConfiguration.class,
                    HttpMessageConvertersAutoConfiguration.class, HttpClientAutoConfiguration.class,
                    RestClientAutoConfiguration.class))
            .withUserConfiguration(Clients.class);

    @Test
    void shouldLimitProviderCallsByDefault() {
        runner.run(context -> {
            ClientHttpRequestFactorySettings settings = context.getBean(ClientHttpRequestFactorySettings.class);
            assertThat(settings.connectTimeout()).isEqualTo(Duration.ofSeconds(5));
            assertThat(settings.readTimeout()).isEqualTo(Duration.ofSeconds(30));
            assertThat(context.getBean(GeminiProperties.class).timeout()).isEqualTo(Duration.ofSeconds(60));
        });
    }

    @Test
    void shouldGiveUpOnASilentProvider() throws Exception {
        try (ServerSocket silent = new ServerSocket(0)) {
            String url = "http://127.0.0.1:" + silent.getLocalPort();
            runner.withPropertyValues("spring.http.client.read-timeout=200ms",
                    "skillora.payment.momo.endpoint=" + url + "/create",
                    "skillora.ai.gemini.base-url=" + url, "skillora.ai.gemini.api-key=test",
                    "skillora.ai.gemini.timeout=200ms").run(context -> {
                        DefaultMomoClient momo = context.getBean(DefaultMomoClient.class);
                        DefaultGeminiClient gemini = context.getBean(DefaultGeminiClient.class);
                        assertTimeoutPreemptively(Duration.ofSeconds(10), () -> {
                            assertThatThrownBy(() -> momo.query(new MomoQueryPayload("p", "r", "o", "vi", "s")))
                                    .isInstanceOf(BusinessException.class);
                            assertThatThrownBy(() -> gemini.generate("system",
                                    List.of(new GeminiMessage(ChatRole.USER, "hi"))))
                                    .isInstanceOf(BusinessException.class);
                        });
                    });
        }
    }

    @Configuration
    @EnableConfigurationProperties({MomoProperties.class, GeminiProperties.class})
    @Import({DefaultMomoClient.class, DefaultGeminiClient.class})
    static class Clients {
    }
}
