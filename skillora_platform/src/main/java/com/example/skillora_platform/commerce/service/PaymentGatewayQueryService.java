package com.example.skillora_platform.commerce.service;

import java.math.BigDecimal;
import java.time.ZonedDateTime;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import org.springframework.stereotype.Service;

import com.example.skillora_platform.commerce.entity.PaymentTransaction;
import com.example.skillora_platform.config.MomoProperties;
import com.example.skillora_platform.config.VnPayProperties;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/**
 * Asks a gateway what became of a payment. Only answers the gateway documents as "not paid" count as such; anything
 * else is UNDECIDED, because reading it wrongly would close an order the customer has paid for.
 *
 * @see <a href="https://sandbox.vnpayment.vn/apis/docs/truy-van-hoan-tien/querydr&refund.html">VNPay querydr</a>
 * @see <a href="https://developers.momo.vn/v3/docs/payment/api/payment-api/query/">MoMo query</a>
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class PaymentGatewayQueryService {

    private static final String SERVER_IP = "127.0.0.1";
    private static final String VNPAY_NOT_FOUND = "91";
    private static final Set<Integer> MOMO_DECLINED = Set.of(1001, 1002, 1003, 1004, 1005, 1006, 1007);
    /** 42: MoMo does not know the order. 1000: waiting for the customer to confirm. */
    private static final Set<Integer> MOMO_NOT_PAID_YET = Set.of(42, 1000);

    private final VnPayProperties vnPayProperties;
    private final MomoProperties momoProperties;
    private final VnPayClient vnPayClient;
    private final MomoClient momoClient;
    private final ObjectMapper objectMapper;

    /** Calls the gateway, so it must not run inside a database transaction. */
    public GatewayResult query(PaymentTransaction tx) {
        try {
            return switch (tx.getGateway()) {
                case VNPAY -> queryVnPay(tx);
                case MOMO -> queryMomo(tx);
                default -> GatewayResult.undecided("This gateway cannot be queried");
            };
        } catch (RuntimeException | JsonProcessingException ex) {
            log.warn("Unable to query {} for payment transaction {}: {}",
                    tx.getGateway(), tx.getId(), ex.toString());
            return GatewayResult.undecided("Gateway query failed");
        }
    }

    private GatewayResult queryVnPay(PaymentTransaction tx) throws JsonProcessingException {
        if (!vnPayProperties.configured()) {
            return GatewayResult.undecided("VNPay is not configured");
        }
        Map<String, String> request = new LinkedHashMap<>();
        request.put("vnp_RequestId", requestId());
        request.put("vnp_Version", PaymentService.VNPAY_VERSION);
        request.put("vnp_Command", "querydr");
        request.put("vnp_TmnCode", vnPayProperties.tmnCode());
        request.put("vnp_TxnRef", tx.getGatewayOrderId());
        request.put("vnp_TransactionDate",
                objectMapper.readTree(tx.getRawRequest()).path("vnp_CreateDate").asText());
        request.put("vnp_CreateDate", PaymentService.VNPAY_DATE_FORMAT.format(
                ZonedDateTime.now(PaymentService.VNPAY_ZONE)));
        request.put("vnp_IpAddr", SERVER_IP);
        request.put("vnp_OrderInfo", "Query transaction " + tx.getGatewayOrderId());
        // VNPay signs the values in exactly this order.
        request.put("vnp_SecureHash", PaymentSignatureUtils.hmacSha512(
                vnPayProperties.hashSecret(), String.join("|", request.values())));

        Map<String, String> response = vnPayClient.query(request);
        if (response == null || !signedByVnPay(response)) {
            return GatewayResult.undecided("VNPay answer is missing or not signed");
        }
        String responseCode = response.get("vnp_ResponseCode");
        if (VNPAY_NOT_FOUND.equals(responseCode)) {
            // The customer never opened the pay page.
            return vnPayResult(GatewayResult.State.NOT_PAID_YET, response);
        }
        if (!"00".equals(responseCode) || !tx.getGatewayOrderId().equals(response.get("vnp_TxnRef"))) {
            return GatewayResult.undecided("VNPay query failed with code " + responseCode);
        }
        return vnPayResult(vnPayState(response.get("vnp_TransactionStatus")), response);
    }

    static GatewayResult.State vnPayState(String transactionStatus) {
        return switch (String.valueOf(transactionStatus)) {
            case "00" -> GatewayResult.State.CAPTURED;
            case "01" -> GatewayResult.State.NOT_PAID_YET;
            case "02" -> GatewayResult.State.DECLINED;
            // 04 means the bank took the money without VNPay finishing; the others are reviews and refunds.
            default -> GatewayResult.State.UNDECIDED;
        };
    }

    private GatewayResult vnPayResult(GatewayResult.State state, Map<String, String> response) {
        String status = response.get("vnp_TransactionStatus");
        String message = state == GatewayResult.State.CAPTURED
                ? "VNPay payment successful"
                : "VNPay reports transaction status " + status;
        return new GatewayResult(state, PaymentService.fromVnPayAmount(response.get("vnp_Amount")), status, message,
                response.get("vnp_TransactionNo"), null, null, response);
    }

    private boolean signedByVnPay(Map<String, String> response) {
        String data = Stream.of("vnp_ResponseId", "vnp_Command", "vnp_ResponseCode", "vnp_Message", "vnp_TmnCode",
                        "vnp_TxnRef", "vnp_Amount", "vnp_BankCode", "vnp_PayDate", "vnp_TransactionNo",
                        "vnp_TransactionType", "vnp_TransactionStatus", "vnp_OrderInfo", "vnp_PromotionCode",
                        "vnp_PromotionAmount")
                .map(field -> response.getOrDefault(field, ""))
                .collect(Collectors.joining("|"));
        return PaymentSignatureUtils.matches(
                PaymentSignatureUtils.hmacSha512(vnPayProperties.hashSecret(), data), response.get("vnp_SecureHash"));
    }

    private GatewayResult queryMomo(PaymentTransaction tx) {
        if (!momoProperties.configured()) {
            return GatewayResult.undecided("MoMo is not configured");
        }
        String requestId = requestId();
        String signature = PaymentSignatureUtils.hmacSha256(momoProperties.secretKey(),
                "accessKey=" + momoProperties.accessKey()
                        + "&orderId=" + tx.getGatewayOrderId()
                        + "&partnerCode=" + momoProperties.partnerCode()
                        + "&requestId=" + requestId);
        MomoQueryResult result = momoClient.query(new MomoQueryPayload(
                momoProperties.partnerCode(), requestId, tx.getGatewayOrderId(), "vi", signature));
        if (result == null || result.resultCode() == null || !tx.getGatewayOrderId().equals(result.orderId())) {
            return GatewayResult.undecided("MoMo gave no usable answer");
        }
        return new GatewayResult(
                momoState(result.resultCode()),
                result.amount() == null ? null : BigDecimal.valueOf(result.amount()),
                result.resultCode().toString(),
                result.message() == null ? "MoMo result code " + result.resultCode() : result.message(),
                result.transId() == null ? null : result.transId().toString(),
                result.payType(),
                result.responseTime(),
                result);
    }

    static GatewayResult.State momoState(int resultCode) {
        if (resultCode == 0) {
            return GatewayResult.State.CAPTURED;
        }
        if (MOMO_DECLINED.contains(resultCode)) {
            return GatewayResult.State.DECLINED;
        }
        return MOMO_NOT_PAID_YET.contains(resultCode)
                ? GatewayResult.State.NOT_PAID_YET
                : GatewayResult.State.UNDECIDED;
    }

    private String requestId() {
        return UUID.randomUUID().toString().replace("-", "");
    }
}
