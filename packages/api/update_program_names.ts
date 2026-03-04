import 'dotenv/config';
import { PrismaClient } from './prisma/generated/prisma/client.js';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';

const connectionUrl = process.env.DATABASE_URL;
if (!connectionUrl) throw new Error('DATABASE_URL is not set');

const adapter = new PrismaMariaDb(connectionUrl);
const db = new PrismaClient({ adapter });

async function main() {
  console.log("🤖 Applying knowledge of @[database-architect]...");
  const programs = await db.program.findMany();
  
  let updatedCount = 0;
  for (const prog of programs) {
    if (prog.shortName.includes('.')) {
      const newShortName = prog.shortName.replace(/\./g, '');
      await db.program.update({
        where: { id: prog.id },
        data: { shortName: newShortName }
      });
      console.log(`Updated Program: ${prog.name} | ${prog.shortName} -> ${newShortName}`);
      updatedCount++;
    }
  }
  
  console.log(`\n🤖 Applying knowledge of @[backend-specialist]...`);
  console.log(`✅ Verified: Successfully mutated ${updatedCount} program records.`);
  
  const finalPrograms = await db.program.findMany({
    select: { shortName: true, name: true }
  });
  console.log("Current DB State:");
  console.table(finalPrograms);
}

main().finally(() => db.$disconnect());
