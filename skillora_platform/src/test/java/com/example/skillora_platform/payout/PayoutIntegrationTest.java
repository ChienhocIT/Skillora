package com.example.skillora_platform.payout;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.example.skillora_platform.admin.repository.AuditLogRepository;
import com.example.skillora_platform.commerce.entity.Coupon;
import com.example.skillora_platform.commerce.entity.DiscountType;
import com.example.skillora_platform.commerce.entity.PaymentTransaction;
import com.example.skillora_platform.commerce.repository.CartItemRepository;
import com.example.skillora_platform.commerce.repository.CartRepository;
import com.example.skillora_platform.commerce.repository.CouponRepository;
import com.example.skillora_platform.commerce.repository.OrderItemRepository;
import com.example.skillora_platform.commerce.repository.OrderRepository;
import com.example.skillora_platform.commerce.repository.PaymentTransactionRepository;
import com.example.skillora_platform.commerce.repository.RefundRepository;
import com.example.skillora_platform.commerce.service.GatewaySigner;
import com.example.skillora_platform.commerce.service.PaymentService;
import com.example.skillora_platform.course.entity.Course;
import com.example.skillora_platform.course.entity.CourseLevel;
import com.example.skillora_platform.course.entity.CourseStatus;
import com.example.skillora_platform.course.repository.CourseRepository;
import com.example.skillora_platform.enrollment.repository.EnrollmentRepository;
import com.example.skillora_platform.notification.entity.NotificationType;
import com.example.skillora_platform.notification.repository.NotificationRepository;
import com.example.skillora_platform.payout.entity.RevenueEntryType;
import com.example.skillora_platform.payout.repository.InstructorPayoutRepository;
import com.example.skillora_platform.payout.repository.RevenueEntryRepository;
import com.example.skillora_platform.payout.service.PayoutJob;
import com.example.skillora_platform.payout.service.PayoutService;
import com.example.skillora_platform.support.InstructorFixtures;
import com.example.skillora_platform.user.entity.RoleName;
import com.example.skillora_platform.user.entity.User;
import com.example.skillora_platform.user.entity.UserStatus;
import com.example.skillora_platform.user.repository.InstructorProfileRepository;
import com.example.skillora_platform.user.repository.RoleRepository;
import com.example.skillora_platform.user.repository.UserRepository;
import com.example.skillora_platform.user.service.JwtService;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@ActiveProfiles("test")
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "skillora.payment.vnpay.tmn-code=TESTTMN",
        "skillora.payment.vnpay.hash-secret=test-vnpay-secret"
})
class PayoutIntegrationTest {

    private static final LocalDate JANUARY = LocalDate.of(2026, 1, 1);
    private static final LocalDate FEBRUARY = LocalDate.of(2026, 2, 1);
    private static final LocalDate MARCH = LocalDate.of(2026, 3, 1);
    private static final Map<String, String> ACCOUNT = Map.of(
            "bankName", "Test Bank", "accountNumber", "0000 1111 2222", "accountHolder", "LAN TEST");

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private JdbcTemplate jdbcTemplate;
    @Autowired private JwtService jwtService;
    @Autowired private PaymentService paymentService;
    @Autowired private PayoutJob payoutJob;
    @Autowired private PayoutService payoutService;
    @Autowired private RoleRepository roleRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private InstructorProfileRepository instructorProfileRepository;
    @Autowired private CourseRepository courseRepository;
    @Autowired private EnrollmentRepository enrollmentRepository;
    @Autowired private CartRepository cartRepository;
    @Autowired private CartItemRepository cartItemRepository;
    @Autowired private CouponRepository couponRepository;
    @Autowired private OrderRepository orderRepository;
    @Autowired private OrderItemRepository orderItemRepository;
    @Autowired private PaymentTransactionRepository transactionRepository;
    @Autowired private RefundRepository refundRepository;
    @Autowired private RevenueEntryRepository revenueEntryRepository;
    @Autowired private InstructorPayoutRepository payoutRepository;
    @Autowired private NotificationRepository notificationRepository;
    @Autowired private AuditLogRepository auditLogRepository;

    private User lan;
    private User minh;
    private User student;
    private User admin;
    private int nextPayment;

    @BeforeEach
    void setUp() {
        cleanDatabase();
        lan = createUser("payout.lan@example.com", RoleName.INSTRUCTOR);
        minh = createUser("payout.minh@example.com", RoleName.INSTRUCTOR);
        student = createUser("payout.student@example.com", RoleName.STUDENT);
        admin = createUser("payout.admin@example.com", RoleName.ADMIN);
    }

