package com.example.skillora_platform.payout.entity;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import com.example.skillora_platform.common.BaseEntity;
import com.example.skillora_platform.user.entity.User;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** What one instructor is owed for one closed month: the sum of the ledger lines linked to it. */
@Entity
@Table(name = "instructor_payouts", uniqueConstraints = @UniqueConstraint(
        name = "uq_instructor_payouts_period", columnNames = {"instructor_id", "period_start", "currency"}))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InstructorPayout extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "instructor_id", nullable = false, updatable = false)
    private User instructor;

    @Column(name = "period_start", nullable = false, updatable = false)
    private LocalDate periodStart;

    @Column(name = "amount", nullable = false, updatable = false, precision = 15, scale = 2)
    private BigDecimal amount;

    @Column(name = "currency", nullable = false, updatable = false, length = 3)
    private String currency;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "status", nullable = false, length = 30)
    private PayoutStatus status;

    /** Copied on approval, so a later change of the profile cannot redirect money that is being sent. */
    @Column(name = "payee_bank", length = 100)
    private String payeeBank;

    @Column(name = "payee_account")
    private String payeeAccount;

    @Column(name = "payee_holder", length = 150)
    private String payeeHolder;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "approved_by_id")
    private User approvedBy;

    @Column(name = "approved_at")
    private LocalDateTime approvedAt;

    /** Why an approved payout went back to PENDING, such as a transfer the bank refused. */
    @Column(name = "returned_reason", length = 1000)
    private String returnedReason;

    @Column(name = "transfer_reference", length = 150)
    private String transferReference;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "paid_by_id")
    private User paidBy;

    @Column(name = "paid_at")
    private LocalDateTime paidAt;
}
