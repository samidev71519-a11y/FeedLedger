BEGIN;

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "PartyRole" AS ENUM ('customer', 'supplier');

-- CreateEnum
CREATE TYPE "MovementType" AS ENUM ('purchase', 'cash', 'credit', 'expense', 'collection', 'supplierPayment');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('cash', 'transfer', 'card');

-- CreateTable
CREATE TABLE "Party" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "role" "PartyRole" NOT NULL,
    "phone" TEXT,

    CONSTRAINT "Party_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BusinessDay" (
    "date" DATE NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "BusinessDay_pkey" PRIMARY KEY ("date")
);

-- CreateTable
CREATE TABLE "Movement" (
    "number" SERIAL NOT NULL,
    "type" "MovementType" NOT NULL,
    "date" DATE NOT NULL,
    "partyId" UUID,
    "quantity" INTEGER,
    "rate" BIGINT,
    "amount" BIGINT NOT NULL,
    "initialPaid" BIGINT NOT NULL DEFAULT 0,
    "method" "PaymentMethod",
    "dueDate" DATE,
    "label" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Movement_pkey" PRIMARY KEY ("number")
);

-- CreateTable
CREATE TABLE "Allocation" (
    "settlementNumber" INTEGER NOT NULL,
    "invoiceNumber" INTEGER NOT NULL,
    "amount" BIGINT NOT NULL,

    CONSTRAINT "Allocation_pkey" PRIMARY KEY ("settlementNumber","invoiceNumber")
);

-- CreateTable
CREATE TABLE "DayClosure" (
    "date" DATE NOT NULL,
    "closedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cash" BIGINT NOT NULL,
    "credit" BIGINT NOT NULL,
    "sales" BIGINT NOT NULL,
    "purchases" BIGINT NOT NULL,
    "expenses" BIGINT NOT NULL,
    "net" BIGINT NOT NULL,

    CONSTRAINT "DayClosure_pkey" PRIMARY KEY ("date")
);

-- CreateIndex
CREATE UNIQUE INDEX "Party_role_name_key" ON "Party"("role", "name");

-- CreateIndex
CREATE INDEX "Movement_date_type_idx" ON "Movement"("date", "type");

-- CreateIndex
CREATE INDEX "Movement_partyId_date_number_idx" ON "Movement"("partyId", "date", "number");

-- CreateIndex
CREATE INDEX "Allocation_invoiceNumber_idx" ON "Allocation"("invoiceNumber");

-- AddForeignKey
ALTER TABLE "Movement" ADD CONSTRAINT "Movement_date_fkey" FOREIGN KEY ("date") REFERENCES "BusinessDay"("date") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Movement" ADD CONSTRAINT "Movement_partyId_fkey" FOREIGN KEY ("partyId") REFERENCES "Party"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Allocation" ADD CONSTRAINT "Allocation_settlementNumber_fkey" FOREIGN KEY ("settlementNumber") REFERENCES "Movement"("number") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Allocation" ADD CONSTRAINT "Allocation_invoiceNumber_fkey" FOREIGN KEY ("invoiceNumber") REFERENCES "Movement"("number") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DayClosure" ADD CONSTRAINT "DayClosure_date_fkey" FOREIGN KEY ("date") REFERENCES "BusinessDay"("date") ON DELETE RESTRICT ON UPDATE CASCADE;

-- The daily cash entry is a single replaceable figure.
CREATE UNIQUE INDEX "Movement_daily_cash_key" ON "Movement" ("date") WHERE "type" = 'cash';

ALTER TABLE "BusinessDay" ADD CONSTRAINT "BusinessDay_revision_check" CHECK ("revision" >= 0);

ALTER TABLE "Movement"
  ADD CONSTRAINT "Movement_amount_check" CHECK (
    ("type" = 'cash' AND "amount" >= 0) OR ("type" <> 'cash' AND "amount" > 0)
  ),
  ADD CONSTRAINT "Movement_paid_check" CHECK (
    CASE
      WHEN "type" = 'credit' THEN "initialPaid" = 0
      WHEN "type" = 'purchase' THEN "initialPaid" BETWEEN 0 AND "amount"
      ELSE "initialPaid" = "amount"
    END
  ),
  ADD CONSTRAINT "Movement_party_check" CHECK (
    ("partyId" IS NOT NULL) = ("type" IN ('purchase', 'credit', 'collection', 'supplierPayment'))
  ),
  ADD CONSTRAINT "Movement_quantity_check" CHECK (
    CASE WHEN "type" IN ('purchase', 'credit') THEN "quantity" IS NOT NULL AND "quantity" > 0 ELSE "quantity" IS NULL END
  ),
  ADD CONSTRAINT "Movement_rate_check" CHECK (
    CASE WHEN "type" = 'credit' THEN "rate" IS NOT NULL AND "rate" > 0 ELSE "rate" IS NULL END
  ),
  ADD CONSTRAINT "Movement_due_date_check" CHECK ("dueDate" IS NULL OR "dueDate" >= "date");

ALTER TABLE "Allocation" ADD CONSTRAINT "Allocation_amount_check"
  CHECK ("amount" > 0 AND "settlementNumber" <> "invoiceNumber");

ALTER TABLE "DayClosure" ADD CONSTRAINT "DayClosure_result_check"
  CHECK ("sales" = "cash" + "credit" AND "net" = "sales" - "purchases" - "expenses");

COMMIT;
