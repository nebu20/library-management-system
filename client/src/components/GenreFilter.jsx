/**
 * Genre dropdown filter.
 *
 * `value` is '' for "all genres"; a numeric genre id otherwise.
 * The parent (HomePage) owns the state.
 */
export default function GenreFilter({ genres, value, onChange }) {
  return (
    <select
      className="genre-filter"
      aria-label="Filter by genre"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">All genres</option>
      {genres.map((g) => (
        <option key={g.id} value={g.id}>
          {g.name} ({g._count?.books ?? 0})
        </option>
      ))}
    </select>
  );
}
