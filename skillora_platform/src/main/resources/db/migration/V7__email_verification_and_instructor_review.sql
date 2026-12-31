CREATE TABLE email_verification_tokens (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    token_hash VARCHAR(64) NOT NULL,
    expires_at DATETIME(6) NOT NULL,
    used_at DATETIME(6) NULL,
    created_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_email_verification_tokens_hash UNIQUE (token_hash),
    CONSTRAINT fk_email_verification_tokens_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_email_verification_tokens_user (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE instructor_profiles
    ADD COLUMN review_status VARCHAR(30) NOT NULL DEFAULT 'PENDING' COMMENT 'PENDING | APPROVED | REJECTED | SUSPENDED',
    ADD COLUMN review_reason VARCHAR(1000) NULL,
    ADD COLUMN submitted_at DATETIME(6) NULL,
    ADD COLUMN reviewed_at DATETIME(6) NULL,
    ADD COLUMN reviewed_by_id BIGINT NULL,
    ADD CONSTRAINT fk_instructor_profiles_reviewer FOREIGN KEY (reviewed_by_id) REFERENCES users(id) ON DELETE SET NULL,
    ADD INDEX idx_instructor_profiles_review (review_status, submitted_at);

-- Every non-admin instructor or course owner needs a row so an admin can review them.
INSERT INTO instructor_profiles (user_id)
SELECT u.id
FROM users u
WHERE NOT EXISTS (SELECT 1 FROM instructor_profiles ip WHERE ip.user_id = u.id)
  AND NOT EXISTS (
      SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id
      WHERE ur.user_id = u.id AND r.name = 'ADMIN')
  AND (EXISTS (
          SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id
          WHERE ur.user_id = u.id AND r.name = 'INSTRUCTOR')
       OR EXISTS (SELECT 1 FROM courses c WHERE c.instructor_id = u.id));

UPDATE instructor_profiles SET submitted_at = created_at;

-- Keep running sales alive: an admin has already approved a course from these instructors.
UPDATE instructor_profiles ip
SET ip.review_status = 'APPROVED', ip.verified = TRUE, ip.reviewed_at = CURRENT_TIMESTAMP(6)
WHERE ip.verified = TRUE
   OR EXISTS (
       SELECT 1 FROM courses c
       WHERE c.instructor_id = ip.user_id
         AND (c.status = 'PUBLISHED' OR c.published_at IS NOT NULL));
