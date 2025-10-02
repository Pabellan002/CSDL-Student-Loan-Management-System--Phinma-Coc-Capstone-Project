<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Access-Control-Allow-Methods: GET, OPTIONS');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

require_once __DIR__ . '/../config/connection-pdo.php';

try {
    $pdo = getConnection();
    $op = $_GET['operation'] ?? 'getStats';

    if ($op === 'getStats') {
        // Finance-specific queue metrics
        $inFinance = (int)$pdo->query("SELECT COUNT(*) FROM tbl_csdl_loans WHERE loan_current_step_id=3 AND loan_status_id IN (1,2)")->fetchColumn();
        $sentToCoo = (int)$pdo->query("SELECT COUNT(*) FROM tbl_csdl_loans WHERE loan_current_step_id=4 AND loan_status_id IN (1,2)")->fetchColumn();
        $completedToday = (int)$pdo->query("SELECT COUNT(*) FROM tbl_csdl_loans WHERE loan_current_step_id=5 AND DATE(loan_updated_at)=CURDATE()")->fetchColumn();
        $declinedToday = (int)$pdo->query("SELECT COUNT(*) FROM tbl_csdl_loans WHERE loan_status_id=4 AND DATE(loan_updated_at)=CURDATE()")->fetchColumn();

        echo json_encode(['success'=>true,'data'=>[
            'inFinanceReview'=>$inFinance,
            'sentToCoo'=>$sentToCoo,
            'completedToday'=>$completedToday,
            'declinedToday'=>$declinedToday,
        ]]);
        exit;
    }

    if ($op === 'getMonthlyApplications') {
        $end = $_GET['end'] ?? '';
        if ($end && !preg_match('/^\d{4}-\d{2}$/', $end)) { $end = ''; }
        if ($end === '') { $end = date('Y-m'); }
        [$ey,$em] = explode('-', $end);
        $endDate = sprintf('%04d-%02d-01', (int)$ey, (int)$em);
        // Build last 12 months window
        $months = [];
        $base = new DateTime($endDate);
        for ($i=11;$i>=0;$i--) { $d=clone $base; $d->modify("-$i months"); $months[]=$d->format('Y-m'); }

        // Query monthly counts within the window
        $stmt = $pdo->prepare("SELECT DATE_FORMAT(loan_application_date,'%Y-%m') ym, COUNT(*) cnt
                               FROM tbl_csdl_loans
                               WHERE loan_application_date >= DATE_SUB(?, INTERVAL 11 MONTH)
                                 AND loan_application_date < DATE_ADD(DATE_FORMAT(?, '%Y-%m-01'), INTERVAL 1 MONTH)
                               GROUP BY ym ORDER BY ym");
        $stmt->execute([$endDate, $endDate]);
        $map = [];
        foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $r) { $map[$r['ym']] = (int)$r['cnt']; }
        $monthly = array_map(function($m) use($map){ return ['ym'=>$m,'count'=>$map[$m]??0]; }, $months);

        echo json_encode(['success'=>true,'monthly'=>$monthly]);
        exit;
    }

    http_response_code(400);
    echo json_encode(['success'=>false,'message'=>'Invalid operation']);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['success'=>false,'message'=>$e->getMessage()]);
}
?>


