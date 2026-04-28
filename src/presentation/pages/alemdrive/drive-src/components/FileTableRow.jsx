import React, { useRef, useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { FileText, Folder, MoreVertical, Image, Share2, Trash2, Download, MonitorPlay, MessageCircle, ExternalLink, Edit3 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { formatDistanceToNow } from 'date-fns';
import { ru } from 'date-fns/locale';

const FileIcon = ({ type, name }) => {
    if (type === 'folder' || type === 'dir') return <Folder className="h-5 w-5 text-gray-400" fill="currentColor" />; // Changed color
    if (type?.startsWith('image')) return <Image className="h-5 w-5 text-purple-600" />;
    if (name?.endsWith('.pptx') || type?.includes('presentation')) return <MonitorPlay className="h-5 w-5 text-orange-600" />;
    if (name?.endsWith('.xlsx') || type?.includes('spreadsheet')) return <FileText className="h-5 w-5 text-green-600" />;
    if (name?.endsWith('.pdf')) return <FileText className="h-5 w-5 text-red-600" />;
    if (type?.startsWith('video') || name?.match(/\.(mp4|mov|avi|mkv|webm)$/i)) return <MonitorPlay className="h-5 w-5 text-pink-600" />;
    return <FileText className="h-5 w-5 text-blue-600" />;
};

const FileTableRow = ({ file, onEdit, onShare, onDelete, onRename, onSendToMessenger, selected, onSelect, showOwnerFio }) => {
    const isFolder = file.type === 'dir' || file.mime_type === 'application/x-directory';
    const [showMenu, setShowMenu] = useState(false);
    const menuRef = useRef(null);
    const dropdownRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (
                menuRef.current &&
                !menuRef.current.contains(event.target) &&
                dropdownRef.current &&
                !dropdownRef.current.contains(event.target)
            ) {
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
        if (action === 'open') onEdit(file);
        else if (action === 'share') onShare?.(file);
        else if (action === 'messenger') onSendToMessenger?.(file);
        else if (action === 'rename') onRename?.(file);
        else if (action === 'delete') onDelete?.(file);
    };

    const [menuPosition, setMenuPosition] = useState('bottom');
    const [menuCoords, setMenuCoords] = useState({ top: 0, left: 0 });

    const toggleMenu = (e) => {
        e.stopPropagation();
        if (!showMenu) {
            const rect = e.currentTarget.getBoundingClientRect();
            const spaceBelow = window.innerHeight - rect.bottom;

            let topPosition;
            let leftPosition = rect.left + window.scrollX - 180; // Align right of menu to right of button (approx width 192/48)
            // Correction: Button is small, menu is 48 tailwind w-48 ~ 12rem ~ 192px.
            // We want menu right aligned to button right? Or usually left aligned?
            // Existing was: absolute right-0. So it aligns to right edge of button container.
            // Button rect right + scrollX - menuWidth.
            leftPosition = rect.right + window.scrollX - 192;

            if (spaceBelow < 220) {
                setMenuPosition('top');
                topPosition = rect.top + window.scrollY - 8; // Bottom of menu at top of button
            } else {
                setMenuPosition('bottom');
                topPosition = rect.bottom + window.scrollY + 4;
            }

            setMenuCoords({ top: topPosition, left: leftPosition });
        }
        setShowMenu(!showMenu);
    };

    // Update scroll handler to close menu on scroll to avoid detached menu
    useEffect(() => {
        const handleScroll = () => {
            if (showMenu) setShowMenu(false);
        };
        window.addEventListener('scroll', handleScroll, true); // Capture phase to catch all scrolls
        return () => window.removeEventListener('scroll', handleScroll, true);
    }, [showMenu]);

    // Format dates
    let formattedCreatedDate = '-';
    let formattedModifiedDate = '-';

    try {
        if (file.created_at) {
            formattedCreatedDate = formatDistanceToNow(new Date(file.created_at), { addSuffix: true, locale: ru });
        }
        if (file.last_modified || file.updated_at) { // fallback to updated_at if last_modified missing
            formattedModifiedDate = formatDistanceToNow(new Date(file.last_modified || file.updated_at), { addSuffix: true, locale: ru });
        } else if (file.created_at) {
            // If no modified date, use created date as fallback or leave '-'? 
            // Usually modified = created initially.
            formattedModifiedDate = formattedCreatedDate;
        }
    } catch (e) { }

    // Format size
    const formatSize = (bytes) => {
        if (!bytes) return '-';
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
    };

    const menuContent = (
        <AnimatePresence>
            {showMenu && (
                <motion.div
                    ref={dropdownRef}
                    initial={{ opacity: 0, scale: 0.95, y: menuPosition === 'top' ? 10 : -10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: menuPosition === 'top' ? 10 : -10 }}
                    transition={{ duration: 0.1 }}
                    style={{
                        position: 'absolute',
                        top: menuCoords.top,
                        left: menuCoords.left,
                        transformOrigin: menuPosition === 'top' ? 'bottom right' : 'top right'
                    }}
                    className={`fixed w-48 bg-white rounded-lg shadow-xl border border-gray-100 py-1.5 z-[9999] text-left ${menuPosition === 'top' ? '-translate-y-full' : ''}`}
                    onClick={(e) => e.stopPropagation()}
                >
                    <button onClick={(e) => handleAction('open', e)} className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center">
                        <ExternalLink className="h-4 w-4 mr-2 text-gray-400" />
                        Открыть
                    </button>
                    {onRename && (
                        <button onClick={(e) => handleAction('rename', e)} className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center">
                            <Edit3 className="h-4 w-4 mr-2 text-gray-400" />
                            Переименовать
                        </button>
                    )}
                    {onSendToMessenger && (
                        <button onClick={(e) => handleAction('messenger', e)} className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center">
                            <MessageCircle className="h-4 w-4 mr-2 text-blue-500" />
                            Отправить в чат
                        </button>
                    )}
                    {!isFolder && onShare && (
                        <button onClick={(e) => handleAction('share', e)} className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center">
                            <Share2 className="h-4 w-4 mr-2 text-purple-500" />
                            Поделиться
                        </button>
                    )}
                    {onDelete && (
                        <>
                            <div className="h-px bg-gray-100 my-1" />
                            <button onClick={(e) => handleAction('delete', e)} className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 flex items-center">
                                <Trash2 className="h-4 w-4 mr-2" />
                                Удалить
                            </button>
                        </>
                    )}
                </motion.div>
            )}
        </AnimatePresence>
    );

    return (
        <>
            {showMenu && createPortal(menuContent, document.body)}
            <motion.tr
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className={`group border-b border-gray-100 hover:bg-gray-50 transition-colors cursor-pointer ${selected ? 'bg-blue-50' : ''}`}
                onClick={() => onEdit(file)}
            >
                <td className="w-12 px-4 py-3">
                    <div onClick={(e) => { e.stopPropagation(); onSelect(file.id); }} className={`w-5 h-5 rounded border flex items-center justify-center cursor-pointer transition-colors ${selected ? 'bg-blue-600 border-blue-600' : 'border-gray-300 hover:border-gray-400 bg-white'}`}>
                        {selected && <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>}
                    </div>
                </td>
                <td className="px-4 py-3">
                    <div className="flex items-center space-x-3">
                        <div className="flex-shrink-0">
                            <FileIcon type={isFolder ? 'folder' : file.mime_type} name={file.name} />
                        </div>
                        <span className="text-sm font-medium text-gray-900 group-hover:text-blue-600 truncate max-w-[300px]">{file.name}</span>
                    </div>
                </td>
                {showOwnerFio && (
                    <td className="px-4 py-3 text-sm text-gray-500 whitespace-nowrap hidden sm:table-cell">
                        {file.owner_fio || '-'}
                    </td>
                )}
                <td className="px-4 py-3 text-sm text-gray-500 whitespace-nowrap hidden sm:table-cell">
                    {isFolder ? formatSize(file.size) : formatSize(file.size)}
                </td>
                <td className="px-4 py-3 text-sm text-gray-500 whitespace-nowrap hidden lg:table-cell">
                    {formattedCreatedDate}
                </td>
                <td className="px-4 py-3 text-sm text-gray-500 whitespace-nowrap hidden md:table-cell">
                    {formattedModifiedDate}
                </td>
                <td className={`px-4 py-3 text-right sticky right-0 bg-white group-hover:bg-gray-50 transition-colors shadow-[shadow:-10px_0_10px_-10px_rgba(0,0,0,0.05)] ${showMenu ? 'z-50' : 'z-0'}`}>
                    <div className="relative" ref={menuRef}>
                        <button
                            onClick={toggleMenu}
                            className={`p-1.5 rounded-lg transition-colors ${showMenu ? 'bg-gray-100 text-gray-600' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100'}`}
                        >
                            <MoreVertical className="h-4 w-4" />
                        </button>
                    </div>
                </td>
            </motion.tr>
        </>
    );
};

export default FileTableRow;
