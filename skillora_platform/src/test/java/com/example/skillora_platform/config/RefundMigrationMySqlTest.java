package com.example.skillora_platform.config;

import static org.assertj.core.api.Assertions.assertThat;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.containers.MySQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/** Upgrades a V9 database holding flagged orders, because their money must not be lost by the new queue. */
@Testcontainers(disabledWithoutDocker = true)
class RefundMigrationMySqlTest {

    @Container
    static final MySQLContainer<?> MYSQL = new MySQLContainer<>("mysql:8.4").withDatabaseName("Skillora");

    @Test
    void shouldOweEveryCaptureExceptTheOneThatPaidTheOrder() {
        var dataSource = new DriverManagerDataSource(MYSQL.getJdbcUrl(), MYSQL.getUsername(), MYSQL.getPassword());
        Flyway.configure().dataSource(dataSource).target("9").load().migrate();
        JdbcTemplate jdbc = new JdbcTemplate(dataSource);
        jdbc.update("insert into users (id, email, password_hash, full_name) values (1, 'a@example.com', 'x', 'A')");
        order(jdbc, 10, "PAID", "KEEP", "DUPLICATE_PAYMENT");
        order(jdbc, 11, "CANCELLED", null, "PAID_AFTER_CLOSED");
        order(jdbc, 12, "PAID", "NORMAL", null);
        transaction(jdbc, 100, 10, "SUCCESS", "KEEP");
        transaction(jdbc, 101, 10, "SUCCESS", "EXTRA");
        transaction(jdbc, 102, 10, "FAILED", "FAILED");
        transaction(jdbc, 103, 11, "SUCCESS", null);
        transaction(jdbc, 104, 12, "SUCCESS", "NORMAL");

        Flyway.configure().dataSource(dataSource).load().migrate();

        assertThat(jdbc.queryForList(
                "select concat(order_id, ':', active_key, ':', reason, ':', status) from refunds order by id",
                String.class))
                .containsExactlyInAnyOrder("10:TX-101:DUPLICATE_PAYMENT:APPROVED",
                        "11:TX-103:PAID_AFTER_CLOSED:APPROVED");
    }

    private void order(JdbcTemplate jdbc, long id, String status, String transactionId, String review) {
        jdbc.update("insert into orders (id, user_id, total_amount, status, payment_gateway, gateway_transaction_id,"
                + " payment_review_reason) values (?, 1, 1000, ?, 'VNPAY', ?, ?)", id, status, transactionId, review);
    }

    private void transaction(JdbcTemplate jdbc, long id, long orderId, String status, String transactionId) {
        jdbc.update("insert into payment_transactions (id, order_id, gateway, amount, status, gateway_transaction_id)"
                + " values (?, ?, 'VNPAY', 1000, ?, ?)", id, orderId, status, transactionId);
    }
}
