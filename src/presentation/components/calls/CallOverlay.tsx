import { type CSSProperties, type ReactNode, useState } from 'react'
import { Hand, Maximize2, MessageSquare, Mic, MicOff, Minimize2, MonitorX, PhoneOff, Plus, Presentation, Search, ScreenShare, Smile, Users, Video, VideoOff, X } from 'lucide-react'
import { Room } from 'livekit-client'
import type { CallChatMessage, CallReaction, LiveKitCallState, RecoverableCallState } from '../../calls/types'
import type { UserDirectoryUser } from '../../../infrastructure/repositories/HttpUserDirectoryRepository'

import CallParticipantTile from './CallParticipantTile'
import CallChatPanel from './CallChatPanel'
import CallWhiteboard from './CallWhiteboard'

interface CallOverlayProps {
  room: Room | null
  currentCall: LiveKitCallState | null
  incomingCall: LiveKitCallState | null
  recoverableCall: RecoverableCallState | null
  busyIncomingLabel: string
  isBusy: boolean
  activeReactions: CallReaction[]
  callMessages: CallChatMessage[]
  unreadChatCount: number
  isChatVisible: boolean
  isWhiteboardVisible: boolean
  onSetChatVisible: (visible: boolean) => void
  onSetWhiteboardVisible: (visible: boolean) => void
  onAcceptIncoming: () => void
  onDeclineIncoming: () => void
  onHangUp: () => void
  onToggleMicrophone: () => void
  onToggleCamera: () => void
  onToggleScreenShare: () => void
  onToggleHandRaise: () => void
  onSendReaction: (emoji: string) => void
  onSendMessage: (input: { text: string; recipientId?: string; recipientName?: string }) => void
  onRejoinRecoverable: () => void
  onDismissRecoverable: () => void
  onInviteParticipant: (userId: number) => void
  onSearchUsers?: (query: string) => Promise<UserDirectoryUser[]>
}

const accent = '#6FB1FF'

