<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
	echo json_encode(['success' => true]);
	exit;
}

require_once '../config/connection-pdo.php';

function ok($data = null) {
	echo json_encode(['success' => true, 'data' => $data]);
	exit;
}

function fail($message, $code = 400) {
	http_response_code($code);
	echo json_encode(['success' => false, 'message' => $message]);
	exit;
}

try {
	$db = getConnection();
	$action = $_GET['action'] ?? $_POST['action'] ?? '';

	if ($action === 'statuses') {
		$stmt = $db->query("SELECT status_id, status_name FROM tbl_csdl_approval_statuses ORDER BY status_id");
		ok($stmt->fetchAll());
	}

	if ($action === 'steps') {
		$stmt = $db->query("SELECT step_id, step_name FROM tbl_csdl_workflow_steps ORDER BY step_id");
		ok($stmt->fetchAll());
	}

	if ($action === 'list') {
		$stepId = isset($_GET['step_id']) && $_GET['step_id'] !== '' ? intval($_GET['step_id']) : null;
		$statusId = isset($_GET['status_id']) && $_GET['status_id'] !== '' ? intval($_GET['status_id']) : null;
		$date = $_GET['date'] ?? null;
		$q = $_GET['q'] ?? null;

		$sql = "SELECT a.*, l.loan_application_no,
				s.student_last_name, s.student_first_name, s.student_middle_name,
				CONCAT(s.student_last_name, ', ', s.student_first_name, IF(s.student_middle_name IS NULL OR s.student_middle_name = '', '', CONCAT(' ', s.student_middle_name))) AS student_full_name,
				ws.step_name,
				st.status_name,
				CONCAT(u.employee_last_name, ', ', u.employee_first_name) AS processed_by_name
			FROM tbl_csdl_loan_approvals a
			JOIN tbl_csdl_loans l ON l.loan_id = a.approval_loan_id
			JOIN tbl_csdl_students s ON s.student_id = l.loan_student_id
			JOIN tbl_csdl_workflow_steps ws ON ws.step_id = a.approval_step_id
			JOIN tbl_csdl_approval_statuses st ON st.status_id = a.approval_status_id
			LEFT JOIN tbl_csdl_employees u ON u.employee_id = a.approval_processed_by
			WHERE 1=1";

		$params = [];
		if ($stepId) { $sql .= " AND a.approval_step_id = ?"; $params[] = $stepId; }
		if ($statusId) { $sql .= " AND a.approval_status_id = ?"; $params[] = $statusId; }
		if ($date) { $sql .= " AND DATE(a.approval_date_processed) = ?"; $params[] = $date; }
		if ($q) {
			$sql .= " AND (l.loan_application_no LIKE ? OR s.student_last_name LIKE ? OR s.student_first_name LIKE ?)";
			$params[] = "%$q%"; $params[] = "%$q%"; $params[] = "%$q%";
		}
		$sql .= " ORDER BY a.approval_id DESC LIMIT 500";

		$stmt = $db->prepare($sql);
		$stmt->execute($params);
		$rows = $stmt->fetchAll();
		ok($rows);
	}

	if ($action === 'process' && $_SERVER['REQUEST_METHOD'] === 'POST') {
		$payload = json_decode(file_get_contents('php://input'), true) ?: $_POST;
		$approvalId = intval($payload['approval_id'] ?? 0);
		$statusId = intval($payload['status_id'] ?? 0);
		$amount = $payload['amount_approved'] !== null && $payload['amount_approved'] !== '' ? $payload['amount_approved'] : null;
		$remarks = $payload['remarks'] ?? null;
		if (!$approvalId || !$statusId) fail('Missing approval_id or status_id');

		// processed_by from session if available
		session_start();
		$processedBy = isset($_SESSION['role_name']) && $_SESSION['role_name'] === 'Student' ? null : ($_SESSION['employee_id'] ?? null);

		$sql = "UPDATE tbl_csdl_loan_approvals
				SET approval_status_id = ?,
					approval_amount_approved = ?,
					approval_remarks = ?,
					approval_processed_by = ?,
					approval_date_processed = NOW()
				WHERE approval_id = ?";
		$stmt = $db->prepare($sql);
		$stmt->execute([$statusId, $amount, $remarks, $processedBy, $approvalId]);
		ok(['updated' => $stmt->rowCount()]);
	}

	if ($action === 'bulkApprove' && $_SERVER['REQUEST_METHOD'] === 'POST') {
		$payload = json_decode(file_get_contents('php://input'), true) ?: $_POST;
		$ids = $payload['ids'] ?? [];
		if (!is_array($ids) || count($ids) === 0) fail('No ids provided');
		$ids = array_map('intval', $ids);
		$in = implode(',', array_fill(0, count($ids), '?'));
		session_start();
		$processedBy = isset($_SESSION['role_name']) && $_SESSION['role_name'] === 'Student' ? null : ($_SESSION['employee_id'] ?? null);
		// Assume 3 = Approved
		$sql = "UPDATE tbl_csdl_loan_approvals
				SET approval_status_id = 3,
					approval_processed_by = ?,
					approval_date_processed = NOW()
				WHERE approval_id IN ($in)";
		$params = array_merge([$processedBy], $ids);
		$stmt = $db->prepare($sql);
		$stmt->execute($params);
		ok(['updated' => $stmt->rowCount()]);
	}

	fail('Unknown action', 404);

} catch (Exception $e) {
	error_log('loan-approvals API error: ' . $e->getMessage());
	fail('Server error', 500);
}

?>


