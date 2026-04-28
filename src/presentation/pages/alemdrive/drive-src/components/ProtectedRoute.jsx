import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';

const ProtectedRoute = () => {
    const token = localStorage.getItem('access_token');

    if (!token) {
        return <Navigate to="/drive/login" replace />;
    }

    return <Outlet />;
};

export default ProtectedRoute;
