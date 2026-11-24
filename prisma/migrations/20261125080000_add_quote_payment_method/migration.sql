CREATE TYPE "PaymentMethod" AS ENUM ('INVOICE_10_DAYS', 'SWISH_ON_SITE', 'CARD_ON_SITE');
ALTER TABLE "Job" ADD COLUMN "paymentMethod" "PaymentMethod";
