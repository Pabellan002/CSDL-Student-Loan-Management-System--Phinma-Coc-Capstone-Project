<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

session_start();

require_once __DIR__ . '/../config/connection-pdo.php';

function read_json(): array { $raw=file_get_contents('php://input'); if(!$raw) return []; $d=json_decode($raw,true); return is_array($d)?$d:[]; }

try{
    $pdo = getConnection();
    $action = $_GET['action'] ?? ($_POST['action'] ?? 'list');

    if($action === 'list'){
        $stmt = $pdo->query("SELECT setting_id, setting_key, setting_value, setting_description, setting_updated_by, setting_updated_at FROM tbl_csdl_settings ORDER BY setting_key ASC");
        echo json_encode(['success'=>true,'data'=>$stmt->fetchAll(PDO::FETCH_ASSOC)]); exit;
    }

    if($action === 'update'){
        $p = read_json();
        $key = trim($p['setting_key'] ?? '');
        if($key===''){ http_response_code(400); echo json_encode(['success'=>false,'message'=>'setting_key required']); exit; }
        $val = (string)($p['setting_value'] ?? '');
        $userId = isset($_SESSION['employee_id']) ? (int)$_SESSION['employee_id'] : null;
        $stmt = $pdo->prepare("UPDATE tbl_csdl_settings SET setting_value = ?, setting_updated_by = ?, setting_updated_at = NOW() WHERE setting_key = ?");
        $stmt->execute([$val, $userId, $key]);
        echo json_encode(['success'=>true]); exit;
    }

    if($action === 'bulk_update'){
        $p = read_json();
        $items = is_array($p['items'] ?? null) ? $p['items'] : [];
        if(empty($items)){ http_response_code(400); echo json_encode(['success'=>false,'message'=>'items array required']); exit; }
        $userId = isset($_SESSION['employee_id']) ? (int)$_SESSION['employee_id'] : null;
        $stmt = $pdo->prepare("UPDATE tbl_csdl_settings SET setting_value = ?, setting_updated_by = ?, setting_updated_at = NOW() WHERE setting_key = ?");
        foreach($items as $it){ if(!isset($it['setting_key'])) continue; $key=trim($it['setting_key']); $val=(string)($it['setting_value'] ?? ''); $stmt->execute([$val,$userId,$key]); }
        echo json_encode(['success'=>true,'updated'=>count($items)]); exit;
    }

    http_response_code(400); echo json_encode(['success'=>false,'message'=>'Invalid action']);
}catch(Exception $e){ http_response_code(500); echo json_encode(['success'=>false,'message'=>$e->getMessage()]); }

?>


