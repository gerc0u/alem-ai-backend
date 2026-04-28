import type { BoardMemberViewModel, BoardUserViewModel } from '../../view-models/BoardViewModel'
import AppSelect from '../../../shared/ui/AppSelect'
import MaterialSymbol from '../../../shared/ui/MaterialSymbol'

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

const ROLE_LABELS: Record<string, string> = {
  owner: 'Владелец',
  editor: 'Редактор',
  member: 'Участник',
}

const AVATAR_COLORS = [
  'bg-blue-500',
  'bg-indigo-500',
  'bg-purple-500',
  'bg-pink-500',
  'bg-rose-500',
  'bg-orange-500',
  'bg-amber-500',
  'bg-emerald-500',
  'bg-teal-500',
  'bg-cyan-500',
]

function UserAvatar({ name, userId }: { name: string; userId: number }) {
  const initials = name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
  const colorIndex = userId % AVATAR_COLORS.length
  const bgColor = AVATAR_COLORS[colorIndex]

  return (
    <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[13px] font-bold text-white shadow-sm ${bgColor}`}>
      {initials}
    </div>
  )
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
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-[#0A1628]/45 p-4 backdrop-blur-[2px] animate-in fade-in duration-200">
      <div className="relative w-full max-w-xl overflow-hidden rounded-3xl border border-[#DCE4F1] bg-white shadow-[0_24px_70px_rgba(10,22,40,0.35)] animate-in zoom-in-95 duration-200">
        <header className="flex items-center justify-between border-b border-[#F0F4FA] bg-white px-8 py-5">
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-[#10233F]">Участники доски</h2>
            <p className="text-xs text-[#6F86A8]">Управление доступом и ролями пользователей</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#DDE5F2] bg-white text-[#4D6486] transition hover:bg-[#F3F7FE] hover:text-[#1E88E5]"
          >
            <MaterialSymbol name="close" size={20} color="currentColor" />
          </button>
        </header>

        <div className="p-8">
          {isOwner && (
            <div className="mb-8 flex items-end gap-3">
              <div className="flex-1">
                <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-[#8497B4]">Добавить пользователя</span>
                <AppSelect
                  value={selectedUserId}
                  options={[
                    { value: '', label: 'Выбрать из списка...' },
                    ...available.map((user) => ({ value: String(user.id), label: user.fullName })),
                  ]}
                  onChange={onSelectedUserIdChange}
                  searchable
                  searchPlaceholder="Поиск по имени..."
                  className="w-full"
                  ariaLabel="Выбор участника"
                />
              </div>
              <div className="w-32">
                <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-[#8497B4]">Роль</span>
                <AppSelect
                  value={selectedRole}
                  options={[
                    { value: 'member', label: 'Участник' },
                    { value: 'editor', label: 'Редактор' },
                  ]}
                  onChange={onSelectedRoleChange}
                  className="w-full"
                  showButtonAvatar={false}
                />
              </div>
              <button
                type="button"
                disabled={isSubmitting || !selectedUserId}
                onClick={onAdd}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#1E88E5] px-5 text-sm font-bold text-white shadow-md transition hover:bg-[#1878CA] disabled:cursor-not-allowed disabled:opacity-50 active:scale-[0.98]"
              >
                <MaterialSymbol name="person_add" size={18} color="white" />
                Добавить
              </button>
            </div>
          )}

          <div className="max-h-[360px] space-y-3 overflow-y-auto pr-2 custom-scrollbar">
            {members.length ? (
              members.map((member) => {
                const isMemberOwner = member.userId === boardOwnerId
                
                return (
                  <div
                    key={member.userId}
                    className="group flex items-center justify-between rounded-2xl border border-[#F0F4FA] bg-white p-3 transition hover:border-[#DDE5F2] hover:bg-[#F9FBFE] hover:shadow-sm"
                  >
                    <div className="flex items-center gap-3">
                      <UserAvatar name={member.name} userId={member.userId} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#0A1628]">{member.name}</p>
                        {isMemberOwner ? (
                          <span className="inline-flex items-center rounded-full bg-[#EBF4FE] px-2 py-0.5 text-[10px] font-bold text-[#1E88E5]">Владелец</span>
                        ) : isOwner ? (
                          <div className="mt-0.5">
                             <select
                                value={member.role}
                                onChange={(e) => onUpdateRole(member.userId, e.target.value)}
                                disabled={isSubmitting}
                                className="block cursor-pointer bg-transparent text-[11px] font-semibold text-[#6F86A8] outline-none hover:text-[#1E88E5]"
                              >
                                <option value="member">Участник</option>
                                <option value="editor">Редактор</option>
                              </select>
                          </div>
                        ) : (
                          <p className="text-[11px] font-medium text-[#8497B4]">{ROLE_LABELS[member.role] || 'Участник'}</p>
                        )}
                      </div>
                    </div>
                    
                    {isOwner && !isMemberOwner && (
                      <button
                        type="button"
                        onClick={() => onRemove(member.userId)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#8497B4] transition hover:bg-[#FFF2F2] hover:text-[#C53030]"
                        title="Удалить участника"
                      >
                        <MaterialSymbol name="delete" size={18} color="currentColor" />
                      </button>
                    )}
                  </div>
                )
              })
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#F0F4FA]">
                  <MaterialSymbol name="group" size={24} color="#8497B4" />
                </div>
                <p className="text-sm font-medium text-[#8497B4]">Участников пока нет</p>
              </div>
            )}
          </div>
        </div>

        <footer className="flex justify-end border-t border-[#F0F4FA] bg-[#F9FBFE] px-8 py-4">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-xl border border-[#DDE3EE] bg-white px-6 text-sm font-semibold text-[#374C6B] hover:bg-[#F3F7FE]"
          >
            Закрыть
          </button>
        </footer>
      </div>
    </div>
  )
}
