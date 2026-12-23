export function LoadingState({ children, className }) {
    return <p className={className} role="status">{children}</p>;
}

export function EmptyState({ children }) {
    return <p className="state">{children}</p>;
}
