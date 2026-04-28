import type { ChatConversationSummary, ChatToolInfo } from '../api/types'
import { formatConversationTimestamp } from '../utils'
import { Icon } from './Icons'

type SelectedTool = 'chat' | 'meeting-ai' | 'tzai' | 'smart-agent'

interface SidebarProps {
  collapsed: boolean
  compact: boolean
  selectedTool: SelectedTool
  onSelectTool: (tool: SelectedTool) => void
  onClose: () => void
  tools: ChatToolInfo[]
  showChatHistory: boolean
  conversations: ChatConversationSummary[]
  selectedConversationId: string
  onSelectConversation: (convId: string) => void
  onCreateConversation: () => void
  isConversationsLoading: boolean
  isConversationLoading: boolean
  isCreatingConversation: boolean
  conversationsError: string
  detailError: string
}

const normalizeHistoryError = (value: string): string => {
  if (!value) return value
  if (/not\s+found/i.test(value)) {
    return 'История чатов пока недоступна на сервере.'
  }
  return value
}

export function Sidebar({
  collapsed,
  compact,
  selectedTool,
  onSelectTool,
  onClose,
  tools,
  showChatHistory,
  conversations,
  selectedConversationId,
  onSelectConversation,
  onCreateConversation,
  isConversationsLoading,
  isConversationLoading,
  isCreatingConversation,
  conversationsError,
  detailError,
}: SidebarProps) {
  const findTool = (...ids: string[]) => tools.find((tool) => ids.includes(tool.id))
  const meetingTool = findTool('meeting-ai', 'meeting_ai')

  const safeToolCards: Array<{ id: SelectedTool; title: string }> = [
    { id: 'chat', title: 'Чат AI' },
    { id: 'smart-agent', title: 'Умный Агент' },
    { id: 'tzai', title: 'Разбор ТЗ' },
    { id: 'meeting-ai', title: meetingTool?.label || 'Итоги встреч' },
  ]

  return (
    <>
      {compact && (
        <button
          onClick={onClose}
          className={`fixed inset-0 z-30 transition-opacity duration-300 ${
            !collapsed ? 'bg-gray-900/40 opacity-100' : 'bg-transparent opacity-0 pointer-events-none'
          }`}
          aria-label="Закрыть меню"
        />
      )}

      <aside
        className={`bg-[#f9fafb] border-r border-gray-200 flex flex-col h-full transition-[width,transform,opacity] duration-300 ease-in-out ${
          compact
            ? `fixed inset-y-0 left-0 z-40 w-[85vw] max-w-[320px] shadow-2xl ${
                !collapsed ? 'translate-x-0 opacity-100' : '-translate-x-full opacity-0 pointer-events-none'
              }`
            : `shrink-0 overflow-hidden ${
                !collapsed ? 'w-[280px] translate-x-0 opacity-100' : 'w-0 -translate-x-4 opacity-0 pointer-events-none'
              }`
        }`}
      >
        <div className="px-5 py-5 flex items-center justify-between border-b border-gray-200 bg-white">
          <div className="flex items-center gap-3">
             <p className="text-[17px] font-bold text-gray-900 tracking-tight">Alem AI</p>
          </div>
          {compact && (
            <button onClick={onClose} className="p-2 -mr-2 text-gray-500 hover:text-gray-700">
               <span className="sr-only">Close</span>
               <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto hide-scrollbars flex flex-col">
          <div className="px-4 py-5 border-b border-gray-200">
            <h3 className="px-2 text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Инструменты</h3>
            <div className="space-y-1">
              {safeToolCards.map((tool) => {
                const isActive = selectedTool === tool.id
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => {
                      onSelectTool(tool.id)
                      if (compact) onClose()
                    }}
                    className={`w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-blue-50 text-blue-700'
                        : 'text-gray-700 hover:bg-gray-100'
                    }`}
                  >
                    <span className="flex-1 truncate">{tool.title}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {showChatHistory && (
            <div className="px-4 py-5 flex-1 flex flex-col min-h-0">
              <div className="flex items-center justify-between mb-3 px-2">
                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">История чатов</h3>
                <button
                  type="button"
                  onClick={onCreateConversation}
                  disabled={isCreatingConversation}
                  className="p-1 text-gray-400 hover:text-blue-600 transition-colors disabled:opacity-50"
                  title="Новый чат"
                >
                   <Icon.Plus />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto hide-scrollbars -mx-2 px-2 space-y-0.5">
                {isConversationsLoading ? (
                  <p className="text-sm text-gray-500 px-2 py-2">Загрузка...</p>
                ) : conversations.length === 0 && conversationsError ? (
                  <p className="text-sm text-red-500 px-2 py-2">{normalizeHistoryError(conversationsError)}</p>
                ) : conversations.length === 0 ? (
                  <p className="text-sm text-gray-400 px-2 py-2">Диалогов пока нет</p>
                ) : (
                  <>
                    {detailError && (
                      <div className="mb-2 px-2 py-1.5 bg-red-50 border border-red-100 rounded-lg">
                        <p className="text-[11px] text-red-600 leading-tight">
                          {normalizeHistoryError(detailError)}
                        </p>
                      </div>
                    )}
                    {conversations.map((conversation) => {
                    const isActive = selectedConversationId === conversation.conv_id
                    const stamp = formatConversationTimestamp(conversation.updated_at || conversation.last_message_at)

                    return (
                      <button
                        key={conversation.conv_id}
                        type="button"
                        onClick={() => onSelectConversation(conversation.conv_id)}
                        className={`w-full text-left px-3 py-2 rounded-lg transition-colors group ${
                          isActive
                            ? 'bg-white shadow-sm border border-gray-200'
                            : 'hover:bg-gray-100 border border-transparent'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 overflow-hidden">
                          <p className={`text-sm truncate ${isActive ? 'font-semibold text-gray-900' : 'font-medium text-gray-700'}`}>
                            {conversation.name || 'Новый чат'}
                          </p>
                        </div>
                        <div className="flex items-center justify-between mt-0.5">
                          <p className="text-[11px] truncate text-gray-500 flex-1 pr-2">
                             {conversation.preview || conversation.last_message || 'Без сообщений'}
                          </p>
                          {stamp && <span className="text-[10px] text-gray-400 shrink-0">{stamp}</span>}
                        </div>
                      </button>
                     )
                  })}
                  </>
                )}

                {isConversationLoading && (
                  <div className="px-3 py-2">
                     <span className="inline-flex gap-1">
                       <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
                       <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse delay-75" />
                       <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse delay-150" />
                     </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </aside>
    </>
  )
}
