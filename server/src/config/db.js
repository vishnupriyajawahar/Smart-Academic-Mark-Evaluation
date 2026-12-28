import dns from 'node:dns';
import mongoose from 'mongoose';
import { env, EXPECTED_DB_NAME, maskMongoUri } from './env.js';

mongoose.set('strictQuery', true);

function sanitizeErrorText(text = '') {
  return String(text).replace(
    /(mongodb(?:\+srv)?:\/\/)([^:@/\s]+):([^@/\s]+)@/gi,
    '$1***:***@'
  );
}

function formatMongoConnectionError(err) {
  const raw = sanitizeErrorText(err?.message || String(err));
  const code = err?.code;
  const codeName = err?.codeName || '';

  if (/querySrv\s+ECONNREFUSED/i.test(raw)) {
    return [
      `MongoDB Atlas SRV DNS lookup was refused by your local DNS resolver (${raw}).`,
      'How to fix:',
      '  1. Add this line to server/.env and re-run `npm run env:check`:',
      '     MONGODB_DNS_SERVERS=8.8.8.8,1.1.1.1',
      '  2. OR switch to the standard non-SRV Atlas URI (mongodb://...) from Atlas -> Connect -> Drivers (select older driver "2.2.12 or later").',
      '  3. OR change your Windows network adapter DNS to 8.8.8.8 / 1.1.1.1.',
    ].join('\n');
  }

  if (
    code === 8000 ||
    code === 18 ||
    /bad auth|authentication failed/i.test(raw) ||
    /AtlasError/i.test(err?.name || '')
  ) {
    return 'MongoDB authentication failed. Double-check your database username and password in server/.env (and URL-encode special characters like @ : / ? #).';
  }

  if (/ENOTFOUND|querySrv ENOTFOUND|getaddrinfo/i.test(raw)) {
    return `MongoDB host could not be resolved (DNS error: ${raw}). Verify the cluster hostname in MONGODB_URI and your internet connection.`;
  }

  if (/ECONNREFUSED/i.test(raw)) {
    return `MongoDB refused the connection (${raw}). If using Atlas with mongodb+srv://, your DNS/firewall may be blocking port 27017 or SRV lookups. If using local MongoDB, ensure the mongod service is running.`;
  }

  if (/ServerSelectionError|timed out|whitelist|IP.*not.*allowed/i.test(raw) || err?.name === 'MongooseServerSelectionError') {
    return 'Could not reach MongoDB server (connection timed out). On MongoDB Atlas, check Network Access and add your current IP address (or verify firewall/VPN settings).';
  }

  if (/Invalid scheme|Invalid connection string/i.test(raw)) {
    return 'MONGODB_URI format is invalid. It must start with mongodb:// or mongodb+srv://.';
  }

  return `MongoDB connection error (${codeName || code || err?.name || 'Error'}): ${raw}`;
}

export async function connectDB() {
  // Optional custom DNS servers (useful on Windows when ISP/router blocks SRV lookups)
  const customDns = (process.env.MONGODB_DNS_SERVERS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (customDns.length > 0) {
    dns.setServers(customDns);
    console.log(`[MongoDB] Using custom DNS servers for lookup: ${customDns.join(', ')}`);
  }

  // Attach runtime connection event listeners once
  if (mongoose.connection.listenerCount('error') === 0) {
    mongoose.connection.on('error', (err) => {
      console.error('[MongoDB Error]', formatMongoConnectionError(err));
    });
    mongoose.connection.on('disconnected', () => {
      console.warn('[MongoDB] Disconnected from database.');
    });
  }

  try {
    const conn = await mongoose.connect(env.mongoUri, {
      dbName: EXPECTED_DB_NAME,
      autoIndex: true,
      serverSelectionTimeoutMS: 10000,
    });

    const activeDb = conn.connection.name;
    if (activeDb !== EXPECTED_DB_NAME) {
      await mongoose.disconnect();
      throw new Error(
        `Safety guard aborted connection: expected database "${EXPECTED_DB_NAME}" but connected to "${activeDb}".`
      );
    }

    console.log(
      `[MongoDB] Connected successfully -> host: ${conn.connection.host} | db: ${activeDb} | uri: ${maskMongoUri(env.mongoUri)}`
    );
    return conn;
  } catch (err) {
    const friendly = formatMongoConnectionError(err);
    console.error(`[MongoDB] Connection failed: ${friendly}`);
    const wrapped = new Error(friendly);
    wrapped.cause = err;
    throw wrapped;
  }
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
