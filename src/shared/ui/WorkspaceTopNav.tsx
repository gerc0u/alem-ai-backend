/* eslint-disable */
// @ts-nocheck
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import MaterialSymbol from './MaterialSymbol'
import GradientAvatar from './GradientAvatar'

interface TopNavNotification {
  id: string
  type: string
  title: string
  subtitle: string
  isRead: boolean
  icon: string
}

const NAV_ITEMS = [
  { id: 'home', icon: 'home', label: 'Главная', route: '/dashboard' },
  { id: 'workspace', icon: 'apps', label: 'Workspace', route: '/workspace' },
  { id: 'board', icon: 'view_kanban', label: 'Board', route: '/board' },
  { id: 'calendar', icon: 'calendar_today', label: 'Calendar', route: '/calendar' },
  { id: 'alemstore', icon: 'storefront', label: 'AlemStore', route: '/alemstore' },
  { id: 'alem-rag', icon: 'auto_awesome', label: 'Alem AI', route: '/alem-rag' },
  { id: 'alemdrive', icon: 'folder_open', label: 'Alem Drive', route: '/drive' },
  { id: 'notes', icon: 'notes', label: 'Заметки', route: '/notes' },
  { id: 'chat', icon: 'forum', label: 'Сообщения', route: '/messenger' },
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
  avatarUrl,
  chatUnreadCount = 0,
  accessToken,
}: WorkspaceTopNavProps) {
  const navigate = useNavigate()
  const [notifOpen, setNotifOpen] = useState(false)
  const [notifRender, setNotifRender] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const notifRef = useRef<HTMLDivElement>(null)
  const profileRef = useRef<HTMLDivElement>(null)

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

      <header className="sticky top-0 z-[500] flex h-14 items-center border-b border-[#DDE3EE] bg-white px-4 shadow-[0_1px_3px_rgba(10,22,40,0.06)]">
        <div className="flex items-center gap-2 lg:gap-4 flex-1 lg:flex-initial">
          <button
            onClick={() => { setMobileMenuOpen(!mobileMenuOpen); closeNotifications(); setProfileOpen(false) }}
            className="flex h-9 w-9 items-center justify-center rounded-lg lg:hidden hover:bg-slate-100 transition-colors"
          >
            <MaterialSymbol name={mobileMenuOpen ? 'close' : 'menu'} size={24} color="#374C6B" />
          </button>
          
          <div
            className="flex shrink-0 cursor-pointer items-center gap-2.5 pr-4"
            onClick={() => handleNav(NAV_ITEMS[0])}
          >
            <img src={`${import.meta.env.BASE_URL}logo.png`} alt="Alem logo" className="h-15 w-auto object-contain" />
            <span className="hidden sm:inline text-[15px] font-bold tracking-[-0.01em] text-[#0A1628]">
              Alem Workspace
            </span>
          </div>
        </div>

        <nav className="hidden lg:flex flex-1 items-stretch justify-center gap-1">
          {NAV_ITEMS.map((item) => {
            const isActive = activeNav === item.id
            const isAiNav = Boolean(item.isAi)
            const itemBadge = item.id === 'chat' ? chatUnreadCount : item.badge
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item)}
                className={[
                  'relative flex flex-col items-center justify-center gap-0.5 px-2 xl:px-5 py-1 text-center transition-all duration-200',
                  'cursor-pointer border-0 font-[inherit]',
                  isAiNav
                    ? [
                        'rounded-xl xl:px-4',
                        'bg-gradient-to-br from-violet-50 via-white to-sky-50',
                        'shadow-[0_2px_14px_rgba(124,58,237,0.12),inset_0_0_0_1px_rgba(167,139,250,0.35)]',
                        isActive
                          ? 'text-[#0A1628] ring-1 ring-[#1E88E5]/35'
                          : 'text-[#6D28D9] hover:shadow-[0_4px_18px_rgba(124,58,237,0.18)] hover:ring-1 hover:ring-violet-300/60',
                      ].join(' ')
                    : [
                        'bg-transparent',
                        isActive
                          ? 'text-[#0A1628]'
                          : 'text-[#8497B4] hover:text-[#374C6B]',
                      ].join(' '),
                ].join(' ')}
              >
                <div className="relative">
                  <MaterialSymbol
                    name={item.icon}
                    size={20}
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
                  {itemBadge ? (
                    <span className="absolute -top-1 -right-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[#C53030] px-0.75 text-[9px] font-bold text-white">
                      {itemBadge > 99 ? '99+' : itemBadge}
                    </span>
                  ) : null}
                </div>
                <span
                  className={[
                    'hidden xl:flex items-center justify-center gap-1 text-[11px] font-semibold leading-none',
                    isAiNav && !isActive
                      ? 'bg-gradient-to-r from-violet-700 via-fuchsia-600 to-indigo-600 bg-clip-text text-transparent'
                      : '',
                  ].join(' ')}
                >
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

                {isActive && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-t-full bg-[#1E88E5]" />
                )}
              </button>
            )
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2 rounded-2xl border border-[#E2E8F2] bg-[#F4F7FB] p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]">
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
                    <span className="text-[13px] font-extrabold text-[#0A1628]">Уведомления</span>
                    {unread > 0 && (
                      <span className="rounded-lg bg-[#C53030] px-1.75 py-px text-[10px] font-bold text-white">{unread} новых</span>
                    )}
                  </div>
                  <span
                    className="cursor-pointer text-[11px] font-semibold text-[#1E88E5] hover:underline whitespace-nowrap"
                    onClick={() => { void handleMarkAllAsRead() }}
                  >
                    Все прочитаны
                  </span>
                </div>

                <div className="max-h-[70vh] overflow-y-auto sm:max-h-[72vh]">
                  {notifications.map((n, i) => (
                    <div
                      key={`${n.id}-${n.type}`}
                      onClick={() => { void handleMarkAsRead(n.id) }}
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
                        <div className={`mb-0.5 text-xs text-[#0A1628] ${n.isRead ? 'font-medium' : 'font-bold'}`}>{n.title}</div>
                        <div className="wrap-break-word text-[11px] text-[#8497B4]">{n.subtitle}</div>
                      </div>
                      {!n.isRead && <div className="mt-1.5 h-1.75 w-1.75 shrink-0 rounded-full bg-[#1E88E5]" />}
                    </div>
                  ))}

                  {notifications.length === 0 && (
                    <div className="px-4 py-4 text-xs text-[#8497B4] sm:px-5">Нет уведомлений</div>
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
      </header>

      {/* Mobile Drawer */}
      <div
        className={[
          'fixed top-14 bottom-0 left-0 z-[500] w-72 transform bg-white shadow-xl transition-transform duration-300 ease-in-out lg:hidden',
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full',
        ].join(' ')}
      >
        <div className="flex flex-col gap-1 p-3">
          {NAV_ITEMS.map((item) => {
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
