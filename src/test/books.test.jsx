import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient from '../api/httpClient';
import { AuthProvider } from '../context/AuthContext';
import BooksPage from '../pages/BooksPage';

beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(apiClient, 'get');
});

function renderBooks() {
    return render(
        <MemoryRouter><AuthProvider><BooksPage addItem={vi.fn()} /></AuthProvider></MemoryRouter>,
    );
}

describe('book listing states', () => {
    it('shows loading until the request resolves, then the empty state', async () => {
        let resolve;
        apiClient.get.mockReturnValue(new Promise((done) => { resolve = done; }));
        renderBooks();
        expect(screen.getByRole('status')).toHaveTextContent('Loading books...');
        resolve({ data: { success: true, data: { content: [], page: { number: 0, totalPages: 0 } } } });
        expect(await screen.findByText('No books are available right now.')).toBeInTheDocument();
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });

    it('shows the request error instead of the empty state', async () => {
        apiClient.get.mockRejectedValue(new Error('Catalog unavailable'));
        renderBooks();
        expect(await screen.findByRole('alert')).toHaveTextContent('Catalog unavailable');
        expect(screen.queryByText('No books are available right now.')).not.toBeInTheDocument();
    });

    it('renders books from the response envelope', async () => {
        apiClient.get.mockResolvedValue({
            data: {
                success: true,
                message: 'Books retrieved successfully',
                data: {
                    content: [{ id: 2, title: 'Clean Code', author: 'Robert C. Martin', price: 34.50, stock: 8, active: true }],
                    page: { size: 20, number: 0, totalElements: 1, totalPages: 1 },
                },
                timestamp: '2026-12-14T14:20:45.3175787',
            },
        });
        renderBooks();
        expect(await screen.findByText('Clean Code')).toBeInTheDocument();
        expect(screen.getByText('by Robert C. Martin')).toBeInTheDocument();
        expect(screen.getByText('8 in stock')).toBeInTheDocument();
        expect(apiClient.get).toHaveBeenCalledWith('/books', {
            params: { page: 0, size: 20, sort: 'title,asc' },
            signal: expect.any(AbortSignal),
        });
    });

    it('navigates between pages and retries a failed request', async () => {
        const page = (number, title) => ({
            data: {
                success: true,
                data: {
                    content: [{ id: number + 1, title, author: 'Author', price: 10, stock: 2 }],
                    page: { size: 20, number, totalElements: 21, totalPages: 2 },
                },
            },
        });
        apiClient.get
            .mockResolvedValueOnce(page(0, 'First book'))
            .mockRejectedValueOnce(new Error('Catalog unavailable'))
            .mockResolvedValueOnce(page(1, 'Second book'))
            .mockResolvedValueOnce(page(0, 'First book'));

        renderBooks();
        expect(await screen.findByText('First book')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
        expect(screen.getByText('Page 1 of 2')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Next' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('Catalog unavailable');
        expect(screen.getByText('First book')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Next' }));
        expect(await screen.findByText('Second book')).toBeInTheDocument();
        expect(screen.queryByText('First book')).not.toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
        expect(apiClient.get).toHaveBeenLastCalledWith('/books', {
            params: { page: 1, size: 20, sort: 'title,asc' },
            signal: expect.any(AbortSignal),
        });

        fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
        expect(await screen.findByText('First book')).toBeInTheDocument();
    });

    it('changes page size, resets the page, and keeps the previous size after failure', async () => {
        const page = (number, size, title) => ({
            data: {
                success: true,
                data: {
                    content: [{ id: number + 1, title, author: 'Author', price: 10, stock: 2 }],
                    page: { size, number, totalElements: 120, totalPages: Math.ceil(120 / size) },
                },
            },
        });
        apiClient.get
            .mockResolvedValueOnce(page(0, 20, 'First'))
            .mockResolvedValueOnce(page(1, 20, 'Second'))
            .mockResolvedValueOnce(page(0, 50, 'Larger page'))
            .mockResolvedValueOnce(page(1, 50, 'Next larger page'))
            .mockRejectedValueOnce(new Error('Catalog unavailable'))
            .mockResolvedValueOnce(page(0, 100, 'Largest page'));

        renderBooks();
        await screen.findByText('First');
        expect(screen.getByLabelText('Books per page')).toHaveValue('20');
        fireEvent.click(screen.getByRole('button', { name: 'Next' }));
        await screen.findByText('Second');
        fireEvent.change(screen.getByLabelText('Books per page'), { target: { value: '50' } });
        await screen.findByText('Larger page');
        expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();
        expect(apiClient.get).toHaveBeenLastCalledWith('/books', {
            params: { page: 0, size: 50, sort: 'title,asc' },
            signal: expect.any(AbortSignal),
        });

        fireEvent.click(screen.getByRole('button', { name: 'Next' }));
        await screen.findByText('Next larger page');
        expect(apiClient.get).toHaveBeenLastCalledWith('/books', {
            params: { page: 1, size: 50, sort: 'title,asc' },
            signal: expect.any(AbortSignal),
        });

        fireEvent.change(screen.getByLabelText('Books per page'), { target: { value: '100' } });
        expect(await screen.findByRole('alert')).toHaveTextContent('Catalog unavailable');
        expect(screen.getByText('Next larger page')).toBeInTheDocument();
        expect(screen.getByLabelText('Books per page')).toHaveValue('50');
        fireEvent.change(screen.getByLabelText('Books per page'), { target: { value: '100' } });
        expect(await screen.findByText('Largest page')).toBeInTheDocument();
        expect(screen.getByLabelText('Books per page')).toHaveValue('100');
    });

    it('continues to render a legacy array response', async () => {
        apiClient.get.mockResolvedValue({
            data: [{ id: 1, title: 'The Pragmatic Programmer', author: 'Andrew Hunt', price: 29.99, stock: 10 }],
        });
        renderBooks();
        expect(await screen.findByText('The Pragmatic Programmer')).toBeInTheDocument();
    });

    it('shows an error when the response reports failure', async () => {
        apiClient.get.mockResolvedValue({ data: { success: false, message: 'Catalog unavailable', data: [] } });
        renderBooks();
        expect(await screen.findByRole('alert')).toHaveTextContent('Catalog unavailable');
        expect(screen.queryByText('No books are available right now.')).not.toBeInTheDocument();
    });

    it('shows an error for an invalid books response', async () => {
        apiClient.get.mockResolvedValue({ data: { success: true, data: null } });
        renderBooks();
        expect(await screen.findByRole('alert')).toHaveTextContent('Invalid books response.');
        expect(screen.queryByText('No books are available right now.')).not.toBeInTheDocument();
    });

    it('rejects paginated responses without valid page metadata', async () => {
        apiClient.get.mockResolvedValue({ data: { success: true, data: { content: [], page: {} } } });
        renderBooks();
        expect(await screen.findByRole('alert')).toHaveTextContent('Invalid books response.');
    });
});
