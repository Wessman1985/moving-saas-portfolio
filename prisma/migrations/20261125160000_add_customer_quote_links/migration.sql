ALTER TABLE "Job"
  ADD COLUMN "offerLinkHash" TEXT,
  ADD COLUMN "offerLinkExpiresAt" TIMESTAMPTZ(3),
  ADD COLUMN "offerLinkVersion" TIMESTAMPTZ(3),
  ADD COLUMN "offerSnapshot" JSONB,
  ADD COLUMN "quoteAcceptedOnline" BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX "Job_offerLinkHash_key" ON "Job"("offerLinkHash");
