package com.example.skillora_platform.commerce;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.ResultMatcher;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.example.skillora_platform.commerce.entity.Coupon;
import com.example.skillora_platform.commerce.entity.DiscountType;
import com.example.skillora_platform.commerce.entity.Order;
import com.example.skillora_platform.commerce.entity.OrderStatus;
import com.example.skillora_platform.commerce.entity.PaymentGateway;
import com.example.skillora_platform.commerce.entity.PaymentReviewReason;
import com.example.skillora_platform.commerce.entity.PaymentTransaction;
import com.example.skillora_platform.commerce.entity.TxStatus;
import com.example.skillora_platform.commerce.dto.CheckoutRequest;
import com.example.skillora_platform.commerce.dto.MomoIpnRequest;
import com.example.skillora_platform.commerce.repository.CartItemRepository;
import com.example.skillora_platform.commerce.repository.CartRepository;
import com.example.skillora_platform.commerce.repository.CouponRepository;
import com.example.skillora_platform.commerce.repository.OrderItemRepository;
import com.example.skillora_platform.commerce.repository.OrderRepository;
import com.example.skillora_platform.commerce.repository.PaymentTransactionRepository;
import com.example.skillora_platform.commerce.repository.RefundRepository;
import com.example.skillora_platform.commerce.repository.WishlistRepository;
import com.example.skillora_platform.commerce.service.CouponService;
import com.example.skillora_platform.commerce.service.GatewaySigner;
import com.example.skillora_platform.commerce.service.MomoClient;
import com.example.skillora_platform.commerce.service.MomoQueryPayload;
import com.example.skillora_platform.commerce.service.MomoQueryResult;
import com.example.skillora_platform.commerce.service.PaymentReconciliationJob;
import com.example.skillora_platform.commerce.service.VnPayClient;
import com.example.skillora_platform.commerce.service.MomoCreatePaymentPayload;
import com.example.skillora_platform.commerce.service.MomoCreatePaymentResult;
import com.example.skillora_platform.commerce.service.OrderExpiryJob;
import com.example.skillora_platform.commerce.service.OrderService;
import com.example.skillora_platform.commerce.service.PaymentService;
import com.example.skillora_platform.course.entity.Course;
import com.example.skillora_platform.course.entity.CourseLevel;
import com.example.skillora_platform.course.entity.CourseStatus;
import com.example.skillora_platform.course.repository.CourseRepository;
import com.example.skillora_platform.enrollment.entity.Enrollment;
import com.example.skillora_platform.enrollment.entity.EnrollmentStatus;
import com.example.skillora_platform.enrollment.repository.EnrollmentRepository;
import com.example.skillora_platform.exception.BusinessException;
import com.example.skillora_platform.notification.entity.NotificationType;
import com.example.skillora_platform.notification.repository.NotificationRepository;
import com.example.skillora_platform.payout.repository.RevenueEntryRepository;
import com.example.skillora_platform.support.InstructorFixtures;
import com.example.skillora_platform.user.entity.Role;
import com.example.skillora_platform.user.entity.RoleName;
import com.example.skillora_platform.user.entity.User;
import com.example.skillora_platform.user.entity.UserStatus;
import com.example.skillora_platform.user.repository.RoleRepository;
import com.example.skillora_platform.user.repository.EmailVerificationTokenRepository;
import com.example.skillora_platform.user.repository.InstructorProfileRepository;
import com.example.skillora_platform.user.repository.UserRepository;
import com.example.skillora_platform.user.service.JwtService;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.hasSize;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "skillora.payment.public-base-url=http://localhost:8080",
        "skillora.payment.result-url=http://localhost:5173/payments/result",
        "skillora.payment.vnpay.tmn-code=TESTTMN",
        "skillora.payment.vnpay.hash-secret=test-vnpay-secret",
        "skillora.payment.momo.partner-code=MOMO",
        "skillora.payment.momo.access-key=test-access",
        "skillora.payment.momo.secret-key=test-momo-secret",
        "skillora.payment.momo.endpoint=http://localhost/momo"
})
class CommerceIntegrationTest {

    private static final String PASSWORD = "Password@123";

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private JwtService jwtService;
    @Autowired private PaymentService paymentService;
    @Autowired private OrderService orderService;
    @Autowired private OrderExpiryJob orderExpiryJob;
    @Autowired private JdbcTemplate jdbcTemplate;
    @Autowired private CouponService couponService;
    @Autowired private PlatformTransactionManager transactionManager;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private RoleRepository roleRepository;
    @Autowired private UserRepository userRepository;

    @Autowired
    private InstructorProfileRepository instructorProfileRepository;

    @Autowired
    private EmailVerificationTokenRepository emailVerificationTokenRepository;
    @Autowired private CourseRepository courseRepository;
    @Autowired private EnrollmentRepository enrollmentRepository;
    @Autowired private WishlistRepository wishlistRepository;
    @Autowired private CartRepository cartRepository;
    @Autowired private CartItemRepository cartItemRepository;
    @Autowired private CouponRepository couponRepository;
    @Autowired private OrderRepository orderRepository;
    @Autowired private RevenueEntryRepository revenueEntryRepository;
    @Autowired private OrderItemRepository orderItemRepository;
    @Autowired private PaymentTransactionRepository paymentTransactionRepository;
    @Autowired private RefundRepository refundRepository;
    @Autowired private NotificationRepository notificationRepository;

    @Autowired private PaymentReconciliationJob reconciliationJob;

    @MockBean private MomoClient momoClient;
    @MockBean private VnPayClient vnPayClient;

    private User instructor;
    private User student;
    private User otherStudent;
    private String instructorToken;
    private String studentToken;
    private String otherStudentToken;

    @BeforeEach
    void setUp() {
        cleanDatabase();
        instructor = createUser("instructor@example.com", "Instructor User", RoleName.INSTRUCTOR);
        student = createUser("student@example.com", "Student User", RoleName.STUDENT);
        otherStudent = createUser("other.student@example.com", "Other Student", RoleName.STUDENT);
        instructorToken = token(instructor);
        studentToken = token(student);
        otherStudentToken = token(otherStudent);
    }

    @AfterEach
    void tearDown() {
        cleanDatabase();
    }

