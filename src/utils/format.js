const currencyFormatter = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
});

export function formatCurrency(value) {
    return currencyFormatter.format(Number(value ?? 0));
}