-- Project status is metadata (separate from archiving). Existing projects
-- automatically get status ACTIVE; archiving remains controlled by the archivedAt column.
-- Rollback: drop the index then the column, then drop the "ProjectStatus" type.
CREATE TYPE "ProjectStatus" AS ENUM ('ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED');

ALTER TABLE "Project"
  ADD COLUMN "status" "ProjectStatus" NOT NULL DEFAULT 'ACTIVE';

CREATE INDEX "Project_teamId_status_idx" ON "Project"("teamId", "status");
