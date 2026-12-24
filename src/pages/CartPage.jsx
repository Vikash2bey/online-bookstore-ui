import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { orderApi } from '../api/services';
import CartItemRow from '../components/CartItemRow';
import { EmptyState, LoadingState } from '../components/PageState';
import { formatCurrency } from '../utils/format';

export default function CartPage({
    cart,
    loading,
    cartError,
    updateItem,
    removeItem,
    resetCart,
}) {
    const [error, setError] = useState(null);
    const [processing, setProcessing] = useState(false);
    const [updatingCart, setUpdatingCart] = useState(false);
    const submitting = useRef(false);
    const updating = useRef(false);
    const idempotencyKey = useRef(null);
    const navigate = useNavigate();

    const handleCartUpdate = async (action) => {
        if (updating.current || submitting.current) return;

        updating.current = true;
        setUpdatingCart(true);
        setError(null);
        try {
            await action();
        } catch (err) {
            setError(err.message);
        } finally {
            updating.current = false;
            setUpdatingCart(false);
        }
    };

    const handleQuantityChange = (bookId, quantity) => {
        if (quantity < 1) return;
        return handleCartUpdate(() => updateItem(bookId, quantity));
    };

    const handleRemoveItem = (bookId) => handleCartUpdate(() => removeItem(bookId));

    const handleCheckout = async () => {
        if (submitting.current || updating.current || cart.items.length === 0) return;

        submitting.current = true;
        setProcessing(true);
        setError(null);
        try {
            idempotencyKey.current ??= crypto.randomUUID();
            const order = await orderApi.checkout(idempotencyKey.current);
            resetCart();
            navigate('/payment', { state: { order } });
        } catch (err) {
            setError(err.message);
        } finally {
            submitting.current = false;
            setProcessing(false);
        }
    };

    const displayedError = error || cartError;

    if (cart.items.length === 0) {
        return (
            <section>
                <h1>Your Cart</h1>
                {displayedError && <div className="alert alert--error" role="alert">{displayedError}</div>}
                {loading
                    ? <LoadingState className="state">Loading your cart...</LoadingState>
                    : !displayedError && <EmptyState>Your cart is empty.</EmptyState>}
            </section>
        );
    }

    return (
        <section>
            <h1>Your Cart</h1>
            {displayedError && <div className="alert alert--error" role="alert">{displayedError}</div>}
            <table className="cart-table">
                <thead>
                    <tr>
                        <th>Book</th>
                        <th>Price</th>
                        <th>Quantity</th>
                        <th>Line total</th>
                        <th aria-label="Actions" />
                    </tr>
                </thead>
                <tbody>
                    {cart.items.map((item) => (
                        <CartItemRow
                            key={item.bookId}
                            item={item}
                            onQuantityChange={handleQuantityChange}
                            onRemove={handleRemoveItem}
                            disabled={updatingCart || processing}
                        />
                    ))}
                </tbody>
            </table>

            <div className="cart-summary">
                <span>Subtotal</span>
                <strong>{formatCurrency(cart.totalAmount)}</strong>
            </div>

            <button
                type="button"
                className="btn btn--primary btn--lg"
                onClick={handleCheckout}
                disabled={processing || updatingCart}
            >
                {processing ? 'Checking out...' : 'Checkout'}
            </button>
        </section>
    );
}
