import { formatCurrency } from '../utils/format';

export default function CartItemRow({ item, onQuantityChange, onRemove, disabled }) {
    return (
        <tr>
            <td>
                <strong>{item.title}</strong>
                <div className="muted">by {item.author}</div>
            </td>
            <td>{formatCurrency(item.unitPrice)}</td>
            <td>
                <div className="qty">
                    <button
                        type="button"
                        className="btn btn--plusminus"
                        onClick={() => onQuantityChange(item.bookId, item.quantity - 1)}
                        disabled={item.quantity <= 1 || disabled}
                        aria-label={`Decrease quantity of ${item.title}`}
                    >
                        -
                    </button>
                    <span>{item.quantity}</span>
                    <button
                        type="button"
                        className="btn btn--plusminus"
                        onClick={() => onQuantityChange(item.bookId, item.quantity + 1)}
                        disabled={disabled}
                        aria-label={`Increase quantity of ${item.title}`}
                    >
                        +
                    </button>
                </div>
            </td>
            <td>{formatCurrency(item.lineTotal)}</td>
            <td>
                <button
                    type="button"
                    className="btn btn--danger"
                    onClick={() => onRemove(item.bookId)}
                    disabled={disabled}
                    aria-label={`Remove ${item.title} from cart`}
                >
                    Remove
                </button>
            </td>
        </tr>
    );
}
