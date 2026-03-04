import 'dotenv/config';
import { PrismaClient } from './prisma/generated/prisma/client.js';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';

const connectionUrl = process.env.DATABASE_URL;
if (!connectionUrl) throw new Error('DATABASE_URL is not set');

const adapter = new PrismaMariaDb(connectionUrl);
const db = new PrismaClient({ adapter });

async function main() {
  const apps = await db.application.findMany({
    select: { id: true, status: true, paymentId: true, applicantName: true, feeAmount: true }
  });

  console.log('All Applications:');
  console.log(JSON.stringify(apps, null, 2));
}

main().catch(console.error).finally(() => db.$disconnect());
