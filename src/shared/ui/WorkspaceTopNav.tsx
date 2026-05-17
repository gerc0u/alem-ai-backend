/* eslint-disable */
// @ts-nocheck
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  detectAppLocale,
  formatNotificationDateTime,
  getNotificationTranslations,
} from '../notifications/notificationPresentation'
import { canAccessAlemContact } from '../config/alemContactAccess'
import AppModal from './AppModal'
import MaterialSymbol from './MaterialSymbol'
import GradientAvatar from './GradientAvatar'

interface TopNavNotification {
  id: string
  type: string
  title: string
  subtitle: string
  preview?: string
  isRead: boolean
  icon: string
  createdAt?: string
  dateLabel?: string
  sourceName?: string
  sourceSystemCode?: string
  status?: string
  statusLabel?: string
  statusTone?: 'success' | 'warning' | 'error' | 'neutral'
  actionUrl?: string
  fullMessage?: string
  notificationType?: string
  externalMessageId?: string
  applicationNumber?: string
  processedAt?: string
  metadata?: Record<string, any>
}

const NAV_ITEMS = [
  { id: 'home', icon: 'home', label: 'Главная', route: '/dashboard' },
  { id: 'workspace', icon: 'apps', label: 'Workspace', route: '/workspace' },
  { id: 'board', icon: 'view_kanban', label: 'Доска', route: '/board' },
  { id: 'calendar', icon: 'calendar_today', label: 'Календарь', route: '/calendar' },
  { id: 'alemstore', icon: 'storefront', label: 'AlemStore', route: '/alemstore' },
  { id: 'alem-rag', icon: 'auto_awesome', label: 'Alem AI', route: '/alem-rag' },
  { id: 'alemdrive', icon: 'folder_open', label: 'Alem Drive', route: '/drive' },
  { id: 'notes', icon: 'notes', label: 'Заметки', route: '/notes' },
  { id: 'alem-contact', icon: 'contacts', label: 'AlemContact', route: '/alem-contact' },
  { id: 'chat', icon: 'forum', label: 'Сообщения', route: '/messenger' },
]

const NAV_GROUPS: string[][] = [
  ['home', 'workspace', 'board', 'calendar'],
  ['alemstore', 'alem-rag', 'alemdrive'],
  ['notes', 'alem-contact', 'chat'],
]

interface WorkspaceTopNavProps {
  activeNav: string
  setActiveNav: (id: string) => void
  onLogout: () => Promise<void>
  isLoggingOut: boolean
  notifications?: TopNavNotification[]
  onMarkNotificationRead?: (notificationId: string) => Promise<void>
  onMarkAllNotificationsRead?: () => Promise<void>
  userName?: string
  /** Для ограничения раздела AlemContact */
  userEmail?: string
  avatarUrl?: string
  chatUnreadCount?: number
  accessToken?: string | null
}

