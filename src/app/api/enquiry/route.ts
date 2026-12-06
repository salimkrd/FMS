import { NextRequest, NextResponse } from 'next/server';
import { validateEnquiryForm, type EnquiryFormData } from '@/lib/landingEnquiry';

export const runtime = 'nodejs';

const MAX_BODY_BYTES = 8192;
const RESEND_ENDPOINT = 'https://api.resend.com/emails';

function jsonError(message: string, status: number) {
  return NextResponse.json({ success: false, error: message }, { status });
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const replacements: Record<string, string> = {
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    };
    return replacements[character] ?? character;
  });
}

export async function POST(request: NextRequest) {
  const configuredKey = process.env.RESEND_API_KEY?.trim();
  const sender = process.env.FESTIO_ENQUIRY_FROM_EMAIL?.trim();
  const recipient = process.env.FESTIO_ENQUIRY_TO_EMAIL?.trim();

  if (!configuredKey || !sender || !recipient) {
    console.error('FESTIO enquiry email delivery is not configured.');
    return jsonError('Online enquiries are temporarily unavailable. Please use the alternative contact options.', 503);
  }

  const origin = request.headers.get('origin');
  if (origin) {
    try {
      if (new URL(origin).host !== request.nextUrl.host) {
        return jsonError('Invalid enquiry origin.', 403);
      }
    } catch {
      return jsonError('Invalid enquiry origin.', 403);
    }
  }

  if (!request.headers.get('content-type')?.toLowerCase().includes('application/json')) {
    return jsonError('Expected JSON enquiry.', 415);
  }

  if (Number(request.headers.get('content-length') || 0) > MAX_BODY_BYTES) {
    return jsonError('Enquiry is too large.', 413);
  }

  let input: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) {
      return jsonError('Enquiry is too large.', 413);
    }
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return jsonError('Invalid enquiry.', 400);
    }
    input = parsed as Record<string, unknown>;
  } catch {
    return jsonError('Invalid enquiry.', 400);
  }

  // The optional hidden website field helps reject automated form spam.
  if (input.website) {
    return jsonError('Invalid enquiry.', 400);
  }

  const fields = ['name', 'institution', 'email', 'phone', 'message'] as const;
  if (fields.some((field) => typeof input[field] !== 'string')) {
    return jsonError('Please complete the enquiry form.', 400);
  }
  const data = Object.fromEntries(fields.map((field) => [field, input[field]])) as unknown as EnquiryFormData;
  const validation = validateEnquiryForm(data);
  if (!validation.valid) {
    return NextResponse.json({ success: false, error: 'Please check the form fields.', fields: validation.errors }, { status: 400 });
  }

  const form = validation.normalized;
  if (form.name.length > 120 || form.institution.length > 160 || form.email.length > 254 ||
      form.phone.length > 30 || form.message.length > 3000) {
    return jsonError('One or more fields are too long.', 400);
  }

  const subject = 'New FESTIO website enquiry';
  const rows = [
    ['Name', form.name], ['Organization', form.institution], ['Email', form.email],
    ['Phone', form.phone || 'Not provided'], ['Message', form.message],
  ];
  const html = '<h2>FESTIO website enquiry</h2>' +
    rows.map(([label, value]) => '<p><strong>' + escapeHtml(label) + ':</strong> ' +
      escapeHtml(value).replace(/\n/g, '<br>') + '</p>').join('');
  const textBody = rows.map(([label, value]) => label + ': ' + value).join('\n\n');

  try {
    const response = await fetch(RESEND_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + configuredKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: sender,
        to: [recipient],
        reply_to: form.email,
        subject,
        html,
        text: textBody,
      }),
      signal: AbortSignal.timeout(10_000),
      cache: 'no-store',
    });

    if (!response.ok) {
      console.error('FESTIO enquiry provider rejected the submission:', response.status);
      return jsonError('We could not send your enquiry. Please try again or use WhatsApp.', 502);
    }

    return NextResponse.json({ success: true, message: 'Your enquiry has been accepted for delivery.' });
  } catch {
    console.error('FESTIO enquiry provider request failed.');
    return jsonError('We could not send your enquiry. Please try again or use WhatsApp.', 502);
  }
}
