-- ============================================================================
-- Migration: semester-on-template-items
--
-- Transforms the fee system from "one template per semester" to
-- "one template per program+year with semester-tagged items".
-- ============================================================================

-- Phase 1: Drop foreign keys that Prisma needs to recreate
ALTER TABLE `fee_template_items`
DROP FOREIGN KEY `fee_template_items_templateId_fkey`;

ALTER TABLE `fee_templates`
DROP FOREIGN KEY `fee_templates_programId_fkey`;

ALTER TABLE `student_fee_accounts`
DROP FOREIGN KEY `student_fee_accounts_studentId_fkey`;

-- Phase 2: Drop old unique constraints
DROP INDEX `fee_template_items_templateId_feeHeadId_key` ON `fee_template_items`;

DROP INDEX `fee_templates_programId_academicYear_semester_key` ON `fee_templates`;

DROP INDEX `student_fee_accounts_studentId_academicYear_semester_key` ON `student_fee_accounts`;

-- Phase 3: Add semester column to fee_template_items (default 1)
ALTER TABLE `fee_template_items`
ADD COLUMN `semester` INTEGER NOT NULL DEFAULT 1;

-- Phase 4: Copy semester from parent template to each item (before we drop the column)
UPDATE `fee_template_items` fi
JOIN `fee_templates` ft ON fi.templateId = ft.id
SET
    fi.semester = COALESCE(ft.semester, 1);

-- Phase 5: Merge duplicate templates (same program+year, different semester)

-- For each program+year group, pick the FIRST created template as the "survivor"
-- Move items from the other templates into the survivor, then delete the others

-- 5a. Reparent items from duplicate templates to the surviving template
-- The surviving template is the one with the MIN(id) for each programId+academicYear group
UPDATE `fee_template_items` fi
JOIN `fee_templates` ft ON fi.templateId = ft.id
JOIN (
    SELECT
        programId,
        academicYear,
        MIN(id) as survivorId
    FROM `fee_templates`
    GROUP BY
        programId,
        academicYear
) survivors ON ft.programId = survivors.programId
AND ft.academicYear = survivors.academicYear
SET
    fi.templateId = survivors.survivorId
WHERE
    ft.id != survivors.survivorId;

-- 5b. Reparent student_fee_accounts from duplicate templates to survivor
UPDATE `student_fee_accounts` sfa
JOIN `fee_templates` ft ON sfa.templateId = ft.id
JOIN (
    SELECT
        programId,
        academicYear,
        MIN(id) as survivorId
    FROM `fee_templates`
    GROUP BY
        programId,
        academicYear
) survivors ON ft.programId = survivors.programId
AND ft.academicYear = survivors.academicYear
SET
    sfa.templateId = survivors.survivorId
WHERE
    ft.id != survivors.survivorId;

-- 5c. Update the survivor template names and totalAmount
UPDATE `fee_templates` ft
JOIN (
    SELECT survivorId, SUM(amount) as newTotal
    FROM (
            SELECT s.survivorId, fi.amount
            FROM `fee_template_items` fi
                JOIN (
                    SELECT
                        programId, academicYear, MIN(id) as survivorId
                    FROM `fee_templates`
                    GROUP BY
                        programId, academicYear
                ) s ON fi.templateId = s.survivorId
        ) combined
    GROUP BY
        survivorId
) totals ON ft.id = totals.survivorId
SET
    ft.totalAmount = totals.newTotal;

-- 5d. Delete the non-survivor duplicate templates (items already moved)
DELETE ft
FROM `fee_templates` ft
WHERE
    ft.id NOT IN(
        SELECT survivorId
        FROM (
                SELECT MIN(id) as survivorId
                FROM `fee_templates`
                GROUP BY
                    programId, academicYear
            ) survivors
    );

-- Phase 6: Drop the semester column from fee_templates
ALTER TABLE `fee_templates` DROP COLUMN `semester`;

-- Phase 7: Add new unique constraints
CREATE UNIQUE INDEX `fee_template_items_templateId_feeHeadId_semester_key` ON `fee_template_items` (
    `templateId`,
    `feeHeadId`,
    `semester`
);

CREATE UNIQUE INDEX `fee_templates_programId_academicYear_key` ON `fee_templates` (`programId`, `academicYear`);

CREATE UNIQUE INDEX `student_fee_accounts_studentId_templateId_semester_key` ON `student_fee_accounts` (
    `studentId`,
    `templateId`,
    `semester`
);