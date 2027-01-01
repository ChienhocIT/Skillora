package com.example.skillora_platform.commerce.service;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;

import com.example.skillora_platform.commerce.dto.MomoIpnRequest;

/** Signs what a gateway would send, following the gateways' documentation rather than the production code. */
public final class GatewaySigner {

    public static final String VNPAY_SECRET = "test-vnpay-secret";
    public static final String MOMO_ACCESS_KEY = "test-access";
    public static final String MOMO_SECRET = "test-momo-secret";

    private GatewaySigner() {
    }

    public static Map<String, String> vnPayCallback(Map<String, String> params) {
        Map<String, String> signed = new LinkedHashMap<>(params);
        String data = new TreeMap<>(params).entrySet().stream()
                .filter(entry -> entry.getValue() != null && !entry.getValue().isBlank())
                .map(entry -> encode(entry.getKey()) + "=" + encode(entry.getValue()))
                .collect(Collectors.joining("&"));
        signed.put("vnp_SecureHash", PaymentSignatureUtils.hmacSha512(VNPAY_SECRET, data));
        return signed;
    }

    public static Map<String, String> vnPayQueryAnswer(Map<String, String> answer) {
        Map<String, String> signed = new LinkedHashMap<>(answer);
        String data = List.of("ResponseId", "Command", "ResponseCode", "Message", "TmnCode", "TxnRef", "Amount",
                        "BankCode", "PayDate", "TransactionNo", "TransactionType", "TransactionStatus", "OrderInfo",
                        "PromotionCode", "PromotionAmount").stream()
                .map(field -> answer.getOrDefault("vnp_" + field, ""))
                .collect(Collectors.joining("|"));
        signed.put("vnp_SecureHash", PaymentSignatureUtils.hmacSha512(VNPAY_SECRET, data));
        return signed;
    }

    public static String vnPayQueryRequest(Map<String, String> request) {
        return PaymentSignatureUtils.hmacSha512(VNPAY_SECRET, List.of("RequestId", "Version", "Command", "TmnCode",
                        "TxnRef", "TransactionDate", "CreateDate", "IpAddr", "OrderInfo").stream()
                .map(field -> request.get("vnp_" + field))
                .collect(Collectors.joining("|")));
    }

    public static String momoQueryRequest(MomoQueryPayload payload) {
        return PaymentSignatureUtils.hmacSha256(MOMO_SECRET, "accessKey=" + MOMO_ACCESS_KEY
                + "&orderId=" + payload.orderId()
                + "&partnerCode=" + payload.partnerCode()
                + "&requestId=" + payload.requestId());
    }

    public static String momoCallback(MomoIpnRequest ipn) {
        return PaymentSignatureUtils.hmacSha256(MOMO_SECRET, "accessKey=" + MOMO_ACCESS_KEY
                + "&amount=" + text(ipn.getAmount())
                + "&extraData=" + text(ipn.getExtraData())
                + "&message=" + text(ipn.getMessage())
                + "&orderId=" + text(ipn.getOrderId())
                + "&orderInfo=" + text(ipn.getOrderInfo())
                + "&orderType=" + text(ipn.getOrderType())
                + "&partnerCode=" + text(ipn.getPartnerCode())
                + "&payType=" + text(ipn.getPayType())
                + "&requestId=" + text(ipn.getRequestId())
                + "&responseTime=" + text(ipn.getResponseTime())
                + "&resultCode=" + text(ipn.getResultCode())
                + "&transId=" + text(ipn.getTransId()));
    }

    private static String text(Object value) {
        return value == null ? "" : value.toString();
    }

    private static String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }
}
