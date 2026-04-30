import type {
  Board,
  BoardComment,
  BoardDetails,
  BoardHistory,
  BoardLabel,
  BoardMember,
  BoardTask,
  BoardUser,
  BoardWorklog,
  OrgAccessUser,
  OrgKanbanStats,
  BoardStats,
} from '../../domain/entities/board/BoardModels'

export interface BoardOptionViewModel {
  id: string
  name: string
  createdAt: string
}

export interface BoardUserViewModel {
  id: number
  fullName: string
  email: string
  avatarUrl: string
  initials: string
}

export interface BoardTaskViewModel {
  id: string
  boardId: string
  taskNumber: number
  taskKey: string
  link: string
  title: string
  description: string
  priority: 'low' | 'medium' | 'high' | 'critical'
  priorityLabel: string
  priorityClassName: string
  assigneeIds: number[]
  dueAt: string
  dueAtLabel: string
  sprintId: string
  timeSpentLabel: string
  attachmentsCount: number
  createdBy: number
  createdAt: string
  updatedAt: string
  status?: string
  labels: Array<{ id: string; name: string; color: string }>
  parentId?: string
  subtasks: BoardTaskViewModel[]
}

export interface BoardColumnViewModel {
  id: string
  name: string
  key: string
  position: number
  tasks: BoardTaskViewModel[]
}

export interface BoardSprintViewModel {
  id: string
  name: string
  status: string
}

export interface BoardMemberViewModel {
  userId: number
  role: string
  name: string
  initials: string
}

export interface BoardLabelViewModel {
  id: string
  name: string
  color: string
}

export interface BoardCommentViewModel {
  id: string
  userId: number
  authorName: string
  content: string
  attachmentUrl: string
  createdAtLabel: string
}

export interface OrgStatsViewModel {
  stateBodyId: number
  summary: Array<{ status: string; count: number }>
  projects: Array<{ boardName: string; totalTasks: number; statuses: Array<{ status: string; count: number }> }>
  closedBy: Array<{ userId: number; fullName: string; closedCount: number }>
}

export interface OrgAccessUserViewModel {
  userId: number
  fullName: string
  createdAtLabel: string
}

export interface BoardActivityViewModel {
  worklogs: Array<{
    id: string
    userId: number
    comment: string
    createdAt: string
    createdAtLabel: string
    timeSpentLabel: string
  }>
  history: Array<{
    id: string
    action: string
    details: string
    createdAtLabel: string
    userName: string
  }>
}

export interface BoardDetailsViewModel {
  boardId: string
  ownerId: number
  boardName: string
  columns: BoardColumnViewModel[]
  sprints: BoardSprintViewModel[]
  members: BoardMemberViewModel[]
  totalTasks: number
  background: {
    imageUrl: string
    mode: string
    presetHex: string
    presetId: string
  } | null
}

const dateTimeFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

const shortDateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: 'short',
})

const secondsToLabel = (seconds: number): string => {
  if (!seconds || seconds <= 0) {
    return '0ч'
  }

  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)

  if (!hours) {
    return `${minutes}м`
  }

  return minutes ? `${hours}ч ${minutes}м` : `${hours}ч`
}

const priorityMeta: Record<BoardTask['priority'], { label: string; className: string }> = {
  low: { label: 'Низкий', className: 'bg-emerald-50 text-emerald-700 border border-emerald-200' },
  medium: { label: 'Средний', className: 'bg-amber-50 text-amber-700 border border-amber-200' },
  high: { label: 'Высокий', className: 'bg-orange-50 text-orange-700 border border-orange-200' },
  critical: { label: 'Критичный', className: 'bg-red-50 text-red-700 border border-red-200' },
}

const toInitials = (value: string): string => {
  const parts = value.split(' ').filter(Boolean)
  if (!parts.length) return '??'
  return parts.slice(0, 2).map((item) => item[0]?.toUpperCase() ?? '').join('')
}

const toDateLabel = (value: string): string => {
  if (!value) {
    return 'Без срока'
  }

  const date = new Date(value)
  if (Number.isNaN(date.valueOf())) {
    return 'Без срока'
  }

  return shortDateFormatter.format(date)
}

