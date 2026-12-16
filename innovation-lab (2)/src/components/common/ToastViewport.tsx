import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useLab } from '../../context/LabContext';

export const ToastViewport: React.FC = () => {
  const { toasts, dismissToast } = useLab();

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="no-print fixed bottom-18 lg:bottom-5 right-4 sm:right-5 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const isSuccess = toast.variant === 'success';
          const isError = toast.variant === 'error';
          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.18 }}
              className={`pointer-events-auto rounded-xl border px-3.5 py-3 shadow-lg flex items-start gap-2.5 text-xs ${
                isSuccess
                  ? 'bg-[#091426] border-slate-700 text-white'
                  : isError
                  ? 'bg-red-950 border-red-800 text-red-50'
                  : 'bg-white border-slate-200 text-[#091426]'
              }`}
            >
              {isSuccess ? (
                <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
              ) : isError ? (
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              ) : (
                <Info className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
              )}
              <div className="flex-1 min-w-0">
                <p className="font-semibold leading-snug">{toast.title}</p>
                {toast.description && (
                  <p
                    className={`mt-0.5 leading-snug ${
                      isSuccess
                        ? 'text-slate-300'
                        : isError
                        ? 'text-red-200'
                        : 'text-slate-500'
                    }`}
                  >
                    {toast.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className={`p-0.5 rounded transition-colors shrink-0 ${
                  isSuccess || isError
                    ? 'text-slate-400 hover:text-white'
                    : 'text-slate-400 hover:text-[#091426]'
                }`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