    @AfterEach
    void cleanDatabase() {
        revenueEntryRepository.deleteAll();
        payoutRepository.deleteAll();
        refundRepository.deleteAll();
        auditLogRepository.deleteAll();
        notificationRepository.deleteAll();
        enrollmentRepository.deleteAll();
        cartItemRepository.deleteAll();
        cartRepository.deleteAll();
        transactionRepository.deleteAll();
        orderItemRepository.deleteAll();
        orderRepository.deleteAll();
        couponRepository.deleteAll();
        courseRepository.deleteAll();
        instructorProfileRepository.deleteAll();
        userRepository.deleteAll();
    }

    @Test
    void shouldGiveEachInstructorTheirShareOfAMixedOrder() throws Exception {
        couponRepository.save(Coupon.builder().code("TENK").name("TENK").discountType(DiscountType.FIXED)
                .discountValue(new BigDecimal("10000")).usedCount(0).active(true).build());
        buy("TENK", course(lan, "100000"), course(minh, "200000"));

        // Lan's course cost 96,667 after its part of the coupon: 29,000 for the platform and 67,667 for Lan.
        JsonNode earnings = call(get("/api/v1/instructors/me/earnings"), lan, null, 200).at("/data");
        assertThat(earnings.at("/balances")).hasSize(1);
        assertThat(earnings.at("/balances/0/inRefundWindow").decimalValue()).isEqualByComparingTo("67667");
        assertThat(earnings.at("/balances/0/ready").decimalValue()).isZero();
        assertThat(earnings.at("/platformFeePercent").decimalValue()).isEqualByComparingTo("30");
        assertThat(earnings.at("/payoutAccount").isNull() || earnings.at("/payoutAccount").isMissingNode()).isTrue();
        assertThat(balance(minh, "inRefundWindow")).isEqualByComparingTo("135333");

        String entries = call(get("/api/v1/instructors/me/earnings/entries"), lan, null, 200).at("/data").toString();
        assertThat(objectMapper.readTree(entries).at("/totalElements").asInt()).isEqualTo(1);
        assertThat(entries).doesNotContain(student.getEmail()).doesNotContain(student.getFullName());

        call(get("/api/v1/instructors/me/earnings"), student, null, 403);
        call(get("/api/v1/admin/payouts"), lan, null, 403);
        call(get("/api/v1/admin/payouts/report"), lan, null, 403);
        assertBooksAgree("300000", "290000");
    }

