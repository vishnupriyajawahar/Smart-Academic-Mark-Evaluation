import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '../..');

// Always load server/.env regardless of current working directory
dotenv.config({ path: path.join(serverRoot, '.env') });

export const EXPECTED_DB_NAME = 'college_internal_marks';

const PLACEHOLDER_URI_PATTERNS = [
  /<DB_USERNAME>/i,
  /<DB_PASSWORD>/i,
  /<CLUSTER_HOST>/i,
  /<username>/i,
  /<password>/i,
];

const PLACEHOLDER_SECRET_PATTERNS = [
  /^GENERATE_LOCALLY_WITH_NODE_CRYPTO$/i,
  /^replace_with_/i,
  /^your_jwt_secret/i,
  /^change_me/i,
  /^secret$/i,
  /^dev_only/i,
];

/**
 * Extracts the database name path segment from a MongoDB URI without exposing credentials.
 */
export function extractDatabaseName(uri = '') {
  try {
    const withoutQuery = uri.split('?')[0];
    const schemeIdx = withoutQuery.indexOf('://');
    if (schemeIdx === -1) return '';
    const afterScheme = withoutQuery.slice(schemeIdx + 3);
    const slashIdx = afterScheme.indexOf('/');
    if (slashIdx === -1) return '';
    const dbPart = afterScheme.slice(slashIdx + 1).trim();
    return decodeURIComponent(dbPart);
  } catch {
    return '';
  }
}

/**
 * Masks credentials in a MongoDB URI for safe logging.
 */
export function maskMongoUri(uri = '') {
  if (!uri) return '(not set)';
  return uri.replace(/(mongodb(?:\+srv)?:\/\/)([^:@/\s]+):([^@/\s]+)@/i, '$1***:***@');
}

function validateEnvironment() {
  const errors = [];

  const mongoUri = (process.env.MONGODB_URI || '').trim();
  const jwtSecret = (process.env.JWT_SECRET || '').trim();
  const configuredDbName = (process.env.MONGODB_DB_NAME || EXPECTED_DB_NAME).trim();

  // 1. Validate MONGODB_URI
  if (!mongoUri) {
    errors.push(
      'MONGODB_URI is missing. Copy server/.env.example to server/.env and enter your MongoDB Atlas connection string.'
    );
  } else if (!/^mongodb(\+srv)?:\/\//i.test(mongoUri)) {
    errors.push(
      'MONGODB_URI must start with "mongodb://" or "mongodb+srv://".'
    );
  } else if (PLACEHOLDER_URI_PATTERNS.some((pattern) => pattern.test(mongoUri))) {
    errors.push(
      'MONGODB_URI still contains placeholder values (<DB_USERNAME>, <DB_PASSWORD>, or <CLUSTER_HOST>). Replace them in server/.env.'
    );
  } else {
    const uriDbName = extractDatabaseName(mongoUri);
    if (uriDbName && uriDbName !== EXPECTED_DB_NAME) {
      errors.push(
        `MONGODB_URI points to database "${uriDbName}", which is blocked to protect other projects. Use the separate "${EXPECTED_DB_NAME}" database.`
      );
    }
  }

  // 2. Enforce separate database name
  if (configuredDbName !== EXPECTED_DB_NAME) {
    errors.push(
      `MONGODB_DB_NAME must be "${EXPECTED_DB_NAME}" (received "${configuredDbName}").`
    );
  }

  // 3. Validate JWT_SECRET
  if (!jwtSecret) {
    errors.push(
      'JWT_SECRET is missing. Generate one locally in server/.env by running `npm run env:setup` or: node -e "console.log(require(\'crypto\').randomBytes(64).toString(\'hex\'))"'
    );
  } else if (PLACEHOLDER_SECRET_PATTERNS.some((pattern) => pattern.test(jwtSecret))) {
    errors.push(
      'JWT_SECRET is still set to a placeholder. Generate a real secret locally using `npm run env:setup`.'
    );
  } else if (jwtSecret.length < 32) {
    errors.push(
      `JWT_SECRET must be at least 32 characters long (currently ${jwtSecret.length}).`
    );
  }

  if (errors.length > 0) {
    const message = [
      '\n[Environment Configuration Error] Cannot start backend server:',
      ...errors.map((e, idx) => `  ${idx + 1}. ${e}`),
      '\nSee server/.env.example for configuration guidance.\n',
    ].join('\n');
    console.error(message);
    process.exit(1);
  }

  return {
    nodeEnv: process.env.NODE_ENV || 'development',
    isProd: process.env.NODE_ENV === 'production',
    port: Number(process.env.PORT) || 5000,
    mongoUri,
    mongoDbName: EXPECTED_DB_NAME,
    jwtSecret,
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
    clientUrls: (process.env.CLIENT_URL || 'http://localhost:5173')
      .split(',')
      .map((u) => u.trim())
      .filter(Boolean),
    rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
    rateLimitMax: Number(process.env.RATE_LIMIT_MAX) || 500,
    loginRateLimitMax: Number(process.env.LOGIN_RATE_LIMIT_MAX) || 30,
  };
}

export const env = validateEnvironment();
