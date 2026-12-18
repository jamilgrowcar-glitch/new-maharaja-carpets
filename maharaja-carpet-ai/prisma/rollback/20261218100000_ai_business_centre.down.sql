-- Undo of 20261218100000_ai_business_centre. Deletes ALL leads, chats, approvals, jobs, notifications,
-- follow-ups and complaints. Take a backup first (npm run online:backup).
-- Run it with:  npx prisma db execute --file prisma/rollback/20261218100000_ai_business_centre.down.sql
-- then:         DELETE FROM "_prisma_migrations" WHERE migration_name = '20261218100000_ai_business_centre';
DROP TABLE IF EXISTS "Message", "Conversation", "FollowUp", "Complaint", "Lead", "AgentRun", "ApprovalRequest",
  "AutomationJob", "Notification", "AutomationSetting", "PlatformInstance" CASCADE;
UPDATE "Role" SET "permissions" = array_to_string(ARRAY(
  SELECT p FROM unnest(string_to_array("permissions", ',')) AS p
  WHERE p NOT IN ('ai.dashboard','ai.assistant','leads.view','leads.edit','inbox.view','inbox.reply','complaints.edit','approvals.decide','automation.manage')
), ',');
