import { useState, useEffect } from 'react'
import type { ChatGroupDetails, ChatGroupMember } from '../../../domain/entities/Chat'
import type { UserDirectoryUser } from '../../../infrastructure/repositories/HttpUserDirectoryRepository'
import MS from '../../../shared/ui/MaterialSymbol'
import { C } from '../../pages/dashboard/model/constants'
import MessengerAvatar from './MessengerAvatar'
import type { ChatListItem } from './types'
import { getInitials, getSeed } from './utils'
import AvatarLightbox from './AvatarLightbox'
import { MESSENGER_VIDEO_CALLS_ENABLED } from './featureFlags'

interface GroupProfileModalProps {
  isOpen: boolean
  onClose: () => void
  activeChat: ChatListItem | null
  currentUserId: number | null
  groupDetails: ChatGroupDetails | null
  groupMembers: ChatGroupMember[]
  groupMembersError: string
  groupMembersActionError: string
  isGroupMembersUpdating: boolean
  directoryUsers: UserDirectoryUser[]
  isSearchingUsers: boolean
  userSearchError: string
  onLoadDirectoryUsers: () => void
  onAddGroupMember: (userId: number) => void
  onRemoveGroupMember: (userId: number) => void
  onUpdateGroupMemberRole: (userId: number, role: 'member' | 'admin') => void
  onLeaveGroup: () => void
  onOpenUserProfile: (userId: number) => void
  isMuted?: boolean
  muteBusy?: boolean
  onToggleMute?: () => void
  onCall?: () => void
}


