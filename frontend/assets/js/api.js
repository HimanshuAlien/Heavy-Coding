/**
 * ==========================================================================
 * CENTRALIZED API CLIENT & AUTH TOKEN MANAGER
 * ==========================================================================
 * Allows frontend to interact with backend endpoints whether served from the
 * same Express server or run independently on LiveServer/Vite/Custom ports.
 */

const API_BASE_URL = (window.location.port === '5000' || window.location.port === '') && window.location.protocol.startsWith('http')
    ? '/api'
    : 'http://localhost:5000/api';

const TOKEN_KEY = 'auth_token';
const USER_KEY = 'auth_user';

// Token Storage Helpers
const getAuthToken = () => localStorage.getItem(TOKEN_KEY);
const setAuthToken = (token) => localStorage.setItem(TOKEN_KEY, token);
const removeAuthToken = () => localStorage.removeItem(TOKEN_KEY);

// User Profile Storage Helpers
const getCurrentUser = () => {
    try {
        const user = localStorage.getItem(USER_KEY);
        return user ? JSON.parse(user) : null;
    } catch (e) {
        return null;
    }
};

const setCurrentUser = (user) => {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
};

const clearAuth = () => {
    removeAuthToken();
    localStorage.removeItem(USER_KEY);
};

/**
 * Generic Fetch Wrapper with auto Bearer Token & Error normalization
 */
async function apiFetch(endpoint, options = {}) {
    const url = endpoint.startsWith('http') ? endpoint : `${API_BASE_URL}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;
    
    const headers = {
        'Content-Type': 'application/json',
        ...options.headers
    };

    const token = getAuthToken();
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    try {
        const response = await fetch(url, {
            ...options,
            headers
        });

        const data = await response.json().catch(() => null);

        if (!response.ok) {
            // Handle 401 Unauthorized - token expired or invalid
            if (response.status === 401 && !endpoint.includes('/auth/login') && !endpoint.includes('/auth/register')) {
                clearAuth();
                // Optionally redirect to login if not already there
                if (!window.location.pathname.includes('login.html')) {
                    window.location.href = '/pages/login.html';
                }
            }

            const errorMsg = (data && (data.message || data.error)) || `Request failed with status ${response.status}`;
            throw new Error(errorMsg);
        }

        return data;
    } catch (error) {
        console.error(`[API Error] ${endpoint}:`, error.message);
        throw error;
    }
}

// Convenient HTTP methods
const api = {
    baseUrl: API_BASE_URL,
    get: (endpoint, options = {}) => apiFetch(endpoint, { method: 'GET', ...options }),
    post: (endpoint, body, options = {}) => apiFetch(endpoint, { method: 'POST', body: JSON.stringify(body), ...options }),
    put: (endpoint, body, options = {}) => apiFetch(endpoint, { method: 'PUT', body: JSON.stringify(body), ...options }),
    patch: (endpoint, body, options = {}) => apiFetch(endpoint, { method: 'PATCH', body: JSON.stringify(body), ...options }),
    delete: (endpoint, options = {}) => apiFetch(endpoint, { method: 'DELETE', ...options }),
    
    // Auth helpers
    getToken: getAuthToken,
    setToken: setAuthToken,
    getUser: getCurrentUser,
    setUser: setCurrentUser,
    clearAuth,
    isAuthenticated: () => Boolean(getAuthToken())
};

// Export to window
window.api = api;
