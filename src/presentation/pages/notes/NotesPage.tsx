/* eslint-disable */
// @ts-nocheck
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { authorizedFetch } from '../../../infrastructure/http/authorizedFetch'
import { normalizeBackendAssetUrl } from '../../../infrastructure/http/normalizeBackendAssetUrl'
import { LocalStorageAuthSessionStore } from '../../../infrastructure/storage/LocalStorageAuthSessionStore'
import MaterialSymbol from '../../../shared/ui/MaterialSymbol'

type Mode = 'notes' | 'archive' | 'trash'
type Block =
  | { id: string; type: 'paragraph'; runs: { text: string; marks?: string[] }[] }
  | { id: string; type: 'checklist'; items: { id: string; text: string; checked?: boolean; is_done?: boolean }[] }
  | { id: string; type: 'table'; rows: { text: string }[][] }
  | { id: string; type: 'image'; attachmentId: string; alt?: string }
type Doc = { type: 'doc'; version: number; blocks: Block[] }
type Note = { id: string; title?: string; content?: string; content_text?: string; content_doc?: Doc | null; type?: string; checklist_items?: any[]; folder_id?: string | null; is_pinned?: boolean; is_deleted?: boolean; is_archived?: boolean; updated_at?: string; version: number; attachments?: any[] }
type Folder = { id: string; name: string; sort_order?: number }

const c = { 
  bg: '#F3F7FD', 
  panel: 'rgba(255, 255, 255, 0.76)', 
  glass: 'rgba(255, 255, 255, 0.18)',
  surface: '#FFFFFF',
  border: 'rgba(148, 163, 184, 0.18)', 
  borderHover: 'rgba(59, 130, 246, 0.18)',
  text: '#18181B', 
  muted: '#71717A', 
  accent: '#18181B', 
  primary: '#0F172A',
  brand: '#3B82F6',
  danger: '#EF4444', 
  success: '#10B981',
  indigo: '#4F46E5',
}
const bid = (p = 'b') => `${p}_${Date.now()}_${Math.random().toString(16).slice(2)}`
const emptyDoc = (): Doc => ({ type: 'doc', version: 1, blocks: [{ id: 'p0', type: 'paragraph', runs: [{ text: '' }] }] })
const parse = async (r: Response) => { const t = await r.text(); return t ? JSON.parse(t) : null }
const noteOf = (x: any): Note => x?.data?.note ?? x?.note ?? x?.data ?? x
const listOf = (x: any) => { const d = x?.data ?? x; return { items: Array.isArray(d) ? d : d?.items ?? d?.notes ?? [], cursor: d?.next_cursor ?? d?.nextCursor ?? '' } }
const foldersOf = (x: any): Folder[] => { const d = x?.data ?? x; return Array.isArray(d) ? d : d?.items ?? d?.folders ?? [] }
const textOf = (doc?: Doc | null) => doc?.blocks?.map((b) => b.type === 'paragraph' ? b.runs.map((r) => r.text).join('') : b.type === 'checklist' ? b.items.map((i) => `${i.checked || i.is_done ? '✓' : '○'} ${i.text}`).join('\n') : b.type === 'table' ? b.rows.map((r) => r.map((cell) => cell.text).join(' | ')).join('\n') : '[Изображение]').join('\n') ?? ''
const titleOf = (n?: Note | null) => n?.title?.trim() || (n?.content_text || n?.content || textOf(n?.content_doc)).split('\n').find((v) => v.trim()) || 'Новая заметка'
const docOf = (n?: Note | null): Doc => n?.content_doc?.blocks?.length ? n.content_doc : n?.checklist_items?.length ? { type: 'doc', version: 1, blocks: [{ id: 'c0', type: 'checklist', items: n.checklist_items }] } : { type: 'doc', version: 1, blocks: (n?.content || n?.content_text || '').split('\n').map((line, i) => ({ id: `p${i}`, type: 'paragraph', runs: [{ text: line }] })) as Block[] || emptyDoc().blocks }
const isChecklistOnly = (d: Doc) => d.blocks.length === 1 && d.blocks[0]?.type === 'checklist'
const hasRich = (d: Doc) => d.blocks.some((b) => b.type === 'table' || b.type === 'image' || (b.type === 'paragraph' && b.runs.some((r) => r.marks?.length)))
const dateOf = (v?: string) => { const d = new Date(v || ''); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('ru-RU', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) }
const draftKey = (title: string, doc: Doc) => JSON.stringify({ title, doc })
const sameMarks = (a?: string[], b?: string[]) => JSON.stringify([...(a ?? [])].sort()) === JSON.stringify([...(b ?? [])].sort())
const toggleMarkInRuns = (runs: { text: string; marks?: string[] }[], start: number, end: number, markName: string) => {
  const textLength = runs.reduce((sum, run) => sum + run.text.length, 0)
  const from = Math.max(0, Math.min(start, end, textLength))
  const to = Math.max(0, Math.min(Math.max(start, end), textLength))
  if (from === to) return runs
  let pos = 0
  const selected = runs.filter((run) => { const s = pos; const e = pos + run.text.length; pos = e; return e > from && s < to })
  const shouldAdd = selected.some((run) => !(run.marks ?? []).includes(markName))
  pos = 0
  const next: { text: string; marks?: string[] }[] = []
  for (const run of runs) {
    const runStart = pos
    const runEnd = pos + run.text.length
    pos = runEnd
    if (runEnd <= from || runStart >= to) { next.push(run); continue }
    const localFrom = Math.max(0, from - runStart)
    const localTo = Math.min(run.text.length, to - runStart)
    if (localFrom > 0) next.push({ text: run.text.slice(0, localFrom), marks: run.marks })
    const marks = new Set(run.marks ?? [])
    shouldAdd ? marks.add(markName) : marks.delete(markName)
    next.push({ text: run.text.slice(localFrom, localTo), marks: [...marks] })
    if (localTo < run.text.length) next.push({ text: run.text.slice(localTo), marks: run.marks })
  }
  return next.filter((run) => run.text).reduce((merged, run) => {
    const prev = merged[merged.length - 1]
    if (prev && sameMarks(prev.marks, run.marks)) prev.text += run.text
    else merged.push({ text: run.text, marks: run.marks ?? [] })
    return merged
  }, [] as { text: string; marks?: string[] }[])
}

