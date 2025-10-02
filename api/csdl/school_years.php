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
        // Prefer new sy_status column if present
        $col = 'sy_is_active';
        try {
            $db = $pdo->query('SELECT DATABASE()')->fetchColumn();
            $chk = $pdo->prepare("SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='tbl_csdl_school_years' AND COLUMN_NAME='sy_status'");
            $chk->execute([$db]);
            if ((int)$chk->fetchColumn() > 0) { $col = 'sy_status'; }
        } catch (Exception $e) {}
        $stmt = $pdo->query("SELECT sy_id, sy_code, sy_semester_id, sy_start_date, sy_end_date, $col AS sy_is_active FROM tbl_csdl_school_years ORDER BY sy_id DESC");
        echo json_encode(['success'=>true,'data'=>$stmt->fetchAll(PDO::FETCH_ASSOC)]); exit;
    }

    if ($action === 'meta') {
        $sem = $pdo->query("SELECT semester_id, semester_name FROM tbl_csdl_semesters ORDER BY semester_id")->fetchAll(PDO::FETCH_ASSOC);
        echo json_encode(['success'=>true,'data'=>['semesters'=>$sem]]); exit;
    }

    if ($action === 'stats') {
        $total = (int)$pdo->query("SELECT COUNT(*) FROM tbl_csdl_school_years")->fetchColumn();
        $statusCol = 'sy_is_active';
        try {
            $db = $pdo->query('SELECT DATABASE()')->fetchColumn();
            $chk = $pdo->prepare("SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='tbl_csdl_school_years' AND COLUMN_NAME='sy_status'");
            $chk->execute([$db]);
            if ((int)$chk->fetchColumn() > 0) { $statusCol = 'sy_status'; }
        } catch (Exception $e) {}
        $active = (int)$pdo->query("SELECT COUNT(*) FROM tbl_csdl_school_years WHERE $statusCol=1")->fetchColumn();
        echo json_encode(['success'=>true,'data'=>['total'=>$total,'active'=>$active,'inactive'=>max($total-$active,0)]]); exit;
    }

    if ($action === 'create') {
        $p = read_json(); if (empty($p['sy_code']) || empty($p['sy_semester_id'])) { http_response_code(400); echo json_encode(['success'=>false,'message'=>'sy_code and sy_semester_id required']); exit; }
        // Insert with new sy_status if present, else fallback to sy_is_active
        $statusCol = 'sy_is_active';
        try {
            $db = $pdo->query('SELECT DATABASE()')->fetchColumn();
            $chk = $pdo->prepare("SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='tbl_csdl_school_years' AND COLUMN_NAME='sy_status'");
            $chk->execute([$db]);
            if ((int)$chk->fetchColumn() > 0) { $statusCol = 'sy_status'; }
        } catch (Exception $e) {}
        $stmt = $pdo->prepare("INSERT INTO tbl_csdl_school_years (sy_code, sy_semester_id, sy_start_date, sy_end_date, $statusCol) VALUES (?,?,?,?,1)");
        $stmt->execute([$p['sy_code'], (int)$p['sy_semester_id'], $p['sy_start_date']??null, $p['sy_end_date']??null]);
        echo json_encode(['success'=>true,'id'=>$pdo->lastInsertId()]); exit;
    }

    if ($action === 'update') {
        $p = read_json(); if (empty($p['sy_id']) || empty($p['sy_code']) || empty($p['sy_semester_id'])) { http_response_code(400); echo json_encode(['success'=>false,'message'=>'Missing fields']); exit; }
        $stmt = $pdo->prepare("UPDATE tbl_csdl_school_years SET sy_code=?, sy_semester_id=?, sy_start_date=?, sy_end_date=? WHERE sy_id=?");
        $stmt->execute([$p['sy_code'], (int)$p['sy_semester_id'], $p['sy_start_date']??null, $p['sy_end_date']??null, (int)$p['sy_id']]);
        echo json_encode(['success'=>true]); exit;
    }

    if ($action === 'delete') {
        $p = read_json(); $id=(int)($p['sy_id']??0); if($id<=0){ http_response_code(400); echo json_encode(['success'=>false,'message'=>'sy_id required']); exit; }
        $stmt=$pdo->prepare("DELETE FROM tbl_csdl_school_years WHERE sy_id=?"); $stmt->execute([$id]); echo json_encode(['success'=>true]); exit;
    }

    if ($action === 'set_status') {
        $p = read_json();
        $id = (int)($p['sy_id'] ?? 0);
        $status = isset($p['sy_is_active']) ? (int)$p['sy_is_active'] : (isset($p['sy_status']) ? (int)$p['sy_status'] : null);
        if ($id <= 0 || ($status !== 0 && $status !== 1)) { http_response_code(400); echo json_encode(['success'=>false,'message'=>'sy_id and valid status required']); exit; }
        // Update whichever column exists
        $col = 'sy_is_active';
        try {
            $db = $pdo->query('SELECT DATABASE()')->fetchColumn();
            $chk = $pdo->prepare("SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='tbl_csdl_school_years' AND COLUMN_NAME='sy_status'");
            $chk->execute([$db]);
            if ((int)$chk->fetchColumn() > 0) { $col = 'sy_status'; }
        } catch (Exception $e) {}
        $stmt = $pdo->prepare("UPDATE tbl_csdl_school_years SET $col=? WHERE sy_id=?");
        $stmt->execute([$status, $id]);
        echo json_encode(['success'=>true]); exit;
    }

    http_response_code(400); echo json_encode(['success'=>false,'message'=>'Invalid action']);
} catch (Exception $e) { http_response_code(500); echo json_encode(['success'=>false,'message'=>$e->getMessage()]); }

?>

