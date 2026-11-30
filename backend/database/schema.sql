-- =========================================================================
-- REC REWA DIGITAL NOTICE BOARD - MYSQL DATABASE SCHEMA
-- Institute: Rewa Engineering College, Rewa (M.P.)
-- Database: rec_rewa_notice_board
-- Role-Based Administration System: Principal (Super Admin) & Branch HODs
-- =========================================================================

CREATE DATABASE IF NOT EXISTS rec_rewa_notice_board;
USE rec_rewa_notice_board;

-- -------------------------------------------------------------------------
-- 1. Branches Table (Exactly 5 engineering branches)
-- -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS branches (
    id INT AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(20) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Seed the 5 initial approved college branches
INSERT INTO branches (id, code, name) VALUES
(1, 'CSE', 'Computer Science and Engineering'),
(2, 'EC', 'Electronics and Communication Engineering'),
(3, 'EE', 'Electrical Engineering'),
(4, 'CE', 'Civil Engineering'),
(5, 'ME', 'Mechanical Engineering')
ON DUPLICATE KEY UPDATE name=VALUES(name);

-- -------------------------------------------------------------------------
-- 2. Users Table (Principal and HOD Accounts)
-- -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('PRINCIPAL', 'HOD') NOT NULL,
    branch_id INT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    must_change_password TINYINT(1) NOT NULL DEFAULT 0,
    token_version INT NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT,
    INDEX idx_user_role (role),
    INDEX idx_user_branch (branch_id),
    INDEX idx_user_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- -------------------------------------------------------------------------
-- 3. Notices Table (College-wide and Branch-specific)
-- -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notices (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    category VARCHAR(50) NOT NULL,
    notice_date DATE NOT NULL,
    visibility_scope ENUM('COLLEGE_WIDE', 'BRANCH_SPECIFIC') NOT NULL DEFAULT 'COLLEGE_WIDE',
    branch_id INT NULL,
    document_key VARCHAR(255) NULL,
    document_name VARCHAR(255) NULL,
    document_path VARCHAR(2048) NULL,
    is_important TINYINT(1) NOT NULL DEFAULT 0,
    status ENUM('DRAFT', 'PENDING', 'PUBLISHED', 'REJECTED', 'UNPUBLISHED') NOT NULL DEFAULT 'DRAFT',
    rejection_reason TEXT NULL,
    created_by INT NULL,
    updated_by INT NULL,
    approved_by INT NULL,
    published_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_notice_visibility (visibility_scope),
    INDEX idx_notice_branch (branch_id),
    INDEX idx_notice_status (status),
    INDEX idx_notice_date (notice_date),
    INDEX idx_notice_category (category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- -------------------------------------------------------------------------
-- 4. Audit Logs Table (Security and Action Accountability)
-- -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NULL,
    user_name VARCHAR(100) NOT NULL,
    user_role VARCHAR(50) NOT NULL,
    action VARCHAR(100) NOT NULL,
    details TEXT NOT NULL,
    ip_address VARCHAR(50) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_audit_user (user_id),
    INDEX idx_audit_action (action),
    INDEX idx_audit_time (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- -------------------------------------------------------------------------
-- 5. System Settings Table
-- -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS settings (
    key_name VARCHAR(100) PRIMARY KEY,
    value_text VARCHAR(255) NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Default Settings: Principal Approval Workflow enabled by default
INSERT INTO settings (key_name, value_text) VALUES
('approval_workflow_enabled', 'true')
ON DUPLICATE KEY UPDATE value_text=VALUES(value_text);
