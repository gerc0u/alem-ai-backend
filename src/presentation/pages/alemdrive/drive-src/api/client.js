import axios from 'axios';
import { API_URL } from '../config/runtime';

const client = axios.create({
    baseURL: API_URL,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Request interceptor to add access token
client.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('access_token');
        if (token && token !== 'undefined') {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

// Response interceptor to handle token refresh
client.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error.config;

        // specific check for 401 and that we haven't retried yet
        if (error.response?.status === 401 && !originalRequest._retry) {
            originalRequest._retry = true;
            const refreshToken = localStorage.getItem('refresh_token');

            if (!refreshToken) {
                // No refresh token, logout
                handleLogout();
                return Promise.reject(error);
            }

            try {
                // Call the refresh endpoint
                const response = await axios.post(`${API_URL}/auth/refresh`, {
                    refresh_token: refreshToken,
                });

                // Destructure correctly based on user provided Curl example which might return { access_token, refresh_token } or just access_token?
                // The user Curl example input was just refresh_token. 
                // Let's assume response matches the standard pattern we've seen or standard OAuth.
                // If the user didn't specify return format, we assume it returns new tokens.
                const { access_token, refresh_token: newRefreshToken } = response.data;

                localStorage.setItem('access_token', access_token);
                // Only update refresh token if a new one is returned
                if (newRefreshToken) {
                    localStorage.setItem('refresh_token', newRefreshToken);
                }

                client.defaults.headers.common.Authorization = `Bearer ${access_token}`;
                originalRequest.headers.Authorization = `Bearer ${access_token}`;

                return client(originalRequest);
            } catch (refreshError) {
                // Refresh failed, logout
                console.error("Token refresh failed", refreshError);
                handleLogout();
                return Promise.reject(refreshError);
            }
        }

        return Promise.reject(error);
    }
);

function handleLogout() {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    // Do not redirect to login if viewing a public editor page
    // Do not redirect to login if viewing a public editor page or public share page
    if (!window.location.pathname.startsWith('/editor/') &&
        !window.location.pathname.startsWith('/editor-external/') &&
        !window.location.pathname.startsWith('/share/')) {
        window.location.href = '/login';
    }
}

export default client;
