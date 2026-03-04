/*
  Warnings:

  - You are about to drop the column `ledgerId` on the `payments` table. All the data in the column will be lost.
  - You are about to drop the `fee_ledger` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `fee_structures` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE `fee_ledger` DROP FOREIGN KEY `fee_ledger_feeStructureId_fkey`;

-- DropForeignKey
ALTER TABLE `fee_ledger` DROP FOREIGN KEY `fee_ledger_studentId_fkey`;

-- DropForeignKey
ALTER TABLE `fee_structures` DROP FOREIGN KEY `fee_structures_programId_fkey`;

-- DropForeignKey
ALTER TABLE `payments` DROP FOREIGN KEY `payments_ledgerId_fkey`;

-- DropIndex
DROP INDEX `payments_ledgerId_fkey` ON `payments`;

-- AlterTable
ALTER TABLE `fee_templates` ADD COLUMN `installmentCount` INTEGER NOT NULL DEFAULT 6;

-- AlterTable
ALTER TABLE `payments` DROP COLUMN `ledgerId`;

-- DropTable
DROP TABLE `fee_ledger`;

-- DropTable
DROP TABLE `fee_structures`;
