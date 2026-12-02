/**
 * Vairified SDK — Partner API v1.
 *
 * The Vairified Partner API lets you read player ratings, submit match
 * results, and subscribe to rating change notifications for
 * integrations in leagues, tournaments, and club-management software.
 *
 * ```ts
 * import { Vairified } from 'vairified';
 *
 * await using client = new Vairified({ apiKey: 'vair_pk_xxx' });
 *
 * // Look up a connected player
 * const member = await client.members.get('vair_mem_xxx');
 * console.log(member.name, member.ratingFor('pickleball'));
 *
 * // Auto-paginating search
 * for await (const player of client.members.search({ city: 'Austin' })) {
 *   console.log(player.displayName);
 * }
 *
 * // Submit a bulk match batch
 * const result = await client.matches.submit({
 *   sport: 'pickleball',
 *   winScore: 11,
 *   winBy: 2,
 *   bracket: '4.0 Doubles',
 *   event: 'Weekly League',
 *   matchDate: '2026-04-11T14:00:00Z',
 *   matches: [
 *     {
 *       identifier: 'm1',
 *       teams: [['vair_mem_aaa', 'vair_mem_bbb'],
 *               ['vair_mem_ccc', 'vair_mem_ddd']],
 *       games: [{ scores: [11, 8] }, { scores: [11, 5] }],
 *     },
 *   ],
 * });
 * console.log(`Submitted ${result.numGames} games`);
 * ```
 *
 * See https://vairified.github.io/vairified.js for full documentation.
 *
 * @packageDocumentation
 * @module vairified
 */

// ---- Client ----
export { ENVIRONMENTS, Vairified } from './client.js';
export type { WebhookRejectionReason } from './errors.js';
// ---- Error classes ----
export {
  AuthenticationError,
  NotFoundError,
  OAuthError,
  RateLimitError,
  VairifiedError,
  ValidationError,
  WebhookSignatureError,
} from './errors.js';
// ---- Response models ----
export {
  EventClub,
  EventCreator,
  EventLocation,
  EventMember,
  EventMembersResult,
  EventRosterRefusal,
  EventRosterResult,
  EventsPage,
  MatchBatchResult,
  Member,
  MemberEmailMatch,
  MemberSportMap,
  MembersByEmailResult,
  PartnerEvent,
  RatingUpdate,
  SportRating,
  SubmittedEvent,
  TournamentImportResult,
  WebhookDeliveriesResult,
  WebhookDelivery,
  WithdrawnEvent,
} from './models/index.js';
export type {
  AuthorizationResponse,
  OAuthConfig,
  OAuthScope,
  TokenResponse,
} from './oauth.js';
// ---- OAuth helpers ----
export {
  DEFAULT_SCOPES,
  describeScope,
  describeScopes,
  generateState,
  getAuthorizationUrl,
  SCOPES,
  validateScope,
} from './oauth.js';
// ---- Resource classes (typically accessed via client.*) ----
export {
  EventsResource,
  LeaderboardResource,
  MatchesResource,
  MembersResource,
  OAuthResource,
  WebhooksResource,
} from './resources/index.js';
// ---- Types (request shapes + wire types) ----
// ---- Webhook event types ----
export type {
  ApiErrorResponse,
  AttributeInput,
  ConnectionRevokedEventDataWire,
  ConnectionRevokedEventWire,
  EventCreatedClubWire,
  EventCreatedEventDataWire,
  EventCreatedEventWire,
  EventListOptions,
  EventMemberSource,
  EventMembersResultWire,
  EventRegistrationEventDataWire,
  EventRegistrationEventWire,
  EventRosterRefusalReason,
  EventRosterRefusalWire,
  EventRosterResultWire,
  EventsPageWire,
  GameInput,
  Gender,
  LeaderboardOptions,
  MatchBatch,
  MatchBatchResultWire,
  MatchInput,
  MemberStatusEventDataWire,
  MemberStatusEventSportWire,
  MemberStatusEventWire,
  MemberStatusWire,
  MembersByEmailResultWire,
  OpenEnum,
  PartnerEventClubWire,
  PartnerEventCreatorWire,
  PartnerEventLocationWire,
  PartnerEventMemberWire,
  PartnerEventSubmission,
  PartnerEventSubmissionLocation,
  PartnerEventSubmissionType,
  PartnerEventWire,
  PartnerMemberEmailMatchWire,
  PartnerMemberWire,
  PartnerRatingUpdateWire,
  PlayerRankOptions,
  RatingSplitWire,
  RatingUpdatedEventDataWire,
  RatingUpdatedEventWire,
  RatingUpdatedSportWire,
  SearchFilters,
  SportRatingWire,
  SubmittedEventWire,
  TournamentImportResultWire,
  UnknownWebhookEventWire,
  VairifiedEnvironment,
  VairifiedOptions,
  VerifiedWebhookEvent,
  WebhookDeliveriesResultWire,
  WebhookDeliveryWire,
  WebhookEventEnvelopeWire,
  WithdrawnEventWire,
} from './types.js';
export type { VerifyWebhookOptions } from './webhooks/verify.js';
// ---- Webhook verification (no client needed) ----
export {
  compareSequence,
  DEFAULT_TOLERANCE_SECONDS,
  dedupeKey,
  isConnectionRevokedEvent,
  isEventCreatedEvent,
  isEventRegistrationEvent,
  isMemberStatusEvent,
  isNewerSequence,
  isRatingUpdatedEvent,
  verifyWebhook,
} from './webhooks/verify.js';
