package com.example.skillora_platform.commerce;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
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
import com.example.skillora_platform.commerce.entity.OrderStatus;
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
import com.example.skillora_platform.commerce.service.RefundService;
import com.example.skillora_platform.course.entity.Course;
import com.example.skillora_platform.course.entity.CourseLevel;
import com.example.skillora_platform.course.entity.CourseStatus;
import com.example.skillora_platform.course.entity.Lesson;
import com.example.skillora_platform.course.entity.LessonType;
import com.example.skillora_platform.course.entity.Section;
import com.example.skillora_platform.course.repository.CourseRepository;
import com.example.skillora_platform.course.repository.LessonRepository;
import com.example.skillora_platform.course.repository.SectionRepository;
import com.example.skillora_platform.enrollment.entity.Enrollment;
import com.example.skillora_platform.enrollment.entity.EnrollmentStatus;
import com.example.skillora_platform.enrollment.repository.CourseCertificateRepository;
import com.example.skillora_platform.enrollment.repository.EnrollmentRepository;
import com.example.skillora_platform.enrollment.repository.LessonProgressRepository;
import com.example.skillora_platform.exception.BusinessException;
import com.example.skillora_platform.notification.entity.NotificationType;
import com.example.skillora_platform.notification.repository.NotificationRepository;
import com.example.skillora_platform.payout.repository.RevenueEntryRepository;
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
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@ActiveProfiles("test")
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "skillora.payment.vnpay.tmn-code=TESTTMN",
        "skillora.payment.vnpay.hash-secret=test-vnpay-secret"
})
class RefundIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private JdbcTemplate jdbcTemplate;
    @Autowired private JwtService jwtService;
    @Autowired private PaymentService paymentService;
    @Autowired private RefundService refundService;
    @Autowired private RoleRepository roleRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private InstructorProfileRepository instructorProfileRepository;
    @Autowired private CourseRepository courseRepository;
    @Autowired private SectionRepository sectionRepository;
    @Autowired private LessonRepository lessonRepository;
    @Autowired private EnrollmentRepository enrollmentRepository;
    @Autowired private LessonProgressRepository lessonProgressRepository;
    @Autowired private CourseCertificateRepository certificateRepository;
    @Autowired private CartRepository cartRepository;
    @Autowired private CartItemRepository cartItemRepository;
    @Autowired private CouponRepository couponRepository;
    @Autowired private OrderRepository orderRepository;
    @Autowired private RevenueEntryRepository revenueEntryRepository;
    @Autowired private OrderItemRepository orderItemRepository;
    @Autowired private PaymentTransactionRepository transactionRepository;
    @Autowired private RefundRepository refundRepository;
    @Autowired private NotificationRepository notificationRepository;
    @Autowired private AuditLogRepository auditLogRepository;

    private User instructor;
    private User student;
    private User otherStudent;
    private User admin;

    @BeforeEach
    void setUp() {
        cleanDatabase();
        instructor = createUser("refund.instructor@example.com", RoleName.INSTRUCTOR);
        student = createUser("refund.student@example.com", RoleName.STUDENT);
        otherStudent = createUser("refund.other@example.com", RoleName.STUDENT);
        admin = createUser("refund.admin@example.com", RoleName.ADMIN);
    }

    @AfterEach
    void cleanDatabase() {
        revenueEntryRepository.deleteAll();
        refundRepository.deleteAll();
        auditLogRepository.deleteAll();
        notificationRepository.deleteAll();
        certificateRepository.deleteAll();
        lessonProgressRepository.deleteAll();
        enrollmentRepository.deleteAll();
        cartItemRepository.deleteAll();
        cartRepository.deleteAll();
        transactionRepository.deleteAll();
        orderItemRepository.deleteAll();
        orderRepository.deleteAll();
        couponRepository.deleteAll();
        lessonRepository.deleteAll();
        sectionRepository.deleteAll();
        courseRepository.deleteAll();
        instructorProfileRepository.deleteAll();
        userRepository.deleteAll();
    }

    @Test
    void shouldRefundEachCourseOfAnOrderSeparately() throws Exception {
        Course first = createCourse("First", "100000", 5);
        Course second = createCourse("Second", "200000", 5);
        couponRepository.save(Coupon.builder().code("TENK").name("TENK").discountType(DiscountType.FIXED)
                .discountValue(new BigDecimal("10000")).usedCount(0).active(true).build());
        long orderId = checkout("TENK", first, second);
        pay(orderId, "PAY-1", "PAID");
        JsonNode order = getOrder(orderId);
        long firstItem = itemId(order, first);
        long secondItem = itemId(order, second);
        // 10,000 split over 100,000 and 200,000 is not whole; each share must still be a whole amount of VND.
        assertThat(order.at("/items/0/finalPrice").decimalValue()).isEqualByComparingTo("96667");
        assertThat(order.at("/items/1/finalPrice").decimalValue()).isEqualByComparingTo("193333");
        assertThat(order.at("/items/0/refundEligibility/eligible").asBoolean()).isTrue();

        requestRefund(orderId, firstItem, otherStudent, 403);
        long refundId = requestRefund(orderId, firstItem, student, 201).at("/data/id").asLong();
        assertThat(requestRefund(orderId, firstItem, student, 409).at("/message").asText()).contains("already exists");
        assertThat(enrollment(first).getStatus()).isEqualTo(EnrollmentStatus.ACTIVE);
        admin(get("/api/v1/admin/refunds"), student, null, 403);
        JsonNode queued = admin(get("/api/v1/admin/refunds"), null, 200).at("/data/content/0");
        assertThat(queued.at("/refund/id").asLong()).isEqualTo(refundId);
        assertThat(queued.at("/gatewayTransactionId").asText()).isEqualTo("PAY-1");

        admin(patch("/api/v1/admin/refunds/" + refundId + "/complete"), Map.of("reference", "R1"), 409);
        admin(patch("/api/v1/admin/refunds/" + refundId + "/approve"), null, 200);
        admin(patch("/api/v1/admin/refunds/" + refundId + "/approve"), null, 409);
        assertThat(enrollment(first).getStatus()).isEqualTo(EnrollmentStatus.REFUNDED);
        assertThat(enrollment(second).getStatus()).isEqualTo(EnrollmentStatus.ACTIVE);
        assertThat(courseRepository.findById(first.getId()).orElseThrow().getTotalEnrollments()).isZero();
        openLesson(first, 0, 403);
        openLesson(second, 0, 200);
        assertThat(statusOf(orderId)).isEqualTo(OrderStatus.PAID);

        admin(patch("/api/v1/admin/refunds/" + refundId + "/complete"), Map.of("reference", " "), 400);
        admin(patch("/api/v1/admin/refunds/" + refundId + "/complete"), Map.of("reference", "R1"), 200);
        assertThat(statusOf(orderId)).isEqualTo(OrderStatus.PARTIALLY_REFUNDED);
        assertThat(revenue()).isEqualByComparingTo("193333");

        long secondRefund = requestRefund(orderId, secondItem, student, 201).at("/data/id").asLong();
        admin(patch("/api/v1/admin/refunds/" + secondRefund + "/approve"), null, 200);
        admin(patch("/api/v1/admin/refunds/" + secondRefund + "/complete"), Map.of("reference", "R2"), 200);
        assertThat(statusOf(orderId)).isEqualTo(OrderStatus.REFUNDED);
        assertThat(revenue()).isEqualByComparingTo("0");
        assertThat(couponRepository.findByCodeIgnoreCase("TENK").orElseThrow().getUsedCount()).isEqualTo(1);
        assertThat(auditLogRepository.findAll()).extracting("action").containsExactlyInAnyOrder(
                "APPROVE_REFUND", "COMPLETE_REFUND", "APPROVE_REFUND", "COMPLETE_REFUND");
        assertThat(notificationRepository.findAll()).extracting("type").contains(
                NotificationType.REFUND_REQUESTED, NotificationType.REFUND_APPROVED, NotificationType.REFUND_COMPLETED);

        // A late retry of the original callback must not reopen or duplicate anything.
        assertThat(resendCallback(orderId, "PAY-1")).contains("status=PAID");
        assertThat(statusOf(orderId)).isEqualTo(OrderStatus.REFUNDED);
        assertThat(refundRepository.count()).isEqualTo(2);
    }

    @Test
    void shouldLimitChangeOfMindByOpenedLessonsAndTime() throws Exception {
        Course shortCourse = createCourse("Short", "100000", 4);
        long orderId = checkout(null, shortCourse);
        pay(orderId, "PAY-1", "PAID");
        long itemId = itemId(getOrder(orderId), shortCourse);

        // One lesson of four is 25%, but a short course always allows one. Reopening it changes nothing.
        openLesson(shortCourse, 0, 200);
        openLesson(shortCourse, 0, 200);
        JsonNode eligibility = getOrder(orderId).at("/items/0/refundEligibility");
        assertThat(eligibility.at("/eligible").asBoolean()).isTrue();
        assertThat(eligibility.at("/openedLessons").asInt()).isEqualTo(1);
        assertThat(eligibility.at("/allowedLessons").asInt()).isEqualTo(1);

        long rejected = requestRefund(orderId, itemId, student, 201).at("/data/id").asLong();
        // The course stays open while the request waits, so the admin sees what was opened since.
        openLesson(shortCourse, 3, 200);
        JsonNode waiting = admin(get("/api/v1/admin/refunds"), null, 200).at("/data/content/0");
        assertThat(waiting.at("/openedLessons").asInt()).isEqualTo(1);
        assertThat(waiting.at("/currentOpenedLessons").asInt()).isEqualTo(2);
        assertThat(waiting.at("/allowedLessons").asInt()).isEqualTo(1);
        jdbcTemplate.update("DELETE FROM lesson_progress WHERE lesson_id = ?", lessons(shortCourse).get(3).getId());
        admin(patch("/api/v1/admin/refunds/" + rejected + "/reject"), Map.of("reason", "Please tell us more"), 200);
        assertThat(enrollment(shortCourse).getStatus()).isEqualTo(EnrollmentStatus.ACTIVE);
        assertThat(getOrder(orderId).at("/refunds/0/adminNote").asText()).isEqualTo("Please tell us more");
        assertThat(getOrder(orderId).at("/items/0/refundEligibility/eligible").asBoolean()).isTrue();

        // The free preview is public, so it does not use up the allowance.
        jdbcTemplate.update("UPDATE lessons SET is_preview = TRUE WHERE id = ?", lessons(shortCourse).get(1).getId());
        openLesson(shortCourse, 1, 200);
        assertThat(getOrder(orderId).at("/items/0/refundEligibility/eligible").asBoolean()).isTrue();
        openLesson(shortCourse, 2, 200);
        assertThat(requestRefund(orderId, itemId, student, 409).at("/message").asText()).contains("opened 2 lessons");

        Course untouched = createCourse("Untouched", "100000", 4);
        long oldOrder = checkout(null, untouched);
        pay(oldOrder, "PAY-2", "PAID");
        long oldItem = itemId(getOrder(oldOrder), untouched);
        jdbcTemplate.update("UPDATE orders SET paid_at = ? WHERE id = ?", LocalDateTime.now().minusDays(8), oldOrder);
        assertThat(requestRefund(oldOrder, oldItem, student, 409).at("/message").asText()).contains("7-day");

        // Learners keep an archived course, so the limits still apply.
        jdbcTemplate.update("UPDATE courses SET status = 'ARCHIVED' WHERE id = ?", untouched.getId());
        assertThat(requestRefund(oldOrder, oldItem, student, 409).at("/message").asText()).contains("7-day");

        // Neither limit applies once the course is gone.
        jdbcTemplate.update("UPDATE courses SET deleted_at = CURRENT_TIMESTAMP WHERE id = ?", untouched.getId());
        JsonNode removed = getOrder(oldOrder).at("/items/0/refundEligibility");
        assertThat(removed.at("/eligible").asBoolean()).isTrue();
        assertThat(removed.path("deadline").asText(null)).isIn(null, "null");
        assertThat(requestRefund(oldOrder, oldItem, student, 201).at("/data/reason").asText())
                .isEqualTo("COURSE_REMOVED");
        admin(get("/api/v1/admin/refunds/orders/" + orderId), null, 200);
        admin(post("/api/v1/admin/refunds"), Map.of("orderItemId", itemId, "reason", "Broken videos"), 201);
        assertThat(enrollment(shortCourse).getStatus()).isEqualTo(EnrollmentStatus.REFUNDED);
        admin(post("/api/v1/admin/refunds"), Map.of("orderItemId", itemId, "reason", "Broken videos"), 409);
    }

    @Test
    void shouldLetLearnersBuyAgainButNotChangeTheirMindTwice() throws Exception {
        Course course = createCourse("Again", "100000", 1);
        long firstOrder = checkout(null, course);
        pay(firstOrder, "PAY-1", "PAID");
        Long enrollmentId = enrollment(course).getId();
        String progress = "/api/v1/enrollments/" + enrollmentId + "/lessons/" + lessons(course).get(0).getId()
                + "/progress";
        call(patch(progress), student, Map.of("completed", true), 200);
        String certificate = "/api/v1/enrollments/" + enrollmentId + "/certificate";
        String firstCode = call(get(certificate), student, null, 200).at("/data/certificateCode").asText();

        long refundId = requestRefund(firstOrder, itemId(getOrder(firstOrder), course), student, 201)
                .at("/data/id").asLong();
        admin(patch("/api/v1/admin/refunds/" + refundId + "/approve"), null, 200);
        call(get(certificate), student, null, 400);
        assertThat(certificateRepository.findByEnrollmentId(enrollmentId).orElseThrow().getRevokedAt()).isNotNull();
        assertThat(call(get("/api/v1/enrollments/me"), student, null, 200).at("/data/totalElements").asInt()).isZero();
        assertThat(call(get("/api/v1/learning/dashboard"), student, null, 200).at("/data/totalEnrolled").asInt())
                .isZero();

        long secondOrder = checkout(null, course);
        pay(secondOrder, "PAY-2", "PAID");
        Enrollment again = enrollment(course);
        assertThat(again.getId()).isEqualTo(enrollmentId);
        assertThat(again.getStatus()).isEqualTo(EnrollmentStatus.COMPLETED);
        assertThat(call(get(certificate), student, null, 200).at("/data/certificateCode").asText())
                .isNotEqualTo(firstCode);
        JsonNode order = getOrder(secondOrder);
        assertThat(order.at("/items/0/refundEligibility/message").asText()).contains("already refunded");
        requestRefund(secondOrder, itemId(order, course), student, 409);

        // Sending the first refund late must not touch the access bought with the second order.
        admin(patch("/api/v1/admin/refunds/" + refundId + "/complete"), Map.of("reference", "R1"), 200);
        assertThat(enrollment(course).getStatus()).isEqualTo(EnrollmentStatus.COMPLETED);
        assertThat(statusOf(secondOrder)).isEqualTo(OrderStatus.PAID);
    }

    @Test
    void shouldOweMoneyThatArrivesAfterTheOrderClosedOrTwice() throws Exception {
        Course late = createCourse("Late", "100000", 1);
        long cancelled = checkout(null, late);
        PaymentTransaction tx = startPayment(cancelled);
        call(patch("/api/v1/orders/" + cancelled + "/cancel"), student, null, 200);
        callback(tx, "LATE", "REVIEW");
        callback(tx, "LATE", "REVIEW");

        JsonNode order = getOrder(cancelled);
        assertThat(order.at("/status").asText()).isEqualTo("CANCELLED");
        assertThat(order.at("/refunds")).hasSize(1);
        assertThat(order.at("/refunds/0/reason").asText()).isEqualTo("PAID_AFTER_CLOSED");
        assertThat(order.at("/refunds/0/status").asText()).isEqualTo("APPROVED");
        long refundId = order.at("/refunds/0/id").asLong();
        admin(patch("/api/v1/admin/refunds/" + refundId + "/reject"), Map.of("reason", "No"), 409);
        admin(patch("/api/v1/admin/refunds/" + refundId + "/complete"), Map.of("reference", "R1"), 200);
        assertThat(statusOf(cancelled)).isEqualTo(OrderStatus.CANCELLED);
        callback(tx, "LATE", "REVIEW");
        assertThat(refundRepository.count()).isEqualTo(1);
        assertThat(revenue()).isEqualByComparingTo("0");

        long paidTwice = checkout(null, late);
        PaymentTransaction firstTx = startPayment(paidTwice);
        PaymentTransaction secondTx = startPayment(paidTwice);
        PaymentTransaction thirdTx = startPayment(paidTwice);
        callback(firstTx, "ONE", "PAID");
        callback(secondTx, "TWO", "PAID");
        callback(thirdTx, "THREE", "PAID");
        // The order keeps only the first review reason, but every extra charge must be owed back.
        assertThat(getOrder(paidTwice).at("/refunds").findValuesAsText("reason"))
                .containsExactly("DUPLICATE_PAYMENT", "DUPLICATE_PAYMENT");
        assertThat(enrollment(late).getStatus()).isEqualTo(EnrollmentStatus.ACTIVE);
    }

    @Test
    void shouldOweTheSecondPaymentWhenTwoOrdersHoldTheSameCourse() throws Exception {
        Course course = createCourse("Twice", "100000", 1);
        long first = checkout(null, course);
        long second = checkout(null, course);
        pay(first, "ONE", "PAID");
        pay(second, "TWO", "PAID");

        JsonNode refund = getOrder(second).at("/refunds/0");
        assertThat(refund.at("/reason").asText()).isEqualTo("DUPLICATE_PAYMENT");
        assertThat(refund.at("/orderItemId").asLong()).isPositive();
        admin(patch("/api/v1/admin/refunds/" + refund.at("/id").asLong() + "/complete"),
                Map.of("reference", "R1"), 200);
        assertThat(statusOf(second)).isEqualTo(OrderStatus.REFUNDED);
        assertThat(statusOf(first)).isEqualTo(OrderStatus.PAID);
        assertThat(enrollment(course).getStatus()).isEqualTo(EnrollmentStatus.ACTIVE);
        assertThat(getOrder(first).at("/items/0/refundEligibility/eligible").asBoolean()).isTrue();
    }

    @Test
    void shouldAcceptOnlyOneOfTwoConcurrentRequestsAndDecisions() throws Exception {
        Course course = createCourse("Race", "100000", 5);
        long orderId = checkout(null, course);
        pay(orderId, "PAY-1", "PAID");
        long itemId = itemId(getOrder(orderId), course);

        assertThat(raceSuccesses(
                () -> refundService.request(orderId, itemId, "One", student.getEmail()),
                () -> refundService.request(orderId, itemId, "Two", student.getEmail()))).isEqualTo(1);
        assertThat(refundRepository.count()).isEqualTo(1);
        Long refundId = refundRepository.findAll().get(0).getId();
        assertThat(raceSuccesses(
                () -> refundService.approve(refundId, admin.getEmail(), null),
                () -> refundService.reject(refundId, "No", admin.getEmail(), null))).isEqualTo(1);
        boolean approved = refundRepository.findById(refundId).orElseThrow().getActiveKey() != null;
        assertThat(enrollment(course).getStatus())
                .isEqualTo(approved ? EnrollmentStatus.REFUNDED : EnrollmentStatus.ACTIVE);
    }

    private int raceSuccesses(Callable<?>... actions) throws Exception {
        var executor = Executors.newFixedThreadPool(actions.length);
        try {
            CyclicBarrier barrier = new CyclicBarrier(actions.length);
            List<Future<Boolean>> futures = java.util.Arrays.stream(actions).map(action -> executor.submit(() -> {
                barrier.await(10, TimeUnit.SECONDS);
                try {
                    action.call();
                    return true;
                } catch (BusinessException ex) {
                    return false;
                }
            })).toList();
            int successes = 0;
            for (Future<Boolean> future : futures) {
                successes += future.get(20, TimeUnit.SECONDS) ? 1 : 0;
            }
            return successes;
        } finally {
            executor.shutdownNow();
        }
    }

    private long checkout(String couponCode, Course... courses) throws Exception {
        for (Course course : courses) {
            call(post("/api/v1/cart/" + course.getId()), student, null, 201);
        }
        return call(post("/api/v1/orders/checkout"), student,
                couponCode == null ? Map.of() : Map.of("couponCode", couponCode), 201).at("/data/id").asLong();
    }

    private PaymentTransaction startPayment(long orderId) throws Exception {
        long id = call(post("/api/v1/payments/vnpay/create"), student, Map.of("orderId", orderId), 201)
                .at("/data/paymentTransactionId").asLong();
        return transactionRepository.findById(id).orElseThrow();
    }

    private void pay(long orderId, String gatewayTransactionId, String expectedStatus) throws Exception {
        callback(startPayment(orderId), gatewayTransactionId, expectedStatus);
    }

    private void callback(PaymentTransaction tx, String gatewayTransactionId, String expectedStatus) {
        assertThat(sendCallback(tx, gatewayTransactionId)).contains("status=" + expectedStatus);
    }

    private String resendCallback(long orderId, String gatewayTransactionId) {
        return sendCallback(transactionRepository.findByOrderIdOrderByCreatedAtDesc(orderId).get(0),
                gatewayTransactionId);
    }

    private String sendCallback(PaymentTransaction tx, String gatewayTransactionId) {
        Map<String, String> params = new LinkedHashMap<>();
        params.put("vnp_TmnCode", "TESTTMN");
        params.put("vnp_TxnRef", tx.getGatewayOrderId());
        params.put("vnp_Amount", String.valueOf(tx.getAmount().movePointRight(2).longValueExact()));
        params.put("vnp_ResponseCode", "00");
        params.put("vnp_TransactionStatus", "00");
        params.put("vnp_TransactionNo", gatewayTransactionId);
        return paymentService.handleVnPayReturn(GatewaySigner.vnPayCallback(params)).getUrl();
    }

    private JsonNode requestRefund(long orderId, long itemId, User user, int expectedStatus) throws Exception {
        return call(post("/api/v1/orders/" + orderId + "/items/" + itemId + "/refund-requests"), user,
                Map.of("reason", "Not what I expected"), expectedStatus);
    }

    private JsonNode getOrder(long orderId) throws Exception {
        return call(get("/api/v1/orders/" + orderId), student, null, 200).at("/data");
    }

    private long itemId(JsonNode order, Course course) {
        for (JsonNode item : order.at("/items")) {
            if (item.at("/courseId").asLong() == course.getId()) {
                return item.at("/id").asLong();
            }
        }
        throw new AssertionError("Course is not in the order");
    }

    private void openLesson(Course course, int index, int expectedStatus) throws Exception {
        call(get("/api/v1/lessons/" + lessons(course).get(index).getId()), student, null, expectedStatus);
    }

    private List<Lesson> lessons(Course course) {
        return lessonRepository.findPublishedLessonsByCourseId(course.getId());
    }

    private OrderStatus statusOf(long orderId) {
        return orderRepository.findById(orderId).orElseThrow().getStatus();
    }

    private Enrollment enrollment(Course course) {
        return enrollmentRepository.findByUserIdAndCourseId(student.getId(), course.getId()).orElseThrow();
    }

    private BigDecimal revenue() throws Exception {
        return admin(get("/api/v1/admin/revenue"), null, 200).at("/data/totalRevenue").decimalValue();
    }

    private JsonNode admin(MockHttpServletRequestBuilder request, Object body, int expectedStatus) throws Exception {
        return call(request, admin, body, expectedStatus);
    }

    private JsonNode admin(MockHttpServletRequestBuilder request, User user, Object body, int expectedStatus)
            throws Exception {
        return call(request, user, body, expectedStatus);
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

    private Course createCourse(String title, String price, int lessonCount) {
        Course course = courseRepository.save(Course.builder()
                .instructor(instructor).title(title).slug(title.toLowerCase() + "-" + System.nanoTime())
                .level(CourseLevel.BEGINNER).language("vi").price(new BigDecimal(price)).currency("VND")
                .status(CourseStatus.PUBLISHED).avgRating(BigDecimal.ZERO).publishedAt(LocalDateTime.now())
                .build());
        Section section = sectionRepository.save(Section.builder()
                .course(course).title("Section").orderIndex(0).published(true).build());
        for (int i = 0; i < lessonCount; i++) {
            lessonRepository.save(Lesson.builder().section(section).title("Lesson " + i).slug("lesson-" + i)
                    .type(LessonType.TEXT).content("Text").orderIndex(i).published(true).build());
        }
        return course;
    }

    private User createUser(String email, RoleName role) {
        return InstructorFixtures.approveIfInstructor(instructorProfileRepository, userRepository.save(User.builder()
                .email(email).passwordHash("x").fullName("User").status(UserStatus.ACTIVE).emailVerified(true)
                .roles(new HashSet<>(Set.of(roleRepository.findByName(role).orElseThrow()))).build()));
    }
}
