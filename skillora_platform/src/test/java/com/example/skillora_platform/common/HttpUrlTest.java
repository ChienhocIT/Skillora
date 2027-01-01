package com.example.skillora_platform.common;

import java.util.List;

import jakarta.validation.Validation;
import jakarta.validation.Validator;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

import com.example.skillora_platform.assignment.dto.AssignmentSubmitRequest;
import com.example.skillora_platform.course.dto.CategoryCreateRequest;
import com.example.skillora_platform.course.dto.CategoryUpdateRequest;
import com.example.skillora_platform.course.dto.CourseCreateRequest;
import com.example.skillora_platform.course.dto.CourseUpdateRequest;
import com.example.skillora_platform.course.dto.CourseVersionUpdateRequest;
import com.example.skillora_platform.course.dto.LessonResourceCreateRequest;
import com.example.skillora_platform.course.dto.LessonResourceUpdateRequest;
import com.example.skillora_platform.user.dto.ProfileUpdateRequest;

import static org.assertj.core.api.Assertions.assertThat;

class HttpUrlTest {

    private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", " ", "https://example.com", "HTTP://example.com/a?b=c#d", " https://example.com/x "})
    void shouldAcceptWebLinksAndNoLink(String link) {
        assertThat(messages(link)).isEmpty();
    }

    @ParameterizedTest
    @ValueSource(strings = {"example.com", "javascript:alert(1)", "javascript://example.com/%0aalert(1)",
            "data:text/html,x", "ftp://example.com", "https://", "https:///path", "https://a b", "//example.com",
            "x https://example.com"})
    void shouldRefuseAnythingElse(String link) {
        assertThat(messages(link)).containsExactly("File URL must start with http:// or https://");
    }

    @Test
    void shouldGuardEveryLinkPeopleCanSend() {
        assertGuarded(LessonResourceCreateRequest.class, "fileUrl");
        assertGuarded(LessonResourceUpdateRequest.class, "fileUrl");
        assertGuarded(CourseCreateRequest.class, "thumbnailUrl", "previewVideoUrl");
        assertGuarded(CourseUpdateRequest.class, "thumbnailUrl", "previewVideoUrl");
        assertGuarded(CourseVersionUpdateRequest.class, "thumbnailUrl");
        assertGuarded(CategoryCreateRequest.class, "iconUrl");
        assertGuarded(CategoryUpdateRequest.class, "iconUrl");
        assertGuarded(ProfileUpdateRequest.class, "avatarUrl", "website");
    }

    private void assertGuarded(Class<?> request, String... fields) {
        for (String field : fields) {
            assertThat(validator.validateValue(request, field, "javascript:alert(1)"))
                    .as("%s.%s", request.getSimpleName(), field).isNotEmpty();
        }
    }

    private List<String> messages(String link) {
        AssignmentSubmitRequest request = new AssignmentSubmitRequest();
        request.setFileUrl(link);
        return validator.validate(request).stream().map(violation -> violation.getMessage()).toList();
    }
}
