-- Backfill: vendor and employee checks created from Check Registry → New
-- Check were saved without the payee's address (only the name was looked
-- up), so they printed with no address. Copy the address from the vendor /
-- employee record onto those checks. Safe to run more than once — only
-- touches checks that have no address yet.
--
-- RUN THIS IN phpMyAdmin (fieldclock DB) after deploying the fix.

-- 1) Checks that will get an address:
SELECT c.id, c.check_number, c.payee_name, c.status, COALESCE(v.address, u.address) AS address_to_add
FROM check_registry c
LEFT JOIN vendors v ON v.id = c.vendor_id
LEFT JOIN users   u ON u.id = c.user_id
WHERE (c.payee_address IS NULL OR c.payee_address = '')
  AND COALESCE(v.address, u.address) IS NOT NULL AND COALESCE(v.address, u.address) != '';

-- 2) Fill them in:
UPDATE check_registry c
LEFT JOIN vendors v ON v.id = c.vendor_id
LEFT JOIN users   u ON u.id = c.user_id
SET c.payee_address = COALESCE(v.address, u.address)
WHERE (c.payee_address IS NULL OR c.payee_address = '')
  AND COALESCE(v.address, u.address) IS NOT NULL AND COALESCE(v.address, u.address) != '';

-- 3) Vendors with NO address on file (their checks will still print blank
--    until you add one in Accounts Payable → Vendors):
SELECT id, name FROM vendors WHERE address IS NULL OR address = '' ORDER BY name;
