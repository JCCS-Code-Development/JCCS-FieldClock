-- Migration: retire the old workers' comp form (ghost / premium plan + ID
-- photo) and release the new "Solicitud de Cotización — Workers'
-- Compensation" quote request (individual vs. company).
--
-- Deletes EVERY existing workers' comp submission so everyone shows as
-- pending again and gets the orange "documents to sign" banner. Other
-- onboarding documents are untouched. Only 1099 people are asked — W-2
-- employees (paid through ADP) and wc_exempt / hr_exempt people aren't.
--
-- THIS CANNOT BE UNDONE. The old rows hold SSNs, ID photos and signatures.
-- Before running it, download the current Excel from HR Compliance →
-- Workers' Comp if you want to keep a copy.
--
-- RUN THIS IN phpMyAdmin (fieldclock DB) right after deploying the matching
-- code. (Before that, the old app is still live and people could keep
-- submitting the old form.)

-- 1) How many will be deleted:
SELECT COUNT(*) AS old_workers_comp_forms
FROM `employee_agreements` WHERE `agreement_type` = 'workers_comp';

-- 2) Delete them:
DELETE FROM `employee_agreements` WHERE `agreement_type` = 'workers_comp';

-- 3) Check: should be 0.
SELECT COUNT(*) AS remaining FROM `employee_agreements` WHERE `agreement_type` = 'workers_comp';

-- 4) Valentina Valencia must fill out the new form: remove her exemption.
--    (The form is only for 1099 people — W-2 employees are paid through ADP
--    and are never asked. If she shows as W-2 below, she still won't be
--    asked until her pay type is 1099.)
UPDATE `users` SET `wc_exempt` = 0
WHERE name LIKE '%Valentina%' AND name LIKE '%Valencia%';
SELECT id, name, pay_type, wc_exempt, hr_exempt FROM `users`
WHERE name LIKE '%Valentina%' AND name LIKE '%Valencia%';

-- 4b) Julianna Calle also fills it out (to see it in the app). Clears both
--     the workers' comp and the all-documents exemption.
UPDATE `users` SET `wc_exempt` = 0, `hr_exempt` = 0
WHERE name LIKE '%Julianna%' AND name LIKE '%Calle%';
SELECT id, name, role, pay_type, is_active, wc_exempt, hr_exempt FROM `users`
WHERE name LIKE '%Julianna%' AND name LIKE '%Calle%';

-- 5) Who has to fill out the form now (active, 1099, not exempt):
SELECT name FROM `users`
WHERE is_active = 1 AND role != 'contractor' AND pay_type != 'w2'
  AND wc_exempt = 0 AND hr_exempt = 0
ORDER BY name;
