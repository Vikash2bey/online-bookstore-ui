import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cartApi } from '../api/services';
import useCartState from '../hooks/useCartState';

let authenticated = true;
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ isAuthenticated: authenticated }) }));
vi.mock('../api/services', () => ({
    cartApi: { get: vi.fn(), addItem: vi.fn(), updateItem: vi.fn(), removeItem: vi.fn() },
}));

const filledCart = { items: [{ bookId: 1, quantity: 2 }], totalAmount: 20 };
const emptyCart = { items: [], totalAmount: 0 };

beforeEach(() => {
    authenticated = true;
    vi.resetAllMocks();
    cartApi.get.mockResolvedValue(filledCart);
});

describe('cart state', () => {
    it('updates quantities and removes items using the returned cart', async () => {
        cartApi.updateItem.mockResolvedValue({ items: [{ bookId: 1, quantity: 3 }], totalAmount: 30 });
        cartApi.removeItem.mockResolvedValue(emptyCart);
        const { result } = renderHook(() => useCartState());
        await waitFor(() => expect(result.current.itemCount).toBe(2));
        await act(() => result.current.updateItem(1, 3));
        expect(cartApi.updateItem).toHaveBeenCalledWith(1, 3);
        expect(result.current.itemCount).toBe(3);
        await act(() => result.current.removeItem(1));
        expect(cartApi.removeItem).toHaveBeenCalledWith(1);
        expect(result.current.cart).toEqual(emptyCart);
    });

    it('clears cart, loading and errors when authentication is lost', async () => {
        cartApi.updateItem.mockRejectedValue(new Error('Update failed'));
        const { result, rerender } = renderHook(() => useCartState());
        await waitFor(() => expect(result.current.itemCount).toBe(2));
        await act(async () => { await expect(result.current.updateItem(1, 3)).rejects.toThrow('Update failed'); });
        expect(result.current.error).toBe('Update failed');
        authenticated = false;
        rerender();
        await waitFor(() => expect(result.current.cart).toEqual(emptyCart));
        expect(result.current.error).toBeNull();
        expect(result.current.loading).toBe(false);
    });

    it('ignores a pending mutation from an earlier authenticated session', async () => {
        let resolveUpdate;
        cartApi.updateItem.mockReturnValue(new Promise((resolve) => { resolveUpdate = resolve; }));
        const { result, rerender } = renderHook(() => useCartState());
        await waitFor(() => expect(result.current.itemCount).toBe(2));
        let pending;
        act(() => { pending = result.current.updateItem(1, 3); });
        authenticated = false;
        rerender();
        await waitFor(() => expect(result.current.itemCount).toBe(0));
        await act(async () => {
            resolveUpdate(filledCart);
            await pending;
        });
        expect(result.current.cart).toEqual(emptyCart);
    });

    it('ignores a pending cart load after logout', async () => {
        let resolveLoad;
        cartApi.get.mockReturnValue(new Promise((resolve) => { resolveLoad = resolve; }));
        const { result, rerender } = renderHook(() => useCartState());
        await waitFor(() => expect(result.current.loading).toBe(true));
        authenticated = false;
        rerender();
        await waitFor(() => expect(result.current.loading).toBe(false));
        await act(async () => { resolveLoad(filledCart); });
        expect(result.current.cart).toEqual(emptyCart);
    });

    it('ignores mutations invoked while unauthenticated', async () => {
        authenticated = false;
        cartApi.addItem.mockResolvedValue(filledCart);
        const { result } = renderHook(() => useCartState());
        await act(() => result.current.addItem(1, 2));
        expect(result.current.cart).toEqual(emptyCart);
        expect(result.current.itemCount).toBe(0);
    });
});
