<?php
require_once __DIR__ . '/_helper.php';

// Per-employee payroll totals for a calendar year (time × rate in effect that
// week, minus lunch penalties, plus gas/bonus adjustments; loan deductions
// shown separately). Shared by the Annual Summary report and the workers'
// comp form's gross-income figure so the two never disagree.
// $onlyUid limits it to one person.
function payrollAnnualSummary(PDO $pdo, int $year, ?int $onlyUid = null): array {
    // Time entries: per user per ISO week (to respect weekly OT rules), with quarter
    $entries = $pdo->prepare("
        SELECT te.user_id,
               YEARWEEK(te.start_time, 3)     AS iso_week,
               QUARTER(te.start_time)          AS quarter,
               SUM(ROUND(TIMESTAMPDIFF(SECOND, te.start_time, te.end_time) / 60)) AS minutes
        FROM time_entries te
        WHERE YEAR(te.start_time) = :year
          AND te.approval_status = 'approved'
          AND te.end_time IS NOT NULL
          AND te.cost_category != 'day_end'
          AND (:uid IS NULL OR te.user_id = :uid2)
        GROUP BY te.user_id, YEARWEEK(te.start_time, 3), QUARTER(te.start_time)
    ");
    $entries->execute([':year' => $year, ':uid' => $onlyUid, ':uid2' => $onlyUid]);

    $byUser = [];
    foreach ($entries->fetchAll() as $r) {
        $uid = (int)$r['user_id'];
        $byUser[$uid]['weeks'][(string)$r['iso_week']] = [
            'minutes' => (int)$r['minutes'],
            'quarter' => (int)$r['quarter'],
        ];
    }

    // Subtract applied "no lunch registered" penalties from each week's paid
    // minutes (capped at that week's own minutes — never negative)
    foreach (lunchPenaltyMinutesByWeek($pdo, "$year-01-01", "$year-12-31", $onlyUid) as $uid => $penWeeks) {
        foreach ($penWeeks as $wk => $pen) {
            if (isset($byUser[$uid]['weeks'][(string)$wk])) {
                $w = &$byUser[$uid]['weeks'][(string)$wk];
                $w['minutes'] -= min($pen, $w['minutes']);
                unset($w);
            }
        }
    }

    // Adjustments grouped by user + quarter
    $adjs = $pdo->prepare("
        SELECT user_id, type, SUM(amount) AS total, QUARTER(period_start) AS quarter
        FROM pay_adjustments
        WHERE YEAR(period_start) = :year
          AND (:uid IS NULL OR user_id = :uid2)
        GROUP BY user_id, type, QUARTER(period_start)
    ");
    $adjs->execute([':year' => $year, ':uid' => $onlyUid, ':uid2' => $onlyUid]);
    foreach ($adjs->fetchAll() as $a) {
        $uid = (int)$a['user_id'];
        $q   = (int)$a['quarter'];
        if ($a['type'] === 'gas_allowance') {
            $byUser[$uid]['adj_gas'][$q] = ($byUser[$uid]['adj_gas'][$q] ?? 0) + (float)$a['total'];
        } else {
            $byUser[$uid]['adj_bonus'][$q] = ($byUser[$uid]['adj_bonus'][$q] ?? 0) + (float)$a['total'];
        }
    }

    // Loan deductions grouped by user + quarter
    $loans = $pdo->prepare("
        SELECT l.user_id, QUARTER(lp.period_start) AS quarter, SUM(lp.amount) AS total
        FROM loan_payments lp
        JOIN employee_loans l ON l.id = lp.loan_id
        WHERE YEAR(lp.period_start) = :year
          AND (:uid IS NULL OR l.user_id = :uid2)
        GROUP BY l.user_id, QUARTER(lp.period_start)
    ");
    $loans->execute([':year' => $year, ':uid' => $onlyUid, ':uid2' => $onlyUid]);
    foreach ($loans->fetchAll() as $l) {
        $byUser[(int)$l['user_id']]['loans'][(int)$l['quarter']] = (float)$l['total'];
    }

    // All active users + any users who have data this year
    $uids = array_keys($byUser);
    $cols = 'id, name, pay_type, pay_rate, pay_structure, overtime_rate, gas_weekly_allowance';
    if ($onlyUid !== null) {
        $stmt = $pdo->prepare("SELECT $cols FROM users WHERE id = ?");
        $stmt->execute([$onlyUid]);
    } elseif ($uids) {
        $ph   = implode(',', array_fill(0, count($uids), '?'));
        $stmt = $pdo->prepare("SELECT $cols FROM users WHERE is_active = 1 OR id IN ($ph) ORDER BY name");
        $stmt->execute($uids);
    } else {
        $stmt = $pdo->query("SELECT $cols FROM users WHERE is_active = 1 ORDER BY name");
    }
    $userMap = [];
    foreach ($stmt->fetchAll() as $u) { $userMap[(int)$u['id']] = $u; }

    $result = [];
    foreach ($userMap as $uid => $u) {
        $ud    = $byUser[$uid] ?? [];
        $weeks = $ud['weeks'] ?? [];
        // Skip users with no activity or financial records this year
        if (empty($weeks) && empty($ud['adj_gas']) && empty($ud['adj_bonus']) && empty($ud['loans'])) continue;

        $qtrs = [];

        foreach ($weeks as $wk => $wData) {
            $q   = $wData['quarter'];
            $hrs = $wData['minutes'] / 60;

            // $wk is YEARWEEK(..., 3) — ISO year + week, e.g. "202633". Resolve
            // to that week's Monday so the rate lookup reflects whatever was
            // actually in effect THAT week, not necessarily today's live rate.
            $isoYear  = substr($wk, 0, 4);
            $isoWeek  = substr($wk, 4, 2);
            $weekStart = (new DateTimeImmutable("{$isoYear}-W{$isoWeek}-1"))->format('Y-m-d');
            $periodPay = payRateForPeriod($pdo, $uid, $weekStart, $u['pay_rate'], $u['pay_structure']);
            $isSalary  = $periodPay['pay_structure'] === 'salary';

            if ($isSalary) {
                $weekBase = $periodPay['pay_rate'];
                $regHrs   = $hrs;
                $otHrs    = 0;
            } elseif ($u['pay_type'] === 'w2') {
                // No overtime multiplier at this company — every hour is paid at the same rate.
                $regHrs   = min($hrs, 40);
                $otHrs    = max(0, $hrs - 40);
                $weekBase = $hrs * $periodPay['pay_rate'];
            } else {
                $regHrs   = $hrs;
                $otHrs    = 0;
                $weekBase = $hrs * $periodPay['pay_rate'];
            }

            $qtrs[$q]['hours']     = ($qtrs[$q]['hours']     ?? 0) + $hrs;
            $qtrs[$q]['reg_hours'] = ($qtrs[$q]['reg_hours'] ?? 0) + $regHrs;
            $qtrs[$q]['ot_hours']  = ($qtrs[$q]['ot_hours']  ?? 0) + $otHrs;
            $qtrs[$q]['base']      = ($qtrs[$q]['base']      ?? 0) + $weekBase;
        }

        // Gas allowance comes only from explicit, admin-approved pay_adjustments rows
        // (the "Review Gas Allowances" action) — never auto-computed from the employee's
        // gas_weekly_allowance profile field, or it would double-count on top of that adjustment.
        foreach ($ud['adj_gas']   ?? [] as $q => $amt) { $qtrs[$q]['gas']   = ($qtrs[$q]['gas']   ?? 0) + $amt; }
        foreach ($ud['adj_bonus'] ?? [] as $q => $amt) { $qtrs[$q]['bonus'] = ($qtrs[$q]['bonus'] ?? 0) + $amt; }
        foreach ($ud['loans']     ?? [] as $q => $amt) { $qtrs[$q]['loan_ded'] = ($qtrs[$q]['loan_ded'] ?? 0) + $amt; }

        $annual = ['hours' => 0, 'reg_hours' => 0, 'ot_hours' => 0, 'base' => 0, 'gas' => 0, 'bonus' => 0, 'loan_ded' => 0, 'gross' => 0, 'net' => 0];
        $out    = [];
        foreach ([1, 2, 3, 4] as $q) {
            $qd      = $qtrs[$q] ?? [];
            $gross   = ($qd['base'] ?? 0) + ($qd['gas'] ?? 0) + ($qd['bonus'] ?? 0);
            $loanDed = $qd['loan_ded'] ?? 0;
            $out[$q] = [
                'hours'     => round($qd['hours']     ?? 0, 2),
                'reg_hours' => round($qd['reg_hours'] ?? 0, 2),
                'ot_hours'  => round($qd['ot_hours']  ?? 0, 2),
                'base'      => round($qd['base']      ?? 0, 2),
                'gas'       => round($qd['gas']       ?? 0, 2),
                'bonus'     => round($qd['bonus']     ?? 0, 2),
                'loan_ded'  => round($loanDed, 2),
                'gross'     => round($gross, 2),
                'net'       => round(max(0, $gross - $loanDed), 2),
            ];
            foreach (['hours','reg_hours','ot_hours','base','gas','bonus','loan_ded','gross','net'] as $f) {
                $annual[$f] += $out[$q][$f];
            }
        }
        foreach ($annual as $k => $v) { $annual[$k] = round($v, 2); }

        $result[] = [
            'user_id'       => $uid,
            'name'          => $u['name'],
            'pay_type'      => $u['pay_type'],
            'pay_structure' => $u['pay_structure'] ?? 'hourly',
            'pay_rate'      => (float)$u['pay_rate'],
            'quarters'      => $out,
            'annual'        => $annual,
        ];
    }

    return $result;
}

// The workers' comp quote is for coverage starting Jan 1, 2027, so the income
// figure is what each person received in 2026 — pinned so a form signed in
// January doesn't suddenly show a near-zero 2027 total.
const WC_INCOME_YEAR = 2026;

// Gross income an employee received in $year, for the workers' comp form:
// payroll gross (hours, gas, bonus) + flat-rate payments + contractor-invoice
// checks that actually went out (printed or cleared — not drafts or voids).
function wcGrossIncome(PDO $pdo, int $uid, int $year): float {
    $rows  = payrollAnnualSummary($pdo, $year, $uid);
    $total = $rows ? (float)$rows[0]['annual']['gross'] : 0.0;

    // Optional sources — a table that doesn't exist on this database (e.g.
    // flat_rate_payments was never migrated to production) counts as zero
    // instead of failing the whole form.
    $extras = [
        "SELECT COALESCE(SUM(amount), 0) FROM flat_rate_payments
         WHERE user_id = ? AND status = 'issued' AND YEAR(period_start) = ?",
        "SELECT COALESCE(SUM(amount), 0) FROM check_registry
         WHERE user_id = ? AND source = 'contractor'
           AND status IN ('printed','cleared') AND YEAR(issued_date) = ?",
    ];
    foreach ($extras as $sql) {
        try {
            $q = $pdo->prepare($sql);
            $q->execute([$uid, $year]);
            $total += (float)$q->fetchColumn();
        } catch (PDOException $e) {
            error_log('wcGrossIncome: ' . $e->getMessage());
        }
    }
    return round($total, 2);
}

// Same, but never throws — for places where a missing figure must not block
// anything (listing documents, signing the form). Null means "couldn't compute".
function wcGrossIncomeSafe(PDO $pdo, int $uid, int $year): ?float {
    try { return wcGrossIncome($pdo, $uid, $year); }
    catch (Throwable $e) { error_log('wcGrossIncome: ' . $e->getMessage()); return null; }
}
