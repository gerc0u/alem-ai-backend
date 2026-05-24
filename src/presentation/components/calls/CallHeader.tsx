import { Minimize2, Users } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import ConnectionStatus from './ConnectionStatus'

interface CallHeaderProps {
  title: string
  subtitle: string
  participantCount: number
  connectionTone: 'connected' | 'connecting' | 'reconnecting' | 'disconnected' | 'error'
  connectionLabel: string
  isRecording?: boolean
  isMinimized?: boolean
  startedAt?: string
  isScreenShareEnabled?: boolean
  onOpenParticipants: () => void
  onMinimize: () => void
}

const formatDuration = (totalSeconds: number): string => {
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60

  if (hours > 0) {
    return [hours, minutes, seconds].map((v) => String(v).padStart(2, '0')).join(':')
  }
  return [minutes, seconds].map((v) => String(v).padStart(2, '0')).join(':')
}

export default function CallHeader({
  title,
  subtitle,
  participantCount,
  connectionTone,
  connectionLabel,
  isRecording = false,
  isMinimized = false,
  startedAt,
  isScreenShareEnabled = false,
  onOpenParticipants,
  onMinimize,
}: CallHeaderProps) {
  const startedAtTime = useMemo(
    () => (startedAt ? new Date(startedAt).getTime() : Number.NaN),
    [startedAt],
  )
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (Number.isNaN(startedAtTime)) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [startedAtTime])

  const durationSeconds = Number.isNaN(startedAtTime)
    ? 0
    : Math.max(0, Math.floor((now - startedAtTime) / 1000))

  return (
    <>
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          zIndex: 30,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          padding: isMinimized ? '10px 12px' : '0 16px',
          height: isMinimized ? 'auto' : 64,
          // Google Meet top bar: dark semi-transparent
          background: 'rgba(32,33,36,0.85)',
          borderBottom: '1px solid rgba(255,255,255,0.07)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
        }}
      >
        {/* LEFT — meeting title + subtitle */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            minWidth: 0,
            flex: '1 1 auto',
            gap: 1,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              minWidth: 0,
            }}
          >
            {isScreenShareEnabled && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  borderRadius: 6,
                  padding: '2px 7px',
                  background: 'rgba(26,115,232,0.18)',
                  color: '#8AB4F8',
                  fontSize: 11,
                  fontWeight: 600,
                  flexShrink: 0,
                }}
              >
                📺 Показ экрана
              </span>
            )}
            <span
              style={{
                color: '#E8EAED',
                fontSize: isMinimized ? 14 : 16,
                fontWeight: 500,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {title}
            </span>
          </div>

          {!isMinimized && subtitle ? (
            <span
              style={{
                color: '#9AA0A6',
                fontSize: 12,
                fontWeight: 400,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {subtitle}
            </span>
          ) : null}
        </div>

        {/* RIGHT — timer, REC, participants, connection, minimize */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: isMinimized ? 8 : 10,
            flexShrink: 0,
          }}
        >
          {/* Call duration timer */}
          {durationSeconds > 0 && (
            <span
              style={{
                color: '#9AA0A6',
                fontSize: 13,
                fontWeight: 500,
                fontVariantNumeric: 'tabular-nums',
                letterSpacing: '0.03em',
                minWidth: durationSeconds >= 3600 ? 64 : 44,
                textAlign: 'center',
              }}
            >
              {formatDuration(durationSeconds)}
            </span>
          )}

          {/* REC indicator */}
          {isRecording && (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                borderRadius: 6,
                padding: '4px 9px',
                background: 'rgba(234,67,53,0.16)',
                border: '1px solid rgba(234,67,53,0.3)',
              }}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: '#EA4335',
                  animation: 'meet-rec-blink 1.2s ease-in-out infinite',
                  flexShrink: 0,
                }}
              />
              <span style={{ color: '#EA4335', fontSize: 11, fontWeight: 700, letterSpacing: '0.08em' }}>
                REC
              </span>
            </div>
          )}

          {/* Participant count badge */}
          <button
            type="button"
            onClick={onOpenParticipants}
            aria-label="Участники звонка"
            title="Участники"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              borderRadius: 20,
              padding: '5px 10px',
              background: 'rgba(255,255,255,0.08)',
              border: 'none',
              color: '#E8EAED',
              fontSize: 13,
              fontWeight: 500,
              cursor: 'pointer',
              transition: 'background 0.15s ease',
              flexShrink: 0,
            }}
            onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.14)' }}
            onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.08)' }}
          >
            <Users size={14} />
            <span>{participantCount}</span>
          </button>

          {/* Connection status */}
          <ConnectionStatus
            tone={connectionTone}
            label={connectionLabel}
            compact={isMinimized}
          />

          {/* Minimize button (full mode only) */}
          {!isMinimized && (
            <button
              type="button"
              onClick={onMinimize}
              aria-label="Свернуть звонок"
              title="Свернуть"
              style={{
                width: 36,
                height: 36,
                borderRadius: '50%',
                border: 'none',
                background: 'rgba(255,255,255,0.08)',
                color: '#E8EAED',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                flexShrink: 0,
                transition: 'background 0.15s ease',
              }}
              onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.14)' }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.08)' }}
            >
              <Minimize2 size={16} />
            </button>
          )}
        </div>
      </div>

      <style>{`
        @keyframes meet-rec-blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
      `}</style>
    </>
  )
}
