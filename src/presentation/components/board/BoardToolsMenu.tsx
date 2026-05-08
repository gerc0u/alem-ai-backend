import { useRef, useEffect } from 'react'
import MaterialSymbol from '../../../shared/ui/MaterialSymbol'

interface BoardToolsMenuProps {
  open: boolean
  onClose: () => void
  onOpenMembers: () => void
  onOpenCreateBoard: () => void
  onOpenCreateColumn: () => void
  onOpenCreateSprint: () => void
  onOpenDeleteSprint: () => void
  onOpenBackground: () => void
  onOpenAlemAI: () => void
  onOpenLabels: () => void
  onOpenEditBoard: () => void
  onOpenDeleteBoard: () => void
  onOpenStats: () => void
  isOwner: boolean
  canModifyBoard: boolean
  canDeleteSprint: boolean
}

export default function BoardToolsMenu({
  open,
  onClose,
  onOpenMembers,
  onOpenCreateBoard,
  onOpenCreateColumn,
  onOpenCreateSprint,
  onOpenDeleteSprint,
  onOpenBackground,
  onOpenAlemAI,
  onOpenLabels,
  onOpenEditBoard,
  onOpenDeleteBoard,
  onOpenStats,
  isOwner,
  canModifyBoard,
  canDeleteSprint,
}: BoardToolsMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return

    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        onClose()
      }
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      ref={menuRef}
      className="absolute right-0 top-full z-[520] mt-2 w-64 origin-top-right flex flex-col overflow-y-auto rounded-2xl border border-[#EFE0D5] bg-[#FDF5F0] shadow-2xl animate-in fade-in zoom-in duration-200 max-h-[60vh] pb-2 custom-scrollbar overscroll-contain"
    >
      <MenuItem icon="group" label="Участники" onClick={() => { onOpenMembers(); onClose(); }} />
      <Divider />
      <MenuItem icon="analytics" label="Статистика" onClick={() => { onOpenStats(); onClose(); }} />
      <Divider />
      <MenuItem icon="add" label="Создать доску" onClick={() => { onOpenCreateBoard(); onClose(); }} />
      {canModifyBoard && (
        <>
          <Divider />
          <MenuItem icon="add_circle" label="Создать Колонку" onClick={() => { onOpenCreateColumn(); onClose(); }} />
          <Divider />
          <MenuItem icon="timer" label="Создать Спринт" onClick={() => { onOpenCreateSprint(); onClose(); }} />
          <Divider />
          <MenuItem icon="delete_sweep" label="Удалить выбранный спринт" onClick={() => { onOpenDeleteSprint(); onClose(); }} danger disabled={!canDeleteSprint} />
          <Divider />
          <MenuItem icon="auto_awesome" label="Создать с Alem AI" onClick={() => { onOpenAlemAI(); onClose(); }} isAI />
          <Divider />
          <MenuItem icon="label" label="Метки" onClick={() => { onOpenLabels(); onClose(); }} />
        </>
      )}
      {isOwner && (
        <>
          <Divider />
          <MenuItem icon="image" label="Настройка Фона" onClick={() => { onOpenBackground(); onClose(); }} />
          <Divider />
          <MenuItem icon="edit" label="Редактировать доску" onClick={() => { onOpenEditBoard(); onClose(); }} />
          <Divider />
          <MenuItem icon="delete" label="Удалить доску" onClick={() => { onOpenDeleteBoard(); onClose(); }} danger />
        </>
      )}
    </div>
  )
}

function MenuItem({
  icon,
  label,
  onClick,
  isAI = false,
  danger = false,
  disabled = false,
}: {
  icon: string
  label: string
  onClick: () => void
  isAI?: boolean
  danger?: boolean
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="group flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-[#F3E6DA] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
    >
      <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${isAI ? 'bg-gradient-to-br from-[#FF9D66] to-[#FF5E62] text-white' : danger ? 'bg-red-50 text-red-600' : 'text-[#374C6B]'}`}>
        <MaterialSymbol name={icon} size={20} color="currentColor" />
      </div>
      <span className={`text-sm font-semibold ${isAI ? 'bg-gradient-to-r from-[#FF9D66] to-[#FF5E62] bg-clip-text text-transparent' : danger ? 'text-red-600' : 'text-[#0A1628]'}`}>
        {label}
      </span>
    </button>
  )
}

function Divider() {
  return <div className="h-px bg-[#EFE0D5]" />
}
