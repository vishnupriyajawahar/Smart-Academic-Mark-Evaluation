import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';
import { createApp } from './app.js';
import { ensureSettingsDoc } from './controllers/settingsController.js';

async function start() {
  try {
    await connectDB();
    await ensureSettingsDoc();

    const app = createApp();
    const server = app.listen(env.port, () => {
      console.log(`Server running in ${env.nodeEnv} mode on http://localhost:${env.port}`);
    });

    const shutdown = async (signal) => {
      console.log(`\n${signal} received. Shutting down gracefully...`);
      server.close(async () => {
        await disconnectDB();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

start();

