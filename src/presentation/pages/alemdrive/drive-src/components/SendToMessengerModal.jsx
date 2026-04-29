import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Search, Check, Send, MessageCircle } from 'lucide-react';
import { useToast } from './Toast';
import { getUsers, createConversation, sendMessage } from '../api/chat';
import { getDownloadUrl, grantPermission } from '../api/files';
import client from '../api/client';

const SendToMessengerModal = ({ isOpen, onClose, file }) => {
    const [query, setQuery] = useState('');
    const [users, setUsers] = useState([]);
    const [filteredUsers, setFilteredUsers] = useState([]);
    const [loading, setLoading] = useState(false);
    const [selectedUsers, setSelectedUsers] = useState([]);
    const [sending, setSending] = useState(false);
    const { addToast } = useToast();

    useEffect(() => {
        if (isOpen) {
            fetchUsers();
            setQuery('');
            setSelectedUsers([]);
        }
    }, [isOpen]);

    const fetchUsers = async () => {
        setLoading(true);
        try {
            const data = await getUsers();
            const userList = Array.isArray(data) ? data : [];
            setUsers(userList);
            setFilteredUsers(userList);
        } catch (err) {
            console.error("Failed to fetch users", err);
            addToast("Не удалось загрузить список пользователей", 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleSearch = (e) => {
        const val = e.target.value;
        setQuery(val);
        if (!val) {
            setFilteredUsers(users);
        } else {
            const lower = val.toLowerCase();
            const filtered = users.filter(u =>
                (u.username && u.username.toLowerCase().includes(lower)) ||
                (u.full_name && u.full_name.toLowerCase().includes(lower)) ||
                (u.email && u.email.toLowerCase().includes(lower))
            );
            setFilteredUsers(filtered);
        }
    };

    const toggleUser = (user) => {
        setSelectedUsers(prev => {
            const exists = prev.find(u => u.id === user.id);
            if (exists) {
                return prev.filter(u => u.id !== user.id);
            } else {
                return [...prev, user];
            }
        });
    };

    const handleSend = async () => {
        if (selectedUsers.length === 0 || !file) return;
        try {
            setSending(true);

            // 1. Ensure file is public (do this once)
            try {
                await grantPermission(file.id, 'public', 'viewer');
                console.log("Public access granted for file", file.id);
            } catch (err) {
                console.warn("Failed to grant public access", err);
            }

            // 2. Prepare message content
            const type = 'text';
            const baseUrl = import.meta.env.BASE_URL || '/';
            let link;
            if (window.location.origin) {
                link = `${window.location.origin}${baseUrl}editor-external/${file.id}`;
            } else {
                link = `http://92.38.48.9:3000${baseUrl}editor-external/${file.id}`;
            }
            const content = `📄 Вам отправили документ "${file.name}" через Alem Drive\n\nПросмотреть: ${link}`;

            // 3. Loop through users and send individually
            let successCount = 0;
            const promises = selectedUsers.map(async (user) => {
                try {
                    const conversation = await createConversation(user.id);
                    const conversationId = conversation.id || conversation.conversation_id;
                    if (!conversationId) throw new Error(`No conversation ID for user ${user.id}`);

                    await sendMessage(conversationId, content, type);
                    successCount++;
                } catch (userErr) {
                    console.error(`Failed to send to user ${user.id}`, userErr);
                }
            });

            await Promise.allSettled(promises);

            if (successCount === selectedUsers.length) {
                addToast(`Файл отправлен ${selectedUsers.length} пользователям`, 'success');
            } else if (successCount > 0) {
                addToast(`Отправлено ${successCount} из ${selectedUsers.length} пользователей`, 'warning');
            } else {
                addToast("Не удалось отправить сообщение никому", 'error');
            }

            onClose();
        } catch (err) {
            console.error("Send failed", err);
            addToast("Не удалось отправить сообщение", 'error');
        } finally {
            setSending(false);
        }
    };

    if (!isOpen) return null;

    return (
        <AnimatePresence>
            <div
                className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
                onClick={onClose}
            >
                <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    onClick={(e) => e.stopPropagation()}
                    className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]"
                >
                    <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                        <div>
                            <h3 className="text-xl font-bold text-gray-900 flex items-center">
                                <MessageCircle className="w-6 h-6 mr-2 text-indigo-600" />
                                Отправить в Messenger
                            </h3>
                            <p className="text-sm text-gray-500 mt-1">Файл: {file?.name}</p>
                        </div>
                        <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-1 bg-white rounded-full shadow-sm">
                            <X className="h-5 w-5" />
                        </button>
                    </div>

                    <div className="p-6 space-y-4">
                        <div className="relative">
                            <Search className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                            <input
                                type="text"
                                placeholder="Поиск пользователя..."
                                value={query}
                                onChange={handleSearch}
                                className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                            />
                        </div>

                        <div className="max-h-60 overflow-y-auto space-y-2 border border-gray-100 rounded-xl p-2 bg-gray-50/30">
                            {loading && filteredUsers.length === 0 ? (
                                <div className="text-center py-4 text-gray-500 text-sm">Загрузка...</div>
                            ) : filteredUsers.length === 0 ? (
                                <div className="text-center py-4 text-gray-500 text-sm">Никого не найдено</div>
                            ) : (
                                filteredUsers.map(user => {
                                    const isSelected = selectedUsers.some(u => u.id === user.id);
                                    return (
                                        <div
                                            key={user.id}
                                            onClick={() => toggleUser(user)}
                                            className={`flex items-center p-3 rounded-xl cursor-pointer transition-all ${isSelected ? 'bg-indigo-50 ring-2 ring-indigo-500 shadow-sm' : 'hover:bg-white hover:shadow-sm'}`}
                                        >
                                            <div className="h-10 w-10 rounded-full bg-gradient-to-br from-indigo-400 to-purple-500 flex items-center justify-center text-white font-bold text-sm mr-3">
                                                {user.username?.[0]?.toUpperCase()}
                                            </div>
                                            <div className="flex-1">
                                                <div className="font-medium text-gray-900">{user.full_name || user.username}</div>
                                                <div className="text-xs text-gray-500">{user.email}</div>
                                            </div>
                                            {isSelected && (
                                                <Check className="h-5 w-5 text-indigo-600" />
                                            )}
                                        </div>
                                    );
                                })
                            )}
                        </div>

                        <div className="flex justify-end pt-2 space-x-3">
                            <button
                                onClick={onClose}
                                className="px-4 py-2.5 text-gray-700 bg-gray-100 hover:bg-gray-200 font-medium rounded-xl transition-colors"
                            >
                                Отмена
                            </button>
                            <button
                                onClick={handleSend}
                                disabled={selectedUsers.length === 0 || sending}
                                className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-indigo-200 flex items-center"
                            >
                                {sending ? `Отправка ${selectedUsers.length}...` : (
                                    <>
                                        <Send className="w-4 h-4 mr-2" />
                                        Отправить {selectedUsers.length > 0 && `(${selectedUsers.length})`}
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </motion.div>
            </div>
        </AnimatePresence>
    );
};

export default SendToMessengerModal;
