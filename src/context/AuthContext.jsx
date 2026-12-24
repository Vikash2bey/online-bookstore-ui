/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useMemo, useState } from 'react';
import { authApi } from '../api/services';

const AuthContext = createContext(null);

function persistAuth(auth) {
    if (auth.token) {
        localStorage.setItem('token', auth.token);
        localStorage.setItem('username', auth.username ?? '');
    } else {
        localStorage.removeItem('token');
        localStorage.removeItem('username');
    }
}

export function AuthProvider({ children }) {
    const [auth, setAuth] = useState(() => ({
        token: localStorage.getItem('token'),
        username: localStorage.getItem('username'),
    }));

    const value = useMemo(
        () => ({
            ...auth,
            isAuthenticated: Boolean(auth.token),
            async login(credentials) {
                const data = await authApi.login(credentials);
                const nextAuth = { token: data.token, username: data.name };
                persistAuth(nextAuth);
                setAuth(nextAuth);
            },
            async register(payload) {
                const data = await authApi.register(payload);
                const nextAuth = { token: data.token, username: data.name };
                persistAuth(nextAuth);
                setAuth(nextAuth);
            },
            logout() {
                persistAuth({ token: null, username: null });
                setAuth({ token: null, username: null });
            },
        }),
        [auth],
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }

    return context;
}
