package com.example.skillora_platform.user.entity;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import com.example.skillora_platform.common.BaseEntity;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "instructor_profiles")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InstructorProfile extends BaseEntity {

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;

    @Column(name = "title", length = 200)
    private String title;

    @Column(name = "expertise", length = 500)
    private String expertise;

    @Column(name = "intro_video_url", length = 1000)
    private String introVideoUrl;

    /** Bank or wallet name. */
    @Column(name = "payout_method", length = 100)
    private String payoutMethod;

    @Column(name = "payout_account")
    private String payoutAccount;

    @Column(name = "payout_account_holder", length = 150)
    private String payoutAccountHolder;

    @Column(name = "payout_account_updated_at")
    private LocalDateTime payoutAccountUpdatedAt;

    /** True only while reviewStatus is APPROVED; kept for the existing public API and column. */
    @Column(name = "verified", nullable = false)
    private boolean verified;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "review_status", nullable = false, length = 30)
    private InstructorReviewStatus reviewStatus = InstructorReviewStatus.PENDING;

    @Column(name = "review_reason", length = 1000)
    private String reviewReason;

    @Column(name = "submitted_at")
    private LocalDateTime submittedAt;

    @Column(name = "reviewed_at")
    private LocalDateTime reviewedAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reviewed_by_id")
    private User reviewedBy;
}
