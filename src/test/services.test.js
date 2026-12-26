import { beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient from '../api/httpClient';
import { authApi, cartApi, orderApi, paymentApi } from '../api/services';

vi.mock('../api/httpClient', () => ({
    default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));

beforeEach(() => vi.resetAllMocks());

describe('API response envelopes', () => {
    const cases = [
        ['login', 'post', () => authApi.login({})],
        ['register', 'post', () => authApi.register({})],
        ['cart', 'get', () => cartApi.get()],
        ['add item', 'post', () => cartApi.addItem(1, 2)],
        ['update item', 'put', () => cartApi.updateItem(1, 2)],
        ['remove item', 'delete', () => cartApi.removeItem(1)],
        ['checkout', 'post', () => orderApi.checkout('key')],
        ['payment', 'post', () => paymentApi.pay(1, 'VISA')],
    ];

    it.each(cases)('unwraps %s responses', async (_name, method, request) => {
        const payload = { id: 1 };
        apiClient[method].mockResolvedValue({ data: { success: true, message: 'OK', data: payload } });
        await expect(request()).resolves.toEqual(payload);
    });

    it('preserves direct responses', async () => {
        const cart = { items: [], totalAmount: 0 };
        apiClient.get.mockResolvedValue({ data: cart });
        await expect(cartApi.get()).resolves.toEqual(cart);
    });

    it('rejects unsuccessful responses with the server message', async () => {
        apiClient.post.mockResolvedValue({ data: { success: false, message: 'Payment declined', data: null } });
        await expect(paymentApi.pay(1, 'VISA')).rejects.toThrow('Payment declined');
    });

    it('rejects malformed envelopes instead of treating them as successful', async () => {
        apiClient.post.mockResolvedValue({ data: { success: true, message: 'OK' } });
        await expect(orderApi.checkout('key')).rejects.toThrow('Invalid API response.');
    });

    it.each(['VISA', 'MASTER'])('sends the selected %s payment method', async (method) => {
        apiClient.post.mockResolvedValue({ data: { status: 'PAID' } });
        await paymentApi.pay(42, method);
        expect(apiClient.post).toHaveBeenCalledWith('/orders/42/pay', null, {
            params: { paymentMethod: method },
        });
    });
});
