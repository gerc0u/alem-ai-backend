import { useEffect, useMemo, useRef, useState } from 'react'
import MaterialSymbol from './MaterialSymbol'

export interface AppSelectOption {
  label: string
  value: string
  disabled?: boolean
}

interface AppSelectProps {
  value: string
  options: AppSelectOption[]
  onChange: (value: string) => void
  placeholder?: string
  disabled?: boolean
  className?: string
  buttonClassName?: string
  menuClassName?: string
  ariaLabel?: string
  searchable?: boolean
  searchPlaceholder?: string
  multiple?: boolean
  selectedValues?: string[]
  onSelectedValuesChange?: (values: string[]) => void
  closeOnSelect?: boolean
  selectedSummaryText?: (options: AppSelectOption[]) => string
}

export default function AppSelect({
  value,
  options,
  onChange,
  placeholder = 'Выберите значение',
  disabled = false,
  className = '',
  buttonClassName = '',
  menuClassName = '',
  ariaLabel,
  searchable = false,
  searchPlaceholder = 'Поиск...',
  multiple = false,
  selectedValues,
  onSelectedValuesChange,
  closeOnSelect,
  selectedSummaryText,
}: AppSelectProps) {
  const rootRef = useRef<HTMLDivElement | null>(null)
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const isMultiple = multiple && Array.isArray(selectedValues) && typeof onSelectedValuesChange === 'function'

  const selected = useMemo(() => options.find((option) => option.value === value), [options, value])
  const selectedSet = useMemo(() => new Set(selectedValues ?? []), [selectedValues])
  const selectedOptions = useMemo(
    () => options.filter((option) => selectedSet.has(option.value)),
    [options, selectedSet],
  )
  const shouldCloseOnSelect = closeOnSelect ?? !isMultiple

  const filteredOptions = useMemo(() => {
    if (!searchable) return options
    const query = search.trim().toLowerCase()
    if (!query) return options

    return options.filter((option) => {
      const label = option.label.toLowerCase()
      const optionValue = option.value.toLowerCase()
      return label.includes(query) || optionValue.includes(query)
    })
  }, [options, search, searchable])

  const closeMenu = () => {
    setOpen(false)
    setSearch('')
  }

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (!rootRef.current) return
      if (!rootRef.current.contains(event.target as Node)) {
        closeMenu()
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        closeMenu()
      }
    }

    document.addEventListener('mousedown', handleOutsideClick)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [])

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setOpen((prev) => {
            const next = !prev
            if (!next) {
              setSearch('')
            }
            return next
          })
        }}
        className={`flex h-10 w-full items-center justify-between gap-2 rounded-xl border border-[#DDE3EE] bg-[#F9FBFE] px-3 text-left text-sm text-[#0A1628] outline-none transition hover:border-[#C5D2E5] focus:border-[#1E88E5] disabled:cursor-not-allowed disabled:opacity-60 ${buttonClassName}`}
      >
        <span
          className={`min-w-0 flex-1 truncate ${
            isMultiple
              ? selectedOptions.length ? 'text-[#0A1628]' : 'text-[#A2AEC2]'
              : selected ? 'text-[#0A1628]' : 'text-[#A2AEC2]'
          }`}
        >
          {isMultiple
            ? selectedOptions.length
              ? selectedSummaryText
                ? selectedSummaryText(selectedOptions)
                : `Выбрано: ${selectedOptions.length}`
              : placeholder
            : selected?.label || placeholder}
        </span>
        <MaterialSymbol
          name="expand_more"
          size={18}
          color="#64748B"
          style={{
            transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 160ms ease',
          }}
        />
      </button>

      {open && !disabled ? (
        <div
          role="listbox"
          aria-multiselectable={isMultiple || undefined}
          className={`absolute left-0 top-[calc(100%+6px)] z-[420] max-h-56 w-full overflow-auto rounded-xl border border-[#DDE3EE] bg-white p-1 shadow-[0_12px_30px_rgba(10,22,40,0.16)] ${menuClassName}`}
        >
          {searchable ? (
            <div className="px-1.5 pb-1.5">
              <div className="flex h-9 items-center gap-2 rounded-lg border border-[#DDE3EE] bg-[#F9FBFE] px-2.5 focus-within:border-[#1E88E5]">
                <MaterialSymbol name="search" size={14} color="#8497B4" />
                <input
                  autoFocus
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={searchPlaceholder}
                  className="h-full w-full border-none bg-transparent text-xs text-[#0A1628] outline-none placeholder:text-[#A2AEC2]"
                />
              </div>
            </div>
          ) : null}

          {filteredOptions.length ? (
            filteredOptions.map((option) => {
              const isActive = isMultiple ? selectedSet.has(option.value) : option.value === value
              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  disabled={option.disabled}
                  onClick={() => {
                    if (option.disabled) return
                    if (isMultiple) {
                      const nextValues = isActive
                        ? (selectedValues ?? []).filter((selectedValue) => selectedValue !== option.value)
                        : [...(selectedValues ?? []), option.value]
                      onSelectedValuesChange(nextValues)
                      if (shouldCloseOnSelect) {
                        closeMenu()
                      }
                      return
                    }
                    onChange(option.value)
                    if (shouldCloseOnSelect) {
                      closeMenu()
                    }
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm transition ${
                    isActive ? 'bg-[#EBF4FE] text-[#1E88E5]' : 'text-[#0A1628] hover:bg-[#F5F8FC]'
                  } ${option.disabled ? 'cursor-not-allowed opacity-60' : ''}`}
                >
                  <span className="min-w-0 pr-2 leading-5 wrap-break-word">{option.label}</span>
                  {isMultiple ? (
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded border transition ${
                        isActive ? 'border-[#1E88E5] bg-[#1E88E5]' : 'border-[#C7D4E7] bg-white'
                      }`}
                    >
                      {isActive ? <MaterialSymbol name="check" size={12} color="#fff" /> : null}
                    </span>
                  ) : isActive ? <MaterialSymbol name="check" size={16} color="#1E88E5" /> : null}
                </button>
              )
            })
          ) : (
            <p className="px-2.5 py-2 text-xs text-[#8497B4]">Ничего не найдено</p>
          )}
        </div>
      ) : null}
    </div>
  )
}