const historyActionLabels = {
  created: 'Создание задачи',
  updated: 'Обновление задачи',
  moved: 'Перемещение задачи',
  assigned: 'Назначение исполнителя',
  unassigned: 'Снятие исполнителя',
  deleted: 'Удаление задачи',
  file_attached: 'Прикрепление файла',
  file_removed: 'Удаление файла',
  worklog_added: 'Добавление worklog',
  comment_added: 'Добавление комментария',
  subtask_created: 'Создание подзадачи',
} as const

const toHistoryActionLabel = (action: string): string => {
  const label = historyActionLabels[action as keyof typeof historyActionLabels]
  return label ?? `Событие: ${action}`
}

const fieldLabels: Record<string, string> = {
  title: 'Название',
  description: 'Описание',
  priority: 'Приоритет',
  due_at: 'Срок',
  assignee_id: 'Исполнитель',
  status: 'Статус',
  column_id: 'Колонка',
  label_id: 'Метка',
  sprint_id: 'Спринт',
  parent_id: 'Родительская задача',
}

const toHistoryDetails = (item: BoardHistory, userNamesById?: Map<number, string>): string => {
  const fieldName = item.fieldName ? (fieldLabels[item.fieldName] || item.fieldName) : ''
  
  const mapValue = (val: string | undefined): string => {
    if (!val) return ''
    const id = parseInt(String(val).trim(), 10)
    if (!isNaN(id) && userNamesById) {
      const name = userNamesById.get(id)
      if (name) return name
    }
    return val
  }

  const oldV = mapValue(item.oldValue)
  const newV = mapValue(item.newValue)

  // If item.details is just a number, try to map it too
  let displayDetails = item.details
  if (displayDetails && /^\d+$/.test(displayDetails.trim()) && userNamesById) {
    const id = parseInt(displayDetails.trim(), 10)
    const name = userNamesById.get(id)
    if (name) {
      displayDetails = name
    }
  }

  const fallback = displayDetails || [fieldName, oldV, newV].filter(Boolean).join(' -> ')

  switch (item.action) {
    case 'created':
      return fallback || 'Задача создана'
    case 'updated':
      return (displayDetails && fieldName) ? `${fieldName}: ${displayDetails}` : (fallback || 'Поля задачи обновлены')
    case 'moved': {
      const from = oldV || '—'
      const to = newV || '—'
      return fallback || `Колонка: ${from} -> ${to}`
    }
    case 'assigned':
      return displayDetails ? `Назначен: ${displayDetails}` : (newV ? `Назначен: ${newV}` : 'Назначен исполнитель')
    case 'unassigned':
      return displayDetails ? `Снят исполнитель: ${displayDetails}` : (oldV ? `Снят исполнитель: ${oldV}` : 'Исполнитель снят')
    case 'deleted':
      return fallback || 'Задача удалена'
    case 'file_attached':
      return fallback || 'Файл прикреплен к задаче'
    case 'file_removed':
      return fallback || 'Файл удален из задачи'
    case 'worklog_added':
      return fallback || 'Добавлена запись в журнал работ'
    case 'comment_added':
      return fallback || 'Добавлен комментарий'
    case 'subtask_created':
      return fallback || 'Создана подзадача'
    default:
      return fallback || 'Изменение без деталей'
  }
}

const toTaskViewModel = (task: BoardTask): BoardTaskViewModel => {
  const meta = priorityMeta[task.priority] ?? priorityMeta.medium

  return {
    id: task.id,
    boardId: task.boardId,
    taskNumber: task.taskNumber,
    taskKey: task.taskKey,
    link: task.link,
    title: task.title,
    description: task.description,
    priority: task.priority,
    priorityLabel: meta.label,
    priorityClassName: meta.className,
    assigneeIds: task.assigneeIds,
    dueAt: task.dueAt,
    dueAtLabel: toDateLabel(task.dueAt),
    sprintId: task.sprintId,
    timeSpentLabel: secondsToLabel(task.timeSpentSec),
    attachmentsCount: task.attachments.length,
    createdBy: task.createdBy,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
    status: task.status,
    labels: (task.labels ?? []).map((label) => ({ id: label.id, name: label.name, color: label.color })),
    parentId: task.parentId,
    subtasks: (task.subtasks ?? []).map(toTaskViewModel),
  }
}

