/*
  Synchronizes the approved strict role responsibilities.
  This migration only changes permission catalog/grants. Existing user DENY
  restrictions and business data are intentionally preserved.
*/
IF NOT EXISTS (SELECT 1 FROM dbo.permissions WHERE permission_code=N'UC-071')
    INSERT dbo.permissions(permission_code,domain_code,description)
    VALUES(N'UC-071',N'ASSURANCE',N'Consulter les assurances sans les modifier');

IF NOT EXISTS (SELECT 1 FROM dbo.permissions WHERE permission_code=N'UC-072')
    INSERT dbo.permissions(permission_code,domain_code,description)
    VALUES(N'UC-072',N'MAINLEVEE',N'Consulter ou télécharger un certificat de mainlevée');

UPDATE dbo.permissions SET active=1 WHERE permission_code IN (N'UC-071',N'UC-072');

/* Remove only grants that conflict with the approved matrix. */
DELETE FROM dbo.role_permissions
WHERE (permission_code IN (N'UC-007',N'UC-009') AND role_code=N'RESPONSABLE')
   OR (permission_code IN (N'UC-011',N'UC-014',N'UC-015',N'UC-016',N'UC-018',N'UC-019',N'UC-026')
       AND role_code IN (N'RESPONSABLE',N'ADMINISTRATEUR'))
   OR (permission_code IN (N'UC-034',N'UC-035',N'UC-036') AND role_code=N'ADMINISTRATEUR')
   OR (permission_code=N'UC-034' AND role_code IN (N'ANALYSTE',N'RESPONSABLE'))
   OR (permission_code=N'UC-037' AND role_code=N'CONSEILLER')
   OR (permission_code=N'UC-046' AND role_code=N'CONSEILLER')
   OR (permission_code IN (N'UC-031',N'UC-032'));

/* Read-only permissions are independent of insurance mutation and release delivery. */
INSERT dbo.role_permissions(role_code,permission_code)
SELECT grant_row.role_code, grant_row.permission_code
FROM (VALUES
    (N'CONSEILLER',N'UC-071'),(N'ANALYSTE',N'UC-071'),
    (N'RESPONSABLE',N'UC-071'),(N'ADMINISTRATEUR',N'UC-071'),
    (N'CONSEILLER',N'UC-072'),(N'RESPONSABLE',N'UC-072'),
    (N'ADMINISTRATEUR',N'UC-072')
) AS grant_row(role_code,permission_code)
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.role_permissions existing
    WHERE existing.role_code=grant_row.role_code
      AND existing.permission_code=grant_row.permission_code
);
