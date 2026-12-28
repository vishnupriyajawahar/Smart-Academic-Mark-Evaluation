import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { AuditLog } from '../src/models/AuditLog.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '..');
const backupsDir = path.join(serverRoot, 'backups');

const shouldReset = process.argv.includes('--reset');

function ask(rl, question) {
  return new Promise((resolve) => rl.question(question, (ans) => resolve(ans.trim())));
}

let pendingLf = false;

function askHidden(promptText) {
  return new Promise((resolve) => {
    process.stdout.write(promptText);
    const stdin = process.stdin;
    const wasRaw = stdin.isRaw;
    if (stdin.isTTY) stdin.setRawMode(true);
    stdin.resume();

    let value = '';
    const onData = (chunk) => {
      const str = chunk.toString('utf8');
      for (const ch of str) {
        if (pendingLf && ch === '\n') {
          pendingLf = false;
          continue;
        }
        pendingLf = false;
        if (ch === '\r' || ch === '\n' || ch === '\u0004') {
          if (ch === '\r') pendingLf = true;
          if (stdin.isTTY) stdin.setRawMode(Boolean(wasRaw));
          stdin.pause();
          stdin.removeListener('data', onData);
          process.stdout.write('\n');
          resolve(value);
          return;
        }
        if (ch === '\u0003') {
          if (stdin.isTTY) stdin.setRawMode(Boolean(wasRaw));
          process.stdout.write('\nCancelled.\n');
          process.exit(1);
        }
        if (ch === '\u007f' || ch === '\b') {
          if (value.length > 0) value = value.slice(0, -1);
        } else {
          value += ch;
        }
      }
    };
    stdin.on('data', onData);
  });
}

