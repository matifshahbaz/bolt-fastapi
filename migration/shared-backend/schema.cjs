'use strict';

// For a newly provisioned, empty migration database only. Existing production
// data requires a separately reviewed migration and backup.
const mysqlSchema = [
  `CREATE TABLE IF NOT EXISTS shama_users (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(255) NOT NULL,
    password_hash TEXT NOT NULL,
    mobile_number VARCHAR(30),
    age INT,
    location VARCHAR(120),
    is_admin BOOLEAN NOT NULL DEFAULT FALSE,
    created_at DATETIME(3) NOT NULL,
    UNIQUE KEY uq_shama_users_email (email)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS shama_password_reset_tokens (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    token_hash CHAR(64) NOT NULL,
    expires_at DATETIME(3) NOT NULL,
    used_at DATETIME(3),
    created_at DATETIME(3) NOT NULL,
    UNIQUE KEY uq_shama_reset_hash (token_hash),
    KEY idx_shama_reset_user (user_id),
    CONSTRAINT fk_shama_reset_user FOREIGN KEY (user_id)
      REFERENCES shama_users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS shama_auth_limits (
    key_hash CHAR(64) NOT NULL PRIMARY KEY,
    hits INT NOT NULL,
    window_start DATETIME(3) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS shama_contact_messages (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    submission_id CHAR(36) NOT NULL,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    received_at DATETIME(3) NOT NULL,
    UNIQUE KEY uq_shama_contact_submission (submission_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS shama_enrollments (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    course_id VARCHAR(255) NOT NULL,
    status VARCHAR(50) NOT NULL,
    price_paid VARCHAR(50) NOT NULL,
    enrolled_at DATETIME(3) NOT NULL,
    last_accessed_at DATETIME(3),
    UNIQUE KEY uq_shama_enrollment (user_id, course_id),
    CONSTRAINT fk_shama_enrollment_user FOREIGN KEY (user_id)
      REFERENCES shama_users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS shama_lesson_progress (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    course_id VARCHAR(255) NOT NULL,
    module_id VARCHAR(255) NOT NULL,
    lesson_index INT NOT NULL,
    lesson_title VARCHAR(255) NOT NULL,
    completed BOOLEAN NOT NULL DEFAULT FALSE,
    completed_at DATETIME(3),
    UNIQUE KEY uq_shama_lesson (user_id, course_id, module_id, lesson_index),
    CONSTRAINT fk_shama_lesson_user FOREIGN KEY (user_id)
      REFERENCES shama_users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS shama_payment_submissions (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    course_id VARCHAR(255) NOT NULL,
    payment_method VARCHAR(30) NOT NULL,
    amount VARCHAR(50) NOT NULL,
    sender_account VARCHAR(120),
    transaction_reference VARCHAR(120),
    proof_filename VARCHAR(255) NOT NULL,
    proof_content_type VARCHAR(50) NOT NULL,
    proof_data MEDIUMBLOB NOT NULL,
    status VARCHAR(30) NOT NULL,
    review_note TEXT,
    reviewed_by BIGINT UNSIGNED,
    submitted_at DATETIME(3) NOT NULL,
    reviewed_at DATETIME(3),
    KEY idx_shama_payment_user_course (user_id, course_id),
    KEY idx_shama_payment_status (status),
    CONSTRAINT fk_shama_payment_user FOREIGN KEY (user_id)
      REFERENCES shama_users(id) ON DELETE CASCADE,
    CONSTRAINT fk_shama_payment_reviewer FOREIGN KEY (reviewed_by)
      REFERENCES shama_users(id) ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
];

const sqliteSchema = [
  `CREATE TABLE shama_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT, full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE, password_hash TEXT NOT NULL,
    mobile_number TEXT, age INTEGER, location TEXT, is_admin INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL)`,
  `CREATE TABLE shama_password_reset_tokens (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL,
    token_hash TEXT NOT NULL UNIQUE, expires_at TEXT NOT NULL, used_at TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY(user_id) REFERENCES shama_users(id) ON DELETE CASCADE)`,
  `CREATE TABLE shama_auth_limits (
    key_hash TEXT NOT NULL PRIMARY KEY, hits INTEGER NOT NULL, window_start TEXT NOT NULL)`,
  `CREATE TABLE shama_contact_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT, submission_id TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL, email TEXT NOT NULL, message TEXT NOT NULL,
    received_at TEXT NOT NULL)`,
  `CREATE TABLE shama_enrollments (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL,
    course_id TEXT NOT NULL, status TEXT NOT NULL, price_paid TEXT NOT NULL,
    enrolled_at TEXT NOT NULL, last_accessed_at TEXT,
    UNIQUE(user_id, course_id),
    FOREIGN KEY(user_id) REFERENCES shama_users(id) ON DELETE CASCADE)`,
  `CREATE TABLE shama_lesson_progress (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL,
    course_id TEXT NOT NULL, module_id TEXT NOT NULL, lesson_index INTEGER NOT NULL,
    lesson_title TEXT NOT NULL, completed INTEGER NOT NULL DEFAULT 0, completed_at TEXT,
    UNIQUE(user_id, course_id, module_id, lesson_index),
    FOREIGN KEY(user_id) REFERENCES shama_users(id) ON DELETE CASCADE)`,
  `CREATE TABLE shama_payment_submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL,
    course_id TEXT NOT NULL, payment_method TEXT NOT NULL, amount TEXT NOT NULL,
    sender_account TEXT, transaction_reference TEXT, proof_filename TEXT NOT NULL,
    proof_content_type TEXT NOT NULL, proof_data BLOB NOT NULL, status TEXT NOT NULL,
    review_note TEXT, reviewed_by INTEGER, submitted_at TEXT NOT NULL, reviewed_at TEXT,
    FOREIGN KEY(user_id) REFERENCES shama_users(id) ON DELETE CASCADE,
    FOREIGN KEY(reviewed_by) REFERENCES shama_users(id) ON DELETE SET NULL)`,
];

module.exports = { mysqlSchema, sqliteSchema };
