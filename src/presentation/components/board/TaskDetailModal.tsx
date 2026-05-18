import { useEffect, useRef, useState } from 'react'
import type { BoardTask } from '../../../domain/entities/board/BoardModels'
import type {
  BoardActivityViewModel,
  BoardCommentViewModel,
  BoardLabelViewModel,
  BoardTaskViewModel,
  BoardUserViewModel,
} from '../../view-models/BoardViewModel'
import AppConfirmDialog from '../../../shared/ui/AppConfirmDialog'
import AppSelect from '../../../shared/ui/AppSelect'
import AppToast from '../../../shared/ui/AppToast'
import MaterialSymbol from '../../../shared/ui/MaterialSymbol'
import BoardCommentsSection from './advanced/BoardCommentsSection'
import TaskAttachmentCard from './TaskAttachmentCard'
import TaskDescriptionMarkdown from './TaskDescriptionMarkdown'

type AttachmentPreviewKind = 'image' | 'video' | 'audio' | 'pdf' | 'text' | 'unsupported'

interface AttachmentPreviewState {
  attachmentId?: string
  sourceUrl?: string
  fileName: string
  mimeType: string
  objectUrl: string
  kind: AttachmentPreviewKind
  textContent?: string
}

const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.svg'])
const VIDEO_EXTENSIONS = new Set(['.mp4', '.webm', '.mov', '.m4v', '.avi', '.mkv'])
const AUDIO_EXTENSIONS = new Set(['.mp3', '.wav', '.ogg', '.m4a', '.aac'])
const TEXT_EXTENSIONS = new Set(['.txt', '.md', '.json', '.log', '.csv', '.xml', '.yaml', '.yml'])

const getFileExtension = (fileName: string): string => {
  const normalized = fileName.trim().toLowerCase()
  const index = normalized.lastIndexOf('.')
  return index >= 0 ? normalized.slice(index) : ''
}

const getFileNameFromUrl = (url: string): string => {
  try {
    const parsed = new URL(url)
    const fromPath = parsed.pathname.split('/').pop()?.trim()
    return fromPath || 'Вложение'
  } catch {
    const fallback = url.split('/').pop()?.split('?')[0]?.trim()
    return fallback || 'Вложение'
  }
}

const arrayBufferToHex = (buffer: ArrayBuffer): string =>
  Array.from(new Uint8Array(buffer))
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')

const createBlobFingerprint = async (blob: Blob): Promise<string> => {
  const buffer = await blob.arrayBuffer()

  if (!('subtle' in crypto)) {
    return `${blob.size}:${blob.type}:${buffer.byteLength}`
  }

  const digest = await crypto.subtle.digest('SHA-256', buffer)
  return `${blob.size}:${blob.type}:${arrayBufferToHex(digest)}`
}

const resolveAttachmentPreviewKind = (mimeType: string, fileName: string): AttachmentPreviewKind => {
  const normalizedMime = mimeType.toLowerCase()
  const extension = getFileExtension(fileName)

  if (normalizedMime.startsWith('image/') || IMAGE_EXTENSIONS.has(extension)) return 'image'
  if (normalizedMime.startsWith('video/') || VIDEO_EXTENSIONS.has(extension)) return 'video'
  if (normalizedMime.startsWith('audio/') || AUDIO_EXTENSIONS.has(extension)) return 'audio'
  if (normalizedMime === 'application/pdf' || extension === '.pdf') return 'pdf'
  if (normalizedMime.startsWith('text/') || TEXT_EXTENSIONS.has(extension)) return 'text'
  return 'unsupported'
}

interface TaskDetailModalProps {
  open: boolean
  task: BoardTask | null
  users: BoardUserViewModel[]
  activity: BoardActivityViewModel | null
  activityLoading: boolean
  labels: BoardLabelViewModel[]
  labelsLoading: boolean
  parentTask: BoardTaskViewModel | null
  availableParentTasks: BoardTaskViewModel[]
  comments: BoardCommentViewModel[]
  commentsLoading: boolean
  saving: boolean
  userRole?: string
  onClose: () => void
  onSave: (payload: {
    title?: string
    description?: string
    priority?: string
    dueAt?: string
    sprintId?: string
    assigneeIds?: number[]
    parentId?: string | null
    clearParentId?: boolean
    status?: string
  }) => Promise<void>
  onDelete: () => void
  onOpenTask: (taskId: string) => void
  onUpload: (file: File) => Promise<void>
  onAddWorklog: (payload: { timeSpentSec: number; comment?: string }) => void
  onAddTaskLabel: (labelId: string) => Promise<void>
  onRemoveTaskLabel: (labelId: string) => Promise<void>
  onCreateBoardLabel: (payload: { name: string; color: string }) => Promise<void>
  onCreateComment: (payload: { content: string }) => Promise<void>
  onCreatePhotoComment: (payload: { file: File; content?: string }) => Promise<void>
  onLoadAttachment: (url: string) => Promise<Blob>
  onDeleteAttachment: (attachmentId: string) => Promise<void>
  onUpdateComment: (commentId: string, content: string) => Promise<void>
  onDeleteComment: (commentId: string) => Promise<void>
  onRefreshComments: () => void
  onRefreshActivity: () => void
  onUpdateStatus?: (status: string) => Promise<void>
  onAiAssist?: () => Promise<void>
  isAiProcessing?: boolean
}

const buildTaskShareUrl = (task: BoardTask): string => {
  const taskRef = task.taskKey || task.id
  const baseUrl = import.meta.env.BASE_URL || '/'
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
  const link = task.link?.trim() || `kanban?task=${encodeURIComponent(taskRef)}`
  const normalizedLink = link.startsWith('/') ? link.slice(1) : link
  const path = `${normalizedBase}${normalizedLink}`
  return `${window.location.origin}${path}`
}

type TaskHistoryEntry = BoardActivityViewModel['history'][number]

const getHistoryEventMeta = (action: string) => {
  const normalized = action.toLowerCase()

  if (normalized.includes('назнач')) {
    return {
      icon: 'person_add',
      iconColor: '#1E88E5',
      iconBackground: '#EBF4FE',
      badgeClassName: 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]',
    }
  }

  if (normalized.includes('снятие') || normalized.includes('удал')) {
    return {
      icon: 'person_remove',
      iconColor: '#DC2626',
      iconBackground: '#FEF2F2',
      badgeClassName: 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]',
    }
  }

  if (normalized.includes('перемещ')) {
    return {
      icon: 'swap_horiz',
      iconColor: '#7C3AED',
      iconBackground: '#F3E8FF',
      badgeClassName: 'border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]',
    }
  }

  if (normalized.includes('обновлен')) {
    return {
      icon: 'edit',
      iconColor: '#D97706',
      iconBackground: '#FFF7ED',
      badgeClassName: 'border-[#FCD34D] bg-[#FFFBEB] text-[#B45309]',
    }
  }

  if (normalized.includes('создан')) {
    return {
      icon: 'task_alt',
      iconColor: '#059669',
      iconBackground: '#ECFDF5',
      badgeClassName: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]',
    }
  }

  return {
    icon: 'history',
    iconColor: '#5B6B82',
    iconBackground: '#EAEFF8',
    badgeClassName: 'border-[#D9E4F3] bg-[#F8FBFF] text-[#526581]',
  }
}

