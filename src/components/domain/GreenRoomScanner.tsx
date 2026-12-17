'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Camera, RefreshCw, Upload, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface GreenRoomScannerProps {
  onScanSuccess: (decodedText: string) => void;
  isProcessing?: boolean;
  isPaused?: boolean;
}

interface Html5QrcodeInstance {
  isScanning: boolean;
  start: (
    cameraConfig: string | MediaTrackConstraints,
    configuration: {
      fps: number;
      qrbox: number | { width: number; height: number } | ((w: number, h: number) => { width: number; height: number });
      aspectRatio?: number;
      disableFlip?: boolean;
    },
    onSuccess: (decodedText: string) => void,
    onError: () => void
  ) => Promise<unknown>;
  stop: () => Promise<void>;
  clear?: () => void;
  scanFile: (file: File, showImage?: boolean) => Promise<string>;
}

interface NativeBarcodeDetector {
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
}

async function decodeQrWithBarcodeDetector(file: File): Promise<string> {
  const DetectorCtor = (globalThis as { BarcodeDetector?: new (opts: { formats: string[] }) => NativeBarcodeDetector }).BarcodeDetector;
  if (!DetectorCtor || typeof createImageBitmap !== 'function') return '';
  const bitmap = await createImageBitmap(file);
  try {
    const detector = new DetectorCtor({ formats: ['qr_code'] });
    const barcodes = await detector.detect(bitmap);
    return barcodes.find(item => typeof item.rawValue === 'string' && item.rawValue.trim())?.rawValue?.trim() || '';
  } finally {
    bitmap.close();
  }
}

