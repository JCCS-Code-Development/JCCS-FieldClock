<?php
// Surface a real message instead of a bare 500 when something goes wrong —
// the client only has a generic "Could not save" fallback otherwise.
set_exception_handler(function ($e) {
    http_response_code(500);
    echo json_encode(['error' => $e->getMessage()]);
    exit;
});

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/jwt.php';
require_once __DIR__ . '/../middleware/auth.php';
require_once __DIR__ . '/../middleware/validate.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') { http_response_code(405); exit; }

$auth = requireAuth();
$body = jsonBody();
$pdo  = getPDO();

requireFields($body, ['agreement_type', 'signature_data']);

$VALID_TYPES = ['non_solicitation','conflict_of_interest','at_will','emergency_contact','i9','w4','workers_comp'];
$type = sanitizeString($body['agreement_type']);
if (!in_array($type, $VALID_TYPES)) {
    http_response_code(422);
    echo json_encode(['error' => 'Invalid agreement type.']);
    exit;
}

if (empty($body['signature_data']) || strlen($body['signature_data']) < 100) {
    http_response_code(422);
    echo json_encode(['error' => 'Signature is required.']);
    exit;
}

// Check if already signed — once signed, cannot be overwritten
$check = $pdo->prepare('SELECT signed_at FROM employee_agreements WHERE user_id = ? AND agreement_type = ?');
$check->execute([$auth['user_id'], $type]);
$existing = $check->fetch();
if ($existing && $existing['signed_at']) {
    http_response_code(409);
    echo json_encode(['error' => 'This document has already been signed and cannot be modified.']);
    exit;
}

// Workers' comp quote request: must say whether it's filed as an individual
// or as a company. This also turns away submissions of the old ghost/premium
// coverage form from a phone still running a cached copy of the app.
if ($type === 'workers_comp') {
    $filing = $body['form_data']['filing_type'] ?? '';
    if (!in_array($filing, ['individual', 'company'], true)) {
        http_response_code(422);
        echo json_encode(['error' => 'This form has been updated. Close the app completely, reopen it, and fill out the new form. / Este formulario fue actualizado. Cierre la app por completo, vuelva a abrirla y llene el nuevo formulario.']);
        exit;
    }
}

// Gross income comes from payroll records, never from what the phone sent.
if ($type === 'workers_comp' && is_array($body['form_data'] ?? null)) {
    require_once __DIR__ . '/../payroll/_annual.php';
    $gross = wcGrossIncomeSafe($pdo, (int)$auth['user_id'], WC_INCOME_YEAR);
    if ($gross !== null) $body['form_data']['gross_sales'] = $gross;
    $body['form_data']['gross_income_year'] = WC_INCOME_YEAR;
}

$formData = isset($body['form_data']) ? json_encode($body['form_data']) : null;

// Behind a proxy/CDN, X-Forwarded-For is often a comma-separated list
// ("client, proxy1, proxy2") that blows past the 45-char ip_address column
// and fails the whole insert. Keep just the originating client IP.
$rawIp = $_SERVER['HTTP_X_FORWARDED_FOR'] ?? $_SERVER['REMOTE_ADDR'] ?? '';
$ip    = trim(explode(',', $rawIp)[0]);
$ip    = $ip !== '' ? substr($ip, 0, 45) : null;

// UPSERT: insert or update (only if not yet signed)
$stmt = $pdo->prepare(
    'INSERT INTO employee_agreements (user_id, agreement_type, form_data, signature_data, signed_at, ip_address)
     VALUES (?, ?, ?, ?, NOW(), ?)
     ON DUPLICATE KEY UPDATE
       form_data      = VALUES(form_data),
       signature_data = VALUES(signature_data),
       signed_at      = NOW(),
       ip_address     = VALUES(ip_address)'
);
$stmt->execute([$auth['user_id'], $type, $formData, $body['signature_data'], $ip]);

echo json_encode(['message' => 'Signed successfully.', 'signed_at' => date('c')]);
