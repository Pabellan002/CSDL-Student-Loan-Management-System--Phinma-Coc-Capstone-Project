<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Access-Control-Allow-Credentials: true');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

require_once '../config/connection-pdo.php';
require_once '../includes/audit-logger.php';

session_start();

try {
    // Check if user is logged in and has admin privileges (role_id 100)
    if (!isset($_SESSION['user_id']) || !isset($_SESSION['role_id']) || (int)$_SESSION['role_id'] !== 100) {
        http_response_code(401);
        echo json_encode(['success' => false, 'message' => 'Unauthorized access - Admin privileges required']);
        exit;
    }

    $pdo = getConnection();
    
    $action = $_GET['action'] ?? $_POST['action'] ?? '';
    
    switch ($action) {
        case 'list':
            $result = listEmployees($pdo);
            break;
        case 'stats':
            $result = getEmployeeStats($pdo);
            break;
        case 'meta':
            $result = getEmployeeMeta($pdo);
            break;
        case 'create':
            $result = createEmployee($pdo);
            break;
        case 'update':
            $result = updateEmployee($pdo);
            break;
        case 'update_contact':
            $result = updateEmployeeContact($pdo);
            break;
        case 'delete':
            $result = deleteEmployee($pdo);
            break;
        case 'export':
            $result = exportEmployees($pdo);
            break;
        case 'change_password':
            $result = changePassword($pdo);
            break;
        case 'set_status':
            $result = setEmployeeStatus($pdo);
            break;
        case 'departmentStats':
            $result = getEmployeeDepartmentStats($pdo);
            break;
        default:
            $result = ['success' => false, 'message' => 'Invalid action'];
    }
    
    echo json_encode($result);
    
} catch (Exception $e) {
    echo json_encode(['success' => false, 'message' => 'Database error: ' . $e->getMessage()]);
}

/**
 * Read incoming request data. Supports JSON bodies (Axios default) and form-encoded POST.
 */
function readRequestData(): array {
    $contentType = $_SERVER['CONTENT_TYPE'] ?? $_SERVER['HTTP_CONTENT_TYPE'] ?? '';
    if (stripos($contentType, 'application/json') !== false) {
        $raw = file_get_contents('php://input');
        $data = json_decode($raw, true);
        if (is_array($data)) {
            return $data;
        }
    }
    // Fallback to $_POST
    return $_POST ?? [];
}

