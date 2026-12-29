-- Removes only the demo reviews and disables their dedicated demo accounts.
-- Existing customer feedback and accounts are unchanged.
BEGIN;
DELETE FROM "Feedback"
WHERE "id" IN ('roxodeal-demo-platform-review-01', 'roxodeal-demo-platform-review-02', 'roxodeal-demo-platform-review-03', 'roxodeal-demo-platform-review-04', 'roxodeal-demo-platform-review-05', 'roxodeal-demo-platform-review-06')
  AND "userId" IN ('roxodeal-demo-review-buyer-01', 'roxodeal-demo-review-buyer-02', 'roxodeal-demo-review-buyer-03', 'roxodeal-demo-review-buyer-04', 'roxodeal-demo-review-buyer-05', 'roxodeal-demo-review-buyer-06')
  AND "message" LIKE '[Demo sample - not actual customer feedback]%';

UPDATE "User" SET "active" = false
WHERE "id" IN ('roxodeal-demo-review-buyer-01', 'roxodeal-demo-review-buyer-02', 'roxodeal-demo-review-buyer-03', 'roxodeal-demo-review-buyer-04', 'roxodeal-demo-review-buyer-05', 'roxodeal-demo-review-buyer-06')
  AND "email" LIKE 'demo-review-%@example.invalid'
  AND "name" LIKE 'Demo buyer % (sample)';
COMMIT;
