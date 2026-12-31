import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { seedDevelopmentData } from './seedData.js';

async function main() {
  if (env.nodeEnv === 'production' && process.env.ALLOW_DEV_SEED !== 'true') {
    throw new Error(
      'Refusing to run development seed script in production. Use `npm run seed:prod` instead.'
    );
  }

  await connectDatabase();
  const summary = await seedDevelopmentData();

  console.log('EduCore development database seeded (idempotent).');
  console.log('Demo accounts created/verified (password from DEMO_USER_PASSWORD or dev default):');
  console.log(`  Super Admin : ${summary.superAdminEmail}`);
  console.log(`  Principal   : ${summary.principalEmail}`);
  console.log(`  Teacher     : ${summary.teacherEmail}`);
  console.log(`  Student     : ${summary.studentEmail}`);
  console.log(`  Parent      : ${summary.parentEmail}`);
  console.log(`  Accountant  : ${summary.accountantEmail}`);
  console.log(`  Librarian   : ${summary.librarianEmail}`);

  await disconnectDatabase();
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
