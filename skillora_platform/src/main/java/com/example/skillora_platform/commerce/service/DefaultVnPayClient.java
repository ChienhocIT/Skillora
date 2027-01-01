package com.example.skillora_platform.commerce.service;

import java.util.Map;
import java.util.TreeMap;

import org.springframework.core.ParameterizedTypeReference;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import com.example.skillora_platform.config.VnPayProperties;

import lombok.RequiredArgsConstructor;

@Component
@RequiredArgsConstructor
public class DefaultVnPayClient implements VnPayClient {

    private final RestClient.Builder restClientBuilder;
    private final VnPayProperties vnPayProperties;

    @Override
    public Map<String, String> query(Map<String, String> request) {
        Map<String, Object> body = restClientBuilder.build()
                .post()
                .uri(vnPayProperties.resolvedApiUrl())
                .body(request)
                .retrieve()
                .body(new ParameterizedTypeReference<>() {
                });
        Map<String, String> response = new TreeMap<>();
        if (body != null) {
            body.forEach((key, value) -> response.put(key, value == null ? "" : value.toString()));
        }
        return response;
    }
}
