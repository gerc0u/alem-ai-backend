import React, { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { Loader2, AlertCircle } from 'lucide-react';
import { listOwnItems, listSharedItems, uploadFile } from '../api/files';
import { NOTEBOOK_DRIVE_FOLDER_ID } from '../constants/notebookDrive';
import { listNotebookChats, createNotebookChat } from '../api/notebookChats';
import { useToast } from '../components/Toast';
import NotebookLlmContent from '../components/NotebookLlmContent';

function mergeNotebookSources(ownData, sharedData) {
    const rawOwn = Array.isArray(ownData) ? ownData : ownData?.files || [];
    const rawShared = Array.isArray(sharedData) ? sharedData : sharedData?.shared || [];
    const merged = [...rawOwn];
    const seenIds = new Set(rawOwn.map((f) => f.id));
    rawShared.forEach((f) => {
        if (f.id && !seenIds.has(f.id)) {
            seenIds.add(f.id);
            merged.push(f);
        }
    });
    return merged.filter((f) => {
        if (f.type === 'dir' || f.mime_type === 'application/x-directory') return false;
        const n = (f.name || '').toLowerCase();
        return (
            n.endsWith('.docx') ||
            n.endsWith('.txt') ||
            n.endsWith('.md') ||
            n.endsWith('.pptx') ||
            n.endsWith('.ppt') ||
            n.endsWith('.xlsx') ||
            n.endsWith('.xls') ||
            n.endsWith('.xlsm')
        );
    });
}

const Notebook = () => {
    const [files, setFiles] = useState([]);
    const [chats, setChats] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [selectedChatId, setSelectedChatId] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [creatingChat, setCreatingChat] = useState(false);
    const [chatNameModalOpen, setChatNameModalOpen] = useState(false);
    const [chatNameInput, setChatNameInput] = useState('');
    const [chatNameSuggested, setChatNameSuggested] = useState('Чат Deep Research Assistant');
    const [notebookImportBusy, setNotebookImportBusy] = useState(false);
    const { addToast } = useToast();

    const refreshNotebookFiles = useCallback(async () => {
        const [ownData, sharedData] = await Promise.all([listOwnItems(), listSharedItems()]);
        setFiles(mergeNotebookSources(ownData, sharedData));
    }, []);

    const handleImportNotebookFile = useCallback(
        async (file) => {
            const n = (file?.name || '').toLowerCase();
            const ok =
                n.endsWith('.txt') ||
                n.endsWith('.md') ||
                n.endsWith('.docx') ||
                n.endsWith('.pptx') ||
                n.endsWith('.ppt') ||
                n.endsWith('.xlsx') ||
                n.endsWith('.xls') ||
                n.endsWith('.xlsm');
            if (!ok) {
                addToast('Допустимые форматы: .txt, .md, .docx, .pptx, .ppt, .xlsx, .xls, .xlsm', 'warning');
                return;
            }
            setNotebookImportBusy(true);
            try {
                await uploadFile(file, NOTEBOOK_DRIVE_FOLDER_ID);
                addToast(`Файл «${file.name}» загружен`, 'success');
                await refreshNotebookFiles();
            } catch (err) {
                console.error('Notebook file upload failed', err);
                addToast('Не удалось загрузить файл', 'error');
            } finally {
                setNotebookImportBusy(false);
            }
        },
        [addToast, refreshNotebookFiles]
    );

    useEffect(() => {
        const load = async () => {
            try {
                setLoading(true);
                const [ownData, sharedData, chatsData] = await Promise.all([
                    listOwnItems(),
                    listSharedItems(),
                    listNotebookChats(),
                ]);
                setFiles(mergeNotebookSources(ownData, sharedData));

                const rawChats = Array.isArray(chatsData?.data)
                    ? chatsData.data
                    : Array.isArray(chatsData?.chats)
                        ? chatsData.chats
                        : Array.isArray(chatsData)
                            ? chatsData
                            : [];
                setChats(rawChats);
                if (!selectedChatId && rawChats.length > 0) {
                    setSelectedChatId(rawChats[0].id || rawChats[0].chat_id || rawChats[0].uuid || rawChats[0].chatId);
                }
            } catch (err) {
                console.error('Failed to load files for Deep Research Assistant', err);
                setError('Не удалось загрузить файлы');
            } finally {
                setLoading(false);
            }
        };
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps -- загрузка только при монтировании
    }, []);

    const openCreateChatModal = () => {
        let suggestedTitle = 'Чат Deep Research Assistant';
        if (files.length === 1) {
            suggestedTitle = `Чат: ${files[0].name}`;
        } else if (files.length > 1) {
            suggestedTitle = `Чат по ${files.length} документам`;
        }
        setChatNameSuggested(suggestedTitle);
        setChatNameInput(suggestedTitle);
        setChatNameModalOpen(true);
    };

    const handleConfirmCreateChat = async () => {
        try {
            setCreatingChat(true);
            const title = (chatNameInput || chatNameSuggested || 'Чат Deep Research Assistant').trim();
            const data = await createNotebookChat(title);
            const newChat = data?.data || data;
            if (!newChat) return;
            setChats((prev) => [...prev, newChat]);
            const id = newChat.id || newChat.chat_id || newChat.uuid || newChat.chatId;
            if (id) setSelectedChatId(id);
            setChatNameModalOpen(false);
        } catch (err) {
            console.error('Failed to create Notebook chat', err);
        } finally {
            setCreatingChat(false);
        }
    };

    const isTablet = location.pathname.includes('/tablet');

    if (loading) {
        return (
            <div className="flex h-full w-full min-w-0 items-center justify-center bg-[#f8f9fa]">
                <div className="flex flex-col items-center gap-3">
                    <Loader2 className="h-10 w-10 text-slate-600 animate-spin" />
                    <p className="text-sm text-gray-500">Загрузка документов...</p>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="flex h-full w-full min-w-0 flex-col items-center justify-center bg-[#f8f9fa] px-4">
                <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mb-4">
                    <AlertCircle className="h-8 w-8 text-red-500" />
                </div>
                <p className="text-base text-gray-700 text-center mb-4">{error}</p>
                <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
                >
                    Обновить
                </button>
            </div>
        );
    }

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
            className={`flex w-full min-w-0 flex-col ${isTablet ? 'h-screen -m-4 sm:-m-8' : 'h-[calc(100vh-5rem)] -m-8 mt-0'} bg-[#f8f9fa]`}
        >

            <NotebookLlmContent
                files={files}
                embedded
                activeChatId={selectedChatId}
                chats={chats}
                onSelectChat={setSelectedChatId}
                onCreateChat={openCreateChatModal}
                creatingChat={creatingChat}
                chatSearchQuery={searchQuery}
                onChatSearchChange={setSearchQuery}
                onImportNotebookFile={handleImportNotebookFile}
                notebookImportBusy={notebookImportBusy}
            />

            {chatNameModalOpen &&
                createPortal(
                    <div
                        className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="notebook-new-chat-title"
                    >
                        <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
                            <h3 id="notebook-new-chat-title" className="text-base font-semibold text-gray-900 mb-3">
                                Новый блокнот
                            </h3>
                            <p className="text-xs text-gray-500 mb-3">
                                Задайте понятное название, чтобы потом легко найти этот диалог.
                            </p>
                            <input
                                type="text"
                                value={chatNameInput}
                                onChange={(e) => setChatNameInput(e.target.value)}
                                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-400 focus:border-transparent mb-4"
                                placeholder={chatNameSuggested}
                                autoFocus
                            />
                            <div className="flex justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setChatNameModalOpen(false);
                                        setChatNameInput('');
                                    }}
                                    className="px-3 py-1.5 text-xs font-medium text-gray-600 rounded-lg hover:bg-gray-100"
                                    disabled={creatingChat}
                                >
                                    Отмена
                                </button>
                                <button
                                    type="button"
                                    onClick={handleConfirmCreateChat}
                                    disabled={creatingChat || !chatNameInput.trim()}
                                    className="px-4 py-1.5 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-60 disabled:cursor-not-allowed"
                                >
                                    {creatingChat ? 'Создание…' : 'Создать'}
                                </button>
                            </div>
                        </div>
                    </div>,
                    document.body
                )}
        </motion.div>
    );
};

export default Notebook;
