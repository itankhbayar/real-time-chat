-- CreateEnum
CREATE TYPE "MessageType" AS ENUM ('TEXT', 'IMAGE', 'FILE');

-- AlterTable
ALTER TABLE "messages" ADD COLUMN "type" "MessageType" NOT NULL DEFAULT 'TEXT';
ALTER TABLE "messages" ADD COLUMN "attachment_url" TEXT;
ALTER TABLE "messages" ADD COLUMN "attachment_name" TEXT;
ALTER TABLE "messages" ADD COLUMN "attachment_mime" TEXT;
ALTER TABLE "messages" ADD COLUMN "attachment_size" INTEGER;

-- Empty string default for existing rows is already fine; content stays required with default ''.
ALTER TABLE "messages" ALTER COLUMN "content" SET DEFAULT '';
