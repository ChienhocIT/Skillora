package com.example.skillora_platform.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.Set;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import com.example.skillora_platform.admin.repository.AuditLogRepository;
import com.example.skillora_platform.commerce.entity.Order;
import com.example.skillora_platform.commerce.repository.CartItemRepository;
import com.example.skillora_platform.commerce.repository.CartRepository;
import com.example.skillora_platform.commerce.repository.OrderRepository;
import com.example.skillora_platform.commerce.repository.PaymentTransactionRepository;
import com.example.skillora_platform.course.entity.Course;
import com.example.skillora_platform.course.entity.CourseLevel;
import com.example.skillora_platform.course.entity.CourseStatus;
import com.example.skillora_platform.course.entity.Lesson;
import com.example.skillora_platform.course.entity.LessonType;
import com.example.skillora_platform.course.entity.Section;
import com.example.skillora_platform.course.repository.CourseRepository;
import com.example.skillora_platform.course.repository.LessonRepository;
import com.example.skillora_platform.course.repository.SectionRepository;
import com.example.skillora_platform.course.repository.CourseVersionRepository;
import com.example.skillora_platform.enrollment.repository.EnrollmentRepository;
import com.example.skillora_platform.notification.entity.NotificationType;
import com.example.skillora_platform.notification.repository.NotificationRepository;
import com.example.skillora_platform.payout.repository.RevenueEntryRepository;
import com.example.skillora_platform.user.entity.InstructorProfile;
import com.example.skillora_platform.user.entity.InstructorReviewStatus;
import com.example.skillora_platform.user.entity.Role;
import com.example.skillora_platform.user.entity.RoleName;
import com.example.skillora_platform.user.entity.User;
import com.example.skillora_platform.user.entity.UserStatus;
import com.example.skillora_platform.user.repository.InstructorProfileRepository;
import com.example.skillora_platform.user.repository.RoleRepository;
import com.example.skillora_platform.user.repository.UserRepository;
import com.example.skillora_platform.user.service.JwtService;