    @Test
    void shouldAddListAndRemoveWishlistIdempotentlyAndDenyInstructor() throws Exception {
        Course course = createCourse("Wishlist Course", money("199000"), CourseStatus.PUBLISHED, false);

        mockMvc.perform(post("/api/v1/wishlist/{courseId}", course.getId())
                        .header("Authorization", bearer(studentToken)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.itemCount").value(1))
                .andExpect(jsonPath("$.data.items[0].course.title").value("Wishlist Course"));

        mockMvc.perform(post("/api/v1/wishlist/{courseId}", course.getId())
                        .header("Authorization", bearer(studentToken)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.itemCount").value(1));

        mockMvc.perform(get("/api/v1/wishlist")
                        .header("Authorization", bearer(studentToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.items", hasSize(1)));

        mockMvc.perform(delete("/api/v1/wishlist/{courseId}", course.getId())
                        .header("Authorization", bearer(studentToken)))
                .andExpect(status().isNoContent());

        mockMvc.perform(delete("/api/v1/wishlist/{courseId}", course.getId())
                        .header("Authorization", bearer(studentToken)))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/v1/wishlist")
                        .header("Authorization", bearer(studentToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.itemCount").value(0));

        mockMvc.perform(post("/api/v1/wishlist/{courseId}", course.getId())
                        .header("Authorization", bearer(instructorToken)))
                .andExpect(status().isForbidden());
    }

    @Test
    void shouldAddListRemoveCartAndRejectInvalidOrAlreadyEnrolledCourses() throws Exception {
        Course course = createCourse("Cart Course", money("199000"), CourseStatus.PUBLISHED, false);

        mockMvc.perform(post("/api/v1/cart/{courseId}", course.getId())
                        .header("Authorization", bearer(studentToken)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.itemCount").value(1))
                .andExpect(jsonPath("$.data.subtotalAmount").value(199000.0));

        mockMvc.perform(post("/api/v1/cart/{courseId}", course.getId())
                        .header("Authorization", bearer(studentToken)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.itemCount").value(1));

        mockMvc.perform(get("/api/v1/cart")
                        .header("Authorization", bearer(studentToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.items", hasSize(1)));

        mockMvc.perform(delete("/api/v1/cart/{courseId}", course.getId())
                        .header("Authorization", bearer(studentToken)))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/v1/cart")
                        .header("Authorization", bearer(studentToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.itemCount").value(0));

        Course draft = createCourse("Draft Cart Course", money("100000"), CourseStatus.DRAFT, false);
        mockMvc.perform(post("/api/v1/cart/{courseId}", draft.getId())
                        .header("Authorization", bearer(studentToken)))
                .andExpect(status().isBadRequest());

        Course deleted = createCourse("Deleted Cart Course", money("100000"), CourseStatus.PUBLISHED, true);
        mockMvc.perform(post("/api/v1/cart/{courseId}", deleted.getId())
                        .header("Authorization", bearer(studentToken)))
                .andExpect(status().isNotFound());

        createEnrollment(student, course, null, BigDecimal.ZERO);
        mockMvc.perform(post("/api/v1/cart/{courseId}", course.getId())
                        .header("Authorization", bearer(studentToken)))
                .andExpect(status().isConflict());
    }

    @Test
    void shouldValidateCouponsAgainstCurrentCart() throws Exception {
        Course course = createCourse("Coupon Course", money("200000"), CourseStatus.PUBLISHED, false);
        addToCart(course.getId(), studentToken, status().isCreated());
        createCoupon("WELCOME20", DiscountType.PERCENT, money("20"), 100, 0, money("100000"),
                true, LocalDateTime.now().minusDays(1), LocalDateTime.now().plusDays(1));
        createCoupon("FIXED50K", DiscountType.FIXED, money("50000"), 100, 0, null,
                true, LocalDateTime.now().minusDays(1), LocalDateTime.now().plusDays(1));
        createCoupon("INACTIVE", DiscountType.PERCENT, money("10"), 100, 0, null,
                false, LocalDateTime.now().minusDays(1), LocalDateTime.now().plusDays(1));
        createCoupon("EXPIRED", DiscountType.PERCENT, money("10"), 100, 0, null,
                true, LocalDateTime.now().minusDays(5), LocalDateTime.now().minusDays(1));
        createCoupon("USEDUP", DiscountType.PERCENT, money("10"), 1, 1, null,
                true, LocalDateTime.now().minusDays(1), LocalDateTime.now().plusDays(1));
        createCoupon("MINHIGH", DiscountType.PERCENT, money("10"), 100, 0, money("300000"),
                true, LocalDateTime.now().minusDays(1), LocalDateTime.now().plusDays(1));

        validateCoupon("WELCOME20", status().isOk())
                .andExpect(jsonPath("$.data.discountAmount").value(40000.0))
                .andExpect(jsonPath("$.data.totalAmount").value(160000.0));

        validateCoupon("FIXED50K", status().isOk())
                .andExpect(jsonPath("$.data.discountAmount").value(50000.0))
                .andExpect(jsonPath("$.data.totalAmount").value(150000.0));

        validateCoupon("INACTIVE", status().isBadRequest());
        validateCoupon("EXPIRED", status().isBadRequest());
        validateCoupon("USEDUP", status().isBadRequest());
        validateCoupon("MINHIGH", status().isBadRequest());
    }

    @Test
    void shouldCheckoutPaidCartAsPendingWithoutEnrollmentAndReserveCoupon() throws Exception {
        Course course = createCourse("Paid Checkout Course", money("200000"), CourseStatus.PUBLISHED, false);
        Coupon coupon = createCoupon("SAVE20", DiscountType.PERCENT, money("20"), 100, 0, null,
                true, LocalDateTime.now().minusDays(1), LocalDateTime.now().plusDays(1));
        addToCart(course.getId(), studentToken, status().isCreated());

        mockMvc.perform(post("/api/v1/orders/checkout")
                        .header("Authorization", bearer(studentToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "couponCode": "SAVE20" }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("PENDING"))
                .andExpect(jsonPath("$.data.totalAmount").value(160000.0))
                .andExpect(jsonPath("$.data.items", hasSize(1)))
                .andExpect(jsonPath("$.data.items[0].finalPrice").value(160000.0));

        assertThat(enrollmentRepository.existsByUserIdAndCourseId(student.getId(), course.getId())).isFalse();
        assertThat(couponRepository.findById(coupon.getId()).orElseThrow().getUsedCount()).isEqualTo(1);

        mockMvc.perform(get("/api/v1/cart")
                        .header("Authorization", bearer(studentToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.itemCount").value(0));

        mockMvc.perform(get("/api/v1/orders/me")
                        .header("Authorization", bearer(studentToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content", hasSize(1)))
                .andExpect(jsonPath("$.data.content[0].status").value("PENDING"));

        mockMvc.perform(get("/api/v1/orders/me")
                        .header("Authorization", bearer(otherStudentToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content", hasSize(0)));
    }

    @Test
    void shouldCheckoutZeroTotalAsPaidAndCreateEnrollment() throws Exception {
        Course course = createCourse("Zero Checkout Course", money("100000"), CourseStatus.PUBLISHED, false);
        Coupon coupon = createCoupon("FULLFREE", DiscountType.FIXED, money("200000"), 100, 0, null,
                true, LocalDateTime.now().minusDays(1), LocalDateTime.now().plusDays(1));
        addToCart(course.getId(), studentToken, status().isCreated());

        JsonNode response = postJson("/api/v1/orders/checkout", """
                { "couponCode": "FULLFREE" }
                """, studentToken, status().isCreated());
        Long orderItemId = response.at("/data/items/0/id").asLong();

        assertThat(response.at("/data/status").asText()).isEqualTo("PAID");
        assertThat(response.at("/data/paymentGateway").asText()).isEqualTo("FREE");
        assertThat(response.at("/data/totalAmount").decimalValue()).isEqualByComparingTo(BigDecimal.ZERO);

        Enrollment enrollment = enrollmentRepository.findByUserIdAndCourseId(student.getId(), course.getId())
                .orElseThrow();
        assertThat(enrollment.getStatus()).isEqualTo(EnrollmentStatus.ACTIVE);
        assertThat(enrollment.getOrderItemId()).isEqualTo(orderItemId);
        assertThat(couponRepository.findById(coupon.getId()).orElseThrow().getUsedCount()).isEqualTo(1);
        assertThat(courseRepository.findById(course.getId()).orElseThrow().getTotalEnrollments()).isEqualTo(1);
    }

    @Test
    void shouldGetOrderByIdAndDenyOtherStudent() throws Exception {
        Course course = createCourse("GetById Course", money("150000"), CourseStatus.PUBLISHED, false);
        addToCart(course.getId(), studentToken, status().isCreated());

        JsonNode checkoutResponse = postJson("/api/v1/orders/checkout", """
                { "couponCode": null }
                """, studentToken, status().isCreated());
        Long orderId = checkoutResponse.at("/data/id").asLong();

        mockMvc.perform(get("/api/v1/orders/{id}", orderId)
                        .header("Authorization", bearer(studentToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value(orderId))
                .andExpect(jsonPath("$.data.status").value("PENDING"))
                .andExpect(jsonPath("$.data.items", hasSize(1)));

        mockMvc.perform(get("/api/v1/orders/{id}", orderId)
                        .header("Authorization", bearer(otherStudentToken)))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/orders/{id}", 999999L)
                        .header("Authorization", bearer(studentToken)))
                .andExpect(status().isNotFound());
    }

    @Test
    void shouldCancelPendingOrderAndRejectNonPendingCancel() throws Exception {
        Course course = createCourse("Cancel Course", money("120000"), CourseStatus.PUBLISHED, false);
        addToCart(course.getId(), studentToken, status().isCreated());

        JsonNode checkoutResponse = postJson("/api/v1/orders/checkout", """
                { "couponCode": null }
                """, studentToken, status().isCreated());
        Long orderId = checkoutResponse.at("/data/id").asLong();
        assertThat(checkoutResponse.at("/data/status").asText()).isEqualTo("PENDING");

        mockMvc.perform(patch("/api/v1/orders/{id}/cancel", orderId)
                        .header("Authorization", bearer(otherStudentToken)))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/v1/orders/{id}/cancel", orderId)
                        .header("Authorization", bearer(studentToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CANCELLED"));

        mockMvc.perform(patch("/api/v1/orders/{id}/cancel", orderId)
                        .header("Authorization", bearer(studentToken)))
                .andExpect(status().isConflict());
    }

    @Test
    void shouldCreateVnPayPaymentAndCompleteViaDuplicateSafeIpn() throws Exception {
        Course course = createCourse("VNPay Success Course", money("200000"), CourseStatus.PUBLISHED, false);
        Coupon coupon = createCoupon("VNPAY20", DiscountType.PERCENT, money("20"), 100, 0, null,
                true, LocalDateTime.now().minusDays(1), LocalDateTime.now().plusDays(1));
        addToCart(course.getId(), studentToken, status().isCreated());
        Long orderId = postJson("/api/v1/orders/checkout", """
                { "couponCode": "VNPAY20" }
                """, studentToken, status().isCreated()).at("/data/id").asLong();

        JsonNode createResponse = postJson("/api/v1/payments/vnpay/create", """
                { "orderId": %d }
                """.formatted(orderId), studentToken, status().isCreated());
        Long txId = createResponse.at("/data/paymentTransactionId").asLong();
        assertThat(createResponse.at("/data/payUrl").asText()).contains("vnp_SecureHash=");

        PaymentTransaction tx = paymentTransactionRepository.findById(txId).orElseThrow();
        Map<String, String> params = signedVnPayParams(tx, "00", "00", "VNPAY_TX_001", tx.getPayType(),
                vnPayMinorAmount(tx.getAmount()));

        getVnPayIpn(params)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.RspCode").value("00"));
        postVnPayIpn(params)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.RspCode").value("00"));

        Order paidOrder = orderRepository.findDetailedById(orderId).orElseThrow();
        PaymentTransaction paidTx = paymentTransactionRepository.findById(txId).orElseThrow();
        assertThat(paidOrder.getStatus()).isEqualTo(OrderStatus.PAID);
        assertThat(paidOrder.getPaymentGateway()).isEqualTo(PaymentGateway.VNPAY);
        assertThat(paidOrder.getGatewayTransactionId()).isEqualTo("VNPAY_TX_001");
        assertThat(paidTx.getStatus()).isEqualTo(TxStatus.SUCCESS);
        assertThat(enrollmentRepository.countByUserId(student.getId())).isEqualTo(1);
        assertThat(couponRepository.findById(coupon.getId()).orElseThrow().getUsedCount()).isEqualTo(1);
        assertThat(courseRepository.findById(course.getId()).orElseThrow().getTotalEnrollments()).isEqualTo(1);
        assertThat(notificationRepository.findAll().stream().map(notification -> notification.getType()).toList())
                .contains(NotificationType.ORDER_PAID, NotificationType.PAYMENT_PAID);
    }

    @Test
    void shouldRejectVnPayInvalidSignatureWithoutChangingOrder() throws Exception {
        Long orderId = createPendingGatewayOrder("VNPay Invalid Signature Course", studentToken);
        Long txId = postJson("/api/v1/payments/vnpay/create", """
                { "orderId": %d }
                """.formatted(orderId), studentToken, status().isCreated())
                .at("/data/paymentTransactionId").asLong();
        PaymentTransaction tx = paymentTransactionRepository.findById(txId).orElseThrow();

        Map<String, String> params = unsignedVnPayParams(tx, "00", "00", "VNPAY_TX_BAD_SIG",
                vnPayMinorAmount(tx.getAmount()));
        params.put("vnp_SecureHash", "bad-signature");

        postVnPayIpn(params)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.RspCode").value("97"));

        assertThat(orderRepository.findById(orderId).orElseThrow().getStatus()).isEqualTo(OrderStatus.PENDING);
        assertThat(paymentTransactionRepository.findById(txId).orElseThrow().getStatus()).isEqualTo(TxStatus.PENDING);
        assertThat(enrollmentRepository.countByUserId(student.getId())).isZero();
    }

    @Test
    void shouldRejectVnPayAmountMismatchWithoutCreatingEnrollment() throws Exception {
        Long orderId = createPendingGatewayOrder("VNPay Amount Mismatch Course", studentToken);
        Long txId = postJson("/api/v1/payments/vnpay/create", """
                { "orderId": %d }
                """.formatted(orderId), studentToken, status().isCreated())
                .at("/data/paymentTransactionId").asLong();
        PaymentTransaction tx = paymentTransactionRepository.findById(txId).orElseThrow();

        postVnPayIpn(signedVnPayParams(tx, "00", "00", "VNPAY_TX_AMOUNT", null, "999999"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.RspCode").value("04"));

        assertThat(orderRepository.findById(orderId).orElseThrow().getStatus()).isEqualTo(OrderStatus.PENDING);
        assertThat(paymentTransactionRepository.findById(txId).orElseThrow().getStatus()).isEqualTo(TxStatus.FAILED);
        assertThat(enrollmentRepository.countByUserId(student.getId())).isZero();
    }

    @Test
    void shouldKeepOrderPendingForTerminalVnPayFailureAndAllowRetry() throws Exception {
        Long orderId = createPendingGatewayOrder("VNPay Failed Course", studentToken);
        Long txId = postJson("/api/v1/payments/vnpay/create", """
                { "orderId": %d }
                """.formatted(orderId), studentToken, status().isCreated())
                .at("/data/paymentTransactionId").asLong();
        PaymentTransaction tx = paymentTransactionRepository.findById(txId).orElseThrow();

        postVnPayIpn(signedVnPayParams(tx, "24", "02", "VNPAY_TX_FAILED", null,
                        vnPayMinorAmount(tx.getAmount())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.RspCode").value("00"));

        assertThat(orderRepository.findById(orderId).orElseThrow().getStatus()).isEqualTo(OrderStatus.PENDING);
        assertThat(paymentTransactionRepository.findById(txId).orElseThrow().getStatus()).isEqualTo(TxStatus.FAILED);
        assertThat(enrollmentRepository.countByUserId(student.getId())).isZero();
        assertThat(notificationRepository.findAll().stream().map(notification -> notification.getType()).toList())
                .contains(NotificationType.PAYMENT_FAILED);

        Long retryTxId = postJson("/api/v1/payments/vnpay/create", """
                { "orderId": %d }
                """.formatted(orderId), studentToken, status().isCreated())
                .at("/data/paymentTransactionId").asLong();
        assertThat(retryTxId).isNotEqualTo(txId);
        assertThat(paymentTransactionRepository.findById(retryTxId).orElseThrow().getStatus())
                .isEqualTo(TxStatus.PENDING);
    }

    @Test
    void shouldRejectGatewayCreateForNonOwner() throws Exception {
        Long orderId = createPendingGatewayOrder("Non Owner Gateway Course", studentToken);

        mockMvc.perform(post("/api/v1/payments/vnpay/create")
                        .header("Authorization", bearer(otherStudentToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "orderId": %d }
                                """.formatted(orderId)))
                .andExpect(status().isForbidden());
    }

    @Test
    void shouldRoundPercentCouponToWholeDongSoGatewaysAcceptTheAmount() throws Exception {
        when(momoClient.createPayment(any(MomoCreatePaymentPayload.class))).thenAnswer(invocation -> {
            MomoCreatePaymentPayload payload = invocation.getArgument(0);
            return new MomoCreatePaymentResult(payload.partnerCode(), payload.requestId(), payload.orderId(),
                    payload.amount(), 123L, "Successful.", 0, "https://pay.momo.vn/" + payload.orderId(), null);
        });
        createCoupon("ODD15", DiscountType.PERCENT, money("15"), 100, 0, null, true, null, null);
        Course course = createCourse("Odd Price Course", money("199999"), CourseStatus.PUBLISHED, false);
        addToCart(course.getId(), studentToken, status().isCreated());

        // 15% of 199,999 is 29,999.85.
        validateCoupon("ODD15", status().isOk())
                .andExpect(jsonPath("$.data.discountAmount").value(30000.0))
                .andExpect(jsonPath("$.data.totalAmount").value(169999.0));
        Long orderId = postJson("/api/v1/orders/checkout", "{ \"couponCode\": \"ODD15\" }",
                studentToken, status().isCreated()).at("/data/id").asLong();
        postJson("/api/v1/payments/momo/create", "{ \"orderId\": %d }".formatted(orderId),
                studentToken, status().isCreated());
        assertThat(paymentTransactionRepository.findAll().get(0).getAmount()).isEqualByComparingTo("169999");
    }

    @Test
    void shouldCreateMomoPaymentAndCompleteViaIpn() throws Exception {
        when(momoClient.createPayment(any(MomoCreatePaymentPayload.class))).thenAnswer(invocation -> {
            MomoCreatePaymentPayload payload = invocation.getArgument(0);
            assertThat(TransactionSynchronizationManager.isActualTransactionActive()).isFalse();
            assertThat(payload.partnerCode()).isEqualTo("MOMO");
            assertThat(payload.storeName()).isEqualTo("Skillora");
            assertThat(payload.storeId()).isEqualTo("SkilloraStore");
            assertThat(payload.requestType()).isEqualTo("captureWallet");
            assertThat(payload.ipnUrl()).isEqualTo("http://localhost:8080/api/v1/payments/momo/ipn");
            assertThat(payload.redirectUrl()).isEqualTo("http://localhost:8080/api/v1/payments/momo/return");
            return new MomoCreatePaymentResult(
                    payload.partnerCode(),
                    payload.requestId(),
                    payload.orderId(),
                    payload.amount(),
                    123L,
                    "Successful.",
                    0,
                    "https://pay.momo.vn/" + payload.orderId(),
                    "https://momo.vn/short/" + payload.orderId()
            );
        });
        Long orderId = createPendingGatewayOrder("MoMo Success Course", studentToken);

        JsonNode createResponse = postJson("/api/v1/payments/momo/create", """
                { "orderId": %d }
                """.formatted(orderId), studentToken, status().isCreated());
        Long txId = createResponse.at("/data/paymentTransactionId").asLong();
        PaymentTransaction tx = paymentTransactionRepository.findById(txId).orElseThrow();
        JsonNode rawRequest = objectMapper.readTree(tx.getRawRequest());
        assertThat(rawRequest.at("/storeName").asText()).isEqualTo("Skillora");
        assertThat(rawRequest.at("/partnerName").isMissingNode()).isTrue();
        assertThat(rawRequest.at("/requestType").asText()).isEqualTo("captureWallet");

        MomoIpnRequest ipn = momoIpn(tx, 0, "Successful.", "qr", "1001");
        ipn.setSignature(GatewaySigner.momoCallback(ipn));
        postMomoIpn(ipn).andExpect(status().isNoContent());
        postMomoIpn(ipn).andExpect(status().isNoContent());

        Order paidOrder = orderRepository.findDetailedById(orderId).orElseThrow();
        PaymentTransaction paidTx = paymentTransactionRepository.findById(txId).orElseThrow();
        assertThat(paidOrder.getStatus()).isEqualTo(OrderStatus.PAID);
        assertThat(paidOrder.getPaymentGateway()).isEqualTo(PaymentGateway.MOMO);
        assertThat(paidOrder.getGatewayTransactionId()).isEqualTo("1001");
        assertThat(paidTx.getStatus()).isEqualTo(TxStatus.SUCCESS);
        assertThat(enrollmentRepository.countByUserId(student.getId())).isEqualTo(1);
    }

    @Test
    void shouldRejectMomoIpnWithInvalidSignature() throws Exception {
        when(momoClient.createPayment(any(MomoCreatePaymentPayload.class))).thenAnswer(invocation -> {
            MomoCreatePaymentPayload payload = invocation.getArgument(0);
            return new MomoCreatePaymentResult(payload.partnerCode(), payload.requestId(), payload.orderId(),
                    payload.amount(), 123L, "Successful.", 0, "https://pay.momo.vn/" + payload.orderId(), null);
        });
        Long orderId = createPendingGatewayOrder("MoMo Bad Signature Course", studentToken);
        Long txId = postJson("/api/v1/payments/momo/create", """
                { "orderId": %d }
                """.formatted(orderId), studentToken, status().isCreated())
                .at("/data/paymentTransactionId").asLong();
        PaymentTransaction tx = paymentTransactionRepository.findById(txId).orElseThrow();
        MomoIpnRequest ipn = momoIpn(tx, 0, "Successful.", "qr", "1002");
        ipn.setSignature("bad-signature");

        postMomoIpn(ipn).andExpect(status().isBadRequest());

        assertThat(orderRepository.findById(orderId).orElseThrow().getStatus()).isEqualTo(OrderStatus.PENDING);
        assertThat(paymentTransactionRepository.findById(txId).orElseThrow().getStatus()).isEqualTo(TxStatus.PENDING);
        assertThat(enrollmentRepository.countByUserId(student.getId())).isZero();
    }

    @Test
    void shouldKeepOrderPendingForTerminalMomoFailureAndAllowRetry() throws Exception {
        when(momoClient.createPayment(any(MomoCreatePaymentPayload.class))).thenAnswer(invocation -> {
            MomoCreatePaymentPayload payload = invocation.getArgument(0);
            return new MomoCreatePaymentResult(payload.partnerCode(), payload.requestId(), payload.orderId(),
                    payload.amount(), 123L, "Created.", 0, "https://pay.momo.vn/" + payload.orderId(), null);
        });
        Long orderId = createPendingGatewayOrder("MoMo Failed Course", studentToken);
        Long txId = postJson("/api/v1/payments/momo/create", """
                { "orderId": %d }
                """.formatted(orderId), studentToken, status().isCreated())
                .at("/data/paymentTransactionId").asLong();
        PaymentTransaction tx = paymentTransactionRepository.findById(txId).orElseThrow();
        MomoIpnRequest ipn = momoIpn(tx, 1006, "Payment failed.", "qr", "1003");
        ipn.setSignature(GatewaySigner.momoCallback(ipn));

        postMomoIpn(ipn).andExpect(status().isNoContent());

        assertThat(orderRepository.findById(orderId).orElseThrow().getStatus()).isEqualTo(OrderStatus.PENDING);
        assertThat(paymentTransactionRepository.findById(txId).orElseThrow().getStatus()).isEqualTo(TxStatus.FAILED);
        assertThat(enrollmentRepository.countByUserId(student.getId())).isZero();

        Long retryTxId = postJson("/api/v1/payments/momo/create", """
                { "orderId": %d }
                """.formatted(orderId), studentToken, status().isCreated())
                .at("/data/paymentTransactionId").asLong();
        assertThat(retryTxId).isNotEqualTo(txId);
    }

    @Test
    void shouldSerializeConcurrentReturnAndIpnWithAlreadyLoadedPendingOrders() throws Exception {
        Course course = createCourse("Concurrent settlement", money("200000"), CourseStatus.PUBLISHED, false);
        Coupon coupon = createCoupon("CONCURRENT20", DiscountType.PERCENT, money("20"), 100, 0, null,
                true, LocalDateTime.now().minusDays(1), LocalDateTime.now().plusDays(1));
        addToCart(course.getId(), studentToken, status().isCreated());
        Long orderId = postJson("/api/v1/orders/checkout", "{\"couponCode\":\"CONCURRENT20\"}",
                studentToken, status().isCreated()).at("/data/id").asLong();
        Long txId = postJson("/api/v1/payments/vnpay/create", "{\"orderId\":" + orderId + "}",
                studentToken, status().isCreated()).at("/data/paymentTransactionId").asLong();
        PaymentTransaction tx = paymentTransactionRepository.findById(txId).orElseThrow();
        Map<String, String> params = signedVnPayParams(tx, "00", "00", "RACE_TX", null,
                vnPayMinorAmount(tx.getAmount()));
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        var executor = Executors.newFixedThreadPool(2);
        try {
            var futures = java.util.stream.IntStream.range(0, 2).mapToObj(index -> executor.submit(() ->
                    new TransactionTemplate(transactionManager).execute(transaction -> {
                        assertThat(orderRepository.findById(orderId).orElseThrow().getStatus()).isEqualTo(OrderStatus.PENDING);
                        ready.countDown();
                        try {
                            if (!start.await(10, TimeUnit.SECONDS)) throw new IllegalStateException("Callback start timed out");
                        } catch (InterruptedException ex) {
                            Thread.currentThread().interrupt();
                            throw new IllegalStateException(ex);
                        }
                        if (index == 0) {
                            assertThat(paymentService.handleVnPayIpn(params).rspCode()).isEqualTo("00");
                        } else {
                            assertThat(paymentService.handleVnPayReturn(params).getUrl()).contains("status=PAID");
                        }
                        return true;
                    }))).toList();
            assertThat(ready.await(10, TimeUnit.SECONDS)).isTrue();
            start.countDown();
            for (var future : futures) assertThat(future.get(20, TimeUnit.SECONDS)).isTrue();
        } finally {
            start.countDown();
            executor.shutdownNow();
            assertThat(executor.awaitTermination(10, TimeUnit.SECONDS)).isTrue();
        }
        assertThat(orderRepository.findById(orderId).orElseThrow().getStatus()).isEqualTo(OrderStatus.PAID);
        assertThat(orderRepository.findById(orderId).orElseThrow().getPaymentReviewReason()).isNull();
        assertThat(enrollmentRepository.countByUserId(student.getId())).isEqualTo(1);
        assertThat(couponRepository.findById(coupon.getId()).orElseThrow().getUsedCount()).isEqualTo(1);
        var notifications = notificationRepository.findAll();
        assertThat(notifications.stream().filter(item -> item.getType() == NotificationType.ORDER_PAID).count()).isEqualTo(1);
        assertThat(notifications.stream().filter(item -> item.getType() == NotificationType.PAYMENT_PAID).count()).isEqualTo(1);
    }

    @Test
    void shouldRecordVnPayCaptureAndFlagOrderWhenCallbackArrivesAfterCancellation() throws Exception {
        Long orderId = createPendingGatewayOrder("Cancelled callback", studentToken);
        PaymentTransaction tx = createVnPayTransaction(orderId);
        Map<String, String> params = signedVnPayParams(tx, "00", "00", "LATE_TX", null,
                vnPayMinorAmount(tx.getAmount()));
        cancel(orderId, 200);

        postVnPayIpn(params).andExpect(status().isOk()).andExpect(jsonPath("$.RspCode").value("00"));

        assertCapturedAfterClose(orderId, tx.getId(), "LATE_TX");
        LocalDateTime flaggedAt = orderRepository.findById(orderId).orElseThrow().getPaymentReviewAt();

        // The gateway retry and the browser return must not change the recorded outcome.
        postVnPayIpn(params).andExpect(status().isOk()).andExpect(jsonPath("$.RspCode").value("00"));
        assertThat(paymentService.handleVnPayReturn(params).getUrl()).contains("status=REVIEW");
        assertCapturedAfterClose(orderId, tx.getId(), "LATE_TX");
        assertThat(orderRepository.findById(orderId).orElseThrow().getPaymentReviewAt()).isEqualTo(flaggedAt);
    }

    @Test
    void shouldRecordMomoCaptureAndFlagOrderWhenIpnArrivesAfterCancellation() throws Exception {
        when(momoClient.createPayment(any(MomoCreatePaymentPayload.class))).thenAnswer(invocation -> {
            MomoCreatePaymentPayload payload = invocation.getArgument(0);
            return new MomoCreatePaymentResult(payload.partnerCode(), payload.requestId(), payload.orderId(),
                    payload.amount(), 123L, "Created.", 0, "https://pay.momo.vn/" + payload.orderId(), null);
        });
        Long orderId = createPendingGatewayOrder("MoMo cancelled callback", studentToken);
        Long txId = postJson("/api/v1/payments/momo/create", "{\"orderId\":" + orderId + "}",
                studentToken, status().isCreated()).at("/data/paymentTransactionId").asLong();
        MomoIpnRequest ipn = momoIpn(paymentTransactionRepository.findById(txId).orElseThrow(),
                0, "Successful.", "qr", "2001");
        ipn.setSignature(GatewaySigner.momoCallback(ipn));
        cancel(orderId, 200);

        postMomoIpn(ipn).andExpect(status().isNoContent());

        assertCapturedAfterClose(orderId, txId, "2001");

        // MoMo sends our transaction id back as orderId; the customer must land on the order itself.
        String redirect = mockMvc.perform(get("/api/v1/payments/momo/return")
                        .params(momoReturnParams(ipn)))
                .andReturn().getResponse().getRedirectedUrl();
        assertThat(redirect).contains("orderId=" + orderId + "&").contains("status=REVIEW");
    }

    @Test
    void shouldRecordSecondCaptureOnPaidOrderAndFlagItAsDuplicate() throws Exception {
        Long orderId = createPendingGatewayOrder("Paid twice", studentToken);
        PaymentTransaction first = createVnPayTransaction(orderId);
        PaymentTransaction second = createVnPayTransaction(orderId);
        String amount = vnPayMinorAmount(first.getAmount());

        postVnPayIpn(signedVnPayParams(first, "00", "00", "FIRST_TX", null, amount)).andExpect(status().isOk());
        assertThat(orderRepository.findById(orderId).orElseThrow().getPaymentReviewReason()).isNull();
        postVnPayIpn(signedVnPayParams(second, "00", "00", "SECOND_TX", null, amount)).andExpect(status().isOk());

        Order order = orderRepository.findById(orderId).orElseThrow();
        assertThat(order.getStatus()).isEqualTo(OrderStatus.PAID);
        assertThat(order.getGatewayTransactionId()).isEqualTo("FIRST_TX");
        assertThat(order.getPaymentReviewReason()).isEqualTo(PaymentReviewReason.DUPLICATE_PAYMENT);
        PaymentTransaction recorded = paymentTransactionRepository.findById(second.getId()).orElseThrow();
        assertThat(recorded.getStatus()).isEqualTo(TxStatus.SUCCESS);
        assertThat(recorded.getGatewayTransactionId()).isEqualTo("SECOND_TX");
        assertThat(enrollmentRepository.countByUserId(student.getId())).isEqualTo(1);
    }

    @Test
    void shouldExpireOnlyIdlePendingOrdersAndStillRecordALateCapture() throws Exception {
        Long idleId = createPendingGatewayOrder("Idle order", studentToken);
        PaymentTransaction idleTx = createVnPayTransaction(idleId);
        Long payingId = createPendingGatewayOrder("Old order being paid", studentToken);
        Long freshId = createPendingGatewayOrder("Fresh order", studentToken);
        Long paidId = createPendingGatewayOrder("Old paid order", studentToken);
        PaymentTransaction paidTx = createVnPayTransaction(paidId);
        postVnPayIpn(signedVnPayParams(paidTx, "00", "00", "PAID_TX", null,
                vnPayMinorAmount(paidTx.getAmount()))).andExpect(status().isOk());
        LocalDateTime old = LocalDateTime.now().minusDays(3);
        jdbcTemplate.update("UPDATE orders SET created_at = ? WHERE id IN (?, ?, ?)", old, idleId, payingId, paidId);
        jdbcTemplate.update("UPDATE payment_transactions SET created_at = ? WHERE id IN (?, ?)",
                old, idleTx.getId(), paidTx.getId());
        createVnPayTransaction(payingId);

        nobodyPaidAtVnPay(idleTx);

        assertThat(orderExpiryJob.expireStaleOrders()).isEqualTo(1);
        assertThat(orderExpiryJob.expireStaleOrders()).isZero();

        Order expired = orderRepository.findById(idleId).orElseThrow();
        assertThat(expired.getStatus()).isEqualTo(OrderStatus.CANCELLED);
        assertThat(expired.getFailureReason()).isEqualTo("Order expired without payment");
        assertThat(expired.getPaymentReviewReason()).isNull();
        assertThat(orderRepository.findById(payingId).orElseThrow().getStatus()).isEqualTo(OrderStatus.PENDING);
        assertThat(orderRepository.findById(freshId).orElseThrow().getStatus()).isEqualTo(OrderStatus.PENDING);
        assertThat(orderRepository.findById(paidId).orElseThrow().getStatus()).isEqualTo(OrderStatus.PAID);
        // The candidate list can be stale by the time the lock is held.
        assertThat(orderService.expirePendingOrder(paidId)).isFalse();

        postVnPayIpn(signedVnPayParams(idleTx, "00", "00", "AFTER_EXPIRY", null,
                vnPayMinorAmount(idleTx.getAmount()))).andExpect(status().isOk());
        Order flagged = orderRepository.findById(idleId).orElseThrow();
        assertThat(flagged.getStatus()).isEqualTo(OrderStatus.CANCELLED);
        assertThat(flagged.getPaymentReviewReason()).isEqualTo(PaymentReviewReason.PAID_AFTER_CLOSED);
        assertThat(paymentTransactionRepository.findById(idleTx.getId()).orElseThrow().getStatus())
                .isEqualTo(TxStatus.SUCCESS);
    }

    @Test
    void shouldReleaseReservedCouponExactlyOnceWhenOrderExpires() throws Exception {
        Coupon coupon = createLimitedCoupon("EXPIRE", 2, 1);
        Long orderId = checkoutWithCoupon("Expiring", "EXPIRE", studentToken, 201).at("/data/id").asLong();
        // A second held use shows a double release, which the floor at zero would otherwise hide.
        checkoutWithCoupon("Still pending", "EXPIRE", otherStudentToken, 201);
        PaymentTransaction tx = createVnPayTransaction(orderId);
        LocalDateTime old = LocalDateTime.now().minusDays(3);
        jdbcTemplate.update("UPDATE orders SET created_at = ? WHERE id = ?", old, orderId);
        jdbcTemplate.update("UPDATE payment_transactions SET created_at = ? WHERE id = ?", old, tx.getId());
        assertThat(usedCount(coupon)).isEqualTo(2);
        nobodyPaidAtVnPay(tx);

        assertThat(orderExpiryJob.expireStaleOrders()).isEqualTo(1);
        assertThat(usedCount(coupon)).isEqualTo(1);
        assertThat(orderExpiryJob.expireStaleOrders()).isZero();
        cancel(orderId, 409);
        // Money arriving late is only recorded; it does not take the coupon use again.
        postVnPayIpn(signedVnPayParams(tx, "00", "00", "LATE_COUPON", null, vnPayMinorAmount(tx.getAmount())))
                .andExpect(status().isOk());
        assertThat(usedCount(coupon)).isEqualTo(1);
    }

    @Test
    void shouldRecordMomoPaymentFromTheReturnWhenTheIpnIsLost() throws Exception {
        PaymentTransaction tx = createMomoTransaction(createPendingGatewayOrder("MoMo lost IPN", studentToken));
        Long orderId = tx.getOrder().getId();
        MomoIpnRequest processing = momoIpn(tx, 7002, "Processing.", "qr", "3001");
        processing.setSignature(GatewaySigner.momoCallback(processing));
        assertThat(momoReturn(processing)).contains("status=WAITING");
        assertThat(paymentTransactionRepository.findById(tx.getId()).orElseThrow().getStatus())
                .isEqualTo(TxStatus.PENDING);

        MomoIpnRequest forged = momoIpn(tx, 0, "Successful.", "qr", "3001");
        forged.setSignature("forged");
        assertThat(momoReturn(forged)).contains("orderId=" + orderId + "&").contains("status=INVALID");
        assertThat(orderRepository.findById(orderId).orElseThrow().getStatus()).isEqualTo(OrderStatus.PENDING);

        MomoIpnRequest paid = momoIpn(tx, 0, "Successful.", "qr", "3001");
        paid.setSignature(GatewaySigner.momoCallback(paid));
        assertThat(momoReturn(paid)).contains("orderId=" + orderId + "&").contains("status=PAID");
        assertThat(orderRepository.findById(orderId).orElseThrow().getStatus()).isEqualTo(OrderStatus.PAID);
        assertThat(enrollmentRepository.countByUserId(student.getId())).isEqualTo(1);
    }

    @Test
    void shouldCloseTheAttemptWhenMomoCannotBeReached() throws Exception {
        when(momoClient.createPayment(any(MomoCreatePaymentPayload.class)))
                .thenThrow(new BusinessException("MoMo payment gateway request failed", HttpStatus.BAD_GATEWAY));
        Long orderId = createPendingGatewayOrder("MoMo down", studentToken);

        postJson("/api/v1/payments/momo/create", "{\"orderId\":" + orderId + "}", studentToken,
                status().isBadGateway());

        assertThat(paymentTransactionRepository.findByOrderIdOrderByCreatedAtDesc(orderId))
                .singleElement().extracting(PaymentTransaction::getStatus).isEqualTo(TxStatus.FAILED);
    }

    @Test
    void shouldRecoverVnPayPaymentWhoseCallbackNeverArrived() throws Exception {
        Long orderId = createPendingGatewayOrder("VNPay lost callback", studentToken);
        PaymentTransaction tx = createVnPayTransaction(orderId);
        when(vnPayClient.query(anyMap())).thenAnswer(invocation -> {
            assertThat(TransactionSynchronizationManager.isActualTransactionActive()).isFalse();
            Map<String, String> request = invocation.getArgument(0);
            assertThat(request).containsEntry("vnp_Command", "querydr")
                    .containsEntry("vnp_TxnRef", tx.getGatewayOrderId())
                    .containsEntry("vnp_TransactionDate",
                            objectMapper.readTree(tx.getRawRequest()).at("/vnp_CreateDate").asText())
                    .containsEntry("vnp_SecureHash", GatewaySigner.vnPayQueryRequest(request));
            return vnPayAnswer(tx, "00", "00");
        });

        reconciliationJob.reconcileWaitingPayments();
        verifyNoInteractions(vnPayClient);

        ageTransaction(tx, LocalDateTime.now().minusHours(1));
        reconciliationJob.reconcileWaitingPayments();
        reconciliationJob.reconcileWaitingPayments();

        verify(vnPayClient, times(1)).query(anyMap());
        Order order = orderRepository.findById(orderId).orElseThrow();
        assertThat(order.getStatus()).isEqualTo(OrderStatus.PAID);
        assertThat(order.getGatewayTransactionId()).isEqualTo("QUERY_TX");
        assertThat(paymentTransactionRepository.findById(tx.getId()).orElseThrow().getStatus())
                .isEqualTo(TxStatus.SUCCESS);
        assertThat(enrollmentRepository.countByUserId(student.getId())).isEqualTo(1);
    }

    @Test
    void shouldKeepOrderOpenUntilTheGatewaySaysNobodyPaid() throws Exception {
        Long orderId = createPendingGatewayOrder("VNPay undecided", studentToken);
        PaymentTransaction tx = createVnPayTransaction(orderId);
        LocalDateTime old = LocalDateTime.now().minusDays(3);
        jdbcTemplate.update("UPDATE orders SET created_at = ? WHERE id = ?", old, orderId);
        Map<String, String> unsigned = new LinkedHashMap<>(vnPayAnswer(tx, "00", "01"));
        unsigned.put("vnp_SecureHash", "forged");
        Map<String, String> wrongAmount = new LinkedHashMap<>(vnPayAnswer(tx, "00", "00"));
        wrongAmount.put("vnp_Amount", "100");

        // No answer, a refused query, a forged answer, a wrong amount, and money the bank took but VNPay did not book.
        for (Map<String, String> answer : java.util.Arrays.asList(null, vnPayAnswer(tx, "94", "01"), unsigned,
                GatewaySigner.vnPayQueryAnswer(wrongAmount), vnPayAnswer(tx, "00", "04"))) {
            ageTransaction(tx, old);
            when(vnPayClient.query(anyMap())).thenReturn(answer);
            reconciliationJob.reconcileWaitingPayments();
            assertThat(orderExpiryJob.expireStaleOrders()).isZero();
            assertThat(paymentTransactionRepository.findById(tx.getId()).orElseThrow().getStatus())
                    .isEqualTo(TxStatus.PENDING);
        }

        nobodyPaidAtVnPay(tx);
        assertThat(orderExpiryJob.expireStaleOrders()).isEqualTo(1);
        assertThat(orderRepository.findById(orderId).orElseThrow().getStatus()).isEqualTo(OrderStatus.CANCELLED);
    }

    @Test
    void shouldStopWaitingForAGatewayThatNeverDecides() throws Exception {
        Long orderId = createPendingGatewayOrder("VNPay silent", studentToken);
        PaymentTransaction tx = createVnPayTransaction(orderId);
        LocalDateTime old = LocalDateTime.now().minusDays(8);
        jdbcTemplate.update("UPDATE orders SET created_at = ? WHERE id = ?", old, orderId);
        ageTransaction(tx, old);

        reconciliationJob.reconcileWaitingPayments();

        verifyNoInteractions(vnPayClient);
        assertThat(orderExpiryJob.expireStaleOrders()).isEqualTo(1);
    }

    @Test
    void shouldFindMomoMoneyForACancelledOrderAndOweItBack() throws Exception {
        Long orderId = createPendingGatewayOrder("MoMo cancelled, IPN lost", studentToken);
        PaymentTransaction tx = createMomoTransaction(orderId);
        cancel(orderId, 200);
        ageTransaction(tx, LocalDateTime.now().minusHours(1));
        when(momoClient.query(any(MomoQueryPayload.class))).thenAnswer(invocation -> {
            MomoQueryPayload payload = invocation.getArgument(0);
            assertThat(payload.signature()).isEqualTo(GatewaySigner.momoQueryRequest(payload));
            return momoAnswer(tx, 0);
        });

        reconciliationJob.reconcileWaitingPayments();

        assertCapturedAfterClose(orderId, tx.getId(), "4001");
        assertThat(refundRepository.count()).isEqualTo(1);
    }

    @Test
    void shouldCloseMomoAttemptOnlyOnAFinalAnswer() throws Exception {
        Long orderId = createPendingGatewayOrder("MoMo declined", studentToken);
        PaymentTransaction tx = createMomoTransaction(orderId);
        for (int code : new int[] {1000, 7000, 9000, 99}) {
            ageTransaction(tx, LocalDateTime.now().minusHours(1));
            when(momoClient.query(any(MomoQueryPayload.class))).thenReturn(momoAnswer(tx, code));
            reconciliationJob.reconcileWaitingPayments();
            assertThat(paymentTransactionRepository.findById(tx.getId()).orElseThrow().getStatus())
                    .as("code %d", code).isEqualTo(TxStatus.PENDING);
        }

        ageTransaction(tx, LocalDateTime.now().minusHours(1));
        when(momoClient.query(any(MomoQueryPayload.class))).thenReturn(momoAnswer(tx, 1005));
        reconciliationJob.reconcileWaitingPayments();

        assertThat(paymentTransactionRepository.findById(tx.getId()).orElseThrow().getStatus())
                .isEqualTo(TxStatus.FAILED);
        assertThat(orderRepository.findById(orderId).orElseThrow().getStatus()).isEqualTo(OrderStatus.PENDING);
    }

    private void nobodyPaidAtVnPay(PaymentTransaction tx) {
        ageTransaction(tx, LocalDateTime.now().minusDays(3));
        assertThat(orderExpiryJob.expireStaleOrders()).as("the gateway was not asked yet").isZero();
        when(vnPayClient.query(anyMap())).thenReturn(vnPayAnswer(tx, "00", "01"));
        reconciliationJob.reconcileWaitingPayments();
    }

    private void ageTransaction(PaymentTransaction tx, LocalDateTime at) {
        jdbcTemplate.update("UPDATE payment_transactions SET created_at = ?, updated_at = ? WHERE id = ?",
                at, at, tx.getId());
    }

    private Map<String, String> vnPayAnswer(PaymentTransaction tx, String responseCode, String transactionStatus) {
        Map<String, String> answer = new LinkedHashMap<>();
        answer.put("vnp_ResponseId", "answer");
        answer.put("vnp_Command", "querydr");
        answer.put("vnp_ResponseCode", responseCode);
        answer.put("vnp_Message", "QueryDR");
        answer.put("vnp_TmnCode", "TESTTMN");
        answer.put("vnp_TxnRef", tx.getGatewayOrderId());
        answer.put("vnp_Amount", vnPayMinorAmount(tx.getAmount()));
        answer.put("vnp_TransactionNo", "QUERY_TX");
        answer.put("vnp_TransactionType", "01");
        answer.put("vnp_TransactionStatus", transactionStatus);
        answer.put("vnp_OrderInfo", "Skillora");
        return GatewaySigner.vnPayQueryAnswer(answer);
    }

    private MomoQueryResult momoAnswer(PaymentTransaction tx, int resultCode) {
        return new MomoQueryResult("MOMO", "request", tx.getGatewayOrderId(), tx.getAmount().longValueExact(),
                4001L, "qr", resultCode, "MoMo says " + resultCode, 1760000000000L);
    }

    private String momoReturn(MomoIpnRequest signed) throws Exception {
        return mockMvc.perform(get("/api/v1/payments/momo/return").params(momoReturnParams(signed)))
                .andReturn().getResponse().getRedirectedUrl();
    }

    private MultiValueMap<String, String> momoReturnParams(MomoIpnRequest signed) {
        MultiValueMap<String, String> params = new LinkedMultiValueMap<>();
        objectMapper.convertValue(signed, Map.class).forEach((key, value) ->
                params.add(key.toString(), value == null ? "" : value.toString()));
        return params;
    }

    private PaymentTransaction createMomoTransaction(Long orderId) throws Exception {
        when(momoClient.createPayment(any(MomoCreatePaymentPayload.class))).thenAnswer(invocation -> {
            MomoCreatePaymentPayload payload = invocation.getArgument(0);
            return new MomoCreatePaymentResult(payload.partnerCode(), payload.requestId(), payload.orderId(),
                    payload.amount(), 123L, "Created.", 0, "https://pay.momo.vn/" + payload.orderId(), null);
        });
        Long txId = postJson("/api/v1/payments/momo/create", "{\"orderId\":" + orderId + "}",
                studentToken, status().isCreated()).at("/data/paymentTransactionId").asLong();
        return paymentTransactionRepository.findById(txId).orElseThrow();
    }

    private PaymentTransaction createVnPayTransaction(Long orderId) throws Exception {
        Long txId = postJson("/api/v1/payments/vnpay/create", "{\"orderId\":" + orderId + "}",
                studentToken, status().isCreated()).at("/data/paymentTransactionId").asLong();
        return paymentTransactionRepository.findById(txId).orElseThrow();
    }

    private void assertCapturedAfterClose(Long orderId, Long txId, String gatewayTransactionId) {
        Order order = orderRepository.findById(orderId).orElseThrow();
        assertThat(order.getStatus()).isEqualTo(OrderStatus.CANCELLED);
        assertThat(order.getPaymentReviewReason()).isEqualTo(PaymentReviewReason.PAID_AFTER_CLOSED);
        assertThat(order.getPaymentReviewAt()).isNotNull();
        PaymentTransaction tx = paymentTransactionRepository.findById(txId).orElseThrow();
        assertThat(tx.getStatus()).isEqualTo(TxStatus.SUCCESS);
        assertThat(tx.getGatewayTransactionId()).isEqualTo(gatewayTransactionId);
        assertThat(tx.getRawResponse()).isNotBlank();
        assertThat(enrollmentRepository.countByUserId(student.getId())).isZero();
    }

    @Test
    void shouldReleaseReservedCouponExactlyOnceWhenOrderIsCancelled() throws Exception {
        Coupon coupon = createLimitedCoupon("RELEASE", 1, 1);
        Long orderId = checkoutWithCoupon("Release first", "RELEASE", studentToken, 201).at("/data/id").asLong();
        assertThat(usedCount(coupon)).isEqualTo(1);
        checkoutWithCoupon("Release blocked", "RELEASE", otherStudentToken, 400);

        cancel(orderId, 200);
        assertThat(usedCount(coupon)).isZero();
        cancel(orderId, 409);
        assertThat(usedCount(coupon)).isZero();

        // Both the global use and the student's own use are available again.
        checkoutWithCoupon("Release second", "RELEASE", studentToken, 201);
        assertThat(usedCount(coupon)).isEqualTo(1);
    }

    @Test
    void shouldEnforceCouponLimitPerUserOnValidateAndCheckout() throws Exception {
        Coupon coupon = createLimitedCoupon("PERUSER", null, 1);
        checkoutWithCoupon("Per user first", "PERUSER", studentToken, 201);

        checkoutWithCoupon("Per user second", "PERUSER", studentToken, 400);
        validateCoupon("PERUSER", status().isBadRequest());
        assertThat(usedCount(coupon)).isEqualTo(1);
        assertThat(cartItemRepository.count()).isEqualTo(1);

        checkoutWithCoupon("Per user other", "PERUSER", otherStudentToken, 201);
        assertThat(usedCount(coupon)).isEqualTo(2);
    }

    @Test
    void shouldNotOversellLastCouponUseAcrossConcurrentCheckouts() throws Exception {
        Coupon coupon = createLimitedCoupon("LASTONE", 1, null);
        Course course = createCourse("Last coupon use", money("200000"), CourseStatus.PUBLISHED, false);
        addToCart(course.getId(), studentToken, status().isCreated());
        addToCart(course.getId(), otherStudentToken, status().isCreated());

        assertThat(checkoutConcurrently(coupon, "LASTONE", student, otherStudent))
                .containsExactlyInAnyOrder(true, false);
        assertThat(usedCount(coupon)).isEqualTo(1);
        assertThat(orderRepository.count()).isEqualTo(1);
    }

    @Test
    void shouldEnforceLimitPerUserAcrossConcurrentCheckoutsBySameUser() throws Exception {
        Coupon coupon = createLimitedCoupon("SAMEUSER", 100, 1);
        Course course = createCourse("Same user race", money("200000"), CourseStatus.PUBLISHED, false);
        addToCart(course.getId(), studentToken, status().isCreated());

        assertThat(checkoutConcurrently(coupon, "SAMEUSER", student, student))
                .containsExactlyInAnyOrder(true, false);
        assertThat(usedCount(coupon)).isEqualTo(1);
        assertThat(orderRepository.count()).isEqualTo(1);
    }

    /**
     * Holds the coupon row lock until both checkouts have started, so each has already read the coupon
     * before either can reserve it. Returns whether each checkout succeeded.
     */
    private List<Boolean> checkoutConcurrently(Coupon coupon, String code, User... users) throws Exception {
        CheckoutRequest request = new CheckoutRequest();
        request.setCouponCode(code);
        var executor = Executors.newFixedThreadPool(users.length);
        try {
            List<Future<Boolean>> futures = new TransactionTemplate(transactionManager).execute(transaction -> {
                couponService.lockCoupon(coupon.getId());
                List<Future<Boolean>> started = Arrays.stream(users).map(user -> executor.submit(() -> {
                    try {
                        orderService.checkout(request, user.getEmail());
                        return true;
                    } catch (BusinessException ex) {
                        assertThat(ex.getMessage()).contains("limit");
                        return false;
                    }
                })).toList();
                // Neither checkout may finish while the coupon row is locked elsewhere.
                for (Future<Boolean> future : started) {
                    assertThatThrownBy(() -> future.get(500, TimeUnit.MILLISECONDS))
                            .isInstanceOf(TimeoutException.class);
                }
                return started;
            });
            List<Boolean> results = new ArrayList<>();
            for (Future<Boolean> future : futures) results.add(future.get(20, TimeUnit.SECONDS));
            return results;
        } finally {
            executor.shutdownNow();
            assertThat(executor.awaitTermination(10, TimeUnit.SECONDS)).isTrue();
        }
    }

    private JsonNode checkoutWithCoupon(String title, String code, String accessToken, int expectedStatus)
            throws Exception {
        Course course = createCourse(title, money("200000"), CourseStatus.PUBLISHED, false);
        addToCart(course.getId(), accessToken, status().isCreated());
        return postJson("/api/v1/orders/checkout", "{\"couponCode\":\"" + code + "\"}",
                accessToken, status().is(expectedStatus));
    }

    private void cancel(Long orderId, int expectedStatus) throws Exception {
        mockMvc.perform(patch("/api/v1/orders/{id}/cancel", orderId).header("Authorization", bearer(studentToken)))
                .andExpect(status().is(expectedStatus));
    }

    private int usedCount(Coupon coupon) {
        return couponRepository.findById(coupon.getId()).orElseThrow().getUsedCount();
    }

    private Coupon createLimitedCoupon(String code, Integer maxUses, Integer maxUsesPerUser) {
        Coupon coupon = createCoupon(code, DiscountType.PERCENT, money("20"), maxUses, 0, null,
                true, LocalDateTime.now().minusDays(1), LocalDateTime.now().plusDays(1));
        coupon.setMaxUsesPerUser(maxUsesPerUser);
        return couponRepository.save(coupon);
    }

    private JsonNode addToCart(Long courseId, String accessToken, ResultMatcher expectedStatus) throws Exception {
        String response = mockMvc.perform(post("/api/v1/cart/{courseId}", courseId)
                        .header("Authorization", bearer(accessToken)))
                .andExpect(expectedStatus)
                .andReturn()
                .getResponse()
                .getContentAsString();
        return objectMapper.readTree(response);
    }

    private ResultActions validateCoupon(String code, ResultMatcher expectedStatus) throws Exception {
        return mockMvc.perform(post("/api/v1/coupons/validate")
                        .header("Authorization", bearer(studentToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "code": "%s" }
                                """.formatted(code)))
                .andExpect(expectedStatus);
    }

    private JsonNode postJson(String path, String json, String accessToken, ResultMatcher expectedStatus)
            throws Exception {
        String response = mockMvc.perform(post(path)
                        .header("Authorization", bearer(accessToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json))
                .andExpect(expectedStatus)
                .andReturn()
                .getResponse()
                .getContentAsString();
        return objectMapper.readTree(response);
    }

    private Long createPendingGatewayOrder(String title, String accessToken) throws Exception {
        Course course = createCourse(title, money("120000"), CourseStatus.PUBLISHED, false);
        addToCart(course.getId(), accessToken, status().isCreated());
        return postJson("/api/v1/orders/checkout", """
                { "couponCode": null }
                """, accessToken, status().isCreated()).at("/data/id").asLong();
    }

    private ResultActions postVnPayIpn(Map<String, String> params) throws Exception {
        MockHttpServletRequestBuilder request = post("/api/v1/payments/vnpay/ipn")
                .contentType(MediaType.APPLICATION_FORM_URLENCODED);
        params.forEach(request::param);
        return mockMvc.perform(request);
    }

    private ResultActions getVnPayIpn(Map<String, String> params) throws Exception {
        MockHttpServletRequestBuilder request = get("/api/v1/payments/vnpay/ipn");
        params.forEach(request::param);
        return mockMvc.perform(request);
    }

    private ResultActions postMomoIpn(MomoIpnRequest request) throws Exception {
        return mockMvc.perform(post("/api/v1/payments/momo/ipn")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)));
    }

    private Map<String, String> signedVnPayParams(
            PaymentTransaction tx,
            String responseCode,
            String transactionStatus,
            String transactionNo,
            String cardType,
            String amount
    ) {
        return GatewaySigner.vnPayCallback(
                unsignedVnPayParams(tx, responseCode, transactionStatus, transactionNo, amount, cardType));
    }

    private Map<String, String> unsignedVnPayParams(
            PaymentTransaction tx,
            String responseCode,
            String transactionStatus,
            String transactionNo,
            String amount
    ) {
        return unsignedVnPayParams(tx, responseCode, transactionStatus, transactionNo, amount, null);
    }

    private Map<String, String> unsignedVnPayParams(
            PaymentTransaction tx,
            String responseCode,
            String transactionStatus,
            String transactionNo,
            String amount,
            String cardType
    ) {
        Map<String, String> params = new LinkedHashMap<>();
        params.put("vnp_TmnCode", "TESTTMN");
        params.put("vnp_TxnRef", tx.getGatewayOrderId());
        params.put("vnp_Amount", amount);
        params.put("vnp_ResponseCode", responseCode);
        params.put("vnp_TransactionStatus", transactionStatus);
        params.put("vnp_TransactionNo", transactionNo);
        params.put("vnp_PayDate", "20260605120000");
        if (cardType != null) {
            params.put("vnp_CardType", cardType);
        }
        return params;
    }

    private String vnPayMinorAmount(BigDecimal amount) {
        return String.valueOf(amount.movePointRight(2).longValueExact());
    }

    private MomoIpnRequest momoIpn(
            PaymentTransaction tx,
            int resultCode,
            String message,
            String payType,
            String transId
    ) {
        MomoIpnRequest request = new MomoIpnRequest();
        request.setPartnerCode("MOMO");
        request.setOrderId(tx.getGatewayOrderId());
        request.setRequestId(tx.getRequestId());
        request.setAmount(tx.getAmount().setScale(0).longValueExact());
        request.setOrderInfo("Skillora order #" + tx.getOrder().getId());
        request.setOrderType("momo_wallet");
        request.setTransId(Long.valueOf(transId));
        request.setResultCode(resultCode);
        request.setMessage(message);
        request.setPayType(payType);
        request.setResponseTime(1760000000000L);
        request.setExtraData("");
        return request;
    }

    private Course createCourse(String title, BigDecimal price, CourseStatus status, boolean deleted) {
        Course course = Course.builder()
                .instructor(instructor)
                .title(title)
                .slug(slug(title))
                .subtitle("Commerce test course")
                .description("Commerce test course description")
                .level(CourseLevel.BEGINNER)
                .language("vi")
                .price(price)
                .currency("VND")
                .status(status)
                .totalLessons(0)
                .totalDurationSeconds(0)
                .totalEnrollments(0)
                .avgRating(BigDecimal.ZERO)
                .totalReviews(0)
                .publishedAt(status == CourseStatus.PUBLISHED ? LocalDateTime.now() : null)
                .deletedAt(deleted ? LocalDateTime.now() : null)
                .build();
        return courseRepository.save(course);
    }

    private Coupon createCoupon(
            String code,
            DiscountType type,
            BigDecimal value,
            Integer maxUses,
            int usedCount,
            BigDecimal minOrderAmount,
            boolean active,
            LocalDateTime startsAt,
            LocalDateTime expiresAt
    ) {
        return couponRepository.save(Coupon.builder()
                .code(code)
                .name(code + " coupon")
                .discountType(type)
                .discountValue(value)
                .maxUses(maxUses)
                .usedCount(usedCount)
                .minOrderAmount(minOrderAmount)
                .active(active)
                .startsAt(startsAt)
                .expiresAt(expiresAt)
                .build());
    }

    private Enrollment createEnrollment(User user, Course course, Long orderItemId, BigDecimal amountPaid) {
        return enrollmentRepository.save(Enrollment.builder()
                .user(user)
                .course(course)
                .orderItemId(orderItemId)
                .status(EnrollmentStatus.ACTIVE)
                .amountPaid(amountPaid)
                .progressPercent(BigDecimal.ZERO)
                .enrolledAt(LocalDateTime.now())
                .build());
    }

    private User createUser(String email, String fullName, RoleName roleName) {
        Role role = roleRepository.findByName(roleName).orElseThrow();
        User user = User.builder()
                .email(email)
                .passwordHash(passwordEncoder.encode(PASSWORD))
                .fullName(fullName)
                .status(UserStatus.ACTIVE)
                .emailVerified(true)
                .roles(new HashSet<>(Set.of(role)))
                .build();
        return InstructorFixtures.approveIfInstructor(instructorProfileRepository, userRepository.save(user));
    }

    private String token(User user) {
        return jwtService.generateAccessToken(user);
    }

    private String bearer(String token) {
        return "Bearer " + token;
    }

    private BigDecimal money(String value) {
        return new BigDecimal(value);
    }

    private String slug(String title) {
        return title.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-")
                + "-" + System.nanoTime();
    }

    private void cleanDatabase() {
        revenueEntryRepository.deleteAll();
        refundRepository.deleteAll();
        notificationRepository.deleteAll();
        enrollmentRepository.deleteAll();
        cartItemRepository.deleteAll();
        cartRepository.deleteAll();
        wishlistRepository.deleteAll();
        paymentTransactionRepository.deleteAll();
        orderItemRepository.deleteAll();
        orderRepository.deleteAll();
        couponRepository.deleteAll();
        courseRepository.deleteAll();
        emailVerificationTokenRepository.deleteAll();
        instructorProfileRepository.deleteAll();
        userRepository.deleteAll();
    }
}
