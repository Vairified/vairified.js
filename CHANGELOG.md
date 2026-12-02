# Changelog

All notable changes to the Vairified TypeScript SDK are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.10.0] - 2026-12-02

### Added

- **`client.referrals.attribute` can name the ambassador by member id.** Pass `ambassadorMemberId` (the numeric member id `referrals.get` reports) instead of `referralCode`. Give exactly one of the two; the SDK refuses both or neither with a `ValidationError` before sending. The ambassador must still hold a current ambassador or VAIR Pro certification, and every other rule is unchanged: new accounts only (`registrationPublishedAt` is still required), first touch wins, safe to retry.

  ```ts
  await client.referrals.attribute({
    ambassadorMemberId: 4873001,
    registrationPublishedAt: '2026-10-20',
    memberIds: [4873327, 4873328],
  });
  ```

- `AttributeInput`, the request type for `referrals.attribute`, is now exported.

### Changed

- **A request whose `memberIds` includes the ambassador being credited is refused** by the server with a 400 (`ValidationError`), on either identifier, and nothing in that request is written. Drop the ambassador's own id and resubmit.

## [0.9.0] - 2026-10-25

### Added

- **`client.events` — the event catalogue, and your own listings in Vairified's events directory** ([Vairified#1320]). Six methods, one per Partner API route:

  | Method | Route | Returns |
  |---|---|---|
  | `events.list(options?)` | `GET /partner/events` | `EventsPage` (`events`, `total`) |
  | `events.get(eventId)` | `GET /partner/event/:eventId` | `PartnerEvent` |
  | `events.members(eventId)` | `GET /partner/event/:eventId/members` | `EventMembersResult` |
  | `events.submit(submission)` | `POST /partner/events` | `SubmittedEvent` (`partnerEventId`, `eventId`, `created`) |
  | `events.withdraw(partnerEventId)` | `DELETE /partner/events/:partnerEventId` | `WithdrawnEvent` (`partnerEventId`, `eventId`, `withdrawn`) |
  | `events.setMembers(partnerEventId, memberIds)` | `PUT /partner/events/:partnerEventId/members` | `EventRosterResult` (`partnerEventId`, `eventId`, `added`, `confirmed`, `unchanged`, `removed`, `refused`) |

  ```ts
  const listing = await client.events.submit({
    partnerEventId: 'autumn-doubles-avon',
    sportCode: 'pickleball',
    name: 'Autumn Doubles - Avon',
    type: 'TOURNAMENT',
    registrationUrl: 'https://example.com/register/autumn-doubles',
    startDate: '2026-11-14T09:00:00-05:00',
    endDate: '2026-11-15T17:00:00-05:00',
  });

  const mine = await client.events.list({ mine: true });

  const synced = await client.events.setMembers('autumn-doubles-avon', [4873327, 4873330]);
  ```

  - **`list()` takes every filter the API does:** `mine`, `type`, `dateFrom`, `dateTo`, `lat`, `lng`, `radiusMiles` (at most 250), `limit` (1 to 100) and `offset`. `lat`, `lng` and `radiusMiles` go together.
  - **`mine: true` returns only the listings your app submitted**, for reconciling your catalogue. A key holding only `key:event:submit` can use it without `key:event:read`. A listing you withdrew is not returned; one Vairified took down is, with `removed: true`, because re-sending it is refused.
  - **Re-submitting is how you edit.** The same `partnerEventId` updates the same listing and keeps its Vairified event number. Leaving a field out keeps its current value; sending `null` clears it. `withdraw()` is reversible (submit again to restore) and idempotent (`withdrawn: false` when it was already out).
  - **Dates must carry their time zone** — `Z` or an offset such as `-05:00` — on a submission and on the `dateFrom`/`dateTo` filters. The SDK refuses a date without one with a `ValidationError` before the request is sent.
  - **`startDate` and `endDate` are both required on a submission**, and neither can be cleared (`PartnerEventSubmission.endDate` is `string`, no longer optional or nullable). A listing sent without an end date is refused by the API (400, a `ValidationError`) with a message saying the end date is required. An event whose end has passed can no longer be submitted or updated.
  - **`setMembers()` sends your WHOLE confirmed list for one listing**, by member number. A member confirmed before and missing now is cancelled; an empty list clears the roster; the same list again changes nothing; at most 2000 numbers. Members who signed up on Vairified and are waiting for you are confirmed when the list includes them. Anyone your app may not list comes back in `refused` as an `EventRosterRefusal` (`memberId`, `reason`, `message`), with `reason` one of `UNKNOWN_MEMBER`, `NOT_CONNECTED` or `DISCONNECTED` (an open set, typed `EventRosterRefusalReason`); everyone else is still applied. A withdrawn or cancelled listing is a `VairifiedError` with `statusCode` 409.
  - **The roster read shows sign-ups on your own listings.** `EventMember` gains `source` (`PARTNER_LIST`, `VAIR_SIGNUP` or `STAFF_ADD`; type `EventMemberSource`) and `lapsed`, both `null` on anyone else's event; `enrollmentStatus` `PENDING` on your own listing means the member is waiting for you. `firstName`, `lastName`, `isVairified` and `isVairPlus` are now `null` (rather than always present) for a member who never connected your app or who disconnected it, who comes back as member number and status only.
  - **`event.registration` webhook**, reached through `isEventRegistrationEvent()` and typed `EventRegistrationEventWire` / `EventRegistrationEventDataWire`: a player signed up for (`action: 'signed_up'`) or a pending sign-up was cancelled on (`'cancelled'`) one of your listings on Vairified, by the `player` or by `staff`. It carries the listing's `eventId` (a number, not the envelope's id) and `partnerEventId`, the `memberId`, `changedAt`, and the member's profile and `rating` only when the member is connected to your app, your app is TRUSTED, or the member is a placeholder your app created. Verified like every other event, with nothing validated beyond the envelope.
  - **New OAuth scope `user:event:register`** in `OAuthScope` and `SCOPES`. Like every member scope, a member grants it by connecting your app; listing a player needs the connection, not this scope in your Connect link.
  - **`maxSpots` and `maxTeams` are integers from 1 to 100,000.** The API enforces this and every other field limit; apart from the date-zone check, the SDK sends the submission as given.
  - **New model fields:** `PartnerEvent.location` (`EventLocation`, including `country` and `null` — never `0` — coordinates when un-geocoded), `winScore`, `winBy`, `createdBy` (`get` only), and, on your own listings only, `partnerEventId`, `removed`, `logoUrl` (Vairified's stored copy, `null` until stored), `logoSourceUrl` (the URL you sent), `extras` and the other fields you submitted. On anyone else's event those are `null`.
  - **Errors use the existing types:** a refused field is a `ValidationError` (400) with the API's messages on `err.response`; an unknown event or listing is a `NotFoundError`; a missing scope, a key with no partner app, or re-sending a listing Vairified removed is a `VairifiedError` with `statusCode` 403; a concurrent-write conflict on `submit` is a `VairifiedError` with `statusCode` 409 (send it again).

### Changed

- **A member's connection to your app is all or nothing** ([Vairified#1320]). While connected, your app holds every member scope, whatever your Connect link asked for; the `scope` you send is still checked but no longer narrows what the member grants, and the only way to take anything back is to disconnect. Docs only: every scope type, constant and helper is unchanged.
  - **`member.status` always carries `sports`.** `MemberStatusEventDataWire.sports` stays optional in the type so that a delivery queued before the change still verifies.
  - **`ratingDataWithheld` is no longer sent for a connected member.** A `rating.updated` webhook for a connected member always carries its ratings. The field and its type stay: it can still appear in your delivery log on a delivery abandoned after the member disconnected, and on a legacy pre-Connect subscription.

[Vairified#1320]: https://github.com/Vairified/Vairified/issues/1320

## [0.8.0] - 2026-09-24

### Added

- **`verifyWebhook()` — verify a webhook delivery and get it back typed** ([Vairified#1275]). Until now a partner receiving webhooks had to implement the signature scheme themselves from prose, and then hand-write the event shapes. Both are now in the package:

  ```ts
  import { verifyWebhook, isMemberStatusEvent, WebhookSignatureError } from 'vairified';

  try {
    const event = await verifyWebhook(rawBody, signatureHeader, process.env.VAIR_WEBHOOK_SECRET);

    if (isMemberStatusEvent(event)) {
      console.log(event.data.memberId, event.data.isVairPlus);
    }
  } catch (err) {
    if (err instanceof WebhookSignatureError) {
      // err.reason: 'signature_mismatch' | 'timestamp_out_of_tolerance' | ...
    }
  }
  ```

  - **Takes no client and no API key.** A webhook receiver is an inbound HTTP handler — it often never calls the Partner API at all, and should not have to construct a client to check a signature.
  - **It is `async`, so `await` it.** Verification uses Web Crypto, which has no synchronous HMAC. The function never returns a boolean, precisely so a forgotten `await` cannot be read as "valid".
  - **Zero Node builtins.** No `node:crypto` import anywhere, so the package still runs unchanged on Workers, Deno, Bun and React Native.
  - **Pass several secrets during a rotation.** `secret` accepts an array. Deliveries queued before you rotated were signed with the old secret and keep arriving for hours, so a verifier that knows only the new one silently discards them.
  - The timestamp window is applied in **both** directions — a delivery dated too far in the future is refused exactly as a stale one is.
  - Every refusal is a `WebhookSignatureError` carrying a `reason`; the message contains neither the secret nor either digest.

- **Typed models and type guards for all four webhook event types** ([Vairified#1275]) — `member.status`, `rating.updated`, `connection.revoked` and `event.created`, reached through `isMemberStatusEvent()`, `isRatingUpdatedEvent()`, `isConnectionRevokedEvent()` and `isEventCreatedEvent()`.

  - **An event type this package does not know verifies successfully and is handed over as-is.** New event types are added on the API's schedule, not this package's; refusing one would break a live receiver over a change that is not a break.
  - The same applies to **unfamiliar values** inside a known event — a new `reason` on `connection.revoked`, a new certification status — which are passed through rather than rejected.
  - Only the fields a partner gates access on are checked for presence and type: `event`, `eventId` and `timestamp` on every event, `memberId`/`isVairPlus`/`isAmbassador` on `member.status`, and `memberId`/`sequence` on `rating.updated`. Everything else arrives exactly as sent. A refused delivery is retried and then **dropped**, so the member's status stops updating at that partner entirely — an unexpected informational field is not worth that.

- **`isNewerSequence()`, `compareSequence()` and `dedupeKey()` — the ordering and deduplication the docs used to only describe** ([Vairified#1275]).

  ```ts
  if (isRatingUpdatedEvent(event)) {
    const last = await store.get(event.data.memberId);
    if (last && !isNewerSequence(event.data.sequence, last)) return; // stale, skip it
  }
  ```

  - `sequence` is an **unpadded decimal string**, so the obvious implementation compares strings — and `'10000000' > '9999999'` is `false`. A receiver following the written instruction would discard every later delivery for that member from the first power-of-ten crossing onward, permanently and with no error. These helpers compare as integers.
  - **`dedupeKey()` returns the id from the signed body**, not from the `X-Vairified-Event-Id` header. That header is outside the signature, so a replayed delivery can carry a fresh value and header-based deduplication admits it every time. Delivery is at-least-once, so deduplication is yours to do.

### Changed

- The `RatingUpdate` docstring no longer describes the `rating.updated` **webhook** payload. It models the **polling** result of `client.members.ratingUpdates()`; the webhook has carried a multi-sport snapshot since [Vairified#899]. Nothing about the class changed — the description was wrong, and it was wrong in the direction that makes people reach for the wrong type.

[Vairified#1275]: https://github.com/Vairified/Vairified/issues/1275
[Vairified#899]: https://github.com/Vairified/Vairified/issues/899

## [0.7.0] - 2026-09-11

### Added

- **`member.status.isVairPlus` — whether a member currently holds a paid VAIR+ membership** ([Vairified#1236]). A partner whose events require VAIR+ — NCPA, whose tournaments do — can check entitlement at lookup time instead of keeping its own record of who paid:

  ```ts
  const member = await client.members.get(4873327);

  if (!member.status.isVairPlus) {
    // Not entitled: never bought, or the membership has ended.
  }
  ```

  - `false` covers both "never bought" and "bought once, no longer active".
  - It is also **`false` during the automatic 30-day trial** every new VAIR account receives. A trial is not a paid membership, and treating it as one would admit every brand-new signup.
  - **Not** the per-sport `isVairPro` / `isRater` on each `member.sport` entry — that is the VAIR **Pro** certified-rater programme, a different product whose name differs by two characters.
  - The field is **required, not optional**, so that `if (!member.status.isVairPlus)` cannot have an absent field read as "not a member". This release therefore requires the Partner API deployment that added it.

[Vairified#1236]: https://github.com/Vairified/Vairified/issues/1236

## [0.6.0] - 2026-08-25

### Added

- **`matches.tournamentImport()` now tells you which players it created** ([Vairified#1134]). An import previously reported only a count of ghost players, so a partner could cause 32 accounts to exist and address none of them — and therefore still could not submit scores for a field containing anyone new. The result now carries their member ids:

  ```ts
  const result = await client.matches.tournamentImport({
    sport: 'pickleball',
    tournamentName: 'Spring Classic',
    ghostMembers: [{ firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com' }],
    matches: [...],
  });

  for (const ghost of result.createdGhostMembers) {
    console.log(ghost.ref, '->', ghost.memberId); // ada@example.com -> 900001
  }
  ```

  - `ref` is the email or phone **you** supplied in `ghostMembers[]`, echoed back so results map onto your own records without a second lookup.
  - **Created only.** Entries matched to a player who already existed are deliberately absent — resolving an existing email to a member requires the `key:player:lookup` scope and `members.getByEmail()`, and this endpoint is not a way around that.
  - Empty on a dry-run, which creates nothing, and empty against an older API build that does not send the field.

- **`Member.memberSince` — the date an account was created** ([Vairified#1132]). Apply a new-accounts-only referral rule, crediting an ambassador only for accounts created because of their event:

  ```ts
  const result = await client.members.getByEmail(['ada@example.com']);
  const member = result.matched[0]?.sole;
  console.log(member?.memberSince); // '2026-08-14'
  ```

  - A **date**, not a timestamp — the question it answers is "did this account pre-date my event?", and a timestamp invites tighter heuristics than that rule intends.
  - Present on `members.get()`, `members.getBulk()` and `members.getByEmail()`. **`null` on `members.search()`**, which is discovery — account age is not a property you can browse strangers by.

- **`client.referrals` — a new sub-resource for ambassador referral credit** ([Vairified#1130], [Vairified#1131]). Both halves of reconciling an event's attribution.

  `referrals.get()` reports who currently earns credit, which is what lets you tell "already credited to my own event host" from "credited to a different ambassador":

  ```ts
  const result = await client.referrals.get([4873327, 4873328]);

  for (const a of result.claimable) console.log(a.memberId, 'has no credit yet');
  if (result.get(4873327)?.heldBySomeoneOtherThan(myHostId)) {
    // a person should look before claiming this
  }
  ```

  `POST /ambassador/track` could not answer that — it reports that credit exists without saying whose.

  `referrals.attribute()` credits an ambassador for up to 500 players in one authenticated call, replacing a public endpoint capped at five requests a minute:

  ```ts
  const result = await client.referrals.attribute({
    referralCode: 'hillhurst-open',
    registrationPublishedAt: '2026-08-01',
    memberIds: [4873327, 4873328],
  });

  console.log(result.attributed, 'newly credited');
  console.log('need a human:', result.alreadyAttributed);
  console.log('too old to credit:', result.predatedEvent);
  ```

  - `registrationPublishedAt` is the date your event's registration page was **first published**. Accounts created before it did not come from the event and are rejected with `account_predates_event`. VAIR applies that rule itself, so every partner is held to the same one — and because VAIR holds no record of your registration pages, the date you send is recorded for audit. Send the real one.
  - Every member id gets **its own outcome** — `attributed`, `already_attributed`, `account_predates_event` or `not_found`.
  - **Safe to retry.** Attribution is one-per-player forever, enforced by a database constraint, so a resubmitted player returns `already_attributed` and nothing changes.
  - Each method needs its own per-partner permission: `key:referral:read` and `key:referral:write`. Neither is implied by a general read, write or admin key.

  New exported models: `MemberAttribution`, `MembersAttributionResult`, `AttributionResult`.

[Vairified#1130]: https://github.com/Vairified/Vairified/issues/1130
[Vairified#1131]: https://github.com/Vairified/Vairified/issues/1131
[Vairified#1132]: https://github.com/Vairified/Vairified/issues/1132
[Vairified#1134]: https://github.com/Vairified/Vairified/issues/1134

## [0.5.0] - 2026-08-02

### Added

- **`members.getByEmail()` — resolve members by exact email address** ([Vairified#995]). Link your users to their VAIR identity when you hold their email but not their member ID, instead of waiting for each player to complete SSO:

  ```ts
  const result = await client.members.getByEmail(['ada@example.com', 'nobody@example.com']);

  for (const match of result.matched) {
    const member = match.sole; // null when the address is ambiguous
    if (member) console.log(match.email, '->', member.memberId);
  }
  console.log('no VAIR account found for:', result.notFound);
  ```

  - **Requires the new `key:player:lookup` scope**, granted per partner on approval. Holding `key:player:search` (or `key:read`, or `key:admin`) does **not** imply it — ask VAIR to enable it for your app.
  - Matching is **exact and case-insensitive**. There is deliberately no partial, prefix or fuzzy matching.
  - Maximum **100** addresses per call; the SDK rejects an oversized or empty list, and any address containing a comma, before making the request.
  - **Every address you supply comes back** in either `matched` or `notFound` — read `notFound` directly rather than diffing your input against the results.
  - `matched[].members` is an **array**: an email is not a unique key in VAIR, so one address can resolve to more than one member. Use `.sole` (returns `null` when ambiguous) or check `.isAmbiguous` rather than assuming `members[0]`.
  - A `notFound` address is **not** proof the person has no VAIR account — unclaimed imported records are deliberately excluded from this lookup.

- New response models `MembersByEmailResult` and `MemberEmailMatch` (both frozen, like every other model). `MembersByEmailResult.get(email)` looks an address up case-insensitively; `.allResolved` and `.memberCount` are convenience accessors. New wire types `MembersByEmailResultWire` and `PartnerMemberEmailMatchWire`.

[Vairified#995]: https://github.com/Vairified/Vairified/issues/995

## [0.4.0] - 2026-07-02

### Breaking Changes

- Per-sport VAIRification & VAIR-Pro status (Vairified#783). `isVairified`, `isRater`, `isVairPro`, and `isVairProStatus` moved off the member `status` object onto each per-sport entry — read them via `member.sport.get(code)` (e.g. `member.sport.get('pickleball')?.isVairified`). The member `status` object now carries only the genuinely global flags: `isWheelchair`, `isAmbassador`, `isConnected`. This mirrors the backend: a player can be VAIRified / a VAIR Pro in one sport but not another.

### Added

- `SportRating.isVairified`, `.isRater`, `.isVairPro`, `.isVairProStatus` (type `VairProStatus = 'PENDING' | 'ACTIVE' | null`), exposed on every `member.sport` entry.
- **React Native / Hermes hardening** (still zero runtime dependencies). `generateState()` feature-detects `crypto.getRandomValues` and now encodes its base64 in pure JS (no `btoa` dependency); when Web Crypto is absent it throws a descriptive error pointing at `react-native-get-random-values` instead of a bare `ReferenceError`. The `VAIRIFIED_API_KEY` / `VAIRIFIED_ENV` fallbacks read `process.env` defensively, so a missing `process` global no longer risks a crash. New README "React Native" section documents the required polyfills (`react-native-get-random-values`, `react-native-url-polyfill`), passing `apiKey`/`env` explicitly, and keeping the secret `X-API-Key` off the device by running the OAuth code exchange on the partner backend.

## [0.3.2] - 2026-07-15

### Fixed

- **OAuth + member requests now match the deployed Partner API.** Earlier versions sent the wrong wire and could not complete the flow against `api-*.vairified.com` without hand-patching ([#844]):
  - `oauth.authorize()`, `oauth.exchangeToken()`, `oauth.refresh()`, and `oauth.revoke()` now send snake_case bodies (`redirect_uri`, `refresh_token`, `player_id`), space-delimited `scope` (RFC 6749 §3.3), and the required `grant_type` (`authorization_code` / `refresh_token`).
  - Token responses are read from the API's snake_case fields (`access_token`, `refresh_token`, `expires_in`, `player_id`, space-delimited `scope`), falling back to the deprecated `scopes` array.
  - `oauth.authorize()` reads the API's `authorization_url` field.
  - `members.get()` looks the player up by the `memberId` query parameter (was `id`, which returned 404).

### Added

- `getAuthorizationUrl()` accepts an optional `clientId` (your `PartnerApp` slug) and emits it as `client_id` — required by the browser `GET /partner/oauth/authorize` endpoint. Scopes in the built URL are now space-delimited.

[#844]: https://github.com/Vairified/Vairified/issues/844

## [0.3.1] - 2026-04-14

### Changed

- Removed `key:dry-run` scope — `dryRun` is now a request-body-only toggle. Any key with `key:match:submit` can dry-run; no special scope needed.

### Fixed

- Recreational rating abbreviation: unverified players now correctly show `R` instead of `Rv` in partner API responses.
- Numeric member ID strings in compressed match `teams` arrays are no longer coerced to integers by the backend.

## [0.3.0] - 2026-04-12

### Breaking Changes

- All 6 OAuth scope strings now carry the `user:` prefix (`profile:read` → `user:profile:read`, etc.) to match the backend scope-namespace split.

### Added

- `members.getBulk(ids, options?)` — fetch up to 100 members by ID in one call (`GET /partner/members`).
- `matches.tournamentImport(body)` — import tournament results with automatic player matching and ghost creation (`POST /partner/tournament-import`).
- `webhooks.deliveries(options?)` — inspect recent webhook delivery attempts (`GET /partner/webhook-deliveries`).
- New `WebhooksResource` sub-resource accessible via `client.webhooks`.
- New models: `TournamentImportResult`, `WebhookDelivery`, `WebhookDeliveriesResult`.

## [0.2.0] - 2026-04-10

### Breaking Changes

- **Complete SDK rewrite** to match the multi-sport Partner API v1 shape. Flat
  single-sport fields like `member.rating` and `member.ratingSplits.gender` are gone —
  rating data now lives under `member.sport` as a dict-like `MemberSportMap` keyed by
  sport code. Use `member.ratingFor('pickleball')` for the primary rating and
  `member.split('overall-open')` to access specific brackets.
- Client operations are now organized as sub-resources that mirror the REST layout:
  `client.members.get/search/find/ratingUpdates`, `client.matches.submit/testWebhook`,
  `client.oauth.authorize/exchangeToken/refresh/revoke`, and
  `client.leaderboard.list/rank/categories`. Flat methods like `client.getMember()`,
  `client.search()`, and `client.submitMatch()` have been removed.
- `Match` now takes `teams: string[][]` and `games: GameInput[]` instead of
  `team1`/`team2` and per-game score tuples. This natively supports n-team × n-game
  matches (singles, doubles, round-robin, best-of-N) through a single shape. Match
  submission goes through a new `MatchBatch` wrapper that carries shared defaults
  (`sport`, `winScore`, `winBy`, `bracket`, `event`, `matchDate`) for every match in
  the batch.
- The flat top-level `member.isVairified`, `member.isWheelchair`, etc. booleans have
  been grouped under `member.status.*`.
- `RatingSplits` convenience properties (`.gender`, `.mixed`, `.open`, etc.) are gone.
  Access splits by string key instead: `pb.get('gender-open')`.
- OAuth free functions signature changed — `getAuthorizationUrl(config, scopes, state)`
  is now `getAuthorizationUrl(config, { scopes, state })`.

### Added

- **Sub-resource layout** — `client.members`, `client.matches`, `client.oauth`,
  `client.leaderboard`, each a class instance with its own typed methods. Mirrors the
  REST API structure and the Python `vairified` SDK.
- **Async iterator search** — `client.members.search()` is an `AsyncGenerator` that
  yields one member at a time. Iterate with `for await (const m of ...)`; pages are
  fetched lazily so memory stays bounded. Use `maxResults` to cap, or `break` early.
- **Multi-sport ratings** — `member.sport` is a `MemberSportMap` with `.get()`,
  `.has()`, `.size`, and `Symbol.iterator` support. Each `SportRating` is also
  dict-like with the same surface for its splits.
- **Sport filter** on `client.members.get()` and `client.members.search()` — pass
  `sport: 'pickleball'` or `sport: ['pickleball', 'padel']` to restrict ratings.
- **`await using` support** — `Vairified` implements `Symbol.asyncDispose`, so clients
  wrapped in `await using` (TypeScript 5.2+) are cleaned up deterministically at block
  exit. `client.close()` is still available for manual lifecycle control.
- **Injectable `fetch`** — pass a custom `fetch` via `new Vairified({ fetch })` for
  test shims or non-Node runtimes.
- **Request timeouts** — configurable via `timeoutMs` option (default 30,000). Uses
  `AbortController` under the hood.
- **Environment presets** — `new Vairified({ env: 'staging' })` resolves the right
  base URL. Reads `VAIRIFIED_ENV` from the environment when not supplied.
- **Typed OAuth scopes** — `OAuthScope` is a string literal union, so editors and type
  checkers catch typos in scope lists at authoring time.
- **Typed error hierarchy** — `VairifiedError` base + `AuthenticationError`,
  `NotFoundError`, `RateLimitError`, `ValidationError`, `OAuthError`. All errors carry
  `statusCode` and `response`; `RateLimitError` also carries `retryAfter`.
- **Cryptographic `generateState()`** — URL-safe base64 CSRF token helper using the
  Web Crypto API.
- **Useful `toString()`** on every model class for console output:
  `Member #4873327 'Mike B.' rating=3.915 VO`.

### Changed

- **Native `fetch`** — removed the custom HTTP abstraction. The SDK now uses Node 24+'s
  built-in `fetch` directly. This keeps the bundle lean and the dependency graph empty.
- **Zero runtime dependencies.** The SDK declares nothing in `dependencies` —
  everything is authored against platform primitives (`fetch`, `URL`, `URLSearchParams`,
  `crypto`, `Symbol.asyncDispose`).
- **Engines field bumped** — requires Node ≥ 24.
- **Package layout split** — `src/client.ts` is now a slim 150-line shell; HTTP plumbing
  lives in `src/http.ts`, models in `src/models/*`, and resources in `src/resources/*`.

### Removed

- `Player` class — merged into `Member`.
- `MatchInput` / `MatchApiData` — replaced by `MatchInput` + `MatchBatch` with
  n-team × n-game shape.
- `SearchResults` class — replaced by the async iterator returned from
  `client.members.search()`.
- `MatchResult` class — renamed to `MatchBatchResult` to match the new submission model.
- `RatingSplits` convenience getters — replaced by string-keyed `SportRating.get()`.
