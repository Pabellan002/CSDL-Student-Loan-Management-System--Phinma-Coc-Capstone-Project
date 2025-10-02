<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

require_once __DIR__ . '/../config/connection-pdo.php';

try {
    $pdo = getConnection();

    $action = $_GET['action'] ?? 'list';

    $read_json = function() {
        $raw = file_get_contents('php://input');
        $data = $raw ? json_decode($raw, true) : [];
        return is_array($data) ? $data : [];
    };

    if ($action === 'list') {
        $statusCol = false;
        try { $statusCol = (bool)$pdo->query("SHOW COLUMNS FROM tbl_csdl_departments LIKE 'departments_status'")->fetch(PDO::FETCH_ASSOC); } catch (Exception $e) { $statusCol = false; }
        $selectStatus = $statusCol ? ", departments_status" : ", 1 AS departments_status";
        $sql = "SELECT department_id, department_code, department_name, department_head" . $selectStatus . " FROM tbl_csdl_departments ORDER BY department_name";
        $stmt = $pdo->query($sql);
        echo json_encode(['success' => true, 'data' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
    } elseif ($action === 'stats') {
        $total = 0; $courses = 0; $recent = 0; $active = 0; $inactive = 0;
        try { $total = (int)$pdo->query("SELECT COUNT(*) FROM tbl_csdl_departments")->fetchColumn(); } catch (Exception $e) { $total = 0; }
        try { $courses = (int)$pdo->query("SELECT COUNT(*) FROM tbl_csdl_programs")->fetchColumn(); } catch (Exception $e) { $courses = 0; }
        try { $recent = (int)$pdo->query("SELECT COUNT(*) FROM tbl_csdl_departments WHERE department_created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)")->fetchColumn(); } catch (Exception $e) { $recent = 0; }
        try {
            $hasStatus = (bool)$pdo->query("SHOW COLUMNS FROM tbl_csdl_departments LIKE 'departments_status'")->fetch(PDO::FETCH_ASSOC);
            if ($hasStatus) {
                $active = (int)$pdo->query("SELECT COUNT(*) FROM tbl_csdl_departments WHERE departments_status=1")->fetchColumn();
                $inactive = (int)$pdo->query("SELECT COUNT(*) FROM tbl_csdl_departments WHERE departments_status=0")->fetchColumn();
            } else {
                $active = $total; $inactive = 0;
            }
        } catch (Exception $e) { $active = $total; $inactive = 0; }
        echo json_encode(['success' => true, 'data' => ['total' => $total, 'courses' => $courses, 'recent' => $recent, 'active' => $active, 'inactive' => $inactive]]);
    } elseif ($action === 'departmentStats') {
        // Get department statistics with student counts
        try {
            $sql = "SELECT 
                        d.department_name,
                        COUNT(s.student_id) as student_count,
                        ROUND((COUNT(s.student_id) * 100.0 / (SELECT COUNT(*) FROM tbl_csdl_students)), 2) as percentage
                    FROM tbl_csdl_departments d
                    LEFT JOIN tbl_csdl_programs p ON d.department_id = p.program_department_id
                    LEFT JOIN tbl_csdl_students s ON p.program_id = s.student_program_id
                    GROUP BY d.department_id, d.department_name
                    ORDER BY student_count DESC";
            $stmt = $pdo->query($sql);
            $departmentStats = $stmt->fetchAll(PDO::FETCH_ASSOC);
            echo json_encode(['success' => true, 'data' => $departmentStats]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => $e->getMessage()]);
        }
    } elseif ($action === 'create') {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') { http_response_code(405); echo json_encode(['success'=>false,'message'=>'Method not allowed']); return; }
        $p = $read_json();
        if (empty($p['department_code']) || empty($p['department_name'])) {
            http_response_code(400);
            echo json_encode(['success'=>false,'message'=>'Missing required fields']);
            return;
        }
        // Insert with optional departments_status if column exists and provided
        $hasStatus = (bool)$pdo->query("SHOW COLUMNS FROM tbl_csdl_departments LIKE 'departments_status'")->fetch(PDO::FETCH_ASSOC);
        if ($hasStatus) {
            $status = isset($p['departments_status']) ? (int)$p['departments_status'] : 1;
            $stmt = $pdo->prepare("INSERT INTO tbl_csdl_departments (department_code, department_name, department_head, departments_status) VALUES (?,?,?,?)");
            $stmt->execute([$p['department_code'], $p['department_name'], $p['department_head'] ?? null, $status]);
        } else {
            $stmt = $pdo->prepare("INSERT INTO tbl_csdl_departments (department_code, department_name, department_head) VALUES (?,?,?)");
            $stmt->execute([$p['department_code'], $p['department_name'], $p['department_head'] ?? null]);
        }
        echo json_encode(['success'=>true, 'id'=>$pdo->lastInsertId()]);
    } elseif ($action === 'update') {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') { http_response_code(405); echo json_encode(['success'=>false,'message'=>'Method not allowed']); return; }
        $p = $read_json();
        if (empty($p['department_id']) || empty($p['department_code']) || empty($p['department_name'])) {
            http_response_code(400);
            echo json_encode(['success'=>false,'message'=>'Missing required fields']);
            return;
        }
        $hasStatus = (bool)$pdo->query("SHOW COLUMNS FROM tbl_csdl_departments LIKE 'departments_status'")->fetch(PDO::FETCH_ASSOC);
        if ($hasStatus && array_key_exists('departments_status', $p)) {
            $stmt = $pdo->prepare("UPDATE tbl_csdl_departments SET department_code=?, department_name=?, department_head=?, departments_status=? WHERE department_id=?");
            $stmt->execute([$p['department_code'], $p['department_name'], $p['department_head'] ?? null, (int)$p['departments_status'], $p['department_id']]);
        } else {
            $stmt = $pdo->prepare("UPDATE tbl_csdl_departments SET department_code=?, department_name=?, department_head=? WHERE department_id=?");
            $stmt->execute([$p['department_code'], $p['department_name'], $p['department_head'] ?? null, $p['department_id']]);
        }
        echo json_encode(['success'=>true]);
    } elseif ($action === 'delete') {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') { http_response_code(405); echo json_encode(['success'=>false,'message'=>'Method not allowed']); return; }
        $p = $read_json();
        $id = (int)($p['department_id'] ?? 0);
        if ($id <= 0) { http_response_code(400); echo json_encode(['success'=>false,'message'=>'department_id required']); return; }
        $stmt = $pdo->prepare("DELETE FROM tbl_csdl_departments WHERE department_id=?");
        $stmt->execute([$id]);
        echo json_encode(['success'=>true]);
    } elseif ($action === 'set_status') {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') { http_response_code(405); echo json_encode(['success'=>false,'message'=>'Method not allowed']); return; }
        $p = $read_json();
        $id = (int)($p['department_id'] ?? 0);
        $status = isset($p['departments_status']) ? (int)$p['departments_status'] : null;
        if ($id <= 0 || ($status !== 0 && $status !== 1)) { http_response_code(400); echo json_encode(['success'=>false,'message'=>'department_id and valid departments_status required']); return; }
        $hasStatus = (bool)$pdo->query("SHOW COLUMNS FROM tbl_csdl_departments LIKE 'departments_status'")->fetch(PDO::FETCH_ASSOC);
        if (!$hasStatus) { http_response_code(400); echo json_encode(['success'=>false,'message'=>'departments_status column not found']); return; }
        $stmt = $pdo->prepare("UPDATE tbl_csdl_departments SET departments_status=? WHERE department_id=?");
        $stmt->execute([$status, $id]);
        echo json_encode(['success'=>true]);
    } else {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Invalid action']);
    }
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => $e->getMessage()]);
}
?>