export function Spinner({ size = 16, label }) {
  return (
    <span className="spinner-wrap" role={label ? 'status' : undefined}>
      <span className="spinner" style={{ width: size, height: size }} aria-hidden />
      {label && <span>{label}</span>}
    </span>
  );
}

export function PageLoader({ label = 'Loading…' }) {
  return (
    <div className="page-loader">
      <Spinner size={28} label={label} />
    </div>
  );
}

/**
 * <Button variant="primary|secondary|danger|ghost" loading loadingText="Saving…">Save</Button>
 */
export default function Button({
  variant = 'primary',
  size,
  loading = false,
  loadingText,
  disabled,
  children,
  className = '',
  type = 'button',
  ...rest
}) {
  return (
    <button
      type={type}
      className={`btn btn-${variant} ${size === 'sm' ? 'btn-sm' : ''} ${className}`}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading && <span className="spinner" aria-hidden />}
      <span>{loading && loadingText ? loadingText : children}</span>
    </button>
  );
}
