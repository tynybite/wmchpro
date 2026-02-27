import { db } from './db';

const PROGRAM_CODES: Record<string, string> = {
  'bems': '1', 
  'cems': '2',
  'dems': '3',
  'md': '4',
  'phd': '5'
};

/**
 * Generates a unique, incremental roll number in the format:
 * [2-digit Year][CollegeShortName][ProgramCode][3-digit Counter]
 * e.g. 26WMCH1001
 */
export async function generateRollNumber(
  programShortName: string, 
  admissionDate: Date
): Promise<string> {
  const year = admissionDate.getFullYear().toString().slice(-2);
  const collegeNameSetting = await db.appSetting.findUnique({
    where: { key: 'college_short_name' }
  });
  
  // Default to WMCH if setting isn't available
  const collegeStr = (collegeNameSetting?.value as string) || 'WMCH';
  
  // Normalize program matching
  const pName = programShortName.toLowerCase().replace(/[^a-z]/g, '');
  const pCode = PROGRAM_CODES[pName] || '9'; // 9 for unknown program
  
  const sequenceName = `ROLL_${year}_${pCode}`;
  
  // Atomically increment the sequence counter
  const sequence = await db.sequence.upsert({
    where: { name: sequenceName },
    update: { value: { increment: 1 } },
    create: { name: sequenceName, value: 1 }
  });

  const counterStr = sequence.value.toString().padStart(3, '0');
  
  return `${year}${collegeStr}${pCode}${counterStr}`;
}
