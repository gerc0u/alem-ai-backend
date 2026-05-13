import { useState } from 'react'
import MaterialSymbol from '../../../shared/ui/MaterialSymbol'

interface ProfileSettingsSectionProps {
  oldPasswordValue: string
  newPasswordValue: string
  backupPasswordValue: string
  passwordError: string
  backupSyncError: string
  isPasswordSaving: boolean
  isBackupSyncing: boolean
  onOldPasswordChange: (value: string) => void
  onNewPasswordChange: (value: string) => void
  onBackupPasswordChange: (value: string) => void
  onPasswordSubmit: () => void
  onBackupSyncSubmit: () => void
}

export default function ProfileSettingsSection({
  oldPasswordValue,
  newPasswordValue,
  backupPasswordValue,
  passwordError,
  backupSyncError,
  isPasswordSaving,
  isBackupSyncing,
  onOldPasswordChange,
  onNewPasswordChange,
  onBackupPasswordChange,
  onPasswordSubmit,
  onBackupSyncSubmit,
}: ProfileSettingsSectionProps) {
  const [showOldPassword, setShowOldPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showBackupPassword, setShowBackupPassword] = useState(false)

  return (
    <section id="password-settings-section" className="rounded-3xl border border-[#E2E8F0] bg-white p-7 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-center gap-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F1F5F9] text-[#475569]">
          <MaterialSymbol name="security" size={20} color="currentColor" />
        </div>
        <div>
          <h3 className="text-lg font-bold tracking-tight text-[#1E293B]">Безопасность</h3>
          <p className="text-xs font-medium text-[#64748B]">Смена пароля и резервная копия ключа</p>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="space-y-1.5">
          <label className="text-[10px] font-bold uppercase tracking-widest text-[#64748B]">Текущий пароль</label>
          <div className="relative">
            <input
              type={showOldPassword ? 'text' : 'password'}
              value={oldPasswordValue}
              onChange={(e) => onOldPasswordChange(e.target.value)}
              disabled={isPasswordSaving}
              placeholder="Введите текущий пароль"
              className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-10 pr-10 text-xs font-medium outline-none transition-all focus:border-[#475569] focus:bg-white focus:ring-4 focus:ring-[#475569]/5 disabled:opacity-50"
            />
            <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8]">
              <MaterialSymbol name="lock" size={16} color="currentColor" />
            </div>
            <button
              type="button"
              onClick={() => setShowOldPassword(!showOldPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94A3B8] transition-colors hover:text-[#475569]"
            >
              <MaterialSymbol name={showOldPassword ? 'visibility_off' : 'visibility'} size={18} color="currentColor" />
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-[10px] font-bold uppercase tracking-widest text-[#64748B]">Новый пароль</label>
          <div className="relative">
            <input
              type={showNewPassword ? 'text' : 'password'}
              value={newPasswordValue}
              onChange={(e) => onNewPasswordChange(e.target.value)}
              disabled={isPasswordSaving}
              placeholder="Минимум 8 символов"
              className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-10 pr-10 text-xs font-medium outline-none transition-all focus:border-[#475569] focus:bg-white focus:ring-4 focus:ring-[#475569]/5 disabled:opacity-50"
            />
            <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8]">
              <MaterialSymbol name="password" size={16} color="currentColor" />
            </div>
            <button
              type="button"
              onClick={() => setShowNewPassword(!showNewPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94A3B8] transition-colors hover:text-[#475569]"
            >
              <MaterialSymbol name={showNewPassword ? 'visibility_off' : 'visibility'} size={18} color="currentColor" />
            </button>
          </div>
        </div>
      </div>

      {passwordError ? (
        <div className="mt-4 flex items-center gap-2 rounded-lg bg-[#FEF2F2] p-2.5 text-[10px] font-bold text-[#DC2626]">
          <MaterialSymbol name="error" size={14} color="currentColor" />
          {passwordError}
        </div>
      ) : null}

      <div className="mt-6 flex items-center justify-between gap-4 border-t border-[#F1F5F9] pt-6">
        <div className="space-y-1">
          <p className="text-[10px] font-medium text-[#94A3B8]">Используйте длинный и уникальный пароль.</p>
          <p className="text-[10px] font-medium text-[#94A3B8]">После смены пароля резервная копия ключа будет обновлена автоматически.</p>
        </div>
        <button
          onClick={onPasswordSubmit}
          disabled={isPasswordSaving}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#1E293B] px-6 text-xs font-bold text-white transition-all hover:bg-[#0F172A] hover:shadow-md active:scale-95 disabled:opacity-50"
        >
          {isPasswordSaving ? 'Обновление...' : 'Обновить пароль'}
        </button>
      </div>

      <div className="mt-6 border-t border-[#F1F5F9] pt-6">
        <div className="flex flex-wrap items-start justify-between gap-5 rounded-2xl bg-[#F8FAFC] p-5">
          <div className="max-w-xl space-y-2">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#475569] shadow-sm ring-1 ring-[#E2E8F0]">
                <MaterialSymbol name="key_vertical" size={18} color="currentColor" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-[#64748B]">Резервная копия ключа</p>
                <p className="text-sm font-semibold text-[#0F172A]">Обновить копию</p>
              </div>
            </div>

            <p className="text-xs font-medium leading-5 text-[#475569]">Пересохраните резервную копию ключа в актуальном формате.</p>
          </div>

          <div className="w-full max-w-md space-y-3">
            <label className="text-[10px] font-bold uppercase tracking-widest text-[#64748B]">Пароль резервной копии</label>
            <div className="relative">
              <input
                type={showBackupPassword ? 'text' : 'password'}
                value={backupPasswordValue}
                onChange={(e) => onBackupPasswordChange(e.target.value)}
                disabled={isBackupSyncing}
                placeholder="Введите пароль"
                className="h-11 w-full rounded-xl border border-[#D7E0EA] bg-white pl-10 pr-10 text-xs font-medium outline-none transition-all focus:border-[#475569] focus:ring-4 focus:ring-[#475569]/5 disabled:opacity-50"
              />
              <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8]">
                <MaterialSymbol name="lock" size={16} color="currentColor" />
              </div>
              <button
                type="button"
                onClick={() => setShowBackupPassword(!showBackupPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94A3B8] transition-colors hover:text-[#475569]"
              >
                <MaterialSymbol name={showBackupPassword ? 'visibility_off' : 'visibility'} size={18} color="currentColor" />
              </button>
            </div>

            {backupSyncError ? (
              <div className="flex items-center gap-2 rounded-lg bg-[#FEF2F2] p-2.5 text-[10px] font-bold text-[#DC2626]">
                <MaterialSymbol name="error" size={14} color="currentColor" />
                {backupSyncError}
              </div>
            ) : null}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={onBackupSyncSubmit}
                disabled={isBackupSyncing}
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-5 text-xs font-bold text-[#0F172A] transition-all hover:bg-[#F1F5F9] hover:shadow-md active:scale-95 disabled:opacity-50"
              >
                <MaterialSymbol name={isBackupSyncing ? 'sync' : 'refresh'} size={16} color="currentColor" />
                {isBackupSyncing ? 'Обновление...' : 'Обновить'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
