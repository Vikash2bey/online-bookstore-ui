import { useEffect, useRef, useState } from 'react';
import { cartApi } from '../api/services';
import { useAuth } from '../context/AuthContext';

const emptyCart = { items: [], totalAmount: 0 };

export default function useCartState() {
    const { isAuthenticated } = useAuth();
    const [cart, setCart] = useState(emptyCart);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const authRequest = useRef(null);

    useEffect(() => {
        const controller = new AbortController();
        authRequest.current = isAuthenticated ? controller : null;

        if (!isAuthenticated) {
            // Clear the previous session before a subsequent login can load another cart.
            /* eslint-disable react-hooks/set-state-in-effect */
            setCart(emptyCart);
            setLoading(false);
            setError(null);
            /* eslint-enable react-hooks/set-state-in-effect */
            return () => controller.abort();
        }

        Promise.resolve()
            .then(() => {
                if (controller.signal.aborted) {
                    return undefined;
                }
                setLoading(true);
                setError(null);
                return cartApi.get({ signal: controller.signal });
            })
            .then((nextCart) => {
                if (nextCart && !controller.signal.aborted) {
                    setCart(nextCart);
                }
            })
            .catch((requestError) => {
                if (!controller.signal.aborted) {
                    setError(requestError.message);
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            });

        return () => controller.abort();
    }, [isAuthenticated]);

    const updateCart = async (operation) => {
        const request = authRequest.current;
        setError(null);
        try {
            const nextCart = await operation();
            if (request && !request.signal.aborted) {
                setCart(nextCart);
            }
            return nextCart;
        } catch (requestError) {
            if (request && !request.signal.aborted) {
                setError(requestError.message);
            }
            throw requestError;
        }
    };

    const addItem = (bookId, quantity) =>
        updateCart(() => cartApi.addItem(bookId, quantity));
    const updateItem = (bookId, quantity) =>
        updateCart(() => cartApi.updateItem(bookId, quantity));
    const removeItem = (bookId) =>
        updateCart(() => cartApi.removeItem(bookId));
    const resetCart = () => {
        setCart(emptyCart);
        setLoading(false);
        setError(null);
    };
    const itemCount = cart.items.reduce((sum, item) => sum + item.quantity, 0);

    return {
        cart,
        loading,
        error,
        itemCount,
        addItem,
        updateItem,
        removeItem,
        resetCart,
    };
}
