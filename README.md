# Bookstore UI

This is the React frontend for a small online bookstore. It was built as a three-day project challenge, with the main focus on getting the customer journey working end to end: browsing books, creating an account, signing in, managing a cart, and placing an order.

The UI talks to a separate Bookstore REST API. It does not include the backend or a database.

## What the application can do

- Browse the book catalogue.
- View book prices and stock availability.
- Move through a paginated catalogue and choose how many books to show per page (10, 20, 50, or 100). The default is 20.
- Register and log in.
- Add books to the cart, change quantities, and remove items.
- See the cart subtotal before checkout.
- Create an order and proceed to payment.
- Choose Visa or Mastercard for the payment request. Visa is selected by default.
- View an order confirmation after a successful payment.
- Restrict cart, payment, and order-confirmation pages to signed-in users.

The frontend also handles loading, empty, and error states so that API failures and empty results are visible instead of leaving the page blank.

## Tech stack

- React 19
- React Router
- Vite
- Axios
- Vitest
- React Testing Library
- ESLint

## Requirements

- Node.js 20.19+ or 22.12+
- npm
- A running instance of the Bookstore backend API for end-to-end use

Check the installed versions:

```bash
node --version
npm --version
```

## Getting started

From the project directory, install the dependencies:

```bash
npm install
```

Create a local environment file from the example:

**Windows PowerShell**

```powershell
Copy-Item .env.example .env
```

**macOS / Linux**

```bash
cp .env.example .env
```

Set the backend base URL in `.env`:

```dotenv
VITE_API_BASE_URL=http://localhost:8181/api/v1
```

The application uses this URL by default if the variable is not set. Change it if your backend is running on another host or port. Restart Vite after changing environment variables.

Start the frontend:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

The backend must be available for catalogue, registration, login, cart, order, and payment operations. The frontend does not provide a mock backend.

## API integration

The Axios client is configured in `src/api/httpClient.js`. It:

- Uses `VITE_API_BASE_URL` as its base URL.
- Adds the stored bearer token to requests when one is available.
- Converts API error responses into messages that can be shown by the pages.
- Clears the locally stored login details when the API responds with HTTP 401.

The API functions are grouped in `src/api/services.js`:

| Area | Endpoint | Purpose |
| --- | --- | --- |
| Books | `GET /books` | Fetch a page of books, sorted by title |
| Authentication | `POST /auth/login` | Sign in |
| Authentication | `POST /auth/register` | Create an account |
| Cart | `GET /cart` | Load the current user's cart |
| Cart | `POST /cart/items` | Add a book to the cart |
| Cart | `PUT /cart/items/{bookId}` | Change an item's quantity |
| Cart | `DELETE /cart/items/{bookId}` | Remove an item |
| Orders | `POST /orders` | Create an order |
| Payments | `POST /orders/{orderId}/pay` | Submit a payment request |

The checkout request sends an `Idempotency-Key` header. The payment request sends the selected payment method as a query parameter.

The service layer accepts either a direct API response or an envelope containing `success`, `message`, and `data`. For the envelope format, a failed `success` value is treated as an error.

These routes and response expectations describe what this frontend currently calls. Make sure the backend implements the same contract.

## Running tests and checks

Run the test suite once:

```bash
npm test -- --run
```

Run tests in watch mode:

```bash
npm test
```

Run ESLint:

```bash
npm run lint
```

Create a production build:

```bash
npm run build
```

The tests use Vitest and React Testing Library. API-facing behavior is tested with mocked requests, so a running backend should not be needed for the frontend test suite.

## Project structure

src/
  api/
    httpClient.js       Axios setup, bearer token, and API error handling
    services.js         Book, authentication, cart, order, and payment calls
  components/
    AppRoutes.jsx       Application routes
    BookCard.jsx        Book catalogue item
    CartItemRow.jsx     Cart table row
    Navbar.jsx          Main navigation
    PageState.jsx       Loading and empty states
    ProtectedRoute.jsx  Signed-in route guard
  context/
    AuthContext.jsx     Authentication state and actions
  hooks/
    useCartState.js     Cart state and API operations
  pages/
    BooksPage.jsx
    LoginPage.jsx
    RegisterPage.jsx
    CartPage.jsx
    PaymentPage.jsx
    OrderConfirmationPage.jsx
  test/                 Vitest and React Testing Library tests
  utils/
    format.js           INR currency formatting
  App.jsx
  index.css
  main.jsx


## Notes

- Login details are stored in browser `localStorage`; the token is sent as a bearer token on API requests.
- The payment screen sends a payment request to the backend. It is not a card processor integration and does not collect real card details.
- Order and payment information is passed between the checkout screens using React Router navigation state. Opening the confirmation URL directly without that state sends the user back to the catalogue.
- Keep `.env` local. Do not commit real credentials, tokens, or environment-specific secrets.
