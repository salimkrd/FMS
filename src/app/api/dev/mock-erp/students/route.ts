import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

const DEMO_ERP_TOKEN = 'demo-erp-token-2026';

const DEMO_STUDENTS = [
  {
    admissionNo: 'ADM-2026-001',
    fullName: 'Rayyan Ahmed',
    house: 'Qahira House',
    class: '+1',
    dob: '2009-04-12',
    city: 'Malappuram',
    mobile: '9847001001',
    email: 'rayyan.erp@demo.edu',
  },
  {
    admissionNo: 'ADM-2026-002',
    fullName: 'Salman Faris',
    house: 'Bukhara House',
    class: '+2',
    dob: '2008-07-19',
    city: 'Kozhikode',
    mobile: '9847001002',
    email: 'salman.erp@demo.edu',
  },
  {
    admissionNo: 'ADM-2026-003',
    fullName: 'Nihal Kareem',
    house: 'Qahira House',
    class: 'UG',
    dob: '2005-02-08',
    city: 'Thrissur',
    mobile: '9847001003',
    email: 'nihal.erp@demo.edu',
  },
  {
    admissionNo: 'ADM-2026-004',
    fullName: 'Fawaz Rahman',
    house: 'Bukhara House',
    class: 'PG',
    dob: '2003-11-25',
    city: 'Kannur',
    mobile: '9847001004',
    email: 'fawaz.erp@demo.edu',
  },
  {
    admissionNo: 'ADM-2026-005',
    fullName: 'Shuhaib K',
    house: 'QHR',
    class: '+2',
    dob: '2008-09-03',
    city: 'Palakkad',
    mobile: '9847001005',
    email: 'shuhaib.erp@demo.edu',
  },
  {
    admissionNo: 'ADM-2026-006',
    fullName: 'Basil T',
    house: 'BKR',
    class: 'UG',
    dob: '2004-06-15',
    city: 'Kochi',
    mobile: '9847001006',
    email: 'basil.erp@demo.edu',
  },
];

/**
 * Local Development / Emulator Mock ERP endpoint for testing ERP Student Sync.
 * Disabled in live production environments.
 */
export async function GET(req: NextRequest) {
  const isLocalOrEmulator =
    process.env.NODE_ENV !== 'production' || Boolean(process.env.FIRESTORE_EMULATOR_HOST?.trim());
  if (!isLocalOrEmulator) {
    return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  }

  const authHeader = req.headers.get('authorization') || '';
  const apiKeyHeader = req.headers.get('x-api-key') || '';
  const requireAuth = req.nextUrl.searchParams.get('requireAuth') === '1';

  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token !== DEMO_ERP_TOKEN) {
      return NextResponse.json({ error: 'Invalid Bearer token.' }, { status: 401 });
    }
  } else if (apiKeyHeader) {
    if (apiKeyHeader.trim() !== DEMO_ERP_TOKEN) {
      return NextResponse.json({ error: 'Invalid X-API-Key.' }, { status: 401 });
    }
  } else if (requireAuth) {
    return NextResponse.json({ error: 'Missing ERP authentication credentials.' }, { status: 401 });
  }

  return NextResponse.json(
    {
      status: 'ok',
      institution: 'Demo Campus ERP',
      generatedAt: new Date().toISOString(),
      data: {
        students: DEMO_STUDENTS,
      },
    },
    { status: 200 }
  );
}
