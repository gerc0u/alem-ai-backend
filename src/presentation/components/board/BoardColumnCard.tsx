import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react'
import type { BoardColumnViewModel } from '../../view-models/BoardViewModel'
import MaterialSymbol from '../../../shared/ui/MaterialSymbol'
import GradientAvatar from '../../../shared/ui/GradientAvatar'
import {
  formatFooterDueLabel,
  formatShortDueDate,
  getTaskCardAccent,
  KANBAN_COLUMN_BG,
  KANBAN_TYPO,
} from './kanbanTheme'

interface BoardColumnCardProps {
  column: BoardColumnViewModel
  columnIndex?: number
  assigneeNamesById?: Map<number, string>
  assigneeAvatarsById?: Map<number, string>
  activeDragColumnId: string
  columnDropTargetId: string
  onColumnDrop: (targetColumnId: string) => void
  onColumnDragHover: (columnId: string) => void
  onColumnDragHoverLeave: () => void
  onTaskDrop: (targetColumnId: string) => void
  onTaskDragStart: (taskId: string, sourceColumnId: string) => void
  onTaskDragEnd: () => void
  onColumnDragStart: (columnId: string) => void
  onColumnDragEnd: () => void
  onTaskOpen: (taskId: string) => void
  onCreateTask: (columnId: string) => void
  onRenameColumn: (columnId: string, currentName: string, currentKey: string) => void
  onDeleteColumn: (columnId: string) => void
  canManageTasks?: boolean
  canManageColumn?: boolean
  isTaskDragging?: boolean
  onLoadMore?: () => void
  hasMore?: boolean
  isLoadingMore?: boolean
}

