'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, Check, Copy, Info, RotateCcw } from 'lucide-react';
import {
  formatEnquirySummary,
  validateEnquiryForm,
  type EnquiryField,
  type EnquiryFieldErrors,
  type EnquiryFormData,
} from '@/lib/landingEnquiry';
import { EASE_ENTERPRISE } from './MotionPrimitives';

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
  const [validatedSummary, setValidatedSummary] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleFieldChange = (field: EnquiryField, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (validatedSummary) {
      setValidatedSummary(null);
      setCopied(false);
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = validateEnquiryForm(formData);

    if (!result.valid) {
      setErrors(result.errors);
      setValidatedSummary(null);
      return;
    }

    setErrors({});
    setFormData(result.normalized);
    setValidatedSummary(formatEnquirySummary(result.normalized));
    setCopied(false);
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
    setValidatedSummary(null);
    setCopied(false);
  };

  const inputClass = (hasError: boolean) =>
    `w-full rounded-lg border bg-[#F7F9FC] px-3.5 py-2.5 text-sm text-[#14213D] placeholder:text-[#94A3B8] transition-colors focus:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
      hasError
        ? 'border-red-500 focus-visible:border-red-500'
        : 'border-[#E2E8F0] hover:border-[#CBD5E1] focus-visible:border-[#2563EB]'
    }`;

  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 sm:p-8 shadow-[0_14px_36px_-28px_rgba(23,37,84,0.16)]">
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label
              htmlFor="enquiry-name"
              className="block text-sm font-medium text-[#14213D] mb-1.5"
            >
              Name <span className="text-[#2563EB]" aria-hidden="true">*</span>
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
              <p
                id="enquiry-name-error"
                role="alert"
                className="mt-1.5 flex items-center gap-1.5 text-xs text-red-600"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.name}</span>
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="enquiry-institution"
              className="block text-sm font-medium text-[#14213D] mb-1.5"
            >
              Institution / Organization <span className="text-[#2563EB]" aria-hidden="true">*</span>
            </label>
            <input
              id="enquiry-institution"
              name="institution"
              type="text"
              autoComplete="organization"
              required
              value={formData.institution}
              onChange={(e) => handleFieldChange('institution', e.target.value)}
              placeholder="College, academy, or organization"
              aria-invalid={Boolean(errors.institution)}
              aria-describedby={errors.institution ? 'enquiry-institution-error' : undefined}
              className={inputClass(Boolean(errors.institution))}
            />
            {errors.institution ? (
              <p
                id="enquiry-institution-error"
                role="alert"
                className="mt-1.5 flex items-center gap-1.5 text-xs text-red-600"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.institution}</span>
              </p>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label
              htmlFor="enquiry-email"
              className="block text-sm font-medium text-[#14213D] mb-1.5"
            >
              Email <span className="text-[#2563EB]" aria-hidden="true">*</span>
            </label>
            <input
              id="enquiry-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={formData.email}
              onChange={(e) => handleFieldChange('email', e.target.value)}
              placeholder="Institutional email address"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'enquiry-email-error' : undefined}
              className={inputClass(Boolean(errors.email))}
            />
            {errors.email ? (
              <p
                id="enquiry-email-error"
                role="alert"
                className="mt-1.5 flex items-center gap-1.5 text-xs text-red-600"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.email}</span>
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="enquiry-phone"
              className="block text-sm font-medium text-[#14213D] mb-1.5"
            >
              Phone <span className="text-xs font-normal text-[#64748B]">(optional)</span>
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
              <p
                id="enquiry-phone-error"
                role="alert"
                className="mt-1.5 flex items-center gap-1.5 text-xs text-red-600"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.phone}</span>
              </p>
            ) : null}
          </div>
        </div>

        <div>
          <label
            htmlFor="enquiry-message"
            className="block text-sm font-medium text-[#14213D] mb-1.5"
          >
            Message <span className="text-[#2563EB]" aria-hidden="true">*</span>
          </label>
          <textarea
            id="enquiry-message"
            name="message"
            rows={4}
            required
            value={formData.message}
            onChange={(e) => handleFieldChange('message', e.target.value)}
            placeholder="Share your festival schedule, expected scale, and institutional requirements."
            aria-invalid={Boolean(errors.message)}
            aria-describedby={errors.message ? 'enquiry-message-error' : undefined}
            className={`${inputClass(Boolean(errors.message))} resize-y min-h-[112px]`}
          />
          {errors.message ? (
            <p
              id="enquiry-message-error"
              role="alert"
              className="mt-1.5 flex items-center gap-1.5 text-xs text-red-600"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.message}</span>
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
          <p className="text-xs text-[#64748B]">
            Fields marked with * are required.
          </p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-lg border border-[#E2E8F0] bg-white text-sm font-medium text-[#64748B] hover:text-[#14213D] hover:bg-[#F1F5F9] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset
            </button>
            <button
              type="submit"
              className="inline-flex items-center justify-center h-11 px-6 rounded-lg bg-[#2563EB] text-sm font-semibold text-white hover:bg-[#1D4ED8] transition-colors shadow-[0_1px_2px_rgba(37,99,235,0.28)] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
            >
              Prepare Enquiry
            </button>
          </div>
        </div>
      </form>

      <AnimatePresence>
        {validatedSummary ? (
          <motion.div
            key="validated-summary"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.24, ease: EASE_ENTERPRISE }}
            className="mt-6 rounded-xl border border-[#CBD5E1] bg-[#F7F9FC] p-5"
          >
            <div className="flex items-start gap-3">
              <span className="mt-0.5 h-8 w-8 rounded-lg bg-[#2563EB]/10 text-[#2563EB] inline-flex items-center justify-center shrink-0">
                <Info className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold text-[#14213D]">
                  Enquiry Validated — Automated Delivery Not Configured
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
                  Your enquiry details passed validation, but this deployment does not yet have an
                  active enquiry delivery endpoint configured. Copy the formatted summary below to
                  share through your institutional communication channel.
                </p>
                <pre className="mt-3 rounded-lg border border-[#E2E8F0] bg-white p-3.5 text-xs text-[#14213D] whitespace-pre-wrap break-words font-mono">
                  {validatedSummary}
                </pre>
                <div className="mt-3.5 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleCopySummary}
                    className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-[#14213D] text-xs font-semibold text-white hover:bg-[#1E2F54] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Copied to Clipboard
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Copy Enquiry Summary
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