    @Test
    void shouldCloseAMonthOnceAndPayItOnce() throws Exception {
        buy(null, course(lan, "100000"));
        // Nothing is payable while the learner can still ask for the money back.
        assertThat(payoutJob.closeMonthBefore(LocalDate.now())).isZero();
        paidAt(LocalDateTime.of(2026, 1, 24, 23, 59));
        assertThat(balance(lan, "ready")).isEqualByComparingTo("70000");

        assertThat(payoutJob.closeMonthBefore(JANUARY)).isZero();
        assertThat(payoutJob.closeMonthBefore(FEBRUARY.plusDays(3))).isEqualTo(1);
        assertThat(payoutJob.closeMonthBefore(FEBRUARY.plusDays(4))).isZero();
        assertThat(payoutJob.closeMonthBefore(MARCH)).isZero();
        assertThat(balance(lan, "beingPaid")).isEqualByComparingTo("70000");

        JsonNode waiting = admin(get("/api/v1/admin/payouts"), null, 200).at("/data/content/0");
        String url = "/api/v1/admin/payouts/" + waiting.at("/payout/id").asLong();
        assertThat(waiting.at("/payout/periodStart").asText()).isEqualTo("2026-01-01");
        assertThat(waiting.at("/payout/amount").decimalValue()).isEqualByComparingTo("70000");
        assertThat(admin(patch(url + "/approve"), null, 409).at("/message").asText()).contains("payout account");

        call(put("/api/v1/instructors/me/payout-account"), lan,
                Map.of("bankName", "Test Bank", "accountNumber", "12-34", "accountHolder", "LAN"), 400);
        call(put("/api/v1/instructors/me/payout-account"), student, ACCOUNT, 403);
        String saved = call(put("/api/v1/instructors/me/payout-account"), lan, ACCOUNT, 200).toString();
        assertThat(saved).contains("\"accountEnding\":\"2222\"").doesNotContain("000011112222");

        admin(patch(url + "/complete"), Map.of("reference", "FT1"), 409);
        call(patch(url + "/approve"), lan, null, 403);
        JsonNode approved = admin(patch(url + "/approve"), null, 200).at("/data");
        assertThat(approved.at("/payee/accountNumber").asText()).isEqualTo("000011112222");

        // A later change, also by a thief, must not redirect money that an admin is about to send.
        call(put("/api/v1/instructors/me/payout-account"), lan,
                Map.of("bankName", "Other", "accountNumber", "999999999", "accountHolder", "THIEF"), 200);
        assertThat(admin(get("/api/v1/admin/payouts?status=APPROVED"), null, 200)
                .at("/data/content/0/payee/accountNumber").asText()).isEqualTo("000011112222");

        // The bank refused the transfer, so the next approval takes the new account.
        admin(patch(url + "/return"), Map.of("reason", "Account closed"), 200);
        assertThat(call(get("/api/v1/instructors/me/payouts"), lan, null, 200)
                .at("/data/content/0/returnedReason").asText()).isEqualTo("Account closed");
        assertThat(admin(patch(url + "/approve"), null, 200).at("/data/payee/accountNumber").asText())
                .isEqualTo("999999999");
        admin(patch(url + "/complete"), Map.of("reference", " "), 400);
        admin(patch(url + "/complete"), Map.of("reference", "FT2"), 200);
        admin(patch(url + "/complete"), Map.of("reference", "FT3"), 409);
        admin(patch(url + "/return"), Map.of("reason", "Too late"), 409);

        assertThat(balance(lan, "paid")).isEqualByComparingTo("70000");
        assertThat(balance(lan, "beingPaid")).isZero();
        assertThat(call(get("/api/v1/instructors/me/payouts"), minh, null, 200).at("/data/totalElements").asInt())
                .isZero();
        assertThat(admin(get(url + "/entries"), null, 200).at("/data/totalElements").asInt()).isEqualTo(1);
        assertThat(auditLogRepository.findAll()).extracting("action").contains(
                "UPDATE_PAYOUT_ACCOUNT", "APPROVE_PAYOUT", "RETURN_PAYOUT", "COMPLETE_PAYOUT");
        assertThat(auditLogRepository.findAll().toString()).doesNotContain("000011112222");
        assertThat(notificationRepository.findAll()).extracting("type").contains(NotificationType.PAYOUT_CREATED,
                NotificationType.PAYOUT_RETURNED, NotificationType.PAYOUT_PAID,
                NotificationType.PAYOUT_ACCOUNT_CHANGED);
        assertBooksAgree("100000", "100000");
    }

    @Test
    void shouldTakeARefundBackBeforeOrAfterThePayout() throws Exception {
        Course early = course(lan, "100000");
        long earlyOrder = buy(null, early);
        refund(earlyOrder, early);
        assertThat(balance(lan, "inRefundWindow")).isZero();
        assertThat(revenueEntryRepository.count()).isEqualTo(2);
        paidAt(LocalDateTime.of(2026, 1, 5, 9, 0));
        assertThat(payoutJob.closeMonthBefore(FEBRUARY)).isZero();

        Course late = course(lan, "200000");
        long lateOrder = buy(null, late);
        paidAt(LocalDateTime.of(2026, 1, 6, 9, 0));
        assertThat(payoutJob.closeMonthBefore(FEBRUARY)).isEqualTo(1);
        assertThat(payoutRepository.findAll().get(0).getAmount()).isEqualByComparingTo("140000");

        // The month is closed, so the debt waits and the next month pays the difference.
        refund(lateOrder, late);
        assertThat(balance(lan, "ready")).isEqualByComparingTo("-140000");
        jdbcTemplate.update("UPDATE revenue_entries SET available_at = ? WHERE payout_id IS NULL",
                LocalDateTime.of(2026, 2, 10, 9, 0));
        assertThat(payoutJob.closeMonthBefore(MARCH)).isZero();
        buy(null, course(lan, "300000"));
        jdbcTemplate.update("UPDATE revenue_entries SET available_at = ? WHERE payout_id IS NULL",
                LocalDateTime.of(2026, 2, 11, 9, 0));
        assertThat(payoutJob.closeMonthBefore(MARCH)).isEqualTo(1);
        assertThat(balance(lan, "beingPaid")).isEqualByComparingTo("210000");
        assertThat(balance(lan, "ready")).isZero();
        assertBooksAgree("600000", "300000");
    }

