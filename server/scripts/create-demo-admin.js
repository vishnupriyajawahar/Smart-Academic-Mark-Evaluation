import { connectDB, disconnectDB } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { AuditLog } from '../src/models/AuditLog.js';

const DEMO_ADMIN = {
  name: 'Demo Administrator',
  email: 'demo.admin@college.edu',
  employeeId: 'ADM-DEMO',
  department: 'Administration',
  designation: 'Demo System Administrator',
  phone: '',
  role: 'admin',
  password: process.env.DEMO_ADMIN_PASSWORD || 'DemoAdmin@2026',
};

async function run() {
  await connectDB();

  const existing = await User.findOne({
    $or: [{ email: DEMO_ADMIN.email }, { employeeId: DEMO_ADMIN.employeeId }],
  });

  if (existing) {
    console.log('\nDemo Admin account already exists (no existing records were modified):');
    console.log(`  Admin ID : ${existing.employeeId || '(not set)'}`);
    console.log(`  Email    : ${existing.email}`);
    console.log(`  Role     : ${existing.role}`);
    console.log(`  Active   : ${existing.isActive}`);
    await disconnectDB();
    return;
  }

  const passwordHash = await User.hashPassword(DEMO_ADMIN.password);

  const created = await User.create({
    name: DEMO_ADMIN.name,
    email: DEMO_ADMIN.email,
    employeeId: DEMO_ADMIN.employeeId,
    department: DEMO_ADMIN.department,
    designation: DEMO_ADMIN.designation,
    phone: DEMO_ADMIN.phone,
    role: DEMO_ADMIN.role,
    passwordHash,
    isActive: true,
    mustChangePassword: false,
  });

  await AuditLog.create({
    entityType: 'staff',
    entityId: created._id,
    action: 'CREATE',
    description: `Created demo admin account ${created.employeeId} (${created.email})`,
    performedByName: 'Setup Script',
    performedByRole: 'system',
  });

  console.log('\nDemo Admin account created successfully!');
  console.log('-------------------------------------------');
  console.log(`  Admin ID : ${DEMO_ADMIN.employeeId}`);
  console.log(`  Email    : ${DEMO_ADMIN.email}`);
  console.log(`  Password : ${DEMO_ADMIN.password}`);
  console.log(`  Role     : admin`);
  console.log('-------------------------------------------');
  console.log('Note: Remember to change or delete this demo account before production.');

  await disconnectDB();
}

run().catch(async (err) => {
  console.error('\nFailed to create demo admin:', err.message);
  await disconnectDB().catch(() => {});
  process.exit(1);
});

