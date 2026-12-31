/**
 * First-touch visitor analytics, kept byte-compatible with the booking
 * frontend's boot file (frontends/booking/src/boot/analytics.ts in the main
 * repo): the same sessionStorage key, the same payload shape. Sharing the key
 * means any same-origin consumer that already reads `assistantAnalyticsPayload`
 * (the embeddable leads-simple form, a booking popup embedded on the page)
 * starts receiving attribution on SDK-only sites for free — and if a booking
 * boot ran first, the SDK reuses its payload instead of overwriting it.
 *
 * Payload: every URL query param verbatim (utm_*, gclid, ttclid, ...) plus
 * `landing_page` (origin + pathname), `date_visited` (ISO timestamp) and
 * `referrer`, per touch, under `attribution_history` (see applyTouch for what
 * starts a touch). Touches older than the attribution window are dropped.
 *
 * Cross-subdomain handoff: alongside sessionStorage (per-origin, per-tab) the
 * payload is persisted to an `ei_analytics` cookie on the widest parent domain
 * that accepts one (or `cookieDomain` from the SDK options), so a booking page
 * on booking.site.com opened in a new tab can seed its own payload from the
 * cookie. Without a recorded acceptance it is a session cookie; once the
 * visitor has accepted (see hasStorageConsent) it lives for the attribution
 * window after the latest page view, so the history survives the browser
 * closing. It never carries
 * `enhanced_insights` (size, and the visit history is per-origin by design).
 *
 * Consent: capture always happens into plain memory (reading location/referrer
 * touches nothing on the device). Persisting to sessionStorage/cookie — and
 * attaching analytics to uploads — waits for consent signalled via
 * sdk.setConsent(true) or an auto-detected consent tool (Cookiebot, OneTrust,
 * TCF, or any tool that reports to Google Consent Mode).
 * Only a site configured with `requireConsent: false` persists immediately.
 */
interface PageVisit {
    page: string;
    enteredAt: number;
    leftAt?: number;
    /**
     * Milliseconds the page was actually visible, summed across every
     * foreground segment of the visit. Absent on histories recorded before
     * segment tracking existed, where leftAt - enteredAt is the best estimate.
     */
    activeMs?: number;
}
export declare function countSessions(visits: PageVisit[]): number;
/**
 * Device class of this browser — never the raw user agent. Client hints
 * first (Chromium), then a small UA check for the rest.
 */
export declare function detectDevice(): "desktop" | "mobile" | "tablet" | null;
export interface AnalyticsCollectorOptions {
    /**
     * Parent domain for the cross-subdomain cookie, e.g. ".site.com". When
     * omitted the widest domain the browser accepts a cookie on is probed
     * (public-suffix rules make deriving it from the hostname guesswork).
     */
    cookieDomain?: string;
    /**
     * When true, a compact per-origin summary of the enhanced-insights page
     * history (no raw visits) is also shared across subdomains via the
     * `ei_insights` cookie, and uploads merge the other origins' summaries
     * into this origin's history. Defaults to TRUE: a visitor who browses
     * site.com and converts on booking.site.com should arrive with the
     * history they actually have. Set explicitly to false to opt out.
     */
    shareInsightsAcrossSubdomains?: boolean;
    /**
     * Defaults to TRUE: nothing is persisted to sessionStorage/cookie and
     * no analytics is attached to uploads until consent arrives — via
     * setAnalyticsConsent(true) (exposed as sdk.setConsent) or an
     * auto-detected CMP signal. Set explicitly to false to persist
     * immediately.
     */
    requireConsent?: boolean;
}
/**
 * Refresh this origin's entry in the ei_insights cookie. Called by the
 * EnhancedInsightsTool after every history save; a no-op unless
 * `shareInsightsAcrossSubdomains` is enabled and consent allows persistence.
 * When the cookie budget is exceeded, oldest foreign origins are dropped
 * first, then this origin's time_per_page map.
 */
export declare function updateInsightsSummaryCookie(): void;
/**
 * The visitor's answer about marketing specifically, as the page's consent
 * tool has it: Cookiebot's "marketing", OneTrust's targeting group (C0004),
 * Cookie Information's marketing category, or `ad_storage` in Google Consent
 * Mode. Null when no tool has answered. Statistics consent alone is never
 * enough here.
 *
 * Read by the cart consent (tools/cart-consent.ts) for campaigns that accept
 * marketing consent as permission for cart reminders.
 */
export declare function detectedMarketingConsent(): boolean | null;
/**
 * Whether the visitor has accepted storage for statistics or marketing, which
 * is what lets the attribution cookie outlive the browser session. The consent
 * tool's current answer decides; without one, an acceptance recorded earlier
 * on this device does (sdk.setConsent(true), or a tool that answered on
 * another page). No answer at all means no: the cookie is then a session
 * cookie, as it always was.
 */
export declare function hasStorageConsent(): boolean;
/**
 * Effective consent for anything that stores analytics on the device or
 * attaches it to uploads. False until consent is granted, unless the site
 * set `requireConsent: false`.
 */
export declare function isAnalyticsConsentGranted(): boolean;
/**
 * Whether analytics consent was explicitly refused on this device — by this
 * page or by an earlier one on another subdomain. Distinct from "not granted
 * yet": absence of the marker means no answer, which still lets sites with
 * `requireConsent: false` persist.
 */
export declare function isAnalyticsConsentDenied(): boolean;
/**
 * Subscribe to consent changes — used by the SDK to start/stop
 * consent-dependent tools (e.g. enhanced-insights page-visit recording) when
 * consent arrives after initialize() or is revoked later.
 */
export declare function onAnalyticsConsentChange(listener: (granted: boolean) => void): void;
/**
 * Grant or revoke consent for analytics persistence. Exposed as
 * sdk.setConsent() so customers can wire it to any CMP's callback; also called
 * by the built-in CMP listeners. Revoking clears what was persisted.
 */
export declare function setAnalyticsConsent(granted: boolean): void;
export declare function trackedLinkFromReferrer(referrer?: string, hostname?: string): {
    s?: string;
};
/**
 * Capture the first-touch payload (memory always; sessionStorage + cookie once
 * consent allows). Safe to call multiple times.
 */
export declare function ensureAnalyticsPayload(opts?: AnalyticsCollectorOptions): void;
/**
 * Shape the EnhancedInsightsTool's raw page-visit history into the summary
 * object stored under `enhanced_insights` in lead/session analytics — scalar
 * summaries alongside the (capped) raw visits, because funnel conditions
 * operate on JSON-path scalars. Same output as the booking frontend's
 * readEnhancedInsights.
 */
export declare function readEnhancedInsights(): Record<string, unknown> | null;
/**
 * Merged analytics payload for upload, as a JSON string (the same wire format
 * the booking frontend uses for `ainternal_lead_analytics`): the first-touch
 * payload plus the current `enhanced_insights` snapshot. Returns null when
 * there is nothing to report, or when consent is required and has not been
 * granted.
 */
export declare function collectAnalytics(): string | null;
export {};
//# sourceMappingURL=analytics-collector.d.ts.map