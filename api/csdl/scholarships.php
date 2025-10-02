<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

require_once __DIR__ . '/../config/connection-pdo.php';

function read_json(): array {
    $raw = file_get_contents('php://input');
    if (!$raw) return [];
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

function column_exists(PDO $pdo, string $table, string $column): bool {
    try {
        $db = $pdo->query('SELECT DATABASE()')->fetchColumn();
        $stmt = $pdo->prepare('SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?');
        $stmt->execute([$db, $table, $column]);
        return (int)$stmt->fetchColumn() > 0;
    } catch (Exception $e) {
        return false;
    }
}

try {
    $pdo = getConnection();
    if (!$pdo) throw new Exception('DB connection failed');

    $action = $_GET['action'] ?? 'list';

    if ($action === 'list') {
        $table = 'tbl_csdl_scholarships';
        $cols = ['scholarship_id', 'scholarship_code', 'scholarship_name'];
        if (column_exists($pdo, $table, 'description')) { $cols[] = 'description'; }
        elseif (column_exists($pdo, $table, 'scholarship_description')) { $cols[] = 'scholarship_description AS description'; }
        if (column_exists($pdo, $table, 'percentage')) { $cols[] = 'percentage'; }
        elseif (column_exists($pdo, $table, 'scholarship_percentage')) { $cols[] = 'scholarship_percentage AS percentage'; }
        // Prefer new scholarship_status; fallback to is_active or scholarship_is_active
        if (column_exists($pdo, $table, 'scholarship_status')) { $cols[] = 'scholarship_status AS is_active'; }
        elseif (column_exists($pdo, $table, 'is_active')) { $cols[] = 'is_active'; }
        elseif (column_exists($pdo, $table, 'scholarship_is_active')) { $cols[] = 'scholarship_is_active AS is_active'; }
        if (column_exists($pdo, $table, 'scholarship_created_at')) { $cols[] = 'scholarship_created_at AS created_at'; }
        elseif (column_exists($pdo, $table, 'created_at')) { $cols[] = 'created_at'; }
        $sql = 'SELECT ' . implode(', ', $cols) . ' FROM ' . $table . ' ORDER BY scholarship_name';
        $stmt = $pdo->query($sql);
        echo json_encode(['success'=>true,'data'=>$stmt->fetchAll(PDO::FETCH_ASSOC)]);
        exit;
    }

    if ($action === 'stats') {
        $table = 'tbl_csdl_scholarships';
        $total = (int)$pdo->query("SELECT COUNT(*) FROM $table")->fetchColumn();
        $active = 0; $inactive = 0;
        $activeCol = column_exists($pdo, $table, 'scholarship_status') ? 'scholarship_status' : (column_exists($pdo, $table, 'is_active') ? 'is_active' : (column_exists($pdo, $table, 'scholarship_is_active') ? 'scholarship_is_active' : null));
        if ($activeCol) {
            try { $active = (int)$pdo->query("SELECT COUNT(*) FROM $table WHERE $activeCol = 1")->fetchColumn(); } catch (Exception $e) {}
            try { $inactive = (int)$pdo->query("SELECT COUNT(*) FROM $table WHERE $activeCol = 0")->fetchColumn(); } catch (Exception $e) {}
        }
        echo json_encode(['success'=>true,'data'=>['total'=>$total,'active'=>$active,'inactive'=>$inactive]]);
        exit;
    }

    if ($action === 'create') {
        $p = read_json();
        if (empty($p['scholarship_code']) || empty($p['scholarship_name'])) {
            http_response_code(400); echo json_encode(['success'=>false,'message'=>'Missing required fields']); exit;
        }
        $table = 'tbl_csdl_scholarships';
        $cols = ['scholarship_code','scholarship_name'];
        $vals = [$p['scholarship_code'], $p['scholarship_name']];
        if (column_exists($pdo, $table, 'description')) { $cols[]='description'; $vals[] = ($p['description'] ?? null); }
        elseif (column_exists($pdo, $table, 'scholarship_description')) { $cols[]='scholarship_description'; $vals[] = ($p['description'] ?? null); }
        if (column_exists($pdo, $table, 'percentage')) { $cols[]='percentage'; $vals[] = (isset($p['percentage']) ? (int)$p['percentage'] : null); }
        elseif (column_exists($pdo, $table, 'scholarship_percentage')) { $cols[]='scholarship_percentage'; $vals[] = (isset($p['percentage']) ? (int)$p['percentage'] : null); }
        $isActiveVal = isset($p['is_active']) ? (int)$p['is_active'] : (isset($p['scholarship_status']) ? (int)$p['scholarship_status'] : 1);
        if (column_exists($pdo, $table, 'scholarship_status')) { $cols[]='scholarship_status'; $vals[]=$isActiveVal; }
        elseif (column_exists($pdo, $table, 'is_active')) { $cols[]='is_active'; $vals[]=$isActiveVal; }
        elseif (column_exists($pdo, $table, 'scholarship_is_active')) { $cols[]='scholarship_is_active'; $vals[]=$isActiveVal; }
        $placeholders = implode(',', array_fill(0, count($cols), '?'));
        $stmt = $pdo->prepare('INSERT INTO ' . $table . ' (' . implode(',', $cols) . ') VALUES (' . $placeholders . ')');
        $stmt->execute($vals);
        echo json_encode(['success'=>true,'id'=>$pdo->lastInsertId()]);
        exit;
    }

    if ($action === 'update') {
        $p = read_json();
        if (empty($p['scholarship_id']) || empty($p['scholarship_code']) || empty($p['scholarship_name'])) {
            http_response_code(400); echo json_encode(['success'=>false,'message'=>'Missing required fields']); exit;
        }
        $table = 'tbl_csdl_scholarships';
        $sets = ['scholarship_code = ?','scholarship_name = ?'];
        $vals = [$p['scholarship_code'], $p['scholarship_name']];
        if (column_exists($pdo, $table, 'description')) { $sets[] = 'description = ?'; $vals[] = ($p['description'] ?? null); }
        elseif (column_exists($pdo, $table, 'scholarship_description')) { $sets[] = 'scholarship_description = ?'; $vals[] = ($p['description'] ?? null); }
        if (column_exists($pdo, $table, 'percentage')) { $sets[] = 'percentage = ?'; $vals[] = (isset($p['percentage']) ? (int)$p['percentage'] : null); }
        elseif (column_exists($pdo, $table, 'scholarship_percentage')) { $sets[] = 'scholarship_percentage = ?'; $vals[] = (isset($p['percentage']) ? (int)$p['percentage'] : null); }
        $isActiveVal = isset($p['is_active']) ? (int)$p['is_active'] : (isset($p['scholarship_status']) ? (int)$p['scholarship_status'] : 1);
        if (column_exists($pdo, $table, 'scholarship_status')) { $sets[] = 'scholarship_status = ?'; $vals[] = $isActiveVal; }
        elseif (column_exists($pdo, $table, 'is_active')) { $sets[] = 'is_active = ?'; $vals[] = $isActiveVal; }
        elseif (column_exists($pdo, $table, 'scholarship_is_active')) { $sets[] = 'scholarship_is_active = ?'; $vals[] = $isActiveVal; }
        $vals[] = (int)$p['scholarship_id'];
        $sql = 'UPDATE ' . $table . ' SET ' . implode(', ', $sets) . ' WHERE scholarship_id = ?';
        $stmt = $pdo->prepare($sql);
        $stmt->execute($vals);
        echo json_encode(['success'=>true]);
        exit;
    }

    if ($action === 'delete') {
        $p = read_json();
        $id = (int)($p['scholarship_id'] ?? 0);
        if ($id <= 0) { http_response_code(400); echo json_encode(['success'=>false,'message'=>'scholarship_id required']); exit; }
        $stmt = $pdo->prepare("DELETE FROM tbl_csdl_scholarships WHERE scholarship_id=?");
        $stmt->execute([$id]);
        echo json_encode(['success'=>true]);
        exit;
    }

    if ($action === 'set_status') {
        $p = read_json();
        $id = (int)($p['scholarship_id'] ?? 0);
        $status = isset($p['is_active']) ? (int)$p['is_active'] : (isset($p['scholarship_status']) ? (int)$p['scholarship_status'] : null);
        if ($id <= 0 || ($status !== 0 && $status !== 1)) { http_response_code(400); echo json_encode(['success'=>false,'message'=>'scholarship_id and valid status required']); exit; }
        $table = 'tbl_csdl_scholarships';
        $col = column_exists($pdo, $table, 'scholarship_status') ? 'scholarship_status' : (column_exists($pdo, $table, 'is_active') ? 'is_active' : (column_exists($pdo, $table, 'scholarship_is_active') ? 'scholarship_is_active' : null));
        if (!$col) { http_response_code(400); echo json_encode(['success'=>false,'message'=>'status column not found']); exit; }
        $stmt = $pdo->prepare("UPDATE $table SET $col = ? WHERE scholarship_id = ?");
        $stmt->execute([$status, $id]);
        echo json_encode(['success'=>true]);
        exit;
    }

    http_response_code(400);
    echo json_encode(['success'=>false,'message'=>'Invalid action']);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['success'=>false,'message'=>$e->getMessage()]);
}

?>


