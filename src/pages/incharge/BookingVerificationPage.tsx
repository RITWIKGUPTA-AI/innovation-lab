import React, { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  Search,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  X,
  ChevronRight,
  QrCode,
  Camera,
  Upload,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { InChargeLayout } from '../../components/layouts/InChargeLayout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useLab } from '../../context/LabContext';

export const BookingVerificationPage: React.FC = () => {
  const { bookings, updateBookingStatus, showToast } = useLab();

  const [lookup, setLookup] = useState('IL-2026-4819');
  const [feedback, setFeedback] = useState<string | null>(null);

  // Camera QR Scanner state
  const [scannerOpen, setScannerOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const handleDecodedCode = useCallback(
    (raw: string) => {
      const cleaned = raw.trim().toUpperCase();
      if (!cleaned) return;
      stopCamera();
      setScannerOpen(false);
      setLookup(cleaned);
      setFeedback(null);
      showToast('QR pass scanned', 'info', `Loaded reference ${cleaned}`);
    },
    [stopCamera, showToast]
  );

  const startCamera = useCallback(async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Camera access is unavailable in this browser. Upload a QR pass image instead.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setCameraActive(true);

        const scanFrame = () => {
          const video = videoRef.current;
          const canvas = canvasRef.current;
          if (!video || !canvas || !streamRef.current) return;

          if (video.readyState === video.HAVE_ENOUGH_DATA) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const decoded = jsQR(imgData.data, imgData.width, imgData.height, {
                inversionAttempts: 'dontInvert',
              });
              if (decoded?.data) {
                handleDecodedCode(decoded.data);
                return;
              }
            }
          }
          rafRef.current = window.requestAnimationFrame(scanFrame);
        };

        rafRef.current = window.requestAnimationFrame(scanFrame);
      }
    } catch {
      setCameraError(
        'Could not start camera (permission denied or no camera attached). You can upload a QR image file below.'
      );
      stopCamera();
    }
  }, [handleDecodedCode, stopCamera]);

  useEffect(() => {
    if (scannerOpen) {
      startCamera();
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [scannerOpen, startCamera, stopCamera]);

  const handleUploadQrImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imgData.data, imgData.width, imgData.height);
        if (decoded?.data) {
          handleDecodedCode(decoded.data);
        } else {
          setCameraError(
            'No valid QR code detected in that image. Try a clearer pass screenshot.'
          );
          showToast('QR not detected', 'error', 'No readable QR code found in image.');
        }
      };
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
  };

  const normalized = lookup.trim().toUpperCase();
  const matchedBooking = bookings.find(
    (b) =>
      b.refCode.toUpperCase() === normalized ||
      b.studentRoll.toUpperCase() === normalized
  );

  const quickArrivals = bookings.filter(
    (b) => b.status === 'Booked' || b.status === 'Manual Pending'
  );

  const handleVerifyCheckIn = () => {
    if (!matchedBooking) return;
    updateBookingStatus(matchedBooking.id, 'Checked-in', 'Verification Desk');
    setFeedback(
      `Verified & checked in ${matchedBooking.studentName} (${matchedBooking.refCode}) to Seat ${matchedBooking.seatNumber}.`
    );
  };

  return (
    <InChargeLayout
      title="Booking Verification"
      subtitle="Scan student QR passes or enter reference numbers to confirm seat eligibility"
      actions={
        <button
          type="button"
          onClick={() => setScannerOpen((open) => !open)}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            scannerOpen
              ? 'bg-teal-600 hover:bg-teal-700 text-white'
              : 'bg-[#091426] hover:bg-[#132544] text-white'
          }`}
        >
          <QrCode className="w-4 h-4 text-teal-300" />
          <span>{scannerOpen ? 'Close QR Scanner' : 'Scan QR Pass'}</span>
        </button>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Lookup & Verification Card */}
        <div className="lg:col-span-7 space-y-4">
          <AnimatePresence initial={false}>
            {scannerOpen && (
              <motion.section
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden"
              >
                <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#091426]">
                    <Camera className="w-4 h-4 text-teal-600" />
                    <span>Live QR Pass Scanner</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleUploadQrImage}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-50 text-[11px] font-semibold text-[#091426]"
                    >
                      <Upload className="w-3 h-3 text-teal-600" />
                      <span>Upload QR Image</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setScannerOpen(false)}
                      aria-label="Close scanner"
                      className="p-1 rounded-md text-slate-400 hover:text-[#091426] hover:bg-slate-100"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="p-5 bg-[#091426] relative flex flex-col items-center justify-center min-h-[240px]">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className={`w-full max-h-64 rounded-lg object-cover ${
                      cameraActive ? 'block' : 'hidden'
                    }`}
                  />
                  <canvas ref={canvasRef} className="hidden" />

                  {cameraActive && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <div className="w-44 h-44 border-2 border-teal-400/90 rounded-xl shadow-[0_0_0_9999px_rgba(9,20,38,0.45)]" />
                    </div>
                  )}

                  {!cameraActive && !cameraError && (
                    <p className="text-xs text-slate-300">Starting camera viewfinder...</p>
                  )}

                  {cameraError && (
                    <div className="max-w-sm text-center space-y-3 py-4">
                      <AlertTriangle className="w-6 h-6 text-amber-400 mx-auto" />
                      <p className="text-xs text-slate-200 leading-relaxed">
                        {cameraError}
                      </p>
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={startCamera}
                          className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold"
                        >
                          Retry Camera
                        </button>
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>Upload QR PNG</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="px-5 py-2.5 bg-slate-50 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between gap-2">
                  <span>Point camera at a student&apos;s InnoLab confirmation QR code</span>
                  <span className="text-slate-400 whitespace-nowrap">Auto-detect active</span>
                </div>
              </motion.section>
            )}
          </AnimatePresence>

          <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <label
              htmlFor="verify-lookup"
              className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2"
            >
              Scan or Enter Booking Reference / Roll Number
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="verify-lookup"
                type="text"
                value={lookup}
                onChange={(e) => {
                  setLookup(e.target.value);
                  setFeedback(null);
                }}
                placeholder="e.g., IL-2026-4819 or ME21B042"
                className="w-full pl-10 pr-10 py-3 rounded-lg border-2 border-[#091426] text-sm font-mono uppercase text-[#091426] placeholder:normal-case placeholder:text-slate-400 focus:outline-none focus:border-teal-600 transition-colors"
              />
              {lookup && (
                <button
                  type="button"
                  onClick={() => {
                    setLookup('');
                    setFeedback(null);
                  }}
                  aria-label="Clear lookup"
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded text-slate-400 hover:text-[#091426] hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <AnimatePresence mode="wait">
              {feedback && (
                <motion.div
                  key={feedback}
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18 }}
                  className="mt-4 p-3.5 rounded-lg bg-teal-50 border border-teal-200 text-xs font-semibold text-teal-900 flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
                  <span>{feedback}</span>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence mode="wait">
              {matchedBooking ? (
                <motion.div
                  key={matchedBooking.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18 }}
                  className="mt-6 pt-6 border-t border-slate-100 space-y-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-11 h-11 rounded-lg bg-[#091426] text-white text-sm font-bold flex items-center justify-center shrink-0">
                        {matchedBooking.studentName
                          .split(' ')
                          .map((n) => n[0])
                          .join('')
                          .slice(0, 2)
                          .toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-base font-bold text-[#091426] truncate">
                          {matchedBooking.studentName}
                        </h2>
                        <p className="text-xs font-mono text-slate-500 truncate mt-0.5">
                          {matchedBooking.studentRoll} · Ref {matchedBooking.refCode}
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={matchedBooking.status} />
                  </div>

                  <dl className="grid grid-cols-2 gap-x-6 gap-y-4 pt-5 border-t border-slate-100 text-xs">
                    <div>
                      <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Assigned Bay
                      </dt>
                      <dd className="font-bold text-[#091426] mt-1 text-sm">
                        {matchedBooking.sectionName}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Seat Number
                      </dt>
                      <dd className="font-mono font-bold text-[#091426] mt-1 text-sm tabular-nums">
                        {matchedBooking.seatNumber}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Date
                      </dt>
                      <dd className="font-mono font-semibold text-[#091426] mt-1 tabular-nums">
                        {matchedBooking.displayDate}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Time Slot
                      </dt>
                      <dd className="font-mono font-semibold text-[#091426] mt-1 tabular-nums">
                        {matchedBooking.slotLabel}
                      </dd>
                    </div>
                    <div className="col-span-2 pt-3 border-t border-slate-100">
                      <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Declared Purpose
                      </dt>
                      <dd className="font-medium text-[#091426] mt-1 break-words">
                        {matchedBooking.reason}
                      </dd>
                    </div>
                    {matchedBooking.requestedEquipment &&
                      matchedBooking.requestedEquipment.length > 0 && (
                        <div className="col-span-2 pt-3 border-t border-slate-100">
                          <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                            Requested Equipment
                          </dt>
                          <dd className="font-medium text-teal-800 mt-1">
                            {matchedBooking.requestedEquipment.join(' · ')}
                          </dd>
                        </div>
                      )}
                    {matchedBooking.teammates && (
                      <div className="col-span-2 pt-3 border-t border-slate-100">
                        <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          Teammates
                        </dt>
                        <dd className="font-mono font-medium text-[#091426] mt-1">
                          {matchedBooking.teammates.toUpperCase()}
                        </dd>
                      </div>
                    )}
                  </dl>

                  {matchedBooking.status === 'Booked' ||
                  matchedBooking.status === 'Manual Pending' ? (
                    <div className="pt-2 flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={handleVerifyCheckIn}
                        className="flex-1 py-2.5 px-4 rounded-lg bg-[#091426] hover:bg-[#132544] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                      >
                        <ShieldCheck className="w-4 h-4 text-teal-400" />
                        <span>Verify ID & Check In</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          updateBookingStatus(matchedBooking.id, 'No-show');
                          setFeedback(
                            `Marked ${matchedBooking.refCode} as No-show.`
                          );
                        }}
                        className="py-2.5 px-4 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>Mark No-show</span>
                      </button>
                    </div>
                  ) : (
                    <div className="pt-4 border-t border-slate-100 text-xs text-slate-600">
                      Current status is{' '}
                      <strong className="text-[#091426]">
                        {matchedBooking.status}
                      </strong>
                      {matchedBooking.checkedInAt
                        ? ` · ${matchedBooking.checkedInAt} via ${matchedBooking.checkInMethod}`
                        : '.'}
                    </div>
                  )}
                </motion.div>
              ) : (
                <motion.div
                  key="no-match"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className="mt-6 pt-8 pb-4 border-t border-slate-100 text-center"
                >
                  <AlertTriangle className="w-6 h-6 text-amber-500 mx-auto" />
                  <p className="text-sm font-bold text-[#091426] mt-2">
                    No Matching Pass Found
                  </p>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                    Check the Reference ID or Roll Number, scan a QR pass, or select an
                    expected arrival from the right panel.
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Right Panel: Expected Arrivals Quick-Select */}
        <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#091426]">Expected Arrivals</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Select a reservation to load at the verification desk
              </p>
            </div>
            <span className="font-mono text-xs font-bold text-[#091426] tabular-nums">
              {quickArrivals.length}
            </span>
          </div>

          {quickArrivals.length === 0 ? (
            <div className="px-5 py-8 text-center">
              <CheckCircle2 className="w-6 h-6 text-teal-600 mx-auto" />
              <p className="text-xs font-semibold text-[#091426] mt-2">
                All expected arrivals checked in
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {quickArrivals.map((bk) => {
                const isSelected = matchedBooking?.id === bk.id;
                return (
                  <button
                    key={bk.id}
                    type="button"
                    onClick={() => {
                      setLookup(bk.refCode);
                      setFeedback(null);
                    }}
                    className={`w-full text-left px-5 py-3.5 transition-colors flex items-center justify-between gap-3 ${
                      isSelected ? 'bg-teal-50/60' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#091426] truncate">
                        {bk.studentName}{' '}
                        <span className="font-mono font-normal text-slate-500">
                          · {bk.studentRoll}
                        </span>
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 mt-0.5 truncate tabular-nums">
                        {bk.refCode} · {bk.sectionName} · {bk.seatNumber}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <StatusBadge status={bk.status} />
                      <ChevronRight
                        className={`w-3.5 h-3.5 transition-transform ${
                          isSelected
                            ? 'text-teal-700 translate-x-0.5'
                            : 'text-slate-300'
                        }`}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </aside>
      </div>
    </InChargeLayout>
  );
};
