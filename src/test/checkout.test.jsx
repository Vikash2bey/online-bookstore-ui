import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { orderApi, paymentApi } from '../api/services';
import CartPage from '../pages/CartPage';
import PaymentPage from '../pages/PaymentPage';
import OrderConfirmationPage from '../pages/OrderConfirmationPage';

vi.mock('../api/services', () => ({
    orderApi: { checkout: vi.fn() },
    paymentApi: { pay: vi.fn() },
}));

const item = {
    bookId: 1, title: 'A Book', author: 'An Author',
    quantity: 2, unitPrice: 10, lineTotal: 20,
};
const cart = { items: [item], totalAmount: 20 };
const order = { orderId: 42, items: [item], totalAmount: 20 };

beforeEach(() => vi.resetAllMocks());

function renderCart(overrides = {}) {
    const props = {
        cart, loading: false, cartError: null,
        updateItem: vi.fn().mockResolvedValue(), removeItem: vi.fn().mockResolvedValue(),
        resetCart: vi.fn(), ...overrides,
    };
    render(
        <MemoryRouter initialEntries={['/cart']}>
            <Routes>
                <Route path="/cart" element={<CartPage {...props} />} />
                <Route path="/payment" element={<PaymentPage />} />
                <Route path="/order-confirmation" element={<OrderConfirmationPage />} />
            </Routes>
        </MemoryRouter>,
    );
    return props;
}

describe('cart and checkout', () => {
    it('calls quantity update and item removal with the selected book', async () => {
        const props = renderCart();
        fireEvent.click(screen.getByRole('button', { name: 'Increase quantity of A Book' }));
        await waitFor(() => expect(props.updateItem).toHaveBeenCalledWith(1, 3));
        await waitFor(() => expect(screen.getByRole('button', { name: 'Remove A Book from cart' })).toBeEnabled());
        fireEvent.click(screen.getByRole('button', { name: 'Remove A Book from cart' }));
        await waitFor(() => expect(props.removeItem).toHaveBeenCalledWith(1));
    });

    it('shows cart update errors and keeps the cart visible', async () => {
        renderCart({ removeItem: vi.fn().mockRejectedValue(new Error('Removal failed')) });
        fireEvent.click(screen.getByRole('button', { name: 'Remove A Book from cart' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('Removal failed');
        expect(screen.getByText('A Book')).toBeInTheDocument();
    });

    it('completes checkout and payment and displays the confirmation', async () => {
        orderApi.checkout.mockResolvedValue(order);
        paymentApi.pay.mockResolvedValue({ status: 'PAID' });
        const props = renderCart();
        fireEvent.click(screen.getByRole('button', { name: 'Checkout' }));
        expect(await screen.findByRole('heading', { name: 'Payment' })).toBeInTheDocument();
        expect(props.resetCart).toHaveBeenCalledOnce();
        expect(orderApi.checkout).toHaveBeenCalledWith(expect.any(String));
        expect(screen.getByRole('radio', { name: 'Visa' })).toBeChecked();
        fireEvent.click(screen.getByRole('button', { name: 'Pay order' }));
        expect(await screen.findByRole('heading', { name: 'Thank you! Your order is confirmed.' })).toBeInTheDocument();
        expect(screen.getByText('PAID')).toBeInTheDocument();
        expect(paymentApi.pay).toHaveBeenCalledWith(42, 'VISA');
    });

    it('shows checkout errors without clearing the cart and retries with the same key', async () => {
        orderApi.checkout.mockRejectedValueOnce(new Error('Checkout failed')).mockResolvedValueOnce(order);
        const props = renderCart();
        fireEvent.click(screen.getByRole('button', { name: 'Checkout' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('Checkout failed');
        expect(props.resetCart).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: 'Checkout' }));
        expect(await screen.findByRole('heading', { name: 'Payment' })).toBeInTheDocument();
        expect(orderApi.checkout.mock.calls[0][0]).toBe(orderApi.checkout.mock.calls[1][0]);
    });

    it('locks the selected payment method while the request is processing', async () => {
        let resolvePayment;
        orderApi.checkout.mockResolvedValue(order);
        paymentApi.pay.mockReturnValue(new Promise((resolve) => { resolvePayment = resolve; }));
        renderCart();
        fireEvent.click(screen.getByRole('button', { name: 'Checkout' }));
        fireEvent.click(await screen.findByRole('radio', { name: 'Mastercard' }));
        fireEvent.click(screen.getByRole('button', { name: 'Pay order' }));
        expect(paymentApi.pay).toHaveBeenCalledWith(42, 'MASTER');
        expect(screen.getByRole('radio', { name: 'Visa' })).toBeDisabled();
        expect(screen.getByRole('radio', { name: 'Mastercard' })).toBeDisabled();
        expect(screen.getByRole('button', { name: 'Processing...' })).toBeDisabled();
        resolvePayment({ status: 'PAID' });
        expect(await screen.findByText('PAID')).toBeInTheDocument();
    });

    it('shows payment errors and allows retry without repeating checkout', async () => {
        orderApi.checkout.mockResolvedValue(order);
        paymentApi.pay.mockRejectedValueOnce(new Error('Payment failed')).mockResolvedValueOnce({ status: 'PAID' });
        renderCart();
        fireEvent.click(screen.getByRole('button', { name: 'Checkout' }));
        fireEvent.click(await screen.findByRole('button', { name: 'Pay order' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('Payment failed');
        expect(paymentApi.pay).toHaveBeenCalledWith(42, 'VISA');
        fireEvent.click(screen.getByRole('radio', { name: 'Mastercard' }));
        fireEvent.click(screen.getByRole('button', { name: 'Pay order' }));
        expect(await screen.findByText('PAID')).toBeInTheDocument();
        expect(orderApi.checkout).toHaveBeenCalledOnce();
        expect(paymentApi.pay).toHaveBeenCalledTimes(2);
        expect(paymentApi.pay).toHaveBeenLastCalledWith(42, 'MASTER');
    });

    it('does not submit payment when the order ID is missing', async () => {
        render(
            <MemoryRouter initialEntries={[{ pathname: '/payment', state: { order: { items: [], totalAmount: 0 } } }]}>
                <PaymentPage />
            </MemoryRouter>,
        );
        fireEvent.click(screen.getByRole('button', { name: 'Pay order' }));
        expect(screen.getByRole('alert')).toHaveTextContent('missing the order ID');
        expect(paymentApi.pay).not.toHaveBeenCalled();
    });
});