export const toBoardOptionsViewModel = (boards: Board[]): BoardOptionViewModel[] =>
  boards.map((item) => ({
    id: item.id,
    name: item.name,
    createdAt: item.createdAt,
  }))

export const toBoardUsersViewModel = (users: BoardUser[]): BoardUserViewModel[] =>
  users.map((item) => ({
    id: item.id,
    fullName: item.fullName,
    email: item.email,
    avatarUrl: item.avatarUrl,
    initials: toInitials(item.fullName),
  }))

export const toBoardTaskListViewModel = (tasks: BoardTask[]): BoardTaskViewModel[] => tasks.map(toTaskViewModel)

export const toBoardLabelsViewModel = (labels: BoardLabel[]): BoardLabelViewModel[] =>
  labels.map((item) => ({ id: item.id, name: item.name, color: item.color }))

export const toBoardCommentsViewModel = (comments: BoardComment[]): BoardCommentViewModel[] =>
  comments.map((item) => ({
    id: item.id,
    userId: item.userId,
    authorName: item.author?.fullName ?? `User ${item.userId}`,
    content: item.content,
    attachmentUrl: item.attachmentUrl,
    createdAtLabel: dateTimeFormatter.format(new Date(item.createdAt)),
  }))

export const toOrgStatsViewModel = (stats: OrgKanbanStats): OrgStatsViewModel => ({
  stateBodyId: stats.stateBodyId,
  summary: stats.summary.map((item) => ({ status: item.status, count: item.count })),
  projects: stats.projects.map((item) => ({
    boardName: item.boardName,
    totalTasks: item.totalTasks,
    statuses: item.statuses.map((status) => ({ status: status.status, count: status.count })),
  })),
  closedBy: stats.closedBy.map((item) => ({
    userId: item.userId,
    fullName: item.fullName,
    closedCount: item.closedCount,
  })),
})

export const toOrgAccessUsersViewModel = (users: OrgAccessUser[]): OrgAccessUserViewModel[] =>
  users.map((item) => ({
    userId: item.userId,
    fullName: item.fullName,
    createdAtLabel: dateTimeFormatter.format(new Date(item.createdAt)),
  }))

export const toBoardDetailsViewModel = (value: BoardDetails): BoardDetailsViewModel => {
  const columns = value.columns
    .slice()
    .sort((a, b) => a.column.position - b.column.position)
    .map((item) => ({
      id: item.column.id,
      name: item.column.name,
      key: item.column.key,
      position: item.column.position,
      tasks: item.tasks
        .map(toTaskViewModel)
        .sort((a, b) => {
          const timeA = a.updatedAt ? new Date(a.updatedAt).getTime() : 0
          const timeB = b.updatedAt ? new Date(b.updatedAt).getTime() : 0
          return timeB - timeA
        }),
    }))

  const totalTasks = columns.reduce((sum, column) => sum + column.tasks.length, 0)

  return {
    boardId: value.board.id,
    ownerId: value.board.ownerId,
    boardName: value.board.name,
    columns,
    sprints: value.sprints.map((item) => ({
      id: item.id,
      name: item.name,
      status: item.status,
    })),
    members: value.members.map((item: BoardMember) => ({
      userId: item.userId,
      role: item.role,
      name: item.user?.fullName ?? `User ${item.userId}`,
      initials: toInitials(item.user?.fullName ?? `U ${item.userId}`),
    })),
    totalTasks,
    background: value.background
      ? {
          imageUrl: value.background.imageUrl,
          mode: value.background.mode,
          presetHex: value.background.presetHex,
          presetId: value.background.presetId,
        }
      : null,
  }
}

export const toBoardActivityViewModel = (
  worklogs: BoardWorklog[], 
  history: BoardHistory[],
  userNamesById?: Map<number, string>
): BoardActivityViewModel => ({
  worklogs: worklogs.map((item) => ({
    id: item.id,
    userId: item.userId,
    comment: item.comment,
    createdAt: item.createdAt,
    createdAtLabel: dateTimeFormatter.format(new Date(item.createdAt)),
    timeSpentLabel: secondsToLabel(item.timeSpentSec),
  })),
  history: history.map((item) => ({
    id: item.id,
    action: toHistoryActionLabel(item.action),
    details: toHistoryDetails(item, userNamesById),
    createdAtLabel: dateTimeFormatter.format(new Date(item.createdAt)),
    userName: item.user?.fullName ?? `User ${item.userId}`,
  })),
})

