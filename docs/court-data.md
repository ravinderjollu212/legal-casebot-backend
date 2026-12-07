# Court data provider integration

The independent eCourtsIndia Partner REST API (not the government portal) is an optional, backend-only provider. Documentation: https://ecourtsindia.com/api/docs/ . Verify commercial data-use permissions, pricing, coverage and freshness before production. No scraping or CAPTCHA bypass is used.

## Setup
Use Node.js 20+ and install the backend dependencies. Obtain an API token from the provider and configure `ECOURTSINDIA_API_KEY` in the server environment or local ignored .env file. Never put it in the React application, logs, or Git history.

Run the mocked tests: `node --test test/courtDataClient.test.js`.

## Fetch
`node scripts/court-data.js get <CNR>` retrieves a case record, including provider-supplied hearing history, parties, status, orders metadata and freshness information where available.

`node scripts/court-data.js refresh <CNR>` explicitly requests a paid refresh.
`node scripts/court-data.js status <CNR>` checks that refresh without queueing another. Only fetch after COMPLETED when fresh data is needed. A 404 is not proof a case does not exist. Missing fields are not fabricated; a disposed case may retain an old hearing date. Never treat fetchedAt as the source's update timestamp: inspect data.entityInfo.dateModified and verify with the court when necessary.

The CLI prints potentially confidential case records to the local terminal; do not commit or log its output. Tests use synthetic fixtures, not actual legal records. No live API calls are made by tests. There are no automatic retries or scheduled paid requests.

## Integration boundary
Import createCourtDataClient from services/courtDataClient.js into the future authenticated case-sync service. The existing application does not isolate advocates, so this change deliberately adds no publicly accessible HTTP routes, no frontend token or automatic notifications. Before exposing this to the advocate dashboard, implement authentication, case-level authorization, billing quotas, encrypted persistent storage, freshness-aware change detection and opt-in client communication. No data should be sent to clients solely on the basis of unverified or stale provider results.

Provider access, production credentials and live end-to-end verification remain pending.
