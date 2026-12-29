-- PostgreSQL 16 Row-Level Security (RLS) for congviec.easupso.com
-- Zero-Trust anti-IDOR enforcement across 4 roles: EXECUTIVE, DEPUTY, STAFF, GUEST.
-- Application sets per-transaction context:
--   SELECT set_config('app.current_user_id', '<user_id>', true);
--   SELECT set_config('app.current_user_role', '<role>', true);

-- Helper functions for reading current transaction user context safely
CREATE OR REPLACE FUNCTION app_current_user_id() RETURNS text AS $$
  SELECT NULLIF(current_setting('app.current_user_id', true), '');
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION app_current_user_role() RETURNS text AS $$
  SELECT NULLIF(current_setting('app.current_user_role', true), '');
$$ LANGUAGE sql STABLE;

-- ============================================================================
-- 1. Table: "Task"
-- ============================================================================
ALTER TABLE "Task" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS task_select_policy ON "Task";
CREATE POLICY task_select_policy ON "Task"
  FOR SELECT
  USING (
    app_current_user_role() IN ('EXECUTIVE', 'DEPUTY', 'GUEST')
    OR "assigneeId" = app_current_user_id()
    OR "creatorId" = app_current_user_id()
    OR "approverId" = app_current_user_id()
  );

DROP POLICY IF EXISTS task_insert_policy ON "Task";
CREATE POLICY task_insert_policy ON "Task"
  FOR INSERT
  WITH CHECK (
    app_current_user_role() IN ('EXECUTIVE', 'DEPUTY', 'STAFF')
    AND (
      app_current_user_role() IN ('EXECUTIVE', 'DEPUTY')
      OR "creatorId" = app_current_user_id()
    )
  );

DROP POLICY IF EXISTS task_update_policy ON "Task";
CREATE POLICY task_update_policy ON "Task"
  FOR UPDATE
  USING (
    app_current_user_role() IN ('EXECUTIVE', 'DEPUTY')
    OR (
      app_current_user_role() = 'STAFF'
      AND (
        "assigneeId" = app_current_user_id()
        OR "creatorId" = app_current_user_id()
      )
    )
  )
  WITH CHECK (
    app_current_user_role() IN ('EXECUTIVE', 'DEPUTY', 'STAFF')
  );

DROP POLICY IF EXISTS task_delete_policy ON "Task";
CREATE POLICY task_delete_policy ON "Task"
  FOR DELETE
  USING (
    app_current_user_role() IN ('EXECUTIVE', 'DEPUTY')
    OR (
      app_current_user_role() = 'STAFF'
      AND "creatorId" = app_current_user_id()
      AND "isDefinitionLocked" = false
    )
  );

-- ============================================================================
-- 2. Table: "TaskEvidence"
-- ============================================================================
ALTER TABLE "TaskEvidence" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS task_evidence_select_policy ON "TaskEvidence";
CREATE POLICY task_evidence_select_policy ON "TaskEvidence"
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM "Task" t
      WHERE t."id" = "TaskEvidence"."taskId"
        AND (
          app_current_user_role() IN ('EXECUTIVE', 'DEPUTY', 'GUEST')
          OR t."assigneeId" = app_current_user_id()
          OR t."creatorId" = app_current_user_id()
          OR t."approverId" = app_current_user_id()
        )
    )
  );

DROP POLICY IF EXISTS task_evidence_insert_policy ON "TaskEvidence";
CREATE POLICY task_evidence_insert_policy ON "TaskEvidence"
  FOR INSERT
  WITH CHECK (
    app_current_user_role() IN ('EXECUTIVE', 'DEPUTY', 'STAFF')
    AND "uploaderId" = app_current_user_id()
    AND EXISTS (
      SELECT 1
      FROM "Task" t
      WHERE t."id" = "TaskEvidence"."taskId"
        AND t."isResultLocked" = false
        AND (
          t."assigneeId" = app_current_user_id()
          OR app_current_user_role() IN ('EXECUTIVE', 'DEPUTY')
        )
    )
  );

DROP POLICY IF EXISTS task_evidence_delete_policy ON "TaskEvidence";
CREATE POLICY task_evidence_delete_policy ON "TaskEvidence"
  FOR DELETE
  USING (
    app_current_user_role() IN ('EXECUTIVE', 'DEPUTY')
    OR (
      app_current_user_role() = 'STAFF'
      AND "uploaderId" = app_current_user_id()
      AND EXISTS (
        SELECT 1
        FROM "Task" t
        WHERE t."id" = "TaskEvidence"."taskId"
          AND t."isResultLocked" = false
      )
    )
  );

-- ============================================================================
-- 3. Table: "AuditLog" (Append-only, no UPDATE/DELETE)
-- ============================================================================
ALTER TABLE "AuditLog" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS audit_log_select_policy ON "AuditLog";
CREATE POLICY audit_log_select_policy ON "AuditLog"
  FOR SELECT
  USING (
    app_current_user_role() IN ('EXECUTIVE', 'DEPUTY')
    OR "actorId" = app_current_user_id()
  );

DROP POLICY IF EXISTS audit_log_insert_policy ON "AuditLog";
CREATE POLICY audit_log_insert_policy ON "AuditLog"
  FOR INSERT
  WITH CHECK (
    app_current_user_role() IN ('EXECUTIVE', 'DEPUTY', 'STAFF')
  );
