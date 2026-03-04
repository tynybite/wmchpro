-- AlterTable
ALTER TABLE `payments` ADD COLUMN `installmentId` VARCHAR(191) NULL,
    ADD COLUMN `studentFeeAccountId` VARCHAR(191) NULL;

-- CreateTable
CREATE TABLE `student_fee_accounts` (
    `id` VARCHAR(191) NOT NULL,
    `studentId` VARCHAR(191) NOT NULL,
    `templateId` VARCHAR(191) NOT NULL,
    `academicYear` INTEGER NOT NULL,
    `semester` INTEGER NULL,
    `totalAmount` DOUBLE NOT NULL,
    `dueAmount` DOUBLE NOT NULL,
    `status` ENUM('DRAFT', 'ACTIVE', 'SETTLED', 'CANCELLED') NOT NULL DEFAULT 'ACTIVE',
    `remarks` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `student_fee_accounts_studentId_academicYear_semester_key`(`studentId`, `academicYear`, `semester`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `student_fee_account_items` (
    `id` VARCHAR(191) NOT NULL,
    `accountId` VARCHAR(191) NOT NULL,
    `feeHeadId` VARCHAR(191) NOT NULL,
    `amount` DOUBLE NOT NULL,

    UNIQUE INDEX `student_fee_account_items_accountId_feeHeadId_key`(`accountId`, `feeHeadId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `installments` (
    `id` VARCHAR(191) NOT NULL,
    `accountId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `dueDate` DATETIME(3) NOT NULL,
    `amount` DOUBLE NOT NULL,
    `paidAmount` DOUBLE NOT NULL DEFAULT 0,
    `status` ENUM('PENDING', 'PARTIAL', 'PAID', 'OVERDUE') NOT NULL DEFAULT 'PENDING',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `student_fee_accounts` ADD CONSTRAINT `student_fee_accounts_studentId_fkey` FOREIGN KEY (`studentId`) REFERENCES `students`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `student_fee_accounts` ADD CONSTRAINT `student_fee_accounts_templateId_fkey` FOREIGN KEY (`templateId`) REFERENCES `fee_templates`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `student_fee_account_items` ADD CONSTRAINT `student_fee_account_items_accountId_fkey` FOREIGN KEY (`accountId`) REFERENCES `student_fee_accounts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `student_fee_account_items` ADD CONSTRAINT `student_fee_account_items_feeHeadId_fkey` FOREIGN KEY (`feeHeadId`) REFERENCES `fee_heads`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `installments` ADD CONSTRAINT `installments_accountId_fkey` FOREIGN KEY (`accountId`) REFERENCES `student_fee_accounts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payments` ADD CONSTRAINT `payments_studentFeeAccountId_fkey` FOREIGN KEY (`studentFeeAccountId`) REFERENCES `student_fee_accounts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payments` ADD CONSTRAINT `payments_installmentId_fkey` FOREIGN KEY (`installmentId`) REFERENCES `installments`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
