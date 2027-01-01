package com.example.skillora_platform.payout.repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import jakarta.persistence.LockModeType;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.example.skillora_platform.payout.entity.InstructorPayout;
import com.example.skillora_platform.payout.entity.PayoutStatus;

public interface InstructorPayoutRepository extends JpaRepository<InstructorPayout, Long> {

    record StatusTotal(String currency, PayoutStatus status, BigDecimal amount) {
    }

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<InstructorPayout> findWithLockById(Long id);

    @EntityGraph(attributePaths = "instructor")
    Page<InstructorPayout> findByStatus(PayoutStatus status, Pageable pageable);

    Page<InstructorPayout> findByInstructorIdOrderByIdDesc(Long instructorId, Pageable pageable);

    /** Every instructor when {@code instructorId} is null. */
    @Query("""
            SELECT new com.example.skillora_platform.payout.repository.InstructorPayoutRepository$StatusTotal(
                p.currency, p.status, SUM(p.amount))
            FROM InstructorPayout p
            WHERE :instructorId IS NULL OR p.instructor.id = :instructorId
            GROUP BY p.currency, p.status
            """)
    List<StatusTotal> sumByStatus(@Param("instructorId") Long instructorId);
}
