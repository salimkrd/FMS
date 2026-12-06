'use client';

import React, { useRef, useState } from 'react';
import { AlertCircle, Check, Copy, Info, Loader2, Mail, RotateCcw, Send } from 'lucide-react';
import { FESTIO_CONTACT_CONFIG } from '@/lib/brand';
import { trackGenerateLead } from '@/lib/analytics';
import { WhatsAppEnquiryButton } from '@/components/brand/WhatsAppEnquiryButton';
import {
  buildEnquiryMailtoUrl,
  buildEnquirySubject,
  buildGmailComposeUrl,
  formatEnquirySummary,
  validateEnquiryForm,
  type EnquiryField,
  type EnquiryFieldErrors,
  type EnquiryFormData,
} from '@/lib/landingEnquiry';

const INITIAL_FORM: EnquiryFormData = {
  name: '',
  institution: '',
  email: '',
  phone: '',
  message: '',
};

export function ContactEnquiryForm() {
  const [formData, setFormData] = useState<EnquiryFormData>(INITIAL_FORM);
  const [errors, setErrors] = useState<EnquiryFieldErrors>({});
  const [submittedData, setSubmittedData] = useState<EnquiryFormData | null>(null);
  const [validatedSummary, setValidatedSummary] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [endpointDelivered, setEndpointDelivered] = useState(false);
  const [copied, setCopied] = useState(false);
  const trackedLeadSummariesRef = useRef<Set<string>>(new Set());
  const honeypotRef = useRef<HTMLInputElement>(null);

  const handleFieldChange = (field: EnquiryField, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (validatedSummary || submitError || endpointDelivered) {
      setSubmittedData(null);
      setValidatedSummary(null);
      setSubmitError(null);
      setEndpointDelivered(false);
      setCopied(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = validateEnquiryForm(formData);

    if (!result.valid) {
      setErrors(result.errors);
      setSubmittedData(null);
      setValidatedSummary(null);
      setSubmitError(null);
      setEndpointDelivered(false);
      return;
    }

    setErrors({});
    setFormData(result.normalized);
    setSubmitError(null);
    setCopied(false);

    const summary = formatEnquirySummary(result.normalized);

    if (FESTIO_CONTACT_CONFIG.enquiryEndpoint) {
      if (submitting) return;
      setSubmitting(true);
      try {
        const response = await fetch(FESTIO_CONTACT_CONFIG.enquiryEndpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            ...result.normalized,
            subject: buildEnquirySubject(result.normalized),
            website: honeypotRef.current?.value || '',
          }),
        });

        if (!response.ok) {
          throw new Error(`Enquiry endpoint returned ${response.status}`);
        }

        // The API accepted the enquiry for email delivery; do not display a misleading draft preview.
        setSubmittedData(null);
        setValidatedSummary(null);
        setEndpointDelivered(true);

        if (!trackedLeadSummariesRef.current.has(summary)) {
          trackedLeadSummariesRef.current.add(summary);
          trackGenerateLead('contact_enquiry_form', `lead_${trackedLeadSummariesRef.current.size}`);
        }
      } catch {
        setSubmittedData(result.normalized);
        setValidatedSummary(summary);
        setEndpointDelivered(false);
        setSubmitError('Your enquiry was not sent automatically. Please use Gmail or WhatsApp below, or try again.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setSubmittedData(result.normalized);
    setValidatedSummary(summary);
    setEndpointDelivered(false);

    // A missing endpoint should not silently open a popup and imply a message was delivered.
  };

  const handleCopySummary = async () => {
    if (!validatedSummary) return;
    try {
      await navigator.clipboard.writeText(validatedSummary);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const handleReset = () => {
    setFormData(INITIAL_FORM);
    setErrors({});
    setSubmittedData(null);
    setValidatedSummary(null);
    setSubmitError(null);
    setEndpointDelivered(false);
    setCopied(false);
  };

  const gmailUrl =
    submittedData && FESTIO_CONTACT_CONFIG.enquiryEmail
      ? buildGmailComposeUrl(submittedData, FESTIO_CONTACT_CONFIG.enquiryEmail)
      : null;
  const mailtoUrl =
    submittedData && FESTIO_CONTACT_CONFIG.enquiryEmail
      ? buildEnquiryMailtoUrl(submittedData, FESTIO_CONTACT_CONFIG.enquiryEmail)
      : null;

  const inputClass = (hasError: boolean) =>
    `w-full rounded-xl border bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] ${
      hasError
        ? 'border-red-500 focus-visible:border-red-500'
        : 'border-[#C7D2FE] hover:border-[#818CF8] focus-visible:border-[#4F46E5]'
    }`;

  return (
    <div className="rounded-3xl border border-[#C7D2FE] bg-gradient-to-br from-[#F8FAFF] to-[#EEF2FF] p-6 sm:p-8 shadow-[0_20px_50px_-24px_rgba(79,70,229,0.22)]">
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <div className="sr-only" aria-hidden="true">
          <label htmlFor="enquiry-website">Website (leave blank)</label>
          <input ref={honeypotRef} id="enquiry-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label htmlFor="enquiry-name" className="block text-sm font-semibold text-[#0F172A] mb-1.5">
              Name <span className="text-[#4F46E5]" aria-hidden="true">*</span>
            </label>
            <input
              id="enquiry-name"
              name="name"
              type="text"
              autoComplete="name"
              required
              value={formData.name}
              onChange={(e) => handleFieldChange('name', e.target.value)}
              placeholder="Your full name"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? 'enquiry-name-error' : undefined}
              className={inputClass(Boolean(errors.name))}
            />
            {errors.name ? (
              <p id="enquiry-name-error" role="alert" className="mt-1.5 flex items-center gap-1.5 text-xs text-red-600">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.name}</span>
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="enquiry-institution" className="block text-sm font-semibold text-[#0F172A] mb-1.5">
              School / College / Organization <span className="text-[#4F46E5]" aria-hidden="true">*</span>
            </label>
            <input
              id="enquiry-institution"
              name="institution"
              type="text"
              autoComplete="organization"
              required
              value={formData.institution}
              onChange={(e) => handleFieldChange('institution', e.target.value)}
              placeholder="Campus, academy, or festival committee"
              aria-invalid={Boolean(errors.institution)}
              aria-describedby={errors.institution ? 'enquiry-institution-error' : undefined}
              className={inputClass(Boolean(errors.institution))}
            />
            {errors.institution ? (
              <p id="enquiry-institution-error" role="alert" className="mt-1.5 flex items-center gap-1.5 text-xs text-red-600">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.institution}</span>
              </p>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label htmlFor="enquiry-email" className="block text-sm font-semibold text-[#0F172A] mb-1.5">
              Email <span className="text-[#4F46E5]" aria-hidden="true">*</span>
            </label>
            <input
              id="enquiry-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={formData.email}
              onChange={(e) => handleFieldChange('email', e.target.value)}
              placeholder="coordinator@institution.edu"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'enquiry-email-error' : undefined}
              className={inputClass(Boolean(errors.email))}
            />
            {errors.email ? (
              <p id="enquiry-email-error" role="alert" className="mt-1.5 flex items-center gap-1.5 text-xs text-red-600">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.email}</span>
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="enquiry-phone" className="block text-sm font-semibold text-[#0F172A] mb-1.5">
              Phone / WhatsApp <span className="text-xs font-normal text-[#475569]">(optional)</span>
            </label>
            <input
              id="enquiry-phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              value={formData.phone}
              onChange={(e) => handleFieldChange('phone', e.target.value)}
              placeholder="Contact number"
              aria-invalid={Boolean(errors.phone)}
              aria-describedby={errors.phone ? 'enquiry-phone-error' : undefined}
              className={inputClass(Boolean(errors.phone))}
            />
            {errors.phone ? (
              <p id="enquiry-phone-error" role="alert" className="mt-1.5 flex items-center gap-1.5 text-xs text-red-600">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.phone}</span>
              </p>
            ) : null}
          </div>
        </div>

        <div>
          <label htmlFor="enquiry-message" className="block text-sm font-semibold text-[#0F172A] mb-1.5">
            About Your Festival <span className="text-[#4F46E5]" aria-hidden="true">*</span>
          </label>
          <textarea
            id="enquiry-message"
            name="message"
            rows={4}
            required
            value={formData.message}
            onChange={(e) => handleFieldChange('message', e.target.value)}
            placeholder="Share your festival dates, expected number of teams/participants, and competitions."
            aria-invalid={Boolean(errors.message)}
            aria-describedby={errors.message ? 'enquiry-message-error' : undefined}
            className={`${inputClass(Boolean(errors.message))} resize-y min-h-[112px]`}
          />
          {errors.message ? (
            <p id="enquiry-message-error" role="alert" className="mt-1.5 flex items-center gap-1.5 text-xs text-red-600">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.message}</span>
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
          <p className="text-xs text-[#475569]">Fields marked with * are required.</p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 h-11 px-4 rounded-xl border border-[#C7D2FE] bg-[#FFFFFF] text-sm font-semibold text-[#334155] hover:bg-[#EEF2FF] transition-colors cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#2563EB] text-sm font-semibold text-white hover:from-[#4338CA] hover:to-[#1D4ED8] disabled:opacity-60 transition-all shadow-[0_10px_24px_-10px_rgba(79,70,229,0.55)] cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Sending...
                </>
              ) : FESTIO_CONTACT_CONFIG.enquiryEndpoint || FESTIO_CONTACT_CONFIG.enquiryEmail ? (
                <>
                  <Send className="h-4 w-4" aria-hidden="true" />
                  Send Enquiry
                </>
              ) : (
                'Prepare Enquiry'
              )}
            </button>
          </div>
        </div>
      </form>

      {submitError ? (
        <p role="alert" className="mt-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          <span>{submitError}</span>
        </p>
      ) : null}

      {endpointDelivered ? (
        <div role="status" aria-live="polite" className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-900">
          <p className="flex items-center gap-2 text-sm font-bold"><Check className="h-4 w-4" aria-hidden="true" /> Enquiry submitted successfully</p>
          <p className="mt-1 text-sm">Your enquiry has been accepted for email delivery. We will respond using the contact details you provided.</p>
        </div>
      ) : null}

      {validatedSummary ? (
        <div
          role="status"
          aria-live="polite"
          className="mt-6 rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-5 space-y-4 overflow-hidden"
        >
          <div className="flex items-start gap-2.5">
            <Info className="h-4 w-4 text-[#0D9488] mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-[#0F172A]">
                {endpointDelivered
                  ? 'Enquiry sent! Here is a copy for your records'
                  : gmailUrl
                  ? 'Opening Gmail with your enquiry ready'
                  : 'Your festival enquiry summary is ready'}
              </p>
              <p className="mt-0.5 text-xs text-[#475569] leading-relaxed">
                {endpointDelivered
                  ? 'Our team has received your enquiry and will respond shortly.'
                  : gmailUrl
                  ? 'Click Send in the Gmail tab to deliver it, or use Mail App, WhatsApp, or Copy below.'
                  : 'Copy this summary or message our coordinator directly on WhatsApp.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {gmailUrl ? (
              <a
                href={gmailUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-xs font-semibold text-white transition-colors"
              >
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                Open in Gmail
              </a>
            ) : null}
            {mailtoUrl ? (
              <a
                href={mailtoUrl}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#C7D2FE] bg-white text-xs font-semibold text-[#1E1B4B] hover:bg-[#EEF2FF] transition-colors"
              >
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                Mail App
              </a>
            ) : null}
            <button
              type="button"
              onClick={handleCopySummary}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#A7F3D0] bg-white text-xs font-semibold text-[#065F46] hover:bg-[#D1FAE5] transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#0D9488]" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Copy Summary
                </>
              )}
            </button>
            <WhatsAppEnquiryButton
              variant="subtle"
              label="Send on WhatsApp"
              trackingLocation="enquiry_summary"
            />
          </div>

          <pre className="rounded-xl bg-white/90 border border-[#D1FAE5] p-3 text-xs text-[#334155] whitespace-pre-wrap font-mono leading-relaxed overflow-x-auto">
            {validatedSummary}
          </pre>
        </div>
      ) : null}
    </div>
  );
}
