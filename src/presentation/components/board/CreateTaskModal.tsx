import type { BoardSprintViewModel, BoardUserViewModel, BoardLabelViewModel, BoardTaskViewModel } from '../../view-models/BoardViewModel'
import type { BoardTask } from '../../../domain/entities/board/BoardModels'
import { useState } from 'react'
import AppSelect from '../../../shared/ui/AppSelect'
import MaterialSymbol from '../../../shared/ui/MaterialSymbol'
import TaskDescriptionMarkdown from './TaskDescriptionMarkdown'

interface CreateTaskModalProps {
  open: boolean
  users: BoardUserViewModel[]
  sprints: BoardSprintViewModel[]
  allLabels: BoardLabelViewModel[]
  availableParentTasks: BoardTaskViewModel[]
  isSubmitting: boolean
  value: {
    title: string
    description: string
    priority: BoardTask['priority']
    sprintId: string
    dueAt: string
    assigneeIds: number[]
    labelIds: string[]
    parentId: string
    attachmentFileIds: string[]
  }
  uploadedAttachments: { id: string; fileName: string }[]
  onClose: () => void
  onChange: (next: CreateTaskModalProps['value']) => void
  onUpload: (file: File) => Promise<void>
  onRemoveAttachment: (id: string) => void
  onSubmit: () => void
  onCreateBoardLabel: (payload: { name: string; color: string }) => Promise<void>
  onAiAssist?: () => Promise<void>
  isAiProcessing?: boolean
}

