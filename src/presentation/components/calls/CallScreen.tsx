import { useMemo, useState } from 'react'
import type { Room } from 'livekit-client'
import type { CallChatMessage, CallReaction, LiveKitCallState } from '../../calls/types'
import type { UserDirectoryUser } from '../../../infrastructure/repositories/HttpUserDirectoryRepository'
import CallChatPanel from './CallChatPanel'
import CallControls from './CallControls'
import CallHeader from './CallHeader'
import CallVideoGrid from './CallVideoGrid'
import CallWhiteboard from './CallWhiteboard'

interface CallScreenProps {
  room: Room | null
  currentCall: LiveKitCallState
  activeReactions: CallReaction[]
  callMessages: CallChatMessage[]
  unreadChatCount: number
  isChatVisible: boolean
  isWhiteboardVisible: boolean
  onSetChatVisible: (visible: boolean) => void
  onSetWhiteboardVisible: (visible: boolean) => void
  onHangUp: () => void
  onToggleMicrophone: () => void
  onToggleCamera: () => void
  onToggleScreenShare: () => void
  onToggleHandRaise: () => void
  onSendReaction: (emoji: string) => void
  onSendMessage: (input: { text: string; recipientId?: string; recipientName?: string }) => void
  onInviteParticipant: (userId: number) => void
  onSearchUsers?: (query: string) => Promise<UserDirectoryUser[]>
}

// Accent color used for call branding (subtle blue)
const ACCENT = '#1A73E8'

