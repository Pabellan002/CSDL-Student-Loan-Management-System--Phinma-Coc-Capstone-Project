-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Sep 28, 2025 at 01:48 PM
-- Server version: 10.4.32-MariaDB
-- PHP Version: 8.2.12

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `db_csdl_student_loan`
--

-- --------------------------------------------------------

--
-- Table structure for table `tbl_csdl_account_security`
--

CREATE TABLE `tbl_csdl_account_security` (
  `security_id` int(11) NOT NULL,
  `security_employee_id` int(11) DEFAULT NULL,
  `security_student_id` int(11) DEFAULT NULL,
  `security_role_id` int(11) NOT NULL,
  `security_failed_login_attempts` int(11) DEFAULT 0,
  `security_account_locked_until` timestamp NULL DEFAULT NULL,
  `security_last_login_attempt` timestamp NULL DEFAULT NULL,
  `security_created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `security_updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ;

--
-- Dumping data for table `tbl_csdl_account_security`
--

INSERT INTO `tbl_csdl_account_security` (`security_id`, `security_employee_id`, `security_student_id`, `security_role_id`, `security_failed_login_attempts`, `security_account_locked_until`, `security_last_login_attempt`, `security_created_at`, `security_updated_at`) VALUES
(9, NULL, 9, 96, 0, NULL, '2025-09-26 18:27:34', '2025-08-31 18:05:25', '2025-09-26 18:27:34'),
(10, 1, NULL, 100, 0, NULL, '2025-09-26 20:00:28', '2025-09-02 19:03:39', '2025-09-26 20:00:28'),
(11, 3, NULL, 98, 0, NULL, '2025-09-04 06:23:04', '2025-09-04 05:18:27', '2025-09-04 06:23:04'),
(14, 14, NULL, 99, 1, NULL, '2025-09-12 19:13:33', '2025-09-12 19:08:48', '2025-09-12 19:13:33'),
(18, NULL, 14, 96, 0, NULL, '2025-09-25 06:13:54', '2025-09-22 19:41:58', '2025-09-25 06:13:54'),
(19, 16, NULL, 100, 1, NULL, '2025-09-25 06:56:24', '2025-09-25 06:54:03', '2025-09-25 06:56:24'),
(21, 4, NULL, 100, 0, NULL, '2025-09-25 08:05:43', '2025-09-25 08:05:43', '2025-09-25 08:05:43');

-- --------------------------------------------------------

--
-- Table structure for table `tbl_csdl_application_periods`
--

CREATE TABLE `tbl_csdl_application_periods` (
  `app_period_id` int(11) NOT NULL,
  `app_period_name` varchar(50) NOT NULL,
  `app_period_type` enum('periodic','block') NOT NULL DEFAULT 'periodic',
  `app_period_max_loan_amount` decimal(12,2) DEFAULT 3000.00,
  `app_period_is_active` tinyint(1) DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `tbl_csdl_application_periods`
--

INSERT INTO `tbl_csdl_application_periods` (`app_period_id`, `app_period_name`, `app_period_type`, `app_period_max_loan_amount`, `app_period_is_active`) VALUES
(1, 'Periodic 1', 'periodic', 3000.00, 1),
(2, 'Block 1', 'block', 3000.00, 1),
(3, 'Periodic 2', 'periodic', 3000.00, 1),
(4, 'Block 2', 'block', 3000.00, 1);

-- --------------------------------------------------------

--
-- Table structure for table `tbl_csdl_approval_statuses`
--

CREATE TABLE `tbl_csdl_approval_statuses` (
  `status_id` int(11) NOT NULL,
  `status_name` varchar(50) NOT NULL,
  `status_description` text DEFAULT NULL,
  `status_is_active` tinyint(1) DEFAULT 1,
  `status_created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `status_updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `tbl_csdl_approval_statuses`
--

INSERT INTO `tbl_csdl_approval_statuses` (`status_id`, `status_name`, `status_description`, `status_is_active`, `status_created_at`, `status_updated_at`) VALUES
(1, 'pending', 'Awaiting processing by responsible officer', 1, '2025-09-03 03:48:39', '2025-09-03 03:48:39'),
(2, 'approved', 'Approved successfully and ready for next step', 1, '2025-09-03 03:48:39', '2025-09-03 03:48:39'),
(3, 'declined', 'Application declined with reason provided', 1, '2025-09-03 03:48:39', '2025-09-03 03:48:39'),
(4, 'on_hold', 'Temporarily suspended pending additional information', 1, '2025-09-03 03:48:39', '2025-09-03 03:48:39'),
(5, 'returned', 'Returned to student for changes or corrections', 1, '2025-09-03 03:48:39', '2025-09-03 03:48:39'),
(6, 'cancelled', 'Application cancelled by student or system', 1, '2025-09-03 03:48:39', '2025-09-03 03:48:39'),
(7, 'expired', 'Application expired due to time limit', 1, '2025-09-03 03:48:39', '2025-09-03 03:48:39');

-- --------------------------------------------------------

--
-- Table structure for table `tbl_csdl_audit_log`
--

CREATE TABLE `tbl_csdl_audit_log` (
  `audit_log_id` int(11) NOT NULL,
  `audit_log_employee_id` int(11) DEFAULT NULL,
  `audit_log_student_id` int(11) DEFAULT NULL,
  `audit_log_action` varchar(100) NOT NULL,
  `audit_log_records` int(11) DEFAULT NULL,
  `audit_log_details` text DEFAULT NULL,
  `audit_log_ip_address` varchar(45) DEFAULT NULL,
  `audit_log_user_agent` text DEFAULT NULL,
  `audit_log_created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `tbl_csdl_audit_log`
--

INSERT INTO `tbl_csdl_audit_log` (`audit_log_id`, `audit_log_employee_id`, `audit_log_student_id`, `audit_log_action`, `audit_log_records`, `audit_log_details`, `audit_log_ip_address`, `audit_log_user_agent`, `audit_log_created_at`) VALUES
(1, 1, NULL, 'LOGOUT', 1, 'User logged out successfully', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36 Edg/139.0.0.0', '2025-08-28 13:12:28'),
(2, 1, NULL, 'LOGOUT', 1, 'User logged out successfully', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36 Edg/139.0.0.0', '2025-08-29 02:18:10'),
(4, 1, NULL, 'LOGOUT', 1, 'User logged out successfully', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36 Edg/139.0.0.0', '2025-09-03 03:12:50'),
(6, 1, NULL, 'LOGOUT', 1, 'User logged out successfully', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36 Edg/139.0.0.0', '2025-09-04 13:18:20'),
(7, 1, NULL, 'LOGOUT', 1, 'User logged out successfully', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36 Edg/139.0.0.0', '2025-09-04 13:44:16'),
(8, 3, NULL, 'LOGOUT', 3, 'User logged out successfully', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36 Edg/139.0.0.0', '2025-09-04 14:23:32'),
(289, 1, NULL, 'LOGIN', 1, 'Staff login successful', '::1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0', '2025-09-27 04:00:28');

-- --------------------------------------------------------

--
-- Table structure for table `tbl_csdl_balances`
--

CREATE TABLE `tbl_csdl_balances` (
  `balance_id` int(11) NOT NULL,
  `balance_student_id` int(11) NOT NULL,
  `balance_sy_id` int(11) NOT NULL,
  `balance_total_balance` decimal(12,2) NOT NULL DEFAULT 0.00,
  `balance_remaining_balance` decimal(12,2) NOT NULL DEFAULT 0.00,
  `balance_previous_balance` decimal(12,2) DEFAULT 0.00,
  `balance_p1_balance` decimal(12,2) DEFAULT 0.00,
  `balance_current_balance` decimal(12,2) DEFAULT 0.00,
  `balance_advice_to_pay` decimal(12,2) DEFAULT 0.00,
  `balance_is_city_scholar` tinyint(1) DEFAULT 0,
  `balance_city_balance` decimal(12,2) DEFAULT 0.00,
  `balance_as_of_date` date NOT NULL,
  `balance_created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `balance_updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `tbl_csdl_balances`
--

INSERT INTO `tbl_csdl_balances` (`balance_id`, `balance_student_id`, `balance_sy_id`, `balance_total_balance`, `balance_remaining_balance`, `balance_previous_balance`, `balance_p1_balance`, `balance_current_balance`, `balance_advice_to_pay`, `balance_is_city_scholar`, `balance_city_balance`, `balance_as_of_date`, `balance_created_at`, `balance_updated_at`) VALUES
(1, 9, 3, 10000.00, 2000.00, 10000.00, 5000.00, 2000.00, 1000.00, 1, 1000.00, '2025-08-30', '2025-08-29 02:17:45', '2025-08-29 02:17:45'),
(4, 14, 3, 60000.00, 40000.00, 20000.00, 6000.00, 30000.00, 5000.00, 1, 1000.00, '2025-09-23', '2025-09-23 04:32:57', '2025-09-23 04:32:57');

-- --------------------------------------------------------

--
-- Table structure for table `tbl_csdl_bukas_endorsements`
--

CREATE TABLE `tbl_csdl_bukas_endorsements` (
  `bukas_id` int(11) NOT NULL,
  `bukas_loan_id` int(11) NOT NULL,
  `bukas_reference` varchar(100) DEFAULT NULL,
  `bukas_status` tinyint(1) DEFAULT 0,
  `bukas_endorsement_date` date DEFAULT NULL,
  `bukas_response` text DEFAULT NULL,
  `bukas_remarks` text DEFAULT NULL,
  `bukas_processed_by` int(11) DEFAULT NULL,
  `bukas_created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `bukas_updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `tbl_csdl_campuses`
--

CREATE TABLE `tbl_csdl_campuses` (
  `campus_id` int(11) NOT NULL,
  `campus_code` varchar(20) NOT NULL,
  `campus_name` varchar(100) NOT NULL,
  `campus_address` text DEFAULT NULL,
  `campus_status` tinyint(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `tbl_csdl_campuses`
--

INSERT INTO `tbl_csdl_campuses` (`campus_id`, `campus_code`, `campus_name`, `campus_address`, `campus_status`) VALUES
(1, 'Carmen', 'Carmen Campus', 'Carmen', 1),
(2, 'Puerto', 'Puerto Campus', 'Puerto', 1),
(3, 'Iligan', 'Iligan Campus', 'Iligan', 1),
(5, 'qwcwcq', 'wqcwqc', 'cwqqwc', 1);

-- --------------------------------------------------------

--
-- Table structure for table `tbl_csdl_departments`
--

CREATE TABLE `tbl_csdl_departments` (
  `department_id` int(11) NOT NULL,
  `department_code` varchar(10) NOT NULL,
  `department_name` varchar(100) NOT NULL,
  `department_head` varchar(100) DEFAULT NULL,
  `departments_status` tinyint(1) NOT NULL DEFAULT 1,
  `department_created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `tbl_csdl_departments`
--

INSERT INTO `tbl_csdl_departments` (`department_id`, `department_code`, `department_name`, `department_head`, `departments_status`, `department_created_at`) VALUES
(2, 'COE', 'College of Engineering', 'Test2', 1, '2025-08-28 13:25:00'),
(3, 'CTE', 'College of Teacher Education', 'Test3', 1, '2025-08-28 13:25:20'),
(4, 'CCIS', 'College of Computing and Information Sciences', 'Test4', 1, '2025-08-28 13:25:37'),
(5, 'CS', 'Computer Science', 'Test5', 1, '2025-08-28 13:25:53'),
(6, 'JJH', 'College of Business Administration', 'Test1', 1, '2025-08-28 13:26:54');

-- --------------------------------------------------------

--
-- Table structure for table `tbl_csdl_document_types`
--

CREATE TABLE `tbl_csdl_document_types` (
  `doc_type_id` int(11) NOT NULL,
  `doc_type_name` varchar(100) NOT NULL,
  `doc_type_description` text DEFAULT NULL,
  `doc_type_is_required` tinyint(1) DEFAULT 0,
  `doc_type_is_active` tinyint(1) DEFAULT 1,
  `doc_type_category` enum('identification','academic','financial','other') DEFAULT 'other'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `tbl_csdl_document_types`
--

INSERT INTO `tbl_csdl_document_types` (`doc_type_id`, `doc_type_name`, `doc_type_description`, `doc_type_is_required`, `doc_type_is_active`, `doc_type_category`) VALUES
(1, 'Parent/Guardian Valid ID with Signature', 'Valid identification document of parent or guardian with signature', 1, 1, 'identification'),
(4, 'Voter\'s ID', 'Voter\'s identification card', 0, 1, 'identification'),
(5, 'National ID', 'PhilSys National ID', 0, 1, 'identification'),
(6, 'Passport', 'Philippine passport', 0, 1, 'identification'),
(7, 'Driver\'s License', 'Driver\'s license', 0, 1, 'identification');

-- --------------------------------------------------------

--
-- Table structure for table `tbl_csdl_employees`
--

CREATE TABLE `tbl_csdl_employees` (
  `employee_id` int(11) NOT NULL,
  `employee_school_id` varchar(20) DEFAULT NULL,
  `employee_role_id` int(11) NOT NULL,
  `employee_first_name` varchar(100) NOT NULL,
  `employee_middle_name` varchar(100) DEFAULT NULL,
  `employee_last_name` varchar(100) NOT NULL,
  `employee_date_of_birth` date DEFAULT NULL,
  `employee_gender` enum('Male','Female','Other') DEFAULT NULL,
  `employee_contact_number` varchar(20) DEFAULT NULL,
  `employee_email` varchar(100) DEFAULT NULL,
  `employee_password_hash` varchar(255) DEFAULT NULL,
  `employee_campus_id` int(11) DEFAULT NULL,
  `employee_created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `employee_updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `employee_status` tinyint(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `tbl_csdl_employees`
--

INSERT INTO `tbl_csdl_employees` (`employee_id`, `employee_school_id`, `employee_role_id`, `employee_first_name`, `employee_middle_name`, `employee_last_name`, `employee_date_of_birth`, `employee_gender`, `employee_contact_number`, `employee_email`, `employee_password_hash`, `employee_campus_id`, `employee_created_at`, `employee_updated_at`, `employee_status`) VALUES
(1, '01-2020-00001', 100, 'John', 'Doe', 'Smith', NULL, 'Other', '09123456789', 'john.smith@csdl.edu', '$2y$10$.AwEcvzWQ/qEOp1gutdCbesr6B7MOnN8otHepDgqZhEHXJzl8QSGm', NULL, '2025-08-24 02:36:51', '2025-09-26 14:45:54', 1),
(3, '01-2020-00003', 98, 'Michaela', 'Robert', 'Brown', '1988-12-10', 'Male', '09123456791', 'michael.brown@csdl.edu', '$2y$10$SK81qUdMG46O8nAiI14ASecEiNAA9TJu9cAqZxNRCuETJvvuAxJNK', 1, '2025-08-24 02:36:51', '2025-09-04 13:42:36', 1),
(4, '02-2526-12345', 100, 'Romeo', 'Montes', 'Pabellan', '1999-12-02', 'Male', '09669320876', 'pabellanromeo1@gmail.com', '$2y$10$jQtH8yy1mwu0LtINPazVje.EOvJMu1fqng/rPZsLTKw.XbWmCeYZe', 1, '2025-08-28 13:15:25', '2025-09-25 16:05:31', 1),
(14, '02-2020-00033', 99, 'qwdqwd', 'dqwqwd', 'qwdqwd', '2000-12-12', 'Male', '08115111515', 'dqwd@gmail.com', '$2y$10$FuzIw/1IJzsWP.35Kgs5NOGBpy5gYLwTide0LFNzIBIxXyvKOnzFq', 1, '2025-09-25 07:18:53', '2025-09-25 09:17:18', 1),
(16, '01-2020-00066', 100, 'axasx', 'axxx', 'xxxa', '2003-12-12', 'Male', '09262161161', 'dwdqw@gmail.com', '$2y$10$lN5eJuP5vVLVCcA9UkhBeueg2IhLhmNp8koOUWavkU.oO7Cu4EohO', 1, '2025-09-25 14:53:27', '2025-09-25 15:18:39', 1);

-- --------------------------------------------------------

--
-- Table structure for table `tbl_csdl_guardians`
--

CREATE TABLE `tbl_csdl_guardians` (
  `guardian_id` int(11) NOT NULL,
  `guardian_student_id` int(11) NOT NULL,
  `guardian_name` varchar(200) NOT NULL,
  `guardian_contact` varchar(20) DEFAULT NULL,
  `guardian_relationship_id` int(11) NOT NULL,
  `guardian_is_primary` tinyint(1) DEFAULT 1,
  `guardian_is_active` tinyint(1) DEFAULT 1,
  `guardian_created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `tbl_csdl_guardians`
--

INSERT INTO `tbl_csdl_guardians` (`guardian_id`, `guardian_student_id`, `guardian_name`, `guardian_contact`, `guardian_relationship_id`, `guardian_is_primary`, `guardian_is_active`, `guardian_created_at`) VALUES
(1, 9, 'wgewegwge', '09051136883', 1, 1, 1, '2025-08-29 02:22:05');

-- --------------------------------------------------------

--
-- Table structure for table `tbl_csdl_loans`
--

CREATE TABLE `tbl_csdl_loans` (
  `loan_id` int(11) NOT NULL,
  `loan_application_no` varchar(50) DEFAULT NULL,
  `loan_student_id` int(11) NOT NULL,
  `loan_guardian_id` int(11) NOT NULL,
  `loan_balance_id` int(11) NOT NULL,
  `loan_amount_can_pay` decimal(12,2) DEFAULT NULL,
  `loan_reason` text DEFAULT NULL,
  `loan_app_period_id` int(11) DEFAULT NULL,
  `loan_status_id` int(11) DEFAULT 1,
  `loan_current_step_id` int(11) DEFAULT 1,
  `loan_application_date` date NOT NULL,
  `loan_approval_date` date DEFAULT NULL,
  `loan_due_date` date DEFAULT NULL,
  `loan_promised_payment_date` date DEFAULT NULL,
  `loan_data_privacy_consent` tinyint(1) DEFAULT 0,
  `loan_promissory_agreement` tinyint(1) DEFAULT 0,
  `loan_sl_follow_up_guidance` text DEFAULT NULL,
  `loan_permit_remarks_ssg` text DEFAULT NULL,
  `loan_created_by` int(11) DEFAULT NULL,
  `loan_updated_by` int(11) DEFAULT NULL,
  `loan_created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `loan_updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `tbl_csdl_loans`
--

INSERT INTO `tbl_csdl_loans` (`loan_id`, `loan_application_no`, `loan_student_id`, `loan_guardian_id`, `loan_balance_id`, `loan_amount_can_pay`, `loan_reason`, `loan_app_period_id`, `loan_status_id`, `loan_current_step_id`, `loan_application_date`, `loan_approval_date`, `loan_due_date`, `loan_promised_payment_date`, `loan_data_privacy_consent`, `loan_promissory_agreement`, `loan_sl_follow_up_guidance`, `loan_permit_remarks_ssg`, `loan_created_by`, `loan_updated_by`, `loan_created_at`, `loan_updated_at`) VALUES
(1, 'LOAN-2025-000009-1756434125', 9, 1, 1, 2000.00, 'Loaning', 1, 1, 1, '2025-08-29', NULL, NULL, '2025-09-30', 1, 1, NULL, NULL, NULL, NULL, '2025-08-29 02:22:05', '2025-08-29 02:22:05'),
(2, 'LOAN-2025-000009-1756692501', 9, 1, 1, 5000.00, 'ggrgwe', 1, 1, 1, '2025-09-01', NULL, NULL, '2025-10-31', 1, 1, NULL, NULL, NULL, NULL, '2025-09-01 02:08:21', '2025-09-01 02:08:21');

-- --------------------------------------------------------

--
-- Table structure for table `tbl_csdl_loan_approvals`
--

CREATE TABLE `tbl_csdl_loan_approvals` (
  `approval_id` int(11) NOT NULL,
  `approval_loan_id` int(11) NOT NULL,
  `approval_step_id` int(11) NOT NULL,
  `approval_role_id` int(11) NOT NULL,
  `approval_amount_approved` decimal(12,2) DEFAULT NULL,
  `approval_processed_by` int(11) DEFAULT NULL,
  `approval_date_processed` timestamp NULL DEFAULT NULL,
  `approval_channel_used` enum('Email','Call/Text','Onsite') DEFAULT NULL,
  `approval_date_contacted` timestamp NULL DEFAULT NULL,
  `approval_remarks` text DEFAULT NULL,
  `approval_status_id` int(11) NOT NULL DEFAULT 1,
  `approval_approved_email` tinyint(1) DEFAULT 0,
  `approval_pn_tagging` text DEFAULT NULL,
  `approval_pn_date_processed` timestamp NULL DEFAULT NULL,
  `approval_created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `approval_updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `tbl_csdl_loan_documents`
--

CREATE TABLE `tbl_csdl_loan_documents` (
  `loan_document_id` int(11) NOT NULL,
  `loan_document_loan_id` int(11) NOT NULL,
  `loan_document_doc_type_id` int(11) NOT NULL,
  `loan_document_file_name` varchar(255) NOT NULL,
  `loan_document_file_path` varchar(512) NOT NULL,
  `loan_document_uploaded_by` int(11) NOT NULL,
  `loan_document_is_verified` tinyint(1) DEFAULT 0,
  `loan_document_verified_by` int(11) DEFAULT NULL,
  `loan_document_verified_at` timestamp NULL DEFAULT NULL,
  `loan_document_created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `tbl_csdl_loan_documents`
--

INSERT INTO `tbl_csdl_loan_documents` (`loan_document_id`, `loan_document_loan_id`, `loan_document_doc_type_id`, `loan_document_file_name`, `loan_document_file_path`, `loan_document_uploaded_by`, `loan_document_is_verified`, `loan_document_verified_by`, `loan_document_verified_at`, `loan_document_created_at`) VALUES
(1, 1, 1, 'valid_id_9_1756434125.png', 'uploads/valid_ids/valid_id_9_1756434125.png', 9, 1, 1, '2025-09-18 16:03:08', '2025-08-28 18:22:05'),
(2, 2, 7, 'valid_id_9_1756692501.png', 'uploads/valid_ids/valid_id_9_1756692501.png', 9, 1, 1, '2025-09-18 16:00:34', '2025-08-31 18:08:21');

-- --------------------------------------------------------

--
-- Table structure for table `tbl_csdl_loan_statuses`
--

CREATE TABLE `tbl_csdl_loan_statuses` (
  `loan_status_id` int(11) NOT NULL,
  `loan_status_name` varchar(20) NOT NULL,
  `loan_status_description` text DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `tbl_csdl_loan_statuses`
--

INSERT INTO `tbl_csdl_loan_statuses` (`loan_status_id`, `loan_status_name`, `loan_status_description`) VALUES
(1, 'Pending', 'Application submitted, awaiting verification'),
(2, 'Under Review', 'Being reviewed by responsible department'),
(3, 'Approved', 'Loan application approved'),
(4, 'Declined', 'Loan application declined'),
(5, 'Endorsed', 'Endorsed to Bukas or other payment method'),
(6, 'Completed', 'Process completed');

-- --------------------------------------------------------

--
-- Table structure for table `tbl_csdl_loan_tracking`
--

CREATE TABLE `tbl_csdl_loan_tracking` (
  `loan_tracking_id` int(11) NOT NULL,
  `loan_tracking_loan_id` int(11) NOT NULL,
  `loan_tracking_step_id` int(11) NOT NULL,
  `loan_tracking_action` varchar(50) NOT NULL,
  `loan_tracking_remarks` text DEFAULT NULL,
  `loan_tracking_updated_by` int(11) NOT NULL,
  `loan_tracking_created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `tbl_csdl_loan_tracking`
--

INSERT INTO `tbl_csdl_loan_tracking` (`loan_tracking_id`, `loan_tracking_loan_id`, `loan_tracking_step_id`, `loan_tracking_action`, `loan_tracking_remarks`, `loan_tracking_updated_by`, `loan_tracking_created_at`) VALUES
(1, 1, 1, 'Application Submitted', 'Student loan application submitted for 1. Amount can pay: Ã¢â€šÂ±2,000.00', 9, '2025-08-29 02:22:05'),
(6, 2, 1, 'Application Submitted', 'Student loan application submitted for 1. Amount can pay: Ã¢â€šÂ±5,000.00', 9, '2025-09-01 02:08:21');

-- --------------------------------------------------------

--
-- Table structure for table `tbl_csdl_notifications`
--

CREATE TABLE `tbl_csdl_notifications` (
  `notification_id` int(11) NOT NULL,
  `notification_employee_id` int(11) DEFAULT NULL,
  `notification_student_id` int(11) DEFAULT NULL,
  `notification_workflow_step_id` int(11) DEFAULT NULL,
  `notification_loan_id` int(11) DEFAULT NULL,
  `notification_title` varchar(255) NOT NULL,
  `notification_message` text NOT NULL,
  `notification_data` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`notification_data`)),
  `notification_is_read` tinyint(1) DEFAULT 0,
  `notification_sent_at` timestamp NULL DEFAULT NULL,
  `notification_read_at` timestamp NULL DEFAULT NULL,
  `notification_created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `notification_updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `tbl_csdl_password_resets`
--

CREATE TABLE `tbl_csdl_password_resets` (
  `pr_id` int(11) NOT NULL,
  `pr_employee_id` int(11) DEFAULT NULL,
  `pr_student_id` int(11) DEFAULT NULL,
  `pr_role_id` int(11) NOT NULL,
  `pr_email` varchar(255) NOT NULL,
  `pr_school_id` varchar(100) DEFAULT NULL,
  `pr_otp` varchar(10) NOT NULL,
  `pr_expires_at` datetime NOT NULL,
  `pr_used` tinyint(1) NOT NULL DEFAULT 0,
  `pr_created_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `tbl_csdl_password_resets`
--

INSERT INTO `tbl_csdl_password_resets` (`pr_id`, `pr_employee_id`, `pr_student_id`, `pr_role_id`, `pr_email`, `pr_school_id`, `pr_otp`, `pr_expires_at`, `pr_used`, `pr_created_at`) VALUES
(1, 4, NULL, 100, 'pabellanromeo1@gmail.com', '02-2526-12345', '868903', '2025-09-25 18:10:34', 1, '2025-09-26 00:00:34'),
(2, NULL, 9, 96, 'krakenken51@gmail.com', '02-2020-00001', '214667', '2025-09-25 18:20:38', 0, '2025-09-26 00:10:38'),
(3, NULL, 9, 96, 'krakenken51@gmail.com', '02-2020-00001', '902799', '2025-09-25 18:25:17', 0, '2025-09-26 00:15:17'),
(4, NULL, 9, 96, 'krakenken51@gmail.com', '02-2020-00001', '131320', '2025-09-25 18:26:05', 0, '2025-09-26 00:16:05'),
(5, NULL, 9, 96, 'krakenken51@gmail.com', '02-2020-00001', '903851', '2025-09-25 18:28:28', 0, '2025-09-26 00:18:28'),
(6, NULL, 9, 96, 'krakenken51@gmail.com', '02-2020-00001', '791189', '2025-09-25 18:29:41', 0, '2025-09-26 00:19:41'),
(7, NULL, 9, 96, 'krakenken51@gmail.com', '02-2020-00001', '809079', '2025-09-25 18:30:45', 0, '2025-09-26 00:20:45'),
(8, NULL, 9, 96, 'krakenken51@gmail.com', '02-2020-00001', '086214', '2025-09-25 18:31:09', 0, '2025-09-26 00:21:09'),
(9, NULL, 9, 96, 'krakenken51@gmail.com', '02-2020-00001', '395021', '2025-09-25 18:33:09', 0, '2025-09-26 00:23:09');

-- --------------------------------------------------------

--
-- Table structure for table `tbl_csdl_programs`
--

CREATE TABLE `tbl_csdl_programs` (
  `program_id` int(11) NOT NULL,
  `program_code` varchar(20) NOT NULL,
  `program_name` varchar(100) NOT NULL,
  `program_department_id` int(11) NOT NULL,
  `program_status` tinyint(1) NOT NULL DEFAULT 1,
  `program_created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `tbl_csdl_programs`
--

INSERT INTO `tbl_csdl_programs` (`program_id`, `program_code`, `program_name`, `program_department_id`, `program_status`, `program_created_at`) VALUES
(3, 'BSIT', 'TEST1', 6, 1, '2025-08-29 01:56:05'),
(4, 'BSEE', 'TEST2', 4, 1, '2025-08-29 01:56:17'),
(5, 'BSCED', 'TEST3', 3, 1, '2025-08-29 01:56:26'),
(6, 'WEGWEG', 'EWGEWG', 4, 1, '2025-09-23 04:31:19'),
(7, 'vdsdv', 'vsddvs', 4, 1, '2025-09-25 13:50:38'),
(8, 'fwwf', 'wqffqw', 6, 1, '2025-09-25 14:02:48');

-- --------------------------------------------------------

--
-- Table structure for table `tbl_csdl_push_subscriptions`
--

CREATE TABLE `tbl_csdl_push_subscriptions` (
  `subscription_id` int(11) NOT NULL,
  `subscription_employee_id` int(11) DEFAULT NULL,
  `subscription_student_id` int(11) DEFAULT NULL,
  `subscription_endpoint` text NOT NULL,
  `subscription_p256dh` varchar(255) NOT NULL,
  `subscription_auth` varchar(255) NOT NULL,
  `subscription_is_active` tinyint(1) DEFAULT 1,
  `subscription_created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `subscription_updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `tbl_csdl_push_subscriptions`
--

INSERT INTO `tbl_csdl_push_subscriptions` (`subscription_id`, `subscription_employee_id`, `subscription_student_id`, `subscription_endpoint`, `subscription_p256dh`, `subscription_auth`, `subscription_is_active`, `subscription_created_at`, `subscription_updated_at`) VALUES
(1, 1, NULL, 'https://fcm.googleapis.com/fcm/send/dRKIM-6l4L4:APA91bFV8-E0RG-OyD7Trmtz0_G-QD7nObAQl2WZqL1nm6_pi0xZIdtqVF8_FunIODgHT4tp8xAsGSjnqbwAZx9e3AziVsCa3TPHq5-8yqouiaAZ-vboWQfeZhtPa-EN2EHCYURHTieQ', 'BOvsWmlyEfwvYYpXW4FGtLmWO1L5KQH9LGT1tq8sSLuQiUqg43HB9uzbuRCdf1TAIprBzx70sbNem-GTnLJEqWo', 'rrHrP8tLbB69h4FS5NCW5Q', 1, '2025-09-18 17:19:40', '2025-09-18 17:19:40');

-- --------------------------------------------------------

--
-- Table structure for table `tbl_csdl_relationships`
--

CREATE TABLE `tbl_csdl_relationships` (
  `relationship_id` int(11) NOT NULL,
  `relationship_name` varchar(50) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `tbl_csdl_relationships`
--

INSERT INTO `tbl_csdl_relationships` (`relationship_id`, `relationship_name`) VALUES
(5, 'Aunt'),
(10, 'dsvdvs'),
(1, 'Father'),
(7, 'Grandparent'),
(3, 'Guardian'),
(2, 'Mother');

-- --------------------------------------------------------

--
-- Table structure for table `tbl_csdl_roles`
--

CREATE TABLE `tbl_csdl_roles` (
  `role_id` int(11) NOT NULL,
  `role_name` varchar(30) NOT NULL,
  `role_description` varchar(100) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `tbl_csdl_roles`
--

INSERT INTO `tbl_csdl_roles` (`role_id`, `role_name`, `role_description`) VALUES
(96, 'Student', 'Student - Can apply for loans'),
(97, 'COO', 'COO/Controller - Final approval for large amounts'),
(98, 'Finance', 'Finance Officer - Financial review and approval'),
(99, 'Assessment', 'Assessment Officer - Student balance verification'),
(100, 'CSDL Admin', 'CSDL Administrator - Main loan processing');

-- --------------------------------------------------------

--
-- Table structure for table `tbl_csdl_scholarships`
--

CREATE TABLE `tbl_csdl_scholarships` (
  `scholarship_id` int(11) NOT NULL,
  `scholarship_code` varchar(20) NOT NULL,
  `scholarship_name` varchar(100) NOT NULL,
  `scholarship_description` text DEFAULT NULL,
  `scholarship_percentage` decimal(5,2) DEFAULT 0.00,
  `scholarship_status` tinyint(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `tbl_csdl_scholarships`
--

INSERT INTO `tbl_csdl_scholarships` (`scholarship_id`, `scholarship_code`, `scholarship_name`, `scholarship_description`, `scholarship_percentage`, `scholarship_status`) VALUES
(1, 'HK', 'Hawak-Kamay', 'Hawak-Kamay Scholarship Program', 100.00, 1),
(2, 'HK-CITY', 'HK-CITY', 'Hawak-Kamay City Scholarship', 80.00, 1),
(3, 'HK-MKU', 'HK-MKU', 'Hawak-Kamay MKU Scholarship', 100.00, 1),
(5, 'PS', 'PHINMA (PS)', 'PHINMA Scholarship', 50.00, 1),
(6, 'SA', 'Student Assistant', 'Student Assistant Program', 25.00, 1),
(7, 'SM', 'SM Foundation', 'SM Foundation Scholarship', 100.00, 1),
(8, 'CHED', 'CHED', 'Commission on Higher Education Scholarship', 100.00, 1),
(9, 'REGULAR', 'Regular Paying', 'Regular paying student', 0.00, 1),
(10, 'FICCO', 'FICCO', 'FICCO Scholarship', 50.00, 1),
(11, 'OWWA', 'OWWA', 'Overseas Workers Welfare Administration', 100.00, 1);

-- --------------------------------------------------------

--
-- Table structure for table `tbl_csdl_school_years`
--

CREATE TABLE `tbl_csdl_school_years` (
  `sy_id` int(11) NOT NULL,
  `sy_code` varchar(20) NOT NULL,
  `sy_semester_id` int(11) NOT NULL,
  `sy_start_date` date DEFAULT NULL,
  `sy_end_date` date DEFAULT NULL,
  `sy_status` tinyint(1) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `tbl_csdl_school_years`
--

INSERT INTO `tbl_csdl_school_years` (`sy_id`, `sy_code`, `sy_semester_id`, `sy_start_date`, `sy_end_date`, `sy_status`) VALUES
(2, 'SY 2024-2025-1st', 1, '2025-08-23', '2025-08-31', 1),
(3, 'SY 2024-2025-2nd', 2, '2025-09-24', '2025-10-22', 1);

-- --------------------------------------------------------

--
-- Table structure for table `tbl_csdl_semesters`
--

CREATE TABLE `tbl_csdl_semesters` (
  `semester_id` int(11) NOT NULL,
  `semester_name` varchar(10) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `tbl_csdl_semesters`
--

INSERT INTO `tbl_csdl_semesters` (`semester_id`, `semester_name`) VALUES
(1, '1ST'),
(2, '2ND');

-- --------------------------------------------------------

--
-- Table structure for table `tbl_csdl_settings`
--

CREATE TABLE `tbl_csdl_settings` (
  `setting_id` int(11) NOT NULL,
  `setting_key` varchar(100) NOT NULL,
  `setting_value` text DEFAULT NULL,
  `setting_description` text DEFAULT NULL,
  `setting_updated_by` int(11) DEFAULT NULL,
  `setting_updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `tbl_csdl_settings`
--

INSERT INTO `tbl_csdl_settings` (`setting_id`, `setting_key`, `setting_value`, `setting_description`, `setting_updated_by`, `setting_updated_at`) VALUES
(1, 'max_loan_amount', '3000.00', 'Maximum loan amount allowed', NULL, '2025-08-21 07:38:37'),
(2, 'balance_threshold_assessment', '3000.00', 'Balance threshold for Assessment step', NULL, '2025-08-21 07:38:37'),
(3, 'balance_threshold_coo', '7500.00', 'Balance threshold for COO step', NULL, '2025-08-21 07:38:37'),
(4, 'max_login_attempts', '5', 'Maximum failed login attempts before lock', NULL, '2025-08-21 07:38:37'),
(5, 'account_lock_duration', '30', 'Account lock duration in minutes', NULL, '2025-08-21 07:38:37'),
(6, 'auto_unlock_accounts', '1', 'Automatically unlock expired accounts', NULL, '2025-08-21 07:38:37'),
(7, 'document_max_size', '10485760', 'Maximum document size in bytes (10MB)', NULL, '2025-08-21 07:38:37'),
(8, 'allowed_document_types', 'pdf,doc,docx,jpg,jpeg,png', 'Allowed document file types', NULL, '2025-08-21 07:38:37'),
(9, 'payment_due_days', '30', 'Payment due within 30 days', NULL, '2025-08-21 07:38:37'),
(10, 'system_name', 'PHINMA COC Student Loan System', 'System name', NULL, '2025-08-21 07:38:37'),
(11, 'school_name', 'PHINMA Cagayan de Oro College', 'School name', NULL, '2025-08-21 07:38:37'),
(12, 'email_notifications', '1', 'Enable email notifications', NULL, '2025-08-21 07:38:37'),
(13, 'auto_control_number', '1', 'Auto-generate control numbers', NULL, '2025-08-21 07:38:37');

-- --------------------------------------------------------

--
-- Table structure for table `tbl_csdl_students`
--

CREATE TABLE `tbl_csdl_students` (
  `student_id` int(11) NOT NULL,
  `student_school_id` varchar(20) DEFAULT NULL,
  `student_first_name` varchar(100) NOT NULL,
  `student_middle_name` varchar(100) DEFAULT NULL,
  `student_last_name` varchar(100) NOT NULL,
  `student_date_of_birth` date DEFAULT NULL,
  `student_gender` enum('Male','Female','Other') NOT NULL,
  `student_contact_number` varchar(20) DEFAULT NULL,
  `student_email` varchar(100) DEFAULT NULL,
  `student_password_hash` varchar(255) NOT NULL,
  `student_role_id` int(11) DEFAULT 96,
  `student_program_id` int(11) NOT NULL,
  `student_year_level_id` int(11) NOT NULL,
  `student_status_id` int(11) DEFAULT 1,
  `student_is_active` tinyint(1) DEFAULT 1,
  `student_scholarship_id` int(11) DEFAULT NULL,
  `student_campus_id` int(11) DEFAULT NULL,
  `student_fb_account` varchar(255) DEFAULT NULL,
  `student_modality` enum('flex','remote') DEFAULT 'flex',
  `student_created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `student_updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `tbl_csdl_students`
--

INSERT INTO `tbl_csdl_students` (`student_id`, `student_school_id`, `student_first_name`, `student_middle_name`, `student_last_name`, `student_date_of_birth`, `student_gender`, `student_contact_number`, `student_email`, `student_password_hash`, `student_role_id`, `student_program_id`, `student_year_level_id`, `student_status_id`, `student_is_active`, `student_scholarship_id`, `student_campus_id`, `student_fb_account`, `student_modality`, `student_created_at`, `student_updated_at`) VALUES
(9, '02-2020-00001', 'Romeo', 'Montes', 'Pabellan', '1999-12-02', 'Male', '09669320876', 'krakenken51@gmail.com', '$2y$10$/7echkUAkKit.gGHPGpZ6.K.0fKuLDyXUVm4fogWPaBSNgIGzzdGu', 96, 3, 1, 1, 1, 8, 1, 'Romeo Pabellan', 'flex', '2025-08-29 01:57:46', '2025-09-25 16:08:46'),
(14, '01-2020-00006', 'Kenji', 'M', 'Lumayog', '2000-12-12', 'Male', '09261161312', 'kenji@gmail.com', '$2y$10$Ym.azF4ZcrVM9jXSb4.q1ekVnM1cEb7v7d.w.sODdqKUIKt6guJ0y', 96, 3, 1, 1, 1, 8, 1, 'Kenji Lumayog', 'flex', '2025-09-23 02:47:12', '2025-09-25 15:23:34'),
(15, '02-2020-00007', 'Gracy', 'Mei', 'Turtosa', '1999-12-12', 'Female', '09526123131', 'gracy@gmail.com', '$2y$10$DYusV.iiqzPpG1d0Iyk5neWu41jqSniPDxpRgwlLBuKbV/z0g06CK', 96, 4, 2, 1, 1, 5, 3, 'GracyMei', 'flex', '2025-09-23 02:48:13', '2025-09-24 02:42:54'),
(16, '02-2020-00009', 'Danie', 'Bulicer', 'Pabellan', '2003-12-12', 'Male', '09561231315', 'daniel@gmail.com', '$2y$10$gYc/9BlFEwPN/EuOwYQJfetPKjxse3PRXB5QdSsNtQAkXC1CFhqPC', 96, 5, 3, 1, 1, 2, 2, 'Daniel', 'flex', '2025-09-23 02:49:07', '2025-09-24 02:42:47'),
(17, '02-2525-12323', 'wqdwq', 'wqdwqdwq', 'dqwwdq', '1999-12-12', 'Male', '09612613211', 'dqwd@gmail.com', '$2y$10$Yq3g4L12E3JQA5lrFaegOuFYsk.cEHNDDxn5GxL7mhWiiVU8leuhy', 96, 6, 1, 2, 1, 5, 1, 'Romeo', 'flex', '2025-09-24 01:50:42', '2025-09-24 02:43:42');

-- --------------------------------------------------------

--
-- Table structure for table `tbl_csdl_student_statuses`
--

CREATE TABLE `tbl_csdl_student_statuses` (
  `student_status_id` int(11) NOT NULL,
  `student_status_name` varchar(20) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `tbl_csdl_student_statuses`
--

INSERT INTO `tbl_csdl_student_statuses` (`student_status_id`, `student_status_name`) VALUES
(2, 'Continuing'),
(1, 'New');

-- --------------------------------------------------------

--
-- Table structure for table `tbl_csdl_workflow_steps`
--

CREATE TABLE `tbl_csdl_workflow_steps` (
  `step_id` int(11) NOT NULL,
  `step_name` varchar(50) NOT NULL,
  `step_description` text DEFAULT NULL,
  `step_role_id` int(11) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `tbl_csdl_workflow_steps`
--

INSERT INTO `tbl_csdl_workflow_steps` (`step_id`, `step_name`, `step_description`, `step_role_id`) VALUES
(1, 'CSDL Verification', 'Initial verification by CSDL staff', 100),
(2, 'Assessment Review', 'Student balance verification by Assessment', 99),
(3, 'Finance Review', 'Financial review and approval by Finance', 98),
(4, 'COO/Controller Approval', 'COO or Controller approval required for large amounts', 97),
(5, 'Completed', 'Loan process completed', NULL);

-- --------------------------------------------------------

--
-- Table structure for table `tbl_csdl_year_levels`
--

CREATE TABLE `tbl_csdl_year_levels` (
  `year_level_id` int(11) NOT NULL,
  `year_level_code` varchar(20) NOT NULL,
  `year_level_name` varchar(50) NOT NULL,
  `year_level_type` enum('college','senior_high') DEFAULT 'college'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `tbl_csdl_year_levels`
--

INSERT INTO `tbl_csdl_year_levels` (`year_level_id`, `year_level_code`, `year_level_name`, `year_level_type`) VALUES
(1, 'I', '1st Year', 'college'),
(2, 'II', '2nd Year', 'college'),
(3, 'III', '3rd Year', 'college'),
(4, 'IV', '4th Year', 'college'),
(5, 'V', '5th Year', 'college'),
(7, 'G11', 'Grade 11', 'senior_high'),
(8, 'G12', 'Grade 12', 'senior_high'),
(11, 'GQGQG', 'GQQGQG', 'college');

--
-- Indexes for dumped tables
--

--
-- Indexes for table `tbl_csdl_account_security`
--
ALTER TABLE `tbl_csdl_account_security`
  ADD PRIMARY KEY (`security_id`),
  ADD KEY `fk_security_employee` (`security_employee_id`),
  ADD KEY `fk_security_student` (`security_student_id`),
  ADD KEY `fk_security_role` (`security_role_id`);

--
-- Indexes for table `tbl_csdl_application_periods`
--
ALTER TABLE `tbl_csdl_application_periods`
  ADD PRIMARY KEY (`app_period_id`),
  ADD UNIQUE KEY `app_period_name` (`app_period_name`);

--
-- Indexes for table `tbl_csdl_approval_statuses`
--
ALTER TABLE `tbl_csdl_approval_statuses`
  ADD PRIMARY KEY (`status_id`),
  ADD UNIQUE KEY `unique_status_name` (`status_name`);

--
-- Indexes for table `tbl_csdl_audit_log`
--
ALTER TABLE `tbl_csdl_audit_log`
  ADD PRIMARY KEY (`audit_log_id`),
  ADD KEY `audit_log_employee_id` (`audit_log_employee_id`),
  ADD KEY `audit_log_student_id` (`audit_log_student_id`);

--
-- Indexes for table `tbl_csdl_balances`
--
ALTER TABLE `tbl_csdl_balances`
  ADD PRIMARY KEY (`balance_id`),
  ADD UNIQUE KEY `unique_student_period` (`balance_student_id`,`balance_sy_id`,`balance_as_of_date`),
  ADD KEY `balance_student_id` (`balance_student_id`),
  ADD KEY `balance_sy_id` (`balance_sy_id`);

--
-- Indexes for table `tbl_csdl_bukas_endorsements`
--
ALTER TABLE `tbl_csdl_bukas_endorsements`
  ADD PRIMARY KEY (`bukas_id`),
  ADD KEY `bukas_loan_id` (`bukas_loan_id`),
  ADD KEY `fk_bukas_processed_by` (`bukas_processed_by`);

--
-- Indexes for table `tbl_csdl_campuses`
--
ALTER TABLE `tbl_csdl_campuses`
  ADD PRIMARY KEY (`campus_id`),
  ADD UNIQUE KEY `campus_code` (`campus_code`);

--
-- Indexes for table `tbl_csdl_departments`
--
ALTER TABLE `tbl_csdl_departments`
  ADD PRIMARY KEY (`department_id`),
  ADD UNIQUE KEY `department_code` (`department_code`);

--
-- Indexes for table `tbl_csdl_document_types`
--
ALTER TABLE `tbl_csdl_document_types`
  ADD PRIMARY KEY (`doc_type_id`),
  ADD UNIQUE KEY `doc_type_name` (`doc_type_name`);

--
-- Indexes for table `tbl_csdl_employees`
--
ALTER TABLE `tbl_csdl_employees`
  ADD PRIMARY KEY (`employee_id`),
  ADD UNIQUE KEY `employee_school_id` (`employee_school_id`),
  ADD KEY `employee_role_id` (`employee_role_id`),
  ADD KEY `fk_employees_campus` (`employee_campus_id`);

--
-- Indexes for table `tbl_csdl_guardians`
--
ALTER TABLE `tbl_csdl_guardians`
  ADD PRIMARY KEY (`guardian_id`),
  ADD KEY `guardian_student_id` (`guardian_student_id`),
  ADD KEY `guardian_relationship_id` (`guardian_relationship_id`);

--
-- Indexes for table `tbl_csdl_loans`
--
ALTER TABLE `tbl_csdl_loans`
  ADD PRIMARY KEY (`loan_id`),
  ADD UNIQUE KEY `loan_control_no` (`loan_application_no`),
  ADD KEY `loan_student_id` (`loan_student_id`),
  ADD KEY `loan_guardian_id` (`loan_guardian_id`),
  ADD KEY `loan_balance_id` (`loan_balance_id`),
  ADD KEY `loan_status_id` (`loan_status_id`),
  ADD KEY `loan_current_step_id` (`loan_current_step_id`),
  ADD KEY `loan_app_period_id` (`loan_app_period_id`),
  ADD KEY `fk_loans_created_by` (`loan_created_by`),
  ADD KEY `fk_loans_updated_by` (`loan_updated_by`);

--
-- Indexes for table `tbl_csdl_loan_approvals`
--
ALTER TABLE `tbl_csdl_loan_approvals`
  ADD PRIMARY KEY (`approval_id`),
  ADD UNIQUE KEY `unique_loan_step_approval` (`approval_loan_id`,`approval_step_id`,`approval_role_id`),
  ADD KEY `approval_loan_id` (`approval_loan_id`),
  ADD KEY `approval_step_id` (`approval_step_id`),
  ADD KEY `approval_role_id` (`approval_role_id`),
  ADD KEY `fk_approvals_status` (`approval_status_id`);

--
-- Indexes for table `tbl_csdl_loan_documents`
--
ALTER TABLE `tbl_csdl_loan_documents`
  ADD PRIMARY KEY (`loan_document_id`),
  ADD KEY `loan_document_loan_id` (`loan_document_loan_id`),
  ADD KEY `loan_document_doc_type_id` (`loan_document_doc_type_id`),
  ADD KEY `loan_document_uploaded_by` (`loan_document_uploaded_by`),
  ADD KEY `fk_documents_verified_by` (`loan_document_verified_by`);

--
-- Indexes for table `tbl_csdl_loan_statuses`
--
ALTER TABLE `tbl_csdl_loan_statuses`
  ADD PRIMARY KEY (`loan_status_id`),
  ADD UNIQUE KEY `loan_status_name` (`loan_status_name`);

--
-- Indexes for table `tbl_csdl_loan_tracking`
--
ALTER TABLE `tbl_csdl_loan_tracking`
  ADD PRIMARY KEY (`loan_tracking_id`),
  ADD KEY `loan_tracking_loan_id` (`loan_tracking_loan_id`),
  ADD KEY `loan_tracking_step_id` (`loan_tracking_step_id`),
  ADD KEY `fk_tracking_updated_by` (`loan_tracking_updated_by`);

--
-- Indexes for table `tbl_csdl_notifications`
--
ALTER TABLE `tbl_csdl_notifications`
  ADD PRIMARY KEY (`notification_id`),
  ADD KEY `notification_employee_id` (`notification_employee_id`),
  ADD KEY `notification_student_id` (`notification_student_id`),
  ADD KEY `notification_workflow_step_id` (`notification_workflow_step_id`),
  ADD KEY `notification_loan_id` (`notification_loan_id`),
  ADD KEY `notification_is_read` (`notification_is_read`);

--
-- Indexes for table `tbl_csdl_password_resets`
--
ALTER TABLE `tbl_csdl_password_resets`
  ADD PRIMARY KEY (`pr_id`),
  ADD KEY `pr_email` (`pr_email`),
  ADD KEY `pr_school_id` (`pr_school_id`),
  ADD KEY `pr_role_id` (`pr_role_id`),
  ADD KEY `fk_pr_employee` (`pr_employee_id`),
  ADD KEY `fk_pr_student` (`pr_student_id`);

--
-- Indexes for table `tbl_csdl_programs`
--
ALTER TABLE `tbl_csdl_programs`
  ADD PRIMARY KEY (`program_id`),
  ADD UNIQUE KEY `program_code` (`program_code`),
  ADD KEY `program_department_id` (`program_department_id`);

--
-- Indexes for table `tbl_csdl_push_subscriptions`
--
ALTER TABLE `tbl_csdl_push_subscriptions`
  ADD PRIMARY KEY (`subscription_id`),
  ADD KEY `subscription_employee_id` (`subscription_employee_id`),
  ADD KEY `subscription_student_id` (`subscription_student_id`),
  ADD KEY `subscription_is_active` (`subscription_is_active`);

--
-- Indexes for table `tbl_csdl_relationships`
--
ALTER TABLE `tbl_csdl_relationships`
  ADD PRIMARY KEY (`relationship_id`),
  ADD UNIQUE KEY `relationship_name` (`relationship_name`);

--
-- Indexes for table `tbl_csdl_roles`
--
ALTER TABLE `tbl_csdl_roles`
  ADD PRIMARY KEY (`role_id`),
  ADD UNIQUE KEY `role_name` (`role_name`);

--
-- Indexes for table `tbl_csdl_scholarships`
--
ALTER TABLE `tbl_csdl_scholarships`
  ADD PRIMARY KEY (`scholarship_id`),
  ADD UNIQUE KEY `scholarship_code` (`scholarship_code`);

--
-- Indexes for table `tbl_csdl_school_years`
--
ALTER TABLE `tbl_csdl_school_years`
  ADD PRIMARY KEY (`sy_id`),
  ADD UNIQUE KEY `sy_code` (`sy_code`),
  ADD KEY `sy_semester_id` (`sy_semester_id`);

--
-- Indexes for table `tbl_csdl_semesters`
--
ALTER TABLE `tbl_csdl_semesters`
  ADD PRIMARY KEY (`semester_id`),
  ADD UNIQUE KEY `semester_name` (`semester_name`);

--
-- Indexes for table `tbl_csdl_settings`
--
ALTER TABLE `tbl_csdl_settings`
  ADD PRIMARY KEY (`setting_id`),
  ADD UNIQUE KEY `setting_key` (`setting_key`),
  ADD KEY `fk_settings_updated_by` (`setting_updated_by`);

--
-- Indexes for table `tbl_csdl_students`
--
ALTER TABLE `tbl_csdl_students`
  ADD PRIMARY KEY (`student_id`),
  ADD UNIQUE KEY `student_school_id` (`student_school_id`),
  ADD KEY `student_program_id` (`student_program_id`),
  ADD KEY `student_status_id` (`student_status_id`),
  ADD KEY `student_year_level_id` (`student_year_level_id`),
  ADD KEY `student_role_id` (`student_role_id`),
  ADD KEY `fk_students_campus` (`student_campus_id`),
  ADD KEY `fk_students_scholarship` (`student_scholarship_id`),
  ADD KEY `idx_student_is_active` (`student_is_active`);

--
-- Indexes for table `tbl_csdl_student_statuses`
--
ALTER TABLE `tbl_csdl_student_statuses`
  ADD PRIMARY KEY (`student_status_id`),
  ADD UNIQUE KEY `student_status_name` (`student_status_name`);

--
-- Indexes for table `tbl_csdl_workflow_steps`
--
ALTER TABLE `tbl_csdl_workflow_steps`
  ADD PRIMARY KEY (`step_id`),
  ADD UNIQUE KEY `step_name` (`step_name`),
  ADD KEY `step_responsible_role_id` (`step_role_id`);

--
-- Indexes for table `tbl_csdl_year_levels`
--
ALTER TABLE `tbl_csdl_year_levels`
  ADD PRIMARY KEY (`year_level_id`),
  ADD UNIQUE KEY `year_level_code` (`year_level_code`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `tbl_csdl_account_security`
--
ALTER TABLE `tbl_csdl_account_security`
  MODIFY `security_id` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `tbl_csdl_application_periods`
--
ALTER TABLE `tbl_csdl_application_periods`
  MODIFY `app_period_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- AUTO_INCREMENT for table `tbl_csdl_approval_statuses`
--
ALTER TABLE `tbl_csdl_approval_statuses`
  MODIFY `status_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=8;

--
-- AUTO_INCREMENT for table `tbl_csdl_audit_log`
--
ALTER TABLE `tbl_csdl_audit_log`
  MODIFY `audit_log_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=290;

--
-- AUTO_INCREMENT for table `tbl_csdl_balances`
--
ALTER TABLE `tbl_csdl_balances`
  MODIFY `balance_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- AUTO_INCREMENT for table `tbl_csdl_bukas_endorsements`
--
ALTER TABLE `tbl_csdl_bukas_endorsements`
  MODIFY `bukas_id` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `tbl_csdl_campuses`
--
ALTER TABLE `tbl_csdl_campuses`
  MODIFY `campus_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;

--
-- AUTO_INCREMENT for table `tbl_csdl_departments`
--
ALTER TABLE `tbl_csdl_departments`
  MODIFY `department_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=11;

--
-- AUTO_INCREMENT for table `tbl_csdl_document_types`
--
ALTER TABLE `tbl_csdl_document_types`
  MODIFY `doc_type_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=8;

--
-- AUTO_INCREMENT for table `tbl_csdl_employees`
--
ALTER TABLE `tbl_csdl_employees`
  MODIFY `employee_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=17;

--
-- AUTO_INCREMENT for table `tbl_csdl_guardians`
--
ALTER TABLE `tbl_csdl_guardians`
  MODIFY `guardian_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT for table `tbl_csdl_loans`
--
ALTER TABLE `tbl_csdl_loans`
  MODIFY `loan_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT for table `tbl_csdl_loan_approvals`
--
ALTER TABLE `tbl_csdl_loan_approvals`
  MODIFY `approval_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7;

--
-- AUTO_INCREMENT for table `tbl_csdl_loan_documents`
--
ALTER TABLE `tbl_csdl_loan_documents`
  MODIFY `loan_document_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT for table `tbl_csdl_loan_statuses`
--
ALTER TABLE `tbl_csdl_loan_statuses`
  MODIFY `loan_status_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7;

--
-- AUTO_INCREMENT for table `tbl_csdl_loan_tracking`
--
ALTER TABLE `tbl_csdl_loan_tracking`
  MODIFY `loan_tracking_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7;

--
-- AUTO_INCREMENT for table `tbl_csdl_notifications`
--
ALTER TABLE `tbl_csdl_notifications`
  MODIFY `notification_id` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `tbl_csdl_password_resets`
--
ALTER TABLE `tbl_csdl_password_resets`
  MODIFY `pr_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=10;

--
-- AUTO_INCREMENT for table `tbl_csdl_programs`
--
ALTER TABLE `tbl_csdl_programs`
  MODIFY `program_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=9;

--
-- AUTO_INCREMENT for table `tbl_csdl_push_subscriptions`
--
ALTER TABLE `tbl_csdl_push_subscriptions`
  MODIFY `subscription_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `tbl_csdl_relationships`
--
ALTER TABLE `tbl_csdl_relationships`
  MODIFY `relationship_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=11;

--
-- AUTO_INCREMENT for table `tbl_csdl_roles`
--
ALTER TABLE `tbl_csdl_roles`
  MODIFY `role_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=101;

--
-- AUTO_INCREMENT for table `tbl_csdl_scholarships`
--
ALTER TABLE `tbl_csdl_scholarships`
  MODIFY `scholarship_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=14;

--
-- AUTO_INCREMENT for table `tbl_csdl_school_years`
--
ALTER TABLE `tbl_csdl_school_years`
  MODIFY `sy_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7;

--
-- AUTO_INCREMENT for table `tbl_csdl_semesters`
--
ALTER TABLE `tbl_csdl_semesters`
  MODIFY `semester_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT for table `tbl_csdl_settings`
--
ALTER TABLE `tbl_csdl_settings`
  MODIFY `setting_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=14;

--
-- AUTO_INCREMENT for table `tbl_csdl_students`
--
ALTER TABLE `tbl_csdl_students`
  MODIFY `student_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=22;

--
-- AUTO_INCREMENT for table `tbl_csdl_student_statuses`
--
ALTER TABLE `tbl_csdl_student_statuses`
  MODIFY `student_status_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT for table `tbl_csdl_workflow_steps`
--
ALTER TABLE `tbl_csdl_workflow_steps`
  MODIFY `step_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;

--
-- AUTO_INCREMENT for table `tbl_csdl_year_levels`
--
ALTER TABLE `tbl_csdl_year_levels`
  MODIFY `year_level_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=12;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `tbl_csdl_account_security`
--
ALTER TABLE `tbl_csdl_account_security`
  ADD CONSTRAINT `fk_security_employee` FOREIGN KEY (`security_employee_id`) REFERENCES `tbl_csdl_employees` (`employee_id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_security_role` FOREIGN KEY (`security_role_id`) REFERENCES `tbl_csdl_roles` (`role_id`),
  ADD CONSTRAINT `fk_security_student` FOREIGN KEY (`security_student_id`) REFERENCES `tbl_csdl_students` (`student_id`) ON DELETE CASCADE;

--
-- Constraints for table `tbl_csdl_audit_log`
--
ALTER TABLE `tbl_csdl_audit_log`
  ADD CONSTRAINT `fk_audit_log_employee` FOREIGN KEY (`audit_log_employee_id`) REFERENCES `tbl_csdl_employees` (`employee_id`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_audit_log_student` FOREIGN KEY (`audit_log_student_id`) REFERENCES `tbl_csdl_students` (`student_id`) ON DELETE SET NULL;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