const toInitials = (value: string): string => {
  const parts = value.trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '??'
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

function AssigneeAvatar({ id, fullName, avatarUrl }: { id: number; fullName?: string; avatarUrl?: string }) {
  const label = fullName?.trim() || `User ${id}`
  const initials = fullName ? toInitials(fullName) : String(id).slice(-2)

  return (
    <div title={label} className="shrink-0 flex items-center justify-center">
      <GradientAvatar
        initials={initials}
        src={avatarUrl}
        size={24}
        seed={id}
      />
    </div>
  )
}

function ColumnHeaderMenu({
  canManageColumn,
  onRename,
  onDelete,
}: {
  canManageColumn: boolean
  onRename: () => void
  onDelete: () => void
}) {
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return
    const handleClick = (event: globalThis.MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [open])

  if (!canManageColumn) return null

  return (
    <div ref={menuRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex h-7 w-7 items-center justify-center rounded-md text-[#9CA3AF] transition hover:bg-white hover:text-[#4B5563]"
        aria-label="Настройки колонки"
      >
        <MaterialSymbol name="more_horiz" size={18} color="currentColor" />
      </button>
      {open ? (
        <div className="absolute right-0 top-[calc(100%+4px)] z-30 min-w-[160px] rounded-lg border border-[#E5E7EB] bg-white py-1 shadow-lg">
          <button
            type="button"
            onClick={() => {
              onRename()
              setOpen(false)
            }}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-[#374151] hover:bg-[#F9FAFB]"
          >
            <MaterialSymbol name="edit" size={15} color="currentColor" />
            Переименовать
          </button>
          <button
            type="button"
            onClick={() => {
              onDelete()
              setOpen(false)
            }}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-[#DC2626] hover:bg-[#FEF2F2]"
          >
            <MaterialSymbol name="delete" size={15} color="currentColor" />
            Удалить
          </button>
        </div>
      ) : null}
    </div>
  )
}

export default function BoardColumnCard({
  column,
  assigneeNamesById,
  assigneeAvatarsById,
  activeDragColumnId,
  columnDropTargetId,
  onColumnDrop,
  onColumnDragHover,
  onColumnDragHoverLeave,
  onTaskDrop,
  onTaskDragStart,
  onTaskDragEnd,
  onColumnDragStart,
  onColumnDragEnd,
  onTaskOpen,
  onCreateTask,
  onRenameColumn,
  onDeleteColumn,
  canManageTasks = true,
  canManageColumn = true,
  isTaskDragging = false,
  onLoadMore,
  hasMore = false,
  isLoadingMore = false,
}: BoardColumnCardProps) {
  const [isTaskOver, setIsTaskOver] = useState(false)
  const sectionRef = useRef<HTMLElement | null>(null)
  const taskListRef = useRef<HTMLDivElement | null>(null)
  const observerRef = useRef<IntersectionObserver | null>(null)

  const isColumnBeingDragged = activeDragColumnId === column.id
  const isColumnDropTarget =
    !!activeDragColumnId && !isColumnBeingDragged && columnDropTargetId === column.id

  const setupObserver = useCallback(
    (node: HTMLDivElement | null) => {
      if (observerRef.current) {
        observerRef.current.disconnect()
      }

      if (!node || !hasMore || isLoadingMore || !onLoadMore) return

      observerRef.current = new IntersectionObserver(
        (entries) => {
          if (entries[0].isIntersecting) {
            onLoadMore()
          }
        },
        {
          root: taskListRef.current,
          rootMargin: '100px',
          threshold: 0,
        },
      )
      observerRef.current.observe(node)
    },
    [hasMore, isLoadingMore, onLoadMore],
  )

  return (
    <section
      ref={sectionRef}
      onDragOver={(event) => {
        event.preventDefault()
        event.dataTransfer.dropEffect = 'move'
        if (activeDragColumnId && !isColumnBeingDragged) {
          onColumnDragHover(column.id)
        }

        if (isTaskDragging && taskListRef.current) {
          const container = taskListRef.current
          const rect = container.getBoundingClientRect()
          const threshold = 100
          const scrollSpeed = 25

          if (event.clientY < rect.top + threshold) {
            container.scrollTop -= scrollSpeed
          } else if (event.clientY > rect.bottom - threshold) {
            container.scrollTop += scrollSpeed
          }
        }
      }}
      onDragLeave={() => {
        if (isColumnDropTarget) {
          onColumnDragHoverLeave()
        }
      }}
      onDrop={() => {
        onColumnDragHoverLeave()
        onColumnDrop(column.id)
      }}
      className={[
        'flex h-full max-h-full min-h-[400px] w-full flex-col rounded-xl p-3 md:min-h-[480px] md:w-[272px] md:shrink-0',
        'transition-[opacity,box-shadow] duration-200',
        isColumnBeingDragged ? 'opacity-80' : '',
        isColumnDropTarget ? 'ring-2 ring-[#CBD5E1] ring-offset-2 ring-offset-[#F8F9FA]' : '',
        isTaskOver && isTaskDragging ? 'ring-2 ring-[#94A3B8]/50 ring-offset-2' : '',
      ].join(' ')}
      style={{ backgroundColor: KANBAN_COLUMN_BG }}
    >
      <div
        className={`mb-3 flex shrink-0 items-center gap-1.5 ${canManageColumn ? 'cursor-grab active:cursor-grabbing' : ''}`}
        draggable={canManageColumn}
        onDragStart={
          canManageColumn
            ? (e: DragEvent) => {
                e.stopPropagation()
                e.dataTransfer.effectAllowed = 'move'
                if (sectionRef.current) {
                  const { width, height } = sectionRef.current.getBoundingClientRect()
                  e.dataTransfer.setDragImage(sectionRef.current, width / 2, Math.min(height / 2, 120))
                }
                onColumnDragStart(column.id)
              }
            : undefined
        }
        onDragEnd={onColumnDragEnd}
      >
        <h3 className={`min-w-0 truncate ${KANBAN_TYPO.columnTitle}`}>{column.name}</h3>
        <span className={`shrink-0 ${KANBAN_TYPO.columnCount}`}>{column.totalTasks}</span>
        <span className="min-w-0 flex-1" />
        {canManageTasks ? (
          <button
            type="button"
            onClick={() => onCreateTask(column.id)}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#6B7280] transition hover:bg-white hover:text-[#111827]"
            aria-label={`Добавить задачу в ${column.name}`}
          >
            <MaterialSymbol name="add" size={20} color="currentColor" />
          </button>
        ) : null}
        <ColumnHeaderMenu
          canManageColumn={canManageColumn}
          onRename={() => onRenameColumn(column.id, column.name, column.key)}
          onDelete={() => onDeleteColumn(column.id)}
        />
      </div>

      <div
        ref={taskListRef}
        className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain [scrollbar-color:rgba(0,0,0,0.06)_transparent] [scrollbar-width:thin]"
        onDragOver={(e) => {
          e.preventDefault()
          e.dataTransfer.dropEffect = 'move'
        }}
        onDragEnter={(e) => {
          if (isTaskDragging) {
            e.preventDefault()
            setIsTaskOver(true)
          }
        }}
        onDragLeave={(e) => {
          const rect = e.currentTarget.getBoundingClientRect()
          if (
            e.clientX < rect.left ||
            e.clientX >= rect.right ||
            e.clientY < rect.top ||
            e.clientY >= rect.bottom
          ) {
            setIsTaskOver(false)
          }
        }}
        onDrop={() => {
          setIsTaskOver(false)
          onTaskDrop(column.id)
        }}
      >
        {isTaskOver && isTaskDragging ? (
          <div className="h-16 shrink-0 rounded-lg border-2 border-dashed border-[#CBD5E1] bg-white/60" />
        ) : null}

        {column.tasks.map((task) => {
          const accent = getTaskCardAccent(task.labels, task.priority)
          const shortDue = formatShortDueDate(task.dueAt, task.dueAtLabel)
          const footerDue = formatFooterDueLabel(task.dueAtLabel)
          const primaryAssigneeId = task.assigneeIds?.[0]

          return (
            <button
              key={task.id}
              type="button"
              draggable
              onDragStart={(e) => {
                e.stopPropagation()
                e.dataTransfer.effectAllowed = 'move'
                const target = e.currentTarget as HTMLElement
                if (target) {
                  e.dataTransfer.setDragImage(target, 150, 40)
                }
                onTaskDragStart(task.id, column.id)
              }}
              onDragEnd={onTaskDragEnd}
              onClick={() => onTaskOpen(task.id)}
              aria-label={`Открыть задачу ${task.title}`}
              className="group flex w-full shrink-0 cursor-grab overflow-hidden rounded-xl border border-[#EBEEF2] bg-white text-left shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:shadow-[0_2px_8px_rgba(15,23,42,0.06)] active:cursor-grabbing"
              style={{ borderLeftWidth: '3px', borderLeftColor: accent.color }}
            >
              <div className="flex min-w-0 flex-1 flex-col px-3 py-2.5">
                <div className="mb-1.5 flex items-start justify-between gap-2">
                  <span className={KANBAN_TYPO.cardLabel} style={{ color: accent.color }}>
                    {accent.label}
                  </span>
                  <div className="flex shrink-0 items-center gap-0.5">
                    {shortDue ? (
                      <span className={KANBAN_TYPO.cardMeta}>{shortDue}</span>
                    ) : null}
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={(e) => {
                        e.stopPropagation()
                        onTaskOpen(task.id)
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.stopPropagation()
                          onTaskOpen(task.id)
                        }
                      }}
                      className="flex h-6 w-6 items-center justify-center rounded text-[#C4C9D1] transition hover:bg-[#F3F4F6] hover:text-[#6B7280]"
                      aria-label="Меню задачи"
                    >
                      <MaterialSymbol name="more_vert" size={16} color="currentColor" />
                    </span>
                  </div>
                </div>

                <p className={`mb-2.5 line-clamp-3 shrink-0 text-left ${KANBAN_TYPO.cardTitle}`}>
                  {task.title}
                </p>

                <div className="mt-auto flex shrink-0 items-center justify-between gap-2">
                  <span className={`inline-flex min-w-0 items-center gap-1 ${KANBAN_TYPO.cardMeta}`}>
                    <MaterialSymbol name="calendar_today" size={14} color="#C4C9D1" />
                    <span className="truncate">{footerDue}</span>
                  </span>
                  {primaryAssigneeId != null ? (
                    <AssigneeAvatar
                      id={primaryAssigneeId}
                      fullName={assigneeNamesById?.get(primaryAssigneeId)}
                      avatarUrl={assigneeAvatarsById?.get(primaryAssigneeId)}
                    />
                  ) : (
                    <span className="h-6 w-6 shrink-0" aria-hidden />
                  )}
                </div>
              </div>
            </button>
          )
        })}

        {hasMore ? (
          <div ref={setupObserver} className="flex h-10 shrink-0 items-center justify-center">
            {isLoadingMore ? (
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-[#9CA3AF] border-t-transparent" />
            ) : null}
          </div>
        ) : null}
      </div>

      {canManageTasks ? (
        <button
          type="button"
          onClick={() => onCreateTask(column.id)}
          className={`mt-2 inline-flex w-full shrink-0 items-center gap-1.5 py-1.5 transition hover:text-[#6B7280] ${KANBAN_TYPO.addTaskLink}`}
        >
          <MaterialSymbol name="add" size={16} color="currentColor" />
          Добавить задачу
        </button>
      ) : null}
    </section>
  )
}
