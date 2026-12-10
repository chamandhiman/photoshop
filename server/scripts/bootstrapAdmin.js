import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';

import { bootstrapAdminFromEnv } from '../adminBootstrap.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
config({ path: join(__dirname, '..', '.env') });

async function main() {
  const result = await bootstrapAdminFromEnv();
  if (result.status === 'skipped') {
    console.error(
      `[admin-bootstrap] Skipped (${result.reason}). Set ADMIN_BOOTSTRAP_EMAIL or ADMIN_BOOTSTRAP_UID in app/server/.env.`
    );
    process.exitCode = 1;
    return;
  }
  console.log(
    `[admin-bootstrap] ${result.status}: uid=${result.uid} (claimsUpdated=${result.claimsUpdated}, firestoreUpdated=${result.firestoreUpdated})`
  );
}

main().catch((err) => {
  console.error('[admin-bootstrap] Failed:', err?.message || err);
  process.exitCode = 1;
});
