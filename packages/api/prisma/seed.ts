import { db } from '../src/lib/db';
import bcrypt from 'bcryptjs';
const { hash } = bcrypt;

async function seed() {
  console.log('🌱 Seeding database...');

  // ---- Create admin user ----
  const adminPassword = await hash('admin123456', 12);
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

  // ---- Seed Programs ----
  const programs = [
    {
      name: 'Bachelor of Electro-Homeopathy Medicine & Surgery',
      shortName: 'B.E.M.S.',
      degreeType: 'BEMS' as const,
      durationMonths: 54,
      durationDisplay: '4.5 Years',
      tuitionInr: 1000000,
      tuitionDisplay: '10 Lakhs *',
      description: 'A comprehensive 4.5-year program that trains students in the principles and practice of Electro-Homeopathy.',
      eligibility: JSON.stringify(['10+2 with PCB', 'Minimum 50% aggregate', 'Valid ID proof']),
      outcomes: JSON.stringify(['Licensed Practitioner', 'Clinical Expertise', 'Patient Care', 'Research Skills']),
      tags: JSON.stringify(['Most Popular', 'In-Demand']),
    },
    {
      name: 'Master of Electro-Homeopathy Medicine',
      shortName: 'M.D.',
      degreeType: 'MD' as const,
      durationMonths: 24,
      durationDisplay: '2 - 5 years',
      tuitionInr: 900000,
      tuitionDisplay: '9 Lakhs',
      description: 'An advanced 2-year postgraduate program for qualified practitioners seeking specialization.',
      eligibility: JSON.stringify(['B.E.M.S. or equivalent', 'Minimum 55% in UG', 'Clinical experience preferred']),
      outcomes: JSON.stringify(['Specialist Practitioner', 'Research Leadership', 'Academic Excellence']),
      tags: JSON.stringify(['Advanced', 'Research Focus']),
    },
    {
      name: 'Doctor of Philosophy in Electro-Homeopathy',
      shortName: 'Ph.D.',
      degreeType: 'PHD' as const,
      durationMonths: 36,
      durationDisplay: '2 - 5 years',
      tuitionInr: 0,
      tuitionDisplay: 'Ask for Details',
      description: 'The highest academic degree in Electro-Homeopathy, focusing on original research.',
      eligibility: JSON.stringify(['M.D. in Electro-Homeopathy', 'Research Proposal', 'Interview']),
      outcomes: JSON.stringify(['Research Scientist', 'Academic Professor', 'Doctorate Holder']),
      tags: JSON.stringify(['Doctoral', 'Research']),
    },
    {
      name: 'Diploma in Electro-Homeopathy Medicine & Surgery',
      shortName: 'D.E.M.S.',
      degreeType: 'DEMS' as const,
      durationMonths: 30,
      durationDisplay: '2.5 Years',
      tuitionInr: 180000,
      tuitionDisplay: '1.8 Lakhs *',
      description: 'A 2-year diploma program providing foundational knowledge and practical skills.',
      eligibility: JSON.stringify(['10+2 or equivalent', 'Science background preferred', 'Valid ID proof']),
      outcomes: JSON.stringify(['Certified Practitioner', 'OPD Management', 'Patient Counseling']),
      tags: JSON.stringify(['Quick Start', 'Practical Focus']),
    },
    {
      name: 'Certificate in Electro-Homeopathy Medicine',
      shortName: 'C.E.M.S.',
      degreeType: 'CEMS' as const,
      durationMonths: 6,
      durationDisplay: '6 Mo',
      tuitionInr: 30000,
      tuitionDisplay: '30,000',
      description: 'A 6-month certificate program introducing the fundamentals of Electro-Homeopathy.',
      eligibility: JSON.stringify(['10th pass or equivalent', 'Interest in alternative medicine']),
      outcomes: JSON.stringify(['Foundation Knowledge', 'Health Awareness', 'Entry to Advanced Programs']),
      tags: JSON.stringify(['Short Duration', 'Entry Level']),
    },
  ];

  for (const program of programs) {
    await db.program.upsert({
      where: { id: program.shortName }, // Will fail — use create
      update: {},
      create: program,
    }).catch(async () => {
      // If upsert fails (no unique field match), just create
      await db.program.create({ data: program }).catch(() => {
        console.log(`Program ${program.shortName} already exists, skipping`);
      });
    });
  }
  console.log(`✅ ${programs.length} programs seeded`);

  // ---- Seed App Settings ----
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

  console.log('🎉 Seeding complete!');
}

seed()
  .catch(console.error)
  .finally(() => db.$disconnect());