function TaskHistoryList({
  items,
  loading,
}: {
  items: TaskHistoryEntry[]
  loading: boolean
}) {
  if (loading) {
    return (
      <div className="flex min-h-[180px] items-center justify-center">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#1E88E5] border-t-transparent" />
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="flex min-h-[180px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#D9E4F3] bg-white/80 px-6 py-10 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#EEF4FF] text-[#5C7AB3]">
          <MaterialSymbol name="history" size={22} color="currentColor" />
        </div>
        <p className="mt-4 text-sm font-semibold text-[#1A2D45]">История пока пуста</p>
        <p className="mt-1 max-w-[260px] text-xs leading-5 text-[#7B8DAA]">
          Здесь будут появляться изменения статуса, исполнителей, колонок и другие действия по задаче.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const meta = getHistoryEventMeta(item.action)

        return (
          <div key={item.id} className="relative pl-14">
            {idx !== items.length - 1 ? (
              <div className="absolute left-[19px] top-12 h-[calc(100%+16px)] w-px bg-[#D9E4F3]" />
            ) : null}

            <div
              className="absolute left-0 top-1 flex h-10 w-10 items-center justify-center rounded-2xl border border-white shadow-sm"
              style={{ backgroundColor: meta.iconBackground, color: meta.iconColor }}
            >
              <MaterialSymbol name={meta.icon} size={18} color="currentColor" />
            </div>

            <div className="rounded-2xl border border-[#E1E9F5] bg-white p-4 shadow-[0_6px_24px_rgba(15,23,42,0.04)]">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#1A2D45]">{item.userName}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <span className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${meta.badgeClassName}`}>
                      {item.action}
                    </span>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-[#F4F7FB] px-2.5 py-1 text-[11px] font-medium text-[#6B7E99]">
                  {item.createdAtLabel}
                </span>
              </div>

              <p className="mt-3 break-words text-sm leading-6 text-[#415A77]">
                {item.details || item.action}
              </p>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default function TaskDetailModal({
  open,
  task,
  users,
  activity,
  activityLoading,
  labels,
  parentTask,
  availableParentTasks,
  comments,
  commentsLoading,
  saving,
  userRole,
  onClose,
  onDelete,
  onOpenTask,
  onSave,
  onUpload,
  onAddWorklog,
  onAddTaskLabel,
  onRemoveTaskLabel,
  onCreateBoardLabel,
  onCreateComment,
  onCreatePhotoComment,
  onLoadAttachment,
  onDeleteAttachment,
  onUpdateComment,
  onDeleteComment,
  onRefreshComments,
  onRefreshActivity,
  onUpdateStatus,
  onAiAssist,
  isAiProcessing,
}: TaskDetailModalProps) {
  const [title, setTitle] = useState(task?.title ?? '')
  const [description, setDescription] = useState(task?.description ?? '')
  const [priority, setPriority] = useState<BoardTask['priority']>(task?.priority ?? 'medium')
  const [dueAt, setDueAt] = useState(task?.dueAt ? task.dueAt.slice(0, 10) : '')
  const [assigneeIds, setAssigneeIds] = useState<number[]>(task?.assigneeIds ?? [])
  const [parentId, setParentId] = useState(task?.parentId ?? '')
  const [status, setStatus] = useState(task?.status ?? 'TODO')
  const [worklogHours, setWorklogHours] = useState('1')
  const [worklogComment, setWorklogComment] = useState('')
  const [showWorklogForm, setShowWorklogForm] = useState(false)
  const [selectedUploadFile, setSelectedUploadFile] = useState<File | null>(null)
  const [uploadStatus, setUploadStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [preview, setPreview] = useState<AttachmentPreviewState | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewError, setPreviewError] = useState('')
  const [attachmentToDelete, setAttachmentToDelete] = useState<{ id: string; fileName: string } | null>(null)
  const [hiddenTaskAttachmentIds, setHiddenTaskAttachmentIds] = useState<string[]>([])
  const [showNewLabelForm, setShowNewLabelForm] = useState(false)
  const [newLabelName, setNewLabelName] = useState('')
  const [newLabelColor, setNewLabelColor] = useState('#1E88E5')
  const [shareToast, setShareToast] = useState<{ message: string; variant: 'success' | 'error' } | null>(null)
  const [descriptionTab, setDescriptionTab] = useState<'edit' | 'preview'>('edit')
  const [autosaveError, setAutosaveError] = useState('')
  const previewRequestIdRef = useRef(0)
  const descriptionRef = useRef<HTMLTextAreaElement | null>(null)
  const autosaveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const saveInFlightRef = useRef(false)
  const queuedSaveRef = useRef<{
    snapshot: string
    payload: {
      title?: string
      description?: string
      priority?: string
      dueAt?: string
      sprintId?: string
      assigneeIds?: number[]
      parentId?: string | null
      clearParentId?: boolean
    }
  } | null>(null)
  const lastSavedSnapshotRef = useRef('')

  const assignees = users.filter((user) => assigneeIds.includes(user.id))
  const taskLabelIds = new Set((task?.labels ?? []).map((label) => label.id))
  const addableLabelOptions = labels
    .filter((label) => !taskLabelIds.has(label.id))
    .map((label) => ({ value: label.id, label: label.name }))

  const isOwner = userRole === 'owner'
  const isEditor = userRole === 'editor'
  const canEditTask = isOwner || isEditor
  const canDeleteTask = isOwner || isEditor

  const visibleTaskAttachments = (task?.attachments ?? []).filter(
    (attachment) => !hiddenTaskAttachmentIds.includes(attachment.id),
  )
  const previewableAttachments = visibleTaskAttachments.filter((attachment) => Boolean(attachment.downloadUrl))

  const buildPersistPayload = () => ({
    title,
    description,
    priority,
    dueAt: dueAt ? `${dueAt}T00:00:00Z` : '',
    assigneeIds,
    parentId: parentId || undefined,
    clearParentId: !parentId && Boolean(task?.parentId),
  })

  const buildTaskSnapshot = (payload: ReturnType<typeof buildPersistPayload>) =>
    JSON.stringify({
      title: payload.title,
      description: payload.description,
      priority: payload.priority,
      dueAt: payload.dueAt,
      assigneeIds: [...(payload.assigneeIds ?? [])].sort((left, right) => left - right),
      parentId: payload.parentId ?? '',
      clearParentId: Boolean(payload.clearParentId),
    })

  const persistTaskChanges = async (
    snapshot: string,
    payload: ReturnType<typeof buildPersistPayload>,
  ): Promise<void> => {
    if (snapshot === lastSavedSnapshotRef.current) {
      return
    }

    if (saveInFlightRef.current) {
      queuedSaveRef.current = { snapshot, payload }
      return
    }

    saveInFlightRef.current = true
    setAutosaveError('')

    try {
      await onSave(payload)
      lastSavedSnapshotRef.current = snapshot
    } catch (error) {
      setAutosaveError(error instanceof Error && error.message ? error.message : 'Не удалось сохранить изменения')
      throw error
    } finally {
      saveInFlightRef.current = false
    }

    if (queuedSaveRef.current && queuedSaveRef.current.snapshot !== lastSavedSnapshotRef.current) {
      const nextQueuedSave = queuedSaveRef.current
      queuedSaveRef.current = null
      await persistTaskChanges(nextQueuedSave.snapshot, nextQueuedSave.payload)
      return
    }

    queuedSaveRef.current = null
  }

  useEffect(() => {
    if (task) {
      setTitle(task.title || '')
      setDescription(task.description || '')
      setPriority(task.priority || 'medium')
      setDueAt(task.dueAt ? task.dueAt.slice(0, 10) : '')
      setAssigneeIds(task.assigneeIds ?? [])
      setParentId(task.parentId ?? '')
      setStatus(task.status || 'TODO')
      setAutosaveError('')
      setShowWorklogForm(false)
      setWorklogComment('')
      setDescriptionTab('edit')
      lastSavedSnapshotRef.current = buildTaskSnapshot({
        title: task.title || '',
        description: task.description || '',
        priority: task.priority || 'medium',
        dueAt: task.dueAt || '',
        assigneeIds: task.assigneeIds ?? [],
        parentId: task.parentId ?? undefined,
        clearParentId: false,
      })
    }
  }, [task])

  useEffect(() => {
    if (!open || !task || !canEditTask) {
      return
    }

    const payload = buildPersistPayload()
    const nextSnapshot = buildTaskSnapshot(payload)
    if (nextSnapshot === lastSavedSnapshotRef.current || !title.trim()) {
      return
    }

    if (autosaveTimeoutRef.current) {
      clearTimeout(autosaveTimeoutRef.current)
    }

    autosaveTimeoutRef.current = setTimeout(() => {
      autosaveTimeoutRef.current = null
      void persistTaskChanges(nextSnapshot, payload)
    }, 500)

    return () => {
      if (autosaveTimeoutRef.current) {
        clearTimeout(autosaveTimeoutRef.current)
        autosaveTimeoutRef.current = null
      }
    }
  }, [open, task, canEditTask, title, description, priority, dueAt, assigneeIds, parentId])

  useEffect(() => {
    if (!canEditTask || descriptionTab !== 'edit') return
    const textarea = descriptionRef.current
    if (!textarea) return
    textarea.style.height = 'auto'
    textarea.style.height = `${textarea.scrollHeight}px`
  }, [description, open, task?.id, canEditTask, descriptionTab])

  useEffect(() => {
    return () => {
      if (preview?.objectUrl) {
        URL.revokeObjectURL(preview.objectUrl)
      }
    }
  }, [preview])

  const closePreview = () => {
    previewRequestIdRef.current += 1
    setPreview((current) => {
      if (current?.objectUrl) {
        URL.revokeObjectURL(current.objectUrl)
      }
      return null
    })
    setPreviewError('')
    setPreviewLoading(false)
  }

  useEffect(() => {
    if (!open) {
      previewRequestIdRef.current += 1
      setPreview((current) => {
        if (current?.objectUrl) {
          URL.revokeObjectURL(current.objectUrl)
        }
        return null
      })
      setPreviewError('')
      setPreviewLoading(false)
    }
  }, [open])

  useEffect(() => {
    const taskAttachments = task?.attachments ?? []
    const commentAttachmentUrls = comments
      .map((comment) => comment.attachmentUrl)
      .filter(Boolean)

    let cancelled = false

    if (!taskAttachments.length || !commentAttachmentUrls.length) {
      Promise.resolve().then(() => {
        if (!cancelled) {
          setHiddenTaskAttachmentIds([])
        }
      })
      return () => {
        cancelled = true
      }
    }

    void (async () => {
      try {
        const commentFingerprints = new Set(
          await Promise.all(
            commentAttachmentUrls.map(async (url) => {
              const blob = await onLoadAttachment(url)
              return createBlobFingerprint(blob)
            }),
          ),
        )

        const hiddenIds = (
          await Promise.all(
            taskAttachments.map(async (attachment) => {
              if (!attachment.downloadUrl) return null

              const blob = await onLoadAttachment(attachment.downloadUrl)
              const fingerprint = await createBlobFingerprint(blob)
              return commentFingerprints.has(fingerprint) ? attachment.id : null
            }),
          )
        ).filter((value): value is string => Boolean(value))

        if (!cancelled) {
          setHiddenTaskAttachmentIds(hiddenIds)
        }
      } catch {
        if (!cancelled) {
          setHiddenTaskAttachmentIds([])
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [comments, onLoadAttachment, task])

  const handleOpenAttachment = async (input: { url: string; fileName?: string; mimeType?: string; blob?: Blob; attachmentId?: string }) => {
    const requestId = previewRequestIdRef.current + 1
    previewRequestIdRef.current = requestId
    setPreviewLoading(true)
    setPreviewError('')

    try {
      const blob = input.blob ?? await onLoadAttachment(input.url)
      if (requestId !== previewRequestIdRef.current) return
      const fileName = input.fileName || getFileNameFromUrl(input.url)
      const mimeType = blob.type || input.mimeType || ''
      const kind = resolveAttachmentPreviewKind(mimeType, fileName)
      const objectUrl = URL.createObjectURL(blob)
      const textContent = kind === 'text' ? await blob.text() : undefined

      if (requestId !== previewRequestIdRef.current) {
        URL.revokeObjectURL(objectUrl)
        return
      }

      setPreview((current) => {
        if (current?.objectUrl) {
          URL.revokeObjectURL(current.objectUrl)
        }
        return {
          attachmentId: input.attachmentId,
          sourceUrl: input.url,
          fileName,
          mimeType,
          objectUrl,
          kind,
          textContent,
        }
      })
    } catch (error) {
      if (requestId !== previewRequestIdRef.current) return
      const message = error instanceof Error && error.message ? error.message : 'Не удалось открыть вложение'
      setPreviewError(message)
      throw error
    } finally {
      if (requestId === previewRequestIdRef.current) {
        setPreviewLoading(false)
      }
    }
  }

  const currentPreviewIndex = preview
    ? previewableAttachments.findIndex((attachment) =>
        (preview.attachmentId && attachment.id === preview.attachmentId) ||
        (preview.sourceUrl && attachment.downloadUrl === preview.sourceUrl),
      )
    : -1

  const canOpenPrevAttachment = currentPreviewIndex > 0
  const canOpenNextAttachment = currentPreviewIndex >= 0 && currentPreviewIndex < previewableAttachments.length - 1

  const openAttachmentByIndex = (index: number) => {
    if (index < 0 || index >= previewableAttachments.length) return

    const target = previewableAttachments[index]
    void handleOpenAttachment({
      attachmentId: target.id,
      url: target.downloadUrl,
      fileName: target.fileName,
      mimeType: target.mimeType,
    }).catch(() => {})
  }

  useEffect(() => {
    if (!preview && !previewLoading) return

    const handlePreviewNavigation = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft' && canOpenPrevAttachment) {
        event.preventDefault()
        openAttachmentByIndex(currentPreviewIndex - 1)
      }

      if (event.key === 'ArrowRight' && canOpenNextAttachment) {
        event.preventDefault()
        openAttachmentByIndex(currentPreviewIndex + 1)
      }
    }

    document.addEventListener('keydown', handlePreviewNavigation)
    return () => {
      document.removeEventListener('keydown', handlePreviewNavigation)
    }
  }, [preview, previewLoading, canOpenPrevAttachment, canOpenNextAttachment, currentPreviewIndex, previewableAttachments])

  const handleOpenPreviewInNewTab = () => {
    if (!preview?.objectUrl) return

    const anchor = document.createElement('a')
    anchor.href = preview.objectUrl
    anchor.target = '_blank'
    anchor.rel = 'noopener noreferrer'
    document.body.append(anchor)
    anchor.click()
    anchor.remove()
  }

  const handleDownloadPreview = () => {
    if (!preview?.objectUrl) return

    const anchor = document.createElement('a')
    anchor.href = preview.objectUrl
    anchor.download = preview.fileName
    document.body.append(anchor)
    anchor.click()
    anchor.remove()
  }

  const handleCreateLabel = async () => {
    if (!newLabelName.trim()) return
    try {
      await onCreateBoardLabel({ name: newLabelName.trim(), color: newLabelColor })
      setNewLabelName('')
      setShowNewLabelForm(false)
    } catch {
      // handled by parent
    }
  }

  const handlePaste = async (e: React.ClipboardEvent) => {
    const items = e.clipboardData.items
    for (const item of items) {
      if (item.type.includes('image') || item.kind === 'file') {
        const file = item.getAsFile()
        if (file) {
          setIsUploading(true)
          setUploadStatus(null)
          try {
            await onUpload(file)
            setUploadStatus({ type: 'success', text: `Файл «${file.name}» загружен` })
          } catch (error) {
            const message = error instanceof Error && error.message ? error.message : 'Не удалось загрузить файл'
            setUploadStatus({ type: 'error', text: message })
          } finally {
            setIsUploading(false)
          }
        }
      }
    }
  }

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const files = e.dataTransfer.files
    if (files && files.length > 0) {
      setIsUploading(true)
      setUploadStatus(null)
      try {
        for (let i = 0; i < files.length; i++) {
          await onUpload(files[i])
        }
        setUploadStatus({ type: 'success', text: `${files.length} файл(ов) загружено` })
      } catch (error) {
        const message = error instanceof Error && error.message ? error.message : 'Не удалось загрузить файлы'
        setUploadStatus({ type: 'error', text: message })
      } finally {
        setIsUploading(false)
      }
    }
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
  }

  const copyShareLink = async (value: string) => {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value)
      return
    }

    const textarea = document.createElement('textarea')
    textarea.value = value
    textarea.setAttribute('readonly', '')
    textarea.style.position = 'fixed'
    textarea.style.left = '-9999px'
    document.body.appendChild(textarea)
    textarea.select()
    const copied = document.execCommand('copy')
    document.body.removeChild(textarea)
    if (!copied) throw new Error('Не удалось скопировать ссылку')
  }

  const handleCopyTaskLink = async () => {
    if (!task) return

    try {
      await copyShareLink(buildTaskShareUrl(task))
      setShareToast({ message: 'Ссылка на задачу скопирована', variant: 'success' })
    } catch {
      setShareToast({ message: 'Не удалось скопировать ссылку на задачу', variant: 'error' })
    }
  }

  const handleShareTask = async () => {
    if (!task) return

    const shareUrl = buildTaskShareUrl(task)
    const shareTitle = task.title || 'Задача'

    try {
      if (navigator.share) {
        await navigator.share({ title: shareTitle, url: shareUrl })
        return
      }

      await copyShareLink(shareUrl)
      setShareToast({ message: 'Ссылка на задачу скопирована', variant: 'success' })
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return

      try {
        await copyShareLink(shareUrl)
        setShareToast({ message: 'Ссылка на задачу скопирована', variant: 'success' })
      } catch {
        setShareToast({ message: 'Не удалось скопировать ссылку на задачу', variant: 'error' })
      }
    }
  }

  if (!open || !task) return null

  const taskDisplayKey = task.taskKey || `TASK-${task.id.slice(0, 8)}`
  const historyItems = activity?.history ?? []

  return (
    <div 
      className="fixed inset-0 z-[600] flex items-center justify-center bg-[#091728]/45 p-4 backdrop-blur-sm sm:p-6 lg:p-8"
      onPaste={handlePaste}
      onDrop={handleDrop}
      onDragOver={handleDragOver}
    >
      <div className="flex h-full w-full max-w-[1440px] flex-col overflow-hidden rounded-2xl border border-[#DCE4F1] bg-white shadow-[0_24px_70px_rgba(10,22,40,0.35)]">
        <header className="flex items-center justify-between border-b border-[#E1E7F2] bg-white px-4 py-3 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={handleCopyTaskLink}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-[#EEF3FF] px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-[#3F51B5] transition hover:bg-[#E1E9FF]"
              title="Скопировать ссылку на задачу"
            >
              <MaterialSymbol name="content_copy" size={13} color="currentColor" />
              {taskDisplayKey}
            </button>
            <input
              value={title}
              readOnly={!canEditTask}
              onChange={(e) => setTitle(e.target.value)}
              className={`w-full bg-transparent text-lg font-bold text-[#0A1628] outline-none placeholder:text-[#8497B4] ${!canEditTask ? 'cursor-default' : ''}`}
              placeholder="Название задачи"
            />
          </div>
          <div className="flex items-center gap-2">
            {canEditTask ? (
              <span className="hidden text-xs font-medium text-[#7B8DAA] sm:inline">
                {saving ? 'Сохраняем...' : 'Все изменения сохраняются автоматически'}
              </span>
            ) : null}
            <button
              type="button"
              onClick={() => void handleShareTask()}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DDE3EE] bg-white text-[#4D6486] transition hover:bg-[#F3F7FE]"
              aria-label="Поделиться задачей"
              title="Поделиться"
            >
              <MaterialSymbol name="share" size={18} color="currentColor" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DDE3EE] bg-white text-[#4D6486] transition hover:bg-[#F3F7FE]"
              aria-label="Закрыть"
            >
              <MaterialSymbol name="close" size={18} color="currentColor" />
            </button>
          </div>
        </header>

        <main className="flex min-h-0 flex-1 overflow-hidden">
          <div className="flex-1 overflow-y-auto bg-white p-4 [scrollbar-color:#C8D5E8_transparent] [scrollbar-width:thin] sm:p-6">
            <div className="grid grid-cols-1 gap-6">
              <article className="md:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <SectionLabel className="mb-0">Описание</SectionLabel>
                  <div className="flex items-center gap-2">
                    {onAiAssist && (
                      <button
                        type="button"
                        onClick={onAiAssist}
                        disabled={isAiProcessing || (!title.trim() && !description.trim())}
                        className="flex items-center gap-1.5 rounded-lg border border-[#DDE3EE] bg-white px-2 py-1 text-[11px] font-bold text-[#1E88E5] transition hover:border-[#1E88E5] hover:bg-[#F0F7FF] disabled:opacity-50"
                      >
                        {isAiProcessing ? (
                          <MaterialSymbol name="progress_activity" size={14} className="animate-spin" />
                        ) : (
                          <MaterialSymbol name="auto_fix" size={14} />
                        )}
                        ИИ помощник
                      </button>
                    )}
                    {canEditTask ? (
                    <div className="flex rounded-lg border border-[#DDE3EE] bg-[#F8F9FD] p-0.5">
                      <button
                        type="button"
                        onClick={() => setDescriptionTab('edit')}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                          descriptionTab === 'edit'
                            ? 'bg-white text-[#0A1628] shadow-sm'
                            : 'text-[#8497B4] hover:text-[#4D6486]'
                        }`}
                      >
                        Текст
                      </button>
                      <button
                        type="button"
                        onClick={() => setDescriptionTab('preview')}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                          descriptionTab === 'preview'
                            ? 'bg-white text-[#0A1628] shadow-sm'
                            : 'text-[#8497B4] hover:text-[#4D6486]'
                        }`}
                      >
                        Предпросмотр
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
              {canEditTask && descriptionTab === 'edit' ? (
                  <textarea
                    ref={descriptionRef}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="mt-2 w-full min-h-[120px] resize-y overflow-hidden rounded-xl border border-[#DDE3EE] bg-[#F8F9FD] p-3 font-mono text-sm leading-relaxed text-[#0A1628] outline-none focus:border-[#3F51B5]"
                    placeholder="Markdown: **жирный**, `код`, списки, заголовки ##"
                    spellCheck={false}
                  />
                ) : (
                  <div className="mt-2 min-h-[120px] rounded-xl border border-[#DDE3EE] bg-[#F8F9FD] p-3 max-h-[min(52vh,440px)] overflow-y-auto [scrollbar-color:#C8D5E8_transparent] [scrollbar-width:thin]">
                    <TaskDescriptionMarkdown
                      source={description}
                      emptyLabel="Описание не заполнено."
                    />
                  </div>
                )}
                {autosaveError ? (
                  <p className="mt-2 text-xs font-semibold text-[#C53030]">{autosaveError}</p>
                ) : null}
              </article>

              <article className="xl:hidden">
                <SectionLabel>Приоритет</SectionLabel>
                <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                  <button
                    type="button"
                    disabled={!canEditTask}
                    onClick={() => setPriority('critical')}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold transition ${
                      priority === 'critical' ? 'border-[#F8D7D7] bg-[#7C2D12] text-white' : 'border-[#DDE3EE] bg-white text-[#6F86A8]'
                    } ${!canEditTask ? 'opacity-70 cursor-default' : ''}`}
                  >
                    Критичный
                  </button>
                  <button
                    type="button"
                    disabled={!canEditTask}
                    onClick={() => setPriority('high')}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold transition ${
                      priority === 'high' ? 'border-[#F8D7D7] bg-[#FFF5F5] text-[#C53030]' : 'border-[#DDE3EE] bg-white text-[#6F86A8]'
                    } ${!canEditTask ? 'opacity-70 cursor-default' : ''}`}
                  >
                    Высокий
                  </button>
                  <button
                    type="button"
                    disabled={!canEditTask}
                    onClick={() => setPriority('medium')}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold transition ${
                      priority === 'medium' ? 'border-[#FAEFCF] bg-[#FFFDF5] text-[#916A00]' : 'border-[#DDE3EE] bg-white text-[#6F86A8]'
                    } ${!canEditTask ? 'opacity-70 cursor-default' : ''}`}
                  >
                    Средний
                  </button>
                  <button
                    type="button"
                    disabled={!canEditTask}
                    onClick={() => setPriority('low')}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold transition ${
                      priority === 'low' ? 'border-[#D1FAE5] bg-[#F0FDF4] text-[#166534]' : 'border-[#DDE3EE] bg-white text-[#6F86A8]'
                    } ${!canEditTask ? 'opacity-70 cursor-default' : ''}`}
                  >
                    Низкий
                  </button>
                </div>
              </article>

              <article className="xl:hidden">
                <SectionLabel>Статус</SectionLabel>
                <div className="relative">
                  <ItemBox className="flex h-10 items-center justify-between py-0!">
                    <select
                      className="w-full appearance-none bg-transparent text-sm font-bold uppercase text-[#0A1628] outline-none"
                      value={status}
                      onChange={(e) => {
                        const next = e.target.value
                        setStatus(next)
                        if (onUpdateStatus) {
                          void onUpdateStatus(next)
                        }
                      }}
                    >
                      <option value="TODO">К ВЫПОЛНЕНИЮ</option>
                      <option value="IN_PROGRESS">В РАБОТЕ</option>
                      <option value="TEST">ПРОВЕРКА</option>
                      <option value="DONE">ГОТОВО</option>
                    </select>
                    <MaterialSymbol name="expand_more" size={16} color="#6F86A8" />
                  </ItemBox>
                </div>
              </article>

              <article className="xl:hidden">
                <SectionLabel>Исполнитель</SectionLabel>
                <div className="flex flex-col gap-2">
                  {canEditTask ? (
                    <>
                      <AppSelect
                        multiple
                        selectedValues={assigneeIds.map(String)}
                        options={users.map((u) => ({
                          value: String(u.id),
                          label: u.fullName,
                          image: u.avatarUrl,
                        }))}
                        value=""
                        onChange={() => {}}
                        onSelectedValuesChange={(next) => {
                          setAssigneeIds(next.map(Number).filter(Boolean))
                        }}
                        className="w-full sm:w-72"
                        searchable
                        searchPlaceholder="Найти исполнителей..."
                        placeholder="Добавить исполнителя..."
                      />
                      {assigneeIds.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {assigneeIds.map((uid) => {
                            const user = users.find((u) => u.id === uid)
                            if (!user) return null
                            return (
                              <span
                                key={uid}
                                className="inline-flex items-center gap-1.5 rounded-full border border-[#DDE3EE] bg-white px-2 py-0.5 pr-1 text-xs font-medium text-[#29405F] shadow-sm"
                              >
                                {user.avatarUrl ? (
                                  <img src={user.avatarUrl} alt="" className="h-5 w-5 rounded-full object-cover" />
                                ) : (
                                  <div className="flex h-5 w-5 items-center justify-center rounded-full bg-[#EBF4FE] text-[10px] font-bold text-[#1E88E5]">
                                    {user.fullName.slice(0, 2).toUpperCase()}
                                  </div>
                                )}
                                <span className="max-w-[120px] truncate">{user.fullName}</span>
                                <button
                                  type="button"
                                  onClick={() => setAssigneeIds((prev) => prev.filter((id) => id !== uid))}
                                  className="ml-1 flex h-4 w-4 items-center justify-center rounded-full text-[#8497B4] hover:bg-[#FDEAEA] hover:text-[#C53030]"
                                >
                                  ×
                                </button>
                              </span>
                            )
                          })}
                        </div>
                      )}
                    </>
                  ) : assignees.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {assignees.map((user) => (
                        <div
                          key={user.id}
                          className="inline-flex items-center gap-3 rounded-2xl border border-[#F0F4FA] bg-[#F9FBFE] pl-2 pr-4 py-1.5 shadow-sm"
                        >
                          {user.avatarUrl ? (
                            <img src={user.avatarUrl} alt="" className="h-7 w-7 rounded-full object-cover" />
                          ) : (
                            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1E88E5] text-[11px] font-bold text-white uppercase">
                              {user.fullName.slice(0, 2)}
                            </div>
                          )}
                          <span className="text-sm font-bold text-[#0A1628]">{user.fullName}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <span className="text-sm font-medium text-[#8497B4]">Не назначен</span>
                  )}
                </div>
              </article>

              <article className="xl:hidden">
                <SectionLabel>Срок выполнения</SectionLabel>
                <div className="flex items-center gap-2">
                  <MaterialSymbol name="calendar_today" size={18} color="#6F86A8" />
                  <input
                    type="date"
                    value={dueAt}
                    min={new Date().toLocaleDateString('en-CA')}
                    readOnly={!canEditTask}
                    onChange={(e) => setDueAt(e.target.value)}
                    className={`bg-transparent text-sm font-medium text-[#0A1628] outline-none ${!canEditTask ? 'cursor-default' : ''}`}
                  />
                </div>
              </article>

              <article className="md:col-span-2">
                <SectionLabel>Родительская задача</SectionLabel>
                <div className="flex flex-col gap-2">
                  {canEditTask ? (
                    <AppSelect
                      value={parentId}
                      options={[
                        { value: '', label: 'Без родителя' },
                        ...availableParentTasks.map((item) => ({ value: item.id, label: item.title })),
                      ]}
                      onChange={setParentId}
                      className="w-full sm:w-96"
                      searchable
                      searchPlaceholder="Поиск задач..."
                    />
                  ) : null}

                  {parentTask ? (
                    <button
                      type="button"
                      onClick={() => onOpenTask(parentTask.id)}
                      className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#DDE3EE] bg-[#F8F9FD] px-3 py-2 text-left transition hover:border-[#1E88E5] hover:bg-[#F1F7FE]"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-[#0A1628]">{parentTask.title}</span>
                        <span className="mt-0.5 block text-xs text-[#6F86A8]">Открыть родительскую задачу</span>
                      </span>
                      <MaterialSymbol name="open_in_new" size={16} color="#6F86A8" />
                    </button>
                  ) : !canEditTask ? (
                    <span className="text-sm font-medium text-[#8497B4]">Нет родительской задачи</span>
                  ) : null}
                </div>
              </article>

              {(task.subtasks?.length ?? 0) > 0 ? (
                <article className="md:col-span-2">
                  <SectionLabel>Подзадачи</SectionLabel>
                  <div className="space-y-2">
                    {(task.subtasks ?? []).map((subtask) => (
                      <button
                        key={subtask.id}
                        type="button"
                        onClick={() => onOpenTask(subtask.id)}
                        className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#DDE3EE] bg-white px-3 py-2 text-left transition hover:border-[#1E88E5] hover:bg-[#F8FBFF]"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-[#0A1628]">{subtask.title}</span>
                          <span className="mt-0.5 block text-xs text-[#6F86A8]">{subtask.status || 'Без статуса'}</span>
                        </span>
                        <MaterialSymbol name="chevron_right" size={18} color="#6F86A8" />
                      </button>
                    ))}
                  </div>
                </article>
              ) : null}

              <article className="md:col-span-2">
                <div className="space-y-4">
                  <SectionLabel className="!mb-0">Вложения</SectionLabel>
                  <ItemBox className="flex items-center justify-between border-dashed">
                    <span className="truncate pr-3 text-sm text-[#5E7596]">
                      {selectedUploadFile ? selectedUploadFile.name : 'Файл не выбран'}
                    </span>
                    <div className="flex items-center gap-2">
                      <label className="cursor-pointer rounded-lg border border-[#D5DEEC] bg-white px-3 py-1.5 text-xs font-bold text-[#39527A] hover:bg-[#F2F6FD]">
                        Выбрать файл
                        <input
                          type="file"
                          className="hidden"
                          onChange={(e) => {
                            setUploadStatus(null)
                            setSelectedUploadFile(e.target.files?.[0] ?? null)
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        disabled={!selectedUploadFile || isUploading || saving}
                        onClick={() => {
                          if (!selectedUploadFile) return

                          void (async () => {
                            setIsUploading(true)
                            setUploadStatus(null)

                            try {
                              await onUpload(selectedUploadFile)
                              setUploadStatus({ type: 'success', text: `Файл «${selectedUploadFile.name}» загружен` })
                              setSelectedUploadFile(null)
                            } catch (error) {
                              const message =
                                error instanceof Error && error.message
                                  ? error.message
                                  : 'Не удалось загрузить файл'
                              setUploadStatus({ type: 'error', text: message })
                            } finally {
                              setIsUploading(false)
                            }
                          })()
                        }}
                        className="rounded-lg bg-[#3F51B5] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#303F9F] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isUploading ? 'Загрузка...' : 'Загрузить'}
                      </button>
                    </div>
                  </ItemBox>

                  {uploadStatus ? (
                    <p
                      className={`text-xs font-semibold ${
                        uploadStatus.type === 'success' ? 'text-[#1B8F4D]' : 'text-[#C53030]'
                      }`}
                    >
                      {uploadStatus.text}
                    </p>
                  ) : null}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {visibleTaskAttachments.length > 0 ? (
                      visibleTaskAttachments.map((attachment) => (
                        <TaskAttachmentCard
                          key={`${attachment.id}:${attachment.downloadUrl}:${attachment.mimeType}`}
                          attachment={attachment}
                          onLoadAttachment={onLoadAttachment}
                          onOpenAttachment={handleOpenAttachment}
                          onDelete={() => setAttachmentToDelete({ id: attachment.id, fileName: attachment.fileName || 'Файл' })}
                          deleteDisabled={saving}
                        />
                      ))
                    ) : (
                      <p className="text-xs text-[#8497B4]">Вложений пока нет</p>
                    )}
                  </div>

                  {previewError ? (
                    <p className="text-xs font-semibold text-[#C53030]">{previewError}</p>
                  ) : null}
                </div>
              </article>

              <article className="md:col-span-2">
                <SectionLabel icon="refresh" iconOnClick={onRefreshComments} iconDisabled={commentsLoading} iconSpinning={commentsLoading}>Комментарии</SectionLabel>
                <div className="mb-3 rounded-xl border border-[#E4EAF5] bg-[#FBFCFF] p-2.5">
                  <button
                    type="button"
                    onClick={() => setShowWorklogForm((prev) => !prev)}
                    className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left transition hover:bg-[#F3F7FF]"
                  >
                    <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#5C7395]">
                      <MaterialSymbol name="schedule" size={14} color="currentColor" />
                      Учет времени
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#3F51B5]">
                      {showWorklogForm ? 'Скрыть' : 'Добавить'}
                      <MaterialSymbol name={showWorklogForm ? 'expand_less' : 'expand_more'} size={14} color="currentColor" />
                    </span>
                  </button>

                  {showWorklogForm ? (
                    <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-[90px_minmax(0,1fr)_auto_auto]">
                      <input
                        type="number"
                        value={worklogHours}
                        onChange={(e) => setWorklogHours(e.target.value)}
                        className="h-8 rounded-lg border border-[#DDE3EE] bg-white px-2.5 text-xs outline-none"
                        placeholder="Часы"
                      />
                      <input
                        value={worklogComment}
                        onChange={(e) => setWorklogComment(e.target.value)}
                        className="h-8 rounded-lg border border-[#DDE3EE] bg-white px-2.5 text-xs outline-none"
                        placeholder="Комментарий к времени..."
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const h = Number(worklogHours)
                          if (!h || h <= 0) return
                          onAddWorklog({ timeSpentSec: Math.round(h * 3600), comment: worklogComment })
                          setWorklogComment('')
                          setShowWorklogForm(false)
                        }}
                        disabled={saving}
                        className="inline-flex h-8 items-center justify-center rounded-lg bg-[#3F51B5] px-3 text-xs font-semibold text-white transition hover:bg-[#303F9F] disabled:opacity-50"
                      >
                        Записать
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowWorklogForm(false)
                          setWorklogComment('')
                        }}
                        className="inline-flex h-8 items-center justify-center rounded-lg border border-[#DDE3EE] bg-white px-3 text-xs font-semibold text-[#486383] transition hover:bg-[#F3F7FF]"
                      >
                        Отмена
                      </button>
                    </div>
                  ) : null}
                </div>
                <BoardCommentsSection
                  selectedTask={task}
                  comments={comments}
                  isLoading={commentsLoading}
                  isSubmitting={saving}
                  showContainer={false}
                  showHeader={false}
                  onCreateComment={onCreateComment}
                  onCreatePhotoComment={onCreatePhotoComment}
                  onLoadAttachment={onLoadAttachment}
                  onOpenAttachment={(url) => handleOpenAttachment({ url })}
                  onUpdateComment={onUpdateComment}
                  onDeleteComment={onDeleteComment}
                />
              </article>

              <article className="xl:hidden">
                <div className="rounded-[24px] border border-[#E1E9F5] bg-[linear-gradient(180deg,#F9FBFF_0%,#F3F7FD_100%)] shadow-[0_10px_30px_rgba(15,23,42,0.05)]">
                  <div className="flex items-center justify-between border-b border-[#E1E9F5] px-4 py-4 sm:px-5">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#6F86A8]">История</p>
                      <p className="mt-1 text-sm text-[#6B7E99]">
                        {historyItems.length > 0 ? `${historyItems.length} событий по задаче` : 'Последние изменения по задаче'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onRefreshActivity}
                      disabled={activityLoading}
                      aria-label="Обновить историю"
                      className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#D8E3F1] bg-white text-[#6F86A8] transition ${
                        activityLoading ? 'cursor-not-allowed opacity-60' : 'hover:border-[#1E88E5] hover:text-[#1E88E5]'
                      }`}
                    >
                      <span className={activityLoading ? 'animate-spin' : ''}>
                        <MaterialSymbol name="refresh" size={18} color="currentColor" />
                      </span>
                    </button>
                  </div>

                  <div className="max-h-[420px] overflow-y-auto p-4 [scrollbar-color:#C8D5E8_transparent] [scrollbar-width:thin] sm:p-5">
                    <TaskHistoryList items={historyItems} loading={activityLoading} />
                  </div>
                </div>
              </article>
            </div>
          </div>

          <aside className="hidden w-[400px] overflow-y-auto border-l border-[#E1E7F2] bg-[#F8FBFF] [scrollbar-color:#C8D5E8_transparent] [scrollbar-width:thin] xl:flex xl:flex-col">
            <header className="border-b border-[#E1E7F2] px-6 py-4">
              <span className="text-xs font-bold uppercase tracking-wider text-[#6F86A8]">Сведения</span>
            </header>
            <div className="space-y-4 border-b border-[#E1E7F2] p-6">
              <FieldRow label="Статус">
                <select
                  className="w-full rounded-lg border border-[#DDE3EE] bg-white px-3 py-1.5 text-sm font-semibold text-[#0A1628] outline-none"
                  value={status}
                  onChange={(e) => {
                    const next = e.target.value
                    setStatus(next)
                    if (onUpdateStatus) {
                      void onUpdateStatus(next)
                    }
                  }}
                >
                  <option value="TODO">К ВЫПОЛНЕНИЮ</option>
                  <option value="IN_PROGRESS">В РАБОТЕ</option>
                  <option value="TEST">ПРОВЕРКА</option>
                  <option value="DONE">ГОТОВО</option>
                </select>
              </FieldRow>
              <FieldRow label="Исполнитель">
                {canEditTask ? (
                  <AppSelect
                    multiple
                    selectedValues={assigneeIds.map(String)}
                    options={users.map((u) => ({
                      value: String(u.id),
                      label: u.fullName,
                      image: u.avatarUrl,
                    }))}
                    value=""
                    onChange={() => {}}
                    onSelectedValuesChange={(next) => {
                      setAssigneeIds(next.map(Number).filter(Boolean))
                    }}
                    searchable
                    searchPlaceholder="Найти исполнителей..."
                    placeholder="Добавить исполнителя..."
                  />
                ) : (
                  <span className="text-sm font-medium text-[#415A77]">
                    {assignees.length > 0 ? assignees.map((u) => u.fullName).join(', ') : 'Не назначен'}
                  </span>
                )}
              </FieldRow>
              <FieldRow label="Приоритет">
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={!canEditTask}
                    onClick={() => setPriority('critical')}
                    className={`rounded-full border px-2.5 py-1 text-[10px] font-bold transition ${
                      priority === 'critical'
                        ? 'border-transparent bg-[#7C2D12] text-white shadow-sm'
                        : 'border-[#DDE3EE] bg-white text-[#6F86A8] hover:border-[#94A3B8]'
                    }`}
                  >
                    КРИТ
                  </button>
                  <button
                    type="button"
                    disabled={!canEditTask}
                    onClick={() => setPriority('high')}
                    className={`rounded-full border px-2.5 py-1 text-[10px] font-bold transition ${
                      priority === 'high'
                        ? 'border-[#F8D7D7] bg-[#FFF5F5] text-[#C53030] shadow-sm'
                        : 'border-[#DDE3EE] bg-white text-[#6F86A8] hover:border-[#94A3B8]'
                    }`}
                  >
                    ВЫС
                  </button>
                  <button
                    type="button"
                    disabled={!canEditTask}
                    onClick={() => setPriority('medium')}
                    className={`rounded-full border px-2.5 py-1 text-[10px] font-bold transition ${
                      priority === 'medium'
                        ? 'border-[#FAEFCF] bg-[#FFFDF5] text-[#916A00] shadow-sm'
                        : 'border-[#DDE3EE] bg-white text-[#6F86A8] hover:border-[#94A3B8]'
                    }`}
                  >
                    СРЕД
                  </button>
                  <button
                    type="button"
                    disabled={!canEditTask}
                    onClick={() => setPriority('low')}
                    className={`rounded-full border px-2.5 py-1 text-[10px] font-bold transition ${
                      priority === 'low'
                        ? 'border-[#D1FAE5] bg-[#F0FDF4] text-[#166534] shadow-sm'
                        : 'border-[#DDE3EE] bg-white text-[#6F86A8] hover:border-[#94A3B8]'
                    }`}
                  >
                    НИЗ
                  </button>
                </div>
              </FieldRow>
              <FieldRow label="Срок исполнения">
                <input
                  type="date"
                  value={dueAt}
                  min={new Date().toLocaleDateString('en-CA')}
                  readOnly={!canEditTask}
                  onChange={(e) => setDueAt(e.target.value)}
                  className="w-full rounded-lg border border-[#DDE3EE] bg-white px-3 py-1.5 text-sm text-[#0A1628] outline-none"
                />
              </FieldRow>
              <FieldRow label="Метки">
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    {(task.labels ?? []).map((l) => (
                      <span
                        key={l.id}
                        className="inline-flex items-center gap-2 rounded-full border border-[#D9E4F3] bg-[#F8FBFF] px-3 py-1.5 text-xs text-[#294869] shadow-sm"
                      >
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: l.color }} />
                        <span className="font-semibold">{l.name}</span>
                        {canEditTask && (
                          <button
                            type="button"
                            onClick={() => void onRemoveTaskLabel(l.id)}
                            className="text-red-500 hover:text-red-700"
                          >
                            ×
                          </button>
                        )}
                      </span>
                    ))}
                    {canEditTask && (
                      <AppSelect
                        value=""
                        options={[{ value: '', label: 'Добавить...' }, ...addableLabelOptions]}
                        onChange={(val) => val && void onAddTaskLabel(val)}
                        className="min-w-[120px]"
                      />
                    )}
                  </div>
                  {canEditTask && (
                    <button
                      type="button"
                      onClick={() => setShowNewLabelForm(!showNewLabelForm)}
                      className="text-[10px] font-bold uppercase tracking-wider text-[#1E88E5] hover:underline"
                    >
                      {showNewLabelForm ? 'Отмена' : '+ Создать метку'}
                    </button>
                  )}
                  {showNewLabelForm && (
                    <div className="flex items-center gap-2 animate-in fade-in slide-in-from-top-1 duration-200">
                      <input
                        value={newLabelName}
                        onChange={(e) => setNewLabelName(e.target.value)}
                        placeholder="Имя метки..."
                        className="h-9 flex-1 rounded-lg border border-[#DDE3EE] bg-white px-3 text-xs outline-none focus:border-[#3F51B5]"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            handleCreateLabel()
                          }
                        }}
                      />
                      <input
                        type="color"
                        value={newLabelColor}
                        onChange={(e) => setNewLabelColor(e.target.value)}
                        className="h-9 w-9 shrink-0 rounded-lg border border-[#DDE3EE] bg-white p-1"
                      />
                      <button
                        type="button"
                        onClick={handleCreateLabel}
                        disabled={!newLabelName.trim()}
                        className="h-9 rounded-lg bg-[#3F51B5] px-3 text-xs font-bold text-white transition hover:bg-[#303F9F] disabled:opacity-50"
                      >
                        ОК
                      </button>
                    </div>
                  )}
                </div>
              </FieldRow>
            </div>
            <header className="flex items-center justify-between border-b border-[#E1E7F2] px-6 py-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#6F86A8]">История</span>
                <p className="mt-1 text-xs text-[#7B8DAA]">
                  {historyItems.length > 0 ? `${historyItems.length} событий по задаче` : 'Изменения статуса, исполнителей и полей'}
                </p>
              </div>
              <button
                type="button"
                onClick={onRefreshActivity}
                disabled={activityLoading}
                aria-label="Обновить историю"
                className={`inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#6F86A8] transition ${
                  activityLoading ? 'cursor-not-allowed opacity-60' : 'hover:bg-[#EAEFF8] hover:text-[#3F51B5]'
                }`}
              >
                <span className={activityLoading ? 'animate-spin' : ''}>
                  <MaterialSymbol name="refresh" size={16} color="currentColor" />
                </span>
              </button>
            </header>
            <div className="p-5 pb-6">
              <TaskHistoryList items={historyItems} loading={activityLoading} />
            </div>
          </aside>
        </main>

        {canDeleteTask ? (
          <footer className="flex items-center justify-start border-t border-[#E1E7F2] bg-white px-6 py-4">
            <button
              type="button"
              onClick={onDelete}
              className="h-10 rounded-xl border border-[#F3D5D5] bg-[#FFF5F5] px-4 text-sm font-semibold text-[#C53030] hover:bg-[#FEEEEE]"
            >
              Удалить
            </button>
          </footer>
        ) : null}
      </div>

      <AppConfirmDialog
        open={Boolean(attachmentToDelete)}
        title="Удаление файла"
        message={attachmentToDelete ? `Удалить файл «${attachmentToDelete.fileName}»?` : 'Удалить файл?'}
        confirmText="Удалить"
        isLoading={saving}
        onCancel={() => setAttachmentToDelete(null)}
        onConfirm={() => {
          if (!attachmentToDelete) return
          void onDeleteAttachment(attachmentToDelete.id).finally(() => {
            setAttachmentToDelete(null)
          })
        }}
      />

      {(previewLoading || preview) ? (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#091728]/60 p-4 backdrop-blur-[2px]">
          <div className="flex h-full max-h-[calc(100vh-3rem)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#DCE4F1] bg-white shadow-[0_30px_80px_rgba(10,22,40,0.38)]">
            <header className="flex items-center justify-between gap-3 border-b border-[#E1E7F2] bg-[#F8F9FD] px-4 py-3 sm:px-6">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[#0A1628]">{preview?.fileName || 'Вложение'}</p>
                <p className="mt-1 text-xs text-[#6F86A8]">
                  {preview?.mimeType || 'Файл'}
                  {currentPreviewIndex >= 0 ? ` • ${currentPreviewIndex + 1} из ${previewableAttachments.length}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {preview && previewableAttachments.length > 1 ? (
                  <>
                    <button
                      type="button"
                      onClick={() => openAttachmentByIndex(currentPreviewIndex - 1)}
                      disabled={!canOpenPrevAttachment}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#DDE3EE] bg-white px-3 text-xs font-semibold text-[#334E73] transition hover:bg-[#F3F7FE] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <MaterialSymbol name="chevron_left" size={16} color="currentColor" />
                      <span>Предыдущий</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openAttachmentByIndex(currentPreviewIndex + 1)}
                      disabled={!canOpenNextAttachment}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#DDE3EE] bg-white px-3 text-xs font-semibold text-[#334E73] transition hover:bg-[#F3F7FE] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <span>Следующий</span>
                      <MaterialSymbol name="chevron_right" size={16} color="currentColor" />
                    </button>
                  </>
                ) : null}
                {preview ? (
                  <>
                    <button
                      type="button"
                      onClick={handleOpenPreviewInNewTab}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#DDE3EE] bg-white px-3 text-xs font-semibold text-[#334E73] transition hover:bg-[#F3F7FE]"
                    >
                      <MaterialSymbol name="open_in_new" size={14} color="currentColor" />
                      <span>Открыть отдельно</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadPreview}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#DDE3EE] bg-white px-3 text-xs font-semibold text-[#334E73] transition hover:bg-[#F3F7FE]"
                    >
                      <MaterialSymbol name="download" size={14} color="currentColor" />
                      <span>Скачать</span>
                    </button>
                  </>
                ) : null}
                <button
                  type="button"
                  onClick={closePreview}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DDE3EE] bg-white text-[#4D6486] transition hover:bg-[#F3F7FE]"
                  aria-label="Закрыть просмотр"
                >
                  <MaterialSymbol name="close" size={18} color="currentColor" />
                </button>
              </div>
            </header>

            <div className="min-h-0 flex-1 bg-[#EEF4FB] p-4 sm:p-6">
              {previewLoading ? (
                <div className="flex h-full items-center justify-center">
                  <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-[#1E88E5] border-t-transparent" />
                </div>
              ) : preview ? (
                <div className="relative h-full">
                  {previewableAttachments.length > 1 && canOpenPrevAttachment ? (
                    <button
                      type="button"
                      onClick={() => openAttachmentByIndex(currentPreviewIndex - 1)}
                      className="absolute left-3 top-1/2 z-10 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/60 bg-[#0F172A]/74 text-white shadow-[0_12px_30px_rgba(10,22,40,0.28)] transition hover:bg-[#163056]"
                      aria-label="Предыдущее вложение"
                    >
                      <MaterialSymbol name="chevron_left" size={22} color="currentColor" />
                    </button>
                  ) : null}

                  {previewableAttachments.length > 1 && canOpenNextAttachment ? (
                    <button
                      type="button"
                      onClick={() => openAttachmentByIndex(currentPreviewIndex + 1)}
                      className="absolute right-3 top-1/2 z-10 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/60 bg-[#0F172A]/74 text-white shadow-[0_12px_30px_rgba(10,22,40,0.28)] transition hover:bg-[#163056]"
                      aria-label="Следующее вложение"
                    >
                      <MaterialSymbol name="chevron_right" size={22} color="currentColor" />
                    </button>
                  ) : null}

                  <AttachmentPreviewBody preview={preview} />
                </div>
              ) : (
                <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-[#C8D5E8] bg-white/70 text-sm text-[#6F86A8]">
                  Предпросмотр недоступен
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
      {shareToast ? (
        <AppToast
          message={shareToast.message}
          variant={shareToast.variant}
          onClose={() => setShareToast(null)}
        />
      ) : null}
    </div>
  )
}

function SectionLabel({
  children,
  icon,
  iconOnClick,
  iconDisabled = false,
  iconSpinning = false,
  className,
}: {
  children: React.ReactNode
  icon?: string
  iconOnClick?: () => void
  iconDisabled?: boolean
  iconSpinning?: boolean
  className?: string
}) {
  return (
    <div className={`mb-2 flex items-center justify-between ${className || ''}`}>
      <span className="text-[10px] font-bold uppercase tracking-wider text-[#6F86A8]">{children}</span>
      {icon ? (
        <button
          type="button"
          onClick={iconOnClick}
          disabled={iconDisabled}
          className={`flex h-5 w-5 items-center justify-center rounded transition ${
            iconOnClick && !iconDisabled ? 'cursor-pointer hover:bg-[#EAEFF8] hover:text-[#3F51B5]' : ''
          }`}
        >
          <span className={iconSpinning ? 'animate-spin' : ''}>
            <MaterialSymbol name={icon} size={14} color="#6F86A8" />
          </span>
        </button>
      ) : null}
    </div>
  )
}

function ItemBox({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-[#DDE3EE] bg-[#F8F9FD] p-3 ${className}`}>{children}</div>
}

function FieldRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6F86A8]">{label}</p>
      {children}
    </div>
  )
}

function AttachmentPreviewBody({ preview }: { preview: AttachmentPreviewState }) {
  switch (preview.kind) {
    case 'image':
      return (
        <div className="flex h-full items-center justify-center overflow-auto rounded-2xl border border-[#DCE4F1] bg-white p-4">
          <img
            src={preview.objectUrl}
            alt={preview.fileName}
            className="max-h-full max-w-full rounded-xl object-contain shadow-[0_16px_40px_rgba(10,22,40,0.14)]"
          />
        </div>
      )
    case 'video':
      return (
        <div className="flex h-full items-center justify-center rounded-2xl border border-[#DCE4F1] bg-[#07111F] p-4">
          <video src={preview.objectUrl} controls className="max-h-full w-full rounded-xl bg-black" />
        </div>
      )
    case 'audio':
      return (
        <div className="flex h-full items-center justify-center rounded-2xl border border-[#DCE4F1] bg-white p-6">
          <div className="w-full max-w-2xl rounded-2xl border border-[#E1E7F2] bg-[#F8F9FD] p-6">
            <div className="mb-4 flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EAF1FC] text-[#2D4D80]">
                <MaterialSymbol name="graphic_eq" size={24} color="currentColor" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[#0A1628]">{preview.fileName}</p>
                <p className="mt-1 text-xs text-[#6F86A8]">{preview.mimeType || 'Аудио'}</p>
              </div>
            </div>
            <audio src={preview.objectUrl} controls className="w-full" />
          </div>
        </div>
      )
    case 'pdf':
      return (
        <div className="h-full rounded-2xl border border-[#DCE4F1] bg-white p-2">
          <iframe title={preview.fileName} src={preview.objectUrl} className="h-full w-full rounded-xl" />
        </div>
      )
    case 'text':
      return (
        <div className="h-full overflow-auto rounded-2xl border border-[#DCE4F1] bg-white p-4">
          <pre className="whitespace-pre-wrap break-words text-sm leading-6 text-[#1A2D45]">
            {preview.textContent || 'Файл пуст.'}
          </pre>
        </div>
      )
    default:
      return (
        <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-[#C8D5E8] bg-white p-6">
          <div className="max-w-md text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF1FC] text-[#2D4D80]">
              <MaterialSymbol name="insert_drive_file" size={28} color="currentColor" />
            </div>
            <p className="text-base font-bold text-[#0A1628]">{preview.fileName}</p>
            <p className="mt-2 text-sm text-[#5B7193]">
              Для этого типа файла нет встроенного предпросмотра. Можно открыть его в новой вкладке или скачать.
            </p>
          </div>
        </div>
      )
  }
}
