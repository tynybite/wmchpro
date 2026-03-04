/*
  Warnings:

  - A unique constraint covering the columns `[receiptNumber]` on the table `payments` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE `payments` ADD COLUMN `offlineRef` VARCHAR(191) NULL,
    ADD COLUMN `paymentMode` ENUM('ONLINE', 'CASH', 'CHEQUE', 'BANK_TRANSFER', 'UPI') NOT NULL DEFAULT 'ONLINE',
    ADD COLUMN `receiptNumber` VARCHAR(191) NULL,
    ADD COLUMN `recordedBy` VARCHAR(191) NULL,
    MODIFY `razorpayOrderId` VARCHAR(191) NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE `student_fee_accounts` ADD COLUMN `concessionAmount` DOUBLE NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE `concessions` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `type` ENUM('PERCENTAGE', 'FIXED') NOT NULL,
    `value` DOUBLE NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `concessions_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `student_concessions` (
    `id` VARCHAR(191) NOT NULL,
    `studentId` VARCHAR(191) NOT NULL,
    `concessionId` VARCHAR(191) NOT NULL,
    `accountId` VARCHAR(191) NOT NULL,
    `appliedAmount` DOUBLE NOT NULL,
    `remarks` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `student_concessions_studentId_concessionId_accountId_key`(`studentId`, `concessionId`, `accountId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `payments_receiptNumber_key` ON `payments`(`receiptNumber`);

-- CreateIndex
CREATE INDEX `payments_receiptNumber_idx` ON `payments`(`receiptNumber`);

-- AddForeignKey
ALTER TABLE `student_concessions` ADD CONSTRAINT `student_concessions_studentId_fkey` FOREIGN KEY (`studentId`) REFERENCES `students`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `student_concessions` ADD CONSTRAINT `student_concessions_concessionId_fkey` FOREIGN KEY (`concessionId`) REFERENCES `concessions`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `student_concessions` ADD CONSTRAINT `student_concessions_accountId_fkey` FOREIGN KEY (`accountId`) REFERENCES `student_fee_accounts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
