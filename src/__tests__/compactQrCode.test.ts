import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import QRCode from 'qrcode';
import { QrSignerService } from '@/services/qrSignerService';
import { parseParticipantQrPayload } from '@/domain/greenRoom';
import { ID_CARD_QR_OPTIONS } from '@/domain/idCardDesign';

describe('Compact ID Card QR Generation & Verification', () => {
  const originalSecret = process.env.QR_SIGNING_SECRET;

  beforeEach(() => {
    process.env.QR_SIGNING_SECRET = 'festio_compact_qr_test_secret_minimum_32_characters';
  });

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.QR_SIGNING_SECRET;
    } else {
      process.env.QR_SIGNING_SECRET = originalSecret;
    }
  });

  it('produces a low-density QR grid (<= 33x33 modules) compared to legacy JSON (61x61)', async () => {
    const { token, payload, compactPayload } = QrSignerService.signParticipantQr(
      'aBcDeFgHiJkLmNoPqRsT',
      '#1042'
    );

    expect(token).toHaveLength(64);
    expect(compactPayload.length).toBeLessThan(payload.length / 3);

    const legacyQr = QRCode.create(payload, { errorCorrectionLevel: 'Q' });
    const compactQr = QRCode.create(compactPayload, {
      errorCorrectionLevel: ID_CARD_QR_OPTIONS.errorCorrectionLevel,
    });

    expect(legacyQr.modules.size).toBe(61);
    expect(compactQr.modules.size).toBeLessThanOrEqual(33);

    const dataUrl = await QRCode.toDataURL(compactPayload, {
      ...ID_CARD_QR_OPTIONS,
      color: { ...ID_CARD_QR_OPTIONS.color },
    });
    expect(dataUrl.startsWith('data:image/png;base64,')).toBe(true);
  });

  it('verifies both compact v4 and legacy JSON QR payloads while rejecting tampering', () => {
    const { payload, compactPayload } = QrSignerService.signParticipantQr(
      'aBcDeFgHiJkLmNoPqRsT',
      '#1042'
    );

    const parsedCompact = parseParticipantQrPayload(compactPayload);
    expect(parsedCompact.isValid).toBe(true);
    expect(parsedCompact.format).toBe('COMPACT_V4');
    expect(
      QrSignerService.verifyParticipantQrToken(
        parsedCompact.participantId || '',
        parsedCompact.bib || '',
        parsedCompact.token || ''
      )
    ).toBe(true);

    // Tampering fails closed
    const tamperedSig =
      (parsedCompact.token![0] === 'A' ? 'B' : 'A') + parsedCompact.token!.slice(1);
    expect(
      QrSignerService.verifyParticipantQrToken(
        parsedCompact.participantId || '',
        parsedCompact.bib || '',
        tamperedSig
      )
    ).toBe(false);
    expect(
      QrSignerService.verifyParticipantQrToken(
        'otherParticipantId12',
        parsedCompact.bib || '',
        parsedCompact.token || ''
      )
    ).toBe(false);

    // Legacy JSON QR remains backward-compatible
    const parsedLegacy = parseParticipantQrPayload(payload);
    expect(parsedLegacy.isValid).toBe(true);
    expect(parsedLegacy.format).toBe('JSON_PAYLOAD');
    expect(
      QrSignerService.verifyParticipantQrToken(
        parsedLegacy.participantId || '',
        parsedLegacy.bib || '',
        parsedLegacy.token || ''
      )
    ).toBe(true);
  });
});
