import { useEffect, useMemo, useRef } from 'react'
import { Hand, MicOff, SignalHigh } from 'lucide-react'
import type { LiveKitCallParticipant } from '../../calls/types'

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

  return (
    <div
      style={{
        position: 'relative',
        height: '100%',
        minHeight: isCompact ? 100 : 320,
        borderRadius: isCompact ? 18 : 24,
        overflow: 'hidden',
        background:
          primaryVideoTrack
            ? '#08111F'
            : `radial-gradient(circle at top, ${accentColor}33 0%, rgba(6, 13, 25, 0.96) 55%, rgba(3, 7, 15, 1) 100%)`,
        border: participant.isSpeaking 
          ? `2px solid #3B82F6` 
          : `1px solid ${participant.isLocal ? `${accentColor}55` : 'rgba(255,255,255,0.12)'}`,
        boxShadow: participant.isSpeaking
          ? `0 0 24px rgba(59, 130, 246, 0.4)`
          : participant.isLocal ? `0 18px 40px ${accentColor}24` : '0 18px 40px rgba(3, 7, 15, 0.38)',
        transition: 'all 0.3s ease',
      }}
    >
      <div ref={mediaHostRef} style={{ position: 'absolute', inset: 0, borderRadius: isCompact ? 18 : 24, overflow: 'hidden' }} />
      {!primaryVideoTrack ? (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              width: isCompact ? 56 : 88,
              height: isCompact ? 56 : 88,
              borderRadius: isCompact ? 28 : 44,
              background: `${accentColor}33`,
              border: `1px solid ${accentColor}66`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#FFFFFF',
              fontSize: isCompact ? 18 : 28,
              fontWeight: 700,
              letterSpacing: '0.06em',
            }}
          >
            {initials}
          </div>
        </div>
      ) : null}

      <div ref={audioHostRef} style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }} />

      <div
        style={{
          position: 'absolute',
          top: isCompact ? 8 : 14,
          left: isCompact ? 8 : 14,
          zIndex: 10,
          background: 'rgba(0, 0, 0, 0.45)',
          backdropFilter: 'blur(10px)',
          borderRadius: 12,
          padding: isCompact ? '4px 8px' : '6px 12px',
          display: 'flex',
          alignItems: 'center',
          gap: isCompact ? 4 : 8,
          border: '1px solid rgba(255, 255, 255, 0.1)',
        }}
      >
        {!participant.isMicrophoneEnabled && (
          <MicOff size={isCompact ? 12 : 14} style={{ color: '#F43F5E' }} />
        )}
        <div style={{ color: '#FFFFFF', fontSize: isCompact ? 11 : 13, fontWeight: 600 }}>
          {participant.name}
          {participant.isLocal ? ' (Вы)' : ''}
        </div>
        {participant.connectionQuality && participant.connectionQuality !== 'excellent' && !isCompact && (
          <SignalHigh 
            size={14} 
            style={{ 
              color: participant.connectionQuality === 'poor' ? '#F43F5E' : '#FBBF24',
              opacity: 0.8
            }} 
          />
        )}
      </div>

      <div ref={audioHostRef} style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }} />

      {!primaryVideoTrack && (
        <div
          style={{
            position: 'absolute',
            bottom: 14,
            left: 14,
            zIndex: 10,
            color: 'rgba(255, 255, 255, 0.6)',
            fontSize: 12,
            fontWeight: 500,
          }}
        >
          Только аудио
        </div>
      )}

      {participant.isCameraEnabled && !primaryVideoTrack && (
        <div
          style={{
            position: 'absolute',
            bottom: 14,
            right: 14,
            zIndex: 10,
            background: 'rgba(74, 222, 128, 0.15)',
            color: '#4ADE80',
            padding: '4px 10px',
            borderRadius: 8,
            fontSize: 11,
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
          }}
        >
          Видео активно
        </div>
      )}

      {/* Hand Raise Indicator */}
      {participant.isHandRaised && (
        <div style={{
          position: 'absolute',
          top: 14,
          right: 14,
          zIndex: 20,
          background: '#FBBF24',
          color: '#FFFFFF',
          width: 36,
          height: 36,
          borderRadius: 18,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 4px 12px rgba(59, 130, 246, 0.4)',
          animation: 'popIn 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)'
        }}>
          <Hand size={20} fill="white" />
        </div>
      )}

      {/* Emoji Reaction Overlay */}
      {participant.reaction && (
        <div style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 30,
          pointerEvents: 'none',
          animation: 'reactionPopup 0.6s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards'
        }}>
          <span style={{ fontSize: 80, filter: 'drop-shadow(0 0 20px rgba(0,0,0,0.5))' }}>
            {participant.reaction}
          </span>
        </div>
      )}

      <style>{`
        @keyframes popIn {
          from { transform: scale(0); opacity: 0; }
          to { transform: scale(1); opacity: 1; }
        }
        @keyframes reactionPopup {
          0% { transform: scale(0); opacity: 0; }
          40% { transform: scale(1.4); opacity: 1; }
          100% { transform: scale(1); opacity: 0; }
        }
      `}</style>
    </div>
  )
}


