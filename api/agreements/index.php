<?php
require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/jwt.php';
require_once __DIR__ . '/../middleware/auth.php';
require_once __DIR__ . '/../payroll/_annual.php';
require_once __DIR__ . '/../middleware/validate.php';

$auth = requireAuth();
$pdo  = getPDO();

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    // Admin may query any user; employee sees only own
    $uid = $auth['role'] === 'admin' && isset($_GET['user_id'])
        ? (int)$_GET['user_id']
        : $auth['user_id'];

    if ($auth['role'] === 'admin' && !isset($_GET['user_id'])) {
        // Return every employee/admin (active or not — a termination doesn't
        // erase their signing history) with their agreement statuses for the
        // HR overview. Contractors are excluded: they've never had an app
        // login and have no path to sign any of these forms, so listing them
        // would just be a wall of permanently-pending rows.
        $users = $pdo->query(
            "SELECT u.id, u.name, u.pay_type, u.pay_structure, u.is_active, u.wc_exempt, u.wc_required, u.hr_exempt,
                    ea.agreement_type, ea.signed_at,
                    CASE WHEN ea.agreement_type = 'workers_comp'
                         THEN JSON_UNQUOTE(JSON_EXTRACT(ea.form_data, '$.filing_type')) END AS wc_filing
             FROM users u
             LEFT JOIN employee_agreements ea ON ea.user_id = u.id
             WHERE u.role != 'contractor'
             ORDER BY u.is_active DESC, u.name, ea.agreement_type"
        )->fetchAll();

        $byUser = [];
        foreach ($users as $row) {
            $uid = $row['id'];
            if (!isset($byUser[$uid])) {
                $byUser[$uid] = [
                    'user_id'   => $uid,
                    'name'      => $row['name'],
                    'pay_type'  => $row['pay_type'],
                    'is_active' => (bool)$row['is_active'],
                    'wc_exempt' => (bool)$row['wc_exempt'],
                    'wc_required' => (bool)$row['wc_required'],
                    'hr_exempt' => (bool)$row['hr_exempt'],
                    'agreements' => [],
                    'wc_filing'  => null,
                ];
            }
            if ($row['agreement_type']) {
                $byUser[$uid]['agreements'][$row['agreement_type']] = $row['signed_at'] ?? null;
                if ($row['wc_filing'] && $row['signed_at']) $byUser[$uid]['wc_filing'] = $row['wc_filing'];
            }
        }
        echo json_encode(['employees' => array_values($byUser)]);
    } else {
        $stmt = $pdo->prepare(
            "SELECT id, user_id, agreement_type, signed_at, created_at
             FROM employee_agreements WHERE user_id = ? ORDER BY created_at"
        );
        $stmt->execute([$uid]);
        $agreements = $stmt->fetchAll();
        $ex = $pdo->prepare('SELECT wc_exempt, wc_required, hr_exempt FROM users WHERE id = ?');
        $ex->execute([$uid]);
        $flags = $ex->fetch() ?: ['wc_exempt' => 0, 'wc_required' => 0, 'hr_exempt' => 0];
        echo json_encode([
            'agreements' => $agreements,
            'wc_exempt'  => (bool)$flags['wc_exempt'],
            'wc_required' => (bool)$flags['wc_required'],
            'hr_exempt'  => (bool)$flags['hr_exempt'],
            'wc_income_year'  => WC_INCOME_YEAR,
            'wc_gross_income' => wcGrossIncomeSafe($pdo, (int)$uid, WC_INCOME_YEAR),
        ]);
    }
    exit;
}

http_response_code(405);
