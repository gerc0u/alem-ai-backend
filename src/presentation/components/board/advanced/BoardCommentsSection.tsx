import { useEffect, useState } from 'react'
import type { BoardCommentViewModel } from '../../../view-models/BoardViewModel'
import type { BoardTask } from '../../../../domain/entities/board/BoardModels'
import AppConfirmDialog from '../../../../shared/ui/AppConfirmDialog'
import MaterialSymbol from '../../../../shared/ui/MaterialSymbol'

const ALLOWED_PHOTO_MIME_TYPES = new Set(['image/jpeg', 'image/png'])
const ALLOWED_PHOTO_EXTENSIONS = ['.jpg', '.jpeg', '.png']
const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.svg'])
const VIDEO_EXTENSIONS = new Set(['.mp4', '.webm', '.mov', '.m4v', '.avi', '.mkv'])
const AUDIO_EXTENSIONS = new Set(['.mp3', '.wav', '.ogg', '.m4a', '.aac'])
const TEXT_EXTENSIONS = new Set(['.txt', '.md', '.json', '.log', '.csv', '.xml', '.yaml', '.yml'])

type AttachmentPreviewKind = 'image' | 'video' | 'audio' | 'pdf' | 'text' | 'unsupported'

const isSupportedCommentPhoto = (file: File): boolean => {
  if (file.type && ALLOWED_PHOTO_MIME_TYPES.has(file.type.toLowerCase())) {
    return true
  }

  const lowerName = file.name.toLowerCase()
  return ALLOWED_PHOTO_EXTENSIONS.some((extension) => lowerName.endsWith(extension))
}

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

const getAttachmentPreviewIcon = (kind: AttachmentPreviewKind): string => {
  switch (kind) {
    case 'image':
      return 'image'
    case 'video':
      return 'movie'
    case 'audio':
      return 'audiotrack'
    case 'pdf':
      return 'picture_as_pdf'
    case 'text':
      return 'description'
    default:
      return 'insert_drive_file'
  }
}

interface BoardCommentsSectionProps {
  selectedTask: BoardTask | null
  comments: BoardCommentViewModel[]
  isLoading: boolean
  isSubmitting: boolean
  showContainer?: boolean
  showHeader?: boolean
  className?: string
  onCreateComment: (payload: { content: string }) => Promise<void>
  onCreatePhotoComment: (payload: { file: File; content?: string }) => Promise<void>
  onLoadAttachment: (url: string) => Promise<Blob>
  onOpenAttachment: (url: string) => Promise<void>
  onUpdateComment: (commentId: string, content: string) => Promise<void>
  onDeleteComment: (commentId: string) => Promise<void>
}

