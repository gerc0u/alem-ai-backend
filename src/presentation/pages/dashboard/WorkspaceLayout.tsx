/* eslint-disable */
// @ts-nocheck
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { LogoutUseCase } from '../../../application/use-cases/auth/LogoutUseCase'
import { NotificationRealtimeClient } from '../../../infrastructure/notifications/NotificationRealtimeClient'
import { HttpAuthRepository } from '../../../infrastructure/repositories/HttpAuthRepository'
import { HttpChatRepository } from '../../../infrastructure/repositories/HttpChatRepository'
import { LocalStorageAuthSessionStore } from '../../../infrastructure/storage/LocalStorageAuthSessionStore'
import TopNavLayout from '../../../shared/ui/TopNavLayout'
import WorkspaceTopNav from '../../../shared/ui/WorkspaceTopNav'
import { AUTH_SESSION_EXPIRED_EVENT, type AuthSessionExpiredDetail } from '../../../shared/auth/authSessionEvents'
import { consumeAuthFlashNotice, storeAuthFlashNotice, type AuthFlashNotice } from '../../../shared/auth/authFlashNotice'
import { C } from './model/constants'
import { createAuthController } from '../../auth/createAuthController'
import { CallManagerProvider } from '../../calls/CallManagerContext'
import { createHomeDashboardController } from '../../dashboard/createHomeDashboardController'
import { getDefaultHomeDashboardViewModel } from '../../view-models/HomeDashboardViewModel'
import { createNotificationController } from '../../notifications/createNotificationController'
import type { NotificationItemViewModel } from '../../view-models/NotificationViewModel'

const MESSENGER_UNREAD_COUNT_EVENT = 'messenger:unread-count-changed'

const flashNoticeStyles: Record<AuthFlashNotice['kind'], { bg: string; border: string; text: string }> = {
  info: { bg: '#EEF6FF', border: '#BFDBFE', text: '#1D4ED8' },
  warning: { bg: '#FFF7ED', border: '#FED7AA', text: '#9A3412' },
  error: { bg: '#FEF2F2', border: '#FECACA', text: '#B91C1C' },
}

const parseEventTimestamp = (input: unknown): string => {
  if (typeof input === 'string' && input) {
    const date = new Date(input)
    if (!Number.isNaN(date.getTime())) {
      return date.toISOString()
    }
  }

  if (typeof input === 'number') {
    const normalized = input > 1e12 ? input : input * 1000
    const date = new Date(normalized)
    if (!Number.isNaN(date.getTime())) {
      return date.toISOString()
    }
  }

  return new Date().toISOString()
}

