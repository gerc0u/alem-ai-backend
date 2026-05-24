import type { ReactNode } from 'react'
import { useState } from 'react'
import {
  Hand,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  Presentation,
  ScreenShare,
  Smile,
  Users,
  Video,
  VideoOff,
} from 'lucide-react'

interface CallControlsProps {
  isMicrophoneEnabled: boolean
  isCameraEnabled: boolean
  isScreenShareEnabled: boolean
  isHandRaised: boolean
  isChatVisible: boolean
  isWhiteboardVisible: boolean
  hasUnreadChat: boolean
  isMinimized?: boolean
  onToggleMicrophone: () => void
  onToggleCamera: () => void
  onToggleScreenShare: () => void
  onToggleHandRaise: () => void
  onToggleChat: () => void
  onToggleWhiteboard: () => void
  onOpenParticipants: () => void
  onToggleEmojiPicker: () => void
  onHangUp: () => void
  onExpand: () => void
}

// Google Meet color palette for control buttons
const COLORS = {
  // Active (feature is ON) → semi-transparent white
  activeToggle: { bg: 'rgba(255,255,255,0.18)', icon: '#FFFFFF', hover: 'rgba(255,255,255,0.26)' },
  // Disabled (feature is OFF) → red background, like Google Meet
  inactiveToggle: { bg: '#EA4335', icon: '#FFFFFF', hover: '#C5221F' },
  // Secondary (neutral feature) → dark semi-transparent
  secondary: { bg: 'rgba(255,255,255,0.1)', icon: '#E8EAED', hover: 'rgba(255,255,255,0.18)' },
  // Secondary active (feature toggled on, e.g. screen share, chat)
  secondaryActive: { bg: '#1A73E8', icon: '#FFFFFF', hover: '#1557B0' },
  // Danger (end call)
  danger: { bg: '#EA4335', icon: '#FFFFFF', hover: '#C5221F' },
  // Hand raise active
  handActive: { bg: '#FBBC04', icon: '#202124', hover: '#F9AB00' },
}

function ControlButton({
  label,
  icon,
  colorSet,
  onClick,
  badge,
  compact = false,
}: {
  label: string
  icon: ReactNode
  colorSet: { bg: string; icon: string; hover: string }
  onClick: () => void
  badge?: boolean
  compact?: boolean
}) {
  const [hovered, setHovered] = useState(false)
  const size = compact ? 44 : 56

  return (
    <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
      <button
        type="button"
        aria-label={label}
        title={label}
        onClick={onClick}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{
          width: size,
          height: size,
          borderRadius: '50%',
          border: 'none',
          background: hovered ? colorSet.hover : colorSet.bg,
          color: colorSet.icon,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          position: 'relative',
          flexShrink: 0,
          transition: 'background 0.15s ease, transform 0.1s ease',
          transform: hovered ? 'scale(1.06)' : 'scale(1)',
          WebkitTapHighlightColor: 'transparent',
          touchAction: 'manipulation',
        }}
      >
        {icon}
        {badge && (
          <span
            style={{
              position: 'absolute',
              top: 2,
              right: 2,
              width: 14,
              height: 14,
              borderRadius: '50%',
              background: '#EA4335',
              border: '2px solid #202124',
            }}
          />
        )}
      </button>
    </div>
  )
}

