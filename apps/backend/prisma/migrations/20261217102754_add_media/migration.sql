-- CreateTable
CREATE TABLE "Media" (
    "name" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Media_pkey" PRIMARY KEY ("name")
);

