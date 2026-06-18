import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Send,
  Bot as BotIcon,
  User as UserIcon,
  KeyRound,
  FileText,
  RefreshCw,
  AlertTriangle,
  Loader2,
} from 'lucide-react';
import type { Bot } from '../../../domain/entities/bot';
import {
  botChatRepository,
  type ChatHistoryMessage,
  type ChatSource,
} from '../../../infrastructure/repositories/HttpBotChatRepository';

interface BotChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  bot: Bot | null;
  /** Может ли текущий пользователь генерировать API-ключ (owner/admin). */
  canManageKey: boolean;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: ChatSource[];
}

const keyStorageKey = (botId: string) => `rag.bot.apikey.${botId}`;

export default function BotChatModal({ isOpen, onClose, bot, canManageKey }: BotChatModalProps) {
  const [apiKey, setApiKey] = useState('');
  const [keyConfirmed, setKeyConfirmed] = useState(false);
  const [keyInput, setKeyInput] = useState('');
  const [generating, setGenerating] = useState(false);
  const [keyError, setKeyError] = useState<string | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Загружаем сохранённый ключ при открытии конкретного бота.
  useEffect(() => {
    if (!isOpen || !bot) return;
    const saved = sessionStorage.getItem(keyStorageKey(bot.id));
    if (saved) {
      setApiKey(saved);
      setKeyConfirmed(true);
    } else {
      setApiKey('');
      setKeyConfirmed(false);
    }
    setKeyInput('');
    setKeyError(null);
    setMessages([]);
    setInput('');
  }, [isOpen, bot]);

  // Автопрокрутка к последнему сообщению.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, streaming]);

  // Отмена активного стрима при закрытии.
  useEffect(() => {
    if (!isOpen) abortRef.current?.abort();
  }, [isOpen]);

  if (!bot) return null;

  const persistKey = (key: string) => {
    sessionStorage.setItem(keyStorageKey(bot.id), key);
    setApiKey(key);
    setKeyConfirmed(true);
    setKeyError(null);
  };

  const handleUseEnteredKey = () => {
    const trimmed = keyInput.trim();
    if (!trimmed) {
      setKeyError('Введите API-ключ бота');
      return;
    }
    persistKey(trimmed);
  };

  const handleGenerateKey = async () => {
    if (!canManageKey) return;
    const confirmed = window.confirm(
      'Сгенерировать новый API-ключ? Текущий ключ перестанет работать во всех интеграциях этого бота.'
    );
    if (!confirmed) return;

    setGenerating(true);
    setKeyError(null);
    try {
      const newKey = await botChatRepository.generateApiKey(bot.id);
      persistKey(newKey);
    } catch (err: any) {
      setKeyError(err.message || 'Не удалось сгенерировать ключ');
    } finally {
      setGenerating(false);
    }
  };

  const handleResetKey = () => {
    sessionStorage.removeItem(keyStorageKey(bot.id));
    setApiKey('');
    setKeyConfirmed(false);
    setKeyInput('');
  };

  const handleSend = async () => {
    const text = input.trim();
    if (!text || streaming || !keyConfirmed) return;

    const history: ChatHistoryMessage[] = messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', content: text };
    const assistantId = `a-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: assistantId, role: 'assistant', content: '', sources: [] },
    ]);
    setInput('');
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    const appendDelta = (delta: string) =>
      setMessages((prev) =>
        prev.map((m) => (m.id === assistantId ? { ...m, content: m.content + delta } : m))
      );

    try {
      await botChatRepository.chatStream(
        { botId: bot.id, apiKey, message: text, history, topK: 5, signal: controller.signal },
        {
          onSources: (sources) =>
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, sources } : m))
            ),
          onDelta: appendDelta,
          onError: (msg) => appendDelta(`\n\n[Ошибка: ${msg}]`),
        }
      );
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? { ...m, content: m.content || `[Ошибка: ${err.message || 'сбой запроса'}]` }
              : m
          )
        );
        if (/ключ/i.test(err.message || '')) handleResetKey();
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="w-full max-w-2xl h-[80vh] flex flex-col bg-[#0E1B2E] border border-[#1E293B] rounded-3xl shadow-[0_20px_60px_rgba(0,0,0,0.5)] overflow-hidden"
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 200, damping: 24 }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#1E293B] bg-[#070F19]/60">
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2.5 bg-gradient-to-tr from-[#1E88E5] to-[#1565C0] rounded-2xl shadow-[0_4px_12px_rgba(30,136,229,0.3)] shrink-0">
                  <BotIcon className="w-5 h-5 text-white" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-white truncate">{bot.name}</h2>
                  <p className="text-xs text-[#8497B4]">Чат с RAG-ботом</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-xl text-[#8497B4] hover:bg-[#1E293B] hover:text-white transition"
                title="Закрыть"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!keyConfirmed ? (
              /* ── Ввод / генерация API-ключа ── */
              <div className="flex-1 flex flex-col items-center justify-center gap-5 px-8 text-center">
                <div className="w-14 h-14 rounded-2xl bg-[#1E293B]/60 flex items-center justify-center text-[#1E88E5]">
                  <KeyRound className="w-7 h-7" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">Нужен API-ключ бота</h3>
                  <p className="text-sm text-[#8497B4] mt-2 max-w-sm">
                    Чат использует публичный ключ бота (заголовок <code className="text-[#1E88E5]">X-API-Key</code>).
                    Вставьте существующий ключ или сгенерируйте новый.
                  </p>
                </div>

                <div className="w-full max-w-sm space-y-3">
                  <input
                    type="password"
                    value={keyInput}
                    onChange={(e) => setKeyInput(e.target.value)}
                    placeholder="rag_..."
                    className="w-full px-4 py-2.5 bg-[#070F19] border border-[#1E293B] rounded-2xl text-sm text-white placeholder-[#526685] focus:outline-none focus:border-[#1E88E5] focus:ring-1 focus:ring-[#1E88E5] transition"
                  />
                  <button
                    onClick={handleUseEnteredKey}
                    className="w-full px-5 py-2.5 bg-gradient-to-r from-[#1E88E5] to-[#1565C0] text-white text-sm font-semibold rounded-2xl hover:from-[#1976D2] hover:to-[#0D47A1] transition"
                  >
                    Использовать ключ
                  </button>

                  {canManageKey && (
                    <>
                      <div className="flex items-center gap-3 text-[10px] text-[#526685] uppercase tracking-wide">
                        <span className="flex-1 h-px bg-[#1E293B]" />
                        или
                        <span className="flex-1 h-px bg-[#1E293B]" />
                      </div>
                      <button
                        onClick={handleGenerateKey}
                        disabled={generating}
                        className="w-full flex items-center justify-center gap-2 px-5 py-2.5 bg-[#070F19] border border-[#1E293B] text-[#8497B4] text-sm font-semibold rounded-2xl hover:border-[#1E88E5]/50 hover:text-white transition disabled:opacity-60"
                      >
                        {generating ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <RefreshCw className="w-4 h-4" />
                        )}
                        Сгенерировать новый ключ
                      </button>
                      <p className="flex items-start gap-1.5 text-[11px] text-amber-400/80 text-left">
                        <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                        Генерация нового ключа отключит старый во всех интеграциях бота.
                      </p>
                    </>
                  )}

                  {keyError && <p className="text-xs text-red-400">{keyError}</p>}
                </div>
              </div>
            ) : (
              /* ── Окно чата ── */
              <>
                <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
                  {messages.length === 0 && (
                    <div className="h-full flex flex-col items-center justify-center text-center gap-3 text-[#526685]">
                      <BotIcon className="w-10 h-10" />
                      <p className="text-sm max-w-xs">
                        Задайте вопрос — бот ответит на основе своей базы знаний.
                      </p>
                    </div>
                  )}

                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className={`flex gap-3 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}
                    >
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                          m.role === 'user'
                            ? 'bg-gradient-to-tr from-[#9C27B0] to-[#1E88E5]'
                            : 'bg-[#1E293B]'
                        }`}
                      >
                        {m.role === 'user' ? (
                          <UserIcon className="w-4 h-4 text-white" />
                        ) : (
                          <BotIcon className="w-4 h-4 text-[#1E88E5]" />
                        )}
                      </div>

                      <div className={`max-w-[78%] ${m.role === 'user' ? 'items-end' : ''}`}>
                        <div
                          className={`px-4 py-2.5 rounded-2xl text-sm whitespace-pre-wrap leading-relaxed ${
                            m.role === 'user'
                              ? 'bg-[#1E88E5] text-white rounded-tr-sm'
                              : 'bg-[#070F19] border border-[#1E293B] text-gray-200 rounded-tl-sm'
                          }`}
                        >
                          {m.content || (
                            <span className="inline-flex items-center gap-1.5 text-[#8497B4]">
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              Печатает…
                            </span>
                          )}
                        </div>

                        {m.sources && m.sources.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {m.sources.map((s, i) => (
                              <span
                                key={`${m.id}-src-${i}`}
                                className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-[#1E293B]/60 border border-[#1E293B] text-[#8497B4]"
                                title={`Релевантность: ${(s.similarity * 100).toFixed(0)}%`}
                              >
                                <FileText className="w-3 h-3" />
                                {s.filename}
                                {s.page_number != null ? ` · с. ${s.page_number}` : ''}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Composer */}
                <div className="border-t border-[#1E293B] bg-[#070F19]/60 px-4 py-3">
                  <div className="flex items-end gap-2">
                    <textarea
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={handleKeyDown}
                      rows={1}
                      placeholder="Напишите сообщение..."
                      className="flex-1 resize-none max-h-32 px-4 py-2.5 bg-[#0E1B2E] border border-[#1E293B] rounded-2xl text-sm text-white placeholder-[#526685] focus:outline-none focus:border-[#1E88E5] focus:ring-1 focus:ring-[#1E88E5] transition"
                    />
                    <button
                      onClick={handleSend}
                      disabled={streaming || !input.trim()}
                      className="p-2.5 bg-gradient-to-r from-[#1E88E5] to-[#1565C0] text-white rounded-2xl hover:from-[#1976D2] hover:to-[#0D47A1] transition disabled:opacity-50 shrink-0"
                      title="Отправить"
                    >
                      {streaming ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <Send className="w-5 h-5" />
                      )}
                    </button>
                  </div>
                  <div className="flex items-center justify-between mt-2 px-1">
                    <span className="text-[10px] text-[#526685]">
                      Enter — отправить · Shift+Enter — новая строка
                    </span>
                    <button
                      onClick={handleResetKey}
                      className="text-[10px] text-[#526685] hover:text-[#8497B4] transition inline-flex items-center gap-1"
                      title="Сменить API-ключ"
                    >
                      <KeyRound className="w-3 h-3" />
                      Сменить ключ
                    </button>
                  </div>
                </div>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}