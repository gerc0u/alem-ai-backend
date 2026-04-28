import { useEffect } from 'react'
import MaterialSymbol from './MaterialSymbol'

type AppToastVariant = 'success' | 'error' | 'info' | 'warning'

interface AppToastProps {
  message: string
  variant?: AppToastVariant
  onClose?: () => void
  autoCloseMs?: number
  floating?: boolean
}

const tone = {
  success: {
    wrapper: 'border-[#D7EBDD] bg-[#F0FAF3] text-[#0A8F5C]',
    iconWrap: 'bg-[#E2F7EA]',
    icon: 'check_circle',
    iconColor: '#0A8F5C',
    closeAfterMs: 2400,
  },
  error: {
    wrapper: 'border-[#F4C8C8] bg-[#FFF6F6] text-[#C53030]',
    iconWrap: 'bg-[#FDEBEC]',
    icon: 'error',
    iconColor: '#C53030',
    closeAfterMs: 5200,
  },
  warning: {
    wrapper: 'border-[#F6DEB8] bg-[#FFF8EC] text-[#B7791F]',
    iconWrap: 'bg-[#FFF1D6]',
    icon: 'warning',
    iconColor: '#B7791F',
    closeAfterMs: 5600,
  },
  info: {
    wrapper: 'border-[#D8E9FB] bg-[#EBF4FE] text-[#1E88E5]',
    iconWrap: 'bg-[#DCEEFF]',
    icon: 'info',
    iconColor: '#1E88E5',
    closeAfterMs: 3200,
  },
} as const

export default function AppToast({ message, variant = 'info', onClose, autoCloseMs, floating = true }: AppToastProps) {
  const styles = tone[variant]

  useEffect(() => {
    if (!onClose) return

    const timeout = window.setTimeout(() => {
      onClose()
    }, autoCloseMs ?? styles.closeAfterMs)

    return () => {
      window.clearTimeout(timeout)
    }
  }, [autoCloseMs, onClose, styles.closeAfterMs])

  return (
    <div className={`${floating ? 'fixed right-4 top-16 z-[9999] w-[min(460px,calc(100vw-2rem))]' : 'w-full'} flex items-start gap-3 rounded-xl border px-3 py-2.5 shadow-[0_10px_28px_rgba(10,22,40,0.16)] ${styles.wrapper}`}>
      <span className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${styles.iconWrap}`}>
        <MaterialSymbol name={styles.icon} size={14} color={styles.iconColor} />
      </span>
      <p className="flex-1 text-sm font-semibold leading-5">{message}</p>
      {onClose ? (
        <button
          type="button"
          aria-label="Закрыть уведомление"
          onClick={onClose}
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md transition hover:bg-black/5"
        >
          <MaterialSymbol name="close" size={14} color="currentColor" />
        </button>
      ) : null}
    </div>
  )
}
