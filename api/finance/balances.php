<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

require_once __DIR__ . '/../config/connection-pdo.php';

function read_json(): array { $raw=file_get_contents('php://input'); if(!$raw) return []; $d=json_decode($raw,true); return is_array($d)?$d:[]; }

try {
    $pdo = getConnection();
    $action = $_GET['action'] ?? 'list';

    if ($action === 'list') {
        $stmt = $pdo->query(
            "SELECT b.balance_id, b.balance_student_id, b.balance_sy_id, 
                    b.balance_total_balance, b.balance_remaining_balance, b.balance_previous_balance,
                    b.balance_p1_balance, b.balance_current_balance, b.balance_advice_to_pay, 
                    b.balance_is_city_scholar, b.balance_city_balance, b.balance_as_of_date,
                    CONCAT(st.student_first_name,' ',COALESCE(st.student_middle_name,''),' ',st.student_last_name) AS student_name,
                    st.student_school_id AS school_id,
                    sy.sy_code, sem.semester_name
             FROM tbl_csdl_balances b
             LEFT JOIN tbl_csdl_students st ON st.student_id = b.balance_student_id
             LEFT JOIN tbl_csdl_school_years sy ON sy.sy_id = b.balance_sy_id
             LEFT JOIN tbl_csdl_semesters sem ON sem.semester_id = sy.sy_semester_id
             ORDER BY b.balance_as_of_date DESC, b.balance_id DESC"
        );
        echo json_encode(['success'=>true,'data'=>$stmt->fetchAll(PDO::FETCH_ASSOC)]); exit;
    }

    if ($action === 'meta') {
        $students = $pdo->query("SELECT student_id, CONCAT(student_first_name,' ',COALESCE(student_middle_name,''),' ',student_last_name) AS full_name, student_school_id AS school_id FROM tbl_csdl_students ORDER BY student_last_name, student_first_name")->fetchAll(PDO::FETCH_ASSOC);
        $sys = $pdo->query("SELECT sy_id, sy_code FROM tbl_csdl_school_years ORDER BY sy_id DESC")->fetchAll(PDO::FETCH_ASSOC);
        echo json_encode(['success'=>true,'data'=>['students'=>$students,'school_years'=>$sys]]); exit;
    }

    if ($action === 'stats') {
        $total = (int)$pdo->query("SELECT COUNT(*) FROM tbl_csdl_balances")->fetchColumn();
        echo json_encode(['success'=>true,'data'=>['total'=>$total]]); exit;
    }

    if ($action === 'create') {
        $p = read_json();
        if (empty($p['balance_student_id']) || empty($p['balance_sy_id']) || empty($p['balance_as_of_date'])) {
            http_response_code(400); echo json_encode(['success'=>false,'message'=>'Required: balance_student_id, balance_sy_id, balance_as_of_date']); exit;
        }
        // Enforce server-side calculations
        $prev = (float)($p['balance_previous_balance'] ?? 0);
        $curr = (float)($p['balance_current_balance'] ?? 0);
        $total = $prev + $curr; // PB + CB
        $advice = $prev + (0.75 * $curr); // 100% PB + 75% CB
        $stmt = $pdo->prepare("INSERT INTO tbl_csdl_balances (
            balance_student_id, balance_sy_id,
            balance_total_balance, balance_remaining_balance, balance_previous_balance,
            balance_p1_balance, balance_current_balance, balance_advice_to_pay,
            balance_is_city_scholar, balance_city_balance, balance_as_of_date
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?)");
        $stmt->execute([
            (int)$p['balance_student_id'], (int)$p['balance_sy_id'],
            $total, (float)($p['balance_remaining_balance'] ?? 0), $prev,
            (float)($p['balance_p1_balance'] ?? 0), $curr, $advice,
            isset($p['balance_is_city_scholar']) ? (int)$p['balance_is_city_scholar'] : 0, (float)($p['balance_city_balance'] ?? 0), $p['balance_as_of_date']
        ]);
        echo json_encode(['success'=>true,'id'=>$pdo->lastInsertId()]); exit;
    }

    if ($action === 'update') {
        $p = read_json();
        if (empty($p['balance_id']) || empty($p['balance_student_id']) || empty($p['balance_sy_id']) || empty($p['balance_as_of_date'])) {
            http_response_code(400); echo json_encode(['success'=>false,'message'=>'Missing required fields']); exit;
        }
        // Enforce server-side calculations
        $prev = (float)($p['balance_previous_balance'] ?? 0);
        $curr = (float)($p['balance_current_balance'] ?? 0);
        $total = $prev + $curr;
        $advice = $prev + (0.75 * $curr);
        $stmt = $pdo->prepare("UPDATE tbl_csdl_balances SET 
            balance_student_id=?, balance_sy_id=?,
            balance_total_balance=?, balance_remaining_balance=?, balance_previous_balance=?,
            balance_p1_balance=?, balance_current_balance=?, balance_advice_to_pay=?,
            balance_is_city_scholar=?, balance_city_balance=?, balance_as_of_date=?
            WHERE balance_id=?");
        $stmt->execute([
            (int)$p['balance_student_id'], (int)$p['balance_sy_id'],
            $total, (float)($p['balance_remaining_balance'] ?? 0), $prev,
            (float)($p['balance_p1_balance'] ?? 0), $curr, $advice,
            isset($p['balance_is_city_scholar']) ? (int)$p['balance_is_city_scholar'] : 0, (float)($p['balance_city_balance'] ?? 0), $p['balance_as_of_date'],
            (int)$p['balance_id']
        ]);
        echo json_encode(['success'=>true]); exit;
    }

    if ($action === 'delete') {
        $p = read_json(); $id=(int)($p['balance_id']??0); if($id<=0){ http_response_code(400); echo json_encode(['success'=>false,'message'=>'balance_id required']); exit; }
        $stmt=$pdo->prepare("DELETE FROM tbl_csdl_balances WHERE balance_id=?"); $stmt->execute([$id]); echo json_encode(['success'=>true]); exit;
    }

    http_response_code(400); echo json_encode(['success'=>false,'message'=>'Invalid action']);
} catch (Exception $e) { http_response_code(500); echo json_encode(['success'=>false,'message'=>$e->getMessage()]); }

?>