    @Test
    void shouldHoldASaleWhileItsRefundIsUndecided() throws Exception {
        Course disputed = course(lan, "100000");
        long orderId = buy(null, disputed);
        long refundId = call(post("/api/v1/orders/" + orderId + "/items/" + itemId(orderId, disputed)
                + "/refund-requests"), student, Map.of("reason", "Not for me"), 201).at("/data/id").asLong();
        buy(null, course(lan, "200000"));
        paidAt(LocalDateTime.of(2026, 1, 5, 9, 0));

        assertThat(payoutJob.closeMonthBefore(FEBRUARY)).isEqualTo(1);
        assertThat(balance(lan, "beingPaid")).isEqualByComparingTo("140000");
        assertThat(balance(lan, "ready")).isEqualByComparingTo("70000");

        admin(patch("/api/v1/admin/refunds/" + refundId + "/reject"), Map.of("reason", "Too much watched"), 200);
        assertThat(payoutJob.closeMonthBefore(MARCH)).isEqualTo(1);
        assertThat(balance(lan, "beingPaid")).isEqualByComparingTo("210000");
    }

    @Test
    void shouldNotPayForACourseBoughtTwice() throws Exception {
        Course course = course(lan, "100000");
        long first = checkout(null, course);
        long second = checkout(null, course);
        pay(first);
        pay(second);

        assertThat(balance(lan, "inRefundWindow")).isEqualByComparingTo("70000");
        assertThat(revenueEntryRepository.count()).isEqualTo(3);
        assertBooksAgree("200000", "100000");
    }

    @Test
    void shouldAddOrdersPaidBeforeTheLedgerExisted() throws Exception {
        Course kept = course(lan, "100000");
        Course returned = course(minh, "200000");
        long orderId = buy(null, kept, returned);
        refund(orderId, returned);
        paidAt(LocalDateTime.of(2026, 1, 5, 9, 0));
        revenueEntryRepository.deleteAll();
        assertThat(admin(get("/api/v1/admin/payouts/report"), null, 200)
                .at("/data/0/orderDifference").decimalValue()).isEqualByComparingTo("100000");

        payoutJob.run();
        payoutJob.run();

        assertThat(revenueEntryRepository.count()).isEqualTo(3);
        assertThat(revenueEntryRepository.findByOrderItemIdAndType(itemId(orderId, kept), RevenueEntryType.SALE)
                .orElseThrow().getAvailableAt()).isEqualTo(LocalDateTime.of(2026, 1, 12, 9, 0));
        assertThat(balance(lan, "beingPaid")).isEqualByComparingTo("70000");
        assertThat(payoutRepository.count()).isEqualTo(1);
        assertBooksAgree("300000", "100000");
    }

    @Test
    void shouldSurviveTwoServersAndTwoAdminsAtOnce() throws Exception {
        for (User instructor : List.of(lan, minh)) {
            buy(null, course(instructor, "100000"));
            call(put("/api/v1/instructors/me/payout-account"), instructor, ACCOUNT, 200);
        }
        paidAt(LocalDateTime.of(2026, 1, 5, 9, 0));

        together(() -> payoutJob.closeMonthBefore(FEBRUARY));
        assertThat(payoutRepository.count()).isEqualTo(2);
        assertThat(revenueEntryRepository.findAll()).noneMatch(entry -> entry.getPayout() == null);

        long payoutId = payoutRepository.findAll().get(0).getId();
        payoutService.approve(payoutId, admin.getEmail(), null);
        assertThat(together(() -> payoutService.complete(payoutId, "FT1", admin.getEmail(), null))).isEqualTo(1);
        assertThat(auditLogRepository.findAll()).filteredOn(log -> "COMPLETE_PAYOUT".equals(log.getAction()))
                .hasSize(1);
        assertBooksAgree("200000", "200000");
    }

    /** Runs the action twice at the same moment and returns how many calls succeeded. */
    private int together(Callable<?> action) throws Exception {
        CyclicBarrier barrier = new CyclicBarrier(2);
        var executor = Executors.newFixedThreadPool(2);
        try {
            Callable<Boolean> attempt = () -> {
                barrier.await(10, TimeUnit.SECONDS);
                try {
                    action.call();
                    return true;
                } catch (RuntimeException ex) {
                    return false;
                }
            };
            var first = executor.submit(attempt);
            var second = executor.submit(attempt);
            return (first.get(20, TimeUnit.SECONDS) ? 1 : 0) + (second.get(20, TimeUnit.SECONDS) ? 1 : 0);
        } finally {
            executor.shutdownNow();
        }
    }

