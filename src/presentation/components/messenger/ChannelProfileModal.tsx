import { useState, useEffect, useRef } from 'react'
import type { ChannelView, ChannelMember, ChannelRole, UpdateChannelInput } from '../../../domain/entities/Channel'
import type { UserDirectoryUser } from '../../../infrastructure/repositories/HttpUserDirectoryRepository'
import MS from '../../../shared/ui/MaterialSymbol'
import { C } from '../../pages/dashboard/model/constants'
import MessengerAvatar from './MessengerAvatar'
import type { ChatListItem } from './types'
import { getInitials, getSeed } from './utils'
import AvatarLightbox from './AvatarLightbox'

interface ChannelProfileModalProps {
  isOpen: boolean
  onClose: () => void
  activeChat: ChatListItem | null
  currentUserId: number | null
  channelView: ChannelView | null
  channelAdmins: ChannelMember[]
  channelMembers: ChannelMember[]
  memberCount: number
  isAdmin: boolean
  isOwner: boolean
  isSubscribed: boolean
  onSubscribe: () => void
  onUnsubscribe: () => void
  directoryUsers: UserDirectoryUser[]
  isSearchingUsers: boolean
  userSearchError: string
  onLoadDirectoryUsers: () => void
  onAddMembers: (userIds: number[]) => void
  onRemoveMember: (userId: number) => void
  onUpdateMemberRole: (userId: number, role: ChannelRole) => void
  onOpenUserProfile: (userId: number) => void
  onLoadMoreMembers?: () => void
  isLoadingMembers?: boolean
  isLoadingAdmins?: boolean
  onUpdateChannel: (input: UpdateChannelInput) => void
  onUpdateAvatar: (file: File) => Promise<void>
  membersError?: string
  isMuted?: boolean
  muteBusy?: boolean
  onToggleMute?: () => void
}

