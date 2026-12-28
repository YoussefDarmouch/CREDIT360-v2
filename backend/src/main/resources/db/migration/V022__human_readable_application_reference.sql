-- V022: Convert legacy UUID-style application references (D-<32hex>) to human-readable D-YYYY-000001 format
UPDATE dbo.credit_applications
SET reference = 'D-' + CAST(YEAR(created_at) AS VARCHAR(4)) + '-' + RIGHT('000000' + CAST(id AS VARCHAR(10)), 6)
WHERE reference LIKE 'D-%'
  AND LEN(reference) = 34
  AND reference NOT LIKE 'D-[0-9][0-9][0-9][0-9]-[0-9][0-9][0-9][0-9][0-9][0-9]';

