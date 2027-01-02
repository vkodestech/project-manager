-- Additive migration: divisions, task deadlines/completion timestamps.
-- Rollback: drop the new columns/tables/constraints in reverse order. Existing
-- rows keep working because every new column is nullable.

-- CreateTable
CREATE TABLE "Division" (
    "id" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Division_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "TeamMembership" ADD COLUMN "divisionId" TEXT;
ALTER TABLE "TeamInvitation" ADD COLUMN "divisionId" TEXT;
ALTER TABLE "Project" ADD COLUMN "divisionId" TEXT;

-- AlterTable
ALTER TABLE "Task" ADD COLUMN "deadline" DATE;
ALTER TABLE "Task" ADD COLUMN "completedAt" TIMESTAMPTZ(3);

-- CreateIndex
CREATE INDEX "Division_teamId_idx" ON "Division"("teamId");

-- Case-insensitive division name uniqueness per team (matches Project pattern).
CREATE UNIQUE INDEX "Division_team_name_lower_key" ON "Division"("teamId", lower(btrim("name")));

-- CreateIndex
CREATE INDEX "Project_teamId_divisionId_idx" ON "Project"("teamId", "divisionId");
CREATE INDEX "Task_projectId_deadline_idx" ON "Task"("projectId", "deadline");
CREATE INDEX "TeamInvitation_divisionId_idx" ON "TeamInvitation"("divisionId");
CREATE INDEX "TeamMembership_teamId_divisionId_idx" ON "TeamMembership"("teamId", "divisionId");

-- AddForeignKey
ALTER TABLE "Division" ADD CONSTRAINT "Division_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TeamMembership" ADD CONSTRAINT "TeamMembership_divisionId_fkey" FOREIGN KEY ("divisionId") REFERENCES "Division"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TeamInvitation" ADD CONSTRAINT "TeamInvitation_divisionId_fkey" FOREIGN KEY ("divisionId") REFERENCES "Division"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Project" ADD CONSTRAINT "Project_divisionId_fkey" FOREIGN KEY ("divisionId") REFERENCES "Division"("id") ON DELETE SET NULL ON UPDATE CASCADE;
