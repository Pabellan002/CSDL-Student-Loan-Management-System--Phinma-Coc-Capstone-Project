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
        $stmt = $pdo->query("SELECT year_level_id, year_level_code, year_level_name, year_level_type FROM tbl_csdl_year_levels ORDER BY year_level_name");
        echo json_encode(['success'=>true,'data'=>$stmt->fetchAll(PDO::FETCH_ASSOC)]); exit;
    }

    if ($action === 'meta') {
        $types = $pdo->query("SELECT DISTINCT year_level_type FROM tbl_csdl_year_levels ORDER BY year_level_type")->fetchAll(PDO::FETCH_COLUMN);
        echo json_encode(['success'=>true,'data'=>['types'=>$types]]); exit;
    }

    if ($action === 'stats') {
        $total = (int)$pdo->query("SELECT COUNT(*) FROM tbl_csdl_year_levels")->fetchColumn();
        $college = 0;
        try { $college = (int)$pdo->query("SELECT COUNT(*) FROM tbl_csdl_year_levels WHERE year_level_type = 'college'")->fetchColumn(); } catch (Exception $e) { $college = 0; }
        $basic = 0;
        try { $basic = (int)$pdo->query("SELECT COUNT(*) FROM tbl_csdl_year_levels WHERE year_level_type = 'basic_education'")->fetchColumn(); } catch (Exception $e) { $basic = 0; }
        $graduate = 0;
        try { $graduate = (int)$pdo->query("SELECT COUNT(*) FROM tbl_csdl_year_levels WHERE year_level_type = 'graduate'")->fetchColumn(); } catch (Exception $e) { $graduate = 0; }
        echo json_encode(['success'=>true,'data'=>['total'=>$total,'college'=>$college,'basic_education'=>$basic,'graduate'=>$graduate]]); exit;
    }

    if ($action === 'create') {
        $p = read_json();
        if (empty($p['year_level_code']) || empty($p['year_level_name']) || empty($p['year_level_type'])) {
            http_response_code(400); echo json_encode(['success'=>false,'message'=>'Required: year_level_code, year_level_name, year_level_type']); exit;
        }
        $stmt = $pdo->prepare("INSERT INTO tbl_csdl_year_levels (year_level_code, year_level_name, year_level_type) VALUES (?,?,?)");
        $stmt->execute([$p['year_level_code'], $p['year_level_name'], $p['year_level_type']]);
        echo json_encode(['success'=>true,'id'=>$pdo->lastInsertId()]); exit;
    }

    if ($action === 'update') {
        $p = read_json();
        if (empty($p['year_level_id']) || empty($p['year_level_code']) || empty($p['year_level_name']) || empty($p['year_level_type'])) {
            http_response_code(400); echo json_encode(['success'=>false,'message'=>'Missing required fields']); exit;
        }
        $stmt = $pdo->prepare("UPDATE tbl_csdl_year_levels SET year_level_code=?, year_level_name=?, year_level_type=? WHERE year_level_id=?");
        $stmt->execute([$p['year_level_code'], $p['year_level_name'], $p['year_level_type'], (int)$p['year_level_id']]);
        echo json_encode(['success'=>true]); exit;
    }

    if ($action === 'delete') {
        $p = read_json(); $id=(int)($p['year_level_id']??0); if($id<=0){ http_response_code(400); echo json_encode(['success'=>false,'message'=>'year_level_id required']); exit; }
        $stmt=$pdo->prepare("DELETE FROM tbl_csdl_year_levels WHERE year_level_id=?"); $stmt->execute([$id]); echo json_encode(['success'=>true]); exit;
    }

    http_response_code(400); echo json_encode(['success'=>false,'message'=>'Invalid action']);
} catch (Exception $e) { http_response_code(500); echo json_encode(['success'=>false,'message'=>$e->getMessage()]); }

?>
