/**
 * Skeleton placeholder shown while books load (stretch requirement).
 * Same dimensions as BookCard for a smooth swap.
 */
export default function SkeletonCard() {
  return (
    <div className="book-card skeleton" aria-hidden="true">
      <div className="skeleton-line genre" />
      <div className="skeleton-line title" />
      <div className="skeleton-line short" />
    </div>
  );
}
