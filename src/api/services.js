import apiClient from './httpClient';

function getResponseData(response) {
    const result = response.data;
    if (result && typeof result.success === 'boolean') {
        if (!result.success) {
            throw new Error(result.message || 'The request failed.');
        }
        if (!Object.hasOwn(result, 'data')) {
            throw new Error('Invalid API response.');
        }
        return result.data;
    }
    return result;
}

export const DEFAULT_BOOK_PAGE_SIZE = 20;

export const bookApi = {
    getAll: ({ page = 0, size = DEFAULT_BOOK_PAGE_SIZE, signal } = {}) =>
        apiClient.get('/books', { params: { page, size, sort: 'title,asc' }, signal }).then((response) => {
            const result = getResponseData(response);
            if (Array.isArray(result)) {
                return { content: result, page: null };
            }
            if (!result || !Array.isArray(result.content) || !result.page ||
                !Number.isInteger(result.page.number) || result.page.number < 0 ||
                !Number.isInteger(result.page.totalPages) || result.page.totalPages < 0) {
                throw new Error('Invalid books response.');
            }
            return result;
        }),
};

export const authApi = {
    login: (credentials) => apiClient.post('/auth/login', credentials).then(getResponseData),
    register: (payload) => apiClient.post('/auth/register', payload).then(getResponseData),
};

export const cartApi = {
    get: ({ signal } = {}) => apiClient.get('/cart', { signal }).then(getResponseData),

    addItem: (bookId, quantity) =>
        apiClient.post('/cart/items', { bookId, quantity }).then(getResponseData),

    updateItem: (bookId, quantity) =>
        apiClient.put(`/cart/items/${bookId}`, { quantity }).then(getResponseData),

    removeItem: (bookId) => apiClient.delete(`/cart/items/${bookId}`).then(getResponseData),
};

export const orderApi = {
    checkout: (idempotencyKey) =>
        apiClient
            .post('/orders', null, { headers: { 'Idempotency-Key': idempotencyKey } })
            .then(getResponseData),
};

export const paymentApi = {
    pay: (orderId, paymentMethod) =>
        apiClient
            .post(`/orders/${orderId}/pay`, null, { params: { paymentMethod } })
            .then(getResponseData),
};