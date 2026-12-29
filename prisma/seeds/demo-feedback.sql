-- OPTIONAL DEMO DATA ONLY. This is not a schema migration and is not run by migrate deploy.
-- All visible review text and reviewer names disclose that these are fictional samples.
-- No real customer accounts are used. Emails use the reserved .invalid domain;
-- phones are deliberately non-dialable. Password hashes derive from a discarded random secret.
-- Run manually on a development/staging database after applying schema migrations.
BEGIN;

INSERT INTO "User" ("id", "email", "phone", "passwordHash", "name", "role", "active", "emailVerified", "phoneVerified")
VALUES
('roxodeal-demo-review-buyer-01', 'demo-review-01@example.invalid', 'demo-review-phone-01', '$argon2id$v=19$m=65536,t=3,p=4$GDE+exCNxx84NP9wldzIjA$N5YUXaX8s8VHRjd/u11r8izC1/XX1/rlj9IE1zPWfrM', 'Demo buyer 01 (sample)', 'BUYER', true, false, false),
('roxodeal-demo-review-buyer-02', 'demo-review-02@example.invalid', 'demo-review-phone-02', '$argon2id$v=19$m=65536,t=3,p=4$GDE+exCNxx84NP9wldzIjA$N5YUXaX8s8VHRjd/u11r8izC1/XX1/rlj9IE1zPWfrM', 'Demo buyer 02 (sample)', 'BUYER', true, false, false),
('roxodeal-demo-review-buyer-03', 'demo-review-03@example.invalid', 'demo-review-phone-03', '$argon2id$v=19$m=65536,t=3,p=4$GDE+exCNxx84NP9wldzIjA$N5YUXaX8s8VHRjd/u11r8izC1/XX1/rlj9IE1zPWfrM', 'Demo buyer 03 (sample)', 'BUYER', true, false, false),
('roxodeal-demo-review-buyer-04', 'demo-review-04@example.invalid', 'demo-review-phone-04', '$argon2id$v=19$m=65536,t=3,p=4$GDE+exCNxx84NP9wldzIjA$N5YUXaX8s8VHRjd/u11r8izC1/XX1/rlj9IE1zPWfrM', 'Demo buyer 04 (sample)', 'BUYER', true, false, false),
('roxodeal-demo-review-buyer-05', 'demo-review-05@example.invalid', 'demo-review-phone-05', '$argon2id$v=19$m=65536,t=3,p=4$GDE+exCNxx84NP9wldzIjA$N5YUXaX8s8VHRjd/u11r8izC1/XX1/rlj9IE1zPWfrM', 'Demo buyer 05 (sample)', 'BUYER', true, false, false),
('roxodeal-demo-review-buyer-06', 'demo-review-06@example.invalid', 'demo-review-phone-06', '$argon2id$v=19$m=65536,t=3,p=4$GDE+exCNxx84NP9wldzIjA$N5YUXaX8s8VHRjd/u11r8izC1/XX1/rlj9IE1zPWfrM', 'Demo buyer 06 (sample)', 'BUYER', true, false, false)
ON CONFLICT ("id") DO NOTHING;

-- Prevent review attribution to unrelated records if a reserved demo ID is occupied.
DO $$
BEGIN
  IF (SELECT count(*) FROM "User"
      WHERE "id" IN ('roxodeal-demo-review-buyer-01', 'roxodeal-demo-review-buyer-02', 'roxodeal-demo-review-buyer-03', 'roxodeal-demo-review-buyer-04', 'roxodeal-demo-review-buyer-05', 'roxodeal-demo-review-buyer-06')
        AND "email" LIKE 'demo-review-%@example.invalid'
        AND "name" LIKE 'Demo buyer % (sample)'
        AND "role" = 'BUYER') <> 6 THEN
    RAISE EXCEPTION 'Demo buyer IDs are occupied by unrelated accounts; seed cancelled.';
  END IF;
END $$;

INSERT INTO "Feedback" ("id", "userId", "kind", "message", "rating", "targetKey", "createdAt", "updatedAt")
VALUES
('roxodeal-demo-platform-review-01', 'roxodeal-demo-review-buyer-01', 'REVIEW', '[Demo sample - not actual customer feedback] Clear product categories make it easy to explore wholesale options and find relevant suppliers.', 5, 'marketplace', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('roxodeal-demo-platform-review-02', 'roxodeal-demo-review-buyer-02', 'REVIEW', '[Demo sample - not actual customer feedback] Supplier profiles bring business details and product catalogues together in one convenient place.', 5, 'marketplace', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('roxodeal-demo-platform-review-03', 'roxodeal-demo-review-buyer-03', 'REVIEW', '[Demo sample - not actual customer feedback] The product galleries make it easier to compare designs and review items before sending an enquiry.', 5, 'marketplace', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('roxodeal-demo-platform-review-04', 'roxodeal-demo-review-buyer-04', 'REVIEW', '[Demo sample - not actual customer feedback] The buying requirement form provides a straightforward way to describe quantities and sourcing needs.', 4, 'marketplace', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('roxodeal-demo-platform-review-05', 'roxodeal-demo-review-buyer-05', 'REVIEW', '[Demo sample - not actual customer feedback] Price and minimum order details are presented clearly, which helps with initial sourcing decisions.', 5, 'marketplace', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('roxodeal-demo-platform-review-06', 'roxodeal-demo-review-buyer-06', 'REVIEW', '[Demo sample - not actual customer feedback] Best deals is a useful starting point for exploring lower-priced products across the marketplace.', 5, 'marketplace', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;

COMMIT;
