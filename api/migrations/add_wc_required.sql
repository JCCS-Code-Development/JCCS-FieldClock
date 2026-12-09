-- Migration: "Require workers' comp form" flag.
-- The workers' comp quote request is only for 1099 people; W-2 employees
-- (paid through ADP) aren't asked. wc_required = 1 asks a W-2 employee
-- anyway. Toggle per person in Admin → Employees → Edit (shown for W-2).
--
-- RUN THIS IN phpMyAdmin (fieldclock DB) BEFORE deploying the matching
-- code — the new code reads users.wc_required, and My Documents, HR
-- Compliance and the Employees page would fail without the column.

ALTER TABLE `users`
  ADD COLUMN `wc_required` TINYINT(1) NOT NULL DEFAULT 0 AFTER `wc_exempt`;

-- Julianna Calle and Valentina Valencia must fill it out.
UPDATE `users` SET `wc_required` = 1, `wc_exempt` = 0 WHERE
     (name LIKE '%Julianna%'  AND name LIKE '%Calle%')
  OR (name LIKE '%Valentina%' AND name LIKE '%Valencia%');

-- Check: should list both.
SELECT id, name, pay_type, wc_exempt, wc_required, hr_exempt FROM `users` WHERE wc_required = 1;
