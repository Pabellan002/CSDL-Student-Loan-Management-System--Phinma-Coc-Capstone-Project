<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Start session
session_start();

// Include database connection
require_once '../config/connection-pdo.php';

try {
    // Check if user is logged in
    if (!isset($_SESSION['user_id']) || empty($_SESSION['user_id'])) {
        echo json_encode([
            'success' => false,
            'message' => 'Unauthorized access'
        ]);
        exit();
    }

    $pdo = getConnection();
    if (!$pdo) {
        throw new Exception('Database connection failed');
    }

    $studentId = $_SESSION['user_id'];
    
    // Get student balance information
    $stmt = $pdo->prepare("
        SELECT 
            b.balance_id,
            b.balance_student_id,
            b.balance_sy_id,
            b.balance_total_balance,
            b.balance_remaining_balance,
            b.balance_previous_balance,
            b.balance_p1_balance,
            b.balance_current_balance,
            b.balance_advice_to_pay,
            b.balance_is_city_scholar,
            b.balance_city_balance,
            b.balance_as_of_date,
            b.balance_created_at,
            b.balance_updated_at,
            sy.sy_code,
            sy.sy_start_date,
            sy.sy_end_date,
            CASE 
                WHEN b.balance_remaining_balance = 0 THEN 'paid'
                WHEN b.balance_remaining_balance > 0 AND b.balance_current_balance > 0 THEN 'active'
                WHEN b.balance_remaining_balance > 0 AND b.balance_current_balance = 0 THEN 'pending'
                ELSE 'unknown'
            END as balance_status
        FROM tbl_csdl_balances b
        LEFT JOIN tbl_csdl_school_years sy ON b.balance_sy_id = sy.sy_id
        WHERE b.balance_student_id = ?
        ORDER BY b.balance_created_at DESC
    ");
    
    $stmt->execute([$studentId]);
    $balances = $stmt->fetchAll(PDO::FETCH_ASSOC);
    
    // Calculate summary totals
    $totalBalance = 0;
    $currentBalance = 0;
    $remainingBalance = 0;
    $previousBalance = 0;
    $adviceToPay = 0;
    $outstandingLoans = 0;
    
    foreach ($balances as $balance) {
        $totalBalance += floatval($balance['balance_total_balance'] ?? 0);
        $currentBalance += floatval($balance['balance_current_balance'] ?? 0);
        $remainingBalance += floatval($balance['balance_remaining_balance'] ?? 0);
        $previousBalance += floatval($balance['balance_previous_balance'] ?? 0);
        $adviceToPay += floatval($balance['balance_advice_to_pay'] ?? 0);
        
        // Count outstanding loans (where remaining balance > 0)
        if (floatval($balance['balance_remaining_balance'] ?? 0) > 0) {
            $outstandingLoans++;
        }
    }
    
    // Get recent payments (mock data for now)
    $payments = [
        [
            'payment_id' => 1,
            'amount' => 5000.00,
            'payment_date' => '2024-01-15',
            'status' => 'completed'
        ],
        [
            'payment_id' => 2,
            'amount' => 3000.00,
            'payment_date' => '2024-01-01',
            'status' => 'completed'
        ]
    ];
    
    // Return balance data
    echo json_encode([
        'success' => true,
        'data' => [
            'total_balance' => $totalBalance,
            'current_balance' => $currentBalance,
            'remaining_balance' => $remainingBalance,
            'previous_balance' => $previousBalance,
            'advice_to_pay' => $adviceToPay,
            'outstanding_loans' => $outstandingLoans,
            'balances' => $balances,
            'payments' => $payments
        ],
        'message' => 'Balance data retrieved successfully'
    ]);
    
} catch (PDOException $e) {
    error_log("Database error in balances.php: " . $e->getMessage());
    echo json_encode([
        'success' => false,
        'message' => 'Database error occurred'
    ]);
} catch (Exception $e) {
    error_log("General error in balances.php: " . $e->getMessage());
    echo json_encode([
        'success' => false,
        'message' => 'An error occurred'
    ]);
}
?>
