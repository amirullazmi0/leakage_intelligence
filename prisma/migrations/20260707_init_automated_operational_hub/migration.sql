CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TYPE "IssueType" AS ENUM ('GAS', 'BAHAN', 'QRIS', 'LAINNYA');
CREATE TYPE "ReviewStatus" AS ENUM ('APPROVED', 'PENDING_REVIEW', 'CANCELED');

CREATE TABLE "raw_whatsapp_messages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "message_id" TEXT NOT NULL,
    "sender_name" TEXT,
    "sender_phone" TEXT NOT NULL,
    "message_text" TEXT,
    "image_url" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT,
    "updated_at" TIMESTAMPTZ(6),
    "updated_by" TEXT,
    "deleted_at" TIMESTAMPTZ(6),
    "deleted_by" TEXT,

    CONSTRAINT "raw_whatsapp_messages_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "daily_reports" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "report_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "qris_amount" DECIMAL(15, 2) NOT NULL DEFAULT 0,
    "cash_amount" DECIMAL(15, 2) NOT NULL DEFAULT 0,
    "total_revenue" DECIMAL(15, 2) NOT NULL DEFAULT 0,
    "ai_confidence_score" DOUBLE PRECISION,
    "review_status" "ReviewStatus" NOT NULL DEFAULT 'APPROVED',
    "raw_message_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT,
    "updated_at" TIMESTAMPTZ(6),
    "updated_by" TEXT,
    "deleted_at" TIMESTAMPTZ(6),
    "deleted_by" TEXT,

    CONSTRAINT "daily_reports_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "operational_issues" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "issue_type" "IssueType" NOT NULL DEFAULT 'LAINNYA',
    "description" TEXT,
    "status" VARCHAR(50) NOT NULL DEFAULT 'OPEN',
    "review_status" "ReviewStatus" NOT NULL DEFAULT 'APPROVED',
    "image_proof_url" TEXT,
    "reported_by" TEXT,
    "raw_message_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT,
    "updated_at" TIMESTAMPTZ(6),
    "updated_by" TEXT,
    "deleted_at" TIMESTAMPTZ(6),
    "deleted_by" TEXT,

    CONSTRAINT "operational_issues_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "raw_whatsapp_messages_message_id_key" ON "raw_whatsapp_messages"("message_id");
CREATE INDEX "raw_whatsapp_messages_sender_phone_idx" ON "raw_whatsapp_messages"("sender_phone");
CREATE INDEX "raw_whatsapp_messages_deleted_at_idx" ON "raw_whatsapp_messages"("deleted_at");
CREATE INDEX "daily_reports_report_date_idx" ON "daily_reports"("report_date");
CREATE INDEX "daily_reports_review_status_idx" ON "daily_reports"("review_status");
CREATE INDEX "daily_reports_raw_message_id_idx" ON "daily_reports"("raw_message_id");
CREATE INDEX "daily_reports_deleted_at_idx" ON "daily_reports"("deleted_at");
CREATE INDEX "operational_issues_status_idx" ON "operational_issues"("status");
CREATE INDEX "operational_issues_review_status_idx" ON "operational_issues"("review_status");
CREATE INDEX "operational_issues_raw_message_id_idx" ON "operational_issues"("raw_message_id");
CREATE INDEX "operational_issues_deleted_at_idx" ON "operational_issues"("deleted_at");

ALTER TABLE "daily_reports"
ADD CONSTRAINT "daily_reports_raw_message_id_fkey"
FOREIGN KEY ("raw_message_id") REFERENCES "raw_whatsapp_messages"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "operational_issues"
ADD CONSTRAINT "operational_issues_raw_message_id_fkey"
FOREIGN KEY ("raw_message_id") REFERENCES "raw_whatsapp_messages"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;