import { Search } from 'lucide-react';

/**
 * Unified toolbar for search inputs, optional select filters, record counts, and primary actions.
 */
export default function FilterToolbar({
  search = '',
  onSearchChange,
  onSearchSubmit,
  searchPlaceholder = 'Search records...',
  filters = [],
  countLabel,
  leftSlot = null,
  rightSlot = null,
}) {
  const showSearch = typeof onSearchChange === 'function';

  const searchControl = showSearch ? (
    onSearchSubmit ? (
      <form
        className="search-box"
        onSubmit={(e) => {
          e.preventDefault();
          onSearchSubmit(search);
        }}
      >
        <Search size={15} />
        <input
          type="search"
          className="form-control"
          placeholder={searchPlaceholder}
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
        />
      </form>
    ) : (
      <div className="search-box">
        <Search size={15} />
        <input
          type="search"
          className="form-control"
          placeholder={searchPlaceholder}
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
        />
      </div>
    )
  ) : null;

  return (
    <div className="toolbar">
      <div className="toolbar-group">
        {leftSlot}
        {filters.map((filter) => (
          <select
            key={filter.id}
            className="form-control"
            style={{ width: filter.width || 175 }}
            aria-label={filter.label || filter.id}
            value={filter.value}
            onChange={(e) => filter.onChange(e.target.value)}
          >
            {filter.options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        ))}
        {searchControl}
      </div>

      {(countLabel || rightSlot) && (
        <div className="toolbar-group">
          {countLabel && <span className="form-hint">{countLabel}</span>}
          {rightSlot}
        </div>
      )}
    </div>
  );
}
