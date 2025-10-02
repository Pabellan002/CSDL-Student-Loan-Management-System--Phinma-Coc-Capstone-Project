<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

require_once '../config/connection-pdo.php';

session_start();

try {
    // Check if user is logged in and has appropriate role
    if (!isset($_SESSION['user_id']) || !isset($_SESSION['role_id'])) {
        http_response_code(401);
        echo json_encode(['success' => false, 'message' => 'Unauthorized access']);
        exit;
    }
    
    // Allow CSDL (100), Assessment (99), Finance (98), COO (97) roles
    $allowedRoles = [100, 99, 98, 97];
    if (!in_array($_SESSION['role_id'], $allowedRoles)) {
        http_response_code(403);
        echo json_encode(['success' => false, 'message' => 'Insufficient permissions']);
        exit;
    }

    // Get PDO connection
    try {
        $pdo = getConnection();
    } catch (Exception $e) {
        error_log("Database connection error: " . $e->getMessage());
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Database connection failed']);
        exit;
    }

    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        $operation = $_GET['operation'] ?? '';
        
        switch ($operation) {
            case 'getStats':
                // Get dashboard statistics with error handling
                $stats = [];
                
                // First, let's check what tables exist
                $tables = [];
                try {
                    $stmt = $pdo->query("SHOW TABLES LIKE 'tbl_csdl_%'");
                    $tables = $stmt->fetchAll(PDO::FETCH_COLUMN);
                } catch (Exception $e) {
                    error_log("Error checking tables: " . $e->getMessage());
                }
                
                error_log("Available tables: " . implode(', ', $tables));
                
                try {
                    // Check if students table exists and get count
                    if (in_array('tbl_csdl_students', $tables)) {
                        $stmt = $pdo->query("SELECT COUNT(*) FROM tbl_csdl_students");
                        $stats['totalStudents'] = $stmt->fetchColumn();
                    } else {
                        $stats['totalStudents'] = 0;
                    }
                } catch (Exception $e) {
                    error_log("Error getting student count: " . $e->getMessage());
                    $stats['totalStudents'] = 0;
                }
                
                try {
                    // Check if loans table exists and get counts
                    if (in_array('tbl_csdl_loans', $tables)) {
                        $stmt = $pdo->query("SELECT COUNT(*) FROM tbl_csdl_loans");
                        $stats['totalLoans'] = $stmt->fetchColumn();
                        
                        $stmt = $pdo->query("SELECT COUNT(*) FROM tbl_csdl_loans WHERE loan_status_id IN (1, 2, 3)");
                        $stats['activeLoans'] = $stmt->fetchColumn();
                        
                        $stmt = $pdo->query("SELECT COUNT(*) FROM tbl_csdl_loans WHERE loan_status_id = 1");
                        $stats['pendingApplications'] = $stmt->fetchColumn();
                        
                        $stmt = $pdo->query("SELECT COUNT(*) FROM tbl_csdl_loans WHERE loan_status_id = 4");
                        $stats['rejectedLoans'] = $stmt->fetchColumn();
                        
                        $stmt = $pdo->query("SELECT AVG(loan_amount_can_pay) FROM tbl_csdl_loans WHERE loan_amount_can_pay > 0");
                        $stats['avgLoanAmount'] = $stmt->fetchColumn() ?: 0;
                    } else {
                        $stats['totalLoans'] = 0;
                        $stats['activeLoans'] = 0;
                        $stats['pendingApplications'] = 0;
                        $stats['rejectedLoans'] = 0;
                        $stats['avgLoanAmount'] = 0;
                    }
                } catch (Exception $e) {
                    error_log("Error getting loan counts: " . $e->getMessage());
                    $stats['totalLoans'] = 0;
                    $stats['activeLoans'] = 0;
                    $stats['pendingApplications'] = 0;
                    $stats['rejectedLoans'] = 0;
                    $stats['avgLoanAmount'] = 0;
                }
                
                try {
                    // Check if employees table exists and get count
                    if (in_array('tbl_csdl_employees', $tables)) {
                        $stmt = $pdo->query("SELECT COUNT(*) FROM tbl_csdl_employees");
                        $stats['totalUsers'] = $stmt->fetchColumn();
                    } else {
                        $stats['totalUsers'] = 0;
                    }
                } catch (Exception $e) {
                    error_log("Error getting employee count: " . $e->getMessage());
                    $stats['totalUsers'] = 0;
                }
                
                try {
                    // Check if loan tracking table exists and get count
                    if (in_array('tbl_csdl_loan_tracking', $tables)) {
                        $stmt = $pdo->query("SELECT COUNT(*) FROM tbl_csdl_loan_tracking");
                        $stats['recentActivity'] = $stmt->fetchColumn();
                    } else {
                        $stats['recentActivity'] = 0;
                    }
                } catch (Exception $e) {
                    error_log("Error getting tracking count: " . $e->getMessage());
                    $stats['recentActivity'] = 0;
                }
                
                echo json_encode(['success' => true, 'data' => $stats]);
                break;

            case 'getEnrolledCounts':
                try {
                    $counts = [
                        'totalEnrolled' => 0,
                        'freshmen' => 0,
                        'upperclassmen' => 0
                    ];
                    // Check if tables exist
                    $tables = [];
                    try {
                        $stmt = $pdo->query("SHOW TABLES LIKE 'tbl_csdl_%'");
                        $tables = $stmt->fetchAll(PDO::FETCH_COLUMN);
                    } catch (Exception $e) {
                        error_log("Error checking tables: " . $e->getMessage());
                    }
                    if (in_array('tbl_csdl_students', $tables)) {
                        // Total enrolled (active students only if column exists, else all)
                        try {
                            $sql = "SELECT COUNT(*) FROM tbl_csdl_students";
                            $counts['totalEnrolled'] = (int)$pdo->query($sql)->fetchColumn();
                        } catch (Exception $e) {
                            error_log('Count totalEnrolled failed: ' . $e->getMessage());
                        }

                        // Freshmen vs Upperclassmen using year levels table if available
                        if (in_array('tbl_csdl_year_levels', $tables)) {
                            $sqlFresh = "
                                SELECT COUNT(*)
                                FROM tbl_csdl_students s
                                LEFT JOIN tbl_csdl_year_levels yl ON yl.year_level_id = s.student_year_level_id
                                WHERE COALESCE(yl.year_level_name, '') REGEXP '(?i)(^|[^a-z0-9])1st|first|fresh(wo)?man|freshmen'
                            ";
                            $sqlUpper = "
                                SELECT COUNT(*)
                                FROM tbl_csdl_students s
                                LEFT JOIN tbl_csdl_year_levels yl ON yl.year_level_id = s.student_year_level_id
                                WHERE NOT (COALESCE(yl.year_level_name, '') REGEXP '(?i)(^|[^a-z0-9])1st|first|fresh(wo)?man|freshmen')
                            ";
                            try {
                                $counts['freshmen'] = (int)$pdo->query($sqlFresh)->fetchColumn();
                                $counts['upperclassmen'] = (int)$pdo->query($sqlUpper)->fetchColumn();
                            } catch (Exception $e) {
                                error_log('Freshmen/Upperclassmen counts failed: ' . $e->getMessage());
                            }
                        }
                    }
                    echo json_encode(['success' => true, 'data' => $counts]);
                } catch (Exception $e) {
                    http_response_code(500);
                    echo json_encode(['success' => false, 'message' => 'Failed to load enrolled counts']);
                }
                break;

            case 'getApplicationCounts':
                try {
                    $data = [
                        'applicants' => 0,
                        'applications' => 0,
                        'approvedApplications' => 0
                    ];
                    // Verify tables
                    $tables = [];
                    try {
                        $stmt = $pdo->query("SHOW TABLES LIKE 'tbl_csdl_%'");
                        $tables = $stmt->fetchAll(PDO::FETCH_COLUMN);
                    } catch (Exception $e) {
                        error_log("Error checking tables: " . $e->getMessage());
                    }
                    if (in_array('tbl_csdl_loans', $tables)) {
                        try {
                            $data['applications'] = (int)$pdo->query("SELECT COUNT(*) FROM tbl_csdl_loans")->fetchColumn();
                        } catch (Exception $e) {
                            error_log('applications count failed: ' . $e->getMessage());
                        }
                        try {
                            $data['applicants'] = (int)$pdo->query("SELECT COUNT(DISTINCT loan_student_id) FROM tbl_csdl_loans")->fetchColumn();
                        } catch (Exception $e) {
                            error_log('applicants count failed: ' . $e->getMessage());
                        }
                        // Count approved by joining statuses table if available; fallback to common approved id(s)
                        if (in_array('tbl_csdl_loan_statuses', $tables)) {
                            $sqlApproved = "
                                SELECT COUNT(*) FROM tbl_csdl_loans l
                                LEFT JOIN tbl_csdl_loan_statuses ls ON ls.loan_status_id = l.loan_status_id
                                WHERE LOWER(ls.loan_status_name) = 'approved'
                            ";
                            try {
                                $data['approvedApplications'] = (int)$pdo->query($sqlApproved)->fetchColumn();
                            } catch (Exception $e) {
                                error_log('approvedApplications (join) failed: ' . $e->getMessage());
                            }
                        } else {
                            // Fallback: assume status id 3 is Approved
                            try {
                                $data['approvedApplications'] = (int)$pdo->query("SELECT COUNT(*) FROM tbl_csdl_loans WHERE loan_status_id = 3")->fetchColumn();
                            } catch (Exception $e) {
                                error_log('approvedApplications (fallback) failed: ' . $e->getMessage());
                            }
                        }
                    }
                    echo json_encode(['success' => true, 'data' => $data]);
                } catch (Exception $e) {
                    http_response_code(500);
                    echo json_encode(['success' => false, 'message' => 'Failed to load application counts']);
                }
                break;
                
            case 'getRecentApplications':
                // Get recent loan applications with error handling
                try {
                    $recent_stmt = $pdo->prepare("
                        SELECT 
                            l.loan_id,
                            l.loan_application_no,
                            l.loan_amount_can_pay,
                            l.loan_status_id,
                            l.loan_application_date,
                            s.student_school_id,
                            s.student_first_name,
                            s.student_last_name,
                            ls.loan_status_name
                        FROM tbl_csdl_loans l
                        JOIN tbl_csdl_students s ON l.loan_student_id = s.student_id
                        LEFT JOIN tbl_csdl_loan_statuses ls ON l.loan_status_id = ls.loan_status_id
                        ORDER BY l.loan_application_date DESC
                        LIMIT 10
                    ");
                    $recent_stmt->execute();
                    $recentApplications = $recent_stmt->fetchAll(PDO::FETCH_ASSOC);
                } catch (Exception $e) {
                    error_log("Error getting recent applications: " . $e->getMessage());
                    $recentApplications = [];
                }
                
                echo json_encode(['success' => true, 'recentApplications' => $recentApplications]);
                break;
                
            case 'getLoanAmountRanges':
                // Get loan amount distribution with error handling
                try {
                    $ranges_stmt = $pdo->prepare("
                        SELECT 
                            CASE 
                                WHEN loan_amount_can_pay <= 1000 THEN '₱0 - ₱1,000'
                                WHEN loan_amount_can_pay <= 5000 THEN '₱1,001 - ₱5,000'
                                WHEN loan_amount_can_pay <= 10000 THEN '₱5,001 - ₱10,000'
                                WHEN loan_amount_can_pay <= 20000 THEN '₱10,001 - ₱20,000'
                                ELSE '₱20,001+'
                            END as range_label,
                            COUNT(*) as count
                        FROM tbl_csdl_loans 
                        WHERE loan_amount_can_pay > 0
                        GROUP BY 
                            CASE 
                                WHEN loan_amount_can_pay <= 1000 THEN '₱0 - ₱1,000'
                                WHEN loan_amount_can_pay <= 5000 THEN '₱1,001 - ₱5,000'
                                WHEN loan_amount_can_pay <= 10000 THEN '₱5,001 - ₱10,000'
                                WHEN loan_amount_can_pay <= 20000 THEN '₱10,001 - ₱20,000'
                                ELSE '₱20,001+'
                            END
                        ORDER BY 
                            CASE 
                                WHEN range_label = '₱0 - ₱1,000' THEN 1
                                WHEN range_label = '₱1,001 - ₱5,000' THEN 2
                                WHEN range_label = '₱5,001 - ₱10,000' THEN 3
                                WHEN range_label = '₱10,001 - ₱20,000' THEN 4
                                ELSE 5
                            END
                    ");
                    $ranges_stmt->execute();
                    $loanRanges = $ranges_stmt->fetchAll(PDO::FETCH_ASSOC);
                    
                    // Calculate percentages
                    $total = array_sum(array_column($loanRanges, 'count'));
                    foreach ($loanRanges as &$range) {
                        $range['percentage'] = $total > 0 ? round(($range['count'] / $total) * 100, 1) : 0;
                    }
                } catch (Exception $e) {
                    error_log("Error getting loan amount ranges: " . $e->getMessage());
                    $loanRanges = [];
                }
                
                echo json_encode(['success' => true, 'loanRanges' => $loanRanges]);
                break;

            case 'getMonthlyApplications':
                try {
                    $data = [];
                    // Ensure table exists
                    $tables = [];
                    try {
                        $stmt = $pdo->query("SHOW TABLES LIKE 'tbl_csdl_loans'");
                        $tables = $stmt->fetchAll(PDO::FETCH_COLUMN);
                    } catch (Exception $e) {
                        error_log("Error checking tables: " . $e->getMessage());
                    }
                    if (!empty($tables)) {
                        // Optional end month filter (?end=YYYY-MM)
                        $endYm = $_GET['end'] ?? '';
                        if (preg_match('/^\d{4}-\d{2}$/', $endYm)) {
                            $endDate = DateTime::createFromFormat('Y-m-d', $endYm . '-01');
                            if ($endDate) {
                                // Last day of selected month
                                $endDate->modify('last day of this month');
                                $endStr = $endDate->format('Y-m-d');
                                // Start is first day 11 months before
                                $startDate = clone $endDate;
                                $startDate->modify('-11 months')->modify('first day of this month');
                                $startStr = $startDate->format('Y-m-d');
                                $stmt = $pdo->prepare("SELECT DATE_FORMAT(loan_application_date, '%Y-%m') as ym, COUNT(*) as count
                                                        FROM tbl_csdl_loans
                                                        WHERE loan_application_date BETWEEN ? AND ?
                                                        GROUP BY ym
                                                        ORDER BY ym ASC");
                                $stmt->execute([$startStr, $endStr]);
                                $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
                                $data = $rows;
                            }
                        } else {
                            // Default: last 12 months up to current
                            $stmt = $pdo->prepare("SELECT DATE_FORMAT(loan_application_date, '%Y-%m') as ym, COUNT(*) as count
                                                    FROM tbl_csdl_loans
                                                    WHERE loan_application_date >= DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 11 MONTH), '%Y-%m-01')
                                                    GROUP BY ym
                                                    ORDER BY ym ASC");
                            $stmt->execute();
                            $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
                            $data = $rows;
                        }
                    }
                    echo json_encode(['success' => true, 'monthly' => $data]);
                } catch (Exception $e) {
                    http_response_code(500);
                    echo json_encode(['success' => false, 'message' => 'Failed to load monthly applications']);
                }
                break;

            case 'getStatusBreakdown':
                try {
                    $labels = ['Pending','Approved','Declined'];
                    $values = [0,0,0];
                    // verify table exists
                    $hasLoans = false;
                    try { $stmt = $pdo->query("SHOW TABLES LIKE 'tbl_csdl_loans'"); $hasLoans = (bool)$stmt->fetchColumn(); } catch(Exception $e) {}
                    if ($hasLoans) {
                        // Try join to statuses if available
                        $hasStatuses = false;
                        try { $stmt = $pdo->query("SHOW TABLES LIKE 'tbl_csdl_loan_statuses'"); $hasStatuses = (bool)$stmt->fetchColumn(); } catch(Exception $e) {}
                        if ($hasStatuses) {
                            $sql = "SELECT LOWER(ls.loan_status_name) as s, COUNT(*) as c
                                    FROM tbl_csdl_loans l
                                    LEFT JOIN tbl_csdl_loan_statuses ls ON ls.loan_status_id = l.loan_status_id
                                    GROUP BY LOWER(ls.loan_status_name)";
                            $rows = $pdo->query($sql)->fetchAll(PDO::FETCH_KEY_PAIR);
                            $values = [ (int)($rows['pending']??0), (int)($rows['approved']??0), (int)($rows['declined']??0) ];
                        } else {
                            // Fallback: 1=pending,3=approved,4=declined (based on seed)
                            $values[0] = (int)$pdo->query("SELECT COUNT(*) FROM tbl_csdl_loans WHERE loan_status_id = 1")->fetchColumn();
                            $values[1] = (int)$pdo->query("SELECT COUNT(*) FROM tbl_csdl_loans WHERE loan_status_id = 3")->fetchColumn();
                            $values[2] = (int)$pdo->query("SELECT COUNT(*) FROM tbl_csdl_loans WHERE loan_status_id = 4")->fetchColumn();
                        }
                    }
                    echo json_encode(['success'=>true,'data'=>['labels'=>$labels,'values'=>$values]]);
                } catch (Exception $e) {
                    http_response_code(500);
                    echo json_encode(['success'=>false,'message'=>'Failed to load status breakdown']);
                }
                break;
                
            default:
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Invalid operation']);
                break;
        }
    } else {
        http_response_code(405);
        echo json_encode(['success' => false, 'message' => 'Method not allowed']);
    }

} catch (PDOException $e) {
    error_log("Database error in dashboard.php: " . $e->getMessage());
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Database error occurred']);
} catch (Exception $e) {
    error_log("Dashboard error: " . $e->getMessage());
    http_response_code(500);
    echo json_encode([
        'success' => false, 
        'message' => 'An error occurred: ' . $e->getMessage()
    ]);
}
?>