export default function CallControls({
  isMicrophoneEnabled,
  isCameraEnabled,
  isScreenShareEnabled,
  isHandRaised,
  isChatVisible,
  isWhiteboardVisible,
  hasUnreadChat,
  isMinimized = false,
  onToggleMicrophone,
  onToggleCamera,
  onToggleScreenShare,
  onToggleHandRaise,
  onToggleChat,
  onToggleWhiteboard,
  onOpenParticipants,
  onToggleEmojiPicker,
  onHangUp,
  onExpand,
}: CallControlsProps) {
  const iconSize = isMinimized ? 18 : 22

  if (isMinimized) {
    return (
      <div
        style={{
          position: 'absolute',
          left: '50%',
          bottom: 12,
          transform: 'translateX(-50%)',
          zIndex: 35,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '8px 12px',
          borderRadius: 999,
          background: 'rgba(32,33,36,0.92)',
          border: '1px solid rgba(255,255,255,0.12)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
        }}
      >
        <ControlButton
          label="Развернуть"
          icon={<Maximize2 size={iconSize} />}
          colorSet={COLORS.secondary}
          onClick={onExpand}
          compact
        />
        <ControlButton
          label={isMicrophoneEnabled ? 'Выключить микрофон' : 'Включить микрофон'}
          icon={isMicrophoneEnabled ? <Mic size={iconSize} /> : <MicOff size={iconSize} />}
          colorSet={isMicrophoneEnabled ? COLORS.activeToggle : COLORS.inactiveToggle}
          onClick={onToggleMicrophone}
          compact
        />
        <ControlButton
          label={isCameraEnabled ? 'Выключить камеру' : 'Включить камеру'}
          icon={isCameraEnabled ? <Video size={iconSize} /> : <VideoOff size={iconSize} />}
          colorSet={isCameraEnabled ? COLORS.activeToggle : COLORS.inactiveToggle}
          onClick={onToggleCamera}
          compact
        />
        <ControlButton
          label="Завершить звонок"
          icon={<PhoneOff size={iconSize} />}
          colorSet={COLORS.danger}
          onClick={onHangUp}
          compact
        />
      </div>
    )
  }

  return (
    <>
      <div
        style={{
          position: 'fixed',
          left: '50%',
          bottom: 'calc(env(safe-area-inset-bottom, 0px) + 20px)',
          transform: 'translateX(-50%)',
          zIndex: 35,
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '12px 18px',
          borderRadius: 32,
          background: 'rgba(32,33,36,0.92)',
          border: '1px solid rgba(255,255,255,0.1)',
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
          boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
          // Horizontal scroll on small screens, no wrap
          overflowX: 'auto',
          overflowY: 'hidden',
          maxWidth: 'calc(100vw - 32px)',
          scrollbarWidth: 'none',
          WebkitOverflowScrolling: 'touch',
        }}
      >
        {/* Microphone */}
        <ControlButton
          label={isMicrophoneEnabled ? 'Выключить микрофон' : 'Включить микрофон'}
          icon={isMicrophoneEnabled ? <Mic size={iconSize} /> : <MicOff size={iconSize} />}
          colorSet={isMicrophoneEnabled ? COLORS.activeToggle : COLORS.inactiveToggle}
          onClick={onToggleMicrophone}
        />

        {/* Camera */}
        <ControlButton
          label={isCameraEnabled ? 'Выключить камеру' : 'Включить камеру'}
          icon={isCameraEnabled ? <Video size={iconSize} /> : <VideoOff size={iconSize} />}
          colorSet={isCameraEnabled ? COLORS.activeToggle : COLORS.inactiveToggle}
          onClick={onToggleCamera}
        />

        {/* Divider */}
        <div style={{ width: 1, height: 32, background: 'rgba(255,255,255,0.12)', flexShrink: 0 }} />

        {/* Screen share */}
        <ControlButton
          label={isScreenShareEnabled ? 'Остановить демонстрацию' : 'Демонстрация экрана'}
          icon={isScreenShareEnabled ? <MonitorUp size={iconSize} /> : <ScreenShare size={iconSize} />}
          colorSet={isScreenShareEnabled ? COLORS.secondaryActive : COLORS.secondary}
          onClick={onToggleScreenShare}
        />

        {/* Participants */}
        <ControlButton
          label="Участники"
          icon={<Users size={iconSize} />}
          colorSet={COLORS.secondary}
          onClick={onOpenParticipants}
        />

        {/* Chat */}
        <ControlButton
          label="Чат"
          icon={<MessageSquare size={iconSize} />}
          colorSet={isChatVisible ? COLORS.secondaryActive : COLORS.secondary}
          onClick={onToggleChat}
          badge={hasUnreadChat}
        />

        {/* Whiteboard */}
        <ControlButton
          label="Доска"
          icon={<Presentation size={iconSize} />}
          colorSet={isWhiteboardVisible ? COLORS.secondaryActive : COLORS.secondary}
          onClick={onToggleWhiteboard}
        />

        {/* Hand raise */}
        <ControlButton
          label={isHandRaised ? 'Опустить руку' : 'Поднять руку'}
          icon={<Hand size={iconSize} />}
          colorSet={isHandRaised ? COLORS.handActive : COLORS.secondary}
          onClick={onToggleHandRaise}
        />

        {/* Emoji */}
        <ControlButton
          label="Реакции"
          icon={<Smile size={iconSize} />}
          colorSet={COLORS.secondary}
          onClick={onToggleEmojiPicker}
        />

        {/* Divider */}
        <div style={{ width: 1, height: 32, background: 'rgba(255,255,255,0.12)', flexShrink: 0 }} />

        {/* End call — red, prominent */}
        <ControlButton
          label="Завершить звонок"
          icon={<PhoneOff size={iconSize} />}
          colorSet={COLORS.danger}
          onClick={onHangUp}
        />
      </div>

      <style>{`
        /* Hide scrollbar in controls bar */
        .meet-controls-bar::-webkit-scrollbar { display: none; }
        @media (max-width: 600px) {
          /* On phones, shrink buttons slightly */
          .meet-ctrl-btn { width: 48px !important; height: 48px !important; }
        }
      `}</style>
    </>
  )
}
