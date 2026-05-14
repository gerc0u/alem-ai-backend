import React, { useEffect, useState, useRef } from 'react';
import { listFiles, uploadFile, createFolder, listSharedItems, listOwnItems, listRecentFiles, deleteFile, deleteFolder, updateFolder, updateFile, getFileTypes, getMyPermission, getSharedUsers } from '../api/files';
import { getMe } from '../api/auth';
import FileTableRow from '../components/FileTableRow';
import { Loader2, UploadCloud, FolderPlus, ArrowLeft, Search, X, Check } from 'lucide-react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import ShareModal from '../components/ShareModal';
import { useToast } from '../components/Toast';
import ImagePreviewModal from '../components/ImagePreviewModal';
import CreateMenu from '../components/CreateMenu';
import CreateFileModal from '../components/CreateFileModal';
import DeleteConfirmModal from '../components/DeleteConfirmModal';
import RenameModal from '../components/RenameModal';
import SendToMessengerModal from '../components/SendToMessengerModal';
import { generateTxt, generateDocx, generateXlsx, generatePptx } from '../utils/fileGenerators';

const container = {
    hidden: { opacity: 0 },
    show: {
        opacity: 1,
        transition: {
            staggerChildren: 0.1
        }
    }
};

const item = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0 }
};

const ALLOWED_UPLOAD_EXTENSIONS = ['docx', 'xlsx', 'pdf', 'pptx', 'txt'];
const ALLOWED_UPLOAD_MIME_TYPES = new Set([
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/plain',
]);