export default function CallOverlay({
  room,
  currentCall,
  incomingCall,
  recoverableCall,
  busyIncomingLabel,
  isBusy,
  activeReactions,
  callMessages,
  unreadChatCount,
  isChatVisible,
  isWhiteboardVisible,
  onSetChatVisible,
  onSetWhiteboardVisible,
  onAcceptIncoming,
  onDeclineIncoming,
  onHangUp,
  onToggleMicrophone,
  onToggleCamera,
  onToggleScreenShare,
  onToggleHandRaise,
  onSendReaction,
  onSendMessage,
  onRejoinRecoverable,
  onDismissRecoverable,
  onInviteParticipant,
  onSearchUsers,
}: CallOverlayProps) {
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const [isMinimized, setIsMinimized] = useState(false)
  const [showParticipantsModal, setShowParticipantsModal] = useState(false)
  const [userSearchQuery, setUserSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<UserDirectoryUser[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [invitedUserIds, setInvitedUserIds] = useState<Set<number>>(new Set())
  
  const participants = currentCall?.participants ?? []
  const localParticipant = participants.find(p => p.isLocal)

  return (
    <>
      <div 
        onClick={() => setShowEmojiPicker(false)}
        style={{ position: 'fixed', inset: 0, display: showEmojiPicker ? 'block' : 'none', zIndex: 1100 }} 
      />
      
      {/* Reactions Overlay (Global) */}
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 1400, overflow: 'hidden' }}>
        {activeReactions.map((reaction) => (
          <FloatingReaction key={reaction.id} reaction={reaction} />
        ))}
      </div>

      {recoverableCall ? (
        <div
          style={{
            position: 'fixed',
            right: 24,
            bottom: 24,
            zIndex: 1200,
            width: 320,
            borderRadius: 22,
            border: '1px solid rgba(111, 177, 255, 0.28)',
            background: 'rgba(7, 12, 22, 0.96)',
            color: '#F8FBFF',
            boxShadow: '0 24px 60px rgba(4, 10, 20, 0.46)',
            backdropFilter: 'blur(18px)',
            padding: 18,
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 700, color: '#9EC5FF', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            Активный звонок
          </div>
          <div style={{ marginTop: 8, fontSize: 20, fontWeight: 700, lineHeight: 1.2 }}>{recoverableCall.displayName}</div>
          <div style={{ marginTop: 8, fontSize: 13, lineHeight: 1.45, color: 'rgba(228, 236, 248, 0.82)' }}>
            {recoverableCall.subtitle}
          </div>
          <div style={{ marginTop: 18, display: 'flex', gap: 10 }}>
            <button
              type="button"
              onClick={onRejoinRecoverable}
              style={primaryButtonStyle}
            >
              Вернуться
            </button>
            <button
              type="button"
              onClick={onDismissRecoverable}
              style={secondaryButtonStyle}
            >
              Скрыть
            </button>
          </div>
        </div>
      ) : null}

      {incomingCall ? (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 2000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(7, 12, 24, 0.45)',
            backdropFilter: 'blur(16px) saturate(1.2)',
            padding: 24,
          }}
        >
          <div
            style={{
              width: 320,
              borderRadius: 38,
              padding: '42px 32px 36px',
              background: '#0F1218',
              color: '#FFFFFF',
              border: '1px solid rgba(255,255,255,0.08)',
              boxShadow: '0 42px 100px rgba(0,0,0,0.65)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
            }}
          >
            {/* Avatar Pulse Wrapper */}
            <div style={{ position: 'relative', width: 92, height: 92, marginBottom: 24 }}>
              <div 
                style={{ 
                   position: 'absolute', 
                   inset: -8, 
                   borderRadius: '50%', 
                   background: 'rgba(111, 177, 255, 0.12)',
                   animation: 'telegram-call-pulse 2s ease-out infinite' 
                }} 
              />
              <div 
                style={{ 
                  position: 'absolute', 
                  inset: 0, 
                  borderRadius: '50%', 
                  background: 'linear-gradient(135deg, #1E88E5 0%, #6FB1FF 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 32,
                  fontWeight: 900,
                  boxShadow: '0 12px 28px rgba(13, 71, 161, 0.32)',
                }}
              >
                {(incomingCall.displayName || 'S')[0].toUpperCase()}
              </div>
            </div>

            <div style={{ fontSize: 13, fontWeight: 800, color: '#6FB1FF', textTransform: 'uppercase', letterSpacing: '0.12em', opacity: 0.85 }}>
              {incomingCall.kind === 'group' ? 'Групповой вызов' : 'Видеозвонок'}
            </div>
            <div style={{ marginTop: 12, fontSize: 24, fontWeight: 900, lineHeight: 1.1, color: '#F8FAFD' }}>
              {incomingCall.displayName}
            </div>
            <div style={{ marginTop: 10, fontSize: 14, lineHeight: 1.5, color: 'rgba(228, 236, 248, 0.65)', fontWeight: 500 }}>
              {incomingCall.kind === 'group'
                ? incomingCall.groupName || 'Входящий звонок'
                : 'Входящий вызов...'}
            </div>

            {isBusy ? (
              <div style={{ marginTop: 16, fontSize: 12, fontWeight: 700, color: '#F87171', background: 'rgba(248, 113, 113, 0.1)', padding: '6px 12px', borderRadius: 12 }}>
                {busyIncomingLabel}
              </div>
            ) : null}

            <div style={{ marginTop: 42, display: 'flex', width: '100%', gap: 14 }}>
              <button 
                type="button" 
                onClick={onDeclineIncoming} 
                style={{ 
                  flex: 1,
                  height: 62,
                  borderRadius: 22,
                  border: 'none',
                  background: 'rgba(239, 68, 68, 0.15)',
                  color: '#FF8A8A',
                  fontSize: 15,
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'background 0.2s ease',
                }}
                onMouseOver={(e) => (e.currentTarget.style.background = 'rgba(239, 68, 68, 0.22)')}
                onMouseOut={(e) => (e.currentTarget.style.background = 'rgba(239, 68, 68, 0.15)')}
              >
                Отклонить
              </button>
              <button 
                type="button" 
                onClick={onAcceptIncoming} 
                style={{ 
                  flex: 1,
                  height: 62,
                  borderRadius: 22,
                  border: 'none',
                  background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                  color: '#FFFFFF',
                  fontSize: 15,
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 18px 34px rgba(16, 185, 129, 0.24)',
                  transition: 'transform 0.15s ease, box-shadow 0.15s ease',
                }}
                onMouseOver={(e) => {
                  e.currentTarget.style.transform = 'translateY(-2px)'
                  e.currentTarget.style.boxShadow = '0 22px 42px rgba(16, 185, 129, 0.32)'
                }}
                onMouseOut={(e) => {
                  e.currentTarget.style.transform = 'none'
                  e.currentTarget.style.boxShadow = '0 18px 34px rgba(16, 185, 129, 0.24)'
                }}
              >
                Принять
              </button>
            </div>
          </div>

          <style>
            {`
              @keyframes telegram-call-pulse {
                0% { transform: scale(1); opacity: 0.8; }
                100% { transform: scale(1.6); opacity: 0; }
              }
            `}
          </style>
        </div>
      ) : null}

      {currentCall ? (
        <div
          style={{
            position: 'fixed',
            left: isMinimized ? 'auto' : 0,
            right: isMinimized ? 24 : 0,
            top: isMinimized ? 'auto' : 0,
            bottom: isMinimized ? 24 : 0,
            width: isMinimized ? 340 : '100%',
            height: isMinimized ? 210 : '100%',
            zIndex: 1500,
            display: 'flex',
            background: isMinimized ? 'rgba(7, 12, 22, 0.94)' : '#04070C',
            color: '#FFFFFF',
            fontFamily: "'Inter', system-ui, sans-serif",
            borderRadius: isMinimized ? 24 : 0,
            boxShadow: isMinimized ? '0 42px 100px rgba(0,0,0,0.65)' : 'none',
            overflow: 'hidden',
            transition: 'all 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
            backdropFilter: isMinimized ? 'blur(16px)' : 'none',
            border: isMinimized ? '1px solid rgba(255,255,255,0.12)' : 'none',
            pointerEvents: isMinimized ? 'none' : 'auto',
          }}
        >
          <div style={{ 
            flex: 1, 
            position: 'relative', 
            display: 'flex', 
            flexDirection: 'column', 
            pointerEvents: 'auto',
            width: '100%',
            height: '100%',
          }}>
            <div
              style={{
                flex: 1,
                padding: isMinimized ? '12px' : '24px 24px 100px',
                display: 'grid',
                gridTemplateColumns: isMinimized 
                  ? 'minmax(0, 1fr)' 
                  : participants.length <= 1
                    ? 'minmax(0, 1fr)'
                    : participants.length === 2
                      ? 'repeat(2, minmax(0, 1fr))'
                      : 'repeat(auto-fit, minmax(400px, 1fr))',
                gridAutoRows: '1fr',
                gap: isMinimized ? 8 : 16,
                alignItems: 'stretch',
              }}
            >
              {isMinimized ? (
                 <CallParticipantTile 
                    participant={participants.find(p => p.isSpeaking) || participants[0]} 
                    accentColor={accent} 
                    isCompact={true} 
                 />
              ) : (
                participants.map((participant) => (
                  <CallParticipantTile key={participant.sid} participant={participant} accentColor={accent} />
                ))
              )}
            </div>

            <div
              style={{
                position: 'absolute',
                bottom: isMinimized ? 16 : 32,
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 40,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-evenly',
                  padding: isMinimized ? '6px 8px' : '10px 12px',
                  borderRadius: 36,
                  background: 'linear-gradient(to bottom, rgba(58,58,60,0.72), rgba(30,30,32,0.82))',
                  backdropFilter: 'blur(18px)',
                  border: '0.8px solid rgba(255,255,255,0.13)',
                  boxShadow: '0 8px 20px rgba(0,0,0,0.34)',
                  maxWidth: isMinimized ? 240 : 760,
                  width: isMinimized ? 'auto' : '90vw',
                  gap: isMinimized ? 6 : 0,
                }}
              >
                <ControlButton
                  label={isMinimized ? 'Развернуть' : 'Свернуть'}
                  active={isMinimized}
                  onClick={() => {
                    setIsMinimized(!isMinimized)
                    if (!isMinimized) {
                      onSetChatVisible(false)
                      onSetWhiteboardVisible(false)
                    }
                  }}
                  icon={isMinimized ? <Maximize2 size={isMinimized ? 20 : 24} /> : <Minimize2 size={24} />}
                  activeColor="#3A87FF"
                  isMinimized={isMinimized}
                />
                <ControlButton
                  label={currentCall.isMicrophoneEnabled ? 'Выключить микрофон' : 'Включить микрофон'}
                  active={currentCall.isMicrophoneEnabled}
                  isToggle={true}
                  onClick={onToggleMicrophone}
                  icon={currentCall.isMicrophoneEnabled ? <Mic size={isMinimized ? 20 : 24} /> : <MicOff size={isMinimized ? 20 : 24} />}
                  isMinimized={isMinimized}
                />
                <ControlButton
                  label={currentCall.isCameraEnabled ? 'Выключить камеру' : 'Включить камеру'}
                  active={currentCall.isCameraEnabled}
                  isToggle={true}
                  onClick={onToggleCamera}
                  icon={currentCall.isCameraEnabled ? <Video size={isMinimized ? 20 : 24} /> : <VideoOff size={isMinimized ? 20 : 24} />}
                  isMinimized={isMinimized}
                />
                {!isMinimized && (
                   <>
                    <ControlButton
                      label={currentCall.isScreenShareEnabled ? 'Остановить экран' : 'Демонстрация'}
                      active={currentCall.isScreenShareEnabled}
                      isToggle={true}
                      onClick={onToggleScreenShare}
                      icon={currentCall.isScreenShareEnabled ? <MonitorX size={24} /> : <ScreenShare size={24} />}
                    />
                    <ControlButton
                      label="Участники"
                      active={showParticipantsModal}
                      onClick={() => setShowParticipantsModal(true)}
                      icon={<Users size={24} />}
                      activeColor="#2F6FED"
                    />
                    <div style={{ position: 'relative' }}>
                      <ControlButton
                        label="Чат"
                        active={isChatVisible}
                        onClick={() => onSetChatVisible(!isChatVisible)}
                        icon={<MessageSquare size={24} />}
                        activeColor="#2F6FED"
                      />
                      {unreadChatCount > 0 && !isChatVisible && (
                        <div style={{
                          position: 'absolute',
                          top: -4,
                          right: -4,
                          background: '#F43F5E',
                          color: '#FFFFFF',
                          fontSize: 10,
                          fontWeight: 800,
                          width: 18,
                          height: 18,
                          borderRadius: 9,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          border: '2px solid #0F121A'
                        }}>
                          {unreadChatCount}
                        </div>
                      )}
                    </div>
                    <ControlButton
                      label="Доска"
                      active={isWhiteboardVisible}
                      onClick={() => onSetWhiteboardVisible(!isWhiteboardVisible)}
                      icon={<Presentation size={24} />}
                      activeColor="#0A84FF"
                    />
                    <ControlButton
                      label="Поднять руку"
                      active={localParticipant?.isHandRaised ?? false}
                      onClick={onToggleHandRaise}
                      icon={<Hand size={24} />}
                      activeColor="#FFCC00"
                    />
                    <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                      <ControlButton
                        label="Реакции"
                        active={showEmojiPicker}
                        onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                        icon={<Smile size={24} />}
                        activeColor="#2F6FED"
                      />
                      {showEmojiPicker && (
                        <div style={{ 
                          position: 'absolute', 
                          bottom: 'calc(100% + 12px)', 
                          left: '50%', 
                          transform: 'translateX(-50%)', 
                          background: 'rgba(7, 12, 22, 0.94)', 
                          borderRadius: 16, 
                          padding: '8px 12px', 
                          display: 'flex', 
                          gap: 8, 
                          backdropFilter: 'blur(12px)', 
                          border: '1px solid rgba(255,255,255,0.12)',
                          boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
                          zIndex: 1200
                        }}>
                          {['👍', '❤️', '😂', '👏', '🎉', '😮'].map(emoji => (
                            <button 
                              key={emoji} 
                              onClick={(e) => { 
                                e.stopPropagation();
                                onSendReaction(emoji); 
                                setShowEmojiPicker(false); 
                              }} 
                              style={{ 
                                background: 'none', 
                                border: 'none', 
                                fontSize: 22, 
                                cursor: 'pointer', 
                                padding: 4,
                                transition: 'transform 0.2s ease'
                              }}
                              onMouseOver={(e) => e.currentTarget.style.transform = 'scale(1.35)'}
                              onMouseOut={(e) => e.currentTarget.style.transform = 'scale(1)'}
                            >
                              {emoji}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                   </>
                )}

                <ControlButton
                  label="Завершить"
                  active={true}
                  onClick={onHangUp}
                  icon={<PhoneOff size={isMinimized ? 20 : 24} />}
                  danger={true}
                  isMinimized={isMinimized}
                />
              </div>
            </div>
          </div>

          {!isMinimized && isChatVisible && localParticipant && (
            <CallChatPanel 
              messages={callMessages}
              onSendMessage={(text, rId, rName) => onSendMessage({ text, recipientId: rId, recipientName: rName })}
              onClose={() => onSetChatVisible(false)}
              localIdentity={localParticipant.identity}
              participants={participants.map(p => ({ identity: p.identity, name: p.name }))}
            />
          )}

          {!isMinimized && room && localParticipant && (
            <div style={{ display: isWhiteboardVisible ? 'block' : 'none', position: 'absolute', inset: 0, zIndex: 100 }}>
              <CallWhiteboard 
                room={room}
                onClose={() => onSetWhiteboardVisible(false)}
                currentUserName={localParticipant?.name || ''}
                isVisible={isWhiteboardVisible}
              />
            </div>
          )}
          
          <style>
            {`
              @keyframes pulse {
                0% { opacity: 1; transform: scale(1); }
                50% { opacity: 0.5; transform: scale(0.9); }
                100% { opacity: 1; transform: scale(1); }
              }
              @keyframes floating-reaction {
                0% { transform: translateY(0); opacity: 0; }
                15% { opacity: 1; }
                80% { opacity: 1; }
                100% { transform: translateY(-300px); opacity: 0; }
              }
              @keyframes modalSlideUp {
                from { transform: translateY(20px); opacity: 0; }
                to { transform: translateY(0); opacity: 1; }
              }
            `}
          </style>
        </div>
      ) : null}

      {/* Participants Modal */}
      {showParticipantsModal && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(7, 12, 22, 0.45)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 2000,
          backdropFilter: 'blur(10px)',
        }} onClick={() => setShowParticipantsModal(false)}>
          <div 
            style={{
              width: 440,
              maxWidth: '90vw',
              maxHeight: '75vh',
              background: '#111827',
              borderRadius: 24,
              border: '1px solid rgba(111, 177, 255, 0.22)',
              boxShadow: '0 32px 80px rgba(0,0,0,0.6)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              animation: 'modalSlideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ padding: '24px 24px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: 19, fontWeight: 800, color: '#F8FBFF' }}>Участники</h3>
              <button 
                onClick={() => setShowParticipantsModal(false)}
                style={{ background: 'rgba(255,255,255,0.08)', border: 'none', borderRadius: 12, width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#9CA3AF' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: '0 24px 16px' }}>
              <div style={{ 
                position: 'relative',
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.08)',
                borderRadius: 14,
                padding: '0 14px',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                height: 48,
              }}>
                <Search size={18} color="#6B7280" />
                <input 
                  type="text"
                  placeholder="Поиск сотрудников..."
                  value={userSearchQuery}
                  onChange={(e) => {
                    const val = e.target.value
                    setUserSearchQuery(val)
                    if (onSearchUsers) {
                      setIsSearching(true)
                      onSearchUsers(val).then(res => {
                        setSearchResults(res)
                        setIsSearching(false)
                      }).catch(() => setIsSearching(false))
                    }
                  }}
                  autoFocus
                  style={{ 
                    flex: 1, 
                    background: 'transparent', 
                    border: 'none', 
                    outline: 'none', 
                    color: '#F8FBFF', 
                    fontSize: 14,
                    fontFamily: 'inherit'
                  }}
                />
              </div>
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: '0 12px 12px' }}>
              {isSearching ? (
                <div style={{ padding: 24, textAlign: 'center', color: '#6B7280', fontSize: 13 }}>Загрузка...</div>
              ) : searchResults.length === 0 ? (
                <div style={{ padding: 32, textAlign: 'center', color: '#6B7280', fontSize: 13 }}>
                  {userSearchQuery.trim() ? 'Пользователи не найдены' : 'Начните вводить имя сотрудника'}
                </div>
              ) : (
                searchResults.map(user => (
                  <div 
                    key={user.id}
                    style={{ 
                      padding: '12px 12px', 
                      borderRadius: 16, 
                      display: 'flex', 
                      alignItems: 'center', 
                      gap: 14,
                      cursor: 'default',
                      transition: 'background 0.2s ease',
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.04)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                  >
                    <div style={{ 
                      width: 44, 
                      height: 44, 
                      borderRadius: 15, 
                      background: 'rgba(111, 177, 255, 0.15)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 16,
                      fontWeight: 700,
                      color: accent,
                    }}>
                      {user.avatarUrl ? (
                         <img src={user.avatarUrl} style={{ width: '100%', height: '100%', borderRadius: 15, objectFit: 'cover' }} />
                      ) : (
                         (user.fullName || user.username || '?')[0].toUpperCase()
                      )}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 14, fontWeight: 700, color: '#F8FBFF', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {user.fullName || user.username}
                      </div>
                      <div style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>{user.email || 'Нет email'}</div>
                    </div>
                    <button 
                      onClick={() => {
                        if (invitedUserIds.has(user.id)) return
                        onInviteParticipant(user.id)
                        setInvitedUserIds(prev => {
                          const next = new Set(prev)
                          next.add(user.id)
                          return next
                        })
                      }}
                      disabled={invitedUserIds.has(user.id)}
                      style={{ 
                        background: invitedUserIds.has(user.id) ? 'rgba(76, 175, 80, 0.15)' : 'rgba(111, 177, 255, 0.12)',
                        border: 'none',
                        borderRadius: 10,
                        padding: '8px 14px',
                        color: invitedUserIds.has(user.id) ? '#4CAF50' : accent,
                        fontSize: 13,
                        fontWeight: 700,
                        cursor: invitedUserIds.has(user.id) ? 'default' : 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8
                      }}
                    >
                      {invitedUserIds.has(user.id) ? 'Приглашен' : (
                        <><Plus size={16} /> Добавить</>
                      )}
                    </button>
                  </div>
                ))
              )}
            </div>
            
            <div style={{ padding: '16px 24px', borderTop: '1px solid rgba(255,255,255,0.06)', background: 'rgba(255,255,255,0.01)' }}>
               <div style={{ fontSize: 12, color: '#6B7280', textAlign: 'center' }}>
                 Доступные участники для текущего звонка
               </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

function FloatingReaction({ reaction }: { reaction: CallReaction }) {
  const [leftOffset] = useState(() => Math.random() * 40 - 20)
  
  return (
    <div style={{
      position: 'absolute',
      bottom: 120,
      left: `calc(50% + ${leftOffset}%)`,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 4,
      animation: 'floating-reaction 4s ease-out forwards',
      zIndex: 1400
    }}>
      <span style={{ fontSize: 42, filter: 'drop-shadow(0 0 10px rgba(0,0,0,0.5))' }}>
        {reaction.emoji}
      </span>
      <div style={{ 
        background: 'rgba(0,0,0,0.6)', 
        borderRadius: 8, 
        padding: '2px 8px', 
        fontSize: 11, 
        fontWeight: 600, 
        color: '#FFFFFF',
        backdropFilter: 'blur(4px)'
      }}>
        {reaction.senderName}
      </div>
    </div>
  )
}

function ControlButton({
  label,
  active,
  onClick,
  icon,
  disabled = false,
  danger = false,
  isToggle = false,
  activeColor = '#4A4A4D',
  isMinimized = false,
}: {
  label: string
  active: boolean
  onClick: () => void
  icon: ReactNode
  disabled?: boolean
  danger?: boolean
  isToggle?: boolean
  activeColor?: string
  isMinimized?: boolean
}) {
  let finalBgColor
  let finalIconColor
  let finalBorder

  if (danger) {
    finalBgColor = '#FF3B30'
    finalIconColor = '#FFFFFF'
    finalBorder = 'none'
  } else if (isToggle) {
    if (active) {
      finalBgColor = '#4A4A4D'
      finalIconColor = '#FFFFFF'
      finalBorder = '0.8px solid rgba(255,255,255,0.08)'
    } else {
      finalBgColor = '#F2DCDD'
      finalIconColor = '#7A1B1B'
      finalBorder = '0.8px solid rgba(122,27,27,0.28)'
    }
  } else {
    finalBgColor = activeColor !== '#4A4A4D' && active ? activeColor : '#4A4A4D'
    finalIconColor = activeColor !== '#4A4A4D' && active ? '#000000' : '#FFFFFF'
    finalBorder = '0.8px solid rgba(255,255,255,0.08)'
  }

  const size = isMinimized ? 40 : 50

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        border: finalBorder,
        background: disabled ? 'rgba(255,255,255,0.05)' : finalBgColor,
        color: finalIconColor,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: disabled ? 'not-allowed' : 'pointer',
        transition: 'all 0.15s ease',
        boxShadow: (isToggle && !active)
          ? '0 3px 8px rgba(122,27,27,0.2)'
          : '0 3px 8px rgba(0,0,0,0.24)',
        opacity: disabled ? 0.45 : 1,
      }}
      onMouseOver={(e) => {
        if (!disabled && !danger) {
          e.currentTarget.style.transform = 'scale(1.05)'
        }
      }}
      onMouseOut={(e) => {
        if (!disabled && !danger) {
          e.currentTarget.style.transform = 'none'
        }
      }}
    >
      {icon}
    </button>
  )
}

const primaryButtonStyle: CSSProperties = {
  flex: 1,
  height: 48,
  borderRadius: 16,
  border: 'none',
  background: 'linear-gradient(135deg, #3088FF 0%, #6FB1FF 100%)',
  color: '#FFFFFF',
  fontSize: 14,
  fontWeight: 700,
  cursor: 'pointer',
  boxShadow: '0 18px 32px rgba(48,136,255,0.24)',
}

const secondaryButtonStyle: CSSProperties = {
  flex: 1,
  height: 48,
  borderRadius: 16,
  border: '1px solid rgba(255,255,255,0.14)',
  background: 'rgba(255,255,255,0.06)',
  color: '#F8FBFF',
  fontSize: 14,
  fontWeight: 700,
  cursor: 'pointer',
}
