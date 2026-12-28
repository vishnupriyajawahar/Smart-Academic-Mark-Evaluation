import { connectDB, disconnectDB } from '../src/config/db.js';
import { env, maskMongoUri } from '../src/config/env.js';

async function verify() {
  console.log('[env:check] Environment variables verified:');
  console.log(`  - NODE_ENV        : ${env.nodeEnv}`);
  console.log(`  - PORT            : ${env.port}`);
  console.log(`  - MONGODB_DB_NAME : ${env.mongoDbName}`);
  console.log(`  - MONGODB_URI     : ${maskMongoUri(env.mongoUri)}`);
  console.log(`  - JWT_SECRET      : present (${env.jwtSecret.length} chars, hidden)`);
  console.log(`  - CLIENT_URL      : ${env.clientUrls.join(', ')}`);

  console.log('\n[env:check] Testing MongoDB connection...');
  const conn = await connectDB();
  await conn.connection.db.admin().ping();
  console.log('[env:check] Ping succeeded. Database is ready!');
  await disconnectDB();
}

verify().catch(async () => {
  try {
    await disconnectDB();
  } catch {
    // ignore
  }
  process.exit(1);
});

