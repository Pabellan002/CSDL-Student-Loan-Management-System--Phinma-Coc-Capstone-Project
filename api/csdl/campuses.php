<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

require_once __DIR__ . '/../config/connection-pdo.php';

function read_json_body(): array {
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
    if (!$pdo) { throw new Exception('DB connection failed'); }

    $action = $_GET['action'] ?? 'list';

    if ($action === 'list') {
        $table = 'tbl_csdl_campuses';
        $cols = ['campus_id', 'campus_code', 'campus_name'];
        if (column_exists($pdo, $table, 'address')) { $cols[] = 'address'; }
        elseif (column_exists($pdo, $table, 'campus_address')) { $cols[] = 'campus_address AS address'; }
        // Prefer new column name campus_status; fallback to is_active or campus_is_active
        if (column_exists($pdo, $table, 'campus_status')) { $cols[] = 'campus_status AS is_active'; }
        elseif (column_exists($pdo, $table, 'is_active')) { $cols[] = 'is_active'; }
        elseif (column_exists($pdo, $table, 'campus_is_active')) { $cols[] = 'campus_is_active AS is_active'; }
        if (column_exists($pdo, $table, 'campus_created_at')) { $cols[] = 'campus_created_at AS created_at'; }
        elseif (column_exists($pdo, $table, 'created_at')) { $cols[] = 'created_at'; }
        $sql = 'SELECT ' . implode(', ', $cols) . ' FROM ' . $table . ' ORDER BY campus_name';
        $stmt = $pdo->query($sql);
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
        echo json_encode(['success'=>true,'data'=>$rows]);
        exit;
    }

    if ($action === 'stats') {
        $table = 'tbl_csdl_campuses';
        $total = (int)$pdo->query("SELECT COUNT(*) FROM $table")->fetchColumn();
        $active = 0; $inactive = 0;
        // Count using whichever status column exists
        $statusCol = null;
        if (column_exists($pdo, $table, 'campus_status')) { $statusCol = 'campus_status'; }
        elseif (column_exists($pdo, $table, 'is_active')) { $statusCol = 'is_active'; }
        elseif (column_exists($pdo, $table, 'campus_is_active')) { $statusCol = 'campus_is_active'; }
        if ($statusCol) {
            try { $active = (int)$pdo->query("SELECT COUNT(*) FROM $table WHERE $statusCol = 1")->fetchColumn(); } catch (Exception $e) { $active = 0; }
            try { $inactive = (int)$pdo->query("SELECT COUNT(*) FROM $table WHERE $statusCol = 0")->fetchColumn(); } catch (Exception $e) { $inactive = 0; }
        }
        echo json_encode(['success'=>true,'data'=>['total'=>$total,'active'=>$active,'inactive'=>$inactive]]);
        exit;
    }

    if ($action === 'create') {
        $p = read_json_body();
        if (empty($p['campus_code']) || empty($p['campus_name'])) {
            http_response_code(400); echo json_encode(['success'=>false,'message'=>'Missing required fields']); exit;
        }
        $table = 'tbl_csdl_campuses';
        $cols = ['campus_code', 'campus_name'];
        $vals = [$p['campus_code'], $p['campus_name']];
        if (column_exists($pdo, $table, 'address')) { $cols[] = 'address'; $vals[] = ($p['address'] ?? null); }
        elseif (column_exists($pdo, $table, 'campus_address')) { $cols[] = 'campus_address'; $vals[] = ($p['address'] ?? null); }
        // Accept is_active from payload; write into campus_status/is_active/campus_is_active
        $payloadStatus = (isset($p['is_active']) ? (int)$p['is_active'] : (isset($p['campus_status']) ? (int)$p['campus_status'] : 1));
        if (column_exists($pdo, $table, 'campus_status')) { $cols[] = 'campus_status'; $vals[] = $payloadStatus; }
        elseif (column_exists($pdo, $table, 'is_active')) { $cols[] = 'is_active'; $vals[] = $payloadStatus; }
        elseif (column_exists($pdo, $table, 'campus_is_active')) { $cols[] = 'campus_is_active'; $vals[] = $payloadStatus; }
        $placeholders = implode(',', array_fill(0, count($cols), '?'));
        $stmt = $pdo->prepare('INSERT INTO ' . $table . ' (' . implode(',', $cols) . ') VALUES (' . $placeholders . ')');
        $stmt->execute($vals);
        echo json_encode(['success'=>true,'id'=>$pdo->lastInsertId()]);
        exit;
    }

    if ($action === 'update') {
        $p = read_json_body();
        if (empty($p['campus_id']) || empty($p['campus_code']) || empty($p['campus_name'])) {
            http_response_code(400); echo json_encode(['success'=>false,'message'=>'Missing required fields']); exit;
        }
        $table = 'tbl_csdl_campuses';
        $sets = ['campus_code = ?', 'campus_name = ?'];
        $vals = [$p['campus_code'], $p['campus_name']];
        if (column_exists($pdo, $table, 'address')) { $sets[] = 'address = ?'; $vals[] = ($p['address'] ?? null); }
        elseif (column_exists($pdo, $table, 'campus_address')) { $sets[] = 'campus_address = ?'; $vals[] = ($p['address'] ?? null); }
        $payloadStatus = (isset($p['is_active']) ? (int)$p['is_active'] : (isset($p['campus_status']) ? (int)$p['campus_status'] : 1));
        if (column_exists($pdo, $table, 'campus_status')) { $sets[] = 'campus_status = ?'; $vals[] = $payloadStatus; }
        elseif (column_exists($pdo, $table, 'is_active')) { $sets[] = 'is_active = ?'; $vals[] = $payloadStatus; }
        elseif (column_exists($pdo, $table, 'campus_is_active')) { $sets[] = 'campus_is_active = ?'; $vals[] = $payloadStatus; }
        $vals[] = (int)$p['campus_id'];
        $sql = 'UPDATE ' . $table . ' SET ' . implode(', ', $sets) . ' WHERE campus_id = ?';
        $stmt = $pdo->prepare($sql);
        $stmt->execute($vals);
        echo json_encode(['success'=>true]);
        exit;
    }

    if ($action === 'delete') {
        $p = read_json_body();
        $id = (int)($p['campus_id'] ?? 0);
        if ($id <= 0) { http_response_code(400); echo json_encode(['success'=>false,'message'=>'campus_id required']); exit; }
        $stmt = $pdo->prepare("DELETE FROM tbl_csdl_campuses WHERE campus_id=?");
        $stmt->execute([$id]);
        echo json_encode(['success'=>true]);
        exit;
    }

    if ($action === 'set_status') {
        $p = read_json_body();
        $id = (int)($p['campus_id'] ?? 0);
        $status = isset($p['is_active']) ? (int)$p['is_active'] : (isset($p['campus_status']) ? (int)$p['campus_status'] : null);
        if ($id <= 0 || ($status !== 0 && $status !== 1)) { http_response_code(400); echo json_encode(['success'=>false,'message'=>'campus_id and valid status required']); exit; }
        $table = 'tbl_csdl_campuses';
        $col = column_exists($pdo, $table, 'campus_status') ? 'campus_status' : (column_exists($pdo, $table, 'is_active') ? 'is_active' : (column_exists($pdo, $table, 'campus_is_active') ? 'campus_is_active' : null));
        if (!$col) { http_response_code(400); echo json_encode(['success'=>false,'message'=>'status column not found']); exit; }
        $stmt = $pdo->prepare("UPDATE $table SET $col = ? WHERE campus_id = ?");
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


