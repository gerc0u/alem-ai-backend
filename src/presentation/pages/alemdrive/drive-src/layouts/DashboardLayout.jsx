import React, { useEffect, useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { Layout, HardDrive, Clock, Users, LogOut, MessageCircle, PanelLeftClose, PanelLeft } from 'lucide-react';
import { logout, getMe } from '../api/auth';
import clsx from 'clsx';
import { motion } from 'framer-motion';

const SidebarItem = ({ icon: Icon, label, active, onClick }) => (
    <motion.div
        onClick={onClick}
        whileHover={{ scale: 1.02, x: 4 }}
        whileTap={{ scale: 0.98 }}
        className={clsx(
            "flex items-center px-4 py-3 cursor-pointer rounded-lg transition-colors mb-1",
            active ? "bg-blue-50 text-blue-600" : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
        )}
    >
        <Icon className={clsx("h-5 w-5 mr-3", active ? "text-blue-600" : "text-gray-400")} />
        <span className="font-medium text-sm">{label}</span>
    </motion.div>
);

const SIDEBAR_COLLAPSED_KEY = 'dashboard_sidebar_collapsed';

const DashboardLayout = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const [user, setUser] = useState(null);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
        try {
            return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true';
        } catch {
            return false;
        }
    });

    const isTablet = location.pathname.includes('/tablet');
    const isNotebook = location.pathname.includes('/notebook');

    const toggleSidebar = () => {
        setSidebarCollapsed((prev) => {
            const next = !prev;
            try {
                localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
            } catch {}
            return next;
        });
    };

    useEffect(() => {
        const fetchUser = async () => {
            try {
                const userData = await getMe();
                setUser(userData);
            } catch (err) {
                console.error("Failed to fetch user", err);
            }
        };
        fetchUser();
    }, []);

    const handleLogout = async () => {
        await logout();
    };

    // If it's tablet mode, we don't show the sidebar at all
    if (isTablet) {
        return (
            <div className="flex h-full bg-gray-50 text-gray-900">
                <div className="flex-1 flex flex-col overflow-hidden bg-gray-50">
                    <main className="min-w-0 flex-1 overflow-auto p-4 sm:p-8">
                        <Outlet />
                    </main>
                </div>
            </div>
        );
    }

    return (
        <div className="flex h-full bg-gray-50 text-gray-900">
            {/* Sidebar */}
            <div
                className="flex-shrink-0 bg-white border-r border-gray-200 flex flex-col overflow-hidden transition-[width] duration-300 ease-in-out"
                style={{ width: sidebarCollapsed ? 56 : 256 }}
            >
                {sidebarCollapsed ? (
                <div className="w-14 min-w-[3.5rem] flex flex-col items-center py-4">
                    <button
                        type="button"
                        onClick={toggleSidebar}
                        className="p-2 rounded-lg text-gray-500 hover:text-gray-700 hover:bg-gray-100"
                        title="Показать меню"
                    >
                        <PanelLeft className="h-5 w-5" />
                    </button>
                    <div className="mt-4 flex flex-col gap-2">
                        <button
                            type="button"
                            onClick={() => navigate('/drive')}
                            className={clsx("p-2 rounded-lg", (location.pathname === '/drive' || location.pathname.startsWith('/drive/f/')) ? "bg-blue-50 text-blue-600" : "text-gray-500 hover:bg-gray-100")}
                            title="Все файлы"
                        >
                            <Layout className="h-5 w-5" />
                        </button>
                        <button
                            type="button"
                            onClick={() => navigate('/drive/shared')}
                            className={clsx("p-2 rounded-lg", location.pathname.startsWith('/drive/shared') ? "bg-blue-50 text-blue-600" : "text-gray-500 hover:bg-gray-100")}
                            title="Доступные мне"
                        >
                            <Users className="h-5 w-5" />
                        </button>
                        <button
                            type="button"
                            onClick={() => navigate('/drive/recent')}
                            className={clsx("p-2 rounded-lg", location.pathname.startsWith('/drive/recent') ? "bg-blue-50 text-blue-600" : "text-gray-500 hover:bg-gray-100")}
                            title="Недавние"
                        >
                            <Clock className="h-5 w-5" />
                        </button>
                        <button
                            type="button"
                            onClick={() => navigate('/drive/notebook')}
                            className={clsx("p-2 rounded-lg", location.pathname.startsWith('/drive/notebook') ? "bg-blue-50 text-blue-600" : "text-gray-500 hover:bg-gray-100")}
                            title="Deep Research Assistant"
                        >
                            <MessageCircle className="h-5 w-5" />
                        </button>
                    </div>
                </div>
                ) : (
                <div className="w-64 min-w-[16rem] flex flex-col flex-1">
                    <div className="px-6 py-5 flex items-center justify-between">
                        <img src={`${import.meta.env.BASE_URL}alem-drive-logo.png`} alt="Drive" className="h-8 w-auto" />
                        <button
                            type="button"
                            onClick={toggleSidebar}
                            className="p-1.5 rounded-lg text-gray-500 hover:text-gray-700 hover:bg-gray-100"
                            title="Скрыть меню"
                        >
                            <PanelLeftClose className="h-5 w-5" />
                        </button>
                    </div>

                    <div className="flex-1 px-4 overflow-y-auto">
                        <div className="space-y-1">
                            <SidebarItem icon={Layout} label="Все файлы" active={location.pathname === '/drive' || location.pathname.startsWith('/drive/f/')} onClick={() => navigate('/drive')} />
                            <SidebarItem icon={Users} label="Доступные мне" active={location.pathname.startsWith('/drive/shared')} onClick={() => navigate('/drive/shared')} />
                            <SidebarItem icon={Clock} label="Недавние" active={location.pathname.startsWith('/drive/recent')} onClick={() => navigate('/drive/recent')} />
                            <SidebarItem icon={MessageCircle} label="Deep Research Assistant" active={location.pathname.startsWith('/drive/notebook')} onClick={() => navigate('/drive/notebook')} />
                        </div>
                    </div>

                    <div className="p-4">
                        {/* Logout removed */}
                    </div>
                </div>
                )}
            </div>

            {/* Main Content */}
            <div className="flex-1 flex flex-col overflow-hidden bg-gray-50">


                <main
                    className={clsx(
                        'min-w-0 flex-1',
                        isNotebook ? 'flex flex-col overflow-hidden p-0' : 'overflow-auto p-8',
                    )}
                >
                    <Outlet />
                </main>
            </div>
        </div>
    );
};

export default DashboardLayout;

