import React, { useState, useRef, useEffect } from 'react';
import { Plus, FolderPlus, FileText, FileSpreadsheet, FileType, MonitorPlay, UploadCloud } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const CreateMenu = ({ onCreateFolder, onCreateFile, onUpload }) => {
    const [isOpen, setIsOpen] = useState(false);
    const menuRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (menuRef.current && !menuRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleSelect = (type) => {
        setIsOpen(false);
        if (type === 'folder') {
            onCreateFolder();
        } else if (type === 'upload') {
            onUpload();
        } else {
            onCreateFile(type);
        }
    };

    return (
        <div className="relative" ref={menuRef}>
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="flex items-center space-x-2 text-white bg-indigo-600 hover:bg-indigo-700 px-4 py-2 rounded-lg shadow-sm transition-all hover:shadow-md"
            >
                <Plus className="h-5 w-5" />
                <span className="font-medium text-sm">Создать</span>
            </button>

            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                        transition={{ duration: 0.1 }}
                        className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-lg border border-gray-100 py-2 z-50 overflow-hidden"
                    >

                        <button
                            onClick={() => handleSelect('folder')}
                            className="w-full flex items-center px-4 py-3 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                        >
                            <FolderPlus className="h-5 w-5 mr-3 text-gray-400" />
                            Папку
                        </button>
                        <div className="h-px bg-gray-100 my-1" />
                        <button
                            onClick={() => handleSelect('docx')}
                            className="w-full flex items-center px-4 py-3 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                        >
                            <FileText className="h-5 w-5 mr-3 text-blue-500" />
                            Word документ
                        </button>
                        <button
                            onClick={() => handleSelect('xlsx')}
                            className="w-full flex items-center px-4 py-3 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                        >
                            <FileSpreadsheet className="h-5 w-5 mr-3 text-green-500" />
                            Excel таблицу
                        </button>
                        <button
                            onClick={() => handleSelect('pptx')}
                            className="w-full flex items-center px-4 py-3 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                        >
                            <MonitorPlay className="h-5 w-5 mr-3 text-orange-500" />
                            Презентацию
                        </button>
                        <button
                            onClick={() => handleSelect('txt')}
                            className="w-full flex items-center px-4 py-3 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                        >
                            <FileType className="h-5 w-5 mr-3 text-gray-500" />
                            Текстовый файл
                        </button>
                    </motion.div>
                )}
            </AnimatePresence>
        </div >
    );
};

export default CreateMenu;
