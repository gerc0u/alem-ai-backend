import type { CallHistoryItem, NotificationItem } from '../../domain/entities/Notification'

const monthShort = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек']
const technicalCallIdPattern = /\s*[•·]\s*call(?:_group)?_[^\s•·]+/gi

const toShortDate = (iso: string): string => {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '-'
  return `${date.getDate()} ${monthShort[date.getMonth()]}`
}

const formatNotificationContent = (item: NotificationItem): string => {
  const rawContent = (item.content || '').trim()
  const isCallNotification = item.type.toLowerCase().includes('call')
  if (!isCallNotification) {
    return rawContent || 'Без описания'
  }

  const sanitizedContent = rawContent.replace(technicalCallIdPattern, '').trim()
  if (sanitizedContent) {
    return sanitizedContent
  }

  return item.title?.trim() || 'Входящий звонок'
}

const getNotificationIcon = (type: string): string => {
  if (type.includes('calendar')) return 'event'
  if (type.includes('kanban') || type.includes('task')) return 'task_alt'
  if (type.includes('drive')) return 'folder'
  if (type.includes('call')) return 'call'
  return 'notifications'
}

export interface NotificationItemViewModel {
  id: string
  type: string
  title: string
  subtitle: string
  isRead: boolean
  icon: string
  createdAt: string
}

export interface CallHistoryItemViewModel {
  id: string
  callId: string
  roomName: string
  status: string
  fromName: string
  createdAt: string
}

export const toNotificationItemViewModel = (item: NotificationItem): NotificationItemViewModel => ({
  id: item.id,
  type: item.type,
  title: item.title || 'Уведомление',
  subtitle: `${formatNotificationContent(item)} · ${toShortDate(item.createdAt)}`,
  isRead: item.isRead,
  icon: getNotificationIcon(item.type),
  createdAt: item.createdAt,
})

export const toCallHistoryItemViewModel = (item: CallHistoryItem): CallHistoryItemViewModel => ({
  id: item.id,
  callId: item.callId,
  roomName: item.roomName || item.roomId,
  status: item.status,
  fromName: item.fromName || `User ${item.fromUserId}`,
  createdAt: item.createdAt,
})
