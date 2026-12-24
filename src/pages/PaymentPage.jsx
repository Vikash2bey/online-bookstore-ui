import { useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { paymentApi } from '../api/services';
import { formatCurrency } from '../utils/format';

export default function PaymentPage() {
    const location = useLocation();
    const order = location.state?.order;
    const orderId = order?.orderId ?? order?.id;
    const navigate = useNavigate();
    const [error, setError] = useState(null);
    const [processing, setProcessing] = useState(false);
    const [paymentMethod, setPaymentMethod] = useState('VISA');
    const submitting = useRef(false);

    const handlePayment = async (event) => {
        event.preventDefault();
        if (submitting.current || !order) return;
        if (orderId == null || orderId === '') {
            setError('The checkout response is missing the order ID. Payment cannot be submitted.');
            return;
        }

        submitting.current = true;
        setProcessing(true);
        setError(null);
        try {
            const payment = await paymentApi.pay(orderId, paymentMethod);
            navigate('/order-confirmation', { state: { order, payment }, replace: true });
        } catch (err) {
            setError(err.message);
        } finally {
            submitting.current = false;
            setProcessing(false);
        }
    };

    if (!order) {
        return <Navigate to="/cart" replace />;
    }

    return (
        <section>
            <h1>Payment</h1>
            {error && <div className="alert alert--error" role="alert">{error}</div>}
            <h2>Order summary</h2>
            <p>Order #{orderId}</p>
            <ul>
                {order.items.map((item) => (
                    <li key={item.bookId}>
                        {item.title} &times; {item.quantity} - {formatCurrency(item.lineTotal)}
                    </li>
                ))}
            </ul>
            <div className="cart-summary">
                <span>Order total</span>
                <strong>{formatCurrency(order.totalAmount)}</strong>
            </div>
            <form onSubmit={handlePayment} aria-label="Payment">
                <fieldset className="payment-methods" disabled={processing}>
                    <legend>Payment method</legend>
                    <label>
                        <input
                            type="radio"
                            name="paymentMethod"
                            value="VISA"
                            checked={paymentMethod === 'VISA'}
                            onChange={(event) => setPaymentMethod(event.target.value)}
                        />
                        Visa
                    </label>
                    <label>
                        <input
                            type="radio"
                            name="paymentMethod"
                            value="MASTER"
                            checked={paymentMethod === 'MASTER'}
                            onChange={(event) => setPaymentMethod(event.target.value)}
                        />
                        Mastercard
                    </label>
                </fieldset>
                <button className="btn btn--primary btn--lg" type="submit" disabled={processing}>
                    {processing ? 'Processing...' : 'Pay order'}
                </button>
            </form>
        </section>
    );
}