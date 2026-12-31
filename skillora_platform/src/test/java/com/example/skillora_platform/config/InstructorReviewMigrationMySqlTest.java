package com.example.skillora_platform.config;

import static org.assertj.core.api.Assertions.assertThat;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.containers.MySQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/** Upgrades a V6 database holding real rows, because the clean-schema test cannot see backfill mistakes. */
@Testcontainers(disabledWithoutDocker = true)
class InstructorReviewMigrationMySqlTest {

    @Container
    static final MySQLContainer<?> MYSQL = new MySQLContainer<>("mysql:8.4").withDatabaseName("Skillora");

    @Test
    void shouldApproveOnlyInstructorsWhoWereVerifiedOrAlreadyPublished() {
        var dataSource = new DriverManagerDataSource(MYSQL.getJdbcUrl(), MYSQL.getUsername(), MYSQL.getPassword());
        Flyway.configure().dataSource(dataSource).target("6").load().migrate();
        JdbcTemplate jdbc = new JdbcTemplate(dataSource);
        jdbc.update("insert ignore into roles (name) values ('ADMIN'), ('INSTRUCTOR'), ('STUDENT')");
        user(jdbc, 101, "INSTRUCTOR");
        user(jdbc, 102, "INSTRUCTOR");
        user(jdbc, 103, "INSTRUCTOR");
        user(jdbc, 104, "INSTRUCTOR");
        user(jdbc, 105, "ADMIN");
        user(jdbc, 106, "STUDENT");
        jdbc.update("insert into instructor_profiles (user_id, verified) values (101, true), (102, false), (103, false)");
        course(jdbc, 102, "PUBLISHED");
        course(jdbc, 103, "DRAFT");
        course(jdbc, 105, "PUBLISHED");

        Flyway.configure().dataSource(dataSource).load().migrate();

        assertThat(jdbc.queryForList(
                "select concat(user_id, ':', review_status, ':', verified) from instructor_profiles order by user_id",
                String.class))
                .containsExactly("101:APPROVED:1", "102:APPROVED:1", "103:PENDING:0", "104:PENDING:0");
        assertThat(jdbc.queryForObject("select count(*) from instructor_profiles where submitted_at is null",
                Integer.class)).isZero();
    }

    private void user(JdbcTemplate jdbc, long id, String role) {
        jdbc.update("insert into users (id, email, password_hash, full_name) values (?, ?, 'x', 'User')",
                id, id + "@example.com");
        jdbc.update("insert into user_roles (user_id, role_id) select ?, id from roles where name = ?", id, role);
    }

    private void course(JdbcTemplate jdbc, long instructorId, String status) {
        jdbc.update("insert into courses (instructor_id, title, slug, status) values (?, 'Course', ?, ?)",
                instructorId, "course-" + instructorId, status);
    }
}
