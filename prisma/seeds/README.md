# Optional demo feedback

`demo-feedback.sql` creates six positive sample marketplace reviews and six dedicated demo buyer records. Every review and reviewer name clearly identifies the content as fictional demo data. The reviews appear in the existing homepage highlights and public reviews page. They are not genuine customer testimonials.

The existing application stores private feedback as `FEEDBACK` and public reviews as `REVIEW`. This seed uses `REVIEW` with `targetKey = 'marketplace'`, which the homepage requires. The schema already exists in migration `20261015000000_buyer_requests_feedback`; no new schema migration is necessary.

From the backend directory, against your development/staging database:

```sh
npm run db:migrate
npx prisma db execute --file prisma/seeds/demo-feedback.sql --schema prisma/schema.prisma
```

The seed is optional and is not included in automatic production migrations. Review IDs are fixed, so repeating it does not add duplicate reviews. It uses dedicated demo accounts with reserved `.invalid` email addresses, non-dialable phone placeholders, unverified email/phone status, and a password hash generated from a discarded random secret. It does not attach reviews to real buyers.

Public review responses may be cached for up to 60 seconds. Allow that time before checking the homepage.

To remove these samples and disable their demo accounts:

```sh
npx prisma db execute --file prisma/seeds/remove-demo-feedback.sql --schema prisma/schema.prisma
```

No database was modified while preparing these files. For production customer testimonials, import actual customer-provided comments with the correct attribution instead of these samples.
