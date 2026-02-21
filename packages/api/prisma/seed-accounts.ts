/**
 * Seed script — creates dummy accounts for development/testing.
 *
 * Accounts created:
 *   - 1 Moderator  (mod@wadeh.in / mod12345)
 *   - 2 Faculty    (faculty1@wadeh.in / faculty12345, faculty2@wadeh.in / faculty12345)
 *   - 2 Students   (student1@wadeh.in / student12345, student2@wadeh.in / student12345)
 *
 * Usage:
 *   cd packages/api
 *   npx tsx prisma/seed-accounts.ts
 */

import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const db = new PrismaClient();

async function main() {
  console.log('🌱 Seeding dummy accounts...\n');

  // ── 1 MODERATOR ──
  const modPw = await bcrypt.hash('mod12345', 12);
  const mod = await db.user.upsert({
    where: { email: 'mod@wadeh.in' },
    update: {},
    create: {
      email: 'mod@wadeh.in',
      hashedPassword: modPw,
      role: 'MODERATOR',
      emailVerified: true,
      profile: {
        create: {
          fullName: 'Moderator User',
          phone: '9876543210',
        },
      },
    },
    include: { profile: true },
  });
  console.log(`✅ Moderator: ${mod.email} (password: mod12345)`);

  // ── 2 FACULTY ──
  const facPw = await bcrypt.hash('faculty12345', 12);

  const fac1 = await db.user.upsert({
    where: { email: 'faculty1@wadeh.in' },
    update: {},
    create: {
      email: 'faculty1@wadeh.in',
      hashedPassword: facPw,
      role: 'TEACHER',
      emailVerified: true,
      profile: {
        create: {
          fullName: 'Dr. Rajesh Sharma',
          phone: '9876543211',
        },
      },
    },
    include: { profile: true },
  });

  // Create faculty record if profile exists
  if (fac1.profile) {
    await db.faculty.upsert({
      where: { profileId: fac1.profile.id },
      update: {},
      create: {
        profileId: fac1.profile.id,
        department: 'Anatomy',
        designation: 'Professor',
        qualifications: [{ degree: 'MD', institution: 'AIIMS Delhi', year: 2010 }],
        bio: 'Senior professor of Anatomy with 15 years of teaching experience.',
        slug: 'dr-rajesh-sharma',
      },
    });
  }
  console.log(`✅ Faculty 1: ${fac1.email} (password: faculty12345)`);

  const fac2 = await db.user.upsert({
    where: { email: 'faculty2@wadeh.in' },
    update: {},
    create: {
      email: 'faculty2@wadeh.in',
      hashedPassword: facPw,
      role: 'TEACHER',
      emailVerified: true,
      profile: {
        create: {
          fullName: 'Dr. Priya Patel',
          phone: '9876543212',
        },
      },
    },
    include: { profile: true },
  });

  if (fac2.profile) {
    await db.faculty.upsert({
      where: { profileId: fac2.profile.id },
      update: {},
      create: {
        profileId: fac2.profile.id,
        department: 'Physiology',
        designation: 'Associate Professor',
        qualifications: [{ degree: 'MD', institution: 'KMC Manipal', year: 2015 }],
        bio: 'Specializes in clinical physiology and research methodology.',
        slug: 'dr-priya-patel',
      },
    });
  }
  console.log(`✅ Faculty 2: ${fac2.email} (password: faculty12345)`);

  // ── 2 STUDENTS ──
  const stuPw = await bcrypt.hash('student12345', 12);

  const stu1 = await db.user.upsert({
    where: { email: 'student1@wadeh.in' },
    update: {},
    create: {
      email: 'student1@wadeh.in',
      hashedPassword: stuPw,
      role: 'STUDENT',
      emailVerified: true,
      profile: {
        create: {
          fullName: 'Amit Kumar',
          phone: '9876543213',
        },
      },
    },
    include: { profile: true },
  });

  if (stu1.profile) {
    await db.student.upsert({
      where: { profileId: stu1.profile.id },
      update: {},
      create: {
        profileId: stu1.profile.id,
        enrollmentNumber: 'WMCH-2025-001',
        rollNumber: 'BEMS-001',
        admissionDate: new Date('2025-07-01'),
        status: 'ACTIVE',
      },
    });
  }
  console.log(`✅ Student 1: ${stu1.email} (password: student12345)`);

  const stu2 = await db.user.upsert({
    where: { email: 'student2@wadeh.in' },
    update: {},
    create: {
      email: 'student2@wadeh.in',
      hashedPassword: stuPw,
      role: 'STUDENT',
      emailVerified: true,
      profile: {
        create: {
          fullName: 'Sneha Gupta',
          phone: '9876543214',
        },
      },
    },
    include: { profile: true },
  });

  if (stu2.profile) {
    await db.student.upsert({
      where: { profileId: stu2.profile.id },
      update: {},
      create: {
        profileId: stu2.profile.id,
        enrollmentNumber: 'WMCH-2025-002',
        rollNumber: 'BEMS-002',
        admissionDate: new Date('2025-07-01'),
        status: 'ACTIVE',
      },
    });
  }
  console.log(`✅ Student 2: ${stu2.email} (password: student12345)`);

  console.log('\n🎉 All dummy accounts created successfully!');
  console.log('\n📋 Login Credentials:');
  console.log('─'.repeat(50));
  console.log('  Moderator:  mod@wadeh.in       / mod12345');
  console.log('  Faculty 1:  faculty1@wadeh.in   / faculty12345');
  console.log('  Faculty 2:  faculty2@wadeh.in   / faculty12345');
  console.log('  Student 1:  student1@wadeh.in   / student12345');
  console.log('  Student 2:  student2@wadeh.in   / student12345');
  console.log('─'.repeat(50));
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    // process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
