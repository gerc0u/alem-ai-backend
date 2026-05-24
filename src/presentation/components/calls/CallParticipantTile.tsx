import { useEffect, useMemo, useRef } from 'react'
import { MicOff, MonitorUp } from 'lucide-react'
import type { LiveKitCallParticipant } from '../../calls/types'
import EmptyCameraState from './EmptyCameraState'

interface CallParticipantTileProps {
  participant: LiveKitCallParticipant
  accentColor: string
  isCompact?: boolean
}

const getInitials = (name: string): string => {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)

  if (parts.length === 0) {
    return '?'
  }

  return parts.map((part) => part[0]?.toUpperCase() ?? '').join('')
}

export default function CallParticipantTile({ participant, accentColor, isCompact }: CallParticipantTileProps) {
  const mediaHostRef = useRef<HTMLDivElement | null>(null)
  const audioHostRef = useRef<HTMLDivElement | null>(null)
  const initials = useMemo(() => getInitials(participant.name), [participant.name])
  const primaryVideoTrack = participant.screenShareTrack ?? participant.videoTrack
  const compact = Boolean(isCompact)

  // Attach / detach video track — DO NOT CHANGE this logic
  useEffect(() => {
    const host = mediaHostRef.current
    if (!host) {
      return
    }

    host.innerHTML = ''
    if (!primaryVideoTrack) {
      return
    }

    const element = primaryVideoTrack.attach()
    element.style.width = '100%'
    element.style.height = '100%'
    element.style.objectFit = 'cover'
    element.style.borderRadius = 'inherit'
    if (participant.isLocal && !participant.screenShareTrack) {
      element.style.transform = 'scaleX(-1)'
    }
    host.appendChild(element)

    return () => {
      primaryVideoTrack.detach(element)
      element.remove()
    }
  }, [participant.isLocal, participant.screenShareTrack, primaryVideoTrack])

  // Attach / detach audio track — DO NOT CHANGE this logic
  useEffect(() => {
    const host = audioHostRef.current
    if (!host) {
      return
    }

    host.innerHTML = ''
    if (!participant.audioTrack || participant.isLocal) {
      return
    }

    const element = participant.audioTrack.attach()
    element.autoplay = true
    host.appendChild(element)

    return () => {
      participant.audioTrack?.detach(element)
      element.remove()
    }
  }, [participant.audioTrack, participant.isLocal])

  const isSpeaking = Boolean(participant.isSpeaking)

  return (
    <>
      <div
        style={{
          position: 'relative',
          height: '100%',
          minHeight: compact ? 100 : 200,
          borderRadius: compact ? 10 : 12,
          overflow: 'hidden',
          background: '#202124',
          // Google Meet-style speaking indicator: blue border
          outline: isSpeaking ? '3px solid #1A73E8' : '3px solid transparent',
          outlineOffset: '-3px',
          transition: 'outline-color 0.2s ease',
        }}
      >
        {/* Video media host — keeps LiveKit attach/detach working */}
        <div
          ref={mediaHostRef}
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: 'inherit',
            overflow: 'hidden',
          }}
        />

        {/* Empty camera state (avatar with initials) */}
        {!primaryVideoTrack ? (
          <EmptyCameraState
            initials={initials}
            accentColor={accentColor}
            size={compact ? 'compact' : 'regular'}
          />
        ) : null}

        {/* Hidden audio host */}
        <div ref={audioHostRef} style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }} />

        {/* Bottom gradient for name readability */}
        <div
          style={{
            position: 'absolute',
            inset: 'auto 0 0 0',
            height: compact ? 48 : 64,
            background: 'linear-gradient(to top, rgba(0,0,0,0.72) 0%, transparent 100%)',
            pointerEvents: 'none',
            zIndex: 4,
          }}
        />

        {/* Participant name — bottom left, Google Meet style */}
        <div
          style={{
            position: 'absolute',
            bottom: compact ? 8 : 10,
            left: compact ? 8 : 10,
            zIndex: 5,
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            maxWidth: 'calc(100% - 16px)',
          }}
        >
          {!participant.isMicrophoneEnabled && (
            <span
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: compact ? 20 : 24,
                height: compact ? 20 : 24,
                borderRadius: '50%',
                background: '#EA4335',
                flexShrink: 0,
              }}
            >
              <MicOff size={compact ? 10 : 12} color="#FFFFFF" />
            </span>
          )}
          {participant.screenShareTrack ? (
            <span
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: compact ? 20 : 24,
                height: compact ? 20 : 24,
                borderRadius: '50%',
                background: 'rgba(66,133,244,0.9)',
                flexShrink: 0,
              }}
            >
              <MonitorUp size={compact ? 10 : 12} color="#FFFFFF" />
            </span>
          ) : null}
          <span
            style={{
              color: '#FFFFFF',
              fontSize: compact ? 11 : 13,
              fontWeight: 500,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              textShadow: '0 1px 3px rgba(0,0,0,0.8)',
              letterSpacing: '0.01em',
            }}
          >
            {participant.name}
            {participant.isLocal ? ' (Вы)' : ''}
          </span>
        </div>

        {/* Hand raise indicator */}
        {participant.isHandRaised && (
          <div
            style={{
              position: 'absolute',
              top: compact ? 8 : 10,
              right: compact ? 8 : 10,
              zIndex: 6,
              background: '#FBBC04',
              borderRadius: '50%',
              width: compact ? 28 : 34,
              height: compact ? 28 : 34,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: compact ? 14 : 18,
              animation: 'meet-pop-in 0.25s cubic-bezier(0.34,1.56,0.64,1)',
              boxShadow: '0 2px 8px rgba(0,0,0,0.4)',
            }}
          >
            ✋
          </div>
        )}

        {/* Emoji reaction overlay */}
        {participant.reaction && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 8,
              pointerEvents: 'none',
              animation: 'meet-reaction-popup 0.5s cubic-bezier(0.34,1.56,0.64,1) forwards',
            }}
          >
            <span style={{ fontSize: compact ? 48 : 72 }}>{participant.reaction}</span>
          </div>
        )}
      </div>

      <style>{`
        @keyframes meet-pop-in {
          from { transform: scale(0); opacity: 0; }
          to { transform: scale(1); opacity: 1; }
        }
        @keyframes meet-reaction-popup {
          0% { transform: scale(0); opacity: 0; }
          40% { transform: scale(1.3); opacity: 1; }
          100% { transform: scale(1); opacity: 0; }
        }
        @keyframes meet-tile-in {
          from { opacity: 0; transform: scale(0.97); }
          to { opacity: 1; transform: scale(1); }
        }
      `}</style>
    </>
  )
}
