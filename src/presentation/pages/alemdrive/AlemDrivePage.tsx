/* eslint-disable */
// @ts-nocheck
import React from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'

import { ToastProvider } from './drive-src/components/Toast'
import DashboardLayout from './drive-src/layouts/DashboardLayout'
import Drive from './drive-src/pages/Drive'
import Editor from './drive-src/pages/Editor'
import Contact from './drive-src/pages/Contact'
import Notebook from './drive-src/pages/Notebook'
import PublicShare from './drive-src/pages/PublicShare'
import Login from './drive-src/pages/Login'

export default function AlemDrivePage() {
  const location = useLocation();

  // 1. Synchronously capture tokens from URL before rendering children
  // This avoids race conditions where children components (like DashboardLayout) 
  // might try to fetch user data before tokens are saved to localStorage.
  const params = new URLSearchParams(location.search);
  const urlAccess = params.get('accessToken');
  const urlRefresh = params.get('refreshToken');

  if (urlAccess || urlRefresh) {
    if (urlAccess) localStorage.setItem('access_token', urlAccess);
    if (urlRefresh) localStorage.setItem('refresh_token', urlRefresh);
    
    // Clean up URL to remove sensitive tokens from browser history
    const newUrl = window.location.pathname + window.location.hash;
    window.history.replaceState({}, '', newUrl);
  }

  React.useEffect(() => {
    // 2. Sync tokens from SuperApp if available (backup logic)
    try {
      const superAppTokensRaw = localStorage.getItem('superapp.auth.tokens');
      if (superAppTokensRaw) {
        const { accessToken: saAccess, refreshToken: saRefresh } = JSON.parse(superAppTokensRaw);
        if (saAccess && !localStorage.getItem('access_token')) {
          localStorage.setItem('access_token', saAccess);
        }
        if (saRefresh && !localStorage.getItem('refresh_token')) {
          localStorage.setItem('refresh_token', saRefresh);
        }
      }
    } catch (e) {
      console.error('Failed to sync tokens to drive', e);
    }
  }, []);

  return (


    <ToastProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<DashboardLayout />}>
          <Route path="/" element={<Drive />} />
          <Route path="f/:folderId" element={<Drive />} />
          <Route path="shared" element={<Drive mode="shared" />} />
          <Route path="shared/f/:folderId" element={<Drive mode="shared" />} />
          <Route path="recent" element={<Drive mode="recent" />} />
          <Route path="recent/f/:folderId" element={<Drive mode="recent" />} />
          <Route path="notebook" element={<Notebook />} />
          <Route path="notebook/tablet" element={<Notebook />} />
          <Route path="contact" element={<Contact />} />
        </Route>
        <Route path="editor/:fileId" element={<Editor />} />
        <Route path="editor-external/:fileId" element={<Editor />} />
        <Route path="share/:id" element={<PublicShare />} />
        
        {/* Fallback to drive root if path unknown within /drive/* */}
        <Route path="*" element={<Navigate to={(location.pathname.endsWith('/tablet') || location.pathname.includes('/tablet/')) ? "/drive/tablet" : "/drive"} replace />} />
      </Routes>
    </ToastProvider>
  )
}
