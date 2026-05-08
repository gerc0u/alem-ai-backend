import { useCallback, useRef, useState } from 'react'
import type { BoardColumnViewModel } from '../../view-models/BoardViewModel'
import MaterialSymbol from '../../../shared/ui/MaterialSymbol'

interface BoardColumnCardProps {
  column: BoardColumnViewModel
  assigneeNamesById?: Map<number, string>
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

const PRIORITY_BORDER: Record<string, string> = {
  low: '#10B981',
  medium: '#F59E0B',
  high: '#F97316',
  critical: '#EF4444',
}

const toInitials = (value: string): string => {
  const parts = value.trim().split(/\s+/).filter(Boolean)

  if (!parts.length) return '??'

  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

function AssigneeAvatar({ id, fullName }: { id: number; fullName?: string }) {
  const colors = ['#1E88E5', '#7C3AED', '#059669', '#D97706', '#DC2626', '#2563EB', '#9333EA']
  const color = colors[id % colors.length]
  const label = fullName?.trim() || `User ${id}`
  const initials = fullName ? toInitials(fullName) : String(id).slice(-2)

  return (
    <span
      title={label}
      style={{ backgroundColor: color }}
      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white ring-2 ring-white"
    >
      {initials}
    </span>
  )
}

export default function BoardColumnCard({
  column,
  assigneeNamesById,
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
          rootMargin: '100px', // Trigger slightly before reaching the end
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

        // Auto-scroll internal task list when dragging a task over the column
        if (isTaskDragging && taskListRef.current) {
          const container = taskListRef.current
          const rect = container.getBoundingClientRect()
          const threshold = 100 // Increased threshold
          const scrollSpeed = 25 // Increased speed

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
        'flex h-full min-h-[420px] w-full flex-col rounded-xl border border-white/60 shadow-[0_2px_12px_rgba(10,22,40,0.10)] md:min-h-[480px] md:w-[310px] md:shrink-0',
        'transition-[transform,box-shadow,border-color,opacity] duration-200 ease-out',
        isColumnBeingDragged ? 'opacity-70 shadow-[0_10px_26px_rgba(10,22,40,0.22)]' : '',
        isColumnDropTarget
          ? 'border-[#1E88E5] shadow-[0_0_0_3px_rgba(30,136,229,0.20),0_12px_26px_rgba(10,22,40,0.18)] -translate-y-1'
          : '',
        isTaskOver && isTaskDragging ? 'border-[#1E88E5] bg-[#EBF4FE]/40' : '',
      ].join(' ')}
      style={{ background: 'rgba(247,249,252,0.88)', backdropFilter: 'blur(8px)' }}
    >
      {/* Column header */}
      <div
        className="flex items-center gap-2 rounded-t-xl border-b border-[#E0E8F4] px-3 py-3"
        style={{ background: 'rgba(255,255,255,0.92)' }}
      >
        <div
          className={`flex items-center justify-center text-[#C0CDE4] transition ${canManageColumn ? 'cursor-grab hover:text-[#374C6B] active:cursor-grabbing' : 'opacity-40'}`}
          draggable={canManageColumn}
          onDragStart={canManageColumn ? (e) => { 
            e.stopPropagation()
            e.dataTransfer.effectAllowed = 'move'
            if (sectionRef.current) {
              const { width, height } = sectionRef.current.getBoundingClientRect()
              e.dataTransfer.setDragImage(sectionRef.current, width / 2, Math.min(height / 2, 120))
            }
            onColumnDragStart(column.id)
          } : undefined}
          onDragEnd={onColumnDragEnd}
          aria-label={canManageColumn ? `Переместить колонку ${column.name}` : undefined}
        >
          <MaterialSymbol name="drag_indicator" size={16} color="currentColor" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-sm font-bold text-[#0A1628]">{column.name}</h3>
            <span className="shrink-0 rounded-full bg-[#EDF2FB] px-2 py-0.5 text-[11px] font-semibold text-[#4A617F]">
              {column.tasks.length}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1 min-w-[56px] justify-end">
          {canManageTasks && (
            <button
              type="button"
              onClick={() => onCreateTask(column.id)}
              className="flex h-7 w-7 items-center justify-center rounded-md text-[#1E88E5] transition hover:bg-[#EBF4FE] hover:text-[#1878CA]"
              aria-label="Добавить задачу"
              title="Добавить задачу"
            >
              <MaterialSymbol name="add" size={16} color="currentColor" />
            </button>
          )}
          {canManageColumn && (
            <>
              <button
                type="button"
                onClick={() => onRenameColumn(column.id, column.name, column.key)}
                className="flex h-7 w-7 items-center justify-center rounded-md text-[#8497B4] transition hover:bg-[#F0F4FA] hover:text-[#374C6B]"
                aria-label={`Переименовать ${column.name}`}
                title="Переименовать"
              >
                <MaterialSymbol name="edit" size={14} color="currentColor" />
              </button>
              <button
                type="button"
                onClick={() => onDeleteColumn(column.id)}
                className="flex h-7 w-7 items-center justify-center rounded-md text-[#C8D5E8] transition hover:bg-[#FEF2F2] hover:text-[#EF4444]"
                aria-label={`Удалить ${column.name}`}
                title="Удалить"
              >
                <MaterialSymbol name="delete" size={14} color="currentColor" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Add task button (Moved to TOP instead of bottom) */}
      <div className="px-2.5 pt-2.5 pb-1">
        <button
          type="button"
          onClick={() => onCreateTask(column.id)}
          disabled={!canManageTasks}
          className={`mt-1.5 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#C5D5EC] text-xs font-semibold transition ${canManageTasks ? 'text-[#6B84AA] hover:border-[#1E88E5] hover:bg-[#EBF4FE]/60 hover:text-[#1E88E5]' : 'text-[#A0B0C8] opacity-50 cursor-not-allowed'}`}
          style={{ background: 'rgba(255,255,255,0.6)' }}
        >
          <MaterialSymbol name="add" size={14} color="currentColor" />
          Добавить задачу
        </button>
      </div>

      {/* Task drop zone */}
      <div
        ref={taskListRef}
        className="flex flex-1 flex-col gap-2 overflow-y-auto p-2.5 [scrollbar-color:#C8D5E8_transparent] [scrollbar-width:thin]"
        style={{ minHeight: '80px' }}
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
          // Check if we are actually leaving the container, not entering a child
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
        {isTaskOver && isTaskDragging && (
          <div className="mb-2 h-20 w-full rounded-lg border-2 border-dashed border-[#1E88E5] bg-[#EBF4FE]/60" />
        )}
        {column.tasks.map((task) => {
          const borderColor = PRIORITY_BORDER[task.priority] ?? '#C8D5E8'
          const isOverdue = task.dueAt ? new Date(task.dueAt) < new Date() : false
          const visibleLabels = task.labels?.slice(0, 3) ?? []
          const extraLabels = (task.labels?.length ?? 0) - visibleLabels.length
          const visibleAssignees = task.assigneeIds?.slice(0, 3) ?? []
          const extraAssignees = (task.assigneeIds?.length ?? 0) - visibleAssignees.length
          const subtasksCount = task.subtasks?.length ?? 0
          const taskKey = task.taskKey || `TASK-${task.id.slice(0, 8)}`

          return (
            <button
              key={task.id}
              type="button"
              draggable
              onDragStart={(e) => { 
                e.stopPropagation()
                e.dataTransfer.effectAllowed = 'move'
                
                // Set custom drag image for the task card
                const target = e.currentTarget as HTMLElement
                if (target) {
                  e.dataTransfer.setDragImage(target, 150, 40)
                }
                
                onTaskDragStart(task.id, column.id) 
              }}
              onDragEnd={onTaskDragEnd}
              onClick={() => onTaskOpen(task.id)}
              aria-label={`Открыть задачу ${task.title}`}
              className="group relative w-full cursor-grab rounded-lg border border-[#E3EAF5] bg-white text-left shadow-[0_1px_3px_rgba(10,22,40,0.06)] transition hover:border-[#B5C9E8] hover:shadow-[0_4px_14px_rgba(10,22,40,0.12)] active:cursor-grabbing"
              style={{ borderLeftWidth: '3px', borderLeftColor: borderColor }}
            >
              <div className="px-3 pb-2.5 pt-3">
                {/* Labels */}
                {visibleLabels.length > 0 && (
                  <div className="mb-2 flex flex-wrap gap-1">
                    {visibleLabels.map((label) => (
                      <span
                        key={label.id}
                        style={{ backgroundColor: `${label.color}20`, color: label.color, borderColor: `${label.color}50` }}
                        className="rounded-full border px-2 py-px text-[10px] font-semibold"
                      >
                        {label.name}
                      </span>
                    ))}
                    {extraLabels > 0 && (
                      <span className="rounded-full border border-[#DDE3EE] px-2 py-px text-[10px] font-semibold text-[#8497B4]">
                        +{extraLabels}
                      </span>
                    )}
                  </div>
                )}

                <span className="mb-1.5 inline-flex text-[10px] font-bold uppercase tracking-wide text-[#6B84AA]">
                  {taskKey}
                </span>

                {/* Title */}
                <p className="line-clamp-2 text-[13px] font-semibold leading-snug text-[#0A1628]">{task.title}</p>

                {/* Footer */}
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  {/* Meta */}
                  <div className="flex items-center gap-3 text-[11px]">
                    {task.dueAtLabel && task.dueAtLabel !== 'Без срока' && (
                      <span className={`inline-flex items-center gap-1 font-medium ${isOverdue ? 'text-[#EF4444]' : 'text-[#8497B4]'}`}>
                        <MaterialSymbol name="calendar_today" size={11} color="currentColor" />
                        {task.dueAtLabel}
                      </span>
                    )}
                    {task.attachmentsCount > 0 && (
                      <span className="inline-flex items-center gap-1 text-[#8497B4]">
                        <MaterialSymbol name="attach_file" size={11} color="currentColor" />
                        {task.attachmentsCount}
                      </span>
                    )}
                    {subtasksCount > 0 && (
                      <span className="inline-flex items-center gap-1 text-[#8497B4]">
                        <MaterialSymbol name="account_tree" size={11} color="currentColor" />
                        {subtasksCount}
                      </span>
                    )}
                  </div>

                  {/* Assignee avatars */}
                  <div className="ml-auto flex items-center gap-2">
                    {visibleAssignees.length > 0 && (
                      <div className="flex items-center">
                        <div className="flex -space-x-1.5">
                          {visibleAssignees.map((id) => (
                            <AssigneeAvatar key={id} id={id} fullName={assigneeNamesById?.get(id)} />
                          ))}
                        </div>
                        {extraAssignees > 0 && (
                          <span className="ml-1 text-[10px] font-semibold text-[#8497B4]">+{extraAssignees}</span>
                        )}
                      </div>
                    )}

                    <span
                      style={{ backgroundColor: `${borderColor}18`, color: borderColor }}
                      className="inline-flex rounded-full border border-white/70 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide shadow-[0_1px_3px_rgba(10,22,40,0.10)]"
                    >
                      {task.priorityLabel}
                    </span>
                  </div>
                </div>
              </div>
            </button>
          )
        })}

        {hasMore && (
          <div 
            ref={setupObserver} 
            className="flex h-[60px] w-full items-center justify-center py-4"
          >
            {isLoadingMore ? (
              <div className="flex flex-col items-center gap-1">
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#1E88E5] border-t-transparent" />
                <span className="text-[10px] font-medium text-[#8497B4]">Загрузка...</span>
              </div>
            ) : (
              <div className="h-px w-full bg-transparent" />
            )}
          </div>
        )}
      </div>
    </section>
  )
}
