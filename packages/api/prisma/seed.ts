if (process.env.NODE_ENV !== "production") {
  try { await import("dotenv/config"); } catch {}
}
import { PrismaClient } from '../src/lib/generated-prisma/index.js';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import bcrypt from 'bcryptjs';

const connectionUrl = process.env.DATABASE_URL;
if (!connectionUrl) throw new Error('DATABASE_URL is not set');

const adapter = new PrismaMariaDb(connectionUrl);
const db = new PrismaClient({ adapter });

async function main() {
  console.log('🌱 Starting Master Seed Process...');

  // --- 1. WIPE DEPENDENT DATA (Optional but keeps it clean on re-seed) ---
  console.log('🧹 Cleaning up old fee and assignment data...');
  await db.installment.deleteMany({});
  await db.studentFeeAccountItem.deleteMany({});
  await db.studentFeeAccount.deleteMany({});
  await db.feeTemplateItem.deleteMany({});
  await db.feeTemplate.deleteMany({});
  await db.subject.deleteMany({});

  // --- 2. USERS & ADMIN ---
  console.log('👤 Seeding Admin User...');
  const adminPassword = await bcrypt.hash('admin123456', 12);
  const admin = await db.user.upsert({
    where: { email: 'admin@wadeh.in' },
    update: {},
    create: {
      email: 'admin@wadeh.in',
      hashedPassword: adminPassword,
      role: 'ADMIN',
      emailVerified: true,
      profile: {
        create: {
          fullName: 'Admin User',
          phone: '9564400943',
        },
      },
    },
  });
  console.log(`✅ Admin user: ${admin.email}`);

  // --- 3. APP SETTINGS ---
  console.log('⚙️ Seeding App Settings...');
  const settings = [
    { key: 'application_fee', value: 500 },
    { key: 'enable_discounts', value: true },
    { key: 'college_name', value: 'Wadeh Medical College & Hospital' },
    { key: 'college_short_name', value: 'WMCH' },
    { key: 'tagline', value: 'Revive, Restore, Renew.' },
    { key: 'admission_open', value: true },
    { key: 'admission_year', value: 2026 },
    { key: 'admission_deadline', value: '06/05/2026' },
    { key: 'phone', value: '9564400943' },
    { key: 'email', value: 'admissions@wadeh.in' },
    { key: 'address', value: { line1: 'Nazrul Palli, near Jumma Masjid', city: 'Nalhati', district: 'Birbhum', pincode: '731243', state: 'West Bengal', country: 'India' } },
  ];

  for (const setting of settings) {
    await db.appSetting.upsert({
      where: { key: setting.key },
      update: { value: setting.value },
      create: { key: setting.key, value: setting.value },
    });
  }
  console.log(`✅ ${settings.length} app settings seeded`);

  // --- 4. PROGRAMS ---
  console.log('\n📚 Seeding Programs...');
  const programs = [
    {
      name: 'Bachelor of Electro-Homeopathy Medicine & Surgery',
      shortName: 'BEMS',
      degreeType: 'BEMS' as const,
      durationMonths: 48,
      durationDisplay: '4 Years',
      tuitionInr: 1000000,
      tuitionDisplay: '10 Lakhs *',
      description: 'A comprehensive 4-year program that trains students in the principles and practice of Electro-Homeopathy.',
      eligibility: ['10+2 with PCB', 'Minimum 50% aggregate', 'Valid ID proof'],
      outcomes: ['Licensed Practitioner', 'Clinical Expertise', 'Patient Care', 'Research Skills'],
      tags: ['Most Popular', 'In-Demand'],
      isActive: true,
    },
    {
      name: 'Certificate in Electro-Homeopathy Medicine',
      shortName: 'CEMS',
      degreeType: 'CEMS' as const,
      durationMonths: 6,
      durationDisplay: '6 Months',
      tuitionInr: 30000,
      tuitionDisplay: '₹30,000',
      description: 'A 6-month certificate program introducing the fundamentals of Electro-Homeopathy.',
      eligibility: ['10th pass or equivalent', 'Interest in alternative medicine'],
      outcomes: ['Foundation Knowledge', 'Health Awareness', 'Entry to Advanced Programs'],
      tags: ['Short Duration', 'Entry Level'],
      isActive: true,
    },
    {
      name: 'Diploma in Electro-Homeopathy Medicine & Surgery',
      shortName: 'DEMS',
      degreeType: 'DEMS' as const,
      durationMonths: 24,
      durationDisplay: '2 Years',
      tuitionInr: 180000,
      tuitionDisplay: '1.8 Lakhs *',
      description: 'A 2-year diploma program providing foundational knowledge and practical skills.',
      eligibility: ['10+2 or equivalent', 'Science background preferred', 'Valid ID proof'],
      outcomes: ['Certified Practitioner', 'OPD Management', 'Patient Counseling'],
      tags: ['Quick Start', 'Practical Focus'],
      isActive: true,
    },
    {
      name: 'Master of Electro-Homeopathy Medicine',
      shortName: 'MD',
      degreeType: 'MD' as const,
      durationMonths: 24,
      durationDisplay: '2 Years',
      tuitionInr: 900000,
      tuitionDisplay: '9 Lakhs',
      description: 'An advanced 2-year postgraduate program for qualified practitioners seeking specialization.',
      eligibility: ['B.E.M.S. or equivalent', 'Minimum 55% in UG', 'Clinical experience preferred'],
      outcomes: ['Specialist Practitioner', 'Research Leadership', 'Academic Excellence'],
      tags: ['Advanced', 'Research Focus'],
      isActive: true,
    },
    {
      name: 'Doctor of Philosophy in Electro-Homeopathy',
      shortName: 'PhD',
      degreeType: 'PHD' as const,
      durationMonths: 36,
      durationDisplay: '3 Years',
      tuitionInr: 0,
      tuitionDisplay: 'Ask for Details',
      description: 'The highest academic degree in Electro-Homeopathy, focusing on original research.',
      eligibility: ['M.D. in Electro-Homeopathy', 'Research Proposal', 'Interview'],
      outcomes: ['Research Scientist', 'Academic Professor', 'Doctorate Holder'],
      tags: ['Doctoral', 'Research'],
      isActive: true,
    },
  ];

  const dbPrograms = [];
  for (const program of programs) {
    const existing = await db.program.findFirst({ where: { shortName: program.shortName } });
    if (existing) {
      const updated = await db.program.update({
        where: { id: existing.id },
        data: program as any,
      });
      console.log(`  ✓ Updated ${program.shortName}`);
      dbPrograms.push(updated);
    } else {
      const created = await db.program.create({ data: program as any });
      console.log(`  ✓ Created ${program.shortName}`);
      dbPrograms.push(created);
    }
  }

  // --- 5. FEE HEADS ---
  console.log('\n💵 Seeding Fee Heads...');
  const heads = [
    { name: 'Tuition Fee', category: 'ACADEMIC' },
    { name: 'Admission Fee', category: 'ACADEMIC' },
    { name: 'Examination Fee', category: 'EXAM' },
    { name: 'Library Fee', category: 'OTHER' },
  ];

  const dbHeads = [];
  for (const h of heads) {
    const head = await db.feeHead.upsert({
      where: { name: h.name },
      update: {},
      create: { name: h.name, category: h.category as any, isRefundable: false },
    });
    dbHeads.push(head);
  }
  console.log(`✅ Base Fee Heads seeded.`);

  // --- 6. SUBJECT MAPS ---
  const programSubjectMap: Record<string, any[]> = {
    BEMS: [
      { code: 'ANAT101', name: 'Anatomy', semester: 1 }, { code: 'PHYS101', name: 'Physiology', semester: 1 }, { code: 'MMED101', name: 'Materia Medica', semester: 1 }, { code: 'PHAR101', name: 'Pharmacy', semester: 1 },
      { code: 'PMED102', name: 'Practice of Medicine- I', semester: 2 }, { code: 'FHYG102', name: 'Food & Hygiene', semester: 2 }, { code: 'CLPR102', name: 'Clinical Profile or Experiments', semester: 2 }, { code: 'THES102', name: 'Thesis', semester: 2 },
      { code: 'DIAT201', name: 'Diagnosis & Treatment', semester: 3 }, { code: 'PMED201', name: 'Practice of Medicine-II', semester: 3 }, { code: 'ELFU201', name: 'Electropathy Fundamentals', semester: 3 }, { code: 'OPHT201', name: 'Ophthalmology', semester: 3 },
      { code: 'ENTO202', name: 'ENT', semester: 4 }, { code: 'GYNO202', name: 'Gynaecology', semester: 4 }, { code: 'PEHM202', name: 'Practice of Electrohomeopathy & Med.', semester: 4 }, { code: 'PREE202', name: 'Principles of Electrohomeopathy', semester: 4 },
    ],
    DEMS: [
      { code: 'GANT101', name: 'General Anatomy', semester: 1 }, { code: 'GPHY101', name: 'General Physiology', semester: 1 }, { code: 'GPAT101', name: 'General Pathology', semester: 1 }, { code: 'MMED101-D', name: 'Materia Medica', semester: 1 }, { code: 'PRAC101', name: 'Practical', semester: 1 },
      { code: 'GANT102', name: 'General Anatomy', semester: 2 }, { code: 'GPHY102', name: 'General Physiology', semester: 2 }, { code: 'GPAT102', name: 'General Pathology', semester: 2 }, { code: 'MMED102-D', name: 'Materia Medica', semester: 2 }, { code: 'PRAC102', name: 'Practical', semester: 2 },
      { code: 'PMED201-D', name: 'Practice of Medicine', semester: 3 }, { code: 'EHPH201', name: 'Electrohomeopathic Pharmacy', semester: 3 }, { code: 'HHYG201', name: 'Health and Hygiene', semester: 3 }, { code: 'MMED201-D', name: 'Materia Medica', semester: 3 }, { code: 'PRAC201', name: 'Practical', semester: 3 },
      { code: 'PMED202-D', name: 'Practice of Medicine', semester: 4 }, { code: 'EHPH202', name: 'Electrohomeopathic Pharmacy', semester: 4 }, { code: 'HHYG202', name: 'Health and Hygiene', semester: 4 }, { code: 'MMED202-D', name: 'Materia Medica', semester: 4 }, { code: 'PRAC202', name: 'Practical', semester: 4 },
    ],
    MD: [
      { code: 'EHMM101', name: 'Electro Homeopathy Materia Medica', semester: 1 }, { code: 'FLPH101', name: 'Fundamental Law & Pharmacy', semester: 1 }, { code: 'PEHM101-M', name: 'Practice of Electro Homeopathy Medicine', semester: 1 }, { code: 'DIAT101-M', name: 'Diagnosis & Treatment', semester: 1 }, { code: 'THES101-M', name: 'Thesis', semester: 1 },
      { code: 'EHMM102', name: 'Electro Homeopathy Materia Medica', semester: 2 }, { code: 'FLPH102', name: 'Fundamental Law & Pharmacy', semester: 2 }, { code: 'PEHM102-M', name: 'Practice of Electro Homeopathy Medicine', semester: 2 }, { code: 'DIAT102-M', name: 'Diagnosis & Treatment', semester: 2 }, { code: 'THES102-M', name: 'Thesis', semester: 2 },
      { code: 'EHMM201', name: 'Electro Homeopathy Materia Medica', semester: 3 }, { code: 'FLPH201', name: 'Fundamental Law & Pharmacy', semester: 3 }, { code: 'PEHM201-M', name: 'Practice of Electro Homeopathy Medicine', semester: 3 }, { code: 'DIAT201-M', name: 'Diagnosis & Treatment', semester: 3 }, { code: 'THES201-M', name: 'Thesis', semester: 3 },
      { code: 'EHMM202', name: 'Electro Homeopathy Materia Medica', semester: 4 }, { code: 'FLPH202', name: 'Fundamental Law & Pharmacy', semester: 4 }, { code: 'PEHM202-M', name: 'Practice of Electro Homeopathy Medicine', semester: 4 }, { code: 'DIAT202-M', name: 'Diagnosis & Treatment', semester: 4 }, { code: 'THES202-M', name: 'Thesis', semester: 4 },
    ],
  };

  // --- 7. BATCHES, CYCLES & FEE TEMPLATES ---
  console.log('\n📅 Seeding Subjects, Batches & Fee Templates...');
  const startDate = new Date('2026-06-01T00:00:00.000Z');
  const endDate = new Date('2027-05-31T00:00:00.000Z');

  const tuitionHead = dbHeads.find(h => h.name === 'Tuition Fee')!;
  const admissionHead = dbHeads.find(h => h.name === 'Admission Fee')!;

  for (const program of dbPrograms) {
    const shortNameKey = program.shortName.split('.').join('').toUpperCase();
    const numSemesters = Math.max(1, Math.round(program.durationMonths / 6));

    let mappedKey = '';
    if (shortNameKey.includes('BEMS')) { mappedKey = 'BEMS'; }
    else if (shortNameKey.includes('MD')) { mappedKey = 'MD'; }
    else if (shortNameKey.includes('DEMS')) { mappedKey = 'DEMS'; }

    // Subjects
    const subjects = programSubjectMap[mappedKey];
    if (subjects) {
      let subjCount = 0;
      for (const subj of subjects) {
        await db.subject.upsert({
          where: { code: subj.code },
          update: { name: subj.name, semester: subj.semester, programId: program.id },
          create: { programId: program.id, code: subj.code, name: subj.name, semester: subj.semester, credits: 3 },
        });
        subjCount++;
      }
      console.log(`  ✓ Seeded ${subjCount} subjects for ${program.shortName}`);
    }

    // Admission Cycle
    let cycle = await db.admissionCycle.findFirst({
      where: { programId: program.id, year: 2026 }
    });
    if (!cycle) {
      cycle = await db.admissionCycle.create({
        data: { programId: program.id, year: 2026, startDate, endDate, isOpen: true }
      });
    }

    // Batch
    const batchName = `Class of 2026`;
    let batch = await db.batch.findFirst({
      where: { programId: program.id, name: batchName }
    });
    if (!batch) {
      batch = await db.batch.create({
        data: { programId: program.id, name: batchName, currentSemester: 1, startDate: new Date('2026-07-01T00:00:00.000Z'), endDate: new Date('2030-06-30T00:00:00.000Z') }
      });
    }

    // Fee Templates
    const totalTuition = program.tuitionInr || 50000;
    const perSemesterTuition = totalTuition / numSemesters;

    // 1. Semester-Wise
    const semTemplateName = `${program.shortName} - Semester-Wise Fee (2026)`;
    const semTemplate = await db.feeTemplate.create({
      data: { programId: program.id, academicYear: 2026, name: semTemplateName, totalAmount: totalTuition, installmentCount: 6 }
    });

    let semItems = [];
    for (let s = 1; s <= numSemesters; s++) {
      if (s === 1) {
        const admissionFee = 5000;
        semItems.push({ templateId: semTemplate.id, feeHeadId: admissionHead.id, amount: admissionFee, semester: s });
        semItems.push({ templateId: semTemplate.id, feeHeadId: tuitionHead.id, amount: perSemesterTuition - admissionFee, semester: s });
      } else {
        semItems.push({ templateId: semTemplate.id, feeHeadId: tuitionHead.id, amount: perSemesterTuition, semester: s });
      }
    }
    await db.feeTemplateItem.createMany({ data: semItems });
    console.log(`  ✓ Created '${semTemplateName}' (${numSemesters} sems)`);

    // 2. Full Course (Only if > 1 sem)
    if (numSemesters > 1) {
      const fullTemplateName = `${program.shortName} - Full Course Fee (2026)`;
      const fullTemplate = await db.feeTemplate.create({
        data: { programId: program.id, academicYear: 2026, name: fullTemplateName, totalAmount: totalTuition, installmentCount: 1 }
      });
      
      let fullItems = [];
      const admissionFee = 5000;
      fullItems.push({ templateId: fullTemplate.id, feeHeadId: admissionHead.id, amount: admissionFee, semester: 1 });
      fullItems.push({ templateId: fullTemplate.id, feeHeadId: tuitionHead.id, amount: totalTuition - admissionFee, semester: 1 });
      
      await db.feeTemplateItem.createMany({ data: fullItems });
      console.log(`  ✓ Created '${fullTemplateName}' (Lump sum)`);
    }
  }

  console.log('\n🎉 ALL SEEDING COMPLETE! 🎉\n');
}

main()
  .catch((e) => {
    console.error('❌ Final Seed Failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
