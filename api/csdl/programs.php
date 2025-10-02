<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Headers: Content-Type');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

require_once __DIR__ . '/../config/connection-pdo.php';

try {
    $pdo = getConnection();
    $action = $_GET['action'] ?? 'list';

    // Detect status column on programs table (prefer program_status; fallback to is_active)
    $statusColumn = null;
    try {
        $colProgramStatus = $pdo->query("SHOW COLUMNS FROM tbl_csdl_programs LIKE 'program_status'")->fetch(PDO::FETCH_ASSOC);
        if ($colProgramStatus) {
            $statusColumn = 'program_status';
        } else {
            $colIsActive = $pdo->query("SHOW COLUMNS FROM tbl_csdl_programs LIKE 'is_active'")->fetch(PDO::FETCH_ASSOC);
            if ($colIsActive) { $statusColumn = 'is_active'; }
        }
    } catch (Exception $e) { $statusColumn = null; }

    $read_json = function() {
        $raw = file_get_contents('php://input');
        $data = $raw ? json_decode($raw, true) : [];
        return is_array($data) ? $data : [];
    };

    if ($action === 'list') {
        try {
            $hasPrograms = (bool)$pdo->query("SHOW TABLES LIKE 'tbl_csdl_programs'")->fetch(PDO::FETCH_NUM);
            if (!$hasPrograms) { echo json_encode(['success'=>true, 'data'=>[]]); return; }
            $hasDepartments = (bool)$pdo->query("SHOW TABLES LIKE 'tbl_csdl_departments'")->fetch(PDO::FETCH_NUM);
            // Build status select based on available column
            if ($statusColumn === 'program_status') {
                $selectStatus = ", p.program_status AS program_status";
            } elseif ($statusColumn === 'is_active') {
                $selectStatus = ", p.is_active AS program_status";
            } else {
                $selectStatus = ", 1 AS program_status";
            }
            $joinDepartments = $hasDepartments ? " LEFT JOIN tbl_csdl_departments d ON d.department_id = p.program_department_id " : " ";
            $selectDept = $hasDepartments ? ", d.department_name" : ", NULL AS department_name";
            $sql = "SELECT p.program_id, p.program_code, p.program_name, p.program_department_id AS department_id" . $selectDept . $selectStatus . "
                    FROM tbl_csdl_programs p" . $joinDepartments . "
                    ORDER BY p.program_name";
            $stmt = $pdo->query($sql);
            echo json_encode(['success' => true, 'data' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
        } catch (Exception $e) {
            echo json_encode(['success'=>false, 'message'=>'Failed to load programs: '.$e->getMessage(), 'data'=>[]]);
        }
    } elseif ($action === 'meta') {
        try {
            $hasDepartments = (bool)$pdo->query("SHOW TABLES LIKE 'tbl_csdl_departments'")->fetch(PDO::FETCH_NUM);
            $departments = [];
            if ($hasDepartments) {
                $departments = $pdo->query("SELECT department_id, department_name FROM tbl_csdl_departments ORDER BY department_name")->fetchAll(PDO::FETCH_ASSOC);
            }
            echo json_encode(['success' => true, 'data' => ['departments' => $departments]]);
        } catch (Exception $e) {
            echo json_encode(['success'=>false, 'message'=>'Failed to load meta: '.$e->getMessage(), 'data'=>['departments'=>[]]]);
        }
    } elseif ($action === 'stats') {
        try {
            $hasPrograms = (bool)$pdo->query("SHOW TABLES LIKE 'tbl_csdl_programs'")->fetch(PDO::FETCH_NUM);
            if (!$hasPrograms) { echo json_encode(['success'=>true, 'data'=>['total'=>0,'active'=>0,'inactive'=>0]]); return; }
            $total = (int)$pdo->query("SELECT COUNT(*) FROM tbl_csdl_programs")->fetchColumn();
            if ($statusColumn === 'program_status') {
                $active = (int)$pdo->query("SELECT COUNT(*) FROM tbl_csdl_programs WHERE program_status=1")->fetchColumn();
                $inactive = (int)$pdo->query("SELECT COUNT(*) FROM tbl_csdl_programs WHERE program_status=0")->fetchColumn();
            } elseif ($statusColumn === 'is_active') {
                $active = (int)$pdo->query("SELECT COUNT(*) FROM tbl_csdl_programs WHERE is_active=1")->fetchColumn();
                $inactive = (int)$pdo->query("SELECT COUNT(*) FROM tbl_csdl_programs WHERE is_active=0")->fetchColumn();
            } else {
                $active = $total; $inactive = 0;
            }
            echo json_encode(['success' => true, 'data' => ['total' => $total, 'active' => $active, 'inactive' => $inactive]]);
        } catch (Exception $e) {
            echo json_encode(['success'=>false, 'data'=>['total'=>0,'active'=>0,'inactive'=>0], 'message'=>'Failed to load stats: '.$e->getMessage()]);
        }
    } elseif ($action === 'create') {
        $p = $read_json();
        $deptId = $p['department_id'] ?? ($p['program_department_id'] ?? null);
        if (empty($p['program_code']) || empty($p['program_name']) || empty($deptId)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Missing required fields']);
            return;
        }
        if ($statusColumn === 'program_status') {
            $status = isset($p['program_status']) ? (int)$p['program_status'] : 1;
            $stmt = $pdo->prepare("INSERT INTO tbl_csdl_programs (program_code, program_name, program_department_id, program_status) VALUES (?, ?, ?, ?)");
            $stmt->execute([$p['program_code'], $p['program_name'], $deptId, $status]);
        } elseif ($statusColumn === 'is_active') {
            $status = isset($p['program_status']) ? (int)$p['program_status'] : (isset($p['is_active']) ? (int)$p['is_active'] : 1);
            $stmt = $pdo->prepare("INSERT INTO tbl_csdl_programs (program_code, program_name, program_department_id, is_active) VALUES (?, ?, ?, ?)");
            $stmt->execute([$p['program_code'], $p['program_name'], $deptId, $status]);
        } else {
            $stmt = $pdo->prepare("INSERT INTO tbl_csdl_programs (program_code, program_name, program_department_id) VALUES (?, ?, ?)");
            $stmt->execute([$p['program_code'], $p['program_name'], $deptId]);
        }
        echo json_encode(['success' => true, 'id' => $pdo->lastInsertId()]);
    } elseif ($action === 'update') {
        $p = $read_json();
        $deptId = $p['department_id'] ?? ($p['program_department_id'] ?? null);
        if (empty($p['program_id']) || empty($p['program_code']) || empty($p['program_name']) || empty($deptId)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Missing required fields']);
            return;
        }
        if ($statusColumn === 'program_status' && array_key_exists('program_status', $p)) {
            $status = (int)$p['program_status'];
            $stmt = $pdo->prepare("UPDATE tbl_csdl_programs SET program_code=?, program_name=?, program_department_id=?, program_status=? WHERE program_id=?");
            $stmt->execute([$p['program_code'], $p['program_name'], $deptId, $status, $p['program_id']]);
        } elseif ($statusColumn === 'is_active' && (array_key_exists('program_status', $p) || array_key_exists('is_active', $p))) {
            $status = isset($p['program_status']) ? (int)$p['program_status'] : (int)$p['is_active'];
            $stmt = $pdo->prepare("UPDATE tbl_csdl_programs SET program_code=?, program_name=?, program_department_id=?, is_active=? WHERE program_id=?");
            $stmt->execute([$p['program_code'], $p['program_name'], $deptId, $status, $p['program_id']]);
        } else {
            $stmt = $pdo->prepare("UPDATE tbl_csdl_programs SET program_code=?, program_name=?, program_department_id=? WHERE program_id=?");
            $stmt->execute([$p['program_code'], $p['program_name'], $deptId, $p['program_id']]);
        }
        echo json_encode(['success' => true]);
    } elseif ($action === 'delete') {
        $p = $read_json();
        $id = (int)($p['program_id'] ?? 0);
        if ($id <= 0) { http_response_code(400); echo json_encode(['success'=>false,'message'=>'program_id required']); return; }
        $stmt = $pdo->prepare("DELETE FROM tbl_csdl_programs WHERE program_id=?");
        $stmt->execute([$id]);
        echo json_encode(['success' => true]);
    } elseif ($action === 'set_status') {
        // Set status (support both program_status and legacy is_active)
        $p = $read_json();
        $id = (int)($p['program_id'] ?? 0);
        $status = isset($p['program_status']) ? (int)$p['program_status'] : (isset($p['is_active']) ? (int)$p['is_active'] : null);
        if ($id <= 0 || ($status !== 0 && $status !== 1)) { http_response_code(400); echo json_encode(['success'=>false,'message'=>'program_id and valid status required']); return; }
        if ($statusColumn === 'program_status') {
            $stmt = $pdo->prepare("UPDATE tbl_csdl_programs SET program_status=? WHERE program_id=?");
            $stmt->execute([$status, $id]);
        } elseif ($statusColumn === 'is_active') {
            $stmt = $pdo->prepare("UPDATE tbl_csdl_programs SET is_active=? WHERE program_id=?");
            $stmt->execute([$status, $id]);
        } else {
            http_response_code(400);
            echo json_encode(['success'=>false,'message'=>'Status column not found']);
            return;
        }
        echo json_encode(['success'=>true]);
    } else {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Invalid action']);
    }
} catch (Exception $e) {
    // Return a 200 with error payload to avoid breaking the UI with 400s
    echo json_encode(['success' => false, 'message' => 'Courses API error: '.$e->getMessage()]);
}

?>


