<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

require_once '../config/connection-pdo.php';

session_start();

try {
    // Check if user is logged in and is a student
    error_log("Session data: " . print_r($_SESSION, true));
    if (!isset($_SESSION['user_id']) || !isset($_SESSION['role_id']) || $_SESSION['role_id'] != 96) {
        error_log("Unauthorized access - user_id: " . ($_SESSION['user_id'] ?? 'not set') . ", role_id: " . ($_SESSION['role_id'] ?? 'not set'));
        http_response_code(401);
        echo json_encode(['success' => false, 'message' => 'Unauthorized access']);
        exit;
    }

    $student_id = $_SESSION['user_id'];
    
    // Get PDO connection using the function from connection-pdo.php
    try {
        $pdo = getConnection();
        // Start transaction
        $pdo->beginTransaction();
    } catch (Exception $e) {
        error_log("Database connection error: " . $e->getMessage());
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Database connection failed']);
        exit;
    }

    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        try {
            // Handle FormData (multipart/form-data) - this is what the form sends
            $input = $_POST;
            
            // Debug: Log the received data
            error_log("Received POST data keys: " . json_encode(array_keys($input)));
            error_log("Received POST data values: " . json_encode($input));
            if (!empty($_FILES)) {
                error_log("Received FILES data keys: " . json_encode(array_keys($_FILES)));
                foreach ($_FILES as $key => $file) {
                    error_log("File $key: " . json_encode($file));
                }
            }

        // Validate required fields for PHINMA COC form
        $required_fields = [
            'dataConsent', 'applicationPeriod', 'loanReason', 
            'amountCanPay', 'paymentDate', 'parentName', 'relationship', 'parentContact', 'documentType'
        ];
        
        // Check declaration separately (checkbox)
        if (!isset($input['declaration']) || $input['declaration'] !== 'on') {
            error_log("Declaration checkbox not checked. Received: " . ($input['declaration'] ?? 'not set'));
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'You must agree to the declaration to continue']);
            exit;
        }
        
         
        
        foreach ($required_fields as $field) {
            if (empty($input[$field])) {
                error_log("Missing required field: $field");
                error_log("Available fields: " . implode(', ', array_keys($input)));
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => "Please fill in all required fields. Missing: $field"]);
                exit;
            }
        }

        // Validate data consent
        if (!isset($input['dataConsent']) || $input['dataConsent'] !== 'agree') {
            error_log("Data consent not agreed to. Value: " . ($input['dataConsent'] ?? 'not set'));
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'You must agree to the data consent to continue']);
            exit;
        }

        // Validate amount can pay
        $amount_can_pay = floatval($input['amountCanPay']);
        error_log("Amount can pay: " . $input['amountCanPay'] . " (converted to: " . $amount_can_pay . ")");
        if ($amount_can_pay < 0) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Amount you can pay cannot be negative']);
            exit;
        }

        // Validate payment date (must be in the future)
        error_log("Payment date received: " . $input['paymentDate']);
        $payment_date = new DateTime($input['paymentDate']);
        $today = new DateTime();
        error_log("Payment date parsed: " . $payment_date->format('Y-m-d'));
        error_log("Today: " . $today->format('Y-m-d'));
        if ($payment_date <= $today) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Payment date must be in the future']);
            exit;
        }

        // Check if student has existing active loans
        $stmt = $pdo->prepare("
            SELECT COUNT(*) as active_loans 
            FROM tbl_csdl_loans 
            WHERE loan_student_id = ? AND loan_status_id IN (1, 2, 3)
        ");
        $stmt->execute([$student_id]);
        $active_loans = $stmt->fetch(PDO::FETCH_ASSOC)['active_loans'];

        if ($active_loans >= 3) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'You can only have up to 3 active loans at a time']);
            exit;
        }

        // Check if student has outstanding balance
        $stmt = $pdo->prepare("
            SELECT COALESCE(SUM(balance_remaining_balance), 0) as outstanding_balance 
            FROM tbl_csdl_balances b
            WHERE b.balance_student_id = ? AND b.balance_remaining_balance > 0
        ");
        $stmt->execute([$student_id]);
        $outstanding_balance = $stmt->fetch(PDO::FETCH_ASSOC)['outstanding_balance'];

        if ($outstanding_balance > 10000) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'You have an outstanding balance of ₱' . number_format($outstanding_balance, 2) . '. Please settle this first.']);
            exit;
        }

        // Get student information
        $stmt = $pdo->prepare("
            SELECT s.*, p.program_name, yl.year_level_name, cam.campus_name, sch.scholarship_name
            FROM tbl_csdl_students s
            LEFT JOIN tbl_csdl_programs p ON s.student_program_id = p.program_id
            LEFT JOIN tbl_csdl_year_levels yl ON s.student_year_level_id = yl.year_level_id
            LEFT JOIN tbl_csdl_campuses cam ON s.student_campus_id = cam.campus_id
            LEFT JOIN tbl_csdl_scholarships sch ON s.student_scholarship_id = sch.scholarship_id
            WHERE s.student_id = ?
        ");
        $stmt->execute([$student_id]);
        $student = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$student) {
            error_log("Student not found with ID: " . $student_id);
            http_response_code(404);
            echo json_encode(['success' => false, 'message' => 'Student not found']);
            exit;
        }
        
        error_log("Student found: " . json_encode([
            'student_id' => $student['student_id'],
            'student_school_id' => $student['student_school_id'],
            'student_first_name' => $student['student_first_name'],
            'student_last_name' => $student['student_last_name']
        ]));

        // Create or get guardian record based on student input
        $guardian_name = $input['parentName'];
        $guardian_contact = $input['parentContact'];
        $guardian_relationship_id = (int)$input['relationship'];
        
        // Check if guardian already exists for this student
        $stmt = $pdo->prepare("
            SELECT guardian_id FROM tbl_csdl_guardians 
            WHERE guardian_student_id = ? AND guardian_is_primary = 1
        ");
        $stmt->execute([$student_id]);
        $existing_guardian = $stmt->fetch(PDO::FETCH_ASSOC);
        
        if ($existing_guardian) {
            // Update existing guardian
            $stmt = $pdo->prepare("
                UPDATE tbl_csdl_guardians SET 
                guardian_name = ?, 
                guardian_contact = ?, 
                guardian_relationship_id = ?
                WHERE guardian_id = ?
            ");
            $stmt->execute([$guardian_name, $guardian_contact, $guardian_relationship_id, $existing_guardian['guardian_id']]);
            $guardian_id = $existing_guardian['guardian_id'];
            error_log("Updated existing guardian with ID: " . $guardian_id);
        } else {
            // Create new guardian
            $stmt = $pdo->prepare("
                INSERT INTO tbl_csdl_guardians (
                    guardian_student_id, 
                    guardian_name, 
                    guardian_contact, 
                    guardian_relationship_id, 
                    guardian_is_primary, 
                    guardian_is_active
                ) VALUES (?, ?, ?, ?, 1, 1)
            ");
            $stmt->execute([$student_id, $guardian_name, $guardian_contact, $guardian_relationship_id]);
            $guardian_id = $pdo->lastInsertId();
            error_log("Created new guardian with ID: " . $guardian_id);
        }

        // Get balance information for the current school year
        $stmt = $pdo->prepare("
            SELECT balance_id FROM tbl_csdl_balances 
            WHERE balance_student_id = ? 
            ORDER BY balance_created_at DESC 
            LIMIT 1
        ");
        $stmt->execute([$student_id]);
        $balance = $stmt->fetch(PDO::FETCH_ASSOC);

        // If no balance record exists, create a default one
        if (!$balance) {
            $stmt = $pdo->prepare("
                INSERT INTO tbl_csdl_balances (
                    balance_student_id, 
                    balance_sy_id, 
                    balance_total_balance, 
                    balance_remaining_balance, 
                    balance_current_balance,
                    balance_as_of_date
                ) VALUES (?, 3, 0.00, 0.00, 0.00, CURDATE())
            ");
            $stmt->execute([$student_id]);
            $balance_id = $pdo->lastInsertId();
            error_log("Created new balance record with ID: " . $balance_id);
        } else {
            $balance_id = $balance['balance_id'];
            error_log("Using existing balance record with ID: " . $balance_id);
        }

        // Handle file upload if present
        $valid_id_filename = null;
        if (isset($_FILES['validIdFile']) && $_FILES['validIdFile']['error'] === UPLOAD_ERR_OK) {
            error_log("File upload detected: " . print_r($_FILES['validIdFile'], true));
            $file = $_FILES['validIdFile'];
            
            // Validate file type
            $allowed_types = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];
            if (!in_array($file['type'], $allowed_types)) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Invalid file type. Only JPG, PNG, and PDF files are allowed']);
                exit;
            }
            
            // Validate file size (max 5MB)
            if ($file['size'] > 5 * 1024 * 1024) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'File size too large. Maximum size is 5MB']);
                exit;
            }
            
            // Generate unique filename
            $file_extension = pathinfo($file['name'], PATHINFO_EXTENSION);
            $valid_id_filename = 'valid_id_' . $student_id . '_' . time() . '.' . $file_extension;
            
            // Create upload directory if it doesn't exist
            $upload_dir = '../../uploads/valid_ids/';
            if (!is_dir($upload_dir)) {
                if (!mkdir($upload_dir, 0755, true)) {
                    error_log("Failed to create upload directory: " . $upload_dir);
                    http_response_code(500);
                    echo json_encode(['success' => false, 'message' => 'Failed to create upload directory']);
                    exit;
                }
            }
            
            // Check if directory is writable
            if (!is_writable($upload_dir)) {
                error_log("Upload directory is not writable: " . $upload_dir);
                http_response_code(500);
                echo json_encode(['success' => false, 'message' => 'Upload directory is not writable']);
                exit;
            }
            
            // Move uploaded file
            $upload_path = $upload_dir . $valid_id_filename;
            if (!move_uploaded_file($file['tmp_name'], $upload_path)) {
                error_log("Failed to move uploaded file from " . $file['tmp_name'] . " to " . $upload_path);
                http_response_code(500);
                echo json_encode(['success' => false, 'message' => 'Failed to upload file']);
                exit;
            }
            error_log("File uploaded successfully to: " . $upload_path);
        }

        // Generate loan application number
        $loan_application_no = 'LOAN-' . date('Y') . '-' . str_pad($student_id, 6, '0', STR_PAD_LEFT) . '-' . time();

        // Insert loan application into tbl_csdl_loans
        try {
            $stmt = $pdo->prepare("
                INSERT INTO tbl_csdl_loans (
                    loan_application_no,
                    loan_student_id,
                    loan_guardian_id,
                    loan_balance_id,
                    loan_amount_can_pay,
                    loan_reason,
                    loan_app_period_id,
                    loan_status_id,
                    loan_current_step_id,
                    loan_application_date,
                    loan_promised_payment_date,
                    loan_data_privacy_consent,
                    loan_promissory_agreement,
                    loan_created_by,
                    loan_created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURDATE(), ?, 1, 1, ?, NOW())
            ");

            $loan_status_id = 1; // Pending
            $current_step_id = 1; // CSDL Verification step

            error_log("Inserting loan with data: " . json_encode([
                'loan_application_no' => $loan_application_no,
                'student_id' => $student_id,
                'guardian_id' => $guardian_id,
                'balance_id' => $balance_id,
                'amount_can_pay' => $amount_can_pay,
                'loan_reason' => $input['loanReason'],
                'app_period_id' => $input['applicationPeriod']
            ]));

            $stmt->execute([
                $loan_application_no,
                $student_id,
                $guardian_id,
                $balance_id,
                $amount_can_pay,
                $input['loanReason'],
                $input['applicationPeriod'],
                $loan_status_id,
                $current_step_id,
                $input['paymentDate'],
                $student_id
            ]);

            $loan_id = $pdo->lastInsertId();
            error_log("Loan inserted successfully with ID: " . $loan_id);
        } catch (Exception $e) {
            error_log("Error inserting loan: " . $e->getMessage());
            throw $e;
        }

        // Insert loan document for the uploaded valid ID
        if ($valid_id_filename) {
            try {
                // Insert document without AI validation for now
                $stmt = $pdo->prepare("
                    INSERT INTO tbl_csdl_loan_documents (
                        loan_document_loan_id,
                        loan_document_doc_type_id,
                        loan_document_file_name,
                        loan_document_file_path,
                        loan_document_uploaded_by,
                        loan_document_is_verified
                    ) VALUES (?, ?, ?, ?, ?, ?)
                ");

                $doc_type_id = (int)$input['documentType']; // Get selected document type
                $original_filename = $_FILES['validIdFile']['name'];
                $file_path = 'uploads/valid_ids/' . $valid_id_filename;
                $file_type = $_FILES['validIdFile']['type'];
                $file_size = $_FILES['validIdFile']['size'];
                
                // Set default verification status (will be updated later with AI validation)
                $is_verified = 0; // Not verified yet
                $verification_notes = 'Document uploaded - AI validation pending';

                error_log("Inserting document: " . json_encode([
                    'loan_id' => $loan_id,
                    'doc_type_id' => $doc_type_id,
                    'filename' => $valid_id_filename
                ]));

                $stmt->execute([
                    $loan_id,
                    $doc_type_id,
                    $valid_id_filename,
                    $file_path,
                    $student_id,
                    $is_verified
                ]);
                error_log("Document inserted successfully");
                
            } catch (Exception $e) {
                error_log("Error inserting document: " . $e->getMessage());
                throw $e;
            }
        }

        // Insert loan tracking record
        try {
            $stmt = $pdo->prepare("
                INSERT INTO tbl_csdl_loan_tracking (
                    loan_tracking_loan_id,
                    loan_tracking_step_id,
                    loan_tracking_action,
                    loan_tracking_remarks,
                    loan_tracking_updated_by
                ) VALUES (?, ?, ?, ?, ?)
            ");

            $action = 'Application Submitted';
            $remarks = 'Student loan application submitted for ' . $input['applicationPeriod'] . '. Amount can pay: PHP ' . number_format($amount_can_pay, 2);

            $stmt->execute([
                $loan_id,
                $current_step_id,
                $action,
                $remarks,
                $student_id
            ]);
            error_log("Tracking record inserted successfully");
        } catch (Exception $e) {
            error_log("Error inserting tracking record: " . $e->getMessage());
            throw $e;
        }

        // Create initial approval record for CSDL step
        try {
            $stmt = $pdo->prepare("
                INSERT INTO tbl_csdl_loan_approvals (
                    approval_loan_id,
                    approval_step_id,
                    approval_role_id,
                    approval_status_id,
                    approval_created_at
                ) VALUES (?, ?, ?, 1, NOW())
            ");

            $stmt->execute([
                $loan_id,
                1, // CSDL Verification step
                100  // CSDL Admin role (role_id 100)
            ]);
            error_log("Approval record inserted successfully");
        } catch (Exception $e) {
            error_log("Error inserting approval record: " . $e->getMessage());
            throw $e;
        }

        // Notify CSDL staff via Web Push (first step in workflow)
        try {
            $title = 'New PHINMA COC Loan Application - CSDL Verification Required';
            $message = "Student {$student['student_first_name']} {$student['student_last_name']} ({$student['student_school_id']}) has submitted a loan application for " . $input['applicationPeriod'] . ". Amount they can pay: PHP " . number_format($amount_can_pay, 2) . ". Application No: {$loan_application_no}";

            // Get CSDL staff (role_id 100)
            $csdl_stmt = $pdo->prepare("SELECT employee_id FROM tbl_csdl_employees WHERE employee_role_id = 100");
            $csdl_stmt->execute();
            $csdl_staff = $csdl_stmt->fetchAll(PDO::FETCH_ASSOC);

            $userIds = [];
            foreach ($csdl_staff as $staff) {
                $userIds[] = (int)$staff['employee_id'];
            }
            // Attempt web push to subscribed CSDL users
            // Use new unified push-send endpoint; send to each CSDL staff user
            foreach ($userIds as $targetUserId) {
                try {
                    $sendUrl = $_SERVER['REQUEST_SCHEME'] . '://' . $_SERVER['HTTP_HOST'] . dirname($_SERVER['SCRIPT_NAME']) . '/../notifications/push-send.php';
                } catch (Throwable $e) {
                    $sendUrl = '/csdl_student_loan/api/notifications/push-send.php';
                }
                $payload = json_encode([
                    'title' => 'CSDL: New Loan Application',
                    'message' => $message,
                    'loan_id' => $loan_id,
                    'workflow_step_id' => 1
                ]);
                try {
                    $ch = curl_init($sendUrl);
                    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
                    curl_setopt($ch, CURLOPT_POST, true);
                    curl_setopt($ch, CURLOPT_HTTPHEADER, ['Content-Type: application/json']);
                    curl_setopt($ch, CURLOPT_POSTFIELDS, $payload);
                    curl_setopt($ch, CURLOPT_TIMEOUT, 3);
                    curl_exec($ch);
                    curl_close($ch);
                } catch (Throwable $e) {
                    // ignore push failures
                }
            }
            error_log("Web push queued to " . count($csdl_staff) . " CSDL staff members");
        } catch (Exception $e) {
            error_log("Error sending web push: " . $e->getMessage());
            // Don't throw here as notifications are not critical
        }

        // Commit transaction
        $pdo->commit();
        
        $response = [
            'success' => true,
            'message' => 'Loan application submitted successfully',
            'loan_id' => $loan_id,
            'application_no' => $loan_application_no,
            'status' => 'Pending'
        ];

        echo json_encode($response);
        
        } catch (Exception $e) {
            if (isset($pdo)) {
                $pdo->rollBack();
            }
            error_log("Error in POST processing: " . $e->getMessage());
            error_log("Stack trace: " . $e->getTraceAsString());
            http_response_code(500);
            echo json_encode([
                'success' => false, 
                'message' => 'Error processing loan application: ' . $e->getMessage()
            ]);
        }

    } else {
        http_response_code(405);
        echo json_encode(['success' => false, 'message' => 'Method not allowed']);
    }

} catch (PDOException $e) {
    if (isset($pdo)) {
        $pdo->rollBack();
    }
    error_log("Database error: " . $e->getMessage());
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Database error occurred']);
} catch (Exception $e) {
    if (isset($pdo)) {
        $pdo->rollBack();
    }
    error_log("Loan application error: " . $e->getMessage());
    error_log("Stack trace: " . $e->getTraceAsString());
    http_response_code(500);
    echo json_encode([
        'success' => false, 
        'message' => 'An error occurred while processing your loan application: ' . $e->getMessage()
    ]);
} catch (Error $e) {
    if (isset($pdo)) {
        $pdo->rollBack();
    }
    error_log("Fatal error in loan application: " . $e->getMessage());
    error_log("Stack trace: " . $e->getTraceAsString());
    http_response_code(500);
    echo json_encode([
        'success' => false, 
        'message' => 'A system error occurred. Please try again later.'
    ]);
}


?>