const toReadableDate = (iso: string): string => {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return 'сейчас'
  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const getRealtimeIcon = (eventType: string): string => {
  if (eventType.includes('call')) return 'call'
  if (eventType.includes('message') || eventType === 'typing') return 'forum'
  if (eventType.includes('chat')) return 'forum'
  if (eventType.includes('status')) return 'badge'
  return 'notifications'
}

const toRealtimeNotification = (event: Record<string, unknown>): NotificationItemViewModel | null => {
  const eventType = typeof event.type === 'string' ? event.type : ''
  if (!eventType) return null

  const eventContent = event.content && typeof event.content === 'object' ? (event.content as Record<string, unknown>) : {}
  const conversationId = typeof event.conversation_id === 'string'
    ? event.conversation_id
    : typeof event.conversationId === 'string'
      ? event.conversationId
      : ''
  const messageId = typeof event.message_id === 'string'
    ? event.message_id
    : typeof event.messageId === 'string'
      ? event.messageId
      : ''
  const createdAt = parseEventTimestamp(event.created_at ?? event.timestamp)
  const senderName = typeof eventContent.from_name === 'string'
    ? eventContent.from_name
    : typeof eventContent.sender_name === 'string'
      ? eventContent.sender_name
      : 'Система'
  const roomName = typeof eventContent.room_name === 'string' ? eventContent.room_name : ''
  const callRoom = typeof eventContent.room_id === 'string' ? eventContent.room_id : ''
  const idParts = [
    eventType,
    typeof event.id === 'string' ? event.id : '',
    messageId,
    conversationId,
    createdAt,
  ].filter(Boolean)
  const fallbackId = `ws-${idParts.join(':')}`

  switch (eventType) {
    case 'new_message':
      return {
        id: fallbackId,
        type: eventType,
        title: 'Новое сообщение',
        subtitle: `${senderName}${roomName ? ` · ${roomName}` : ''} · ${toReadableDate(createdAt)}`,
        isRead: false,
        icon: getRealtimeIcon(eventType),
        createdAt,
      }
    case 'incoming_call':
      return {
        id: fallbackId,
        type: eventType,
        title: 'Входящий звонок',
        subtitle: `${senderName}${callRoom ? ` · ${callRoom}` : ''} · ${toReadableDate(createdAt)}`,
        isRead: false,
        icon: getRealtimeIcon(eventType),
        createdAt,
      }
    case 'typing':
      return {
        id: fallbackId,
        type: eventType,
        title: 'Набор текста',
        subtitle: `${senderName} печатает...`,
        isRead: true,
        icon: getRealtimeIcon(eventType),
        createdAt,
      }
    case 'message_deleted':
      return {
        id: fallbackId,
        type: eventType,
        title: 'Сообщение удалено',
        subtitle: `${roomName || 'Чат'} · ${toReadableDate(createdAt)}`,
        isRead: true,
        icon: getRealtimeIcon(eventType),
        createdAt,
      }
    case 'chat_hidden':
      return {
        id: fallbackId,
        type: eventType,
        title: 'Чат скрыт',
        subtitle: `${roomName || 'Диалог'} · ${toReadableDate(createdAt)}`,
        isRead: true,
        icon: getRealtimeIcon(eventType),
        createdAt,
      }
    case 'user_status':
      return {
        id: fallbackId,
        type: eventType,
        title: 'Статус пользователя',
        subtitle: `${senderName} · ${toReadableDate(createdAt)}`,
        isRead: true,
        icon: getRealtimeIcon(eventType),
        createdAt,
      }
    case 'message':
      return {
        id: fallbackId,
        type: eventType,
        title: 'Уведомление',
        subtitle: `${senderName} · ${toReadableDate(createdAt)}`,
        isRead: false,
        icon: getRealtimeIcon(eventType),
        createdAt,
      }
    default:
      return null
  }
}

const mergeNotifications = (
  previous: NotificationItemViewModel[],
  incoming: NotificationItemViewModel,
): NotificationItemViewModel[] => {
  const byId = new Map<string, NotificationItemViewModel>()
  previous.forEach((item) => {
    byId.set(item.id, item)
  })

  const existing = byId.get(incoming.id)
  byId.set(incoming.id, existing ? { ...existing, ...incoming } : incoming)

  return Array.from(byId.values())
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 60)
}

