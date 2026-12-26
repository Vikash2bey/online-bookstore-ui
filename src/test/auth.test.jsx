import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient from '../api/httpClient';
import ProtectedRoute from '../components/ProtectedRoute';
import { AuthProvider, useAuth } from '../context/AuthContext';
import LoginPage from '../pages/LoginPage';
import RegisterPage from '../pages/RegisterPage';

vi.mock('../api/httpClient', () => ({ default: { post: vi.fn() } }));

beforeEach(() => vi.resetAllMocks());

function renderPage(page) {
    return render(<MemoryRouter><AuthProvider>{page}</AuthProvider></MemoryRouter>);
}

describe('account forms', () => {
    it('blocks login with missing fields or an invalid email', () => {
        renderPage(<LoginPage />);
        fireEvent.click(screen.getByRole('button', { name: 'Login' }));
        expect(apiClient.post).not.toHaveBeenCalled();
        fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'invalid' } });
        fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret' } });
        fireEvent.click(screen.getByRole('button', { name: 'Login' }));
        expect(apiClient.post).not.toHaveBeenCalled();
    });

    it('blocks incomplete registration and invalid email', () => {
        renderPage(<RegisterPage />);
        fireEvent.click(screen.getByRole('button', { name: 'Register' }));
        expect(apiClient.post).not.toHaveBeenCalled();
        fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'reader' } });
        fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'invalid' } });
        fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret' } });
        fireEvent.click(screen.getByRole('button', { name: 'Register' }));
        expect(apiClient.post).not.toHaveBeenCalled();
    });

    it('shows login failures', async () => {
        apiClient.post.mockRejectedValue(new Error('Invalid credentials'));
        renderPage(<LoginPage />);
        fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'reader@example.com' } });
        fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret' } });
        fireEvent.click(screen.getByRole('button', { name: 'Login' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('Invalid credentials');
    });

    it('shows registration failures without authenticating', async () => {
        apiClient.post.mockRejectedValue(new Error('Email already registered'));
        renderPage(<RegisterPage />);
        fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'reader' } });
        fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'reader@example.com' } });
        fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret' } });
        fireEvent.click(screen.getByRole('button', { name: 'Register' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('Email already registered');
        expect(localStorage.getItem('token')).toBeNull();
    });
});

function AuthControls() {
    const { isAuthenticated, username, login, logout } = useAuth();
    return (
        <>
            <p>{isAuthenticated ? `Signed in: ${username}` : 'Signed out'}</p>
            <button onClick={() => login({ email: 'reader@example.com', password: 'secret' })}>Sign in</button>
            <button onClick={logout}>Sign out</button>
        </>
    );
}

describe('authentication and protected routes', () => {
    it('persists login and clears state and storage on logout', async () => {
        apiClient.post.mockResolvedValue({ data: { success: true, data: { token: 'token-1', name: 'Reader' } } });
        renderPage(<AuthControls />);
        fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
        expect(await screen.findByText('Signed in: Reader')).toBeInTheDocument();
        expect(localStorage.getItem('token')).toBe('token-1');
        expect(localStorage.getItem('username')).toBe('Reader');
        fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
        expect(screen.getByText('Signed out')).toBeInTheDocument();
        expect(localStorage.getItem('token')).toBeNull();
        expect(localStorage.getItem('username')).toBeNull();
    });

    it('redirects guests to login and returns them to the requested route after login', async () => {
        apiClient.post.mockResolvedValue({ data: { token: 'token-1', name: 'Reader' } });
        render(
            <MemoryRouter initialEntries={['/cart']}>
                <AuthProvider>
                    <Routes>
                        <Route path="/cart" element={<ProtectedRoute><p>Private cart</p></ProtectedRoute>} />
                        <Route path="/login" element={<LoginPage />} />
                    </Routes>
                </AuthProvider>
            </MemoryRouter>,
        );
        expect(screen.getByRole('heading', { name: 'Login' })).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'reader@example.com' } });
        fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret' } });
        fireEvent.click(screen.getByRole('button', { name: 'Login' }));
        expect(await screen.findByText('Private cart')).toBeInTheDocument();
    });

    it('allows authenticated visitors through', () => {
        localStorage.setItem('token', 'token-1');
        function LoginLocation() {
            const location = useLocation();
            return <p>Redirected from {location.state?.from?.pathname}</p>;
        }
        render(
            <MemoryRouter initialEntries={['/cart']}>
                <AuthProvider>
                    <Routes>
                        <Route path="/cart" element={<ProtectedRoute><p>Private cart</p></ProtectedRoute>} />
                        <Route path="/login" element={<LoginLocation />} />
                    </Routes>
                </AuthProvider>
            </MemoryRouter>,
        );
        expect(screen.getByText('Private cart')).toBeInTheDocument();
    });

    it('registers a valid account and navigates to the catalog', async () => {
        apiClient.post.mockResolvedValue({ data: { success: true, data: { token: 'new-token', name: 'Reader' } } });
        render(
            <MemoryRouter initialEntries={['/register']}>
                <AuthProvider>
                    <Routes>
                        <Route path="/register" element={<RegisterPage />} />
                        <Route path="/" element={<p>Catalog</p>} />
                    </Routes>
                </AuthProvider>
            </MemoryRouter>,
        );
        fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'Reader' } });
        fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'reader@example.com' } });
        fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret' } });
        fireEvent.click(screen.getByRole('button', { name: 'Register' }));
        expect(await screen.findByText('Catalog')).toBeInTheDocument();
        await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith('/auth/register', {
            username: 'Reader', email: 'reader@example.com', password: 'secret',
        }));
        expect(localStorage.getItem('token')).toBe('new-token');
    });

    it('shows an unsuccessful registration response without authenticating', async () => {
        apiClient.post.mockResolvedValue({ data: { success: false, message: 'Email already registered', data: null } });
        renderPage(<RegisterPage />);
        fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'reader' } });
        fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'reader@example.com' } });
        fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret' } });
        fireEvent.click(screen.getByRole('button', { name: 'Register' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('Email already registered');
        expect(localStorage.getItem('token')).toBeNull();
    });
});
