import React, { useState, useRef, useEffect } from 'react';
import { FileText, Folder, MoreVertical, Image, UserPlus, Trash2, MonitorPlay, ExternalLink, MessageCircle, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const FileIcon = ({ type, name }) => {
    if (type === 'folder' || type === 'dir') return <Folder className="h-10 w-10 text-indigo-400" />;
    if (type?.startsWith('image')) return <Image className="h-10 w-10 text-purple-400" />;
    if (name?.endsWith('.pptx') || type?.includes('presentation')) return <MonitorPlay className="h-10 w-10 text-orange-400" />;
    if (name?.endsWith('.xlsx') || type?.includes('spreadsheet')) return <FileText className="h-10 w-10 text-green-400" />;
    return <FileText className="h-10 w-10 text-blue-400" />;
};

const FileCard = ({ file, onEdit, onShare, onDelete, onSendToMessenger, selected, onSelect }) => {
    const isFolder = file.type === 'dir' || file.mime_type === 'application/x-directory';
    const [showMenu, setShowMenu] = useState(false);
    const menuRef = useRef(null);

    // Quick heuristic for OnlyOffice editable files
    // Allow Untitled files to be opened (will default to docx in Editor)
    const isEditable = !isFolder && (/\.(docx|xlsx|pptx|txt)$/.test(file.name) || file.name === 'Untitled');

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (menuRef.current && !menuRef.current.contains(event.target)) {
                setShowMenu(false);
            }
        };

        if (showMenu) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [showMenu]);

    const handleAction = (action, e) => {
        e.stopPropagation();
        setShowMenu(false);
        if (action === 'open') {
            onEdit(file);
        } else if (action === 'share') {
            onShare?.(file);
        } else if (action === 'messenger') {
            onSendToMessenger?.(file);
        } else if (action === 'delete') {
            onDelete?.(file);
        }
    };

    const toggleMenu = (e) => {
        e.stopPropagation();
        setShowMenu(!showMenu);
    };

    const handleSelect = (e) => {
        e.stopPropagation();
        onSelect?.(file.id);
    };

    return (
        <motion.div
            whileHover={{ y: -5, scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className={`group bg-white border rounded-xl p-4 transition-all cursor-pointer relative ${selected ? 'border-indigo-500 ring-1 ring-indigo-500 bg-indigo-50/10' : 'border-gray-200 hover:shadow-xl hover:border-indigo-200'} ${showMenu ? 'z-50' : ''}`}
            onClick={() => onEdit(file)}
        >
            {/* Selection Checkbox */}
            {onSelect && (
                <div
                    onClick={handleSelect}
                    className={`absolute top-3 left-3 z-10 p-1 rounded-md transition-all opacity-100`}
                >
                    <div className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${selected ? 'bg-indigo-600 border-indigo-600' : 'bg-white/80 border-gray-300 hover:border-indigo-400'}`}>
                        {selected && <Check className="w-3.5 h-3.5 text-white" />}
                    </div>
                </div>
            )}

            <div className="flex justify-between items-start mb-3 pl-6">
                <div className={`p-3 rounded-lg ${isFolder ? 'bg-indigo-50' : 'bg-blue-50'}`}>
                    <FileIcon type={isFolder ? 'folder' : file.mime_type} name={file.name} />
                </div>

                <div className="relative" ref={menuRef}>
                    <button
                        onClick={toggleMenu}
                        className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors focus:opacity-100"
                    >
                        <MoreVertical className="h-5 w-5" />
                    </button>

                    <AnimatePresence>
                        {showMenu && (
                            <motion.div
                                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.95, y: 10 }}
                                transition={{ duration: 0.1 }}
                                className="absolute right-0 mt-1 w-48 bg-white rounded-xl shadow-lg border border-gray-100 py-1.5 z-20"
                                onClick={(e) => e.stopPropagation()}
                            >
                                <button
                                    onClick={(e) => handleAction('open', e)}
                                    className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center"
                                >
                                    <ExternalLink className="h-4 w-4 mr-2 text-gray-400" />
                                    Открыть
                                </button>

                                {onSendToMessenger && (
                                    <button
                                        onClick={(e) => handleAction('messenger', e)}
                                        className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center"
                                    >
                                        <MessageCircle className="h-4 w-4 mr-2 text-blue-500" />
                                        Отправить в Messenger
                                    </button>
                                )}

                                {!isFolder && onShare && (
                                    <button
                                        onClick={(e) => handleAction('share', e)}
                                        className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center"
                                    >
                                        <UserPlus className="h-4 w-4 mr-2 text-indigo-500" />
                                        Поделиться
                                    </button>
                                )}

                                {onDelete && (
                                    <>
                                        <div className="h-px bg-gray-100 my-1" />
                                        <button
                                            onClick={(e) => handleAction('delete', e)}
                                            className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 flex items-center"
                                        >
                                            <Trash2 className="h-4 w-4 mr-2" />
                                            Удалить
                                        </button>
                                    </>
                                )}
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>

            <h3 className="font-medium text-gray-900 truncate mb-1" title={file.name}>{file.name}</h3>
            <p className="text-xs text-gray-500">{isFolder ? 'Папка' : '2.4 MB'}</p>
        </motion.div>
    );
};

export default FileCard;
