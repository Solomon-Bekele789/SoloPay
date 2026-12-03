export function PaginationBar({ meta, onPageChange }) {
  if (!meta || meta.total === 0) return null

  const currentPage = meta.current_page || 1
  const lastPage = meta.last_page || 1

  return (
    <div style={p.bar}>
      <span style={p.info}>
        Page <strong>{currentPage}</strong> of <strong>{lastPage}</strong> · {meta.total} total record{meta.total !== 1 ? 's' : ''}
      </span>
      {lastPage > 1 && (
        <div style={p.controls}>
          <button
            type="button"
            style={{ ...p.btn, opacity: currentPage <= 1 ? 0.5 : 1 }}
            disabled={currentPage <= 1}
            onClick={() => onPageChange(currentPage - 1)}
          >
            ← Previous
          </button>
          <button
            type="button"
            style={{ ...p.btn, opacity: currentPage >= lastPage ? 0.5 : 1 }}
            disabled={currentPage >= lastPage}
            onClick={() => onPageChange(currentPage + 1)}
          >
            Next →
          </button>
        </div>
      )}
    </div>
  )
}

const p = {
  bar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '12px 16px',
    borderTop: '1px solid #f0f0f0',
    background: '#fafafa',
    flexWrap: 'wrap',
    gap: '10px',
  },
  info: {
    fontSize: '12px',
    color: '#666',
  },
  controls: {
    display: 'flex',
    gap: '8px',
  },
  btn: {
    padding: '6px 12px',
    background: '#fff',
    border: '1px solid #d1d5db',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: '600',
    color: '#1a1a2e',
    cursor: 'pointer',
  },
}
