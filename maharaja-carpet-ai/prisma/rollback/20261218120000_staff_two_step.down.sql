-- Undo the two-step sign-in migration (AI copy only). Everyone signs in with the password alone again.
-- Run in the copy's database, then: DELETE FROM "_prisma_migrations" WHERE migration_name = '20261218120000_staff_two_step';
DROP TABLE IF EXISTS "StaffMfa" CASCADE;