export const GreenRoomScanner: React.FC<GreenRoomScannerProps> = ({
  onScanSuccess,
  isProcessing = false,
  isPaused = false
}) => {
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [successNotice, setSuccessNotice] = useState<string>('');
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');

  const scannerRef = useRef<Html5QrcodeInstance | null>(null);
  const fileScannerRef = useRef<Html5QrcodeInstance | null>(null);
  const readerElementId = 'green-room-qr-reader';
  const fileReaderElementId = 'green-room-qr-file-reader';
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastScannedTimeRef = useRef<number>(0);
  const scanLockedRef = useRef(false);
  const lockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isPausedRef = useRef(isProcessing || isPaused);
  const onScanSuccessRef = useRef(onScanSuccess);

  useEffect(() => {
    isPausedRef.current = isProcessing || isPaused;
    onScanSuccessRef.current = onScanSuccess;
  }, [isProcessing, isPaused, onScanSuccess]);

  const emitDecodedQr = (decodedText: string) => {
    scanLockedRef.current = true;
    lastScannedTimeRef.current = Date.now();
    if (lockTimerRef.current) clearTimeout(lockTimerRef.current);
    // Ensure scanner never stays locked permanently if caller returns early before setting isProcessing.
    lockTimerRef.current = setTimeout(() => {
      if (!isPausedRef.current) scanLockedRef.current = false;
    }, 2500);
    setSuccessNotice('QR Code Captured. Verifying credentials...');
    setTimeout(() => setSuccessNotice(''), 2000);
    onScanSuccessRef.current(decodedText);
  };

  const startScanner = async (desiredFacingMode = facingMode) => {
    if (isPausedRef.current) return;
    setErrorMessage('');
    if (typeof window !== 'undefined' && (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia)) {
      setCameraActive(false);
      setErrorMessage('Camera requires HTTPS or localhost. Open via localhost/HTTPS or upload a QR photo below.');
      return;
    }
    try {
      const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import('html5-qrcode');

      if (!scannerRef.current) {
        scannerRef.current = new Html5Qrcode(readerElementId, {
          formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
          useBarCodeDetectorIfSupported: true,
          verbose: false,
        }) as unknown as Html5QrcodeInstance;
      }

      const html5QrCode = scannerRef.current;

      if (html5QrCode.isScanning) {
        await html5QrCode.stop();
      }

      const scanConfig = {
        fps: 15,
        qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
          const side = Math.max(180, Math.min(320, Math.floor(Math.min(viewfinderWidth, viewfinderHeight) * 0.8)));
          return { width: side, height: side };
        },
        disableFlip: false,
      };
      const onFrameSuccess = (decodedText: string) => {
        const now = Date.now();
        // Debounce 2 seconds between scans of identical data
        if (!isPausedRef.current && !scanLockedRef.current && now - lastScannedTimeRef.current > 2000) {
          emitDecodedQr(decodedText);
        }
      };
      const onFrameIgnored = () => {
        // Frame parse error (ignored during continuous scanning)
      };

      const startWithTarget = async (target: string | MediaTrackConstraints) =>
        html5QrCode.start(target, scanConfig, onFrameSuccess, onFrameIgnored);

      let started = false;
      let lastErr: unknown = null;
      const oppositeMode = desiredFacingMode === 'environment' ? 'user' : 'environment';

      for (const candidate of [
        { facingMode: desiredFacingMode },
        { facingMode: oppositeMode },
      ] as MediaTrackConstraints[]) {
        try {
          await startWithTarget(candidate);
          started = true;
          break;
        } catch (attemptErr) {
          lastErr = attemptErr;
          if (html5QrCode.isScanning) {
            await html5QrCode.stop().catch(() => {});
          }
        }
      }

      if (!started) {
        const cameras = await Html5Qrcode.getCameras().catch(() => []);
        if (cameras.length > 0) {
          const preferredCamera =
            cameras.find(cam =>
              desiredFacingMode === 'environment'
                ? /back|rear|environment/i.test(cam.label || '')
                : /front|user|face|webcam|integrated/i.test(cam.label || '')
            ) || cameras[0];
          try {
            await startWithTarget(preferredCamera.id);
            started = true;
          } catch (deviceErr) {
            lastErr = deviceErr;
          }
        }
      }

      if (!started) {
        throw lastErr || new Error('Camera unavailable.');
      }

      setCameraActive(true);
    } catch (err: unknown) {
      console.warn('[GreenRoomScanner] Camera start error:', err);
      setCameraActive(false);
      const msg = err instanceof Error ? err.message : String(err || '');
      if (msg.includes('NotAllowedError') || msg.includes('Permission denied')) {
        setErrorMessage('Camera access denied. Please enable camera permissions in your browser settings.');
      } else if (msg.includes('NotFoundError') || msg.includes('DevicesNotFoundError')) {
        setErrorMessage('No camera device detected on this system. You can upload a QR image below.');
      } else if (msg.includes('NotReadableError') || msg.includes('TrackStartError')) {
        setErrorMessage('Camera is busy in another tab or application. Close other camera apps and retry, or upload a QR image below.');
      } else {
        setErrorMessage('Could not open camera stream. Check browser camera permission or upload a QR photo below.');
      }
    }
  };

  const stopScanner = async () => {
    if (scannerRef.current && scannerRef.current.isScanning) {
      try {
        await scannerRef.current.stop();
      } catch (e) {
        console.warn('[GreenRoomScanner] Error stopping scanner:', e);
      }
    }
    setCameraActive(false);
  };

  const toggleFacingMode = async () => {
    const newMode = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(newMode);
    if (cameraActive) {
      await stopScanner();
      await startScanner(newMode);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || isPausedRef.current || scanLockedRef.current) return;

    setErrorMessage('');
    try {
      let decodedText = '';
      try {
        const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import('html5-qrcode');
        const tempScanner =
          fileScannerRef.current ||
          (new Html5Qrcode(fileReaderElementId, {
            formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
            useBarCodeDetectorIfSupported: true,
            verbose: false,
          }) as unknown as Html5QrcodeInstance);
        fileScannerRef.current = tempScanner;
        decodedText = await tempScanner.scanFile(file, false);
      } catch {
        // Fallback to native BarcodeDetector when available (often succeeds on full Digital ID card PNGs)
        decodedText = await decodeQrWithBarcodeDetector(file).catch(() => '');
      }

      if (decodedText) {
        emitDecodedQr(decodedText);
      } else {
        setErrorMessage('Could not find a valid QR code in this image. Please upload the Digital ID PNG or a clear cropped QR photo.');
      }
    } catch (err: unknown) {
      console.warn('[GreenRoomScanner] File scan error:', err);
      setErrorMessage('Could not find a valid QR code in this image. Please ensure the QR is clear and well-lit.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  useEffect(() => {
    if (!isPausedRef.current) scanLockedRef.current = false;
  }, [isProcessing, isPaused]);

  useEffect(() => {
    return () => {
      if (lockTimerRef.current) clearTimeout(lockTimerRef.current);
      if (scannerRef.current && scannerRef.current.isScanning) {
        scannerRef.current.stop().catch(() => {}).finally(() => {
          scannerRef.current = null;
        });
      }
      fileScannerRef.current = null;
    };
  }, []);

  return (
    <div className="bg-white rounded-2xl border border-[#E1E7EF] p-5 shadow-xs flex flex-col items-center">
      <div className="w-full flex items-center justify-between pb-3 border-b border-[#E1E7EF] mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center">
            <Camera className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#111111]">Green Room Camera Scanner</h3>
            <p className="text-[11px] text-[#526070]">Scan Participant Digital ID Card or Accreditation Badge</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {cameraActive && (
            <Button
              variant="outline"
              size="sm"
              onClick={toggleFacingMode}
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
              title="Flip Camera (Front/Back)"
            >
              Flip
            </Button>
          )}

          <Button
            variant={cameraActive ? 'destructive' : 'primary'}
            size="sm"
            onClick={cameraActive ? stopScanner : () => startScanner()}
            disabled={isProcessing || isPaused}
            leftIcon={<Camera className="w-3.5 h-3.5" />}
          >
            {cameraActive ? 'Stop Camera' : 'Start Camera'}
          </Button>
        </div>
      </div>

      {/* Viewfinder Area */}
      <div className="w-full max-w-[340px] aspect-square relative rounded-xl overflow-hidden bg-neutral-900 border-2 border-dashed border-[#CBD5E1] flex items-center justify-center shadow-inner">
        <div id={readerElementId} className="w-full h-full object-cover" />
        <div id={fileReaderElementId} className="hidden" aria-hidden="true" />

        {!cameraActive && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-neutral-900/90 text-white z-10">
            <Camera className="w-12 h-12 text-neutral-400 mb-3 animate-pulse" />
            <h4 className="text-sm font-bold">Camera is Inactive</h4>
            <p className="text-xs text-neutral-400 mt-1 max-w-[240px]">
              Click &quot;Start Camera&quot; to scan badges or upload a QR image badge below.
            </p>
            <Button
              variant="primary"
              size="sm"
              className="mt-4 bg-[#2563EB] hover:bg-blue-700"
              onClick={() => startScanner()}
              disabled={isProcessing || isPaused}
            >
              Enable Scanner
            </Button>
          </div>
        )}

        {isProcessing && (
          <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center z-20 text-white animate-fade-in">
            <div className="w-8 h-8 border-3 border-white border-t-transparent rounded-full animate-spin mb-2" />
            <span className="text-xs font-bold tracking-wide">Verifying Eligibility...</span>
          </div>
        )}

        {successNotice && (
          <div className="absolute top-3 left-3 right-3 bg-emerald-600 text-white text-xs font-bold py-1.5 px-3 rounded-lg shadow-md flex items-center gap-2 justify-center z-20 animate-fade-in">
            <CheckCircle2 className="w-4 h-4" />
            {successNotice}
          </div>
        )}
      </div>

      {errorMessage && (
        <div role="alert" className="w-full mt-3 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* File Upload Alternative */}
      <div className="w-full mt-4 pt-3 border-t border-[#E1E7EF] flex items-center justify-between">
        <span className="text-[11px] text-[#526070]">No camera? Upload QR snapshot:</span>
        <label className="cursor-pointer">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileUpload}
            disabled={isProcessing || isPaused}
          />
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-[#2563EB] bg-blue-50 hover:bg-blue-100 rounded-lg border border-blue-200 transition-colors">
            <Upload className="w-3.5 h-3.5" />
            Upload Image
          </span>
        </label>
      </div>
    </div>
  );
};
