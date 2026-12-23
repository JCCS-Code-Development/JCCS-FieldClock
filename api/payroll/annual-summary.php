<?php
require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/jwt.php';
require_once __DIR__ . '/../middleware/auth.php';
require_once __DIR__ . '/_annual.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') { http_response_code(405); exit; }
$auth = requireAuth(); requireAdmin($auth);

$year = isset($_GET['year']) ? (int)$_GET['year'] : (int)date('Y');
$pdo  = getPDO();

echo json_encode(['year' => $year, 'employees' => payrollAnnualSummary($pdo, $year)]);
