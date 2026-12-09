-- Migration: retire the old workers' comp form (ghost / premium plan + ID
-- photo) and release the new "Solicitud de Cotización — Workers'
-- Compensation" quote request (individual vs. company).
--
-- Deletes EVERY existing workers' comp submission so everyone shows as
-- pending again and gets the orange "documents to sign" banner. Other
-- onboarding documents are untouched. wc_exempt / hr_exempt people still
-- aren't asked.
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
