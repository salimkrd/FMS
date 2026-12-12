/**
 * Provisions or resets the live multi-festival `/demo` sandbox (`festivals/demo-showcase`)
 * against the active Firebase Admin SDK configuration (Local Emulator or Production).
 *
 * Usage:
 *   npm run seed:demo
 */

import { loadEnvConfig } from '@next/env';
import { DemoFestivalService } from '@/services/demoFestivalService';

loadEnvConfig(process.cwd());

async function main() {
  console.log('Provisioning / resetting live /demo festival sandbox...');
  const summary = await DemoFestivalService.provisionOrResetDemoFestival({
    uid: 'cli-seed-demo',
    email: 'cli@festio.site',
  });
  console.log('Live Demo Sandbox ready:', JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error('Failed to provision live demo sandbox:', err);
  process.exit(1);
});