export default function BoardCommentsSection({
  selectedTask,
  comments,
  isLoading,
  isSubmitting,
  showContainer = true,
  showHeader = true,
  className = '',
  onCreateComment,
  onCreatePhotoComment,
  onLoadAttachment,
  onOpenAttachment,
  onUpdateComment,
  onDeleteComment,
}: BoardCommentsSectionProps) {
  const [text, setText] = useState('')
  const [editingId, setEditingId] = useState('')
  const [editingText, setEditingText] = useState('')
  const [deletingId, setDeletingId] = useState('')
  const [photoError, setPhotoError] = useState('')
  const [attachmentError, setAttachmentError] = useState('')

  const handleOpenCommentAttachment = (url: string) => {
    setAttachmentError('')
    void onOpenAttachment(url).catch((error) => {
      const message = error instanceof Error && error.message
        ? error.message
        : 'Не удалось открыть вложение'
      setAttachmentError(message)
    })
  }

  const content = (
    <>
      {showHeader ? (
        <>
          <h4 className="text-base font-bold text-[#0A1628]">Комментарии задачи</h4>
          <p className="mt-1 text-xs text-[#7186A7]">Обсуждение по выбранной задаче. Сначала выберите задачу на доске.</p>
        </>
      ) : (
        <p className="text-xs text-[#7186A7]">Обсуждение по выбранной задаче. Сначала выберите задачу на доске.</p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={selectedTask ? 'Введите комментарий' : 'Выберите задачу, чтобы добавить комментарий'}
          disabled={!selectedTask || isSubmitting}
          className="h-[34px] min-w-[220px] flex-1 rounded-lg border border-[#DDE3EE] bg-[#F9FBFE] px-2.5 text-sm text-[#0A1628] outline-none focus:border-[#1E88E5] disabled:cursor-not-allowed disabled:opacity-60"
        />
        <button
          type="button"
          disabled={!selectedTask || isSubmitting || !text.trim()}
          onClick={() => {
            void onCreateComment({ content: text.trim() }).then(() => setText(''))
          }}
          className="h-[34px] rounded-lg bg-[#1E88E5] px-3 text-xs font-semibold text-white transition hover:bg-[#1976D2] disabled:cursor-not-allowed disabled:opacity-60"
        >
          Отправить
        </button>
        <label className="inline-flex h-[34px] cursor-pointer items-center rounded-lg border border-[#DDE3EE] bg-white px-2.5 text-xs font-semibold text-[#334E73] transition hover:bg-[#F9FAFB]">
          Фото
          <input
            type="file"
            accept=".jpg,.jpeg,.png,image/jpeg,image/png"
            className="hidden"
            disabled={!selectedTask || isSubmitting}
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file && selectedTask) {
                if (!isSupportedCommentPhoto(file)) {
                  setPhotoError('Допустимы только изображения JPG и PNG.')
                  event.target.value = ''
                  return
                }
                setPhotoError('')
                void onCreatePhotoComment({ file, content: text.trim() || undefined })
                event.target.value = ''
              }
            }}
          />
        </label>
      </div>

      {photoError ? (
        <p className="mt-2 text-xs font-semibold text-[#C53030]">{photoError}</p>
      ) : null}

      {isLoading ? (
        <div className="mt-3 space-y-1.5">
          <div className="h-12 animate-pulse rounded-lg bg-[#EEF3FB]" />
          <div className="h-12 animate-pulse rounded-lg bg-[#EEF3FB]" />
        </div>
      ) : comments.length ? (
        <div className="mt-3 space-y-1.5">
          {comments.map((comment) => (
            <div key={comment.id} className="rounded-lg border border-[#E7EEF8] bg-[#FAFCFF] px-2.5 py-1.5">
              <p className="text-xs font-semibold text-[#0A1628]">{comment.authorName}</p>
              {editingId === comment.id ? (
                <input
                  value={editingText}
                  onChange={(event) => setEditingText(event.target.value)}
                  className="mt-1 h-8 w-full rounded-lg border border-[#DDE3EE] bg-white px-2 text-xs"
                />
              ) : comment.content ? (
                <p className="mt-1 break-words whitespace-pre-wrap text-sm text-[#30496A]">{comment.content}</p>
              ) : null}

              {comment.attachmentUrl ? (
                <CommentAttachmentPreview
                  attachmentUrl={comment.attachmentUrl}
                  disabled={isSubmitting}
                  onLoadAttachment={onLoadAttachment}
                  onOpen={() => handleOpenCommentAttachment(comment.attachmentUrl)}
                  onDelete={() => setDeletingId(comment.id)}
                />
              ) : null}

              <div className="mt-2 flex items-center justify-between text-[11px] text-[#8CA1C0]">
                <span>{comment.createdAtLabel}</span>
                <div className="flex gap-2">
                  {editingId === comment.id ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          if (!editingText.trim()) return
                          void onUpdateComment(comment.id, editingText.trim()).then(() => {
                            setEditingId('')
                            setEditingText('')
                          })
                        }}
                        className="font-semibold text-[#1E88E5]"
                      >
                        Сохранить
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId('')
                          setEditingText('')
                        }}
                        className="font-semibold text-[#64748B]"
                      >
                        Отмена
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(comment.id)
                        setEditingText(comment.content)
                      }}
                      className="font-semibold text-[#1E88E5]"
                    >
                      Редактировать
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDeletingId(comment.id)}
                    className="font-semibold text-[#C53030]"
                  >
                    Удалить
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-3 rounded-xl border border-dashed border-[#DDE3EE] px-3 py-4 text-sm text-[#8497B4]">
          Комментариев пока нет.
        </p>
      )}

      {attachmentError ? (
        <p className="mt-2 text-xs font-semibold text-[#C53030]">{attachmentError}</p>
      ) : null}

      <AppConfirmDialog
        open={Boolean(deletingId)}
        title="Удаление комментария"
        message="Удалить комментарий?"
        confirmText="Удалить"
        isLoading={isSubmitting}
        onCancel={() => setDeletingId('')}
        onConfirm={() => {
          if (!deletingId) return
          void onDeleteComment(deletingId).finally(() => {
            setDeletingId('')
          })
        }}
      />
    </>
  )

  if (!showContainer) {
    return <div className={className}>{content}</div>
  }

  return <section className={`rounded-2xl border border-[#E2EAF5] bg-white p-4 ${className}`}>{content}</section>
}

