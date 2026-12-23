import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { bookApi, DEFAULT_BOOK_PAGE_SIZE } from '../api/services';
import BookCard from '../components/BookCard';
import { EmptyState, LoadingState } from '../components/PageState';
import { useAuth } from '../context/AuthContext';

export default function BooksPage({ addItem, cartError }) {
    const [catalog, setCatalog] = useState({ content: [], page: null, size: DEFAULT_BOOK_PAGE_SIZE });
    const [request, setRequest] = useState({ page: 0, size: DEFAULT_BOOK_PAGE_SIZE });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [notice, setNotice] = useState(null);
    const { isAuthenticated } = useAuth();
    const navigate = useNavigate();

    useEffect(() => {
        const controller = new AbortController();

        bookApi.getAll({ page: request.page, size: request.size, signal: controller.signal })
            .then((data) => {
                if (!controller.signal.aborted) {
                    setCatalog({ ...data, size: request.size });
                }
            })
            .catch((err) => {
                if (!controller.signal.aborted) {
                    setError(err.message);
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            });

        return () => controller.abort();
    }, [request]);

    useEffect(() => {
        if (!notice) return undefined;

        const timeoutId = window.setTimeout(() => setNotice(null), 2000);
        return () => window.clearTimeout(timeoutId);
    }, [notice]);

    const handleAdd = async (bookId, quantity) => {
        if (!isAuthenticated) {
            navigate('/login');
            return;
        }

        setError(null);
        try {
            await addItem(bookId, quantity);
            setNotice('Added to cart.');
        } catch (err) {
            setError(err.message);
        }
    };

    const changePage = (page, size = catalog.size) => {
        setError(null);
        setLoading(true);
        setRequest({ page, size });
    };

    if (loading) {
        return <LoadingState>Loading books...</LoadingState>;
    }

    return (
        <section>
            <h1>Browse Books</h1>
            {error && <div className="alert alert--error" role="alert">{error}</div>}
            {cartError && <div className="alert alert--error" role="alert">{cartError}</div>}
            {notice && <div className="alert alert--success" role="status">{notice}</div>}
            {catalog.page && (
                <label className="page-size">
                    Books per page
                    <select value={catalog.size} onChange={(event) => changePage(0, Number(event.target.value))}>
                        {[10, DEFAULT_BOOK_PAGE_SIZE, 50, 100].map((size) => (
                            <option key={size} value={size}>{size}</option>
                        ))}
                    </select>
                </label>
            )}
            <div className="grid">
                {catalog.content.map((book) => (
                    <BookCard key={book.id} book={book} onAdd={handleAdd} />
                ))}
            </div>
            {catalog.content.length === 0 && !error && <EmptyState>No books are available right now.</EmptyState>}
            {catalog.page && catalog.page.totalPages > 1 && (
                <nav className="pagination" aria-label="Book pages">
                    <button
                        type="button"
                        className="btn btn--plusminus"
                        disabled={catalog.page.number === 0}
                        onClick={() => changePage(catalog.page.number - 1)}
                    >
                        Previous
                    </button>
                    <span>Page {catalog.page.number + 1} of {catalog.page.totalPages}</span>
                    <button
                        type="button"
                        className="btn btn--plusminus"
                        disabled={catalog.page.number >= catalog.page.totalPages - 1}
                        onClick={() => changePage(catalog.page.number + 1)}
                    >
                        Next
                    </button>
                </nav>
            )}
        </section>
    );
}