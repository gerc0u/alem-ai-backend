import type { LiveKitCallParticipant, LiveKitCallState } from '../../calls/types'
import CallParticipantTile from './CallParticipantTile'

interface CallVideoGridProps {
  call: LiveKitCallState
  participants: LiveKitCallParticipant[]
  accentColor: string
  isMinimized?: boolean
}

/**
 * Builds CSS grid-template-columns for the given participant count.
 * Follows Google Meet layout rules:
 *   1 → centered single tile (max 16:9 width)
 *   2 → two equal columns
 *   3 → two columns (third tile spans below, or 2+1)
 *   4 → 2×2 grid
 *   5–6 → 3 columns
 *   7+ → auto-fit with min 240px
 */
const buildGridStyle = (
  count: number,
  isMinimized: boolean,
): { gridTemplateColumns: string; gridTemplateRows?: string } => {
  if (isMinimized || count <= 1) {
    return { gridTemplateColumns: 'minmax(0, 1fr)' }
  }
  if (count === 2) {
    return { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }
  }
  if (count === 3) {
    return { gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }
  }
  if (count === 4) {
    return { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }
  }
  if (count <= 6) {
    return { gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }
  }
  return { gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }
}

export default function CallVideoGrid({
  call,
  participants,
  accentColor,
  isMinimized = false,
}: CallVideoGridProps) {
  // Sort: screen-sharing > speaking > local > others
  const orderedParticipants = participants.slice().sort((a, b) => {
    const pa =
      Number(Boolean(a.screenShareTrack)) * 8 +
      Number(Boolean(a.isSpeaking)) * 4 +
      Number(Boolean(a.isLocal)) * 2
    const pb =
      Number(Boolean(b.screenShareTrack)) * 8 +
      Number(Boolean(b.isSpeaking)) * 4 +
      Number(Boolean(b.isLocal)) * 2
    return pb - pa
  })

  const count = orderedParticipants.length
  const gridStyle = buildGridStyle(count, isMinimized)

  const isWaiting =
    !isMinimized &&
    count <= 1 &&
    (call.phase === 'connecting' || call.phase === 'ringing' || !call.roomConnected)

  // For a single participant, limit width to keep 16:9 aspect-ratio feel
  const singleTileStyle =
    !isMinimized && count === 1
      ? {
          maxWidth: 'min(100%, calc((100vh - 160px) * 16 / 9))',
          margin: '0 auto',
          width: '100%',
          alignSelf: 'center',
        }
      : {}

  return (
    <>
      <div
        className={isMinimized ? 'meet-grid meet-grid--minimized' : 'meet-grid'}
        style={{
          flex: 1,
          minHeight: 0,
          // Top padding = header height (~64px) + gap; Bottom = controls height (~90px) + safe-area
          padding: isMinimized
            ? '8px'
            : `70px 12px calc(env(safe-area-inset-bottom, 0px) + 100px)`,
          display: 'grid',
          ...gridStyle,
          gridAutoRows: count <= 2 ? 'minmax(0, 1fr)' : 'minmax(160px, 1fr)',
          gap: isMinimized ? 6 : 8,
          alignItems: 'stretch',
          alignContent: count <= 2 ? 'stretch' : 'start',
          overflowY: 'auto',
          overflowX: 'hidden',
          scrollbarWidth: 'none',
        }}
      >
        {orderedParticipants.map((participant, index) => (
          <div
            key={participant.sid}
            style={{
              ...(index === 0 && count === 1 ? singleTileStyle : {}),
              animation: 'meet-tile-in 0.22s ease',
              minHeight: isMinimized ? 80 : 0,
              height: isMinimized ? 120 : '100%',
            }}
          >
            <CallParticipantTile
              participant={participant}
              accentColor={accentColor}
              isCompact={isMinimized}
            />
          </div>
        ))}
      </div>

      {/* Waiting for others indicator */}
      {isWaiting ? (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            bottom: 'calc(env(safe-area-inset-bottom, 0px) + 108px)',
            transform: 'translateX(-50%)',
            zIndex: 16,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            borderRadius: 24,
            padding: '10px 18px',
            background: 'rgba(32,33,36,0.92)',
            border: '1px solid rgba(255,255,255,0.1)',
            color: '#E8EAED',
            fontSize: 13,
            fontWeight: 500,
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            whiteSpace: 'nowrap',
          }}
        >
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: '#4285F4',
              animation: 'meet-dot-pulse 1.4s ease-in-out infinite',
              flexShrink: 0,
            }}
          />
          {call.phase === 'connecting'
            ? 'Подключение к комнате...'
            : 'Ожидаем других участников...'}
        </div>
      ) : null}

      <style>{`
        .meet-grid::-webkit-scrollbar,
        .meet-grid--minimized::-webkit-scrollbar {
          display: none;
        }
        @keyframes meet-tile-in {
          from { opacity: 0; transform: scale(0.96); }
          to { opacity: 1; transform: scale(1); }
        }
        @keyframes meet-dot-pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.4; transform: scale(0.7); }
        }
        @media (max-width: 768px) {
          .meet-grid {
            gap: 6px !important;
            padding: 68px 8px calc(env(safe-area-inset-bottom, 0px) + 96px) !important;
          }
        }
        @media (max-width: 480px) {
          .meet-grid {
            grid-template-columns: minmax(0, 1fr) !important;
          }
        }
      `}</style>
    </>
  )
}
