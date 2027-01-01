package com.example.skillora_platform.course.spec;

import java.util.Locale;

import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;

import org.springframework.data.jpa.domain.Specification;

import com.example.skillora_platform.course.entity.Category;
import com.example.skillora_platform.course.entity.Course;
import com.example.skillora_platform.course.entity.CourseLevel;
import com.example.skillora_platform.course.entity.CourseStatus;
import com.example.skillora_platform.user.entity.InstructorProfile;
import com.example.skillora_platform.user.entity.InstructorReviewStatus;
import com.example.skillora_platform.user.entity.RoleName;
import com.example.skillora_platform.user.entity.User;
import com.example.skillora_platform.user.entity.UserStatus;

public final class CourseSpecifications {

    private CourseSpecifications() {
    }

    /** Mirrors InstructorAccessService.canSell so the catalog does not list courses that cannot be bought. */
    private static Specification<Course> instructorCanSell() {
        return (root, query, criteriaBuilder) -> {
            Subquery<Long> approved = query.subquery(Long.class);
            Root<InstructorProfile> profile = approved.from(InstructorProfile.class);
            approved.select(profile.get("id")).where(
                    criteriaBuilder.equal(profile.get("user"), root.get("instructor")),
                    criteriaBuilder.equal(profile.get("reviewStatus"), InstructorReviewStatus.APPROVED));

            Subquery<Long> admin = query.subquery(Long.class);
            Root<User> owner = admin.from(User.class);
            admin.select(owner.get("id")).where(
                    criteriaBuilder.equal(owner, root.get("instructor")),
                    criteriaBuilder.equal(owner.join("roles").get("name"), RoleName.ADMIN));
            return criteriaBuilder.and(
                    criteriaBuilder.equal(root.get("instructor").get("status"), UserStatus.ACTIVE),
                    criteriaBuilder.isNull(root.get("instructor").get("deletedAt")),
                    criteriaBuilder.or(criteriaBuilder.exists(approved), criteriaBuilder.exists(admin)));
        };
    }

    public static Specification<Course> publicCatalog(String search, CourseLevel level, Integer categoryId) {
        Specification<Course> specification = published().and(notDeleted()).and(instructorCanSell());
        Specification<Course> searchSpecification = search(search);
        Specification<Course> levelSpecification = level(level);
        Specification<Course> categorySpecification = category(categoryId);
        if (searchSpecification != null) {
            specification = specification.and(searchSpecification);
        }
        if (levelSpecification != null) {
            specification = specification.and(levelSpecification);
        }
        if (categorySpecification != null) {
            specification = specification.and(categorySpecification);
        }
        return specification;
    }

    private static Specification<Course> published() {
        return (root, query, criteriaBuilder) -> criteriaBuilder.equal(root.get("status"), CourseStatus.PUBLISHED);
    }

    private static Specification<Course> notDeleted() {
        return (root, query, criteriaBuilder) -> criteriaBuilder.isNull(root.get("deletedAt"));
    }

    private static Specification<Course> search(String search) {
        if (search == null || search.isBlank()) {
            return null;
        }
        String pattern = "%" + search.trim().toLowerCase(Locale.ROOT) + "%";
        return (root, query, criteriaBuilder) -> criteriaBuilder.or(
                criteriaBuilder.like(criteriaBuilder.lower(root.get("title")), pattern),
                criteriaBuilder.like(criteriaBuilder.lower(root.get("subtitle")), pattern),
                criteriaBuilder.like(criteriaBuilder.lower(root.get("description")), pattern)
        );
    }

    private static Specification<Course> level(CourseLevel level) {
        if (level == null) {
            return null;
        }
        return (root, query, criteriaBuilder) -> criteriaBuilder.equal(root.get("level"), level);
    }

    private static Specification<Course> category(Integer categoryId) {
        if (categoryId == null) {
            return null;
        }
        return (root, query, criteriaBuilder) -> {
            if (query != null) {
                query.distinct(true);
            }
            Join<Course, Category> categories = root.join("categories");
            return criteriaBuilder.equal(categories.get("id"), categoryId);
        };
    }
}
