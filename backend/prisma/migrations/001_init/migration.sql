-- CreateTable
CREATE TABLE "Org" (
    "id" TEXT NOT NULL,

    CONSTRAINT "Org_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Actor" (
    "id" TEXT NOT NULL,
    "org" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "role" TEXT NOT NULL,
    "hash" TEXT NOT NULL,
    "scopes" TEXT[],
    "expires" TIMESTAMP(3),
    "revoked" BOOLEAN NOT NULL DEFAULT false,
    "cost" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Actor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Campaign" (
    "id" TEXT NOT NULL,
    "org" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "stage" TEXT NOT NULL,
    "kind" TEXT NOT NULL,

    CONSTRAINT "Campaign_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Spend" (
    "org" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL,
    "amount" INTEGER NOT NULL,

    CONSTRAINT "Spend_pkey" PRIMARY KEY ("org","campaignId","at")
);

-- CreateTable
CREATE TABLE "Lead" (
    "id" TEXT NOT NULL,
    "org" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "name" TEXT NOT NULL,
    "company" TEXT NOT NULL,
    "industry" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "size" INTEGER,
    "profile" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'New',
    "ownerId" TEXT,
    "at" TIMESTAMP(3) NOT NULL,
    "score" INTEGER NOT NULL DEFAULT 0,
    "good" BOOLEAN NOT NULL DEFAULT false,
    "reasons" JSONB NOT NULL DEFAULT '{}',
    "crm" TEXT,

    CONSTRAINT "Lead_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Touch" (
    "org" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Touch_pkey" PRIMARY KEY ("org","leadId","campaignId","at")
);

-- CreateTable
CREATE TABLE "Deal" (
    "id" TEXT NOT NULL,
    "org" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "at" TIMESTAMP(3) NOT NULL,
    "closed" TIMESTAMP(3),
    "state" TEXT NOT NULL,
    "external" TEXT,

    CONSTRAINT "Deal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Event" (
    "id" TEXT NOT NULL,
    "org" TEXT NOT NULL,
    "actorId" TEXT,
    "type" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Version" (
    "id" TEXT NOT NULL,
    "org" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "settings" JSONB NOT NULL,
    "report" TEXT NOT NULL,

    CONSTRAINT "Version_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Actor_email_key" ON "Actor"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Actor_hash_key" ON "Actor"("hash");

-- CreateIndex
CREATE UNIQUE INDEX "Actor_org_id_key" ON "Actor"("org", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Campaign_org_id_key" ON "Campaign"("org", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Campaign_org_name_key" ON "Campaign"("org", "name");

-- CreateIndex
CREATE INDEX "Lead_org_ownerId_at_idx" ON "Lead"("org", "ownerId", "at");

-- CreateIndex
CREATE UNIQUE INDEX "Lead_org_id_key" ON "Lead"("org", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Lead_org_email_key" ON "Lead"("org", "email");

-- CreateIndex
CREATE UNIQUE INDEX "Lead_org_phone_key" ON "Lead"("org", "phone");

-- CreateIndex
CREATE INDEX "Deal_org_state_idx" ON "Deal"("org", "state");

-- CreateIndex
CREATE UNIQUE INDEX "Deal_org_external_key" ON "Deal"("org", "external");

-- CreateIndex
CREATE INDEX "Event_org_type_at_idx" ON "Event"("org", "type", "at");

-- CreateIndex
CREATE INDEX "Version_org_at_idx" ON "Version"("org", "at");

-- AddForeignKey
ALTER TABLE "Actor" ADD CONSTRAINT "Actor_org_fkey" FOREIGN KEY ("org") REFERENCES "Org"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Campaign" ADD CONSTRAINT "Campaign_org_fkey" FOREIGN KEY ("org") REFERENCES "Org"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Spend" ADD CONSTRAINT "Spend_org_campaignId_fkey" FOREIGN KEY ("org", "campaignId") REFERENCES "Campaign"("org", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_org_fkey" FOREIGN KEY ("org") REFERENCES "Org"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_org_ownerId_fkey" FOREIGN KEY ("org", "ownerId") REFERENCES "Actor"("org", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Touch" ADD CONSTRAINT "Touch_org_leadId_fkey" FOREIGN KEY ("org", "leadId") REFERENCES "Lead"("org", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Touch" ADD CONSTRAINT "Touch_org_campaignId_fkey" FOREIGN KEY ("org", "campaignId") REFERENCES "Campaign"("org", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Deal" ADD CONSTRAINT "Deal_org_leadId_fkey" FOREIGN KEY ("org", "leadId") REFERENCES "Lead"("org", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Event" ADD CONSTRAINT "Event_org_fkey" FOREIGN KEY ("org") REFERENCES "Org"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Event" ADD CONSTRAINT "Event_org_actorId_fkey" FOREIGN KEY ("org", "actorId") REFERENCES "Actor"("org", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Version" ADD CONSTRAINT "Version_org_fkey" FOREIGN KEY ("org") REFERENCES "Org"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