function CommentAttachmentPreview({
  attachmentUrl,
  disabled,
  onLoadAttachment,
  onOpen,
  onDelete,
}: {
  attachmentUrl: string
  disabled: boolean
  onLoadAttachment: (url: string) => Promise<Blob>
  onOpen: () => void
  onDelete: () => void
}) {
  const fileName = getFileNameFromUrl(attachmentUrl)
  const initialKind = resolveAttachmentPreviewKind('', fileName)
  const [previewUrl, setPreviewUrl] = useState('')
  const [previewLoading, setPreviewLoading] = useState(true)
  const [previewFailed, setPreviewFailed] = useState(false)
  const [resolvedKind, setResolvedKind] = useState<AttachmentPreviewKind>(initialKind)

  useEffect(() => {
    let cancelled = false
    let localObjectUrl = ''

    void onLoadAttachment(attachmentUrl)
      .then((blob) => {
        if (cancelled) return
        const nextKind = resolveAttachmentPreviewKind(blob.type || '', fileName)
        setResolvedKind(nextKind)

        if (nextKind === 'image' || nextKind === 'video') {
          localObjectUrl = URL.createObjectURL(blob)
          setPreviewUrl(localObjectUrl)
        } else {
          setPreviewUrl('')
        }
      })
      .catch(() => {
        if (cancelled) return
        setPreviewFailed(true)
      })
      .finally(() => {
        if (cancelled) return
        setPreviewLoading(false)
      })

    return () => {
      cancelled = true
      if (localObjectUrl) {
        URL.revokeObjectURL(localObjectUrl)
      }
    }
  }, [attachmentUrl, fileName, onLoadAttachment])

  return (
    <div className="mt-2 max-w-[220px] overflow-hidden rounded-xl border border-[#DDE6F2] bg-white shadow-[0_10px_24px_rgba(10,22,40,0.06)]">
      <div className="group relative">
        <button
          type="button"
          onClick={onOpen}
          disabled={disabled}
          className="block w-full text-left disabled:cursor-not-allowed disabled:opacity-70"
        >
          <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden bg-[linear-gradient(180deg,#F8FBFF_0%,#EEF3FB_100%)]">
            {(resolvedKind === 'image' || resolvedKind === 'video') && previewUrl ? (
              resolvedKind === 'image' ? (
                <img src={previewUrl} alt={fileName} className="h-full w-full object-cover transition duration-200 group-hover:scale-[1.03]" />
              ) : (
                <>
                  <video src={previewUrl} muted playsInline preload="metadata" className="h-full w-full object-cover" />
                  <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(7,17,31,0.06)_0%,rgba(7,17,31,0.28)_100%)]" />
                  <div className="pointer-events-none absolute flex h-12 w-12 items-center justify-center rounded-full bg-white/92 text-[#1A3F73] shadow-[0_10px_20px_rgba(10,22,40,0.16)]">
                    <MaterialSymbol name="play_arrow" size={24} color="currentColor" />
                  </div>
                </>
              )
            ) : previewLoading ? (
              <div className="h-7 w-7 animate-spin rounded-full border-[3px] border-[#1E88E5] border-t-transparent" />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#3A5D8F] shadow-[0_8px_20px_rgba(10,22,40,0.08)]">
                  <MaterialSymbol name={getAttachmentPreviewIcon(resolvedKind)} size={24} color="currentColor" />
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-[#E6ECF5] px-2.5 py-1.5">
            <p className="truncate text-xs font-semibold text-[#0A1628]">{fileName}</p>
            {previewFailed ? <p className="mt-1 text-[11px] text-[#8497B4]">Миниатюра не загрузилась</p> : null}
          </div>
        </button>

        <div className="absolute right-2 top-2 flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpen}
            disabled={disabled}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/50 bg-[#0F172A]/74 text-white shadow-[0_10px_24px_rgba(10,22,40,0.22)] transition hover:bg-[#163056] disabled:cursor-not-allowed disabled:opacity-60"
            aria-label="Открыть вложение"
          >
            <MaterialSymbol name="zoom_in" size={16} color="currentColor" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            disabled={disabled}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/50 bg-[#0F172A]/74 text-white shadow-[0_10px_24px_rgba(10,22,40,0.22)] transition hover:bg-[#8D2433] disabled:cursor-not-allowed disabled:opacity-60"
            aria-label="Удалить комментарий"
          >
            <MaterialSymbol name="delete" size={16} color="currentColor" />
          </button>
        </div>
      </div>
    </div>
  )
}
