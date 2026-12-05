export interface EnquiryFormData {
  name: string;
  institution: string;
  email: string;
  phone: string;
  message: string;
}

export type EnquiryField = keyof EnquiryFormData;

export type EnquiryFieldErrors = Partial<Record<EnquiryField, string>>;

export interface EnquiryValidationResult {
  valid: boolean;
  errors: EnquiryFieldErrors;
  normalized: EnquiryFormData;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_ALLOWED_PATTERN = /^[+\d()\s.-]{7,20}$/;

export function normalizeEnquiryData(input: EnquiryFormData): EnquiryFormData {
  return {
    name: input.name.trim(),
    institution: input.institution.trim(),
    email: input.email.trim(),
    phone: input.phone.trim(),
    message: input.message.trim(),
  };
}

export function validateEnquiryForm(input: EnquiryFormData): EnquiryValidationResult {
  const normalized = normalizeEnquiryData(input);
  const errors: EnquiryFieldErrors = {};

  if (!normalized.name) {
    errors.name = 'Please enter your full name.';
  } else if (normalized.name.length < 2) {
    errors.name = 'Name must be at least 2 characters.';
  }

  if (!normalized.institution) {
    errors.institution = 'Please enter your institution or organization name.';
  } else if (normalized.institution.length < 2) {
    errors.institution = 'Institution name must be at least 2 characters.';
  }

  if (!normalized.email) {
    errors.email = 'Please enter a valid work or institutional email address.';
  } else if (!EMAIL_PATTERN.test(normalized.email)) {
    errors.email = 'Enter a valid email address (for example, name@organization.org).';
  }

  if (normalized.phone) {
    const digitCount = normalized.phone.replace(/\D/g, '').length;
    if (!PHONE_ALLOWED_PATTERN.test(normalized.phone) || digitCount < 7 || digitCount > 15) {
      errors.phone = 'Enter a valid phone number (7 to 15 digits) or leave this field blank.';
    }
  }

  if (!normalized.message) {
    errors.message = 'Please share a brief overview of your festival requirements.';
  } else if (normalized.message.length < 10) {
    errors.message = 'Please provide at least 10 characters so we understand your requirements.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    normalized,
  };
}

export function formatEnquirySummary(data: EnquiryFormData): string {
  const normalized = normalizeEnquiryData(data);
  const lines = [
    'FESTIO — Festival Management Suite Enquiry',
    '------------------------------------------',
    `Name: ${normalized.name}`,
    `Institution / Organization: ${normalized.institution}`,
    `Email: ${normalized.email}`,
  ];

  if (normalized.phone) {
    lines.push(`Phone: ${normalized.phone}`);
  }

  lines.push('', 'Message:', normalized.message);
  return lines.join('\n');
}

export function buildEnquirySubject(data: EnquiryFormData): string {
  const normalized = normalizeEnquiryData(data);
  const org = normalized.institution || normalized.name || 'Festival';
  return `FESTIO Enquiry — ${org}`;
}

export function buildEnquiryMailtoUrl(data: EnquiryFormData, recipientEmail: string): string {
  const subject = encodeURIComponent(buildEnquirySubject(data));
  const body = encodeURIComponent(formatEnquirySummary(data));
  return `mailto:${encodeURIComponent(recipientEmail.trim())}?subject=${subject}&body=${body}`;
}

export function buildGmailComposeUrl(data: EnquiryFormData, recipientEmail: string): string {
  const params = new URLSearchParams({
    view: 'cm',
    fs: '1',
    to: recipientEmail.trim(),
    su: buildEnquirySubject(data),
    body: formatEnquirySummary(data),
  });
  return `https://mail.google.com/mail/?${params.toString()}`;
}
