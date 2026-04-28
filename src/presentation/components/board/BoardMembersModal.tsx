import type { BoardMemberViewModel, BoardUserViewModel } from '../../view-models/BoardViewModel'
import AppSelect from '../../../shared/ui/AppSelect'

interface BoardMembersModalProps {
  open: boolean
  members: BoardMemberViewModel[]
  users: BoardUserViewModel[]
  selectedUserId: string
  selectedRole: string
  isSubmitting: boolean
  onClose: () => void
  onSelectedUserIdChange: (value: string) => void
  onSelectedRoleChange: (value: string) => void
  onAdd: () => void
  onRemove: (userId: number) => void
  onUpdateRole: (userId: number, role: string) => void
  boardOwnerId: number
  currentUserId: number | null
}

export default function BoardMembersModal({
  open,
  members,
  users,
  selectedUserId,
  selectedRole,
  isSubmitting,
  onClose,
  onSelectedUserIdChange,
  onSelectedRoleChange,
  onAdd,
  onRemove,
  onUpdateRole,
  boardOwnerId,
  currentUserId,
}: BoardMembersModalProps) {
  if (!open) return null

  const memberIds = new Set(members.map((member) => member.userId))
  const available = users.filter((user) => !memberIds.has(user.id))
  const isOwner = currentUserId !== null && Number(currentUserId) === Number(boardOwnerId)

  return (
    <div className="fixed inset-0 z-[700] flex items-center justify-center bg-[#0A1628]/35 p-4">
      <div className="w-full max-w-xl rounded-2xl border border-[#DDE3EE] bg-white p-5 shadow-[0_18px_60px_rgba(10,22,40,0.25)]">
        <h2 className="text-lg font-bold text-[#0A1628]">Участники доски</h2>

        {isOwner && (
          <div className="mt-4 flex items-center gap-2">
            <AppSelect
              value={selectedUserId}
              options={[
                { value: '', label: 'Выберите пользователя' },
                ...available.map((user) => ({ value: String(user.id), label: user.fullName })),
              ]}
              onChange={onSelectedUserIdChange}
              searchable
              searchPlaceholder="Поиск участника..."
              className="flex-1"
              ariaLabel="Выбор участника"
            />
            <select
              value={selectedRole}
              onChange={(e) => onSelectedRoleChange(e.target.value)}
              className="h-10 rounded-xl border border-[#DDE3EE] bg-white px-3 text-sm font-semibold text-[#374C6B] outline-none"
            >
              <option value="member">Участник</option>
              <option value="editor">Редактор</option>
            </select>
            <button
              type="button"
              disabled={isSubmitting || !selectedUserId}
              onClick={onAdd}
              className="h-10 rounded-xl bg-[#1E88E5] px-4 text-sm font-semibold text-white hover:bg-[#1878CA] disabled:cursor-not-allowed disabled:opacity-60"
            >
              Добавить
            </button>
          </div>
        )}

        <div className="mt-4 max-h-72 space-y-2 overflow-y-auto pr-1">
          {members.length ? (
            members.map((member) => (
              <div
                key={member.userId}
                className="flex items-center justify-between rounded-xl border border-[#EAEFF8] bg-[#F9FBFE] px-3 py-2"
              >
                <div>
                  <p className="text-sm font-semibold text-[#0A1628]">{member.name}</p>
                  {member.userId === boardOwnerId ? (
                    <p className="text-xs font-bold text-[#1E88E5]">Владелец</p>
                  ) : isOwner ? (
                    <select
                      value={member.role}
                      onChange={(e) => onUpdateRole(member.userId, e.target.value)}
                      disabled={isSubmitting}
                      className="mt-0.5 block cursor-pointer rounded border border-[#DDE3EE] bg-white px-1 text-xs font-semibold text-[#374C6B] outline-none hover:border-[#1E88E5]"
                    >
                      <option value="member">Участник</option>
                      <option value="editor">Редактор</option>
                    </select>
                  ) : (
                    <p className="text-xs text-[#8497B4]">{member.role === 'editor' ? 'Редактор' : 'Участник'}</p>
                  )}
                </div>
                {isOwner && member.userId !== boardOwnerId && (
                  <button
                    type="button"
                    onClick={() => onRemove(member.userId)}
                    className="h-8 rounded-lg border border-[#F3D5D5] bg-[#FFF6F6] px-3 text-xs font-semibold text-[#C53030] hover:bg-[#FEEEEE]"
                  >
                    Удалить
                  </button>
                )}
              </div>
            ))
          ) : (
            <p className="rounded-xl border border-dashed border-[#DDE3EE] bg-[#F9FBFE] px-3 py-5 text-center text-sm text-[#8497B4]">
              Участников пока нет
            </p>
          )}
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-xl border border-[#DDE3EE] bg-white px-4 text-sm font-semibold text-[#374C6B] hover:bg-[#F9FAFB]"
          >
            Закрыть
          </button>
        </div>
      </div>
    </div>
  )
}