export default function NotesPage() {
  const session = useMemo(() => new LocalStorageAuthSessionStore(), [])
  const fileRef = useRef<HTMLInputElement | null>(null)
  const hydrating = useRef(false)
  const saveTimer = useRef<number | null>(null)
  const savedDraft = useRef('')
  const selectedText = useRef<{ blockId: string; start: number; end: number } | null>(null)
  const [mode, setMode] = useState<Mode>('notes')
  const [folders, setFolders] = useState<Folder[]>([])
  const [folderId, setFolderId] = useState<string | null>(null)
  const [folderName, setFolderName] = useState('')
  const [query, setQuery] = useState('')
  const [q, setQ] = useState('')
  const [items, setItems] = useState<Note[]>([])
  const [cursor, setCursor] = useState('')
  const [note, setNote] = useState<Note | null>(null)
  const [title, setTitle] = useState('')
  const [doc, setDoc] = useState<Doc>(emptyDoc)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')
  const [folderMenu, setFolderMenu] = useState<{ folder: Folder; x: number; y: number } | null>(null)
  const [renameFolderModal, setRenameFolderModal] = useState<Folder | null>(null)
  const [renameFolderName, setRenameFolderName] = useState('')
  const [activeMarks, setActiveMarks] = useState<string[]>([])

  const api = useCallback(async (path: string, init: RequestInit = {}) => parse(await authorizedFetch(session, path, init)), [session])
  const upsert = (n: Note) => setItems((prev) => (prev.some((x) => x.id === n.id) ? prev.map((x) => x.id === n.id ? n : x) : [n, ...prev]).sort((a, b) => Number(Boolean(b.is_pinned)) - Number(Boolean(a.is_pinned)) || new Date(b.updated_at || '').getTime() - new Date(a.updated_at || '').getTime()))
  const loadFolders = useCallback(async () => setFolders(foldersOf(await api('/api/v1/notes/folders')).sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))), [api])
  const loadNotes = useCallback(async (reset = true) => {
    const p = new URLSearchParams({ limit: '20', isDeleted: mode === 'trash' ? 'true' : 'false', isArchived: mode === 'archive' ? 'true' : 'false' })
    if (folderId && mode === 'notes') p.set('folderId', folderId)
    if (q.trim()) p.set('q', q.trim())
    if (!reset && cursor) p.set('cursor', cursor)
    setLoading(reset); setErr('')
    try { const r = listOf(await api(`/api/v1/notes?${p}`)); setItems((old) => reset ? r.items : [...old, ...r.items]); setCursor(r.cursor) } catch (e) { setErr(e instanceof Error ? e.message : 'Не удалось загрузить заметки') } finally { setLoading(false) }
  }, [api, cursor, folderId, mode, q])
  const openNote = async (id: string) => {
    try {
      const n = noteOf(await api(`/api/v1/notes/${id}`))
      const initialDoc = docOf(n)
      hydrating.current = true; savedDraft.current = draftKey(n.title || '', initialDoc); setNote(n); setTitle(n.title || ''); setDoc(initialDoc)
      window.setTimeout(() => { hydrating.current = false }, 0)
    } catch (e) { setErr(e instanceof Error ? e.message : 'Не удалось открыть заметку') }
  }

  useEffect(() => { const t = window.setTimeout(() => setQ(query), 450); return () => window.clearTimeout(t) }, [query])
  useEffect(() => { void loadFolders() }, [loadFolders])
  useEffect(() => { setCursor(''); void loadNotes(true) }, [mode, folderId, q])
  useEffect(() => {
    const close = () => setFolderMenu(null)
    window.addEventListener('click', close)
    window.addEventListener('keydown', close)
    return () => {
      window.removeEventListener('click', close)
      window.removeEventListener('keydown', close)
    }
  }, [])
  useEffect(() => {
    if (!note || hydrating.current) return
    const currentDraft = draftKey(title, doc)
    if (currentDraft === savedDraft.current) return
    if (saveTimer.current) window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(async () => {
      const checklist = isChecklistOnly(doc)
      const body = { version: note.version, title, content: checklist ? '' : textOf(doc), content_doc: checklist ? null : doc, type: checklist ? 'checklist' : hasRich(doc) ? 'rich' : 'text', checklist_items: checklist ? doc.blocks[0].items : [] }
      setSaving(true)
      try { const n = noteOf(await api(`/api/v1/notes/${note.id}`, { method: 'PATCH', body: JSON.stringify(body) })); savedDraft.current = currentDraft; setNote(n); upsert(n) }
      catch (e) { setErr(e instanceof Error ? e.message : 'Не удалось сохранить заметку') }
      finally { setSaving(false) }
    }, 700)
    return () => saveTimer.current && window.clearTimeout(saveTimer.current)
  }, [api, doc, note, title])

  const titleRef = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    if (note && titleRef.current) {
      const t = titleRef.current
      t.style.height = 'auto'
      t.style.height = `${t.scrollHeight}px`
    }
  }, [note, title])

  const createNote = async () => { const n = noteOf(await api('/api/v1/notes', { method: 'POST', body: JSON.stringify({ folder_id: folderId, title: '', content: '', content_doc: emptyDoc(), type: 'text', checklist_items: [] }) })); upsert(n); void openNote(n.id) }
  const createFolder = async () => { if (!folderName.trim()) return; await api('/api/v1/notes/folders', { method: 'POST', body: JSON.stringify({ name: folderName.trim(), sort_order: folders.length }) }); setFolderName(''); await loadFolders() }
  const openRenameFolderModal = (folder: Folder) => {
    setRenameFolderModal(folder)
    setRenameFolderName(folder.name)
  }
  const renameFolder = async () => {
    if (!renameFolderModal) return
    const folder = renameFolderModal
    const name = renameFolderName.trim()
    if (!name || name === folder.name) return
    await api(`/api/v1/notes/folders/${folder.id}`, { method: 'PATCH', body: JSON.stringify({ name }) })
    setRenameFolderModal(null)
    setRenameFolderName('')
    await loadFolders()
  }
  const deleteFolder = async (folder: Folder) => {
    if (!window.confirm(`Удалить папку "${folder.name}"? Заметки останутся без папки.`)) return
    await api(`/api/v1/notes/folders/${folder.id}`, { method: 'DELETE' })
    if (folderId === folder.id) setFolderId(null)
    if (note?.folder_id === folder.id) setNote({ ...note, folder_id: null })
    await loadFolders()
  }
  const openFolderMenu = (event: React.MouseEvent, folder: Folder) => {
    event.preventDefault()
    event.stopPropagation()
    setFolderMenu({ folder, x: event.clientX, y: event.clientY })
  }
  const pin = async (n = note) => { if (!n) return; const next = noteOf(await api(`/api/v1/notes/${n.id}/${n.is_pinned ? 'unpin' : 'pin'}`, { method: 'POST', body: JSON.stringify({ version: n.version }) })); if (note?.id === next.id) setNote(next); upsert(next) }
  const move = async (nextFolderId: string | null) => { if (!note) return; const n = noteOf(await api(`/api/v1/notes/${note.id}/move`, { method: 'POST', body: JSON.stringify({ folder_id: nextFolderId, version: note.version }) })); setNote(n); upsert(n) }
  const del = async (n = note) => { if (!n) return; await api(`/api/v1/notes/${n.id}`, { method: 'DELETE', body: JSON.stringify({ version: n.version }) }); setItems((old) => old.filter((x) => x.id !== n.id)); if (note?.id === n.id) setNote(null) }
  const restore = async () => { if (!note) return; await api(`/api/v1/notes/${note.id}/restore`, { method: 'POST', body: JSON.stringify({ version: note.version }) }); setItems((old) => old.filter((x) => x.id !== note.id)); setNote(null) }
  const hardDelete = async () => { if (!note) return; await api(`/api/v1/notes/${note.id}/hard`, { method: 'DELETE', body: JSON.stringify({ version: note.version }) }); setItems((old) => old.filter((x) => x.id !== note.id)); setNote(null) }
  const patchBlock = (id: string, next: Block) => setDoc((d) => ({ ...d, blocks: d.blocks.map((b) => b.id === id ? next : b) }))
  const removeBlock = (id: string) => setDoc((d) => {
    return { ...d, blocks: d.blocks.map((b) => b.id === id ? (b.type === 'paragraph' ? { ...b, runs: [{ text: '' }] } : b) : b) }
  })
  const addBlock = (b: Block) => { setDoc((d) => ({ ...d, blocks: [...d.blocks, b] })); setActiveMarks([]) }
  const mark = (m: string) => {
    document.execCommand(m === 'bold' ? 'bold' : 'italic', false)
    setActiveMarks((prev) => prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m])
    // Синхронизация произойдет через onInput
  }
  const upload = async (file: File) => {
    if (!note) return
    setSaving(true)
    try {
      const ps = await api(`/api/v1/notes/${note.id}/attachments/presign`, { method: 'POST', body: JSON.stringify({ mime_type: file.type, size_bytes: file.size }) })
      const d = ps?.data ?? ps; const uploadUrl = d?.upload_url ?? d?.uploadUrl; const attachmentId = d?.attachment_id ?? d?.attachmentId
      if (!uploadUrl || !attachmentId) throw new Error('Не удалось получить ссылку загрузки')
      const put = await fetch(uploadUrl, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file })
      if (!put.ok) throw new Error('Не удалось загрузить изображение')
      const n = noteOf(await api(`/api/v1/notes/${note.id}/attachments/${attachmentId}/complete`, { method: 'POST' }))
      setNote(n); upsert(n); addBlock({ id: bid('img'), type: 'image', attachmentId, alt: file.name })
    } catch (e) { setErr(e instanceof Error ? e.message : 'Не удалось прикрепить изображение') }
    finally { setSaving(false) }
  }

  return (
    <>
      <style>{`
        .studio-ui * { box-sizing: border-box; transition: all 0.2s ease-out; }
        .studio-ui ::-webkit-scrollbar { width: 4px; height: 4px; }
        .studio-ui ::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.1); border-radius: 10px; }
        .studio-ui .glass-card { background: rgba(255,255,255,0.78); backdrop-filter: blur(22px); border: 1px solid rgba(255,255,255,0.58); border-radius: 24px; transition: all 0.3s cubic-bezier(0.2, 0, 0, 1); box-shadow: 0 12px 30px rgba(30, 64, 175, 0.06); }
        .studio-ui .glass-card:hover { transform: translateY(-4px); background: rgba(255,255,255,0.9); box-shadow: 0 24px 44px -14px rgba(37, 99, 235, 0.14); border-color: rgba(255,255,255,0.86); }
        .studio-ui .nav-btn { display: flex; align-items: center; gap: 12px; width: 100%; padding: 10px 14px; border-radius: 12px; font-weight: 600; font-size: 14px; cursor: pointer; border: 1px solid transparent; background: transparent; color: ${c.muted}; }
        .studio-ui .nav-btn:hover { background: rgba(0,0,0,0.03); color: ${c.text}; }
        .studio-ui .nav-btn.active { background: white; color: ${c.text}; border-color: ${c.border}; box-shadow: 0 2px 4px rgba(0,0,0,0.02); }
        .studio-ui .primary-btn { display: flex; align-items: center; gap: 10px; padding: 12px 24px; border-radius: 14px; background: ${c.primary}; color: white; font-weight: 700; border: none; cursor: pointer; box-shadow: 0 4px 12px rgba(0,0,0,0.1); }
        .studio-ui .primary-btn:hover { transform: translateY(-1px); box-shadow: 0 8px 20px rgba(0,0,0,0.15); filter: brightness(1.1); }
        .studio-ui .search-input { width: 100%; padding: 14px 48px; border-radius: 16px; border: 1px solid ${c.border}; background: white; font-weight: 500; outline: none; box-shadow: 0 1px 2px rgba(0,0,0,0.02); }
        .studio-ui .search-input:focus { border-color: ${c.brand}; box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.08); }
        .studio-ui .folder-pill { padding: 4px 10px; border-radius: 8px; background: rgba(0,0,0,0.04); font-size: 11px; font-weight: 700; color: ${c.muted}; text-transform: uppercase; letter-spacing: 0.02em; }
        .studio-ui .action-icon { width: 36px; height: 36px; display: flex; align-items: center; justify-content: center; border-radius: 10px; color: ${c.muted}; border: none; background: transparent; cursor: pointer; }
        .studio-ui .action-icon:hover { background: rgba(0,0,0,0.05); color: ${c.text}; }
        .studio-ui .block-wrapper { position: relative; margin-bottom: 4px; padding: 4px; border-radius: 12px; transition: all 0.2s; }
        .studio-ui .block-wrapper:hover { background: rgba(0,0,0,0.015); }
        .studio-ui .block-controls { position: absolute; right: 8px; top: 8px; opacity: 0; transition: opacity 0.2s; z-index: 10; display: flex; gap: 4px; }
        .studio-ui .block-wrapper:hover .block-controls { opacity: 1; }
        .studio-ui .editor-block { position: relative; padding: 24px; border-radius: 20px; border: 1px solid ${c.border}; background: white; transition: all 0.2s ease-out; box-shadow: 0 4px 20px rgba(0,0,0,0.02); }
        .studio-ui .editor-input { border: none; background: transparent; outline: none; width: 100%; font-size: 16px; font-weight: 500; color: ${c.text}; resize: none; overflow: hidden; }
        .studio-ui .editor-btn { border: 1px solid ${c.border}; background: white; padding: 8px 16px; border-radius: 10px; font-size: 13px; font-weight: 700; cursor: pointer; color: ${c.muted}; }
        .studio-ui .editor-btn:hover { background: #f9f9fb; border-color: ${c.borderHover}; color: ${c.text}; }
        .studio-ui .floating-footer { position: fixed; bottom: 40px; left: 50%; transform: translateX(-50%); background: rgba(255,255,255,0.9); backdrop-filter: blur(30px); border: 1px solid ${c.borderHover}; padding: 10px 24px; border-radius: 24px; box-shadow: 0 20px 50px -10px rgba(0,0,0,0.12); display: flex; align-items: center; gap: 4px; z-index: 200; }
        .studio-ui .editor-input:empty:before { content: attr(data-placeholder); color: ${c.muted}; opacity: 0.5; pointer-events: none; }
        .studio-modal { animation: studioModalFadeUp 0.3s cubic-bezier(0.2, 0, 0, 1); }
        @keyframes studioModalFadeUp { from { opacity: 0; transform: translateY(20px) scale(0.98); } to { opacity: 1; transform: translateY(0) scale(1); } }
      `}</style>
      <div
        className="studio-ui"
        style={{
          height: 'calc(100vh - 56px)',
          overflowY: 'auto',
          background: `
            radial-gradient(circle at 12% 18%, rgba(96, 165, 250, 0.22) 0%, rgba(96, 165, 250, 0) 28%),
            radial-gradient(circle at 78% 16%, rgba(125, 211, 252, 0.2) 0%, rgba(125, 211, 252, 0) 24%),
            radial-gradient(circle at 24% 76%, rgba(45, 212, 191, 0.16) 0%, rgba(45, 212, 191, 0) 26%),
            radial-gradient(circle at 88% 74%, rgba(59, 130, 246, 0.14) 0%, rgba(59, 130, 246, 0) 22%),
            linear-gradient(180deg, #F8FBFF 0%, #F2F7FD 46%, #ECF3FB 100%)
          `,
          color: c.text,
          fontFamily: "'Inter', sans-serif",
          scrollBehavior: 'smooth',
        }}
      >
        <div style={{ maxWidth: 1200, margin: '0 auto', padding: '60px 24px' }}>
          
          <div style={{ display: 'grid', gridTemplateColumns: '260px 1fr', gap: 60 }}>
            <aside style={{ position: 'sticky', top: 60, alignSelf: 'start' }}>
              <div style={{ marginBottom: 40, paddingLeft: 8 }}>
                <h1 style={{ margin: 0, fontSize: 32, fontWeight: 900, letterSpacing: '-0.04em', color: '#0F172A', fontFamily: "'Outfit', sans-serif" }}>Заметки</h1>
                <div style={{ color: '#64748B', marginTop: 4, fontStyle: 'italic', fontSize: 13, fontWeight: 500 }}>
                  {loading ? 'Синхронизация...' : `Всего объектов: ${items.length}`}
                </div>
              </div>

              <div style={{ display: 'grid', gap: 32 }}>
                <div>
                  <div style={{ paddingLeft: 12, fontSize: 11, fontWeight: 800, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.12em', marginBottom: 16 }}>Навигация</div>
                  <div style={{ display: 'grid', gap: 4 }}>
                    {(['notes', 'archive', 'trash'] as Mode[]).map((m) => (
                      <div key={m} onClick={() => { setMode(m); setNote(null) }} style={sidebarBtn(mode === m)}>
                        <MaterialSymbol name={m === 'notes' ? 'description' : m === 'archive' ? 'archive' : 'delete'} size={20} />
                        {m === 'notes' ? 'Мои заметки' : m === 'archive' ? 'Архив' : 'Корзина'}
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <div style={{ paddingLeft: 12, fontSize: 11, fontWeight: 800, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.12em', marginBottom: 16 }}>Библиотека</div>
                  <div style={{ display: 'grid', gap: 4 }}>
                    <div onClick={() => setFolderId(null)} style={sidebarBtn(!folderId)}>
                      <MaterialSymbol name="grid_view" size={20} />
                      Все коллекции
                    </div>
                    {folders.map((f) => (
                      <div key={f.id} onClick={() => setFolderId(f.id)} onContextMenu={(e) => openFolderMenu(e, f)} style={sidebarBtn(folderId === f.id)}>
                        <MaterialSymbol name="folder" size={20} />
                        {f.name}
                      </div>
                    ))}
                  </div>

                  <div style={{ marginTop: 24, position: 'relative' }}>
                    <input 
                      value={folderName} 
                      onChange={(e) => setFolderName(e.target.value)} 
                      onKeyDown={(e) => e.key === 'Enter' && void createFolder()}
                      placeholder="Новая коллекция..." 
                      style={{ 
                        width: '100%', 
                        padding: '12px 48px 12px 16px', 
                        borderRadius: 14, 
                        border: '1px solid rgba(0,0,0,0.05)', 
                        background: 'rgba(255,255,255,0.7)', 
                        fontSize: 13, 
                        fontWeight: 600,
                        outline: 'none',
                        transition: 'all 0.2s'
                      }} 
                    />
                    <button 
                      onClick={() => void createFolder()} 
                      style={{ 
                        position: 'absolute', 
                        right: 6, 
                        top: 6, 
                        width: 32, 
                        height: 32, 
                        borderRadius: 10, 
                        background: '#0F172A', 
                        color: 'white', 
                        border: 'none', 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'center', 
                        cursor: 'pointer'
                      }}
                    >
                      <MaterialSymbol name="add" size={18} />
                    </button>
                  </div>
                </div>
              </div>

              {folderMenu && <div onClick={(e) => e.stopPropagation()} style={{ position: 'fixed', left: folderMenu.x, top: folderMenu.y, zIndex: 1000, minWidth: 200, padding: 8, background: '#fff', border: `1px solid ${c.border}`, borderRadius: 16, boxShadow: '0 10px 30px rgba(0,0,0,0.1)' }}>
                <button onClick={() => { const f = folderMenu.folder; setFolderMenu(null); openRenameFolderModal(f) }} style={menuBtn}><MaterialSymbol name="edit" size={18} />Переименовать</button>
                <div style={{ height: 1, background: c.border, margin: '6px 0' }} />
                <button onClick={() => { const f = folderMenu.folder; setFolderMenu(null); void deleteFolder(f) }} style={{ ...menuBtn, color: '#EF4444' }}><MaterialSymbol name="delete" size={18} />Удалить навсегда</button>
              </div>}
            </aside>

            <main style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', gap: 16, marginBottom: 44 }}>
                <div style={{ position: 'relative', flex: 1 }}>
                  <MaterialSymbol name="search" size={20} color={c.muted} style={{ position: 'absolute', left: 18, top: 14 }} />
                  <input className="search-input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Поиск по всем записям..." />
                </div>
                <button className="primary-btn" onClick={createNote} style={{ whiteSpace: 'nowrap' }}>
                  <MaterialSymbol name="add_circle" size={22} />
                  Создать заметку
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100%, 1fr))', gap: 16 }}>
                {items.length ? items.map((n) => (
                  <article key={n.id} className="glass-card" onClick={() => void openNote(n.id)} style={{ padding: 28, borderRadius: 24, cursor: 'pointer', display: 'flex', flexDirection: 'column' }}>
                    <div style={{ ...row('space-between', 20), marginBottom: 16 }}>
                      <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800, letterSpacing: '-0.03em', fontFamily: "'Outfit', sans-serif", color: c.text, wordBreak: 'break-word' }}>{titleOf(n)}</h2>
                      {n.is_pinned && <MaterialSymbol name="push_pin" size={20} color={c.brand} />}
                    </div>
                    <p style={{ margin: '0 0 28px', color: c.muted, fontSize: 16, lineHeight: 1.6, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                      {n.content_text || n.content || textOf(n.content_doc) || 'Рабочее пространство готово для ваших идей...'}
                    </p>
                    <div style={row('space-between', 12)}>
                      <div style={row('flex-start', 12)}>
                        <span className="folder-pill">{dateOf(n.updated_at)}</span>
                        {n.folder_id && <span className="folder-pill" style={{ background: 'rgba(59, 130, 246, 0.08)', color: c.brand }}>{folders.find(f => f.id === n.folder_id)?.name}</span>}
                      </div>
                      <div style={row('flex-end', 4)}>
                        {mode !== 'trash' && <button className="action-icon" onClick={(e) => { e.stopPropagation(); void pin(n) }}>
                          <MaterialSymbol name={n.is_pinned ? 'push_pin' : 'keep'} size={18} color={n.is_pinned ? c.brand : c.muted} />
                        </button>}
                        <button className="action-icon" onClick={(e) => { e.stopPropagation(); void del(n) }}>
                          <MaterialSymbol name="delete" size={18} />
                        </button>
                      </div>
                    </div>
                  </article>
                )) : <div style={{ textAlign: 'center', padding: '120px 40px', border: `2px dashed ${c.border}`, borderRadius: 32, background: 'rgba(255,255,255,0.4)' }}>
                  <MaterialSymbol name="edit_note" size={48} color={c.muted} style={{ marginBottom: 16, opacity: 0.5 }} />
                  <div style={{ fontSize: 20, fontWeight: 700, color: c.text }}>Ваш рабочий стол пуст</div>
                  <div style={{ color: c.muted, marginTop: 8 }}>Нажмите «Создать заметку», чтобы зафиксировать мысли</div>
                </div>}
                {cursor && <button className="nav-btn active" onClick={() => void loadNotes(false)} style={{ marginTop: 20, height: 48, justifyContent: 'center' }}>Загрузить еще</button>}
              </div>

              {note && <div style={noteModalOverlay} onClick={() => setNote(null)}>
                <section className="studio-modal" style={noteModalPanel} onClick={(e) => e.stopPropagation()}>
                  <nav style={{ 
                    ...row('space-between', 24), 
                    padding: '20px 32px', 
                    borderBottom: `1px solid ${c.border}`, 
                    position: 'sticky', 
                    top: 0, 
                    background: 'rgba(255,255,255,0.85)', 
                    backdropFilter: 'blur(30px)', 
                    zIndex: 100 
                  }}>
                    <div style={row('flex-start', 16)}>
                      <button className="action-icon" onClick={() => setNote(null)} style={{ background: 'rgba(0,0,0,0.05)' }}>
                        <MaterialSymbol name="arrow_back" size={22} color={c.text} />
                      </button>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: 10, fontWeight: 800, color: c.muted, textTransform: 'uppercase', letterSpacing: '0.15em', marginBottom: 2 }}>Студия записи</div>
                        <div style={{ fontSize: 15, fontWeight: 700, color: c.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {titleOf(note)}
                        </div>
                      </div>
                    </div>
                    <div style={row('flex-end', 16)}>
                      <div style={{ 
                        fontSize: 12, 
                        fontWeight: 700, 
                        color: saving ? c.brand : c.success, 
                        display: 'flex', 
                        alignItems: 'center', 
                        gap: 8,
                        background: saving ? 'rgba(59, 130, 246, 0.08)' : 'rgba(16, 185, 129, 0.08)',
                        padding: '6px 12px',
                        borderRadius: 10,
                       }}>
                        <div style={{ 
                          width: 6, 
                          height: 6, 
                          borderRadius: '50%', 
                          background: saving ? c.brand : c.success,
                          boxShadow: `0 0 8px ${saving ? c.brand : c.success}`
                        }} />
                        {saving ? 'Синхронизация...' : 'Синхронизировано'}
                      </div>
                    </div>
                  </nav>

                  <div style={{ padding: '60px 40px 180px', maxWidth: 900, margin: '0 auto' }}>
                    <textarea 
                      ref={titleRef}
                      value={title} 
                      onChange={(e) => setTitle(e.target.value)} 
                      placeholder="Заголовок заметки" 
                      rows={1}
                      style={{ 
                        width: '100%', 
                        border: 'none', 
                        background: 'transparent', 
                        outline: 'none', 
                        fontSize: 48, 
                        fontWeight: 800, 
                        letterSpacing: '-0.03em', 
                        color: c.text, 
                        marginBottom: 40, 
                        fontFamily: "'Outfit', sans-serif",
                        resize: 'none',
                        lineHeight: 1.3,
                        display: 'block',
                        wordBreak: 'break-word',
                        padding: '15px 0',
                        overflow: 'visible'
                      }} 
                    />
                    <div style={{ display: 'grid', gap: 16 }}>
                      {doc.blocks.map((b) => (
                        <BlockEditor key={b.id} block={b} activeMarks={activeMarks} attachment={note.attachments?.find((a) => a.id === (b as any).attachmentId || a.file_id === (b as any).attachmentId)} onChange={(next) => patchBlock(b.id, next)} onTextSelect={(range) => { 
                          selectedText.current = range
                          if (range && range.start !== range.end && b.type === 'paragraph') {
                            const run = b.runs.find((_, i, arr) => {
                              let pos = 0; 
                              for(let j=0; j<i; j++) pos += arr[j].text.length;
                              return range.start >= pos && range.start < pos + arr[i].text.length
                            })
                            if (run) setActiveMarks(run.marks || [])
                          }
                        }} onRemove={() => removeBlock(b.id)} />
                      ))}
                    </div>
                  </div>

                  {mode !== 'trash' && <footer className="floating-footer">
                    <button className="action-icon" onClick={() => void pin()} style={{ width: 44, height: 44 }}>
                      <MaterialSymbol name={note.is_pinned ? 'push_pin' : 'keep'} size={21} color={note.is_pinned ? c.brand : c.muted} />
                    </button>
                    <div style={{ width: 1, height: 24, background: c.border, margin: '0 8px' }} />
                    <button onMouseDown={(e) => { e.preventDefault(); mark('bold') }} style={{ ...toolBtn, color: activeMarks.includes('bold') ? c.brand : '#94A3B8' }}><MaterialSymbol name="format_bold" size={21} /></button>
                    <button onMouseDown={(e) => { e.preventDefault(); mark('italic') }} style={{ ...toolBtn, color: activeMarks.includes('italic') ? c.brand : '#94A3B8' }}><MaterialSymbol name="format_italic" size={21} /></button>
                    <button onClick={() => addBlock({ id: bid('p'), type: 'paragraph', runs: [{ text: '' }] })} style={toolBtn}><MaterialSymbol name="notes" size={21} /></button>
                    <button onClick={() => addBlock({ id: bid('c'), type: 'checklist', items: [{ id: bid('i'), text: '', checked: false }] })} style={toolBtn}><MaterialSymbol name="checklist" size={21} /></button>
                    <button onClick={() => addBlock({ id: bid('t'), type: 'table', runs: [] })} style={toolBtn}><MaterialSymbol name="table_chart" size={21} /></button>
                    <button onClick={() => fileRef.current?.click()} style={toolBtn}><MaterialSymbol name="image" size={21} /></button>
                    <div style={{ width: 1, height: 24, background: c.border, margin: '0 8px' }} />
                    <button onClick={() => void del()} style={{ ...toolBtn, color: c.danger }}><MaterialSymbol name="delete" size={21} /></button>
                    <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = '' }} />
                  </footer>}
                </section>
              </div>}
            </main>
          </div>
        </div>

        {renameFolderModal && <div style={modalOverlay} onClick={() => setRenameFolderModal(null)}>
          <div style={{ ...modalPanel, padding: 44, borderRadius: 32 }}>
            <h3 style={{ margin: '0 0 12px', fontSize: 28, fontWeight: 800, fontFamily: "'Outfit', sans-serif" }}>Настройка коллекции</h3>
            <p style={{ margin: '0 0 32px', color: c.muted, fontSize: 16 }}>Настройте свои коллекции для более удобной работы.</p>
            <input value={renameFolderName} onChange={(e) => setRenameFolderName(e.target.value)} autoFocus className="search-input" style={{ background: '#F8FAFC' }} />
            <div style={{ ...row('flex-end', 16), marginTop: 44 }}>
              <button onClick={() => setRenameFolderModal(null)} style={{ border: 'none', background: 'transparent', color: c.muted, fontWeight: 700, cursor: 'pointer', fontSize: 15 }}>Закрыть</button>
              <button className="primary-btn" onClick={() => void renameFolder()} style={{ borderRadius: 16 }}>Сохранить изменения</button>
            </div>
          </div>
        </div>}
      </div>
    </>
  )
}

function BlockEditor({ block, activeMarks, attachment, onChange, onTextSelect, onRemove }: any) {
  if (block.type === 'paragraph') return <ParagraphEditor block={block} activeMarks={activeMarks} onChange={onChange} onTextSelect={onTextSelect} onRemove={onRemove} />
  
  if (block.type === 'checklist') return (
    <div className="editor-block" style={{ padding: '16px 20px' }}>
      <div style={{ display: 'grid', gap: 10 }}>
        {block.items.map((it: any, i: number) => (
          <div key={it.id} style={{ display: 'flex', gap: 14, alignItems: 'center', group: 'true' }}>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <input 
                type="checkbox" 
                checked={Boolean(it.checked || it.is_done)} 
                onChange={(e) => onChange({ ...block, items: block.items.map((x: any, ix: number) => ix === i ? { ...x, checked: e.target.checked, is_done: e.target.checked } : x) })} 
                style={{ appearance: 'none', width: 22, height: 22, borderRadius: 6, border: `2px solid ${Boolean(it.checked || it.is_done) ? c.brand : c.border}`, background: Boolean(it.checked || it.is_done) ? c.brand : 'transparent', cursor: 'pointer', transition: 'all 0.2s' }} 
              />
              {Boolean(it.checked || it.is_done) && <MaterialSymbol name="check" size={14} color="white" style={{ position: 'absolute', pointerEvents: 'none' }} />}
            </div>
            <input 
              className="editor-input" 
              value={it.text} 
              onChange={(e) => onChange({ ...block, items: block.items.map((x: any, ix: number) => ix === i ? { ...x, text: e.target.value } : x) })} 
              placeholder="Пункт списка..." 
              style={{ 
                fontSize: 17, 
                textDecoration: Boolean(it.checked || it.is_done) ? 'line-through' : 'none',
                opacity: Boolean(it.checked || it.is_done) ? 0.5 : 1,
                fontWeight: 500
              }}
            />
            <button className="action-icon" onClick={() => onChange({ ...block, items: block.items.length > 1 ? block.items.filter((_: any, ix: number) => ix !== i) : [{ id: bid('i'), text: '', checked: false }] })} style={{ opacity: 0.4 }}>
              <MaterialSymbol name="close" size={16} />
            </button>
          </div>
        ))}
      </div>
      <div style={{ ...row('flex-start', 16), marginTop: 24, paddingTop: 16 }}>
        <button className="editor-btn" onClick={() => onChange({ ...block, items: [...block.items, { id: bid('i'), text: '', checked: false }] })} style={{ background: 'transparent', border: 'none', color: c.brand, padding: 0 }}>+ Добавить пункт</button>
        <button className="editor-btn" onClick={onRemove} style={{ color: c.danger, borderColor: 'transparent', marginLeft: 'auto', padding: 0 }}>Удалить блок</button>
      </div>
    </div>
  )

  if (block.type === 'table') return (
    <div className="editor-block" style={{ overflowX: 'auto' }}>
      <table style={{ borderCollapse: 'collapse', width: '100%', marginBottom: 16 }}>
        <tbody>
          {block.rows.map((rowArr: any[], ri: number) => (
            <tr key={ri}>
              {rowArr.map((cell, ci) => (
                <td key={`${ri}-${ci}`} style={{ border: `1px solid ${c.border}`, padding: '8px 12px' }}>
                  <input className="editor-input" value={cell.text} onChange={(e) => onChange({ ...block, rows: block.rows.map((r: any[], rix: number) => r.map((x, cix) => rix === ri && cix === ci ? { text: e.target.value } : x)) })} style={{ fontSize: 14 }} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div style={row('flex-start', 12)}>
        <button className="editor-btn" onClick={() => onChange({ ...block, rows: [...block.rows, new Array(block.rows[0]?.length || 2).fill(null).map(() => ({ text: '' }))] })}>Строка</button>
        <button className="editor-btn" onClick={() => onChange({ ...block, rows: block.rows.map((r: any[]) => [...r, { text: '' }]) })}>Колонка</button>
        <button className="editor-btn" onClick={onRemove} style={{ color: c.danger, borderColor: 'transparent' }}>Удалить таблицу</button>
      </div>
    </div>
  )

  const url = normalizeBackendAssetUrl(attachment?.download_url)
  return (
    <div className="editor-block">
      {url ? (
        <div style={{ position: 'relative', borderRadius: 12, overflow: 'hidden', background: '#f8fafc', marginBottom: 16 }}>
          <img src={url} alt={block.alt || attachment?.real_name} style={{ display: 'block', width: '100%', maxHeight: 500, objectFit: 'contain' }} />
        </div>
      ) : <div style={{ padding: 40, textAlign: 'center', color: c.muted, fontWeight: 600 }}>[ Изображение загружается... ]</div>}
      <button className="editor-btn" onClick={onRemove} style={{ color: c.danger, borderColor: 'transparent' }}>Удалить изображение</button>
    </div>
  )
}

function ParagraphEditor({ block, activeMarks, onChange, onTextSelect, onRemove }: any) {
  const rootRef = useRef<HTMLDivElement | null>(null)
  const isTyping = useRef(false)

  const runsToHtml = (runs: any[]) => {
    return runs.map(run => {
      let node = `<span>${run.text || ''}</span>`
      if (run.marks?.includes('bold')) node = `<b>${node}</b>`
      if (run.marks?.includes('italic')) node = `<i>${node}</i>`
      return node
    }).join('') || ''
  }

  useEffect(() => {
    if (!rootRef.current || isTyping.current) return
    const html = runsToHtml(block.runs)
    if (rootRef.current.innerHTML !== html) {
      rootRef.current.innerHTML = html
    }
  }, [block.runs])

  const serialize = (el: HTMLElement) => {
    const runs: any[] = []
    const walk = (node: Node, marks: string[]) => {
      if (node.nodeType === Node.TEXT_NODE) {
        if (node.textContent) runs.push({ text: node.textContent, marks: [...marks] })
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        const nextMarks = [...marks]
        const tag = (node as HTMLElement).tagName
        if (tag === 'B' || tag === 'STRONG' || (node as HTMLElement).style.fontWeight === 'bold') nextMarks.push('bold')
        if (tag === 'I' || tag === 'EM' || (node as HTMLElement).style.fontStyle === 'italic') nextMarks.push('italic')
        node.childNodes.forEach(child => walk(child, nextMarks))
      }
    }
    el.childNodes.forEach(child => walk(child, []))
    return runs.length ? runs : [{ text: '', marks: [] }]
  }

  const onInput = (e: React.FormEvent<HTMLDivElement>) => {
    isTyping.current = true
    onChange({ ...block, runs: serialize(e.currentTarget) })
    setTimeout(() => { isTyping.current = false }, 10)
  }

  const rememberSelection = () => {
    const root = rootRef.current
    const selection = window.getSelection()
    if (!root || !selection || selection.rangeCount === 0) return
    const range = selection.getRangeAt(0)
    if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) return
    
    const beforeRange = range.cloneRange()
    beforeRange.selectNodeContents(root)
    beforeRange.setEnd(range.startContainer, range.startOffset)
    const start = beforeRange.toString().length
    
    const endRange = range.cloneRange()
    endRange.selectNodeContents(root)
    endRange.setEnd(range.endContainer, range.endOffset)
    const end = endRange.toString().length

    onTextSelect?.({ blockId: block.id, start, end })
  }

  return (
    <div className="block-wrapper" style={{ position: 'relative' }}>
      <div className="block-controls">
        <button 
          className="action-icon" 
          onClick={(e) => { e.stopPropagation(); onRemove() }} 
          style={{ width: 26, height: 26, background: 'rgba(255,255,255,0.8)', border: `1px solid ${c.border}`, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}
        >
          <MaterialSymbol name="close" size={14} />
        </button>
      </div>
      <div
        ref={rootRef}
        className="editor-input"
        contentEditable
        suppressContentEditableWarning
        onMouseUp={rememberSelection}
        onKeyUp={(e) => {
          rememberSelection()
          if (e.key === 'Enter') {
            document.execCommand('insertLineBreak')
            e.preventDefault()
          }
        }}
        onInput={onInput}
        style={{ 
          minHeight: 28, 
          padding: '4px 12px 4px 0', 
          lineHeight: 1.8, 
          fontSize: 19, 
          color: '#334155',
          outline: 'none',
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
        }}
        data-placeholder="Начните писать..."
      />
    </div>
  )
}

const row = (justify = 'flex-start', gap = 8): React.CSSProperties => ({ display: 'flex', alignItems: 'center', justifyContent: justify, gap, flexWrap: 'wrap' })
const sidebarBtn = (active: boolean): React.CSSProperties => ({ 
  display: 'flex', 
  alignItems: 'center', 
  gap: 14, 
  width: '100%', 
  padding: '10px 16px', 
  borderRadius: 14, 
  cursor: 'pointer', 
  fontSize: 14, 
  fontWeight: 600, 
  transition: 'all 0.2s cubic-bezier(0.2, 0, 0, 1)',
  background: active ? 'rgba(255, 255, 255, 0.7)' : 'transparent',
  border: active ? '1px solid rgba(255, 255, 255, 0.5)' : '1px solid transparent',
  backdropFilter: active ? 'blur(10px)' : 'none',
  boxShadow: active ? '0 4px 12px rgba(0,0,0,0.03)' : 'none',
  color: active ? '#0F172A' : '#64748B'
})
const menuBtn: React.CSSProperties = { width: '100%', border: 0, borderRadius: 12, background: 'transparent', color: c.text, padding: '12px 16px', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left' }
const iconBtn: React.CSSProperties = { border: 'none', background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: c.muted }
const editor: React.CSSProperties = { position: 'relative', padding: 20, background: '#fff', border: `1px solid ${c.border}`, borderRadius: 20 }
const input: React.CSSProperties = { border: `1px solid ${c.border}`, borderRadius: 16, padding: '14px 20px', fontSize: 15, fontWeight: 500, outline: 'none', width: '100%' }
const btn = (bg: string, border: string, color = '#fff'): React.CSSProperties => ({ background: bg, border: `1px solid ${border}`, color, borderRadius: 14, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10, transition: 'all 0.2s' })
const actionIconBtn: React.CSSProperties = { border: 'none', background: 'transparent', width: 36, height: 36, borderRadius: 10, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }
const pill: React.CSSProperties = { background: 'rgba(0,0,0,0.04)', padding: '4px 10px', borderRadius: 10, fontSize: 11, fontWeight: 700, color: c.muted, textTransform: 'uppercase', letterSpacing: '0.04em' }
const toolBtn: React.CSSProperties = { border: 'none', background: 'transparent', width: 44, height: 44, borderRadius: 14, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8' }
const noteModalOverlay: React.CSSProperties = { position: 'fixed', inset: 0, zIndex: 1100, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(9, 9, 11, 0.4)', backdropFilter: 'blur(20px)', padding: 20 }
const noteModalPanel: React.CSSProperties = { background: '#fff', width: 'min(100%, 1100px)', height: 'min(100%, 92vh)', borderRadius: 32, overflow: 'auto', boxShadow: '0 40px 100px -20px rgba(0,0,0,0.2)', position: 'relative' }
const modalOverlay: React.CSSProperties = { position: 'fixed', inset: 0, zIndex: 1200, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(9, 9, 11, 0.6)', backdropFilter: 'blur(12px)', padding: 20 }
const modalPanel: React.CSSProperties = { background: '#fff', borderRadius: 32, width: 'min(100%, 480px)', boxShadow: '0 40px 100px -20px rgba(0,0,0,0.2)' }