export default function CallScreen({
  room,
  currentCall,
  activeReactions,
  callMessages,
  unreadChatCount,
  isChatVisible,
  isWhiteboardVisible,
  onSetChatVisible,
  onSetWhiteboardVisible,
  onHangUp,
  onToggleMicrophone,
  onToggleCamera,
  onToggleScreenShare,
  onToggleHandRaise,
  onSendReaction,
  onSendMessage,
  onInviteParticipant,
  onSearchUsers,
}: CallScreenProps) {
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const [isMinimized, setIsMinimized] = useState(false)
  const [showParticipantsModal, setShowParticipantsModal] = useState(false)
  const [userSearchQuery, setUserSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<UserDirectoryUser[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [invitedUserIds, setInvitedUserIds] = useState<Set<number>>(new Set())

  const participants = currentCall.participants ?? []
  const localParticipant = participants.find((p) => p.isLocal) ?? null

  // Derive connection info for header
  const connectionInfo = useMemo(() => {
    if (currentCall.warning?.includes('Восстанавлив')) {
      return { tone: 'reconnecting' as const, label: 'Переподключение...' }
    }
    if (currentCall.warning && currentCall.phase === 'error') {
      return { tone: 'error' as const, label: 'Ошибка подключения' }
    }
    if (currentCall.phase === 'connecting') {
      return {
        tone: currentCall.roomConnected ? ('reconnecting' as const) : ('connecting' as const),
        label: currentCall.roomConnected ? 'Переподключение...' : 'Подключение...',
      }
    }
    if (currentCall.roomConnected) {
      return { tone: 'connected' as const, label: 'Подключено' }
    }
    if (currentCall.phase === 'error') {
      return { tone: 'error' as const, label: 'Ошибка' }
    }
    return { tone: 'disconnected' as const, label: 'Отключено' }
  }, [currentCall.phase, currentCall.roomConnected, currentCall.warning])

  const title =
    currentCall.displayName ||
    (currentCall.kind === 'group' ? 'Групповой звонок' : 'Видеозвонок')

  const subtitle =
    currentCall.kind === 'group'
      ? currentCall.groupName || currentCall.roomName
      : currentCall.acceptedByName
        ? `В разговоре с ${currentCall.acceptedByName}`
        : currentCall.phase === 'ringing'
          ? 'Ожидаем ответа...'
          : currentCall.warning || ''

  // ─── Minimized card ─────────────────────────────────────────────────────────
  if (isMinimized) {
    return (
      <div
        style={{
          position: 'fixed',
          right: 16,
          bottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)',
          width: 320,
          height: 210,
          zIndex: 1500,
          borderRadius: 16,
          overflow: 'hidden',
          background: '#202124',
          border: '1px solid rgba(255,255,255,0.12)',
          boxShadow: '0 24px 64px rgba(0,0,0,0.6)',
          display: 'flex',
          flexDirection: 'column',
          fontFamily: "'Google Sans', 'Inter', system-ui, sans-serif",
        }}
      >
        <CallHeader
          title={title}
          subtitle={subtitle}
          participantCount={participants.length}
          connectionTone={connectionInfo.tone}
          connectionLabel={connectionInfo.label}
          isRecording={false}
          isMinimized
          startedAt={currentCall.createdAt}
          isScreenShareEnabled={currentCall.isScreenShareEnabled}
          onOpenParticipants={() => setShowParticipantsModal(true)}
          onMinimize={() => setIsMinimized(false)}
        />

        <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
          <CallVideoGrid
            call={currentCall}
            participants={participants}
            accentColor={ACCENT}
            isMinimized
          />
        </div>

        <CallControls
          isMicrophoneEnabled={currentCall.isMicrophoneEnabled}
          isCameraEnabled={currentCall.isCameraEnabled}
          isScreenShareEnabled={currentCall.isScreenShareEnabled}
          isHandRaised={Boolean(localParticipant?.isHandRaised)}
          isChatVisible={isChatVisible}
          isWhiteboardVisible={isWhiteboardVisible}
          hasUnreadChat={unreadChatCount > 0}
          isMinimized
          onToggleMicrophone={onToggleMicrophone}
          onToggleCamera={onToggleCamera}
          onToggleScreenShare={onToggleScreenShare}
          onToggleHandRaise={onToggleHandRaise}
          onToggleChat={() => onSetChatVisible(!isChatVisible)}
          onToggleWhiteboard={() => onSetWhiteboardVisible(!isWhiteboardVisible)}
          onOpenParticipants={() => setShowParticipantsModal(true)}
          onToggleEmojiPicker={() => setShowEmojiPicker((prev) => !prev)}
          onHangUp={onHangUp}
          onExpand={() => {
            setIsMinimized(false)
            onSetChatVisible(false)
            onSetWhiteboardVisible(false)
          }}
        />
      </div>
    )
  }

  // ─── Full screen ─────────────────────────────────────────────────────────────
  return (
    <>
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 1500,
          display: 'flex',
          flexDirection: 'row',
          // Google Meet background — very dark gray, not pure black
          background: '#202124',
          color: '#E8EAED',
          fontFamily: "'Google Sans', 'Inter', system-ui, sans-serif",
          overflow: 'hidden',
        }}
      >
        {/* ── Main area (header + video grid) ── */}
        <div style={{ position: 'relative', flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <CallHeader
            title={title}
            subtitle={subtitle}
            participantCount={participants.length}
            connectionTone={connectionInfo.tone}
            connectionLabel={connectionInfo.label}
            isRecording={false}
            isMinimized={false}
            startedAt={currentCall.createdAt}
            isScreenShareEnabled={currentCall.isScreenShareEnabled}
            onOpenParticipants={() => setShowParticipantsModal(true)}
            onMinimize={() => {
              setIsMinimized(true)
              onSetChatVisible(false)
              onSetWhiteboardVisible(false)
            }}
          />

          {/* Video grid — fills the space between header and controls */}
          <div style={{ flex: 1, position: 'relative', minHeight: 0 }}>
            <CallVideoGrid
              call={currentCall}
              participants={participants}
              accentColor={ACCENT}
              isMinimized={false}
            />

            {/* Warning banner */}
            {currentCall.warning ? (
              <div
                style={{
                  position: 'absolute',
                  top: 12,
                  left: '50%',
                  transform: 'translateX(-50%)',
                  zIndex: 25,
                  maxWidth: 'min(90vw, 520px)',
                  borderRadius: 8,
                  padding: '10px 16px',
                  background: 'rgba(234,67,53,0.16)',
                  border: '1px solid rgba(234,67,53,0.3)',
                  color: '#F8D7D4',
                  fontSize: 13,
                  fontWeight: 500,
                  textAlign: 'center',
                  backdropFilter: 'blur(12px)',
                  WebkitBackdropFilter: 'blur(12px)',
                }}
              >
                {currentCall.warning}
              </div>
            ) : null}

            {/* Whiteboard overlay */}
            {room && localParticipant ? (
              <div
                style={{
                  display: isWhiteboardVisible ? 'block' : 'none',
                  position: 'absolute',
                  inset: 0,
                  zIndex: 100,
                }}
              >
                <CallWhiteboard
                  room={room}
                  onClose={() => onSetWhiteboardVisible(false)}
                  currentUserName={localParticipant.name || ''}
                  isVisible={isWhiteboardVisible}
                />
              </div>
            ) : null}
          </div>

          {/* Controls bar — fixed bottom */}
          <CallControls
            isMicrophoneEnabled={currentCall.isMicrophoneEnabled}
            isCameraEnabled={currentCall.isCameraEnabled}
            isScreenShareEnabled={currentCall.isScreenShareEnabled}
            isHandRaised={Boolean(localParticipant?.isHandRaised)}
            isChatVisible={isChatVisible}
            isWhiteboardVisible={isWhiteboardVisible}
            hasUnreadChat={unreadChatCount > 0}
            isMinimized={false}
            onToggleMicrophone={onToggleMicrophone}
            onToggleCamera={onToggleCamera}
            onToggleScreenShare={onToggleScreenShare}
            onToggleHandRaise={onToggleHandRaise}
            onToggleChat={() => onSetChatVisible(!isChatVisible)}
            onToggleWhiteboard={() => onSetWhiteboardVisible(!isWhiteboardVisible)}
            onOpenParticipants={() => setShowParticipantsModal(true)}
            onToggleEmojiPicker={() => setShowEmojiPicker((prev) => !prev)}
            onHangUp={onHangUp}
            onExpand={() => setIsMinimized(false)}
          />
        </div>

        {/* ── Chat side panel ── */}
        {isChatVisible && localParticipant ? (
          <CallChatPanel
            messages={callMessages}
            onSendMessage={(text, recipientId, recipientName) =>
              onSendMessage({ text, recipientId, recipientName })
            }
            onClose={() => onSetChatVisible(false)}
            localIdentity={localParticipant.identity}
            participants={participants.map((p) => ({
              identity: p.identity,
              name: p.name,
            }))}
          />
        ) : null}
      </div>

      {/* ── Floating emoji picker ── */}
      {showEmojiPicker ? (
        <div
          onClick={() => setShowEmojiPicker(false)}
          style={{ position: 'fixed', inset: 0, zIndex: 1600 }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              left: '50%',
              bottom: 'calc(env(safe-area-inset-bottom, 0px) + 100px)',
              transform: 'translateX(-50%)',
              display: 'flex',
              gap: 8,
              padding: '10px 14px',
              borderRadius: 999,
              background: 'rgba(32,33,36,0.96)',
              border: '1px solid rgba(255,255,255,0.12)',
              backdropFilter: 'blur(20px)',
              WebkitBackdropFilter: 'blur(20px)',
              boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
              zIndex: 1601,
            }}
          >
            {['👍', '❤️', '😂', '👏', '🎉', '😮'].map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  onSendReaction(emoji)
                  setShowEmojiPicker(false)
                }}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: '50%',
                  border: 'none',
                  background: 'rgba(255,255,255,0.08)',
                  fontSize: 22,
                  cursor: 'pointer',
                  transition: 'background 0.15s ease, transform 0.1s ease',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'rgba(255,255,255,0.16)'
                  e.currentTarget.style.transform = 'scale(1.15)'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'rgba(255,255,255,0.08)'
                  e.currentTarget.style.transform = 'scale(1)'
                }}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {/* ── Floating reactions ── */}
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 1700, overflow: 'hidden' }}>
        {activeReactions.map((reaction) => (
          <FloatingReaction key={reaction.id} reaction={reaction} />
        ))}
      </div>

      {/* ── Participants modal ── */}
      {showParticipantsModal ? (
        <ParticipantsModal
          participants={participants}
          userSearchQuery={userSearchQuery}
          searchResults={searchResults}
          isSearching={isSearching}
          invitedUserIds={invitedUserIds}
          onClose={() => setShowParticipantsModal(false)}
          onSearchChange={(value) => {
            setUserSearchQuery(value)
            if (!onSearchUsers) return
            setIsSearching(true)
            onSearchUsers(value)
              .then((results) => {
                setSearchResults(results)
                setIsSearching(false)
              })
              .catch(() => setIsSearching(false))
          }}
          onInvite={(userId) => {
            if (invitedUserIds.has(userId)) return
            onInviteParticipant(userId)
            setInvitedUserIds((prev) => {
              const next = new Set(prev)
              next.add(userId)
              return next
            })
          }}
        />
      ) : null}
    </>
  )
}