export default function CreateTaskModal({
  open,
  users,
  sprints,
  allLabels,
  availableParentTasks,
  isSubmitting,
  value,
  uploadedAttachments,
  onClose,
  onChange,
  onUpload,
  onRemoveAttachment,
  onSubmit,
  onCreateBoardLabel,
  onAiAssist,
  isAiProcessing,
}: CreateTaskModalProps) {
  const [isUploading, setIsUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')

  const [showNewLabelForm, setShowNewLabelForm] = useState(false)
  const [newLabelName, setNewLabelName] = useState('')
  const [newLabelColor, setNewLabelColor] = useState('#1E88E5')
  const [descriptionTab, setDescriptionTab] = useState<'edit' | 'preview'>('edit')

  if (!open) return null

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setIsUploading(true)
    setUploadError('')
    try {
      await onUpload(file)
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Ошибка загрузки')
    } finally {
      setIsUploading(false)
      e.target.value = ''
    }
  }

  const handlePaste = async (e: React.ClipboardEvent) => {
    const items = e.clipboardData.items
    for (const item of items) {
      if (item.type.includes('image') || item.kind === 'file') {
        const file = item.getAsFile()
        if (file) {
          setIsUploading(true)
          setUploadError('')
          try {
            await onUpload(file)
          } catch (err) {
            setUploadError(err instanceof Error ? err.message : 'Ошибка загрузки')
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
      setUploadError('')
      try {
        for (let i = 0; i < files.length; i++) {
          await onUpload(files[i])
        }
      } catch (err) {
        setUploadError(err instanceof Error ? err.message : 'Ошибка загрузки')
      } finally {
        setIsUploading(false)
      }
    }
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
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

  const addableLabelOptions = allLabels
    .filter((l) => !value.labelIds.includes(l.id))
    .map((l) => ({ value: l.id, label: l.name }))

  return (
    <div 
      className="fixed inset-0 z-[700] flex items-center justify-center bg-[#0A1628]/35 p-4"
      onPaste={handlePaste}
      onDrop={handleDrop}
      onDragOver={handleDragOver}
    >
      <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto custom-scrollbar rounded-2xl border border-[#DDE3EE] bg-white p-5 shadow-[0_18px_60px_rgba(10,22,40,0.25)]">
        <h2 className="text-lg font-bold text-[#0A1628]">Новая задача</h2>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          <label className="md:col-span-2">
            <span className="text-xs font-semibold text-[#8497B4]">Название</span>
            <input
              value={value.title}
              onChange={(event) => onChange({ ...value, title: event.target.value })}
              className="mt-1 h-11 w-full rounded-xl border border-[#DDE3EE] bg-[#F9FBFE] px-3 text-sm text-[#0A1628] outline-none focus:border-[#1E88E5]"
            />
          </label>

          <label className="md:col-span-2">
              <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#8497B4]">Описание</span>
                <div className="flex items-center gap-2">
                  {onAiAssist && (
                    <button
                      type="button"
                      onClick={onAiAssist}
                      disabled={isAiProcessing || (!value.title.trim() && !value.description.trim())}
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
                </div>
              </div>
            {descriptionTab === 'edit' ? (
              <textarea
                value={value.description}
                onChange={(event) => onChange({ ...value, description: event.target.value })}
                rows={10}
                spellCheck={false}
                className="mt-1.5 w-full resize-y rounded-xl border border-[#DDE3EE] bg-[#F9FBFE] px-3 py-2 font-mono text-sm leading-relaxed text-[#0A1628] outline-none focus:border-[#1E88E5]"
                placeholder="Можно вставить Markdown: заголовки, **жирный**, списки, `код`…"
              />
            ) : (
              <div className="mt-1.5 max-h-[min(55vh,420px)] min-h-[200px] overflow-y-auto rounded-xl border border-[#DDE3EE] bg-white px-3 py-2.5 custom-scrollbar">
                <TaskDescriptionMarkdown
                  source={value.description}
                  emptyLabel="Пусто — переключитесь на «Текст» и вставьте описание."
                />
              </div>
            )}
          </label>

          <label>
            <span className="text-xs font-semibold text-[#8497B4]">Приоритет</span>
            <AppSelect
              value={value.priority}
              options={[
                { value: 'low', label: 'Низкий' },
                { value: 'medium', label: 'Средний' },
                { value: 'high', label: 'Высокий' },
                { value: 'critical', label: 'Критичный' },
              ]}
              onChange={(next) => onChange({ ...value, priority: next as BoardTask['priority'] })}
              className="mt-1"
              ariaLabel="Выбор приоритета"
            />
          </label>

          <label>
            <span className="text-xs font-semibold text-[#8497B4]">Спринт</span>
            <AppSelect
              value={value.sprintId}
              options={[
                { value: '', label: 'Без спринта' },
                ...sprints.map((sprint) => ({ value: sprint.id, label: sprint.name })),
              ]}
              onChange={(next) => onChange({ ...value, sprintId: next })}
              className="mt-1"
              ariaLabel="Выбор спринта"
            />
          </label>

          <label className="md:col-span-2">
            <span className="text-xs font-semibold text-[#8497B4]">Родительская задача</span>
            <AppSelect
              value={value.parentId}
              options={[
                { value: '', label: 'Без родителя' },
                ...availableParentTasks.map((task) => ({ value: task.id, label: task.title })),
              ]}
              onChange={(next) => onChange({ ...value, parentId: next })}
              className="mt-1"
              ariaLabel="Выбор родительской задачи"
              searchable
              searchPlaceholder="Поиск задач..."
            />
          </label>

          <label>
            <span className="text-xs font-semibold text-[#8497B4]">Срок</span>
            <input
              type="date"
              value={value.dueAt}
              min={new Date().toLocaleDateString('en-CA')}
              onChange={(event) => onChange({ ...value, dueAt: event.target.value })}
              className="mt-1 h-11 w-full rounded-xl border border-[#DDE3EE] bg-[#F9FBFE] px-3 text-sm text-[#0A1628] outline-none focus:border-[#1E88E5]"
            />
          </label>

          <div className="md:col-span-2">
            <span className="text-xs font-semibold text-[#8497B4]">Исполнители</span>
            <AppSelect
              multiple
              selectedValues={value.assigneeIds.map(String)}
              options={users.map((user) => ({
                value: String(user.id),
                label: user.fullName,
                image: user.avatarUrl,
              }))}
              value=""
              onChange={() => {}}
              onSelectedValuesChange={(next) => {
                const ids = next.map(Number).filter(Boolean)
                onChange({ ...value, assigneeIds: ids })
              }}
              className="mt-1"
              ariaLabel="Выбор исполнителей"
              searchable
              searchPlaceholder="Поиск исполнителей..."
              placeholder="Добавить исполнителя..."
            />
            {value.assigneeIds.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {value.assigneeIds.map((uid) => {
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
                          {user.initials}
                        </div>
                      )}
                      <span className="max-w-[120px] truncate">{user.fullName}</span>
                      <button
                        type="button"
                        onClick={() =>
                          onChange({ ...value, assigneeIds: value.assigneeIds.filter((id) => id !== uid) })
                        }
                        className="ml-1 flex h-4 w-4 items-center justify-center rounded-full text-[#8497B4] hover:bg-[#FDEAEA] hover:text-[#C53030]"
                      >
                        ×
                      </button>
                    </span>
                  )
                })}
              </div>
            )}
          </div>

          <div className="md:col-span-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#8497B4]">Метки</span>
              <button
                type="button"
                onClick={() => setShowNewLabelForm(!showNewLabelForm)}
                className="text-[10px] font-bold uppercase tracking-wider text-[#1E88E5] hover:underline"
              >
                {showNewLabelForm ? 'Отмена' : '+ Создать метку'}
              </button>
            </div>

            {showNewLabelForm && (
              <div className="mt-2 flex items-center gap-2 animate-in fade-in slide-in-from-top-1 duration-200">
                <input
                  value={newLabelName}
                  onChange={(e) => setNewLabelName(e.target.value)}
                  placeholder="Имя метки..."
                  className="h-9 flex-1 rounded-lg border border-[#DDE3EE] bg-[#F9FBFE] px-3 text-xs outline-none focus:border-[#1E88E5]"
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
                  className="h-9 rounded-lg bg-[#1E88E5] px-3 text-xs font-bold text-white transition hover:bg-[#1878CA] disabled:opacity-50"
                >
                  ОК
                </button>
              </div>
            )}

            <div className="mt-2 flex flex-wrap gap-2">
              {value.labelIds.map((lid) => {
                const label = allLabels.find((l) => l.id === lid)
                if (!label) return null
                return (
                  <span
                    key={lid}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#DDE3EE] bg-white px-2.5 py-1 text-xs font-medium text-[#29405F] shadow-sm"
                  >
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: label.color }} />
                    {label.name}
                    <button
                      type="button"
                      onClick={() => onChange({ ...value, labelIds: value.labelIds.filter((id) => id !== lid) })}
                      className="ml-1 text-[#8497B4] hover:text-[#C53030]"
                    >
                      ×
                    </button>
                  </span>
                )
              })}
              <AppSelect
                value=""
                options={[{ value: '', label: 'Добавить...' }, ...addableLabelOptions]}
                onChange={(lid) => {
                  if (lid && !value.labelIds.includes(lid)) {
                    onChange({ ...value, labelIds: [...value.labelIds, lid] })
                  }
                }}
                className="min-w-[120px]"
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <span className="text-xs font-semibold text-[#8497B4]">Вложения</span>
            <div className="mt-2 space-y-2">
              {uploadedAttachments.map((file) => (
                <div key={file.id} className="flex items-center justify-between rounded-xl border border-[#DDE3EE] bg-[#F9FBFE] p-2 pr-3">
                  <div className="flex items-center gap-2 overflow-hidden">
                    <MaterialSymbol name="description" size={18} color="#8497B4" />
                    <span className="truncate text-xs text-[#0A1628]">{file.fileName}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveAttachment(file.id)}
                    className="ml-2 text-[#8497B4] hover:text-[#C53030]"
                  >
                    <MaterialSymbol name="delete" size={16} color="currentColor" />
                  </button>
                </div>
              ))}
              
              <label className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#DDE3EE] p-3 text-sm font-semibold text-[#8497B4] transition hover:border-[#1E88E5] hover:text-[#1E88E5] ${isUploading ? 'opacity-50 cursor-wait' : ''}`}>
                {isUploading ? (
                  <>
                    <MaterialSymbol name="progress_activity" size={18} color="currentColor" className="animate-spin" />
                    Загрузка...
                  </>
                ) : (
                  <>
                    <MaterialSymbol name="add" size={18} color="currentColor" />
                    Прикрепить файл
                  </>
                )}
                <input type="file" className="hidden" onChange={handleFileChange} disabled={isUploading} />
              </label>
              {uploadError && <p className="text-[10px] font-semibold text-[#C53030]">{uploadError}</p>}
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2 border-t border-[#F1F4F9] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-xl border border-[#DDE3EE] bg-white px-4 text-sm font-semibold text-[#374C6B] hover:bg-[#F9FAFB]"
          >
            Отмена
          </button>
          <button
            type="button"
            disabled={isSubmitting || !value.title.trim()}
            onClick={onSubmit}
            className="h-10 rounded-xl bg-[#1E88E5] px-4 text-sm font-semibold text-white hover:bg-[#1878CA] disabled:cursor-not-allowed disabled:opacity-60 shadow-[0_4px_12px_rgba(30,136,229,0.25)]"
          >
            {isSubmitting ? 'Создание...' : 'Создать задачу'}
          </button>
        </div>
      </div>
    </div>
  )
}
