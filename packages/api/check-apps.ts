import { PrismaClient } from '@prisma/client';
const db = new PrismaClient();

async function main() {
  const apps = await db.application.findMany({
    select: { id: true, status: true, paymentId: true, applicantName: true, feeAmount: true }
  });

  console.log('All Applications:');
  console.log(JSON.stringify(apps, null, 2));
}

main().catch(console.error).finally(() => db.$disconnect());
