import { Route, Routes } from 'react-router-dom';
import BooksPage from '../pages/BooksPage';
import LoginPage from '../pages/LoginPage';
import RegisterPage from '../pages/RegisterPage';
import CartPage from '../pages/CartPage';
import PaymentPage from '../pages/PaymentPage';
import OrderConfirmationPage from '../pages/OrderConfirmationPage';
import Navbar from './Navbar';
import ProtectedRoute from './ProtectedRoute';

// cartState destructuring for cart management functions and state
export default function AppRoutes({ cartState }) {
    const {
        cart,
        loading,
        error,
        itemCount,
        addItem,
        updateItem,
        removeItem,
        resetCart,
    } = cartState;

    return (
        <>
            <Navbar itemCount={itemCount} />
            <main className="container">
                <Routes>
                    <Route
                        path="/"
                        element={<BooksPage addItem={addItem} cartError={error} />}
                    />
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterPage />} />
                    <Route
                        path="/cart"
                        element={
                            <ProtectedRoute>
                                <CartPage
                                    cart={cart}
                                    loading={loading}
                                    cartError={error}
                                    updateItem={updateItem}
                                    removeItem={removeItem}
                                    resetCart={resetCart}
                                />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/payment"
                        element={
                            <ProtectedRoute>
                                <PaymentPage />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/order-confirmation"
                        element={
                            <ProtectedRoute>
                                <OrderConfirmationPage />
                            </ProtectedRoute>
                        }
                    />
                </Routes>
            </main>
        </>
    );
}