export default function GroupProfileModal({
  isOpen,
  onClose,
  activeChat,
  currentUserId,
  groupDetails,
  groupMembers,
  groupMembersError,
  groupMembersActionError,
  isGroupMembersUpdating,
  directoryUsers,
  isSearchingUsers,
  userSearchError,
  onLoadDirectoryUsers,
  onAddGroupMember,
  onRemoveGroupMember,
  onUpdateGroupMemberRole,
  onLeaveGroup,
  onOpenUserProfile,
  isMuted = false,
  muteBusy = false,
  onToggleMute,
  onCall,
}: GroupProfileModalProps) {
  const [isAddMembersOpen, setIsAddMembersOpen] = useState(false)
  const [memberSearch, setMemberSearch] = useState('')
  const [zoomedAvatar, setZoomedAvatar] = useState<{
    imageUrl?: string | null
    initials: string
    seed: number
    title: string
  } | null>(null)

  useEffect(() => {
    if (!isOpen) {
      setZoomedAvatar(null)
    }
  }, [isOpen])

  if (!isOpen || !activeChat) {
    return null
  }

  const currentGroupMember = groupMembers.find((member) => member.id === currentUserId) ?? null
  const canManageGroupMembers = activeChat.chat.type === 'group' && (currentGroupMember?.role === 'owner' || currentGroupMember?.role === 'admin')
  
  const existingMemberIds = new Set(groupMembers.map((member) => member.id))
  const filteredAvailableUsers = directoryUsers
    .filter((user) => !existingMemberIds.has(user.id))
    .filter((user) => {
      const query = memberSearch.trim().toLowerCase()
      if (!query) return true
      return [user.fullName, user.username, user.email].filter(Boolean).join(' ').toLowerCase().includes(query)
    })
    .slice(0, 10)

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 500,
        background: 'rgba(10,22,40,0.24)',
        backdropFilter: 'blur(12px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: 760,
          maxWidth: 'calc(100vw - 24px)',
          maxHeight: 'min(90vh, 920px)',
          borderRadius: 28,
          background: '#F5F7FB',
          boxShadow: '0 28px 80px rgba(10,22,40,0.16)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          position: 'relative',
        }}
        onClick={(event) => event.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '44px 1fr 44px',
            alignItems: 'center',
            padding: '18px 18px 10px',
            background: '#FFFFFF',
            borderBottom: `1px solid ${C.borderLight}`,
          }}
        >
          <button
            type="button"
            onClick={onClose}
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              border: 'none',
              background: 'transparent',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <MS name="close" size={20} color={C.ink} />
          </button>
          <div style={{ textAlign: 'center', fontSize: 16, fontWeight: 900, color: C.ink }}>Группа</div>
          <div />
        </div>

        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
          {/* Group Profile Card */}
          <div
            style={{
              background: '#FFFFFF',
              padding: '24px',
              display: 'grid',
              justifyItems: 'center',
              gap: 16,
            }}
          >
            <button
              type="button"
              onClick={() => {
                setZoomedAvatar({
                  imageUrl: activeChat.avatarUrl,
                  initials: activeChat.avatar,
                  seed: activeChat.seed,
                  title: activeChat.title,
                })
              }}
              style={{
                background: 'none',
                border: 'none',
                padding: 0,
                cursor: 'pointer',
                borderRadius: '50%',
                outline: 'none',
                transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'scale(1.05)'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'scale(1)'
              }}
              title="Нажмите, чтобы увеличить аватарку"
            >
              <MessengerAvatar
                initials={activeChat.avatar}
                imageUrl={activeChat.avatarUrl}
                size={96}
                seed={activeChat.seed}
                online={false}
              />
            </button>

            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 22, fontWeight: 900, color: C.ink }}>{activeChat.title}</div>
              <div style={{ fontSize: 14, color: C.inkMuted, marginTop: 6 }}>{groupMembers.length} участников</div>
            </div>

            {groupDetails?.description && (
              <div
                style={{
                  width: '100%',
                  maxWidth: 480,
                  background: '#F8FAFD',
                  padding: '14px 18px',
                  borderRadius: 16,
                  fontSize: 14,
                  lineHeight: 1.6,
                  color: C.ink,
                  border: `1px solid ${C.borderLight}`,
                  textAlign: 'center',
                }}
              >
                {groupDetails.description}
              </div>
            )}
          </div>

          <div style={{ padding: '16px 20px', display: 'grid', gap: 24 }}>
            {onToggleMute ? (
              <button
                type="button"
                disabled={muteBusy}
                onClick={onToggleMute}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '14px 18px',
                  borderRadius: 16,
                  border: `1px solid ${C.borderLight}`,
                  background: '#FFFFFF',
                  cursor: muteBusy ? 'default' : 'pointer',
                  opacity: muteBusy ? 0.75 : 1,
                  width: '100%',
                  boxSizing: 'border-box',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <MS name={isMuted ? 'notifications_off' : 'notifications'} size={22} color={isMuted ? C.inkMuted : C.blue} />
                  <span style={{ fontSize: 15, fontWeight: 800, color: C.ink }}>
                    {isMuted ? 'Уведомления выключены' : 'Уведомления включены'}
                  </span>
                </span>
                <span style={{ fontSize: 13, fontWeight: 700, color: C.inkMuted }}>{isMuted ? 'Включить' : 'Отключить'}</span>
              </button>
            ) : null}

            {MESSENGER_VIDEO_CALLS_ENABLED && onCall ? (
              <button
                type="button"
                onClick={onCall}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '14px 18px',
                  borderRadius: 16,
                  border: `1px solid ${C.blue}33`,
                  background: '#EEF5FF',
                  cursor: 'pointer',
                  width: '100%',
                  boxSizing: 'border-box',
                  boxShadow: '0 8px 18px rgba(30,136,229,0.08)',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <MS name="videocam" size={22} color={C.blue} />
                  <span style={{ fontSize: 15, fontWeight: 800, color: C.ink }}>
                    Видеозвонок
                  </span>
                </span>
                <span style={{ fontSize: 13, fontWeight: 700, color: C.blue }}>Начать</span>
              </button>
            ) : null}

            {/* Members Section */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, paddingLeft: 6 }}>
                <div style={{ fontSize: 12, fontWeight: 900, letterSpacing: '0.08em', color: C.inkMuted }}>
                  УЧАСТНИКИ ({groupMembers.length})
                </div>
                {canManageGroupMembers && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddMembersOpen(!isAddMembersOpen)
                      if (!isAddMembersOpen && directoryUsers.length === 0) onLoadDirectoryUsers()
                    }}
                    style={{
                      fontSize: 12,
                      fontWeight: 800,
                      color: C.blue,
                      background: 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                      padding: '4px 8px',
                    }}
                  >
                    {isAddMembersOpen ? 'Закрыть поиск' : 'Добавить участника'}
                  </button>
                )}
              </div>

              {isAddMembersOpen && (
                <div style={{ marginBottom: 16, background: '#FFFFFF', borderRadius: 20, padding: 18, border: `1px solid ${C.blue}33`, boxShadow: '0 10px 30px rgba(37,99,235,0.06)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, background: '#F5F7FB', borderRadius: 14, padding: '0 14px', marginBottom: 12 }}>
                    <MS name="search" size={18} color={C.inkMuted} />
                    <input
                      value={memberSearch}
                      onChange={(e) => setMemberSearch(e.target.value)}
                      placeholder="Поиск по имени или почте..."
                      style={{
                        flex: 1,
                        height: 44,
                        border: 'none',
                        background: 'transparent',
                        outline: 'none',
                        fontSize: 14,
                        color: C.ink,
                      }}
                    />
                  </div>
                  
                  {userSearchError && <div style={{ fontSize: 12, color: C.red, marginBottom: 12, paddingLeft: 4 }}>{userSearchError}</div>}
                  
                  <div style={{ display: 'grid', gap: 8, maxHeight: 300, overflowY: 'auto' }}>
                    {isSearchingUsers ? <div style={{ textAlign: 'center', padding: 20, color: C.inkMuted }}>Загрузка...</div> : null}
                    {!isSearchingUsers && filteredAvailableUsers.length === 0 && (
                      <div style={{ textAlign: 'center', padding: 20, color: C.inkMuted }}>Пользователи не найдены</div>
                    )}
                    {filteredAvailableUsers.map((user) => (
                      <button
                        key={user.id}
                        type="button"
                        onClick={() => onAddGroupMember(user.id)}
                        disabled={isGroupMembersUpdating}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 12,
                          padding: '10px 14px',
                          borderRadius: 14,
                          border: `1px solid ${C.borderLight}`,
                          background: '#F8FAFD',
                          width: '100%',
                          textAlign: 'left',
                          cursor: 'pointer',
                        }}
                      >
                        <MessengerAvatar initials={getInitials(user.fullName)} imageUrl={user.avatarUrl} size={36} seed={getSeed(user.fullName)} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 14, fontWeight: 700, color: C.ink, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {user.fullName}
                          </div>
                          <div style={{ fontSize: 12, color: C.inkMuted }}>@{user.username || 'user'}</div>
                        </div>
                        <MS name="add_circle" size={20} color={C.blue} />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ background: '#FFFFFF', borderRadius: 20, overflow: 'hidden', border: `1px solid ${C.borderLight}` }}>
                {groupMembersError ? <div style={{ padding: 18, color: C.red, fontSize: 13 }}>{groupMembersError}</div> : null}
                {groupMembers.map((member, idx) => {
                  const isCurrentUser = member.id === currentUserId
                  const canManageThis = canManageGroupMembers && !isCurrentUser && member.role !== 'owner'
                  const title = member.fullName || member.username || `User ${member.id}`
                  
                  return (
                    <div key={member.id}>
                      {idx > 0 && <div style={{ height: 1, background: C.borderLight, margin: '0 18px' }} />}
                      <div style={{ padding: '12px 18px', display: 'flex', alignItems: 'center', gap: 14 }}>
                        <button
                          type="button"
                          onClick={() => {
                            setZoomedAvatar({
                              imageUrl: member.avatarUrl,
                              initials: getInitials(title),
                              seed: getSeed(title),
                              title: title,
                            })
                          }}
                          style={{
                            background: 'none',
                            border: 'none',
                            padding: 0,
                            cursor: 'pointer',
                            borderRadius: '50%',
                            outline: 'none',
                            transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.transform = 'scale(1.08)'
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.transform = 'scale(1)'
                          }}
                          title="Нажмите, чтобы увеличить аватарку"
                        >
                          <MessengerAvatar initials={getInitials(title)} imageUrl={member.avatarUrl} size={42} seed={getSeed(title)} />
                        </button>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span style={{ fontSize: 15, fontWeight: 700, color: C.ink }}>{title}</span>
                            <span 
                              style={{ 
                                fontSize: 11, 
                                fontWeight: 800, 
                                color: member.role === 'owner' ? '#B45309' : member.role === 'admin' ? C.blue : C.inkMuted,
                                background: member.role === 'owner' ? '#FFFBEB' : member.role === 'admin' ? C.blueSoft : '#F1F5F9',
                                padding: '2px 8px',
                                borderRadius: 6,
                                textTransform: 'uppercase'
                              }}
                            >
                              {member.role === 'owner' ? 'Владелец' : member.role === 'admin' ? 'Админ' : 'Участник'}
                            </span>
                          </div>
                          <div style={{ fontSize: 13, color: C.inkMuted, marginTop: 2 }}>
                            {member.username ? `@${member.username}` : member.email}
                          </div>
                        </div>
                        
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            onClick={() => onOpenUserProfile(member.id)}
                            style={{ width: 34, height: 34, borderRadius: 10, border: 'none', background: '#F1F5F9', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                            title="Профиль"
                          >
                            <MS name="person" size={18} color={C.blue} />
                          </button>
                          {canManageThis && (
                            <>
                              <button
                                type="button"
                                onClick={() => onUpdateGroupMemberRole(member.id, member.role === 'admin' ? 'member' : 'admin')}
                                style={{ width: 34, height: 34, borderRadius: 10, border: 'none', background: '#F1F5F9', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                                title={member.role === 'admin' ? "Назначить участником" : "Назначить админом"}
                              >
                                <MS name={member.role === 'admin' ? "arrow_downward" : "arrow_upward"} size={18} color={C.blue} />
                              </button>
                              <button
                                type="button"
                                onClick={() => onRemoveGroupMember(member.id)}
                                style={{ width: 34, height: 34, borderRadius: 10, border: 'none', background: '#FFF1F2', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                                title="Удалить из группы"
                              >
                                <MS name="delete" size={18} color={C.red} />
                              </button>
                            </>
                          )}
                          {isCurrentUser && member.role !== 'owner' && (
                            <button
                              type="button"
                              onClick={onLeaveGroup}
                              style={{ width: 34, height: 34, borderRadius: 10, border: 'none', background: '#FFF1F2', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                              title="Выйти из группы"
                            >
                              <MS name="logout" size={18} color={C.red} />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
              {groupMembersActionError ? <div style={{ marginTop: 8, color: C.red, fontSize: 12, paddingLeft: 6 }}>{groupMembersActionError}</div> : null}
            </div>
          </div>
        </div>

        {/* Footer Area with Leave Action if not owner */}
        {currentGroupMember && currentGroupMember.role !== 'owner' && (
          <div style={{ padding: '16px 20px 24px', background: '#FFFFFF', borderTop: `1px solid ${C.borderLight}` }}>
            <button
              type="button"
              onClick={onLeaveGroup}
              style={{
                width: '100%',
                height: 52,
                borderRadius: 16,
                border: `1px solid ${C.red}33`,
                background: '#FFF1F2',
                color: C.red,
                fontSize: 15,
                fontWeight: 800,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 10,
              }}
            >
              <MS name="logout" size={20} color={C.red} />
              Bыйти из группы
            </button>
          </div>
        )}
        <AvatarLightbox
          isOpen={zoomedAvatar !== null}
          imageUrl={zoomedAvatar?.imageUrl}
          initials={zoomedAvatar?.initials ?? ''}
          seed={zoomedAvatar?.seed ?? 0}
          title={zoomedAvatar?.title ?? ''}
          onClose={() => setZoomedAvatar(null)}
        />
      </div>
    </div>
  )
}
