import { ragAuthApi } from '../auth/ragAuthApi';

/** Сообщение в истории диалога (формат backend ChatMessage). */
export interface ChatHistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

/** Источник (фрагмент базы знаний), использованный для ответа. */
export interface ChatSource {
  filename: string;
  page_number: number | null;
  similarity: number;
}

/** Колбэки стримингового RAG-чата. */
export interface ChatStreamHandlers {
  onSources?: (sources: ChatSource[], contextUsed: number) => void;
  onDelta?: (delta: string) => void;
  onError?: (message: string) => void;
  onDone?: () => void;
}

export interface ChatStreamParams {
  botId: string;
  apiKey: string;
  message: string;
  history?: ChatHistoryMessage[];
  topK?: number;
  signal?: AbortSignal;
}

/**
 * Клиент публичного RAG Chat API бэкенда.
 *
 * Общается с `POST /rag-api/chat/{bot_id}` по заголовку `X-API-Key: rag_<key>`
 * (ключ бота генерируется через `POST /rag-api/admin/bots/{bot_id}/api-key`).
 */
export class HttpBotChatRepository {
  /**
   * Генерирует (ротирует) публичный API-ключ бота. Требует JWT владельца/админа.
   * ВНИМАНИЕ: старый ключ перестаёт работать.
   */
  async generateApiKey(botId: string): Promise<string> {
    const token = ragAuthApi.getToken();
    const response = await fetch(`/rag-api/admin/bots/${botId}/api-key`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.detail || 'Не удалось сгенерировать API-ключ');
    }

    const data: { bot_id: string; api_key: string } = await response.json();
    return data.api_key;
  }

  /**
   * Стриминговый RAG-чат с ботом. Парсит Server-Sent Events бэкенда:
   *  - { type: 'sources', sources, context_used }
   *  - { type: 'delta', delta }
   *  - { type: 'error', error }
   *  - [DONE]
   */
  async chatStream(params: ChatStreamParams, handlers: ChatStreamHandlers): Promise<void> {
    const { botId, apiKey, message, history = [], topK = 5, signal } = params;

    const response = await fetch(`/rag-api/chat/${botId}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': apiKey,
      },
      body: JSON.stringify({ message, history, top_k: topK, stream: true }),
      signal,
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.detail || 'Неверный или неактивный API-ключ бота');
    }

    if (!response.body) {
      throw new Error('Пустой ответ от сервера');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        // SSE-события разделяются двойным переводом строки.
        let sepIndex: number;
        while ((sepIndex = buffer.indexOf('\n\n')) !== -1) {
          const rawEvent = buffer.slice(0, sepIndex);
          buffer = buffer.slice(sepIndex + 2);

          const dataLine = rawEvent
            .split('\n')
            .find((line) => line.startsWith('data: '));
          if (!dataLine) continue;

          const payload = dataLine.slice(6).trim();
          if (payload === '[DONE]') {
            handlers.onDone?.();
            return;
          }

          try {
            const parsed = JSON.parse(payload);
            if (parsed.type === 'sources') {
              handlers.onSources?.(parsed.sources ?? [], parsed.context_used ?? 0);
            } else if (parsed.type === 'delta') {
              handlers.onDelta?.(parsed.delta ?? '');
            } else if (parsed.type === 'error') {
              handlers.onError?.(parsed.error ?? 'Ошибка генерации ответа');
            }
          } catch {
            // Пропускаем некорректные кадры.
          }
        }
      }
      handlers.onDone?.();
    } finally {
      reader.releaseLock();
    }
  }
}

export const botChatRepository = new HttpBotChatRepository();