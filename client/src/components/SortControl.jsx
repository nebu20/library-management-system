/**
 * Client-side sort control (stretch requirement).
 *
 * The backend does not expose a sort query parameter, so the current
 * page of results is sorted locally in BookGrid.
 */
export default function SortControl({ value, onChange }) {
  return (
    <select
      className="sort-control"
      aria-label="Sort books"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="default">Default order</option>
      <option value="title">Title A–Z</option>
      <option value="author">Author A–Z</option>
    </select>
  );
}