export interface BoardStatsViewModel {
  summary: {
    totalTasks: number
    completedTasks: number
    activeTasks: number
    overdueTasks: number
    unassignedTasks: number
    completionPercent: number
    totalEstimateLabel: string
    totalSpentLabel: string
    avgCompletionLabel: string
  }
  byStatus: Array<{ name: string; count: number; percent: number }>
  byPriority: Array<{ name: string; count: number; percent: number }>
  byDeadline: Array<{ name: string; count: number; percent: number }>
  employees: Array<{
    userId: number
    fullName: string
    assignedTasks: number
    createdTasks: number
    completedTasks: number
    activeTasks: number
    overdueTasks: number
    completionPercent: number
    overduePercent: number
    productivityScore: number
    productivityLabel: string
    productivityClassName: string
    totalEstimateLabel: string
    totalSpentLabel: string
    worklogLabel: string
  }>
  activity: Array<{ action: string; count: number }>
  worklogs: Array<{ date: string; totalSeconds: number; totalLabel: string }>
}

const productivityMeta = (score: number): { label: string; className: string } => {
  if (score >= 85) {
    return { label: 'Отлично', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
  }
  if (score >= 65) {
    return { label: 'Хорошо', className: 'bg-sky-50 text-sky-700 border-sky-200' }
  }
  if (score >= 40) {
    return { label: 'Нужно внимание', className: 'bg-amber-50 text-amber-700 border-amber-200' }
  }
  return { label: 'Риск', className: 'bg-red-50 text-red-700 border-red-200' }
}

export const toBoardStatsViewModel = (stats: BoardStats): BoardStatsViewModel => ({
  summary: {
    totalTasks: stats.summary.totalTasks,
    completedTasks: stats.summary.completedTasks,
    activeTasks: stats.summary.activeTasks,
    overdueTasks: stats.summary.overdueTasks,
    unassignedTasks: stats.summary.unassignedTasks,
    completionPercent: stats.summary.completionPercent,
    totalEstimateLabel: secondsToLabel(stats.summary.totalEstimateSeconds),
    totalSpentLabel: secondsToLabel(stats.summary.totalSpentSeconds),
    avgCompletionLabel: secondsToLabel(stats.summary.avgCompletionSeconds),
  },
  byStatus: stats.byStatus.map((item) => ({ name: item.name, count: item.count, percent: item.percent })),
  byPriority: stats.byPriority.map((item) => ({ name: item.name, count: item.count, percent: item.percent })),
  byDeadline: stats.byDeadline.map((item) => ({ name: item.name, count: item.count, percent: item.percent })),
  employees: stats.employees
    .map((item) => {
      const meta = productivityMeta(item.productivityScore)
      return {
        userId: item.userId,
        fullName: item.fullName,
        assignedTasks: item.assignedTasks,
        createdTasks: item.createdTasks,
        completedTasks: item.completedTasks,
        activeTasks: item.activeTasks,
        overdueTasks: item.overdueTasks,
        completionPercent: item.completionPercent,
        overduePercent: item.overduePercent,
        productivityScore: item.productivityScore,
        productivityLabel: meta.label,
        productivityClassName: meta.className,
        totalEstimateLabel: secondsToLabel(item.totalEstimateSeconds),
        totalSpentLabel: secondsToLabel(item.totalSpentSeconds),
        worklogLabel: secondsToLabel(item.worklogSeconds),
      }
    })
    .sort((a, b) => b.productivityScore - a.productivityScore || b.completedTasks - a.completedTasks),
  activity: stats.activity.map((item) => ({ action: item.action, count: item.count })),
  worklogs: stats.worklogs.map((item) => ({
    date: item.date,
    totalSeconds: item.totalSeconds,
    totalLabel: secondsToLabel(item.totalSeconds),
  })),
})