export default function WorkspaceTopNav({
  activeNav,
  setActiveNav,
  onLogout,
  isLoggingOut,
  notifications = [],
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  userName = 'Пользователь',
  userEmail = '',
  avatarUrl,
  chatUnreadCount = 0,
  accessToken,
}: WorkspaceTopNavProps) {
  const navigate = useNavigate()
  const showAlemContact = canAccessAlemContact(userEmail)
  const [notifOpen, setNotifOpen] = useState(false)
  const [notifRender, setNotifRender] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [selectedNotification, setSelectedNotification] = useState<TopNavNotification | null>(null)

  const [rsvpLoading, setRsvpLoading] = useState(false)
  const [rsvpSuccess, setRsvpSuccess] = useState('')
  const [rsvpError, setRsvpError] = useState('')

  useEffect(() => {
    setRsvpLoading(false)
    setRsvpSuccess('')
    setRsvpError('')
  }, [selectedNotification])

  const handleCalendarRsvp = async (status: 'accepted' | 'declined') => {
    const eventId = selectedNotification?.metadata?.event_id || selectedNotification?.metadata?.eventId
    if (!eventId) {
      setRsvpError('Не удалось определить ID встречи.')
      return
    }
    setRsvpLoading(true)
    setRsvpError('')
    setRsvpSuccess('')

    try {
      const { LocalStorageAuthSessionStore } = await import('../../infrastructure/storage/LocalStorageAuthSessionStore')
      const { authorizedFetch } = await import('../../infrastructure/http/authorizedFetch')
      const sessionStore = new LocalStorageAuthSessionStore()

      await authorizedFetch(sessionStore, `/api/v1/calendar/events/${eventId}/respond`, {
        method: 'POST',
        body: JSON.stringify({ status, comment: '' }),
      })

      setRsvpSuccess(
        status === 'accepted'
          ? 'Вы успешно приняли приглашение на встречу!'
          : 'Вы отклонили приглашение на встречу.'
      )

      if (onMarkNotificationRead && selectedNotification?.id) {
        void onMarkNotificationRead(selectedNotification.id)
      }
    } catch (err: any) {
      console.error(err)
      setRsvpError(err?.message || 'Не удалось отправить ответ на приглашение.')
    } finally {
      setRsvpLoading(false)
    }
  }

  const notifRef = useRef<HTMLDivElement>(null)
  const profileRef = useRef<HTMLDivElement>(null)
  const locale = detectAppLocale()
  const t = getNotificationTranslations(locale)

  const unread = notifications.filter((n) => !n.isRead).length
  const initials =
    userName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('') || 'U'

  const handleMarkAsRead = async (notificationId: string) => {
    if (!onMarkNotificationRead) return
    await onMarkNotificationRead(notificationId).catch(() => undefined)
  }

  const handleMarkAllAsRead = async () => {
    if (!onMarkAllNotificationsRead) return
    await onMarkAllNotificationsRead().catch(() => undefined)
  }

  const badgeClassName = (tone?: TopNavNotification['statusTone']) => {
    switch (tone) {
      case 'success':
        return 'border-[#B7E4CC] bg-[#EAFBF2] text-[#157347]'
      case 'warning':
        return 'border-[#F4D8A6] bg-[#FFF7E8] text-[#9A6700]'
      case 'error':
        return 'border-[#F5B5B5] bg-[#FFF0F0] text-[#C53030]'
      default:
        return 'border-[#D9E3F0] bg-[#F5F8FC] text-[#5F728C]'
    }
  }

  const openActionUrl = (actionUrl: string) => {
    if (/^https?:\/\//i.test(actionUrl)) {
      window.location.assign(actionUrl)
      return
    }

    if (actionUrl.startsWith('/')) {
      navigate(actionUrl)
      setNotifOpen(false)
      setNotifRender(false)
      setSelectedNotification(null)
      return
    }

    window.location.assign(actionUrl)
  }

  const handleOpenNotification = async (notification: TopNavNotification) => {
    await handleMarkAsRead(notification.id)

    if (notification.actionUrl) {
      openActionUrl(notification.actionUrl)
      return
    }

    setSelectedNotification(notification)
  }

  const handleNav = (item: typeof NAV_ITEMS[0]) => {
    if (item.isExternal) {
      const url = new URL(item.route)
      if (accessToken) {
        url.searchParams.set('token', accessToken)
      }
      window.open(url.toString(), '_blank', 'noopener,noreferrer')
      return
    }

    setActiveNav(item.id)
    navigate(item.route)
    setNotifOpen(false)
    setProfileOpen(false)
    setMobileMenuOpen(false)
  }

  const handleOverlayClick = () => {
    setNotifOpen(false)
    setProfileOpen(false)
    setMobileMenuOpen(false)
  }

  const openNotifications = () => {
    setNotifRender(true)
    requestAnimationFrame(() => {
      setNotifOpen(true)
    })
  }

  const closeNotifications = () => {
    setNotifOpen(false)
  }

  const toggleNotifications = () => {
    if (notifOpen) {
      closeNotifications()
      return
    }
    setProfileOpen(false)
    setMobileMenuOpen(false)
    openNotifications()
  }

  useEffect(() => {
    if (notifOpen) return
    if (!notifRender) return
    const timeout = window.setTimeout(() => setNotifRender(false), 220)
    return () => window.clearTimeout(timeout)
  }, [notifOpen, notifRender])

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notifOpen && notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setNotifOpen(false)
      }
      if (profileOpen && profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [notifOpen, profileOpen])

  return (
    <>
      {(notifOpen || profileOpen || mobileMenuOpen) && (
        <div className="fixed inset-0 z-[490] bg-black/5 lg:hidden" onClick={handleOverlayClick} />
      )}

      <header className="sticky top-0 z-[500] bg-transparent px-2.5 py-2">
        <div className="mx-auto flex h-20 max-w-[1780px] items-center rounded-2xl border border-[#E8EDF5] bg-white px-3 shadow-[0_6px_20px_rgba(10,22,40,0.06)]">
        <div className="flex items-center gap-2 lg:gap-4 flex-1 lg:flex-initial">
          <button
            onClick={() => { setMobileMenuOpen(!mobileMenuOpen); closeNotifications(); setProfileOpen(false) }}
            className="flex h-9 w-9 items-center justify-center rounded-lg lg:hidden hover:bg-slate-100 transition-colors"
          >
            <MaterialSymbol name={mobileMenuOpen ? 'close' : 'menu'} size={24} color="#374C6B" />
          </button>
          
          <div
            className="flex shrink-0 cursor-pointer items-center gap-2 lg:gap-3 lg:border-r border-[#EDF2F8] pr-4 lg:pr-6"
            onClick={() => handleNav(NAV_ITEMS[0])}
          >
            <img src={`${import.meta.env.BASE_URL}logo.png`} alt="Alem logo" className="h-10 lg:h-12 w-auto object-contain" />
            <span className="hidden sm:inline text-[14px] lg:text-[15px] font-bold tracking-[-0.01em] text-[#0A1628] whitespace-nowrap">
              Alem Workspace
            </span>
          </div>
        </div>

        <nav className="hidden lg:flex flex-1 items-center justify-center px-2 h-full min-w-0">
          <div className="no-scrollbar flex h-full items-center overflow-x-auto bg-transparent px-4 py-4 gap-1">
          {NAV_GROUPS.map((groupIds, groupIndex) => (
            <div key={`group-${groupIndex}`} className="flex items-stretch">
              {groupIds
                .filter((itemId) => itemId !== 'alem-contact' || showAlemContact)
                .map((itemId) => {
                const item = NAV_ITEMS.find((navItem) => navItem.id === itemId)
                if (!item) return null
            const isActive = activeNav === item.id
            const isAiNav = Boolean(item.isAi)
            const itemBadge = item.id === 'chat' ? chatUnreadCount : item.badge
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item)}
                className={[
                  'group relative flex h-14 min-w-[56px] xl:min-w-[92px] flex-col items-center justify-center gap-1 rounded-2xl px-2 xl:px-4 py-1 text-center transition-all duration-150 overflow-visible',
                  'cursor-pointer border-0 font-[inherit]',
                  isAiNav
                    ? [
                        'rounded-lg xl:px-4',
                        'bg-transparent',
                        isActive
                          ? 'text-[#0A1628] bg-[#F2F7FF]'
                          : 'text-[#6D28D9] hover:bg-[#F8FAFF]',
                      ].join(' ')
                    : [
                        'bg-transparent',
                        isActive
                          ? 'bg-[#F3F8FF] text-[#0F4EA3] font-bold shadow-[0_0_0_1px_rgba(210,226,248,0.9),0_4px_12px_rgba(30,136,229,0.08)]'
                          : 'text-[#6E819F] hover:bg-[#F8FAFF] hover:text-[#3E5678]',
                      ].join(' '),
                ].join(' ')}
              >
                <div className="relative">
                  <span
                    className={[
                      'inline-flex h-7 w-7 items-center justify-center rounded-md transition-all duration-150',
                      isAiNav
                        ? isActive
                          ? 'bg-violet-100/70'
                          : 'bg-transparent group-hover:bg-violet-50/70'
                        : isActive
                          ? 'bg-[#E7F1FF]'
                          : 'bg-transparent group-hover:bg-[#EEF4FF]',
                    ].join(' ')}
                  >
                    <MaterialSymbol
                      name={item.icon}
                      size={19}
                      color={
                        isAiNav
                          ? isActive
                            ? '#1E88E5'
                            : '#7C3AED'
                          : isActive
                            ? '#1E88E5'
                            : 'currentColor'
                      }
                    />
                  </span>
                  {itemBadge ? (
                    <span className="absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full border border-white bg-[#C53030] px-1 text-[9px] font-bold text-white shadow-[0_2px_6px_rgba(197,48,48,0.35)]">
                      {itemBadge > 99 ? '99+' : itemBadge}
                    </span>
                  ) : null}
                </div>
                <span
                  className={[
                    'hidden xl:flex flex-col items-center justify-center gap-1 text-[11px] leading-none tracking-[0.01em]',
                    isActive ? 'font-bold' : 'font-semibold',
                    isAiNav && !isActive
                      ? 'bg-gradient-to-r from-violet-700 via-fuchsia-600 to-indigo-600 bg-clip-text text-transparent'
                      : '',
                  ].join(' ')}
                >
                  <span className="flex items-center justify-center gap-1">
                    {item.label}
                    {isAiNav ? (
                      <span
                        className="shrink-0 rounded-md bg-gradient-to-r from-violet-600 to-fuchsia-600 px-1 py-0.5 text-[8px] font-extrabold uppercase tracking-wider text-white shadow-sm"
                        title="Искусственный интеллект"
                      >
                        ИИ
                      </span>
                    ) : null}
                  </span>
                  {isActive ? (
                    <span className="mt-0.5 h-1.5 w-1.5 rounded-full bg-[#2C8FFF] ring-2 ring-[#EAF3FF]" />
                  ) : null}
                </span>
              </button>
            )
              })}
              {groupIndex < NAV_GROUPS.length - 1 ? (
                <span className="mx-2 my-1.5 w-px rounded-full bg-[#E9EEF6]" aria-hidden />
              ) : null}
            </div>
          ))}
          </div>
        </nav>

        <div className="flex shrink-0 items-center gap-2 lg:gap-3 rounded-xl border border-[#E6ECF5] bg-white p-1 lg:p-1.5 ml-auto">
          <div className="relative" ref={notifRef}>
            <button
              onClick={toggleNotifications}
              className={[
                'relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border-0 transition-all duration-200',
                notifOpen ? 'bg-white text-[#1E88E5] shadow-sm' : 'bg-transparent text-[#6B7F99] hover:bg-white/80 hover:text-[#374C6B]',
              ].join(' ')}
            >
              <MaterialSymbol name="notifications" size={20} color="currentColor" />
              {unread > 0 && (
                <span className="absolute top-1.75 right-1.5 h-2 w-2 rounded-full border-2 border-white bg-[#C53030]" />
              )}
            </button>

            {notifRender && (
              <div
                className={[
                  'absolute top-11.5 right-0 z-300 w-[min(560px,calc(100vw-16px))] max-w-[calc(100vw-16px)] overflow-hidden rounded-xl border border-[#DDE3EE] bg-white shadow-[0_12px_48px_rgba(10,22,40,0.14)] transition-all duration-220 ease-out sm:w-140 sm:max-w-140',
                  notifOpen ? 'translate-y-0 scale-100 opacity-100' : '-translate-y-2 scale-[0.98] opacity-0 pointer-events-none',
                ].join(' ')}
              >
                <div className="flex items-center justify-between border-b border-[#EAEFF8] px-4 py-3 sm:px-5">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-extrabold text-[#0A1628]">{t.notifications}</span>
                    {unread > 0 && (
                      <span className="rounded-lg bg-[#C53030] px-1.75 py-px text-[10px] font-bold text-white">{unread} {t.newItems}</span>
                    )}
                  </div>
                  <span
                    className="cursor-pointer text-[11px] font-semibold text-[#1E88E5] hover:underline whitespace-nowrap"
                    onClick={() => { void handleMarkAllAsRead() }}
                  >
                    {t.allRead}
                  </span>
                </div>

                <div className="max-h-[70vh] overflow-y-auto sm:max-h-[72vh]">
                  {notifications.map((n, i) => (
                    <div
                      key={`${n.id}-${n.type}`}
                      onClick={() => { void handleOpenNotification(n) }}
                      className={[
                        'flex cursor-pointer items-start gap-3 px-4 py-3 transition-all duration-200 hover:bg-[#F2F5FA] sm:px-5',
                        !n.isRead ? 'bg-[#F6F9FF]' : 'bg-transparent',
                        i < notifications.length - 1 ? 'border-b border-[#EAEFF8]' : '',
                      ].join(' ')}
                      style={{
                        transitionDelay: notifOpen ? `${Math.min(i, 6) * 16}ms` : '0ms',
                        transform: notifOpen ? 'translateY(0)' : 'translateY(-2px)',
                        opacity: notifOpen ? 1 : 0.94,
                      }}
                    >
                      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] ${n.isRead ? 'bg-[#F2F5FA]' : 'bg-[#EBF4FE]'}`}>
                        <MaterialSymbol name={n.icon} size={17} color={n.isRead ? '#8497B4' : '#1E88E5'} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-3">
                          <div className={`min-w-0 text-xs text-[#0A1628] ${n.isRead ? 'font-semibold' : 'font-bold'}`}>{n.title}</div>
                          <div className="shrink-0 text-[10px] font-medium text-[#7B8CA6]">
                            {n.dateLabel || (n.createdAt ? formatNotificationDateTime(n.createdAt, locale) : '')}
                          </div>
                        </div>
                        <div className="mt-1 wrap-break-word text-[11px] leading-[1.45] text-[#5F728C]">
                          {n.preview || n.subtitle}
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          {n.sourceName ? (
                            <span className="rounded-full border border-[#D9E3F0] bg-[#F5F8FC] px-2 py-0.5 text-[10px] font-semibold text-[#556987]">
                              {t.source}: {n.sourceName}
                            </span>
                          ) : null}
                          {n.statusLabel ? (
                            <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badgeClassName(n.statusTone)}`}>
                              {t.status}: {n.statusLabel}
                            </span>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation()
                            void handleOpenNotification(n)
                          }}
                          className="mt-2 text-[11px] font-semibold text-[#1E88E5] hover:underline"
                        >
                          {t.details}
                        </button>
                      </div>
                      {!n.isRead && <div className="mt-1.5 h-1.75 w-1.75 shrink-0 rounded-full bg-[#1E88E5]" />}
                    </div>
                  ))}

                  {notifications.length === 0 && (
                    <div className="px-4 py-4 text-xs text-[#8497B4] sm:px-5">{t.noNotifications}</div>
                  )}
                </div>

                {/* <div className="border-t border-[#EAEFF8] px-5 py-3 text-center">
                  <span className="cursor-pointer text-xs font-bold text-[#1E88E5] hover:underline">
                    Все уведомления →
                  </span>
                </div> */}
              </div>
            )}
          </div>

          <div className="h-7 w-px shrink-0 self-center rounded-full bg-[#D5DEEA]/90" aria-hidden />

          <div className="relative" ref={profileRef}>
            <button
              onClick={() => { setProfileOpen(!profileOpen); closeNotifications(); setMobileMenuOpen(false) }}
              className={[
                'flex h-9 cursor-pointer items-center gap-2 rounded-xl border-0 px-1.5 font-[inherit] text-[#0A1628] transition-all duration-200',
                profileOpen ? 'bg-white shadow-sm' : 'bg-transparent hover:bg-white/80',
              ].join(' ')}
            >
              <GradientAvatar initials={initials} src={avatarUrl} size={32} seed={0} />
              <div className="hidden text-left md:block">
                <div className="text-[12px] font-bold leading-none text-[#0A1628]">{userName}</div>
              </div>
              <MaterialSymbol name="expand_more" size={16} color="#8497B4" />
            </button>

            {profileOpen && (
              <div className="absolute top-11.5 right-0 z-300 w-55 overflow-hidden rounded-xl border border-[#DDE3EE] bg-white shadow-[0_12px_48px_rgba(10,22,40,0.14)]">
                <div className="flex items-center gap-3 border-b border-[#EAEFF8] px-4 py-3.5">
                  <GradientAvatar initials={initials} src={avatarUrl} size={36} seed={0} />
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-bold text-[#0A1628]">{userName}</div>
                  </div>
                </div>

                <div className="py-1">
                  <button
                    onClick={() => {
                      setProfileOpen(false)
                      setActiveNav('profile')
                      navigate('/profile')
                    }}
                    className="flex w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left text-[13px] text-[#374C6B] transition-colors hover:bg-[#F2F5FA] border-0 bg-transparent font-[inherit]"
                  >
                    <MaterialSymbol name="badge" size={16} color="#8497B4" />
                    Мой профиль
                  </button>
                </div>

                <div className="border-t border-[#EAEFF8] py-1">
                  <button
                    onClick={() => { setProfileOpen(false); void onLogout() }}
                    disabled={isLoggingOut}
                    className="flex w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left text-[13px] text-[#C53030] transition-colors hover:bg-[#FEF0F0] disabled:opacity-60 border-0 bg-transparent font-[inherit]"
                  >
                    <MaterialSymbol name="logout" size={16} color="#C53030" />
                    {isLoggingOut ? 'Выход...' : 'Выйти'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
        </div>
      </header>

      {selectedNotification ? (
        <AppModal title={selectedNotification.title} onClose={() => setSelectedNotification(null)} maxWidth={640}>
          {(() => {
            const isCalendarInvite =
              (selectedNotification.type === 'calendar_invite' ||
                selectedNotification.notificationType === 'calendar_invite' ||
                selectedNotification.type === 'calendar_event_created' ||
                selectedNotification.type === 'calendar_event_updated') &&
              Boolean(selectedNotification.metadata?.event_id || selectedNotification.metadata?.eventId)

            return (
              <div className="space-y-4">
                <div className="text-[14px] font-semibold leading-6 text-[#0A1628]">
                  {selectedNotification.fullMessage || selectedNotification.preview || selectedNotification.subtitle}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {selectedNotification.sourceName ? (
                    <span className="rounded-full border border-[#D9E3F0] bg-[#F5F8FC] px-2.5 py-1 text-[11px] font-semibold text-[#556987]">
                      {t.source}: {selectedNotification.sourceName}
                    </span>
                  ) : null}
                  {selectedNotification.statusLabel ? (
                    <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${badgeClassName(selectedNotification.statusTone)}`}>
                      {t.status}: {selectedNotification.statusLabel}
                    </span>
                  ) : null}
                </div>

                {isCalendarInvite && (
                  <div className="rounded-2xl border border-[#E7EDF6] bg-[#F8FAFC] p-4 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-[#374C6B]">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-100 text-[#1E88E5]">
                        <MaterialSymbol name="event" size={14} color="currentColor" />
                      </span>
                      ВАШ ОТВЕТ НА ПРИГЛАШЕНИЕ
                    </div>

                    {rsvpSuccess ? (
                      <div className="flex items-center gap-2 text-[13px] font-semibold text-emerald-600 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                        <MaterialSymbol name="check_circle" size={18} color="currentColor" />
                        {rsvpSuccess}
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            disabled={rsvpLoading}
                            onClick={() => handleCalendarRsvp('accepted')}
                            className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-xs py-2.5 transition-all duration-200 shadow-sm hover:shadow"
                          >
                            {rsvpLoading ? (
                              <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
                            ) : (
                              <MaterialSymbol name="check" size={14} color="currentColor" />
                            )}
                            Принять встречу
                          </button>

                          <button
                            type="button"
                            disabled={rsvpLoading}
                            onClick={() => handleCalendarRsvp('declined')}
                            className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-rose-50 hover:bg-rose-100 disabled:opacity-60 border border-rose-200 text-rose-600 font-bold text-xs py-2.5 transition-all duration-200"
                          >
                            {rsvpLoading ? (
                              <span className="h-3 w-3 animate-spin rounded-full border-2 border-rose-600 border-t-transparent" />
                            ) : (
                              <MaterialSymbol name="close" size={14} color="currentColor" />
                            )}
                            Отклонить встречу
                          </button>
                        </div>

                        {rsvpError && (
                          <div className="text-[11px] font-semibold text-rose-600 bg-rose-50 border border-rose-100 rounded-lg p-2.5">
                            {rsvpError}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

            <div className="grid gap-3 rounded-2xl border border-[#E7EDF6] bg-[#FBFCFE] p-4 sm:grid-cols-2">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#8A9BB5]">{t.receivedAt}</div>
                <div className="mt-1 text-[13px] font-medium text-[#0A1628]">
                  {selectedNotification.createdAt ? formatNotificationDateTime(selectedNotification.createdAt, locale) : '-'}
                </div>
              </div>
              {selectedNotification.processedAt ? (
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#8A9BB5]">{t.processedAt}</div>
                  <div className="mt-1 text-[13px] font-medium text-[#0A1628]">
                    {formatNotificationDateTime(selectedNotification.processedAt, locale)}
                  </div>
                </div>
              ) : null}
              {selectedNotification.sourceName ? (
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#8A9BB5]">{t.sourceSystemName}</div>
                  <div className="mt-1 text-[13px] font-medium text-[#0A1628]">{selectedNotification.sourceName}</div>
                </div>
              ) : null}
              {selectedNotification.sourceSystemCode ? (
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#8A9BB5]">{t.sourceSystemCode}</div>
                  <div className="mt-1 text-[13px] font-medium text-[#0A1628]">{selectedNotification.sourceSystemCode}</div>
                </div>
              ) : null}
              {selectedNotification.externalMessageId ? (
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#8A9BB5]">{t.externalMessageId}</div>
                  <div className="mt-1 break-all text-[13px] font-medium text-[#0A1628]">{selectedNotification.externalMessageId}</div>
                </div>
              ) : null}
              {selectedNotification.applicationNumber ? (
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#8A9BB5]">{t.applicationNumber}</div>
                  <div className="mt-1 text-[13px] font-medium text-[#0A1628]">{selectedNotification.applicationNumber}</div>
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedNotification(null)}
                className="rounded-xl border border-[#D9E3F0] px-4 py-2 text-[13px] font-semibold text-[#52637D] transition hover:bg-[#F6F8FB]"
              >
                {t.close}
              </button>
              {selectedNotification.actionUrl ? (
                <button
                  type="button"
                  onClick={() => openActionUrl(selectedNotification.actionUrl!)}
                  className="rounded-xl bg-[#1E88E5] px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-[#166FC2]"
                >
                  {t.open}
                </button>
              ) : null}
            </div>
          </div>
            )
          })()}
        </AppModal>
      ) : null}

      {/* Mobile Drawer */}
      <div
        className={[
          'fixed top-14 bottom-0 left-0 z-[500] w-72 transform bg-white shadow-xl transition-transform duration-300 ease-in-out lg:hidden',
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full',
        ].join(' ')}
      >
        <div className="flex flex-col gap-1 p-3">
          {NAV_ITEMS.filter((item) => item.id !== 'alem-contact' || showAlemContact).map((item) => {
            const isActive = activeNav === item.id
            const isAiNav = Boolean(item.isAi)
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item)}
                className={[
                  'flex items-center gap-3 rounded-xl px-4 py-3.5 text-left transition-all',
                  isAiNav && !isActive
                    ? 'bg-gradient-to-r from-violet-50 to-sky-50 font-semibold text-violet-900 ring-1 ring-violet-200/70 shadow-sm'
                    : isActive
                      ? 'bg-blue-50 text-blue-700 font-bold'
                      : 'text-[#46618D] font-semibold hover:bg-slate-50',
                ].join(' ')}
              >
                <MaterialSymbol
                  name={item.icon}
                  size={22}
                  color={isAiNav ? (isActive ? '#1E88E5' : '#7C3AED') : isActive ? '#1E88E5' : 'currentColor'}
                />
                <span className={`text-sm flex min-w-0 flex-1 items-center gap-2 ${isAiNav && !isActive ? 'bg-gradient-to-r from-violet-800 to-fuchsia-700 bg-clip-text text-transparent font-bold' : ''}`}>
                  {item.label}
                  {isAiNav ? (
                    <span className="shrink-0 rounded-md bg-gradient-to-r from-violet-600 to-fuchsia-600 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white">
                      ИИ
                    </span>
                  ) : null}
                </span>
                {isActive && (
                   <div className="ml-auto h-1.5 w-1.5 rounded-full bg-blue-600" />
                )}
              </button>
            )
          })}
        </div>
      </div>
    </>
  )
}
