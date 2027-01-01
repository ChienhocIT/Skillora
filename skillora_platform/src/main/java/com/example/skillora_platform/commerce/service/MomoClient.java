package com.example.skillora_platform.commerce.service;

public interface MomoClient {

    MomoCreatePaymentResult createPayment(MomoCreatePaymentPayload payload);

    MomoQueryResult query(MomoQueryPayload payload);
}