const Drive = ({ mode = 'my-drive' }) => {
    const { folderId: urlFolderId } = useParams();
    const currentFolderId = urlFolderId || 'root';
    
    const [files, setFiles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    // const [currentFolderId, setCurrentFolderId] = useState('root');
    // const [folderHistory, setFolderHistory] = useState([]);
    const [isCreatingFolder, setIsCreatingFolder] = useState(false);
    const [newFolderName, setNewFolderName] = useState('');
    const [shareModalOpen, setShareModalOpen] = useState(false);
    const [fileToShare, setFileToShare] = useState(null);
    const [previewModalOpen, setPreviewModalOpen] = useState(false);
    const [fileToPreview, setFileToPreview] = useState(null);
    const [createFileModalOpen, setCreateFileModalOpen] = useState(false);
    const [fileTypeToCreate, setFileTypeToCreate] = useState('txt');
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [fileToDelete, setFileToDelete] = useState(null);
    const [renameModalOpen, setRenameModalOpen] = useState(false);
    const [fileToRename, setFileToRename] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [filterType, setFilterType] = useState('all');

    // Messenger state
    const [messengerModalOpen, setMessengerModalOpen] = useState(false);
    const [fileToSendMessage, setFileToSendMessage] = useState(null);
    const [isSubmittingFolder, setIsSubmittingFolder] = useState(false);

    // Bulk selection state
    const [selectedItems, setSelectedItems] = useState(new Set());
    const [isBulkDeleting, setIsBulkDeleting] = useState(false);

    const navigate = useNavigate();
    const { addToast } = useToast();
    const fileInputRef = useRef(null);

    // Filter states
    const [fileTypes, setFileTypes] = useState([]);
    const [activeFileType, setActiveFileType] = useState(null);
    const [showTypeFilter, setShowTypeFilter] = useState(false);
    const [sortBy, setSortBy] = useState('updated_at');
    const [sortOrder, setSortOrder] = useState('desc');
    const typeFilterRef = useRef(null);
    const [user, setUser] = useState(null);

    const [sharedUsers, setSharedUsers] = useState([]);
    const [activeSharedUser, setActiveSharedUser] = useState(null);
    const [showUserFilter, setShowUserFilter] = useState(false);
    const userFilterRef = useRef(null);

    useEffect(() => {
        getMe().then(setUser).catch(err => console.error(err));
        getFileTypes().then(setFileTypes).catch(err => console.error(err));

        const handleClickOutside = (event) => {
            if (typeFilterRef.current && !typeFilterRef.current.contains(event.target)) {
                setShowTypeFilter(false);
            }
            if (userFilterRef.current && !userFilterRef.current.contains(event.target)) {
                setShowUserFilter(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        if (mode === 'shared') {
            getSharedUsers().then(data => setSharedUsers(data || [])).catch(console.error);
        } else {
            setSharedUsers([]);
            setActiveSharedUser(null);
        }
    }, [mode]);

    // Reset folder items selection when mode or folder changes
    useEffect(() => {
        // loadFiles will be triggered by currentFolderId change in the next effect
        setSelectedItems(new Set());
    }, [mode, currentFolderId]);

    useEffect(() => {
        loadFiles(currentFolderId);
        setSelectedItems(new Set());
    }, [currentFolderId, activeFileType, sortBy, sortOrder, mode]); // Add mode back to ensure reload on switch

    const reqIdRef = useRef(0);

    const loadFiles = async (folderId) => {
        const reqId = ++reqIdRef.current;
        try {
            setLoading(true);

            const params = {
                sort_by: sortBy,
                sort_order: sortOrder,
                type: activeFileType ? activeFileType.type : undefined
            };

            let data;
            if (folderId === 'root') {
                if (mode === 'shared') {
                    data = await listSharedItems(params);
                } else if (mode === 'recent') {
                    data = await listRecentFiles(10, 0, params);
                } else {
                    data = await listOwnItems(params);
                }
            } else {
                data = await listFiles(folderId, params);
            }

            if (reqId === reqIdRef.current) {
                // Ensure data is array or extract files property
                const rawData = data ? (Array.isArray(data) ? data : data.files || []) : [];
                
                // Transform nested DriveItem into flat structure expected by the UI
                const flattenedData = rawData.map(item => {
                    // Check if it's already flat (shouldn't be, but for robustness)
                    if (item.id && (item.name || item.real_name)) return item;

                    // It's a DriveItem or RecentItem
                    const base = item.folder || item.file || item;
                    if (!base || typeof base !== 'object') return item;

                    return {
                        ...base,
                        type: item.type === 'folder' || item.type === 'dir' || base.mime_type === 'application/x-directory' ? 'dir' : 'file',
                        name: base.name || base.real_name || '',
                        // Recent items have last_accessed_at at the top level
                        last_accessed_at: item.last_accessed_at || base.last_accessed_at,
                        // Ensure ID is present at top level
                        id: base.id || item.id
                    };
                });
                
                setFiles(flattenedData);
            }
        } catch (err) {
            if (reqId === reqIdRef.current) {
                console.error("Failed to load files", err);
                setError("Не удалось загрузить файлы");
            }
        } finally {
            if (reqId === reqIdRef.current) {
                setLoading(false);
            }
        }
    };

    const handleFileClick = async (file) => {
        // Robust image check: either has image mime type OR has image extension (including HEIC)
        const isImage = (file.mime_type && file.mime_type.startsWith('image/')) ||
            /\.(jpg|jpeg|png|gif|webp|heic|heif|bmp)$/i.test(file.name);
        const isPdf = (file.mime_type === 'application/pdf') || /\.pdf$/i.test(file.name);
        // Video check
        const isVideo = (file.mime_type && file.mime_type.startsWith('video/')) ||
            /\.(mp4|mov|webm|avi|mkv|3gp)$/i.test(file.name);

        if (file.type === 'dir' || file.mime_type === 'application/x-directory') {
            const prefix = mode === 'shared' ? '/drive/shared/f' : mode === 'recent' ? '/drive/recent/f' : '/drive/f';
            navigate(`${prefix}/${file.id}`);
        } else if (isImage || isPdf || isVideo) {
            setFileToPreview(file);
            setPreviewModalOpen(true);
        } else {
            // Navigate to editor for files
            // Check permissions first
            try {
                const permission = await getMyPermission(file.id, 'file');
                const mode = permission?.role === 'editor' || permission?.role === 'owner' ? 'edit' : 'view';
                navigate(`/drive/editor/${file.id}`, { state: { file, mode, role: permission?.role } });
            } catch (error) {
                console.error("Failed to check permissions", error);
                // Fallback to view mode if check fails
                navigate(`/drive/editor/${file.id}`, { state: { file, mode: 'view' } });
            }
        }
    };

    const handleGoBack = () => {
        navigate(-1);
    };

    const handleToggleSelection = (id) => {
        setSelectedItems(prev => {
            const next = new Set(prev);
            if (next.has(id)) {
                next.delete(id);
            } else {
                next.add(id);
            }
            return next;
        });
    };

    const handleSelectAll = () => {
        if (selectedItems.size === files.length) {
            setSelectedItems(new Set());
        } else {
            setSelectedItems(new Set(files.map(f => f.id)));
        }
    };

    const confirmBulkDelete = async () => {
        if (selectedItems.size === 0) return;
        setFileToDelete({
            id: 'bulk',
            name: `${selectedItems.size} элементов`,
            isBulk: true,
            count: selectedItems.size
        });
        setDeleteModalOpen(true);
    };

    const handleCreateFolder = async (e) => {
        e.preventDefault();
        if (!newFolderName.trim() || isSubmittingFolder) return;
        try {
            setIsSubmittingFolder(true);
            await createFolder(newFolderName, currentFolderId);
            setNewFolderName('');
            setIsCreatingFolder(false);
            loadFiles(currentFolderId); // Refresh
        } catch (err) {
            console.error("Failed to create folder", err);
            addToast("Не удалось создать папку", 'error');
        } finally {
            setIsSubmittingFolder(false);
        }
    };

    const handleShareClick = (file) => {
        setFileToShare(file);
        setShareModalOpen(true);
    };

    const handleSendToMessengerClick = (file) => {
        setFileToSendMessage(file);
        setMessengerModalOpen(true);
    };

    const handleCreateFileClick = (type) => {
        setFileTypeToCreate(type);
        setCreateFileModalOpen(true);
    };

    const handleCreateFileConfirm = async (name) => {
        try {
            const type = fileTypeToCreate;
            let blob;
            let extension;
            let mimeType;

            switch (type) {
                case 'txt':
                    blob = generateTxt();
                    extension = 'txt';
                    mimeType = 'text/plain';
                    break;
                case 'docx':
                    blob = await generateDocx();
                    extension = 'docx';
                    mimeType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
                    break;
                case 'xlsx':
                    blob = await generateXlsx();
                    extension = 'xlsx';
                    mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
                    break;
                case 'pptx':
                    blob = await generatePptx();
                    extension = 'pptx';
                    mimeType = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
                    break;
                default:
                    return;
            }

            const fileName = name.endsWith(`.${extension}`) ? name : `${name}.${extension}`;
            const file = new File([blob], fileName, { type: mimeType });

            const newFile = await uploadFile(file, currentFolderId);
            addToast(`Файл "${fileName}" успешно создан`, 'success');

            // Optimistic update
            setFiles(prev => [newFile, ...prev]);

            // Background refresh to ensure consistency
            loadFiles(currentFolderId);
        } catch (err) {
            console.error("File creation failed", err);
            addToast("Не удалось создать файл", 'error');
        } finally {
            setCreateFileModalOpen(false);
        }
    };

    const handleDeleteClick = (file) => {
        setFileToDelete(file);
        setDeleteModalOpen(true);
    };

    const handleRenameClick = (file) => {
        setFileToRename(file);
        setRenameModalOpen(true);
    };

    const confirmRename = async (newName) => {
        if (!fileToRename || !newName.trim()) return;
        try {
            const isFolder = fileToRename.type === 'dir' || fileToRename.mime_type === 'application/x-directory';
            if (isFolder) {
                await updateFolder(fileToRename.id, newName.trim());
            } else {
                await updateFile(fileToRename.id, newName.trim());
            }
            addToast(`${isFolder ? 'Папка' : 'Файл'} переименован`, 'success');
            setFiles(prev => prev.map(f =>
                f.id === fileToRename.id ? { ...f, name: newName.trim() } : f
            ));
        } catch (err) {
            console.error("Rename failed", err);
            addToast("Не удалось переименовать: " + (err.response?.data?.message || err.message), 'error');
        } finally {
            setFileToRename(null);
        }
    };

    const confirmDeleteFile = async () => {
        if (!fileToDelete) return;

        if (fileToDelete.isBulk) {
            try {
                setIsBulkDeleting(true);
                addToast(`Удаление ${selectedItems.size} элементов...`, 'info');

                // Execute deletes in parallel
                // Note: ideally backend supports bulk delete. Since not, we loop.
                const deletePromises = Array.from(selectedItems).map(id => {
                    const file = files.find(f => f.id === id);
                    const isFolder = file && (file.type === 'dir' || file.mime_type === 'application/x-directory');
                    return isFolder ? deleteFolder(id) : deleteFile(id);
                });
                await Promise.allSettled(deletePromises); // Use allSettled to continue even if some fail

                addToast(`Выбранные элементы удалены`, 'success');
                setFiles(prev => prev.filter(f => !selectedItems.has(f.id)));
                setSelectedItems(new Set());
            } catch (err) {
                console.error("Bulk delete failed", err);
                addToast("Ошибка при массовом удалении", 'error');
            } finally {
                setIsBulkDeleting(false);
                loadFiles(currentFolderId); // Refresh to be sure
            }
        } else {
            try {
                const isFolder = fileToDelete.type === 'dir' || fileToDelete.mime_type === 'application/x-directory';
                if (isFolder) {
                    await deleteFolder(fileToDelete.id);
                } else {
                    await deleteFile(fileToDelete.id);
                }
                addToast(`${isFolder ? 'Папка' : 'Файл'} "${fileToDelete.name}" удален`, 'success');
                // Optimistic update
                setFiles(prev => prev.filter(f => f.id !== fileToDelete.id));
            } catch (err) {
                console.error("Delete failed", err, err.response?.data);
                addToast("Не удалось удалить элемент: " + (err.response?.data?.message || err.message), 'error');
            }
        }
    };

    const handleUploadClick = () => {
        fileInputRef.current?.click();
    };

    const handleFileChange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const extension = file.name.split('.').pop()?.toLowerCase() || '';
        const isAllowedExtension = ALLOWED_UPLOAD_EXTENSIONS.includes(extension);
        const isAllowedMime = ALLOWED_UPLOAD_MIME_TYPES.has(file.type);
        if (!isAllowedExtension && !isAllowedMime) {
            addToast('Разрешены только файлы: docx, xlsx, pdf, pptx, txt', 'error');
            if (fileInputRef.current) fileInputRef.current.value = '';
            return;
        }

        try {
            await uploadFile(file, currentFolderId);
            addToast(`Файл "${file.name}" успешно загружен`, 'success');
            loadFiles(currentFolderId); // Refresh list
        } catch (err) {
            console.error("Upload failed", err);
            addToast("Не удалось загрузить файл", 'error');
        } finally {
            if (fileInputRef.current) {
                fileInputRef.current.value = ''; // Reset input
            }
        }
    };

    const filteredFiles = files.filter(file => {
        const isFolder = file.type === 'dir' || file.mime_type === 'application/x-directory';

        // Search filter
        if (searchQuery && !file.name.toLowerCase().includes(searchQuery.toLowerCase())) {
            return false;
        }

        // Type filter (placeholder logic)
        // if (activeFileType && activeFileType.type !== (isFolder ? 'dir' : 'file') && activeFileType.type !== 'all') { ... }

        // Shared User Filter
        if (mode === 'shared' && activeSharedUser && file.owner_id !== activeSharedUser.id) {
            return false;
        }

        if (filterType === 'all' && !activeFileType) return true;
        if (filterType === 'folder') return isFolder;
        if (isFolder) return false; // Hide folders when specific file filter is active (optional, usually better to focus)

        const name = file.name.toLowerCase();
        const mime = file.mime_type || '';

        switch (filterType) {
            case 'doc':
                return name.endsWith('.docx') || name.endsWith('.doc') || name.endsWith('.txt') || name.endsWith('.pdf') || mime.includes('document') || mime.includes('text');
            case 'sheet':
                return name.endsWith('.xlsx') || name.endsWith('.xls') || name.endsWith('.csv') || mime.includes('spreadsheet') || mime.includes('excel');
            case 'slide':
                return name.endsWith('.pptx') || name.endsWith('.ppt') || mime.includes('presentation') || mime.includes('powerpoint');
            case 'image':
                return mime.startsWith('image/') || /\.(jpg|jpeg|png|gif|webp|heic|bmp)$/i.test(name);
            default:
                return true;
        }
    });


    if (loading && files.length === 0) {
        return (
            <div className="flex h-full items-center justify-center">
                <Loader2 className="h-8 w-8 text-blue-500 animate-spin" />
            </div>
        );
    }

    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="flex flex-col h-full bg-gray-50 text-gray-900"
        >
            {/* Google Drive Style Header */}
            <div className="flex flex-col items-center justify-center mb-8 pt-4">
                <h1 className="text-2xl font-medium text-gray-800 mb-6">
                    Добро пожаловать в Alem Drive{user?.full_name ? `, ${user.full_name}` : ''}
                </h1>

                {/* Centered Search */}
                <div className="relative w-full max-w-2xl px-4 mb-4">
                    <div className="relative group">
                        <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400 group-focus-within:text-blue-500 transition-colors" />
                        <input
                            type="text"
                            placeholder="Поиск на Диске"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-12 pr-4 py-3 bg-gray-100/50 hover:bg-gray-100 border-none rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:bg-white shadow-[0_1px_2px_rgba(0,0,0,0.05)] focus:shadow-[0_4px_12px_rgba(0,0,0,0.1)] transition-all text-gray-700 placeholder-gray-500"
                        />
                        {searchQuery && (
                            <button
                                onClick={() => setSearchQuery('')}
                                className="absolute right-4 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        )}
                    </div>
                </div>

                <div className="flex items-center flex-wrap gap-2 px-4 pb-2">
                    {/* Type Filter Dropdown */}
                    <div className="relative" ref={typeFilterRef}>
                        <button
                            onClick={() => setShowTypeFilter(!showTypeFilter)}
                            className={`flex items-center space-x-1 px-4 py-1.5 border rounded-lg text-sm transition-colors whitespace-nowrap shadow-sm ${activeFileType ? 'bg-blue-50 border-blue-200 text-blue-700' : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'}`}
                        >
                            <span>{activeFileType ? activeFileType.label : 'Тип'}</span>
                            <svg className={`w-4 h-4 text-gray-500 transition-transform ${showTypeFilter ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                            </svg>
                        </button>

                        <AnimatePresence>
                            {showTypeFilter && (
                                <motion.div
                                    initial={{ opacity: 0, y: 5 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: 5 }}
                                    transition={{ duration: 0.1 }}
                                    className="absolute left-0 mt-2 w-48 bg-white rounded-xl shadow-xl border border-gray-100 py-1 z-50 max-h-64 overflow-y-auto"
                                >
                                    <button
                                        onClick={() => { setActiveFileType(null); setShowTypeFilter(false); }}
                                        className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-50 ${!activeFileType ? 'font-medium text-blue-600 bg-blue-50' : 'text-gray-700'}`}
                                    >
                                        Все типы
                                    </button>
                                    {fileTypes.map((item, index) => (
                                        <button
                                            key={item.type || index}
                                            onClick={() => { setActiveFileType(item); setShowTypeFilter(false); }}
                                            className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-50 ${activeFileType?.type === item.type ? 'font-medium text-blue-600 bg-blue-50' : 'text-gray-700'}`}
                                        >
                                            {item.label}
                                        </button>
                                    ))}
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>

                    {mode === 'shared' && (
                        <div className="relative" ref={userFilterRef}>
                            <button
                                onClick={() => setShowUserFilter(!showUserFilter)}
                                className={`flex items-center space-x-1 px-4 py-1.5 border rounded-lg text-sm transition-colors whitespace-nowrap shadow-sm ${activeSharedUser ? 'bg-blue-50 border-blue-200 text-blue-700' : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'}`}
                            >
                                <span>{activeSharedUser ? (activeSharedUser.full_name || activeSharedUser.username) : 'Люди'}</span>
                                <svg className={`w-4 h-4 text-gray-500 transition-transform ${showUserFilter ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                </svg>
                            </button>

                            <AnimatePresence>
                                {showUserFilter && (
                                    <motion.div
                                        initial={{ opacity: 0, y: 5 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: 5 }}
                                        transition={{ duration: 0.1 }}
                                        className="absolute left-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-gray-100 py-1 z-50 max-h-64 overflow-y-auto"
                                    >
                                        <button
                                            onClick={() => { setActiveSharedUser(null); setShowUserFilter(false); }}
                                            className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-50 ${!activeSharedUser ? 'font-medium text-blue-600 bg-blue-50' : 'text-gray-700'}`}
                                        >
                                            Все пользователи
                                        </button>
                                        {sharedUsers?.map((u) => (
                                            <button
                                                key={u.id}
                                                onClick={() => { setActiveSharedUser(u); setShowUserFilter(false); }}
                                                className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-50 flex items-center ${activeSharedUser?.id === u.id ? 'font-medium text-blue-600 bg-blue-50' : 'text-gray-700'}`}
                                            >
                                                <div className="h-6 w-6 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold text-xs mr-2 flex-shrink-0">
                                                    {u.username?.[0]?.toUpperCase()}
                                                </div>
                                                <span className="truncate">{u.full_name || u.username}</span>
                                            </button>
                                        ))}
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    )}
                </div>
            </div>

            {/* Navigation & Actions Toolbar */}
            <div className="flex justify-between items-center mb-4 px-2">
                <div className="flex items-center space-x-4">
                    {currentFolderId !== 'root' && (
                        <button onClick={handleGoBack} className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-500">
                            <ArrowLeft className="h-5 w-5" />
                        </button>
                    )}
                    <h2 className="text-lg font-medium text-gray-800">
                        {currentFolderId === 'root' ? (mode === 'shared' ? 'Доступные мне' : mode === 'recent' ? 'Недавние' : 'Рекомендуемые файлы') : 'Папка'}
                    </h2>
                </div>

                <div className="flex items-center space-x-3">
                    {/* Bulk Selection Actions */}
                    {selectedItems.size > 0 && (
                        <div className="flex items-center space-x-2 bg-blue-50 px-3 py-1.5 rounded-lg border border-blue-100 animate-in fade-in slide-in-from-top-2 duration-200 mr-2">
                            <span className="text-sm font-medium text-blue-600">{selectedItems.size}</span>
                            <div className="h-4 w-px bg-blue-200 mx-2" />
                            <button
                                onClick={handleSelectAll}
                                className="text-xs font-medium text-blue-600 hover:text-blue-700 hover:underline transition-colors"
                            >
                                {selectedItems.size === files.length ? 'Нет' : 'Все'}
                            </button>
                            <button
                                onClick={confirmBulkDelete}
                                className="text-xs font-medium text-red-600 hover:text-red-700 hover:underline transition-colors ml-1"
                            >
                                Удалить
                            </button>
                        </div>
                    )}
                    {mode === 'my-drive' && isCreatingFolder && (
                        <form onSubmit={handleCreateFolder} className="flex items-center space-x-2">
                            <input
                                autoFocus
                                type="text"
                                value={newFolderName}
                                onChange={(e) => setNewFolderName(e.target.value)}
                                placeholder="Имя папки"
                                disabled={isSubmittingFolder}
                                className="border border-gray-300 rounded px-2 py-1 text-sm bg-white text-gray-900 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 w-32"
                                onBlur={() => !newFolderName && !isSubmittingFolder && setIsCreatingFolder(false)}
                            />
                            <button type="submit" disabled={isSubmittingFolder} className="text-blue-600 hover:text-blue-700 bg-blue-50 p-1 rounded"><Check className="h-4 w-4" /></button>
                        </form>
                    )}
                    {mode === 'my-drive' && !isCreatingFolder && (
                        <div className="flex items-center space-x-2">
                            <button
                                onClick={handleUploadClick}
                                className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 shadow-sm transition-colors hover:bg-gray-50"
                            >
                                <UploadCloud className="h-4 w-4" />
                                <span>Загрузить</span>
                            </button>
                            <CreateMenu
                                onCreateFolder={() => setIsCreatingFolder(true)}
                                onCreateFile={(type) => {
                                    setFileTypeToCreate(type);
                                    setCreateFileModalOpen(true);
                                }}
                            />
                        </div>
                    )}
                </div>
            </div>

            {error ? (
                <div className="text-center text-red-500 mt-10">
                    <p>{error}</p>
                    <button onClick={() => loadFiles(currentFolderId)} className="mt-4 text-blue-500 hover:underline">Повторить</button>
                </div>
            ) : files.length === 0 ? (
                <div className="text-center py-20">
                    <div className="bg-gray-100 rounded-full h-20 w-20 flex items-center justify-center mx-auto mb-4">
                        <UploadCloud className="h-10 w-10 text-gray-400" />
                    </div>
                    <h3 className="text-lg font-medium text-gray-900">
                        {mode === 'shared' ? 'Нет доступных файлов' : mode === 'recent' ? 'Нет недавних файлов' : 'Папка пуста'}
                    </h3>
                </div>
            ) : (
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-gray-200 text-xs font-semibold tracking-wide text-gray-500 uppercase bg-gray-50/50">
                                <th className="w-12 px-4 py-3">
                                    <div onClick={handleSelectAll} className="w-5 h-5 rounded border border-gray-300 bg-white flex items-center justify-center cursor-pointer hover:border-gray-400">
                                        {selectedItems.size > 0 && <div className={`w-3 h-3 ${selectedItems.size === files.length ? 'bg-blue-600' : 'bg-gray-400'} rounded-sm`} />}
                                    </div>
                                </th>
                                <th
                                    className="px-4 py-3 cursor-pointer hover:bg-gray-100 transition-colors"
                                    onClick={() => {
                                        if (sortBy === 'name') {
                                            setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                                        } else {
                                            setSortBy('name');
                                            setSortOrder('asc');
                                        }
                                    }}
                                >
                                    <div className="flex items-center space-x-1">
                                        <span>Имя</span>
                                        {sortBy === 'name' && (
                                            <span className="text-gray-400">
                                                {sortOrder === 'asc' ? '↑' : '↓'}
                                            </span>
                                        )}
                                    </div>
                                </th>
                                {mode === 'shared' && (
                                    <th className="px-4 py-3 hidden sm:table-cell">
                                        Создатель
                                    </th>
                                )}
                                <th
                                    className="px-4 py-3 hidden sm:table-cell cursor-pointer hover:bg-gray-100 transition-colors"
                                    onClick={() => {
                                        if (sortBy === 'size') {
                                            setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                                        } else {
                                            setSortBy('size');
                                            setSortOrder('asc');
                                        }
                                    }}
                                >
                                    <div className="flex items-center space-x-1">
                                        <span>Размер</span>
                                        {sortBy === 'size' && (
                                            <span className="text-gray-400">
                                                {sortOrder === 'asc' ? '↑' : '↓'}
                                            </span>
                                        )}
                                    </div>
                                </th>
                                <th
                                    className="px-4 py-3 hidden lg:table-cell cursor-pointer hover:bg-gray-100 transition-colors"
                                    onClick={() => {
                                        if (sortBy === 'created_at') {
                                            setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                                        } else {
                                            setSortBy('created_at');
                                            setSortOrder('asc');
                                        }
                                    }}
                                >
                                    <div className="flex items-center space-x-1">
                                        <span>Создан</span>
                                        {sortBy === 'created_at' && (
                                            <span className="text-gray-400">
                                                {sortOrder === 'asc' ? '↑' : '↓'}
                                            </span>
                                        )}
                                    </div>
                                </th>
                                <th
                                    className="px-4 py-3 hidden md:table-cell cursor-pointer hover:bg-gray-100 transition-colors"
                                    onClick={() => {
                                        if (sortBy === 'updated_at') {
                                            setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                                        } else {
                                            setSortBy('updated_at');
                                            setSortOrder('asc');
                                        }
                                    }}
                                >
                                    <div className="flex items-center space-x-1">
                                        <span>Изменен</span>
                                        {sortBy === 'updated_at' && (
                                            <span className="text-gray-400">
                                                {sortOrder === 'asc' ? '↑' : '↓'}
                                            </span>
                                        )}
                                    </div>
                                </th>
                                <th className="px-4 py-3 text-right"></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 bg-white">
                            {filteredFiles.map((file) => (
                                <FileTableRow
                                    key={file.id}
                                    file={file}
                                    onEdit={handleFileClick}
                                    onDelete={handleDeleteClick}
                                    onRename={handleRenameClick}
                                    onShare={handleShareClick}
                                    onSendToMessenger={handleSendToMessengerClick}
                                    selected={selectedItems.has(file.id)}
                                    onSelect={handleToggleSelection}
                                    showOwnerFio={mode === 'shared'}
                                />
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            <ShareModal
                isOpen={shareModalOpen}
                onClose={() => setShareModalOpen(false)}
                file={fileToShare}
            />

            <SendToMessengerModal
                isOpen={messengerModalOpen}
                onClose={() => setMessengerModalOpen(false)}
                file={fileToSendMessage}
            />

            <ImagePreviewModal
                isOpen={previewModalOpen}
                onClose={() => setPreviewModalOpen(false)}
                file={fileToPreview}
            />

            <CreateFileModal
                isOpen={createFileModalOpen}
                onClose={() => setCreateFileModalOpen(false)}
                type={fileTypeToCreate}
                onCreate={handleCreateFileConfirm}
            />



            <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept=".docx,.xlsx,.pdf,.pptx,.txt,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation,text/plain"
                className="hidden"
            />

            <DeleteConfirmModal
                isOpen={deleteModalOpen}
                onClose={() => setDeleteModalOpen(false)}
                file={fileToDelete}
                onConfirm={confirmDeleteFile}
            />

            <RenameModal
                isOpen={renameModalOpen}
                onClose={() => { setRenameModalOpen(false); setFileToRename(null); }}
                file={fileToRename}
                onConfirm={confirmRename}
            />

        </motion.div>
    );
};

export default Drive;