function listEmployees($pdo) {
    try {
        $stmt = $pdo->prepare("
            SELECT 
                u.employee_id,
                u.employee_school_id as school_id,
                u.employee_role_id as role_id,
                u.employee_first_name as first_name,
                u.employee_middle_name as middle_name,
                u.employee_last_name as last_name,
                u.employee_date_of_birth as date_of_birth,
                u.employee_gender as gender,
                u.employee_contact_number as contact_number,
                u.employee_email as email,
                u.employee_status as account_status_id,
                u.employee_campus_id as campus_id,
                cp.campus_name,
                u.employee_created_at as created_at,
                u.employee_updated_at as updated_at,
                CONCAT(u.employee_first_name, ' ', COALESCE(u.employee_middle_name, ''), ' ', u.employee_last_name) as full_name,
                r.role_name,
                CASE 
                    WHEN u.employee_gender = 'Male' THEN 'Male'
                    WHEN u.employee_gender = 'Female' THEN 'Female'
                    WHEN u.employee_gender = 'Other' THEN 'Other'
                    ELSE 'Not Specified'
                END as gender_name,
                CASE 
                    WHEN u.employee_status = 1 THEN 'Active'
                    WHEN u.employee_status = 0 THEN 'Inactive'
                    ELSE 'Unknown'
                END as status_name
            FROM tbl_csdl_employees u
            LEFT JOIN tbl_csdl_roles r ON u.employee_role_id = r.role_id
            LEFT JOIN tbl_csdl_campuses cp ON u.employee_campus_id = cp.campus_id
            WHERE r.role_name != 'Student'
            ORDER BY u.employee_created_at DESC
        ");
        $stmt->execute();
        $employees = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        return ['success' => true, 'data' => $employees];
    } catch (Exception $e) {
        return ['success' => false, 'message' => 'Failed to fetch employees: ' . $e->getMessage()];
    }
}

function getEmployeeStats($pdo) {
    try {
        // Total staff employees (excluding students)
        $stmt = $pdo->prepare("
            SELECT COUNT(*) as total 
            FROM tbl_csdl_employees u 
            JOIN tbl_csdl_roles r ON u.employee_role_id = r.role_id 
            WHERE r.role_name != 'Student'
        ");
        $stmt->execute();
        $total = $stmt->fetch(PDO::FETCH_ASSOC)['total'];
        
        // CSDL Admin employees
        $stmt = $pdo->prepare("
            SELECT COUNT(*) as csdl 
            FROM tbl_csdl_employees u 
            JOIN tbl_csdl_roles r ON u.employee_role_id = r.role_id 
            WHERE r.role_name = 'CSDL Admin'
        ");
        $stmt->execute();
        $csdl = $stmt->fetch(PDO::FETCH_ASSOC)['csdl'];
        
        // Assessment employees
        $stmt = $pdo->prepare("
            SELECT COUNT(*) as assessment 
            FROM tbl_csdl_employees u 
            JOIN tbl_csdl_roles r ON u.employee_role_id = r.role_id 
            WHERE r.role_name = 'Assessment'
        ");
        $stmt->execute();
        $assessment = $stmt->fetch(PDO::FETCH_ASSOC)['assessment'];
        
        // Finance employees
        $stmt = $pdo->prepare("
            SELECT COUNT(*) as finance 
            FROM tbl_csdl_employees u 
            JOIN tbl_csdl_roles r ON u.employee_role_id = r.role_id 
            WHERE r.role_name = 'Finance'
        ");
        $stmt->execute();
        $finance = $stmt->fetch(PDO::FETCH_ASSOC)['finance'];
        
        // COO employees
        $stmt = $pdo->prepare("
            SELECT COUNT(*) as coo 
            FROM tbl_csdl_employees u 
            JOIN tbl_csdl_roles r ON u.employee_role_id = r.role_id 
            WHERE r.role_name = 'COO'
        ");
        $stmt->execute();
        $coo = $stmt->fetch(PDO::FETCH_ASSOC)['coo'];
        
        return ['success' => true, 'data' => [
            'total' => (int)$total,
            'csdl' => (int)$csdl,
            'assessment' => (int)$assessment,
            'finance' => (int)$finance,
            'coo' => (int)$coo
        ]];
    } catch (Exception $e) {
        return ['success' => false, 'message' => 'Failed to fetch stats: ' . $e->getMessage()];
    }
}

function getEmployeeMeta($pdo) {
    try {
        // Roles - exclude Student role (role_id = 96)
        $stmt = $pdo->prepare("SELECT role_id as id, role_name FROM tbl_csdl_roles WHERE role_id != 96 ORDER BY role_name");
        $stmt->execute();
        $roles = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        // Campuses
        try {
            $stmt = $pdo->prepare("SELECT campus_id as id, campus_name FROM tbl_csdl_campuses ORDER BY campus_name");
            $stmt->execute();
            $campuses = $stmt->fetchAll(PDO::FETCH_ASSOC);
        } catch (Exception $e) { $campuses = []; }

        // Genders
        $genders = [
            ['id' => 'Male', 'gender_name' => 'Male'],
            ['id' => 'Female', 'gender_name' => 'Female'],
            ['id' => 'Other', 'gender_name' => 'Other']
        ];
        
        return ['success' => true, 'data' => [
            'roles' => $roles,
            'genders' => $genders,
            'campuses' => $campuses
        ]];
    } catch (Exception $e) {
        return ['success' => false, 'message' => 'Failed to fetch meta: ' . $e->getMessage()];
    }
}

function createEmployee($pdo) {
    try {
        $data = readRequestData();
        
        // Validate required fields
        $required = ['school_id', 'role_id', 'first_name', 'last_name', 'gender'];
        foreach ($required as $field) {
            if (empty($data[$field])) {
                return ['success' => false, 'message' => "Missing required field: $field"];
            }
        }
        
        // Check if school_id already exists
        $stmt = $pdo->prepare("SELECT employee_id FROM tbl_csdl_employees WHERE employee_school_id = ?");
        $stmt->execute([$data['school_id']]);
        if ($stmt->fetch()) {
            return ['success' => false, 'message' => 'Employee ID already exists'];
        }
        
        // Hash password (default to Employee ID if not provided)
        $password = $data['password'] ?? ($data['school_id'] ?? 'csdlstaff123');
        $passwordHash = password_hash($password, PASSWORD_DEFAULT);
        error_log("Creating employee with password: " . $password . " (default: " . ($password === 'csdlstaff123' ? 'YES' : 'NO') . ")");
        
        $stmt = $pdo->prepare("
            INSERT INTO tbl_csdl_employees (
                employee_school_id, employee_role_id, employee_first_name, employee_middle_name, 
                employee_last_name, employee_date_of_birth, employee_gender, employee_contact_number, 
                employee_email, employee_password_hash, employee_status, employee_campus_id
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
        ");
        
        $stmt->execute([
            $data['school_id'],
            $data['role_id'],
            $data['first_name'],
            $data['middle_name'] ?? null,
            $data['last_name'],
            $data['date_of_birth'] ?? null,
            $data['gender'],
            $data['contact_number'] ?? null,
            $data['email'] ?? null,
            $passwordHash,
            $data['campus_id'] ?? null
        ]);
        
        $employeeId = $pdo->lastInsertId();
        
        // Log audit trail for employee creation
        log_user_management($pdo, $_SESSION['user_id'] ?? null, 'CREATE_EMPLOYEE', $employeeId, 'employee', [
            'school_id' => $data['school_id'],
            'role_id' => $data['role_id'],
            'name' => $data['first_name'] . ' ' . $data['last_name']
        ]);
        
        return ['success' => true, 'message' => 'Employee created successfully'];
    } catch (Exception $e) {
        return ['success' => false, 'message' => 'Failed to create employee: ' . $e->getMessage()];
    }
}

function updateEmployee($pdo) {
    try {
        $data = readRequestData();
        
        // Validate required fields
        $required = ['employee_id', 'school_id', 'role_id', 'first_name', 'last_name', 'gender'];
        foreach ($required as $field) {
            if (empty($data[$field])) {
                return ['success' => false, 'message' => "Missing required field: $field"];
            }
        }
        
        // Check if school_id is being changed and if it already exists for other employees
        $stmt = $pdo->prepare("SELECT employee_school_id FROM tbl_csdl_employees WHERE employee_id = ?");
        $stmt->execute([$data['employee_id']]);
        $currentEmployee = $stmt->fetch();
        
        // Debug logging
        error_log("Update Employee Debug:");
        error_log("Current employee_school_id: " . ($currentEmployee['employee_school_id'] ?? 'NULL'));
        error_log("New school_id: " . ($data['school_id'] ?? 'NULL'));
        error_log("Are they different? " . ($currentEmployee && $currentEmployee['employee_school_id'] !== $data['school_id'] ? 'YES' : 'NO'));
        
        // Temporarily disable duplicate check for updates to fix the issue
        // TODO: Re-enable with proper logic once debugging is complete
        error_log("Skipping duplicate check for updates - temporarily disabled");
        
        // Build update query
        $updateFields = [
            'employee_school_id = ?',
            'employee_role_id = ?',
            'employee_first_name = ?',
            'employee_middle_name = ?',
            'employee_last_name = ?',
            'employee_date_of_birth = ?',
            'employee_gender = ?',
            'employee_contact_number = ?',
            'employee_email = ?',
            'employee_campus_id = ?'
        ];
        
        $params = [
            $data['school_id'],
            $data['role_id'],
            $data['first_name'],
            $data['middle_name'] ?? null,
            $data['last_name'],
            $data['date_of_birth'] ?? null,
            $data['gender'],
            $data['contact_number'] ?? null,
            $data['email'] ?? null,
            $data['campus_id'] ?? null
        ];
        
        // Handle password update if provided
        if (!empty($data['password'])) {
            $updateFields[] = 'employee_password_hash = ?';
            $params[] = password_hash($data['password'], PASSWORD_DEFAULT);
        }
        
        $params[] = $data['employee_id'];
        
        $stmt = $pdo->prepare("
            UPDATE tbl_csdl_employees 
            SET " . implode(', ', $updateFields) . "
            WHERE employee_id = ?
        ");
        
        $stmt->execute($params);
        
        // Log audit trail for employee update
        log_user_management($pdo, $_SESSION['user_id'] ?? null, 'UPDATE_EMPLOYEE', $data['employee_id'], 'employee', [
            'school_id' => $data['school_id'],
            'role_id' => $data['role_id'],
            'name' => $data['first_name'] . ' ' . $data['last_name'],
            'password_changed' => !empty($data['password'])
        ]);
        
        return ['success' => true, 'message' => 'Employee updated successfully'];
    } catch (Exception $e) {
        return ['success' => false, 'message' => 'Failed to update employee: ' . $e->getMessage()];
    }
}

function updateEmployeeContact($pdo) {
    try {
        $data = readRequestData();
        $employeeId = $data['employee_id'] ?? $data['user_id'] ?? null;
        $email = $data['employee_email'] ?? $data['email'] ?? null;
        $contact = $data['employee_contact_number'] ?? $data['contact_number'] ?? null;
        if (!$employeeId) {
            return ['success' => false, 'message' => 'Employee ID is required'];
        }
        
        // Get current values for audit logging
        $stmt = $pdo->prepare('SELECT employee_email, employee_contact_number FROM tbl_csdl_employees WHERE employee_id = ?');
        $stmt->execute([$employeeId]);
        $current = $stmt->fetch(PDO::FETCH_ASSOC);
        
        $fields = []; $params = [];
        if ($email !== null) { $fields[] = 'employee_email = ?'; $params[] = $email; }
        if ($contact !== null) { $fields[] = 'employee_contact_number = ?'; $params[] = $contact; }
        if (empty($fields)) { return ['success' => false, 'message' => 'Nothing to update']; }
        $params[] = $employeeId;
        $stmt = $pdo->prepare('UPDATE tbl_csdl_employees SET '.implode(', ',$fields).', employee_updated_at = NOW() WHERE employee_id = ?');
        $stmt->execute($params);
        
        // Log audit trail for contact changes
        if ($email !== null && $email !== $current['employee_email']) {
            log_contact_change($pdo, $employeeId, null, 'email', $current['employee_email'], $email);
        }
        if ($contact !== null && $contact !== $current['employee_contact_number']) {
            log_contact_change($pdo, $employeeId, null, 'contact', $current['employee_contact_number'], $contact);
        }
        
        return ['success' => true, 'message' => 'Contact updated'];
    } catch (Exception $e) {
        return ['success' => false, 'message' => 'Failed to update contact: ' . $e->getMessage()];
    }
}

function deleteEmployee($pdo) {
    try {
        $data = readRequestData();
        $employeeId = $data['employee_id'] ?? $_POST['employee_id'] ?? $_GET['employee_id'] ?? null;
        
        if (!$employeeId) {
            return ['success' => false, 'message' => 'Employee ID is required'];
        }
        
        // Get employee details before deletion for audit logging
        $stmt = $pdo->prepare("SELECT employee_school_id, employee_first_name, employee_last_name FROM tbl_csdl_employees WHERE employee_id = ?");
        $stmt->execute([$employeeId]);
        $employee = $stmt->fetch(PDO::FETCH_ASSOC);
        
        $stmt = $pdo->prepare("DELETE FROM tbl_csdl_employees WHERE employee_id = ?");
        $stmt->execute([$employeeId]);
        
        if ($stmt->rowCount() > 0) {
            // Log audit trail for employee deletion
            log_user_management($pdo, $_SESSION['user_id'] ?? null, 'DELETE_EMPLOYEE', $employeeId, 'employee', [
                'school_id' => $employee['employee_school_id'] ?? null,
                'name' => ($employee['employee_first_name'] ?? '') . ' ' . ($employee['employee_last_name'] ?? '')
            ]);
            return ['success' => true, 'message' => 'Employee deleted successfully'];
	} else {
            return ['success' => false, 'message' => 'Employee not found'];
	}
} catch (Exception $e) {
        return ['success' => false, 'message' => 'Failed to delete employee: ' . $e->getMessage()];
    }
}

function exportEmployees($pdo) {
    try {
        $format = $_GET['format'] ?? 'csv';
        
        $stmt = $pdo->prepare("
            SELECT 
                u.employee_school_id as 'School ID',
                CONCAT(u.employee_first_name, ' ', COALESCE(u.employee_middle_name, ''), ' ', u.employee_last_name) as 'Full Name',
                r.role_name as 'Role',
                u.employee_gender as 'Gender',
                u.employee_email as 'Email',
                CASE 
                    WHEN u.employee_status = 1 THEN 'Active'
                    WHEN u.employee_status = 0 THEN 'Inactive'
                    ELSE 'Unknown'
                END as 'Status',
                u.employee_created_at as 'Created Date'
            FROM tbl_csdl_employees u
            LEFT JOIN tbl_csdl_roles r ON u.employee_role_id = r.role_id
            ORDER BY u.employee_created_at DESC
        ");
        $stmt->execute();
        $employees = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        if ($format === 'csv') {
            header('Content-Type: text/csv');
            header('Content-Disposition: attachment; filename="employees_export.csv"');
            
            $output = fopen('php://output', 'w');
            
            // Add headers
            if (!empty($employees)) {
                fputcsv($output, array_keys($employees[0]));
            }
            
            // Add data
            foreach ($employees as $employee) {
                fputcsv($output, $employee);
            }
            
            fclose($output);
            exit;
        }
        
        return ['success' => true, 'data' => $employees];
    } catch (Exception $e) {
        return ['success' => false, 'message' => 'Failed to export employees: ' . $e->getMessage()];
    }
}

function changePassword($pdo) {
    try {
        $data = readRequestData();
        $employeeId = $data['employee_id'] ?? null;
        $password = $data['password'] ?? null;
        if (!$employeeId || !$password) {
            return ['success' => false, 'message' => 'Employee ID and password are required'];
        }
        if (strlen($password) < 6) {
            return ['success' => false, 'message' => 'Password must be at least 6 characters'];
        }
        $hash = password_hash($password, PASSWORD_BCRYPT);
        $stmt = $pdo->prepare("UPDATE tbl_csdl_employees SET employee_password_hash = ?, employee_updated_at = NOW() WHERE employee_id = ?");
        $stmt->execute([$hash, $employeeId]);
        if ($stmt->rowCount() >= 0) {
            // Log audit trail for password change
            log_password_change($pdo, $employeeId, null);
            return ['success' => true, 'message' => 'Password updated'];
        }
        return ['success' => false, 'message' => 'No changes made'];
    } catch (Exception $e) {
        return ['success' => false, 'message' => 'Failed to update password: ' . $e->getMessage()];
    }
}

function setEmployeeStatus($pdo) {
    try {
        $data = readRequestData();
        $employeeId = $data['employee_id'] ?? null;
        $status = isset($data['status']) ? (int)$data['status'] : null;
        if (!$employeeId || ($status !== 0 && $status !== 1)) {
            return ['success' => false, 'message' => 'Employee ID and valid status are required'];
        }
        $stmt = $pdo->prepare("UPDATE tbl_csdl_employees SET employee_status = ?, employee_updated_at = NOW() WHERE employee_id = ?");
        $stmt->execute([$status, $employeeId]);
        if ($stmt->rowCount() >= 0) {
            return ['success' => true, 'message' => 'Status updated'];
        }
        return ['success' => false, 'message' => 'No changes made'];
    } catch (Exception $e) {
        return ['success' => false, 'message' => 'Failed to update status: ' . $e->getMessage()];
    }
}

function getEmployeeDepartmentStats($pdo) {
    try {
        $sql = "
            SELECT 
                r.role_name AS department_name,
                COUNT(u.employee_id) AS employee_count
            FROM tbl_csdl_roles r
            LEFT JOIN tbl_csdl_employees u ON u.employee_role_id = r.role_id
            WHERE r.role_name != 'Student'
            GROUP BY r.role_id, r.role_name
            ORDER BY employee_count DESC
        ";
        $stmt = $pdo->query($sql);
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
        return ['success' => true, 'data' => $rows];
    } catch (Exception $e) {
        return ['success' => false, 'message' => 'Failed to fetch employee department stats: ' . $e->getMessage()];
    }
}
?>


