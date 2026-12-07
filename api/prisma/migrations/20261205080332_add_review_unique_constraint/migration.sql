-- AddUniqueConstraint: one review per user per book
-- The reviews table is empty so this constraint is safe to apply immediately.
CREATE UNIQUE INDEX "reviews_userId_bookId_key" ON "reviews"("userId", "bookId");