const MenuRow = ({
  label,
  value,
  icon,
  iconBg,
  onClick,
}: {
  label: string
  value?: string | number
  icon: string
  iconBg?: string
  onClick: () => void
}) => (
  <button
    type="button"
    onClick={onClick}
    style={{
      width: '100%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '12px 16px',
      background: 'transparent',
      border: 'none',
      cursor: 'pointer',
      textAlign: 'left',
    }}
  >
    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
      <div
        style={{
          width: 30,
          height: 30,
          borderRadius: 8,
          background: iconBg || C.blue,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <MS name={icon} size={20} color="#FFFFFF" />
      </div>
      <div style={{ fontSize: 16, color: C.ink, fontWeight: 500 }}>{label}</div>
    </div>
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      {value !== undefined && <span style={{ fontSize: 16, color: '#8E8E93' }}>{value}</span>}
      <MS name="chevron_right" size={20} color="#C7C7CC" />
    </div>
  </button>
)

export default function ChannelProfileModal({
  isOpen,
  onClose,
  activeChat,
  currentUserId,
  channelView,
  channelAdmins,
  channelMembers,
  memberCount,
  isAdmin,
  isOwner,
  isSubscribed,
  onSubscribe,
  onUnsubscribe,
  directoryUsers,
  isSearchingUsers,
  userSearchError,
  onLoadDirectoryUsers,
  onAddMembers,
  onRemoveMember,
  onUpdateMemberRole,
  onOpenUserProfile,
  onLoadMoreMembers,
  isLoadingMembers,
  isLoadingAdmins,
  onUpdateChannel,
  onUpdateAvatar,
  membersError,
  isMuted = false,
  muteBusy = false,
  onToggleMute,
}: ChannelProfileModalProps) {
  const [activeTab, setActiveTab] = useState<'info' | 'admins' | 'subscribers'>('info')
  const [isAddMembersOpen, setIsAddMembersOpen] = useState(false)
  const [memberSearch, setMemberSearch] = useState('')
  const [isEditing, setIsEditing] = useState(false)
  const [editName, setEditName] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [editUsername, setEditUsername] = useState('')
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false)
  const [zoomedAvatar, setZoomedAvatar] = useState<{
    imageUrl?: string | null
    initials: string
    seed: number
    title: string
  } | null>(null)
  const [avatarError, setAvatarError] = useState('')
  const avatarInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (isOpen && channelView && !isEditing) {
      setEditName(channelView.name)
      setEditDescription(channelView.description || '')
      setEditUsername(channelView.username || '')
    }
  }, [isOpen, channelView, isEditing])

  useEffect(() => {
    if (isAddMembersOpen && directoryUsers.length === 0) {
      onLoadDirectoryUsers()
    }
  }, [isAddMembersOpen, onLoadDirectoryUsers, directoryUsers.length])

  useEffect(() => {
    if (!isOpen) {
      setActiveTab('info')
      setIsAddMembersOpen(false)
      setMemberSearch('')
      setIsEditing(false)
      setZoomedAvatar(null)
    }
  }, [isOpen])

  if (!isOpen || !activeChat) {
    return null
  }

  const existingMemberIds = new Set([
    ...channelAdmins.map((m) => m.userId),
    ...channelMembers.map((m) => m.userId),
  ])

  const filteredAvailableUsers = directoryUsers
    .filter((user) => !existingMemberIds.has(user.id))
    .filter((user) => {
      const query = memberSearch.trim().toLowerCase()
      if (!query) return true
      return [user.fullName, user.username, user.email].filter(Boolean).join(' ').toLowerCase().includes(query)
    })

  const renderBackHeader = (title: string, onBack: () => void) => (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '100px 1fr 100px',
        alignItems: 'center',
        padding: '16px 14px',
        background: '#FFFFFF',
        borderBottom: `1px solid ${C.borderLight}`,
      }}
    >
      <button
        type="button"
        onClick={onBack}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          background: 'transparent',
          border: 'none',
          color: C.blue,
          fontSize: 16,
          fontWeight: 600,
          cursor: 'pointer',
          padding: 0,
        }}
      >
        <MS name="chevron_left" size={24} color={C.blue} />
        <span>Назад</span>
      </button>
      <div style={{ textAlign: 'center', fontSize: 16, fontWeight: 800, color: C.ink }}>{title}</div>
      <div />
    </div>
  )

  const renderMainInfo = () => (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Top Header */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '100px 1fr 100px',
          padding: '12px 14px',
          alignItems: 'center',
          zIndex: 10,
          background: '#F2F2F7',
        }}
      >
        <button
          type="button"
          onClick={onClose}
          style={{
            background: 'transparent',
            border: 'none',
            color: C.blue,
            fontSize: 17,
            fontWeight: 400,
            cursor: 'pointer',
            textAlign: 'left',
            padding: '4px 0',
            display: 'flex',
            alignItems: 'center',
            gap: 2,
          }}
        >
          <MS name="chevron_left" size={24} color={C.blue} />
          <span>Назад</span>
        </button>
        <div />
        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              if (isEditing) {
                onUpdateChannel({
                  name: editName,
                  description: editDescription,
                  username: editUsername,
                })
                setIsEditing(false)
              } else {
                setIsEditing(true)
              }
            }}
            disabled={isUploadingAvatar}
            style={{
              background: 'transparent',
              border: 'none',
              color: isUploadingAvatar ? C.inkMuted : C.blue,
              fontSize: 17,
              fontWeight: 600,
              cursor: isUploadingAvatar ? 'default' : 'pointer',
              textAlign: 'right',
              padding: '4px 0',
            }}
          >
            {isEditing ? (isUploadingAvatar ? 'Загрузка...' : 'Готово') : 'Изм.'}
          </button>
        )}
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '0 16px 40px' }}>
        {/* Profile Header */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '12px 0 28px' }}>
          <div style={{ position: 'relative', marginBottom: 16 }}>
            <button
              type="button"
              disabled={isEditing}
              onClick={() => {
                if (!isEditing) {
                  setZoomedAvatar({
                    imageUrl: activeChat.avatarUrl,
                    initials: activeChat.avatar,
                    seed: activeChat.seed,
                    title: activeChat.title,
                  })
                }
              }}
              style={{
                background: 'none',
                border: 'none',
                padding: 0,
                cursor: isEditing ? 'default' : 'pointer',
                borderRadius: '50%',
                outline: 'none',
                transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
              }}
              onMouseEnter={(e) => {
                if (!isEditing) {
                  e.currentTarget.style.transform = 'scale(1.05)'
                }
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'scale(1)'
              }}
              title={isEditing ? undefined : "Нажмите, чтобы увеличить аватарку"}
            >
              <MessengerAvatar initials={activeChat.avatar} imageUrl={activeChat.avatarUrl} size={100} seed={activeChat.seed} />
            </button>
            {isEditing && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: 'rgba(0,0,0,0.32)',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: isUploadingAvatar ? 'default' : 'pointer',
                }}
                onClick={() => !isUploadingAvatar && avatarInputRef.current?.click()}
              >
                {isUploadingAvatar ? (
                  <div className="avatar-loading-spinner" style={{ color: '#FFFFFF' }}>...</div>
                ) : (
                  <MS name="photo_camera" size={32} color="#FFFFFF" />
                )}
              </div>
            )}
            <input
              type="file"
              ref={avatarInputRef}
              style={{ display: 'none' }}
              accept="image/*"
              onChange={async (e) => {
                const file = e.target.files?.[0]
                if (!file) return
                
                setIsUploadingAvatar(true)
                setAvatarError('')
                
                try {
                  if (typeof onUpdateAvatar === 'function') {
                    await onUpdateAvatar(file)
                  } else {
                    console.error('[ChannelProfileModal] onUpdateAvatar is not a function:', onUpdateAvatar)
                    throw new Error('Функция обновления аватара недоступна')
                  }
                } catch (err) {
                  setAvatarError(err instanceof Error ? err.message : 'Не удалось загрузить фото')
                } finally {
                  setIsUploadingAvatar(false)
                  if (e.target) e.target.value = ''
                }
              }}
            />
          </div>
          {avatarError && <div style={{ color: '#FF3B30', fontSize: 13, marginBottom: 8 }}>{avatarError}</div>}
          
          {isEditing ? (
            <input
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder="Название канала"
              style={{
                fontSize: 22,
                fontWeight: 700,
                color: C.ink,
                background: '#FFFFFF',
                border: `1px solid ${C.borderLight}`,
                borderRadius: 12,
                padding: '10px 16px',
                width: '100%',
                textAlign: 'center',
                outline: 'none',
                boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
              }}
            />
          ) : (
            <div style={{ fontSize: 22, fontWeight: 700, color: C.ink, textAlign: 'center' }}>{activeChat.title}</div>
          )}
          <div style={{ fontSize: 15, color: '#8E8E93', marginTop: 6, fontWeight: 400 }}>
            {memberCount} подписчик{memberCount === 1 ? '' : memberCount > 1 && memberCount < 5 ? 'а' : 'ов'}
          </div>
          {membersError && (
            <div style={{ marginTop: 12, color: '#FF3B30', fontSize: 13, textAlign: 'center', background: '#FF3B3010', padding: '6px 12px', borderRadius: 8 }}>
              {membersError}
            </div>
          )}
        </div>

        {onToggleMute && isSubscribed ? (
          <div style={{ marginBottom: 20 }}>
            <button
              type="button"
              disabled={muteBusy}
              onClick={onToggleMute}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '14px 16px',
                borderRadius: 12,
                border: `1px solid ${C.borderLight}`,
                background: '#FFFFFF',
                cursor: muteBusy ? 'default' : 'pointer',
                opacity: muteBusy ? 0.75 : 1,
                boxSizing: 'border-box',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <MS name={isMuted ? 'notifications_off' : 'notifications'} size={22} color={isMuted ? C.inkMuted : C.blue} />
                <span style={{ fontSize: 16, fontWeight: 600, color: C.ink }}>
                  {isMuted ? 'Уведомления выключены' : 'Уведомления включены'}
                </span>
              </span>
              <span style={{ fontSize: 14, fontWeight: 600, color: '#8E8E93' }}>{isMuted ? 'Вкл.' : 'Выкл.'}</span>
            </button>
          </div>
        ) : null}

        {/* Info Blocks */}
        <div style={{ display: 'grid', gap: 20 }}>
          <div style={{ background: '#FFFFFF', borderRadius: 12, overflow: 'hidden', boxShadow: '0 1px 2px rgba(0,0,0,0.04)' }}>
            <div style={{ padding: '12px 16px' }}>
              <div style={{ fontSize: 13, color: C.blue, fontWeight: 600, marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.02em' }}>ссылка</div>
              {isEditing && channelView?.type === 'public' ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <span style={{ color: C.inkMuted, fontSize: 17 }}>alem.me/</span>
                  <input
                    value={editUsername}
                    onChange={(e) => setEditUsername(e.target.value)}
                    placeholder="username"
                    style={{
                      fontSize: 17,
                      color: C.blue,
                      background: 'transparent',
                      border: 'none',
                      outline: 'none',
                      flex: 1,
                      padding: '2px 0',
                    }}
                  />
                </div>
              ) : (
                <div
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
                  onClick={() => {
                    const link = `https://alem.me/${channelView?.username || channelView?.id}`
                    void navigator.clipboard.writeText(link)
                  }}
                  title="Копировать ссылку"
                >
                  <div style={{ fontSize: 17, color: C.blue, wordBreak: 'break-all', lineHeight: 1.4 }}>
                    https://alem.me/{channelView?.username || channelView?.id}
                  </div>
                  <MS name="content_copy" size={18} color={C.blue} style={{ flexShrink: 0, marginLeft: 12 }} />
                </div>
              )}
            </div>
            
            {(channelView?.description || isEditing) && (
              <>
                <div style={{ height: 1, background: '#F2F2F7', margin: '0 16px' }} />
                <div style={{ padding: '12px 16px' }}>
                  <div style={{ fontSize: 13, color: '#8E8E93', fontWeight: 600, marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.02em' }}>описание</div>
                  {isEditing ? (
                    <textarea
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      placeholder="Описание канала"
                      style={{
                        fontSize: 17,
                        color: C.ink,
                        background: 'transparent',
                        border: 'none',
                        outline: 'none',
                        width: '100%',
                        resize: 'none',
                        minHeight: 100,
                        fontFamily: 'inherit',
                        lineHeight: 1.4,
                      }}
                    />
                  ) : (
                    <div style={{ fontSize: 17, color: C.ink, whiteSpace: 'pre-wrap', lineHeight: '1.4' }}>{channelView?.description}</div>
                  )}
                </div>
              </>
            )}
          </div>

          {isAdmin && (
            <div style={{ background: '#FFFFFF', borderRadius: 12, overflow: 'hidden', boxShadow: '0 1px 2px rgba(0,0,0,0.04)' }}>
              <MenuRow
                label="Администраторы"
                value={channelAdmins.length}
                icon="security"
                iconBg="#34C759"
                onClick={() => setActiveTab('admins')}
              />
              <div style={{ height: 1, background: '#F2F2F7', margin: '0 16px' }} />
              <MenuRow
                label="Подписчики"
                value={memberCount}
                icon="group"
                iconBg="#007AFF"
                onClick={() => setActiveTab('subscribers')}
              />
            </div>
          )}

          <div style={{ marginTop: 8 }}>
            {!isSubscribed ? (
              <button
                type="button"
                onClick={onSubscribe}
                style={{
                  width: '100%',
                  background: C.blue,
                  color: '#FFFFFF',
                  padding: '16px',
                  borderRadius: 14,
                  fontSize: 17,
                  fontWeight: 600,
                  border: 'none',
                  cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(0,122,255,0.24)',
                  transition: 'transform 0.1s ease',
                }}
              >
                Подписаться
              </button>
            ) : (
              <button
                type="button"
                onClick={onUnsubscribe}
                style={{
                  width: '100%',
                  background: '#FFFFFF',
                  color: '#FF3B30',
                  padding: '16px',
                  borderRadius: 14,
                  fontSize: 17,
                  fontWeight: 500,
                  border: 'none',
                  cursor: 'pointer',
                  boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
                }}
              >
                Покинуть канал
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )

  const renderLists = () => {
    const list = activeTab === 'admins' ? channelAdmins : channelMembers
    const title = activeTab === 'admins' ? 'Администраторы' : 'Подписчики'

    return (
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: '#F2F2F7' }}>
        {renderBackHeader(title, () => setActiveTab('info'))}

        <div style={{ flex: 1, overflowY: 'auto' }}>
          {membersError && (
            <div style={{ padding: '12px 16px', color: '#FF3B30', fontSize: 13, textAlign: 'center' }}>
              {membersError}
            </div>
          )}
          {/* Add member button for admins */}
          {isAdmin && activeTab === 'subscribers' && (
            <div style={{ padding: '16px' }}>
              <button
                type="button"
                onClick={() => setIsAddMembersOpen(true)}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: '12px 16px',
                  background: '#FFFFFF',
                  borderRadius: 12,
                  border: 'none',
                  cursor: 'pointer',
                }}
              >
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 16,
                    background: C.blue,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <MS name="person_add" size={20} color="#FFFFFF" />
                </div>
                <span style={{ fontSize: 16, color: C.blue, fontWeight: 500 }}>Добавить участников</span>
              </button>
            </div>
          )}

          <div style={{ background: '#FFFFFF', borderTop: `1px solid ${C.borderLight}`, borderBottom: `1px solid ${C.borderLight}` }}>
            {(activeTab === 'subscribers' ? isLoadingMembers : isLoadingAdmins) && list.length === 0 && (
              <div style={{ padding: 20, textAlign: 'center', color: C.inkMuted }}>Загрузка...</div>
            )}
            {list.map((member, index) => {
              const isMe = member.userId === currentUserId
              const canManage = isOwner && !isMe

              return (
                <div
                  key={member.userId}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '8px 16px',
                    borderBottom: index === list.length - 1 ? 'none' : `1px solid ${C.borderLight}66`,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setZoomedAvatar({
                        imageUrl: member.userAvatar,
                        initials: getInitials(member.userFullName || 'U'),
                        seed: getSeed(String(member.userId)),
                        title: member.userFullName || 'Пользователь',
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
                    <MessengerAvatar initials={getInitials(member.userFullName || 'U')} imageUrl={member.userAvatar} size={42} seed={getSeed(String(member.userId))} />
                  </button>
                  <div style={{ flex: 1, minWidth: 0, cursor: 'pointer' }} onClick={() => onOpenUserProfile(member.userId)}>
                    <div style={{ fontSize: 16, fontWeight: 500, color: C.ink }}>
                      {member.userFullName || 'Пользователь'} {isMe && '(Вы)'}
                    </div>
                    <div style={{ fontSize: 14, color: '#8E8E93' }}>
                      {member.role === 'owner' ? 'Владелец' : member.role === 'admin' ? 'Админ' : 'Подписчик'}
                    </div>
                  </div>

                  {canManage && (
                    <button
                      type="button"
                      onClick={() => {
                        const newRole = member.role === 'admin' ? 'subscriber' : 'admin'
                        onUpdateMemberRole(member.userId, newRole)
                      }}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: C.blue,
                        fontSize: 14,
                        fontWeight: 500,
                        cursor: 'pointer',
                      }}
                    >
                      {member.role === 'admin' ? 'Снять админа' : 'Сделать админом'}
                    </button>
                  )}

                  {isOwner && !isMe && (
                    <button
                      type="button"
                      onClick={() => onRemoveMember(member.userId)}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: '#FF3B30',
                        padding: 8,
                        cursor: 'pointer',
                      }}
                    >
                      <MS name="person_remove" size={20} />
                    </button>
                  )}
                </div>
              )
            })}
          </div>

          {activeTab === 'subscribers' && memberCount > list.length && onLoadMoreMembers && !isLoadingMembers && (
            <div style={{ padding: 12, textAlign: 'center' }}>
              <button
                type="button"
                onClick={onLoadMoreMembers}
                style={{ background: 'transparent', border: 'none', color: C.blue, fontSize: 15, fontWeight: 600, cursor: 'pointer' }}
              >
                Показать ещё
              </button>
            </div>
          )}

          {activeTab === 'subscribers' && isLoadingMembers && list.length > 0 && (
            <div style={{ padding: 12, textAlign: 'center', color: C.inkMuted, fontSize: 13 }}>Загрузка...</div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 500,
        background: 'rgba(10,22,40,0.24)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 420,
          height: 'min(90vh, 800px)',
          background: '#F2F2F7',
          borderRadius: 28,
          boxShadow: '0 24px 50px rgba(0,0,0,0.16)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          position: 'relative',
        }}
        onClick={(event) => event.stopPropagation()}
      >
        {activeTab === 'info' ? renderMainInfo() : renderLists()}

        {/* Add Members Modal Overlay */}
        {isAddMembersOpen && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: '#FFFFFF',
              zIndex: 100,
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '16px',
                borderBottom: `1px solid ${C.borderLight}`,
              }}
            >
              <button
                onClick={() => setIsAddMembersOpen(false)}
                style={{ background: 'transparent', border: 'none', color: C.blue, fontSize: 17, cursor: 'pointer' }}
              >
                Отмена
              </button>
              <span style={{ fontSize: 17, fontWeight: 600 }}>Новые участники</span>
              <div style={{ width: 60 }} />
            </div>

            <div style={{ padding: '12px 16px' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  background: '#7676801F',
                  borderRadius: 10,
                  padding: '8px 12px',
                }}
              >
                <MS name="search" size={20} color="#3C3C4399" />
                <input
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  placeholder="Поиск пользователей"
                  style={{
                    flex: 1,
                    background: 'transparent',
                    border: 'none',
                    outline: 'none',
                    fontSize: 17,
                    color: C.ink,
                  }}
                />
              </div>
            </div>

            <div style={{ flex: 1, overflowY: 'auto' }}>
              {userSearchError && (
                <div style={{ padding: 16, textAlign: 'center', color: '#FF3B30', fontSize: 14 }}>{userSearchError}</div>
              )}
              {isSearchingUsers ? (
                <div style={{ padding: 20, textAlign: 'center', color: C.inkMuted }}>Загрузка...</div>
              ) : filteredAvailableUsers.length === 0 ? (
                <div style={{ padding: 20, textAlign: 'center', color: C.inkMuted }}>Пользователи не найдены</div>
              ) : (
                filteredAvailableUsers.map((user) => (
                  <button
                    key={user.id}
                    onClick={() => {
                      onAddMembers([user.id])
                      setIsAddMembersOpen(false)
                    }}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      padding: '10px 16px',
                      background: 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <MessengerAvatar initials={getInitials(user.fullName)} imageUrl={user.avatarUrl} size={40} seed={getSeed(String(user.id))} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 16, fontWeight: 500, color: C.ink }}>{user.fullName}</div>
                      <div style={{ fontSize: 14, color: '#8E8E93' }}>@{user.username || 'user'}</div>
                    </div>
                    <MS name="add_circle" size={24} color={C.blue} />
                  </button>
                ))
              )}
            </div>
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