async function backupUsersCollection() {
  fs.mkdirSync(backupsDir, { recursive: true });
  const users = await User.find().select('+passwordHash').lean();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const filePath = path.join(backupsDir, `users_backup_${stamp}.json`);
  fs.writeFileSync(filePath, JSON.stringify({ exportedAt: new Date().toISOString(), count: users.length, users }, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
  return { filePath, count: users.length };
}

function printAdminDiagnostics(admins) {
  console.log(`\nFound ${admins.length} admin account(s):\n`);
  admins.forEach((u, idx) => {
    const hasHash = Boolean(u.passwordHash);
    const isBcrypt = typeof u.passwordHash === 'string' && /^\$2[aby]\$\d{2}\$/.test(u.passwordHash);
    const hasPlainPassword = Object.prototype.hasOwnProperty.call(u, 'password');
    const emailHasUpper = typeof u.email === 'string' && u.email !== u.email.toLowerCase();

    console.log(`  [${idx + 1}] _id=${u._id}`);
    console.log(`      Name                  : ${u.name}`);
    console.log(`      Admin ID (employeeId) : ${u.employeeId || '(not set)'}`);
    console.log(`      Email                 : ${u.email}${emailHasUpper ? '  [WARNING: contains uppercase]' : ''}`);
    console.log(`      Role                  : "${u.role}"${u.role !== 'admin' ? '  [WARNING: must be exact "admin"]' : ''}`);
    console.log(`      Active                : ${u.isActive}${u.isActive !== true ? '  [WARNING: not active]' : ''}`);
    console.log(`      passwordHash present  : ${hasHash}${!hasHash ? '  [ERROR: missing]' : ''}`);
    console.log(`      passwordHash bcrypt   : ${isBcrypt}${hasHash && !isBcrypt ? '  [ERROR: invalid hash format]' : ''}`);
    console.log(`      plain "password" field: ${hasPlainPassword}${hasPlainPassword ? '  [WARNING: ignored by login]' : ''}`);
    console.log(`      Last Login            : ${u.lastLoginAt || 'never'}`);
    console.log('');
  });
}

async function run() {
  await connectDB();

  const admins = await User.find({ role: /admin/i })
    .select('+passwordHash')
    .sort({ createdAt: 1 })
    .lean();

  printAdminDiagnostics(admins);

  if (admins.length === 0) {
    console.log('No admin accounts found. No changes were made.');
    await disconnectDB();
    return;
  }

  if (!shouldReset) {
    console.log('Read-only diagnostic complete. To safely back up and recover an existing Admin account, run:');
    console.log('  node scripts/recover-admin.js --reset\n');
    await disconnectDB();
    return;
  }

  // Step 1: Mandatory backup BEFORE modifying any record
  const backup = await backupUsersCollection();
  console.log(`[Backup] Saved ${backup.count} user record(s) to: ${backup.filePath}`);
  console.log('[Backup] (backups/*.json is ignored by .gitignore — never commit this file.)\n');

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    let target = admins[0];
    if (admins.length > 1) {
      const choice = await ask(rl, `Select Admin number to recover [1-${admins.length}]: `);
      const idx = Number(choice) - 1;
      if (!Number.isInteger(idx) || idx < 0 || idx >= admins.length) {
        throw new Error('Invalid selection. No changes were made.');
      }
      target = admins[idx];
    }

    console.log(`\nRecovering existing Admin account: ${target.name} (${target.email})\n`);
    const nextName = (await ask(rl, `New Name (Enter to keep "${target.name}"): `)) || target.name;
    const nextEmpId =
      (await ask(rl, `New Admin ID (Enter to keep "${target.employeeId || ''}"): `)) ||
      target.employeeId ||
      '';
    const nextEmail =
      ((await ask(rl, `New Email ID (Enter to keep "${target.email}"): `)) || target.email)
        .trim()
        .toLowerCase();

    rl.close();

    // Hidden password prompt (never echoed or logged)
    const newPassword = await askHidden('New Password (min 6 chars, hidden): ');
    if (!newPassword || newPassword.length < 6) {
      throw new Error('Password must be at least 6 characters. No changes were made.');
    }
    const confirmPassword = await askHidden('Confirm New Password (hidden): ');
    if (newPassword !== confirmPassword) {
      throw new Error('Passwords do not match. No changes were made.');
    }

    const passwordHash = await User.hashPassword(newPassword);
    const updateDoc = {
      $set: {
        name: nextName.trim(),
        email: nextEmail,
        employeeId: nextEmpId ? nextEmpId.trim().toUpperCase() : undefined,
        role: 'admin',
        isActive: true,
        passwordHash,
        mustChangePassword: false,
      },
      $unset: {
        password: '',
      },
    };
    if (!nextEmpId) {
      delete updateDoc.$set.employeeId;
    }

    await User.collection.updateOne({ _id: target._id }, updateDoc);

    // Post-update verification (never prints password or hash)
    const reloaded = await User.findById(target._id).select('+passwordHash').lean();
    const verified = await bcrypt.compare(newPassword, reloaded.passwordHash);

    await AuditLog.create({
      entityType: 'staff',
      entityId: target._id,
      action: 'UPDATE',
      description: `Recovered existing Admin account (${reloaded.employeeId || reloaded.email}) via local CLI after users backup`,
      performedByName: 'Local Recovery CLI',
      performedByRole: 'system',
    });

    console.log('\n-----------------------------------------------------');
    console.log('Recovery complete (NO passwords or hashes displayed):');
    console.log(`  Admin ID    : ${reloaded.employeeId || '(not set)'}`);
    console.log(`  Name        : ${reloaded.name}`);
    console.log(`  Email       : ${reloaded.email}`);
    console.log(`  Role        : ${reloaded.role}`);
    console.log(`  Active      : ${reloaded.isActive}`);
    console.log(`  Hash Check  : ${verified ? 'PASSED (bcrypt verified)' : 'FAILED'}`);
    console.log('-----------------------------------------------------');
    console.log('You can now sign in on http://localhost:5173/login using your Email OR Admin ID.');
  } finally {
    rl.close();
    await disconnectDB();
  }
}

run().catch(async (err) => {
  console.error('\n[Recovery Error]', err.message);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
