import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { initializeApp, deleteApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { getAdminAuth, getAdminDb } from '@/lib/firebase/admin';
import { FestivalService } from '@/services/festivalService';
import { FestivalBulkImportService } from '@/services/festivalBulkImportService';
import { FestivalSetupExportService } from '@/services/festivalSetupExportService';
import { resolveFestivalScope } from '@/lib/firebase/festivalScope';
import {
  GET as getErpConfigRoute,
  PUT as putErpConfigRoute,
  POST as postErpActionRoute,
} from '@/app/api/super-admin/festivals/[id]/erp/route';

const hasEmulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST);

describe.skipIf(!hasEmulator)('Real HTTP ERP Integration End-to-End (Emulator)', () => {
  const ts = Date.now();
  const superEmail = `super.erp.${ts}@platform.test`;
  const festSlug = `erp-fest-${ts}`;
  const pass = 'ErpPass123!';
  const erpSecret = 'prod-like-erp-secret-9876';

  let app: FirebaseApp;
  let clientAuth: ReturnType<typeof getAuth>;
  let superUid = '';
  let superToken = '';
  let createdFestId = '';
  let mockServer: http.Server;
  let mockBaseUrl = '';

  const erpStudents = [
    {
      studentId: 'ERP-1001',
      profile: { fullName: 'Aadil Hussain', dob: '15/08/2009', place: 'Calicut' },
      academic: { grade: '+1', house: 'Alpha Wing' },
      contact: { phone: '9895000001', email: 'aadil@school.edu' },
    },
    {
      studentId: 'ERP-1002',
      profile: { fullName: 'Zayd Muhammed', dob: '2004-02-20', place: 'Kochi' },
      academic: { grade: 'UG', house: 'Beta Wing' },
      contact: { phone: '9895000002', email: 'zayd@school.edu' },
    },
  ];

  beforeAll(async () => {
    // 1. Start a real HTTP server mimicking an external institution ERP API
    mockServer = http.createServer((req, res) => {
      if (req.url !== '/api/v2/students') {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Not found' }));
        return;
      }
      if (req.headers.authorization !== `Bearer ${erpSecret}`) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Unauthorized ERP token' }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, payload: { rows: erpStudents } }));
    });

    await new Promise<void>((resolve) => {
      mockServer.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = mockServer.address() as AddressInfo;
    mockBaseUrl = `http://127.0.0.1:${addr.port}/api/v2/students`;

    // 2. Provision Super Admin + Festival + Categories + Teams
    const auth = getAdminAuth()!;
    const db = getAdminDb()!;

    const su = await auth.createUser({ email: superEmail, password: pass, displayName: 'ERP Super Admin' });
    superUid = su.uid;
    await auth.setCustomUserClaims(superUid, { role: 'SUPER_ADMIN' });
    await db.collection('users').doc(superUid).set({
      id: superUid,
      email: superEmail,
      role: 'SUPER_ADMIN',
      status: 'ACTIVE',
      disabled: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    app = initializeApp({ apiKey: 'demo-key', projectId: 'demo-sahithyolsav-2025' }, `erp-e2e-${ts}`);
    clientAuth = getAuth(app);
    connectAuthEmulator(clientAuth, 'http://127.0.0.1:9099', { disableWarnings: true });

    const suCred = await signInWithEmailAndPassword(clientAuth, superEmail, pass);
    superToken = await suCred.user.getIdToken(true);
    await signOut(clientAuth);

    const created = await FestivalService.createFestival(superToken, {
      name: `ERP Test ${ts}`,
      slug: festSlug,
      year: '2026',
    });
    createdFestId = created.festival.id;

    // Seed categories & teams via workbook
    const wb = FestivalSetupExportService.buildWorkbookFromRows({
      categories: [
        { code: 'SEC', name: 'Secondary', ageRange: '', classRange: '+1 - +2', eligibility: '', participantEligibility: 'CATEGORY_ONLY', status: 'ACTIVE' },
        { code: 'MAS', name: 'Masters', ageRange: '', classRange: 'UG - PG', eligibility: '', participantEligibility: 'CATEGORY_ONLY', status: 'ACTIVE' },
      ],
      teams: [
        { code: 'ALP', name: 'Alpha', color: '#2563EB', zone: 'North', status: 'ACTIVE' },
        { code: 'BET', name: 'Beta', color: '#0D9488', zone: 'South', status: 'ACTIVE' },
      ],
      competitions: [],
      participants: [],
    });
    const buffer = await FestivalSetupExportService.workbookToBuffer(wb);
    await FestivalBulkImportService.commitWorkbookImport({
      scope: resolveFestivalScope({ id: createdFestId, slug: festSlug, isLegacyRoot: false }),
      buffer,
      actor: { uid: superUid, email: superEmail },
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => {
      if (mockServer) mockServer.close(() => resolve());
      else resolve();
    });
    const auth = getAdminAuth();
    if (createdFestId && superToken) {
      await FestivalService.updateFestivalProfile(superToken, createdFestId, { status: 'ARCHIVED' }).catch(() => {});
      await FestivalService.deleteFestival(superToken, createdFestId, festSlug).catch(() => {});
    }
    if (auth && superUid) {
      await auth.deleteUser(superUid).catch(() => {});
    }
    await getAdminDb()?.collection('users').doc(superUid).delete().catch(() => {});
    if (app) await deleteApp(app).catch(() => {});
  });

  it('connects to an external HTTP ERP API with Bearer auth, nested dot-paths, aliases, class rules, and idempotent re-sync', async () => {
    const context = { params: Promise.resolve({ id: createdFestId }) };

    // 1. Wrong token test fails cleanly with 400/401 message
    const badTestReq = new NextRequest(`http://localhost/api/super-admin/festivals/${createdFestId}/erp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superToken}`,
      },
      body: JSON.stringify({
        action: 'test',
        config: {
          endpointUrl: mockBaseUrl,
          authType: 'BEARER',
          secretPlaintext: 'wrong-token',
          responseDataPath: 'payload.rows',
        },
      }),
    });
    const badRes = await postErpActionRoute(badTestReq, context);
    expect(badRes.status).toBe(502);
    const badData = await badRes.json();
    expect(badData.error).toContain('401');

    // 2. Save valid ERP config (secret encrypted at rest, masked on GET)
    const saveReq = new NextRequest(`http://localhost/api/super-admin/festivals/${createdFestId}/erp`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superToken}`,
      },
      body: JSON.stringify({
        enabled: true,
        providerLabel: 'College Campus ERP',
        endpointUrl: mockBaseUrl,
        authType: 'BEARER',
        secretPlaintext: erpSecret,
        responseDataPath: 'payload.rows',
        fieldMapping: {
          externalId: 'studentId',
          name: 'profile.fullName',
          team: 'academic.house',
          category: '',
          classGrade: 'academic.grade',
          dob: 'profile.dob',
          place: 'profile.place',
          phone: 'contact.phone',
          email: 'contact.email',
          remarks: '',
        },
        teamAliases: {
          'Alpha Wing': 'ALP',
          'Beta Wing': 'BET',
        },
        classToCategoryRules: [
          { matchPattern: '+1, +2', categoryCodeOrName: 'SEC' },
          { matchPattern: 'UG, PG', categoryCodeOrName: 'MAS' },
        ],
      }),
    });
    const saveRes = await putErpConfigRoute(saveReq, context);
    expect(saveRes.status).toBe(200);
    const savedPayload = await saveRes.json();
    expect(savedPayload.config.hasSecret).toBe(true);
    expect(savedPayload.config.secretPreview).toBe('••••9876');
    expect(JSON.stringify(savedPayload)).not.toContain(erpSecret);

    // Verify GET masks secret too
    const getReq = new NextRequest(`http://localhost/api/super-admin/festivals/${createdFestId}/erp`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${superToken}` },
    });
    const getRes = await getErpConfigRoute(getReq, context);
    expect(getRes.status).toBe(200);
    const getData = await getRes.json();
    expect(getData.config.secretPreview).toBe('••••9876');

    // 3. Test saved connection
    const testReq = new NextRequest(`http://localhost/api/super-admin/festivals/${createdFestId}/erp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superToken}`,
      },
      body: JSON.stringify({ action: 'test' }),
    });
    const testRes = await postErpActionRoute(testReq, context);
    expect(testRes.status).toBe(200);
    const testData = await testRes.json();
    expect(testData.totalRecords).toBe(2);
    expect(testData.sampleKeys).toContain('studentId');

    // 4. Preview sync
    const previewReq = new NextRequest(`http://localhost/api/super-admin/festivals/${createdFestId}/erp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superToken}`,
      },
      body: JSON.stringify({ action: 'preview' }),
    });
    const previewRes = await postErpActionRoute(previewReq, context);
    expect(previewRes.status).toBe(200);
    const previewData = await previewRes.json();
    expect(previewData.canCommit).toBe(true);
    expect(previewData.summary.participants.toCreate).toBe(2);

    // 5. Commit sync
    const commitReq = new NextRequest(`http://localhost/api/super-admin/festivals/${createdFestId}/erp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superToken}`,
      },
      body: JSON.stringify({ action: 'commit' }),
    });
    const commitRes = await postErpActionRoute(commitReq, context);
    expect(commitRes.status).toBe(200);
    const commitData = await commitRes.json();
    expect(commitData.committed).toBe(true);
    expect(commitData.createdCounts.participants).toBe(2);

    // Verify category-wise Chest Numbers & DOB normalization in Firestore
    const db = getAdminDb()!;
    const partsSnap = await db.collection(`festivals/${createdFestId}/participants`).get();
    const byName = new Map(partsSnap.docs.map((d) => [String(d.data().name), d.data()]));
    expect(byName.get('Aadil Hussain')?.bib).toBe('#1001');
    expect(byName.get('Aadil Hussain')?.dob).toBe('2009-08-15');
    expect(byName.get('Aadil Hussain')?.teamCode).toBe('ALP');
    expect(byName.get('Zayd Muhammed')?.bib).toBe('#2001');
    expect(byName.get('Zayd Muhammed')?.teamCode).toBe('BET');

    // 6. Re-running preview skips both via erpExternalId
    const secondPreviewReq = new NextRequest(`http://localhost/api/super-admin/festivals/${createdFestId}/erp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superToken}`,
      },
      body: JSON.stringify({ action: 'preview' }),
    });
    const secondPreviewRes = await postErpActionRoute(secondPreviewReq, context);
    const secondPreviewData = await secondPreviewRes.json();
    expect(secondPreviewData.summary.participants.toCreate).toBe(0);
    expect(secondPreviewData.summary.participants.skippedDuplicates).toBe(2);
  });
});
