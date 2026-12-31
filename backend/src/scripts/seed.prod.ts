import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { AcademicYear } from '../models/AcademicYear.js';
import { User } from '../models/User.js';

async function main() {
  const name = process.env.ADMIN_NAME?.trim() || 'School Principal';
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const institutionId = process.env.INSTITUTION_ID?.trim() || 'default';

  if (!email || !password || password.length < 12) {
    throw new Error(
      'Production bootstrap requires ADMIN_EMAIL and ADMIN_PASSWORD (minimum 12 characters).'
    );
  }

  await connectDatabase();

  await AcademicYear.findOneAndUpdate(
    { institutionId, name: '2026-2027' },
    {
      $setOnInsert: {
        institutionId,
        name: '2026-2027',
        term: 'Autumn',
        startDate: '2026-09-01',
        endDate: '2027-06-30',
        isCurrent: true,
      },
    },
    { upsert: true }
  );

  const existing = await User.findOne({ email }).lean();
  if (existing) {
    console.log(`Bootstrap admin already exists for ${email}. No changes made.`);
  } else {
    const passwordHash = await bcrypt.hash(password, 12);
    await User.create({
      institutionId,
      name,
      email,
      passwordHash,
      role: 'admin',
      roles: ['super_admin', 'admin'],
      portrait: 1,
      isActive: true,
    });
    console.log(`Bootstrap admin account created for ${email}.`);
  }

  await disconnectDatabase();
}

main().catch((err) => {
  console.error('Production bootstrap failed:', err);
  process.exit(1);
});
