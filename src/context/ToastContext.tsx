import { AnimatePresence, motion } from 'framer-motion'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { useCallback, useState, type ReactNode } from 'react'
import { MOTION_SPRINGS } from '../utils/designTokens'
import { ToastContext, type ToastItem, type ToastVariant } from './toastContextDef'

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const showToast = useCallback(
    (message: string, variant: ToastVariant = 'info') => {
      const id = crypto.randomUUID()
      setToasts((prev) => [...prev.slice(-3), { id, message, variant }])
      window.setTimeout(() => {
        dismissToast(id)
      }, 3800)
    },
    [dismissToast],
  )

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-20 md:bottom-6 z-50 flex flex-col items-center gap-2 px-4"
      >
        <AnimatePresence mode="popLayout">
          {toasts.map((toast) => {
            const Icon =
              toast.variant === 'success'
                ? CheckCircle2
                : toast.variant === 'error'
                  ? AlertCircle
                  : Info
            const accentClass =
              toast.variant === 'success'
                ? 'text-live'
                : toast.variant === 'error'
                  ? 'text-error'
                  : 'text-amber'

            return (
              <motion.div
                key={toast.id}
                layout
                initial={{ opacity: 0, y: 18, scale: 0.92 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.94 }}
                transition={MOTION_SPRINGS.studioCard}
                className="pointer-events-auto flex items-center gap-2.5 rounded-full studio-card-elevated px-4 py-2.5 shadow-xl max-w-md gpu-layer"
              >
                <Icon className={`h-4 w-4 shrink-0 ${accentClass}`} />
                <span className="text-xs sm:text-sm font-medium text-text-primary">
                  {toast.message}
                </span>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="Dismiss notification"
                  className="ml-1 text-text-muted hover:text-text-primary cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}

