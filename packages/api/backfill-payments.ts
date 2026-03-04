import 'dotenv/config';
import { PrismaClient } from './prisma/generated/prisma/client.js';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';

const connectionUrl = process.env.DATABASE_URL;
if (!connectionUrl) throw new Error('DATABASE_URL is not set');

const adapter = new PrismaMariaDb(connectionUrl);
const db = new PrismaClient({ adapter });

async function main() {
  const apps = await db.application.findMany({
    where: {
      paymentId: { not: null }
    }
  });

  console.log(`Found ${apps.length} submitted applications with payment IDs.`);

  let created = 0;
  for (const app of apps) {
    if (!app.paymentId) continue;
    
    // Check if payment already exists
    const existing = await db.payment.findFirst({
      where: { applicationId: app.id }
    });

    if (!existing) {
      await db.payment.create({
        data: {
          applicationId: app.id,
          amount: app.feeAmount || 500,
          status: 'SUCCESS',
          paymentMethod: 'razorpay',
          razorpayPaymentId: app.paymentId,
          razorpayOrderId: `direct_${app.paymentId}`,
          createdAt: app.createdAt // Use application date
        }
      });
      created++;
      console.log(`Created payment for application: ${app.id}`);
    }
  }

  console.log(`Backfill complete. Created ${created} new payment records.`);
}

main().catch(console.error).finally(() => db.$disconnect());
