import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '..');
const envExamplePath = path.join(serverRoot, '.env.example');
const envPath = path.join(serverRoot, '.env');

function generateSecret() {
  return crypto.randomBytes(64).toString('hex');
}

function isPlaceholderSecret(val = '') {
  const cleaned = val.trim();
  return (
    !cleaned ||
    cleaned.length < 32 ||
    /^GENERATE_LOCALLY_WITH_NODE_CRYPTO$/i.test(cleaned) ||
    /^replace_with_/i.test(cleaned) ||
    /^your_jwt_secret/i.test(cleaned) ||
    /^change_me/i.test(cleaned)
  );
}

if (!fs.existsSync(envExamplePath)) {
  console.error('Error: server/.env.example not found.');
  process.exit(1);
}

if (!fs.existsSync(envPath)) {
  const template = fs.readFileSync(envExamplePath, 'utf8');
  const secret = generateSecret();
  const content = template.replace(
    /^JWT_SECRET=.*$/m,
    `JWT_SECRET=${secret}`
  );
  fs.writeFileSync(envPath, content, { encoding: 'utf8', mode: 0o600 });
  console.log('[setup-env] Created server/.env from server/.env.example.');
  console.log('[setup-env] Generated a 512-bit JWT_SECRET locally using Node.js crypto (not displayed for security).');
  console.log('[setup-env] Next step: Open server/.env and replace MONGODB_URI with your MongoDB Atlas connection string pointing to /college_internal_marks.');
} else {
  const existing = fs.readFileSync(envPath, 'utf8');
  const match = existing.match(/^JWT_SECRET=(.*)$/m);
  const currentSecret = match ? match[1] : '';

  if (isPlaceholderSecret(currentSecret)) {
    const secret = generateSecret();
    const updated = match
      ? existing.replace(/^JWT_SECRET=.*$/m, `JWT_SECRET=${secret}`)
      : `${existing.trimEnd()}\nJWT_SECRET=${secret}\n`;
    fs.writeFileSync(envPath, updated, { encoding: 'utf8', mode: 0o600 });
    console.log('[setup-env] Existing server/.env updated with a freshly generated 512-bit JWT_SECRET (not displayed).');
    console.log('[setup-env] Your existing MONGODB_URI was left unchanged.');
  } else {
    console.log('[setup-env] server/.env already exists with a valid JWT_SECRET. No changes made.');
  }
}

console.log('[setup-env] Reminder: NEVER commit server/.env to GitHub.');