export default function WorkspaceLayout() {
  const navigate = useNavigate()
  const location = useLocation()
  const [manualActiveNav, setManualActiveNav] = useState('home')
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [currentUserId, setCurrentUserId] = useState<number | null>(null)
  const [userName, setUserName] = useState('Пользователь')
  const [avatarUrl, setAvatarUrl] = useState('')
  const [dashboardData, setDashboardData] = useState(getDefaultHomeDashboardViewModel())
  const [notifications, setNotifications] = useState<NotificationItemViewModel[]>([])
  const [chatUnreadCount, setChatUnreadCount] = useState(0)
  const [flashNotice, setFlashNotice] = useState<AuthFlashNotice | null>(() => consumeAuthFlashNotice())
  const [isNotificationsBootstrapped, setIsNotificationsBootstrapped] = useState(false)
  const [, setNotificationSocketStatus] = useState('idle')

  const authRepository = useMemo(() => new HttpAuthRepository(), [])
  const sessionStore = useMemo(() => new LocalStorageAuthSessionStore(), [])
  const chatRepository = useMemo(() => new HttpChatRepository(sessionStore), [sessionStore])
  const logoutUseCase = useMemo(() => new LogoutUseCase(authRepository, sessionStore), [authRepository, sessionStore])
  const { authController } = useMemo(() => createAuthController(), [])
  const { homeDashboardController } = useMemo(() => createHomeDashboardController(), [])
  const { notificationController } = useMemo(() => createNotificationController(), [])
  const notificationRealtimeClient = useMemo(
    () => new NotificationRealtimeClient(() => sessionStore.getTokens()?.accessToken ?? null),
    [sessionStore],
  )

  const routeActiveNav = location.pathname.startsWith('/messenger')
    ? 'chat'
    : location.pathname.startsWith('/profile')
      ? 'profile'
      : location.pathname.startsWith('/calendar')
        ? 'calendar'
        : location.pathname.startsWith('/alemstore')
          ? 'alemstore'
          : location.pathname.startsWith('/alem-rag')
              ? 'alem-rag'
          : location.pathname.startsWith('/alemai')
            ? 'alemai'
            : location.pathname.startsWith('/drive')
              ? 'alemdrive'
              : location.pathname.startsWith('/notes')
                ? 'notes'
              : location.pathname.startsWith('/board')
                ? 'board'
                : location.pathname.startsWith('/workspace')
                  ? 'workspace'
                  : location.pathname.startsWith('/dashboard') || location.pathname === '/'
                    ? 'home'
                    : manualActiveNav

  useEffect(() => {
    let isCancelled = false

    const load = async () => {
      try {
        const [authModel, homeModel, notificationList, unifiedChats] = await Promise.all([
          authController.bootstrap(),
          homeDashboardController.load(),
          notificationController.loadNotifications({ limit: 20, offset: 0 }),
          chatRepository.getUnifiedChats(),
        ])

        if (isCancelled) {
          return
        }

        setUserName(authModel.name || 'Пользователь')
        setCurrentUserId(typeof authModel.userId === 'number' ? authModel.userId : null)
        setAvatarUrl(authModel.avatarUrl || '')
        setDashboardData(homeModel)
        setNotifications(
          notificationList
            .slice()
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
        )
        setChatUnreadCount(unifiedChats.reduce((sum, chat) => sum + (chat.unreadCount ?? 0), 0))
      } catch {
        // silently ignore at layout level
      } finally {
        if (!isCancelled) {
          setIsNotificationsBootstrapped(true)
        }
      }
    }

    void load()

    return () => {
      isCancelled = true
    }
  }, [authController, chatRepository, homeDashboardController, notificationController])

  useEffect(() => {
    const unsubscribeStatus = notificationRealtimeClient.subscribeStatus((nextStatus) => {
      setNotificationSocketStatus(nextStatus)
    })

    const unsubscribeEvents = notificationRealtimeClient.subscribe((event) => {
      const mapped = toRealtimeNotification(event)
      if (!mapped) return
      setNotifications((prev) => mergeNotifications(prev, mapped))
    })

    if (isNotificationsBootstrapped) {
      notificationRealtimeClient.connect()
    }

    return () => {
      unsubscribeStatus()
      unsubscribeEvents()
      notificationRealtimeClient.disconnect()
    }
  }, [isNotificationsBootstrapped, notificationRealtimeClient])

  useEffect(() => {
    if (typeof window === 'undefined') {
      return
    }

    const handleUnreadCountChange = (event: Event) => {
      const nextUnreadCount = (event as CustomEvent<number>).detail
      setChatUnreadCount(typeof nextUnreadCount === 'number' ? nextUnreadCount : 0)
    }

    window.addEventListener(MESSENGER_UNREAD_COUNT_EVENT, handleUnreadCountChange as EventListener)

    return () => {
      window.removeEventListener(MESSENGER_UNREAD_COUNT_EVENT, handleUnreadCountChange as EventListener)
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') {
      return
    }

    const handleSessionExpired = (event: Event) => {
      const detail = (event as CustomEvent<AuthSessionExpiredDetail>).detail
      sessionStore.clearTokens()
      storeAuthFlashNotice({
        kind: 'error',
        title: 'Сессия завершена',
        message: detail?.message ?? 'Сессия текущего web-устройства завершена. Войдите снова.',
      })
      navigate('/login', {
        replace: true,
        state: { from: location.pathname },
      })
    }

    window.addEventListener(AUTH_SESSION_EXPIRED_EVENT, handleSessionExpired as EventListener)

    return () => {
      window.removeEventListener(AUTH_SESSION_EXPIRED_EVENT, handleSessionExpired as EventListener)
    }
  }, [location.pathname, navigate, sessionStore])

  const handleMarkNotificationRead = useCallback(async (notificationId: string) => {
    let snapshot: NotificationItemViewModel[] = []
    setNotifications((prev) => {
      snapshot = prev
      return prev.map((item) => (item.id === notificationId ? { ...item, isRead: true } : item))
    })
    try {
      await notificationController.markAsRead(notificationId)
    } catch {
      setNotifications(snapshot)
    }
  }, [notificationController])

  const handleMarkAllNotificationsRead = useCallback(async () => {
    let snapshot: NotificationItemViewModel[] = []
    setNotifications((prev) => {
      snapshot = prev
      return prev.map((item) => ({ ...item, isRead: true }))
    })
    try {
      await notificationController.markAllAsRead()
    } catch {
      setNotifications(snapshot)
    }
  }, [notificationController])

  const handleLogout = useCallback(async () => {
    if (isLoggingOut) {
      return
    }

    setIsLoggingOut(true)
    try {
      notificationRealtimeClient.disconnect()
      await logoutUseCase.execute()
    } finally {
      setIsLoggingOut(false)
      navigate('/login', { replace: true })
    }
  }, [isLoggingOut, logoutUseCase, navigate, notificationRealtimeClient])

  const topNav = (
    <>
      {flashNotice ? (
        <div
          style={{
            padding: '10px 20px',
            borderBottom: `1px solid ${flashNoticeStyles[flashNotice.kind].border}`,
            background: flashNoticeStyles[flashNotice.kind].bg,
            color: flashNoticeStyles[flashNotice.kind].text,
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 16,
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 800 }}>{flashNotice.title}</div>
            <div style={{ fontSize: 12, marginTop: 2, lineHeight: 1.45 }}>{flashNotice.message}</div>
          </div>
          <button
            type="button"
            onClick={() => setFlashNotice(null)}
            style={{
              border: 'none',
              background: 'transparent',
              color: flashNoticeStyles[flashNotice.kind].text,
              cursor: 'pointer',
              fontSize: 12,
              fontWeight: 700,
              padding: 0,
            }}
          >
            Закрыть
          </button>
        </div>
      ) : null}
      <WorkspaceTopNav
        activeNav={routeActiveNav}
        setActiveNav={setManualActiveNav}
        onLogout={handleLogout}
        isLoggingOut={isLoggingOut}
        notifications={notifications}
        onMarkNotificationRead={handleMarkNotificationRead}
        onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
        userName={userName}
        avatarUrl={avatarUrl}
        chatUnreadCount={chatUnreadCount}
        accessToken={sessionStore.getTokens()?.accessToken}
      />
    </>
  )

  return (
    <CallManagerProvider
      currentUserId={currentUserId}
      currentUserName={userName}
      realtimeClient={notificationRealtimeClient}
      sessionStore={sessionStore}
    >
      <TopNavLayout
        background={C.bg}
        fontFamily="'Inter', sans-serif"
        outletContext={{ activeNav: routeActiveNav, setActiveNav: setManualActiveNav, dashboardData }}
        topNav={topNav}
      />
    </CallManagerProvider>
  )
}
