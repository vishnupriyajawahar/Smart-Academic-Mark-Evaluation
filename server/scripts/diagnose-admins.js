import { connectDB, disconnectDB } from '../src/config/db.js';
import { User } from '../src/models/User.js';

async function run() {
  await connectDB();

  // Inspect all admin-like accounts WITHOUT printing any password or hash
  const users = await User.find({
    $or: [{ role: 'admin' }, { role: /admin/i }],
  })
    .select('+passwordHash')
    .sort({ createdAt: 1 })
    .lean();

  console.log(`\nFound ${users.length} admin account(s) in database:\n`);

  if (users.length === 0) {
    console.log('No documents with role matching "admin" were found in the users collection.');
  } else {
    users.forEach((u, idx) => {
      const hasHash = Boolean(u.passwordHash);
      const isBcryptHash =
        typeof u.passwordHash === 'string' && /^\$2[aby]\$\d{2}\$/.test(u.passwordHash);
      const hasPlainPasswordField = Object.prototype.hasOwnProperty.call(u, 'password');
      const emailHasUppercase = typeof u.email === 'string' && u.email !== u.email.toLowerCase();

      console.log(`Admin #${idx + 1}:`);
      console.log(`  _id                   : ${u._id}`);
      console.log(`  name                  : ${u.name}`);
      console.log(`  email                 : ${u.email}${emailHasUppercase ? '  [WARNING: contains uppercase]' : ''}`);
      console.log(`  employeeId            : ${u.employeeId || '(not set)'}`);
      console.log(`  role                  : "${u.role}"${u.role !== 'admin' ? '  [WARNING: must be exact lowercase "admin"]' : ''}`);
      console.log(`  isActive              : ${u.isActive}${u.isActive !== true ? '  [WARNING: inactive/missing]' : ''}`);
      console.log(`  has passwordHash      : ${hasHash}${!hasHash ? '  [ERROR: missing passwordHash]' : ''}`);
      console.log(`  passwordHash is bcrypt: ${isBcryptHash}${hasHash && !isBcryptHash ? '  [ERROR: passwordHash is not a bcrypt hash]' : ''}`);
      console.log(`  has raw password field: ${hasPlainPasswordField}${hasPlainPasswordField ? '  [WARNING: plain "password" field ignored by login]' : ''}`);
      console.log(`  lastLoginAt           : ${u.lastLoginAt || 'never'}`);
      console.log(`  createdAt             : ${u.createdAt}`);
      console.log('');
    });
  }

  await disconnectDB();
}

run().catch(async (err) => {
  console.error('Diagnostic failed:', err.message);
  await disconnectDB().catch(() => {});
  process.exit(1);
});