    /** {@code sold} is the price of the courses before coupons, {@code kept} what is left after coupons and refunds. */
    private void assertBooksAgree(String sold, String kept) throws Exception {
        assertThat(jdbcTemplate.queryForObject("SELECT SUM(price) FROM order_items", BigDecimal.class))
                .isEqualByComparingTo(sold);
        JsonNode report = admin(get("/api/v1/admin/payouts/report"), null, 200).at("/data/0");
        assertThat(report.at("/gross").decimalValue()).isEqualByComparingTo(kept);
        assertThat(report.at("/platformFee").decimalValue().add(report.at("/instructorShare").decimalValue()))
                .isEqualByComparingTo(kept);
        assertThat(report.at("/orderDifference").decimalValue()).isZero();
        assertThat(report.at("/payoutDifference").decimalValue()).isZero();
        assertThat(report.at("/notClosed").decimalValue().add(report.at("/pending").decimalValue())
                .add(report.at("/approved").decimalValue()).add(report.at("/paid").decimalValue()))
                .isEqualByComparingTo(report.at("/instructorShare").decimalValue());
    }

    private BigDecimal balance(User instructor, String bucket) throws Exception {
        return call(get("/api/v1/instructors/me/earnings"), instructor, null, 200)
                .at("/data/balances/0/" + bucket).decimalValue();
    }

    /** Moves every sale that is not paid out yet to another payment date. */
    private void paidAt(LocalDateTime time) {
        jdbcTemplate.update("UPDATE orders SET paid_at = ?", time);
        jdbcTemplate.update("UPDATE revenue_entries SET available_at = ? WHERE payout_id IS NULL", time.plusDays(7));
    }

    private void refund(long orderId, Course course) throws Exception {
        admin(post("/api/v1/admin/refunds"),
                Map.of("orderItemId", itemId(orderId, course), "reason", "Broken videos"), 201);
    }

    private long itemId(long orderId, Course course) {
        return jdbcTemplate.queryForObject("SELECT id FROM order_items WHERE order_id = ? AND course_id = ?",
                Long.class, orderId, course.getId());
    }

    private long buy(String couponCode, Course... courses) throws Exception {
        long orderId = checkout(couponCode, courses);
        pay(orderId);
        return orderId;
    }

    private long checkout(String couponCode, Course... courses) throws Exception {
        for (Course course : courses) {
            call(post("/api/v1/cart/" + course.getId()), student, null, 201);
        }
        return call(post("/api/v1/orders/checkout"), student,
                couponCode == null ? Map.of() : Map.of("couponCode", couponCode), 201).at("/data/id").asLong();
    }

    private void pay(long orderId) throws Exception {
        long id = call(post("/api/v1/payments/vnpay/create"), student, Map.of("orderId", orderId), 201)
                .at("/data/paymentTransactionId").asLong();
        PaymentTransaction tx = transactionRepository.findById(id).orElseThrow();
        Map<String, String> params = new LinkedHashMap<>();
        params.put("vnp_TmnCode", "TESTTMN");
        params.put("vnp_TxnRef", tx.getGatewayOrderId());
        params.put("vnp_Amount", String.valueOf(tx.getAmount().movePointRight(2).longValueExact()));
        params.put("vnp_ResponseCode", "00");
        params.put("vnp_TransactionStatus", "00");
        params.put("vnp_TransactionNo", "PAY-" + ++nextPayment);
        assertThat(paymentService.handleVnPayReturn(GatewaySigner.vnPayCallback(params)).getUrl())
                .contains("status=PAID");
    }

    private JsonNode admin(MockHttpServletRequestBuilder request, Object body, int expectedStatus) throws Exception {
        return call(request, admin, body, expectedStatus);
    }

    private JsonNode call(MockHttpServletRequestBuilder request, User user, Object body, int expectedStatus)
            throws Exception {
        request.header("Authorization", "Bearer " + jwtService.generateAccessToken(user));
        if (body != null) {
            request.contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(body));
        }
        return objectMapper.readTree(mockMvc.perform(request).andExpect(status().is(expectedStatus))
                .andReturn().getResponse().getContentAsString());
    }

    private Course course(User instructor, String price) {
        return courseRepository.save(Course.builder()
                .instructor(instructor).title("Course " + price).slug("course-" + System.nanoTime())
                .level(CourseLevel.BEGINNER).language("vi").price(new BigDecimal(price)).currency("VND")
                .status(CourseStatus.PUBLISHED).avgRating(BigDecimal.ZERO).publishedAt(LocalDateTime.now())
                .build());
    }

    private User createUser(String email, RoleName role) {
        return InstructorFixtures.approveIfInstructor(instructorProfileRepository, userRepository.save(User.builder()
                .email(email).passwordHash("x").fullName("Name of " + email).status(UserStatus.ACTIVE)
                .emailVerified(true)
                .roles(new HashSet<>(Set.of(roleRepository.findByName(role).orElseThrow()))).build()));
    }
}
