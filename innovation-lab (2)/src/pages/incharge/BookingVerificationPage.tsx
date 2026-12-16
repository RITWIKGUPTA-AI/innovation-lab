import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  Search,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  LogOut,
  X,
  ChevronRight,
  QrCode,
  Camera,
  Upload,
  Loader2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { InChargeLayout } from '../../components/layouts/InChargeLayout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useLab } from '../../context/LabContext';

export const BookingVerificationPage: React.FC = () => {
  const {
    students,
    bookings,
    openVisits,
    checkIn,
    checkOutByLogId,
    saving,
    showToast,
  } = useLab();

  const [lookup, setLookup] = useState('');
  const [purposeInput, setPurposeInput] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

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
      const cleaned = raw.trim();
      if (!cleaned) return;
      stopCamera();
      setScannerOpen(false);
      setLookup(cleaned);
      setFeedback(null);
      showToast('QR pass scanned', 'info', 'Loaded scanned identifier.');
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
      void startCamera();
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

  // Match either an attendance_log (by UUID or short ref) or a student (by email, phone, name, UUID)
  const { matchedStudent, matchedLog } = useMemo(() => {
    const q = lookup.trim().toLowerCase();
    if (!q) return { matchedStudent: null, matchedLog: null };

    const logMatch = bookings.find(
      (b) => b.id.toLowerCase() === q || b.refCode.toLowerCase() === q
    );
    if (logMatch) {
      const stu = students.find((s) => s.id === logMatch.studentId) || null;
      return { matchedStudent: stu, matchedLog: logMatch };
    }

    const stuMatch =
      students.find(
        (s) =>
          s.email.toLowerCase() === q ||
          s.phone.toLowerCase() === q ||
          s.id.toLowerCase() === q
      ) ||
      students.find(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.email.toLowerCase().includes(q) ||
          s.phone.toLowerCase().includes(q)
      ) ||
      null;

    if (!stuMatch) return { matchedStudent: null, matchedLog: null };

    const studentOpenLog =
      bookings.find((b) => b.studentId === stuMatch.id && b.status === 'Checked-in') ||
      bookings.find((b) => b.studentId === stuMatch.id) ||
      null;

    return { matchedStudent: stuMatch, matchedLog: studentOpenLog };
  }, [lookup, bookings, students]);

  const activeOpenLog = useMemo(() => {
    if (!matchedStudent) return matchedLog?.status === 'Checked-in' ? matchedLog : null;
    return (
      bookings.find(
        (b) => b.studentId === matchedStudent.id && b.status === 'Checked-in'
      ) || null
    );
  }, [matchedStudent, matchedLog, bookings]);

  const handleCheckOut = async () => {
    setFeedback(null);
    if (!activeOpenLog) {
      setFeedback({ ok: false, text: 'No open visit found to check out.' });
      return;
    }
    const res = await checkOutByLogId(activeOpenLog.id);
    if (!res.ok) {
      setFeedback({ ok: false, text: res.error || 'Could not record check-out.' });
      return;
    }
    setFeedback({
      ok: true,
      text: `Checked out ${activeOpenLog.studentName} on the same attendance row.`,
    });
  };

  const handleCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!matchedStudent) return;
    if (activeOpenLog) {
      setFeedback({
        ok: false,
        text: `${matchedStudent.name} already has an open visit. Check out first.`,
      });
      return;
    }
    if (purposeInput.trim().length < 3) {
      setFeedback({ ok: false, text: 'Please enter a purpose of visit (at least 3 chars).' });
      return;
    }
    const res = await checkIn({
      studentId: matchedStudent.id,
      purpose: purposeInput.trim(),
    });
    if (!res.ok) {
      setFeedback({ ok: false, text: res.error || 'Could not record check-in.' });
      return;
    }
    setPurposeInput('');
    setFeedback({
      ok: true,
      text: `Checked in ${matchedStudent.name}. Timestamp set by database.`,
    });
  };

  return (
    <InChargeLayout
      title="Scan & Verify Desk"
      subtitle="Scan student QR passes or look up by name, email, phone, or log reference"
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
                    <p className="text-xs text-slate-300">Starting camera viewfinder…</p>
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
                          onClick={() => void startCamera()}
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
              </motion.section>
            )}
          </AnimatePresence>

          <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <label
              htmlFor="verify-lookup"
              className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2"
            >
              Scan QR or Search Student / Log Reference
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
                placeholder="Enter name, email, phone, LOG-XXXXXX, or UUID..."
                className="w-full pl-10 pr-10 py-3 rounded-lg border-2 border-[#091426] text-sm text-[#091426] placeholder:text-slate-400 focus:outline-none focus:border-teal-600 transition-colors"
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

            {feedback && (
              <div
                role="alert"
                className={`mt-4 p-3.5 rounded-lg border text-xs font-semibold flex items-center gap-2 ${
                  feedback.ok
                    ? 'bg-teal-50 border-teal-200 text-teal-900'
                    : 'bg-red-50 border-red-200 text-red-700'
                }`}
              >
                {feedback.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}

            {matchedStudent ? (
              <div className="mt-6 pt-6 border-t border-slate-100 space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-lg bg-[#091426] text-teal-300 text-sm font-bold flex items-center justify-center shrink-0">
                      {matchedStudent.initials}
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base font-bold text-[#091426] truncate">
                        {matchedStudent.name}
                      </h2>
                      <p className="text-xs font-mono text-slate-500 truncate mt-0.5">
                        {matchedStudent.email} · {matchedStudent.phone}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={activeOpenLog ? 'Checked-in' : 'Idle'} />
                </div>

                {activeOpenLog ? (
                  <div className="space-y-4">
                    <dl className="grid grid-cols-2 gap-x-6 gap-y-3 pt-4 border-t border-slate-100 text-xs">
                      <div>
                        <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          Reference
                        </dt>
                        <dd className="font-mono font-bold text-[#091426] mt-1">
                          {activeOpenLog.refCode}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          Check-in (IST)
                        </dt>
                        <dd className="font-mono font-bold text-emerald-700 mt-1">
                          {activeOpenLog.checkInIst} IST ({activeOpenLog.durationLabel})
                        </dd>
                      </div>
                      <div className="col-span-2 pt-2 border-t border-slate-100">
                        <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          Purpose of Visit
                        </dt>
                        <dd className="font-medium text-[#091426] mt-1 break-words">
                          {activeOpenLog.purpose}
                        </dd>
                      </div>
                    </dl>

                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleCheckOut()}
                      className="w-full py-2.5 px-4 rounded-lg bg-[#E1524B] hover:bg-[#c8413a] disabled:bg-slate-300 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                    >
                      {saving ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Saving Check-Out…</span>
                        </>
                      ) : (
                        <>
                          <LogOut className="w-4 h-4" />
                          <span>Check Out Open Visit</span>
                        </>
                      )}
                    </button>
                  </div>
                ) : (
                  <form
                    onSubmit={handleCheckIn}
                    className="pt-4 border-t border-slate-100 space-y-3"
                  >
                    <p className="text-xs text-slate-500">
                      No open visit right now ({matchedStudent.totalBookings} total visits
                      recorded). Enter a purpose to check in:
                    </p>
                    <textarea
                      rows={2}
                      maxLength={250}
                      value={purposeInput}
                      onChange={(e) => setPurposeInput(e.target.value)}
                      disabled={saving}
                      placeholder="Purpose of visit..."
                      required
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-[#091426] focus:outline-none focus:border-teal-600"
                    />
                    <button
                      type="submit"
                      disabled={saving || purposeInput.trim().length < 3}
                      className="w-full py-2.5 px-4 rounded-lg bg-[#091426] hover:bg-[#132544] disabled:bg-slate-300 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                    >
                      {saving ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Checking In…</span>
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="w-4 h-4 text-teal-400" />
                          <span>Verify &amp; Check In Student</span>
                        </>
                      )}
                    </button>
                  </form>
                )}
              </div>
            ) : lookup.trim() ? (
              <div className="mt-6 pt-8 pb-4 border-t border-slate-100 text-center">
                <AlertTriangle className="w-6 h-6 text-amber-500 mx-auto" />
                <p className="text-sm font-bold text-[#091426] mt-2">
                  No Matching Student or Log Found
                </p>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  Check the spelling, phone number, email, or log reference, or pick an
                  open visit on the right.
                </p>
              </div>
            ) : (
              <div className="mt-6 pt-6 pb-2 border-t border-slate-100 text-center text-xs text-slate-500">
                Type a student name, email, phone, or scan a pass QR code to verify status.
              </div>
            )}
          </div>
        </div>

        {/* Right Panel: Currently Checked-In Quick-Select */}
        <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#091426]">Currently Inside Lab</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Click any open visit to load for verification or check-out
              </p>
            </div>
            <span className="font-mono text-xs font-bold text-emerald-700 tabular-nums">
              {openVisits.length}
            </span>
          </div>

          {openVisits.length === 0 ? (
            <div className="px-5 py-8 text-center">
              <CheckCircle2 className="w-6 h-6 text-teal-600 mx-auto" />
              <p className="text-xs font-semibold text-[#091426] mt-2">
                No open visits right now
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {openVisits.map((bk) => {
                const isSelected = activeOpenLog?.id === bk.id;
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
                        {bk.studentName}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 mt-0.5 truncate tabular-nums">
                        {bk.refCode} · In {bk.checkInIst} IST ({bk.durationLabel})
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <StatusBadge status="Checked-in" />
                      <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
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