// ─── Floating Reaction ────────────────────────────────────────────────────────

function FloatingReaction({ reaction }: { reaction: CallReaction }) {
  const [leftOffset] = useState(() => Math.random() * 40 - 20)

  return (
    <div
      style={{
        position: 'absolute',
        bottom: 120,
        left: `calc(50% + ${leftOffset}%)`,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 4,
        animation: 'meet-float-up 4s ease-out forwards',
        zIndex: 1700,
      }}
    >
      <span style={{ fontSize: 40 }}>{reaction.emoji}</span>
      <div
        style={{
          padding: '2px 8px',
          borderRadius: 6,
          background: 'rgba(32,33,36,0.88)',
          color: '#E8EAED',
          fontSize: 11,
          fontWeight: 500,
          backdropFilter: 'blur(4px)',
          border: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        {reaction.senderName}
      </div>
      <style>{`
        @keyframes meet-float-up {
          0% { transform: translateY(0); opacity: 0; }
          12% { opacity: 1; }
          82% { opacity: 1; }
          100% { transform: translateY(-280px); opacity: 0; }
        }
      `}</style>
    </div>
  )
}

// ─── Participants Modal ───────────────────────────────────────────────────────

function ParticipantsModal({
  participants,
  userSearchQuery,
  searchResults,
  isSearching,
  invitedUserIds,
  onClose,
  onSearchChange,
  onInvite,
}: {
  participants: LiveKitCallState['participants']
  userSearchQuery: string
  searchResults: UserDirectoryUser[]
  isSearching: boolean
  invitedUserIds: Set<number>
  onClose: () => void
  onSearchChange: (value: string) => void
  onInvite: (userId: number) => void
}) {
  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 2000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        background: 'rgba(0,0,0,0.6)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 460,
          maxWidth: '94vw',
          maxHeight: '80vh',
          overflow: 'hidden',
          borderRadius: 16,
          background: '#292A2D',
          border: '1px solid rgba(255,255,255,0.1)',
          boxShadow: '0 24px 64px rgba(0,0,0,0.6)',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Header */}
        <div style={{ padding: '20px 20px 14px', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
          <div style={{ color: '#E8EAED', fontSize: 18, fontWeight: 500 }}>Участники</div>
          <div style={{ marginTop: 4, color: '#9AA0A6', fontSize: 13 }}>
            {participants.length} в звонке
          </div>
        </div>

        {/* Search */}
        <div style={{ padding: '12px 20px 8px' }}>
          <input
            type="text"
            value={userSearchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Пригласить участника..."
            style={{
              width: '100%',
              height: 44,
              borderRadius: 22,
              border: '1px solid rgba(255,255,255,0.1)',
              background: 'rgba(255,255,255,0.06)',
              color: '#E8EAED',
              outline: 'none',
              padding: '0 16px',
              fontSize: 14,
              boxSizing: 'border-box',
            }}
          />
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '0 20px 20px' }}>
          {/* Current participants */}
          <div style={{ marginBottom: 12 }}>
            <div style={{ color: '#9AA0A6', fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>
              В звонке
            </div>
            <div style={{ display: 'grid', gap: 4 }}>
              {participants.map((p) => (
                <div
                  key={p.sid}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    borderRadius: 10,
                    padding: '10px 12px',
                    background: 'rgba(255,255,255,0.04)',
                  }}
                >
                  {/* Avatar */}
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: '50%',
                      background: '#3C4043',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#E8EAED',
                      fontSize: 14,
                      fontWeight: 500,
                      flexShrink: 0,
                    }}
                  >
                    {(p.name || '?')[0].toUpperCase()}
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ color: '#E8EAED', fontSize: 14, fontWeight: 400 }}>
                      {p.name}{p.isLocal ? ' (Вы)' : ''}
                    </div>
                    <div style={{ color: '#9AA0A6', fontSize: 12, marginTop: 1 }}>
                      {p.isMicrophoneEnabled ? 'Микрофон вкл.' : 'Muted'}
                      {' · '}
                      {p.isCameraEnabled ? 'Камера вкл.' : 'Без видео'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Search results */}
          {userSearchQuery.trim() && (
            <div>
              <div style={{ color: '#9AA0A6', fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>
                Пригласить
              </div>
              {isSearching ? (
                <div style={{ color: '#9AA0A6', fontSize: 13, padding: '8px 0' }}>Поиск...</div>
              ) : searchResults.length === 0 ? (
                <div style={{ color: '#9AA0A6', fontSize: 13, padding: '8px 0' }}>
                  Пользователи не найдены
                </div>
              ) : (
                <div style={{ display: 'grid', gap: 4 }}>
                  {searchResults.map((user) => (
                    <div
                      key={user.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                        borderRadius: 10,
                        padding: '10px 12px',
                        background: 'rgba(255,255,255,0.03)',
                      }}
                    >
                      <div
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: '50%',
                          background: '#3C4043',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#E8EAED',
                          fontSize: 14,
                          flexShrink: 0,
                          overflow: 'hidden',
                        }}
                      >
                        {user.avatarUrl ? (
                          <img src={user.avatarUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        ) : (
                          (user.fullName || user.username || '?')[0].toUpperCase()
                        )}
                      </div>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ color: '#E8EAED', fontSize: 14, fontWeight: 400, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {user.fullName || user.username}
                        </div>
                        <div style={{ color: '#9AA0A6', fontSize: 12, marginTop: 1 }}>
                          {user.email || user.username}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={invitedUserIds.has(user.id)}
                        onClick={() => onInvite(user.id)}
                        style={{
                          borderRadius: 20,
                          padding: '7px 14px',
                          border: 'none',
                          background: invitedUserIds.has(user.id)
                            ? 'rgba(52,168,83,0.16)'
                            : '#1A73E8',
                          color: invitedUserIds.has(user.id) ? '#34A853' : '#FFFFFF',
                          fontSize: 13,
                          fontWeight: 500,
                          cursor: invitedUserIds.has(user.id) ? 'default' : 'pointer',
                          flexShrink: 0,
                          transition: 'background 0.15s ease',
                        }}
                      >
                        {invitedUserIds.has(user.id) ? 'Приглашён' : 'Добавить'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