@SpringBootTest(properties = {
        "skillora.payment.vnpay.tmn-code=TEST",
        "skillora.payment.vnpay.hash-secret=test-secret"
})
@AutoConfigureMockMvc
@ActiveProfiles("test")
class InstructorReviewIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private JwtService jwtService;
    @Autowired private RoleRepository roleRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private InstructorProfileRepository instructorProfileRepository;
    @Autowired private CourseRepository courseRepository;
    @Autowired private CourseVersionRepository courseVersionRepository;
    @Autowired private CartRepository cartRepository;
    @Autowired private CartItemRepository cartItemRepository;
    @Autowired private OrderRepository orderRepository;
    @Autowired private RevenueEntryRepository revenueEntryRepository;
    @Autowired private PaymentTransactionRepository paymentTransactionRepository;
    @Autowired private EnrollmentRepository enrollmentRepository;
    @Autowired private SectionRepository sectionRepository;
    @Autowired private LessonRepository lessonRepository;
    @Autowired private NotificationRepository notificationRepository;
    @Autowired private AuditLogRepository auditLogRepository;

    private User admin;
    private User instructor;
    private User student;

    @BeforeEach
    void setUp() {
        cleanDatabase();
        admin = createUser("review.admin@example.com", RoleName.ADMIN, true);
        instructor = createUser("review.instructor@example.com", RoleName.INSTRUCTOR, true);
        student = createUser("review.student@example.com", RoleName.STUDENT, true);
        instructorProfileRepository.save(InstructorProfile.builder()
                .user(instructor).title("Java").submittedAt(LocalDateTime.now()).build());
    }

    @AfterEach
    void cleanDatabase() {
        notificationRepository.deleteAll();
        auditLogRepository.deleteAll();
        enrollmentRepository.deleteAll();
        paymentTransactionRepository.deleteAll();
        revenueEntryRepository.deleteAll();
        orderRepository.deleteAll();
        cartItemRepository.deleteAll();
        cartRepository.deleteAll();
        courseVersionRepository.deleteAll();
        lessonRepository.deleteAll();
        sectionRepository.deleteAll();
        courseRepository.deleteAll();
        instructorProfileRepository.deleteAll();
        userRepository.deleteAll();
    }

    @Test
    void pendingInstructorCanDraftButNotSubmitUntilApproved() throws Exception {
        call(instructor, HttpMethod.POST, "/api/v1/courses", "{\"title\":\"Draft while pending\"}")
                .andExpect(status().isCreated());
        Course draft = courseRepository.findAll().get(0);
        addLesson(draft);

        call(instructor, HttpMethod.PATCH, "/api/v1/courses/" + draft.getId() + "/publish", null)
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message", containsString("approved by an admin")));

        approve().andExpect(status().isOk()).andExpect(jsonPath("$.data.status").value("APPROVED"));
        call(instructor, HttpMethod.PATCH, "/api/v1/courses/" + draft.getId() + "/publish", null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("REVIEWING"));

        mockMvc.perform(get("/api/v1/instructors/" + instructor.getId()))
                .andExpect(jsonPath("$.data.verified").value(true));
        assertThat(auditLogRepository.findAll()).anyMatch(log -> log.getAction().equals("APPROVE_INSTRUCTOR"));
        assertThat(notificationRepository.findAll())
                .anyMatch(item -> item.getType() == NotificationType.INSTRUCTOR_APPROVED);
    }

    @Test
    void unverifiedEmailBlocksApprovalAndSubmission() throws Exception {
        instructor.setEmailVerified(false);
        userRepository.save(instructor);
        approve().andExpect(status().isConflict());

        // An instructor approved before email verification existed still has to verify before the next submission.
        setStatus(InstructorReviewStatus.APPROVED);
        Course draft = createCourse(instructor, CourseStatus.DRAFT, BigDecimal.ZERO);
        call(instructor, HttpMethod.PATCH, "/api/v1/courses/" + draft.getId() + "/publish", null)
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message", containsString("verify their email")));
    }

    @Test
    void adminCannotPublishCourseOrVersionOfUnapprovedInstructor() throws Exception {
        Course reviewing = createCourse(instructor, CourseStatus.REVIEWING, BigDecimal.ZERO);
        call(admin, HttpMethod.PATCH, "/api/v1/admin/courses/" + reviewing.getId() + "/approve", null)
                .andExpect(status().isForbidden());

        setStatus(InstructorReviewStatus.APPROVED);
        Course published = createCourse(instructor, CourseStatus.PUBLISHED, BigDecimal.ZERO);
        String versions = "/api/v1/courses/" + published.getId() + "/versions";
        call(instructor, HttpMethod.POST, versions, null).andExpect(status().isCreated());
        Long versionId = courseVersionRepository.findAll().get(0).getId();
        setStatus(InstructorReviewStatus.SUSPENDED);
        call(instructor, HttpMethod.PATCH, versions + "/" + versionId + "/submit", null)
                .andExpect(status().isForbidden());

        setStatus(InstructorReviewStatus.APPROVED);
        call(instructor, HttpMethod.PATCH, versions + "/" + versionId + "/submit", null).andExpect(status().isOk());
        setStatus(InstructorReviewStatus.SUSPENDED);
        call(admin, HttpMethod.PATCH, "/api/v1/admin" + versions.substring("/api/v1".length())
                + "/" + versionId + "/approve", null).andExpect(status().isForbidden());
    }

    @Test
    void suspensionStopsNewSalesButKeepsExistingEnrollment() throws Exception {
        approve().andExpect(status().isOk());
        Course paid = createCourse(instructor, CourseStatus.PUBLISHED, new BigDecimal("100000"));
        Course free = createCourse(instructor, CourseStatus.PUBLISHED, BigDecimal.ZERO);
        Course other = createCourse(instructor, CourseStatus.PUBLISHED, new BigDecimal("50000"));
        call(student, HttpMethod.POST, "/api/v1/courses/" + free.getId() + "/enroll", null)
                .andExpect(status().isCreated());
        catalogSize(3);
        call(student, HttpMethod.POST, "/api/v1/cart/" + other.getId(), null).andExpect(status().is2xxSuccessful());
        call(student, HttpMethod.POST, "/api/v1/orders/checkout", "{}").andExpect(status().is2xxSuccessful());
        Order pendingOrder = orderRepository.findAll().get(0);
        call(student, HttpMethod.POST, "/api/v1/cart/" + paid.getId(), null).andExpect(status().is2xxSuccessful());

        decide("suspend").andExpect(status().isOk()).andExpect(jsonPath("$.data.status").value("SUSPENDED"));

        catalogSize(0);
        call(student, HttpMethod.POST, "/api/v1/orders/checkout", "{}").andExpect(status().isBadRequest());
        call(student, HttpMethod.POST, "/api/v1/payments/vnpay/create", "{\"orderId\":" + pendingOrder.getId() + "}")
                .andExpect(status().isConflict());
        User newStudent = createUser("review.new@example.com", RoleName.STUDENT, true);
        call(newStudent, HttpMethod.POST, "/api/v1/cart/" + paid.getId(), null).andExpect(status().isBadRequest());
        call(newStudent, HttpMethod.POST, "/api/v1/courses/" + free.getId() + "/enroll", null)
                .andExpect(status().isBadRequest());
        Long enrollmentId = enrollmentRepository.findAll().get(0).getId();
        call(student, HttpMethod.GET, "/api/v1/enrollments/" + enrollmentId + "/progress", null)
                .andExpect(status().isOk());

        approve().andExpect(status().isOk());
        catalogSize(3);

        setAccountStatus("BANNED");
        catalogSize(0);
        call(newStudent, HttpMethod.POST, "/api/v1/cart/" + paid.getId(), null).andExpect(status().isBadRequest());
        call(student, HttpMethod.POST, "/api/v1/payments/vnpay/create", "{\"orderId\":" + pendingOrder.getId() + "}")
                .andExpect(status().isConflict());
        setAccountStatus("ACTIVE");
        catalogSize(3);

        call(student, HttpMethod.POST, "/api/v1/payments/vnpay/create", "{\"orderId\":" + pendingOrder.getId() + "}")
                .andExpect(status().is2xxSuccessful());
    }

    @Test
    void rejectedInstructorSeesReasonAndCanResubmit() throws Exception {
        String application = "/api/v1/instructors/me/application";
        String update = "{\"title\":\"Senior Java\",\"expertise\":\"Spring\"}";
        call(admin, HttpMethod.PATCH, "/api/v1/admin/instructors/" + instructor.getId() + "/reject", "{\"reason\":\" \"}")
                .andExpect(status().isBadRequest());
        decide("reject").andExpect(status().isOk());

        call(instructor, HttpMethod.GET, application, null)
                .andExpect(jsonPath("$.data.status").value("REJECTED"))
                .andExpect(jsonPath("$.data.reviewReason").value("Needs \"proof\""));
        call(instructor, HttpMethod.PUT, application, update)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PENDING"))
                .andExpect(jsonPath("$.data.reviewReason").doesNotExist());
        call(admin, HttpMethod.GET, "/api/v1/admin/instructors", null)
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].title").value("Senior Java"));

        decide("suspend").andExpect(status().isConflict());
        approve().andExpect(status().isOk());
        approve().andExpect(status().isConflict());
        call(instructor, HttpMethod.PUT, application, update).andExpect(status().isConflict());
    }

    @Test
    void reviewEndpointsAreLimitedByRole() throws Exception {
        for (User user : new User[] {instructor, student}) {
            call(user, HttpMethod.GET, "/api/v1/admin/instructors", null).andExpect(status().isForbidden());
            call(user, HttpMethod.PATCH, "/api/v1/admin/instructors/" + instructor.getId() + "/approve", null)
                    .andExpect(status().isForbidden());
        }
        call(student, HttpMethod.GET, "/api/v1/instructors/me/application", null).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/instructors/me/application")).andExpect(status().isUnauthorized());
    }

    @Test
    void adminOwnedCoursesNeedNoInstructorReview() throws Exception {
        Course draft = createCourse(admin, CourseStatus.DRAFT, BigDecimal.ZERO);
        addLesson(draft);
        call(admin, HttpMethod.PATCH, "/api/v1/courses/" + draft.getId() + "/publish", null).andExpect(status().isOk());
        call(admin, HttpMethod.PATCH, "/api/v1/admin/courses/" + draft.getId() + "/approve", null)
                .andExpect(status().isOk());
        catalogSize(1);
    }

    private ResultActions approve() throws Exception {
        return call(admin, HttpMethod.PATCH, "/api/v1/admin/instructors/" + instructor.getId() + "/approve", null);
    }

    private ResultActions decide(String action) throws Exception {
        return call(admin, HttpMethod.PATCH, "/api/v1/admin/instructors/" + instructor.getId() + "/" + action,
                "{\"reason\":\"Needs \\\"proof\\\"\"}");
    }

    private void setAccountStatus(String status) throws Exception {
        call(admin, HttpMethod.PATCH, "/api/v1/admin/users/" + instructor.getId() + "/status",
                "{\"status\":\"" + status + "\"}").andExpect(status().isOk());
    }

    private void catalogSize(int expected) throws Exception {
        mockMvc.perform(get("/api/v1/courses")).andExpect(jsonPath("$.data.totalElements").value(expected));
    }

    private ResultActions call(User user, HttpMethod method, String path, String json) throws Exception {
        var builder = request(method, path).header("Authorization", "Bearer " + jwtService.generateAccessToken(user));
        return mockMvc.perform(json == null ? builder : builder.contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private void setStatus(InstructorReviewStatus status) {
        InstructorProfile profile = instructorProfileRepository.findByUserId(instructor.getId()).orElseThrow();
        profile.setReviewStatus(status);
        instructorProfileRepository.save(profile);
    }

    private Course createCourse(User owner, CourseStatus status, BigDecimal price) {
        String title = "Course " + courseRepository.count();
        return courseRepository.save(Course.builder()
                .instructor(owner).title(title).slug(title.toLowerCase().replace(' ', '-'))
                .level(CourseLevel.BEGINNER).language("vi").price(price).currency("VND").status(status)
                .totalLessons(0).totalDurationSeconds(0).totalEnrollments(0)
                .avgRating(BigDecimal.ZERO).totalReviews(0)
                .build());
    }

    private void addLesson(Course course) {
        Section section = sectionRepository.save(Section.builder().course(course).title("Module").published(true).build());
        lessonRepository.save(Lesson.builder().section(section).title("Intro").slug("intro").type(LessonType.TEXT)
                .published(true).build());
    }

    private User createUser(String email, RoleName roleName, boolean emailVerified) {
        Role role = roleRepository.findByName(roleName).orElseThrow();
        return userRepository.save(User.builder()
                .email(email).passwordHash("unused").fullName(roleName.name()).status(UserStatus.ACTIVE)
                .emailVerified(emailVerified).roles(new HashSet<>(Set.of(role)))
                .build());
    }
}
