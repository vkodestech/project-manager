-- CreateTable
CREATE TABLE "ProjectFile" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "filename" VARCHAR(255) NOT NULL,
    "mimeType" VARCHAR(32) NOT NULL,
    "size" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProjectFile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProjectFile_projectId_createdAt_idx" ON "ProjectFile"("projectId", "createdAt");

-- AddForeignKey
ALTER TABLE "ProjectFile" ADD CONSTRAINT "ProjectFile_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Migrate legacy cover images into project files so no data is lost.
INSERT INTO "ProjectFile" ("id", "projectId", "filename", "mimeType", "size", "data", "createdAt")
SELECT
    'legacy-' || "projectId",
    "projectId",
    'sampul.' || CASE "mimeType"
        WHEN 'image/png' THEN 'png'
        WHEN 'image/webp' THEN 'webp'
        ELSE 'jpg'
    END,
    "mimeType",
    "size",
    "data",
    "updatedAt"
FROM "ProjectImage";

-- DropTable
DROP TABLE "ProjectImage";
