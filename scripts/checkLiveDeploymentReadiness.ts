/**
 * Read-only Live Deployment Environment Readiness Check.
 * Verifies required server secrets and checks that emulator flags are disabled
 * before deploying or running live production features (including ERP token encryption).
 */

import * as fs from 'node:fs';
import * as path from 'node:path';

function loadEnvLocalIfPresent(): void {
  const envPath = path.join(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let value = trimmed.slice(eqIdx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

function main(): void {
  loadEnvLocalIfPresent();

  const qrSecret = (process.env.QR_SIGNING_SECRET || '').trim();
  const erpSecret = (process.env.ERP_ENCRYPTION_SECRET || '').trim();
  const participantSecret = (process.env.PARTICIPANT_SESSION_SECRET || '').trim();
  const bootstrapSecret = (process.env.SUPER_ADMIN_BOOTSTRAP_SECRET || '').trim();

  const hasFirebaseAdminKey = Boolean(
    process.env.FIREBASE_ADMIN_CLIENT_EMAIL?.trim() &&
      process.env.FIREBASE_ADMIN_PRIVATE_KEY?.trim() &&
      process.env.FIREBASE_ADMIN_PROJECT_ID?.trim()
  );
  const hasWorkloadIdentity = Boolean(
    process.env.GCP_WORKLOAD_IDENTITY_PROVIDER?.trim() || process.env.GCP_WORKLOAD_IDENTITY_CONFIG?.trim()
  );

  const emulatorFlags = [
    'NEXT_PUBLIC_USE_FIREBASE_EMULATOR',
    'FIRESTORE_EMULATOR_HOST',
    'FIREBASE_AUTH_EMULATOR_HOST',
    'FIREBASE_STORAGE_EMULATOR_HOST',
  ].filter((k) => {
    const val = (process.env[k] || '').trim().toLowerCase();
    return Boolean(val) && val !== 'false';
  });

  console.log('=== FESTIO Live Deployment Readiness Check ===');

  const checkSecret = (name: string, val: string, minLen = 32, required = true) => {
    if (!val) {
      console.log(`  [${required ? 'FAIL' : 'INFO'}] ${name}: NOT SET`);
      return !required;
    }
    if (val.length < minLen) {
      console.log(`  [WARN] ${name}: SET (${val.length} chars; recommended >= ${minLen})`);
      return false;
    }
    console.log(`  [ OK ] ${name}: SET (${val.length} chars)`);
    return true;
  };

  const qrOk = checkSecret('QR_SIGNING_SECRET', qrSecret, 32, true);
  checkSecret('ERP_ENCRYPTION_SECRET', erpSecret, 32, false);
  const erpDedicatedOk = erpSecret.length >= 32;
  const erpEffectiveOk = Boolean(erpSecret || qrSecret || participantSecret || bootstrapSecret || hasFirebaseAdminKey);
  console.log(
    `  [${erpEffectiveOk ? ' OK ' : 'FAIL'}] ERP Token Encryption Key: ${
      erpDedicatedOk
        ? 'Dedicated ERP_ENCRYPTION_SECRET active'
        : erpEffectiveOk
          ? 'Fallback key available (set dedicated ERP_ENCRYPTION_SECRET recommended)'
          : 'MISSING (set ERP_ENCRYPTION_SECRET or QR_SIGNING_SECRET)'
    }`
  );

  checkSecret('PARTICIPANT_SESSION_SECRET', participantSecret, 32, true);
  checkSecret('SUPER_ADMIN_BOOTSTRAP_SECRET', bootstrapSecret, 16, false);

  console.log(
    `  [${hasFirebaseAdminKey || hasWorkloadIdentity ? ' OK ' : 'FAIL'}] Firebase Admin Credentials: ${
      hasFirebaseAdminKey
        ? 'Service Account Env Vars'
        : hasWorkloadIdentity
          ? 'Vercel/GCP Workload Identity'
          : 'NOT CONFIGURED'
    }`
  );

  if (emulatorFlags.length > 0) {
    console.log(`  [WARN] Emulator flags active in current env (${emulatorFlags.join(', ')}) — ensure these are UNSET on live server!`);
  } else {
    console.log('  [ OK ] No Firebase Emulator flags active.');
  }

  if (!qrOk || !erpEffectiveOk) {
    process.exitCode = 1;
  }
}

main();
