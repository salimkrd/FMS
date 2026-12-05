import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatEnquirySummary,
  validateEnquiryForm,
  type EnquiryFormData,
} from './landingEnquiry';

const validSample: EnquiryFormData = {
  name: '  Amina Rahman ',
  institution: '  Crescent Arts College ',
  email: ' amina@crescent.edu ',
  phone: ' +91 98765 43210 ',
  message: ' We are exploring a configurable digital platform for our annual cultural festival. ',
};

test('validateEnquiryForm accepts valid trimmed input', () => {
  const result = validateEnquiryForm(validSample);
  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, {});
  assert.equal(result.normalized.name, 'Amina Rahman');
  assert.equal(result.normalized.institution, 'Crescent Arts College');
  assert.equal(result.normalized.email, 'amina@crescent.edu');
});

test('validateEnquiryForm flags all required fields when empty', () => {
  const result = validateEnquiryForm({
    name: '   ',
    institution: '',
    email: '',
    phone: '',
    message: '',
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.name);
  assert.ok(result.errors.institution);
  assert.ok(result.errors.email);
  assert.equal(result.errors.phone, undefined);
  assert.ok(result.errors.message);
});

test('validateEnquiryForm rejects malformed email and invalid phone numbers', () => {
  const result = validateEnquiryForm({
    ...validSample,
    email: 'invalid-email',
    phone: 'abc-123',
    message: 'Short',
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.email);
  assert.ok(result.errors.phone);
  assert.ok(result.errors.message);
});

test('validateEnquiryForm allows omitting optional phone field', () => {
  const result = validateEnquiryForm({
    ...validSample,
    phone: '',
  });
  assert.equal(result.valid, true);
  assert.equal(result.errors.phone, undefined);
});

test('formatEnquirySummary formats clean plain-text enquiry details', () => {
  const summary = formatEnquirySummary(validSample);
  assert.match(summary, /FESTIO — Festival Management Suite Enquiry/);
  assert.match(summary, /Name: Amina Rahman/);
  assert.match(summary, /Institution \/ Organization: Crescent Arts College/);
  assert.match(summary, /Email: amina@crescent\.edu/);
  assert.match(summary, /Phone: \+91 98765 43210/);
  assert.match(summary, /configurable digital platform/);
});
