-- Make Michael Guzman fill out the workers' comp quote request.
-- Run once in phpMyAdmin (fieldclock DB). Safe to re-run.

-- 1) Preview: should show exactly one person. If it shows more or none,
--    stop and adjust the WHERE clause.
SELECT id, name, role, pay_type, is_active, wc_exempt, wc_required, hr_exempt
FROM `users` WHERE name LIKE '%Michael%' AND name LIKE '%Guzman%';

-- 2) Require the form (wc_required covers him even if he's W-2), clear the
--    workers' comp exemption, and clear the HR-documents exemption, which
--    otherwise hides every document from him.
UPDATE `users` SET `wc_required` = 1, `wc_exempt` = 0, `hr_exempt` = 0
WHERE name LIKE '%Michael%' AND name LIKE '%Guzman%';

-- 3) Check: he should now show wc_required = 1, wc_exempt = 0, hr_exempt = 0.
SELECT id, name, pay_type, wc_exempt, wc_required, hr_exempt
FROM `users` WHERE name LIKE '%Michael%' AND name LIKE '%Guzman%';
