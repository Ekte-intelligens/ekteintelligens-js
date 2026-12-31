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

const ANALYTICS_STORAGE_KEY = "assistantAnalyticsPayload";
const INSIGHTS_STORAGE_KEY = "ei_enhanced_insights";
const ANALYTICS_COOKIE_NAME = "ei_analytics";
const INSIGHTS_COOKIE_NAME = "ei_insights";
// The visitor's answer about storage, on the same domain as the data it gates
// so it travels with it across subdomains.
//   "0": refused. Revoking used to only *delete* the stored payload, which left
//        nothing behind to distinguish "never consented" from "consent
//        withdrawn" — so the booking widget's boot (which shares the
//        `assistantAnalyticsPayload` key and has no CMP of its own) re-created
//        the payload on the very next page load and the revoke never stuck.
//   "1": accepted. Lets the attribution cookie outlive the browser session.
// No cookie means no answer: nothing is stored, unless the site set
// `requireConsent: false` (then stored for the browser session only).
// MUST stay in sync with frontends/booking/src/utilities/analyticsCookie.ts.
const CONSENT_DENIED_COOKIE_NAME = "ei_analytics_consent";

// Cookies cap at ~4KB and ride on every request to *.site.com — refuse to
// write anything close to that.
const MAX_COOKIE_VALUE_LENGTH = 3500;

// The ei_insights cookie carries only compact per-origin summaries: the
// time_per_page map is capped to the pages with the most dwell time, the raw
// visits array is never included, and at most this many origins are kept
// (oldest by last visit dropped first).
const SUMMARY_MAX_PAGES = 10;
const MAX_COOKIE_ORIGINS = 3;

// The insights tracker never prunes localStorage, so cap the raw visit list /
// per-page map to keep session rows bounded; the summary fields still cover
// the full history. Mirrors frontends/booking/src/utilities/enhancedInsights.ts.
const MAX_VISITS = 50;
const MAX_PAGES = 100;

// Campaign touches kept in `attribution_history`. The first is always kept —
// it is the touch that originally acquired the visitor — and the newest ones
// fill the rest, so a long journey drops its middle rather than either end.
const MAX_TOUCHES = 8;

// Attribution lookback: touches older than this are dropped, and once the
// visitor has accepted storage the ei_analytics cookie lives this long after
// the latest page view, so a visitor who clicks an ad and books days later in
// a new browser session keeps the ad.
// MUST stay in sync with frontends/booking/src/utilities/attribution.ts.
const ATTRIBUTION_WINDOW_DAYS = 30;
const ATTRIBUTION_WINDOW_MS = ATTRIBUTION_WINDOW_DAYS * 24 * 60 * 60 * 1000;

// How long an answer is remembered, unless the visitor changes it. Longer
// than the attribution window, so a refusal never expires before the tracking
// it stops.
const CONSENT_DENIED_MAX_AGE_SECONDS = 180 * 24 * 60 * 60;

// Parameters that mark a URL as a new campaign touch. Anything else in the
// query string (paging, filters, session ids) is still captured on the touch
// it arrived with, but does not by itself start a new one.
// MUST stay in sync with frontends/booking/src/utilities/attribution.ts.
const CAMPAIGN_PARAMS = [
    "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term",
    "utm_id", "gclid", "gbraid", "wbraid", "dclid", "gad_source",
    "gad_campaign", "fbclid", "ttclid", "msclkid", "twclid", "li_fat_id",
    "epik", "irclickid", "mc_cid", "ad_name",
];

// Keys composePayload derives; stripped when reading a stored payload back
// into the touch it came from.
const DERIVED_KEYS = [
    "attribution_history", "touch_count", "first_utm_source",
    "first_utm_medium", "first_utm_campaign", "first_landing_page",
    "first_referrer", "first_date_visited", "enhanced_insights",
    "last_seen_at",
];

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

/**
 * Page views that start more than this long after the previous one begin a
 * new session — the GA convention. `session_count` is the number of such
 * sessions in the history, where `visit_count` is the number of page views.
 * MUST stay in sync with countSessions in the main repo's
 * frontends/booking/src/utilities/enhancedInsights.ts.
 */
const SESSION_GAP_MS = 30 * 60 * 1000;

export function countSessions(visits: PageVisit[]): number {
    let sessions = 0;
    let previousEnd = -Infinity;
    const ordered = visits
        .filter((v) => typeof v.enteredAt === "number")
        .sort((a, b) => a.enteredAt - b.enteredAt);
    for (const v of ordered) {
        if (v.enteredAt - previousEnd > SESSION_GAP_MS) sessions += 1;
        previousEnd = Math.max(v.enteredAt, v.enteredAt + visitMs(v));
    }
    return sessions;
}

/**
 * Device class of this browser — never the raw user agent. Client hints
 * first (Chromium), then a small UA check for the rest.
 */
export function detectDevice(): "desktop" | "mobile" | "tablet" | null {
    try {
        if (typeof navigator === "undefined") return null;
        const ua = String(navigator.userAgent ?? "");
        if (/ipad|tablet|playbook|silk/i.test(ua)) return "tablet";
        if (/android(?!.*mobile)/i.test(ua)) return "tablet";
        const hints = (navigator as any).userAgentData;
        if (hints && typeof hints.mobile === "boolean") {
            return hints.mobile ? "mobile" : "desktop";
        }
        if (/mobi|iphone|ipod|android|windows phone|opera mini/i.test(ua)) {
            return "mobile";
        }
        return ua ? "desktop" : null;
    } catch {
        return null;
    }
}

/** Foreground time on a visit, tolerating both shapes of stored history. */
function visitMs(v: PageVisit): number {
    if (typeof v.activeMs === "number" && v.activeMs > 0) return v.activeMs;
    return typeof v.leftAt === "number" && v.leftAt > v.enteredAt
        ? v.leftAt - v.enteredAt
        : 0;
}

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

let options: AnalyticsCollectorOptions = {};
let memoryPayload: Record<string, unknown> | null = null;
// Closed until an acceptance is seen. It must never start open: anything that
// goes wrong while the payload is set up would otherwise leave it so.
let consentGranted = false;
let cmpListenersAttached = false;
let tcfListenerAttached = false;
let consentWatchTimer: ReturnType<typeof setInterval> | undefined;
// What the consent tool last said, so the watch only acts on a change.
let lastDetectedConsent: boolean | null = null;
let lifetimeListenersAttached = false;
let resolvedCookieDomain: string | null | undefined; // undefined = not probed yet
const consentListeners: Array<(granted: boolean) => void> = [];
// The answer the listeners were last told about (null: none on this page).
let lastNotifiedConsent: boolean | null = null;

// ---------------------------------------------------------------------------
// Cookie helpers
// ---------------------------------------------------------------------------

/**
 * Every value the browser sends for `name` — normally one, but a host-only
 * cookie and a domain-scoped one share a name and are BOTH sent (differing
 * `cookieDomain` settings across a customer's properties, or a probe that
 * fell through to host-only on one page). Reading only when there is exactly
 * one silently dropped the visitor's first touch in that case.
 */
function readCookieValues(name: string): string[] {
    if (typeof document === "undefined") return [];
    const prefix = name + "=";
    const values: string[] = [];
    for (const part of ("; " + document.cookie).split("; ")) {
        if (part.slice(0, prefix.length) !== prefix) continue;
        const raw = part.slice(prefix.length).split(";")[0];
        if (!raw) continue;
        try {
            values.push(decodeURIComponent(raw));
        } catch {
            /* malformed percent-encoding — skip this copy */
        }
    }
    return values;
}

/**
 * Widest domain the browser will accept a cookie on, probed by attempting a
 * throwaway cookie on progressively longer suffixes of the hostname (the
 * browser silently rejects public suffixes like `.co.uk`). Returns null for
 * localhost/IPs — the cookie is then host-only, which is still correct.
 */
function resolveCookieDomain(): string | null {
    if (resolvedCookieDomain !== undefined) return resolvedCookieDomain;
    resolvedCookieDomain = null;
    try {
        if (options.cookieDomain) {
            resolvedCookieDomain = options.cookieDomain.replace(/^\./, "");
            return resolvedCookieDomain;
        }
        const hostname = window.location.hostname;
        if (!hostname || /^[\d.]+$/.test(hostname) || hostname === "localhost") {
            return null;
        }
        const parts = hostname.split(".");
        const probe = "ei_domain_probe";
        for (let i = parts.length - 2; i >= 0; i--) {
            const candidate = parts.slice(i).join(".");
            document.cookie = `${probe}=1; domain=.${candidate}; path=/; SameSite=Lax`;
            if (document.cookie.indexOf(`${probe}=1`) !== -1) {
                document.cookie = `${probe}=; domain=.${candidate}; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
                resolvedCookieDomain = candidate;
                return resolvedCookieDomain;
            }
        }
    } catch {
        /* fall through to host-only */
    }
    return resolvedCookieDomain;
}

/** Cookie on the resolved parent domain; false when the encoded value would
 * blow the size budget (caller may shrink and retry). Session-lifetime unless
 * `maxAgeSeconds` is given. */
function writeCookieValue(
    name: string,
    payload: unknown,
    maxAgeSeconds?: number
): boolean {
    try {
        const value = encodeURIComponent(JSON.stringify(payload));
        if (value.length > MAX_COOKIE_VALUE_LENGTH) return false;
        const domain = resolveCookieDomain();
        const secure =
            window.location.protocol === "https:" ? "; Secure" : "";
        document.cookie =
            `${name}=${value}` +
            (domain ? `; domain=.${domain}` : "") +
            (maxAgeSeconds ? `; max-age=${maxAgeSeconds}` : "") +
            `; path=/; SameSite=Lax${secure}`;
        return true;
    } catch {
        return false; /* attribution is best-effort */
    }
}

function clearCookieValue(name: string): void {
    try {
        const domain = resolveCookieDomain();
        const expired = "; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
        // A host-only copy too: these cookies outlive the session, and a
        // leftover refusal would otherwise keep blocking after an accept.
        document.cookie = `${name}=${expired}`;
        if (domain) document.cookie = `${name}=; domain=.${domain}${expired}`;
    } catch {
        /* ignore */
    }
}

/** Every copy of `name` that parses as a JSON object. */
function readCookieObjects(name: string): Record<string, unknown>[] {
    const objects: Record<string, unknown>[] = [];
    for (const raw of readCookieValues(name)) {
        try {
            const parsed = JSON.parse(raw);
            if (
                parsed &&
                typeof parsed === "object" &&
                !Array.isArray(parsed)
            ) {
                objects.push(parsed as Record<string, unknown>);
            }
        } catch {
            /* truncated or not ours — skip this copy */
        }
    }
    return objects;
}

/**
 * Per-hostname insights summaries across every copy of the cookie. Each origin
 * owns its own key, so copies are merged key-wise; if the same host appears
 * twice the more recently active copy wins.
 */
function readInsightsCookieMap(): Record<string, unknown> {
    const merged: Record<string, unknown> = {};
    for (const map of readCookieObjects(INSIGHTS_COOKIE_NAME)) {
        for (const [host, summary] of Object.entries(map)) {
            if (!summary || typeof summary !== "object" || Array.isArray(summary)) {
                continue;
            }
            const existing = merged[host] as
                | { last_visit_at?: unknown }
                | undefined;
            if (
                existing &&
                String((summary as any).last_visit_at ?? "") <=
                    String(existing.last_visit_at ?? "")
            ) {
                continue;
            }
            merged[host] = summary;
        }
    }
    return merged;
}

// What a touch keeps when the cookie is over its budget: the campaign
// parameters (never shortened: they identify the touch when histories are
// merged), the tracked-link code, the time, and the two URLs cut short. Other
// query parameters are dropped.
const COOKIE_URL_KEYS = ["landing_page", "referrer"];
const MAX_COOKIE_URL_LENGTH = 150;

function slimTouch(touch: Touch): Touch {
    const slim: Touch = {};
    for (const key of CAMPAIGN_PARAMS.concat(["s", "platform", "date_visited"])) {
        if (touch[key] !== undefined) slim[key] = touch[key];
    }
    for (const key of COOKIE_URL_KEYS) {
        const value = touch[key];
        if (value === undefined) continue;
        slim[key] =
            typeof value === "string"
                ? value.slice(0, MAX_COOKIE_URL_LENGTH)
                : value;
    }
    return slim;
}

/**
 * Persist the payload to the cross-subdomain cookie, overwriting what is
 * there — the merged payload always contains the cookie's own history, so it
 * is never a downgrade. With the visitor's acceptance it lives for the
 * attribution window after the latest page view, and is then the only copy a
 * later browser session has.
 *
 * When the value would exceed the cookie budget (long click ids add up over
 * several ad visits), every touch is slimmed first, so no source is lost;
 * only then are the oldest middle touches dropped. The acquiring touch and
 * the current one are the last things to go, and sessionStorage still holds
 * the full history for this session.
 */
function writeAnalyticsCookie(payload: Record<string, unknown>): void {
    // Session lifetime until the visitor has accepted storage.
    const maxAge = hasStorageConsent()
        ? ATTRIBUTION_WINDOW_MS / 1000
        : undefined;
    const write = (value: Record<string, unknown>) =>
        writeCookieValue(ANALYTICS_COOKIE_NAME, value, maxAge);
    if (write(payload)) return;
    const lastSeenAt = lastSeenOf(payload);
    const history = historyOf(payload).map(slimTouch);
    if (write(composePayload(history, lastSeenAt))) return;
    for (let keep = history.length - 1; keep >= 2; keep--) {
        const trimmed = [history[0]!, ...history.slice(-(keep - 1))];
        if (write(composePayload(trimmed, lastSeenAt))) return;
    }
}

function clearAnalyticsCookie(): void {
    clearCookieValue(ANALYTICS_COOKIE_NAME);
}

function readAnalyticsCookiePayload(): Record<string, unknown> | null {
    const candidates = readCookieObjects(ANALYTICS_COOKIE_NAME);
    if (candidates.length === 0) return null;
    // Duplicate copies (a host-only cookie alongside a domain-scoped one) are
    // both sent. Prefer the most complete history; on a tie, the one whose
    // acquiring touch is oldest. ISO-8601 sorts lexicographically, and a copy
    // carrying no timestamp never displaces one that does.
    const rank = (c: Record<string, unknown>) => {
        const history = historyOf(c);
        const first = history[0];
        const at = first && typeof first.date_visited === "string"
            ? first.date_visited
            : "";
        return { touches: history.length, at };
    };
    let best = candidates[0]!;
    let bestRank = rank(best);
    for (const candidate of candidates.slice(1)) {
        const r = rank(candidate);
        const better =
            r.touches > bestRank.touches ||
            (r.touches === bestRank.touches &&
                !!r.at &&
                (!bestRank.at || r.at < bestRank.at));
        if (better) {
            best = candidate;
            bestRank = r;
        }
    }
    return best;
}

// ---------------------------------------------------------------------------
// Cross-subdomain insights summary (on unless shareInsightsAcrossSubdomains
// is explicitly false)
// ---------------------------------------------------------------------------
// The ei_insights cookie holds `{ [hostname]: summary }` — each origin only
// ever updates its own key, and merge-on-read excludes the reader's own key,
// so an origin's visits are never double-counted against its local history.

/** This origin's history as a compact summary: scalars + a dwell-capped
 * time_per_page, never the raw visits array. */
function buildLocalInsightsSummary(): Record<string, unknown> | null {
    const full = readEnhancedInsights();
    if (!full) return null;
    const { visits: _visits, time_per_page, ...scalars } = full as {
        visits?: unknown;
        time_per_page?: Record<string, number>;
        [key: string]: unknown;
    };
    const capped: Record<string, number> = {};
    Object.entries(time_per_page ?? {})
        .sort((a, b) => b[1] - a[1])
        .slice(0, SUMMARY_MAX_PAGES)
        .forEach(([k, v]) => {
            capped[k] = v;
        });
    return { ...scalars, time_per_page: capped };
}

/**
 * Refresh this origin's entry in the ei_insights cookie. Called by the
 * EnhancedInsightsTool after every history save; a no-op unless
 * `shareInsightsAcrossSubdomains` is enabled and consent allows persistence.
 * When the cookie budget is exceeded, oldest foreign origins are dropped
 * first, then this origin's time_per_page map.
 */
export function updateInsightsSummaryCookie(): void {
    try {
        if (
            typeof window === "undefined" ||
            options.shareInsightsAcrossSubdomains === false ||
            !isAnalyticsConsentGranted()
        ) {
            return;
        }
        const summary = buildLocalInsightsSummary();
        if (!summary) return;
        const hostname = window.location.hostname;
        const existing = readInsightsCookieMap();
        let foreign = Object.entries(existing)
            .filter(([h, s]) => h !== hostname && s && typeof s === "object")
            // Oldest last visit first, so shrinking drops stale origins.
            .sort((a, b) =>
                String((a[1] as any)?.last_visit_at ?? "").localeCompare(
                    String((b[1] as any)?.last_visit_at ?? "")
                )
            );
        foreign = foreign.slice(
            Math.max(0, foreign.length - (MAX_COOKIE_ORIGINS - 1))
        );
        let own: Record<string, unknown> = summary;
        for (;;) {
            const candidate: Record<string, unknown> = {};
            for (const [h, s] of foreign) candidate[h] = s;
            candidate[hostname] = own;
            if (writeCookieValue(INSIGHTS_COOKIE_NAME, candidate)) return;
            if (foreign.length > 0) {
                foreign = foreign.slice(1);
                continue;
            }
            if (own.time_per_page) {
                const { time_per_page: _tpp, ...rest } = own;
                own = rest;
                continue;
            }
            // `pages` is the only remaining unbounded field, and letting it
            // win meant the write failed and the cookie kept a STALE summary
            // forever — history that looked present but had silently stopped
            // counting. Drop the oldest half instead; the scalars still cover
            // the full history.
            const pages = typeof own.pages === "string" ? own.pages : "";
            if (pages) {
                const parts = pages.split(",");
                own = {
                    ...own,
                    pages: parts.slice(Math.ceil(parts.length / 2)).join(","),
                };
                continue;
            }
            return; // even the bare scalars don't fit — give up
        }
    } catch {
        /* attribution is best-effort */
    }
}

/** Summaries the *other* origins stored in the ei_insights cookie. */
function readForeignInsightsSummaries(): Record<string, unknown>[] {
    if (typeof window === "undefined") return [];
    const map = readInsightsCookieMap();
    const hostname = window.location.hostname;
    return Object.entries(map)
        .filter(
            ([h, s]) => h !== hostname && s && typeof s === "object" && !Array.isArray(s)
        )
        .map(([, s]) => s as Record<string, unknown>);
}

/**
 * Additive merge of this origin's history with the other origins' summaries:
 * counts and dwell times sum, pages union, first/last visit span widens. The
 * raw visits array stays local-only — the cookie never carried the other
 * origins' individual visits.
 */
function mergeInsights(
    local: Record<string, unknown> | null,
    foreign: Record<string, unknown>[]
): Record<string, unknown> | null {
    if (foreign.length === 0) return local;
    const all = local ? [local, ...foreign] : foreign;
    const num = (v: unknown) =>
        typeof v === "number" && isFinite(v) ? v : 0;
    let visitCount = 0;
    let sessionCount = 0;
    let totalTime = 0;
    const pages: string[] = [];
    const timePerPage: Record<string, number> = {};
    let first: string | null = null;
    let last: string | null = null;
    for (const s of all) {
        visitCount += num(s.visit_count);
        sessionCount += num(s.session_count);
        totalTime += num(s.total_time_seconds);
        if (typeof s.pages === "string") {
            s.pages.split(",").forEach((p) => {
                if (p && pages.indexOf(p) === -1) pages.push(p);
            });
        }
        const tpp = s.time_per_page;
        if (tpp && typeof tpp === "object" && !Array.isArray(tpp)) {
            for (const [k, v] of Object.entries(
                tpp as Record<string, unknown>
            )) {
                timePerPage[k] = (timePerPage[k] ?? 0) + num(v);
            }
        }
        const f = typeof s.first_visit_at === "string" ? s.first_visit_at : null;
        const l = typeof s.last_visit_at === "string" ? s.last_visit_at : null;
        if (f && (!first || f < first)) first = f;
        if (l && (!last || l > last)) last = l;
    }
    const merged: Record<string, unknown> = {
        time_per_page: timePerPage,
        visit_count: visitCount,
        unique_pages: pages.length,
        total_time_seconds: totalTime,
        pages: pages.join(","),
    };
    // Summaries written before session_count existed carry none; only report
    // it when every part did, so a partial sum never looks like the total.
    if (all.every((s) => typeof s.session_count === "number")) {
        merged.session_count = sessionCount;
    }
    if (first) merged.first_visit_at = first;
    if (last) merged.last_visit_at = last;
    if (local && Array.isArray(local.visits)) merged.visits = local.visits;
    return merged;
}

// ---------------------------------------------------------------------------
// Consent (CMP auto-detection)
// ---------------------------------------------------------------------------

/** OneTrust is on the page (it has published its list of active groups). */
function oneTrustPresent(w: any): boolean {
    return typeof w.OnetrustActiveGroups === "string" && !!w.OnetrustActiveGroups;
}

/**
 * Whether the visitor has answered OneTrust's banner. OneTrust lists the
 * groups that are on by default before anyone has answered, and where it is
 * set up for opt-out that list includes statistics and marketing, so the
 * groups only count as the visitor's answer once the banner has been dealt
 * with. MUST stay in sync with oneTrustAnswered in the main repo's
 * frontends/booking/src/utilities/analyticsCookie.ts.
 */
function oneTrustAnswered(w: any): boolean {
    try {
        if (
            typeof w.OneTrust?.IsAlertBoxClosed === "function" &&
            w.OneTrust.IsAlertBoxClosed()
        ) {
            return true;
        }
        return /(?:^|; )OptanonAlertBoxClosed=/.test(document.cookie);
    } catch {
        return false;
    }
}

/**
 * Current CMP verdict: true/false when a known CMP has answered, null when no
 * CMP (or no answer yet) is detectable synchronously.
 */
function cmpConsentState(): boolean | null {
    try {
        const w = window as any;
        const cookiebot = w.Cookiebot;
        if (
            cookiebot &&
            cookiebot.consent &&
            typeof cookiebot.consent.statistics === "boolean" &&
            cookiebot.hasResponse
        ) {
            return !!(
                cookiebot.consent.statistics || cookiebot.consent.marketing
            );
        }
        if (oneTrustPresent(w) && oneTrustAnswered(w)) {
            // C0002 = performance/analytics, C0004 = targeting.
            return /C0002|C0004/.test(w.OnetrustActiveGroups);
        }
    } catch {
        /* treat as unknown */
    }
    return null;
}

/**
 * Google Consent Mode: the visitor's answer as the page's consent tool
 * reported it with gtag('consent', 'update', ...). Covers tools without an
 * API of their own here (Cookie Information, CookieYes, Complianz, ...).
 * Defaults are not an answer, so only updates count. Null when there is none.
 */
function consentModeState(): boolean | null {
    try {
        const layer = (window as any).dataLayer;
        if (!layer || typeof layer.length !== "number") {
            return tagManagerConsentState();
        }
        let analytics: unknown;
        let ads: unknown;
        let answered = false;
        for (let i = 0; i < layer.length; i++) {
            const entry = layer[i];
            if (!entry || entry[0] !== "consent" || entry[1] !== "update") {
                continue;
            }
            const update = entry[2];
            if (!update || typeof update !== "object") continue;
            if (update.analytics_storage !== undefined) {
                analytics = update.analytics_storage;
                answered = true;
            }
            if (update.ad_storage !== undefined) {
                ads = update.ad_storage;
                answered = true;
            }
        }
        if (answered) return analytics === "granted" || ads === "granted";
        return tagManagerConsentState();
    } catch {
        return null;
    }
}

/**
 * Consent tools that run as a Google Tag Manager template report the answer
 * through Tag Manager's own consent API, which leaves nothing in dataLayer.
 * Tag Manager keeps it in `google_tag_data.ics.entries`; that is not a
 * documented interface, so anything unexpected there reads as no answer.
 */
function tagManagerConsentState(): boolean | null {
    try {
        const entries = (window as any).google_tag_data?.ics?.entries;
        if (!entries || typeof entries !== "object") return null;
        const answer = (type: string): boolean | null => {
            const update = entries[type]?.update;
            if (update === true || update === "granted") return true;
            if (update === false || update === "denied") return false;
            return null;
        };
        const analytics = answer("analytics_storage");
        const ads = answer("ad_storage");
        if (analytics === null && ads === null) return null;
        return analytics === true || ads === true;
    } catch {
        return null;
    }
}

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
export function detectedMarketingConsent(): boolean | null {
    try {
        const w = window as any;
        const cookiebot = w.Cookiebot;
        if (
            cookiebot &&
            cookiebot.consent &&
            typeof cookiebot.consent.marketing === "boolean" &&
            cookiebot.hasResponse
        ) {
            return cookiebot.consent.marketing;
        }
        if (oneTrustPresent(w)) {
            // Unanswered is no answer, also when OneTrust has already told
            // Google Consent Mode about its defaults.
            return oneTrustAnswered(w)
                ? /C0004/.test(w.OnetrustActiveGroups)
                : null;
        }
        if (typeof w.CookieInformation?.getConsentGivenFor === "function") {
            const given = w.CookieInformation.getConsentGivenFor(
                "cookie_cat_marketing"
            );
            if (typeof given === "boolean") return given;
        }
        const layer = w.dataLayer;
        if (layer && typeof layer.length === "number") {
            let ads: unknown;
            for (let i = 0; i < layer.length; i++) {
                const entry = layer[i];
                if (!entry || entry[0] !== "consent" || entry[1] !== "update") {
                    continue;
                }
                const update = entry[2];
                if (update && typeof update === "object" && update.ad_storage !== undefined) {
                    ads = update.ad_storage;
                }
            }
            if (ads !== undefined) return ads === "granted";
        }
        const update = w.google_tag_data?.ics?.entries?.ad_storage?.update;
        if (update === true || update === "granted") return true;
        if (update === false || update === "denied") return false;
    } catch {
        /* treat as no answer */
    }
    return null;
}

/** The consent tool's current answer for statistics or marketing storage. */
function detectedConsent(): boolean | null {
    const cmp = cmpConsentState();
    if (cmp !== null) return cmp;
    // OneTrust that has not been answered yet: what it has told Google
    // Consent Mode by now are its defaults, not the visitor's answer.
    try {
        if (oneTrustPresent(window as any)) return null;
    } catch {
        /* no window: nothing to detect */
    }
    return consentModeState();
}

/**
 * Whether the visitor has accepted storage for statistics or marketing, which
 * is what lets the attribution cookie outlive the browser session. The consent
 * tool's current answer decides; without one, an acceptance recorded earlier
 * on this device does (sdk.setConsent(true), or a tool that answered on
 * another page). No answer at all means no: the cookie is then a session
 * cookie, as it always was.
 */
export function hasStorageConsent(): boolean {
    if (isAnalyticsConsentDenied()) return false;
    const detected = detectedConsent();
    if (detected !== null) return detected;
    return readCookieValues(CONSENT_DENIED_COOKIE_NAME).indexOf("1") !== -1;
}

/** Record the acceptance where the booking widget and later pages see it. */
function rememberAcceptance(): void {
    clearCookieValue(CONSENT_DENIED_COOKIE_NAME);
    writeCookieValue(CONSENT_DENIED_COOKIE_NAME, 1, CONSENT_DENIED_MAX_AGE_SECONDS);
}

/**
 * Bring the recorded acceptance and the attribution cookie's lifetime in line
 * with the consent tool's current answer. A refusal seen here only takes the
 * cookie back to session lifetime: whether anything is stored at all stays
 * with `requireConsent` and setAnalyticsConsent.
 */
function syncAttributionLifetime(): void {
    try {
        if (isAnalyticsConsentDenied()) return;
        const detected = detectedConsent();
        const recorded =
            readCookieValues(CONSENT_DENIED_COOKIE_NAME).indexOf("1") !== -1;
        if (detected === true && !recorded) rememberAcceptance();
        else if (detected === false && recorded) {
            clearCookieValue(CONSENT_DENIED_COOKIE_NAME);
        }
        if (isAnalyticsConsentGranted()) persistAnalyticsPayload();
    } catch {
        /* attribution is best-effort */
    }
}

/**
 * Consent tools usually answer after this script has booted, so the lifetime
 * is checked again on their events, once the page has loaded, and shortly
 * after boot (Consent Mode has no event to listen for).
 */
function attachLifetimeListeners(): void {
    if (lifetimeListenersAttached || typeof window === "undefined") return;
    lifetimeListenersAttached = true;
    try {
        for (const name of [
            "CookiebotOnConsentReady",
            "CookiebotOnAccept",
            "CookiebotOnDecline",
            "OneTrustGroupsUpdated",
            "CookieInformationConsentGiven",
            "load",
        ]) {
            window.addEventListener(name, syncAttributionLifetime);
        }
        setTimeout(syncAttributionLifetime, 2000);
    } catch {
        /* the next page view checks again */
    }
}

/**
 * Apply the consent tool's current answer to the gate, if it has one.
 *
 * A "no" from Cookiebot or OneTrust is the visitor's answer. A "denied" in
 * Google Consent Mode may not be: some tools report it on every page before
 * the visitor has answered at all. So it only counts as a refusal (which is
 * remembered, and clears what was stored) when it follows an acceptance.
 * Otherwise the gate just stays closed, as it is for any visitor who has not
 * answered.
 */
function applyDetectedConsent(): void {
    const previous = lastDetectedConsent;
    const state = detectedConsent();
    lastDetectedConsent = state;
    if (state === null) return;
    if (state === false && cmpConsentState() === null) {
        const accepted =
            previous === true ||
            readCookieValues(CONSENT_DENIED_COOKIE_NAME).indexOf("1") !== -1;
        if (!accepted) {
            consentGranted = false;
            return;
        }
    }
    setAnalyticsConsent(state);
}

// IAB TCF v2 purposes that stand for marketing (2-4: select and personalise
// ads) or statistics (7-10: measure ads and content, audience research,
// product development).
const TCF_ANALYTICS_OR_MARKETING_PURPOSES = [2, 3, 4, 7, 8, 9, 10];

/**
 * Whether a TCF answer accepts what Cookiebot's "statistics or marketing"
 * accepts: purpose 1 (store and/or access information on a device) together
 * with at least one statistics or marketing purpose. Purpose 1 alone only
 * says that something may be stored, not that it may be used for this.
 */
function tcfAccepts(tcData: any): boolean {
    const consents = tcData?.purpose?.consents;
    if (!consents || !consents[1]) return false;
    return TCF_ANALYTICS_OR_MARKETING_PURPOSES.some((id) => !!consents[id]);
}

function attachTcfListener(): void {
    if (tcfListenerAttached) return;
    const tcfapi = (window as any).__tcfapi;
    if (typeof tcfapi !== "function") return;
    tcfListenerAttached = true;
    tcfapi("addEventListener", 2, (tcData: any, success: boolean) => {
        if (!success || !tcData || !options.requireConsent) return;
        if (
            tcData.eventStatus === "tcloaded" ||
            tcData.eventStatus === "useractioncomplete"
        ) {
            // Not over a "denied" the same tool reported to Google Consent
            // Mode: the two would otherwise take turns.
            setAnalyticsConsent(
                tcfAccepts(tcData) && detectedConsent() !== false
            );
        }
    });
}

function attachCmpListeners(): void {
    if (cmpListenersAttached || typeof window === "undefined") return;
    cmpListenersAttached = true;

    const evaluate = () => {
        if (options.requireConsent) applyDetectedConsent();
    };

    try {
        window.addEventListener("CookiebotOnConsentReady", evaluate);
        window.addEventListener("CookiebotOnAccept", evaluate);
        window.addEventListener("CookiebotOnDecline", evaluate);
        window.addEventListener("OneTrustGroupsUpdated", evaluate);
        window.addEventListener("CookieInformationConsentGiven", evaluate);
        attachTcfListener();
    } catch {
        /* the explicit setConsent API remains available */
    }
}

// How often the page is checked for an answer that came without an event.
const CONSENT_WATCH_MS = 1000;

/**
 * Google Consent Mode has no event to listen for, and a consent tool (or its
 * TCF API) may load long after this script. So the consent tool's answer is
 * looked at once a second for as long as the page lives, and acted on when it
 * changes: under `requireConsent` it opens or closes the gate, otherwise it
 * only sets how long the attribution cookie lives.
 */
function watchConsent(): void {
    if (typeof window === "undefined") return;
    try {
        // One watch, however often the payload is set up again.
        if (consentWatchTimer) clearInterval(consentWatchTimer);
        consentWatchTimer = setInterval(() => {
            try {
                if (options.requireConsent) attachTcfListener();
                if (detectedConsent() === lastDetectedConsent) return;
                if (options.requireConsent) {
                    applyDetectedConsent();
                } else {
                    lastDetectedConsent = detectedConsent();
                    syncAttributionLifetime();
                }
            } catch {
                /* checked again on the next tick */
            }
        }, CONSENT_WATCH_MS);
    } catch {
        /* the consent tool's events and setConsent still work */
    }
}

/**
 * Effective consent for anything that stores analytics on the device or
 * attaches it to uploads. False until consent is granted, unless the site
 * set `requireConsent: false`.
 */
export function isAnalyticsConsentGranted(): boolean {
    if (isAnalyticsConsentDenied()) return false;
    // Only an explicit `requireConsent: false` opens the gate without an
    // answer, also before ensureAnalyticsPayload has read the options.
    return options.requireConsent === false || consentGranted;
}

/**
 * Whether analytics consent was explicitly refused on this device — by this
 * page or by an earlier one on another subdomain. Distinct from "not granted
 * yet": absence of the marker means no answer, which still lets sites with
 * `requireConsent: false` persist.
 */
export function isAnalyticsConsentDenied(): boolean {
    return readCookieValues(CONSENT_DENIED_COOKIE_NAME).indexOf("0") !== -1;
}

/**
 * Subscribe to consent changes — used by the SDK to start/stop
 * consent-dependent tools (e.g. enhanced-insights page-visit recording) when
 * consent arrives after initialize() or is revoked later.
 */
export function onAnalyticsConsentChange(
    listener: (granted: boolean) => void
): void {
    consentListeners.push(listener);
}

/**
 * Grant or revoke consent for analytics persistence. Exposed as
 * sdk.setConsent() so customers can wire it to any CMP's callback; also called
 * by the built-in CMP listeners. Revoking clears what was persisted.
 */
export function setAnalyticsConsent(granted: boolean): void {
    const changed = granted !== consentGranted;
    // Before any answer the state is already "not granted", so the first
    // explicit refusal is no change. It is still the moment what was stored
    // has to go, so the listeners hear it, once.
    const firstRefusal = !granted && lastNotifiedConsent !== false;
    lastNotifiedConsent = granted;
    consentGranted = granted;
    if (granted) {
        rememberAcceptance();
        persistAnalyticsPayload();
    } else {
        // Marker first: every other consumer of these cookies keys off it, and
        // a write that fails silently must not look like "no answer yet".
        // It outlives the browser session, since the attribution does too.
        writeCookieValue(CONSENT_DENIED_COOKIE_NAME, 0, CONSENT_DENIED_MAX_AGE_SECONDS);
        clearAnalyticsCookie();
        // Device-wide revoke: the shared insights cookie goes too, including
        // other origins' summaries — consent is per device, not per origin.
        clearCookieValue(INSIGHTS_COOKIE_NAME);
        try {
            sessionStorage.removeItem(ANALYTICS_STORAGE_KEY);
        } catch {
            /* ignore */
        }
    }
    if (changed || firstRefusal) {
        for (const listener of consentListeners) {
            try {
                listener(granted);
            } catch {
                /* one listener failing must not break the rest */
            }
        }
    }
}

// ---------------------------------------------------------------------------
// Capture & persistence
// ---------------------------------------------------------------------------

type Touch = Record<string, unknown>;

/**
 * The `?s=` tracked-link code of the page the visitor came from, when that
 * page is on this site. Under `requireConsent` (the default) the landing page's touch is
 * only stored once the CMP has answered; a visitor who moves on first leaves
 * nothing stored, and the next page would seed a first touch without the
 * code (main repo lead 41506, 2026-09-26). The referrer still carries it, so
 * it is handed on. The page's own URL parameters win when present. MUST stay
 * in sync with trackedLinkFromReferrer in the main repo's
 * frontends/booking/src/boot/analytics.ts.
 */
const SHORT_LINK_CODE = /^[A-Za-z0-9]{4,8}$/;
// Registrable domain, roughly: the last two labels, or three when the second
// level is a short public suffix like co.uk / com.au, so two unrelated .co.uk
// sites never count as the same site.
function siteKey(hostname: string): string {
    const parts = hostname.toLowerCase().split(".");
    const second = parts[parts.length - 2] ?? "";
    const top = parts[parts.length - 1] ?? "";
    const keep =
        parts.length >= 3 && second.length <= 3 && top.length === 2 ? 3 : 2;
    return parts.slice(-keep).join(".");
}
export function trackedLinkFromReferrer(
    referrer: string = typeof document === "undefined" ? "" : document.referrer,
    hostname: string = typeof window === "undefined" ? "" : window.location.hostname
): { s?: string } {
    try {
        if (!referrer) return {};
        const url = new URL(referrer);
        if (siteKey(url.hostname) !== siteKey(hostname)) return {};
        const code = url.searchParams.get("s");
        return code && SHORT_LINK_CODE.test(code) ? { s: code } : {};
    } catch {
        return {};
    }
}

function captureCurrentPage(): Touch {
    const params: Record<string, string> = {};
    for (const [key, value] of new URL(
        window.location.href
    ).searchParams.entries()) {
        params[key] = value;
    }
    return {
        ...trackedLinkFromReferrer(),
        ...params,
        landing_page: window.location.origin + window.location.pathname,
        date_visited: new Date().toISOString(),
        referrer: document.referrer,
    };
}

/** Stable key of a touch's campaign parameters, for equality comparison. */
function touchSignature(touch: Touch): string {
    return CAMPAIGN_PARAMS.filter((k) => touch[k] !== undefined)
        .map((k) => k + "=" + String(touch[k]))
        .join("&");
}

/**
 * The touch history a stored payload carries. Payloads written before
 * attribution history existed are a single touch in their own right, so they
 * become history[0] rather than being discarded.
 */
function historyOf(payload: Touch | null | undefined): Touch[] {
    if (!payload) return [];
    const stored = payload.attribution_history;
    if (Array.isArray(stored)) {
        return stored.filter(
            (t): t is Touch =>
                !!t && typeof t === "object" && !Array.isArray(t)
        );
    }
    const legacy: Touch = {};
    for (const [k, v] of Object.entries(payload)) {
        if (DERIVED_KEYS.indexOf(k) === -1) legacy[k] = v;
    }
    return Object.keys(legacy).length > 0 ? [legacy] : [];
}

/**
 * Union of touch lists seen in different places (this tab's sessionStorage and
 * the cross-subdomain cookie), oldest first. Deduplicated on timestamp +
 * campaign signature so the same touch recorded on two subdomains counts once.
 */
function mergeHistories(...lists: Touch[][]): Touch[] {
    const seen = new Set<string>();
    const all: Touch[] = [];
    for (const list of lists) {
        for (const touch of list) {
            const key = String(touch.date_visited ?? "") + "|" + touchSignature(touch);
            if (seen.has(key)) continue;
            seen.add(key);
            all.push(touch);
        }
    }
    return all.sort((a, b) =>
        String(a.date_visited ?? "").localeCompare(String(b.date_visited ?? ""))
    );
}

/** Keep the acquiring touch and the most recent ones; drop the middle. */
function capHistory(history: Touch[]): Touch[] {
    if (history.length <= MAX_TOUCHES) return history;
    return [history[0]!, ...history.slice(-(MAX_TOUCHES - 1))];
}

/** Epoch ms of an ISO timestamp field, or NaN when absent or unparseable. */
function timeOf(value: unknown): number {
    return typeof value === "string" ? Date.parse(value) : NaN;
}

/** Drop touches older than the attribution window; undated ones are kept. */
function withinWindow(history: Touch[], now: number): Touch[] {
    return history.filter((touch) => {
        const at = timeOf(touch.date_visited);
        return !(at < now - ATTRIBUTION_WINDOW_MS);
    });
}

/**
 * Referrers the reports can name, the same hosts as lead_analytics_source() in
 * the main repo's database. Any other referrer is reported as direct traffic,
 * so letting it start a touch would replace a running campaign with "direct":
 * payment providers, ID checks, and the customer's own main site when the
 * booking pages live on another domain.
 */
const REFERRER_SOURCES: Array<[string, RegExp]> = [
    ["google", /(^|\.)google\.[a-z.]+$|googlequicksearchbox/],
    ["facebook", /(^|\.)(facebook|fb)\.com$/],
    ["instagram", /(^|\.)instagram\.com$/],
    ["bing", /(^|\.)bing\.com$/],
    ["duckduckgo", /(^|\.)duckduckgo\.com$/],
    ["chatgpt", /(^|\.)chatgpt\.com$/],
    ["tiktok", /(^|\.)tiktok\.com$/],
    ["snapchat", /(^|\.)snapchat\.com$/],
    ["linkedin", /(^|\.)linkedin\.com$/],
    ["pinterest", /(^|\.)pinterest\.[a-z.]+$/],
    ["yahoo", /(^|\.)yahoo\.com$/],
];
// Webmail, sign-in, payment and debugging hosts of those same companies.
const NOT_A_SOURCE =
    /^(mail|accounts|login|pay|payments|tagassistant)\.|\.android\.gm$/;

/** Hostname of a touch's referrer, or "" when there is none. A regex rather
 * than URL, which older browsers cannot split for android-app:// referrers. */
function referrerHost(touch: Touch): string {
    const match =
        typeof touch.referrer === "string"
            ? /^[a-z-]+:\/\/(?:www\.)?([^/:?#]+)/i.exec(touch.referrer)
            : null;
    return match ? match[1]!.toLowerCase() : "";
}

/** The named source a touch's visitor came from, or "" (see above). */
function referrerSource(touch: Touch): string {
    const host = referrerHost(touch);
    if (!host || NOT_A_SOURCE.test(host)) return "";
    const known = REFERRER_SOURCES.filter(([, pattern]) => pattern.test(host))[0];
    return known ? known[0] : "";
}

/**
 * Whether this page view is a click on a tracked link (`?s=`) in an e-mail or
 * SMS. Not when the visitor came from a page on this site: `s` is also
 * WordPress' search parameter, and captureCurrentPage copies the code from the
 * previous page's URL.
 */
function isTrackedArrival(touch: Touch): boolean {
    if (typeof touch.s !== "string" || !touch.s) return false;
    const host = referrerHost(touch);
    return !host || siteKey(host) !== siteKey(window.location.hostname);
}

/** Latest `last_seen_at` across stored payloads, or null when none has one. */
function lastSeenOf(...payloads: Array<Touch | null | undefined>): string | null {
    let latest: string | null = null;
    for (const payload of payloads) {
        const value = payload?.last_seen_at;
        if (typeof value === "string" && (!latest || value > latest)) {
            latest = value;
        }
    }
    return latest;
}

/**
 * Fold this page view into the history. The very first page view is always a
 * touch (direct and organic arrivals matter too). After that a new touch
 * starts on campaign parameters that differ from the latest touch, on a click
 * on another tracked link (`?s=`), or on a new visit (`newVisit`) from a named
 * source the latest touch did not come from, e.g. an organic Google search
 * days after a Meta ad. Ordinary navigation, returns from payment providers
 * and other unnamed sites, and direct returns never displace the campaign
 * that is running.
 */
function applyTouch(
    history: Touch[],
    current: Touch,
    newVisit: boolean
): Touch[] {
    if (history.length === 0) return [current];
    const latest = history[history.length - 1]!;
    const signature = touchSignature(current);
    const latestSignature = touchSignature(latest);
    if (
        (signature && signature !== latestSignature) ||
        (isTrackedArrival(current) && current.s !== latest.s)
    ) {
        return capHistory([...history, current]);
    }
    if (signature || !newVisit) return history;
    const source = referrerSource(current);
    if (!source) return history;
    if (!latestSignature && !latest.s && source === referrerSource(latest)) {
        return history;
    }
    return capHistory([...history, current]);
}

/**
 * The stored payload: the LATEST touch at the top level (so `utm_source` is
 * the campaign that most recently brought the visitor back), the acquiring
 * touch mirrored into `first_*` scalars, and the whole ordered history under
 * `attribution_history`. The scalars exist because funnel conditions address
 * JSON-path scalars and cannot read into an array. `last_seen_at` is the
 * latest page view, which decides whether the next one starts a new visit.
 */
function composePayload(history: Touch[], lastSeenAt: string | null): Touch {
    if (history.length === 0) return {};
    const first = history[0]!;
    const latest = history[history.length - 1]!;
    const payload: Touch = { ...latest };
    const carry = (to: string, from: string) => {
        if (first[from] !== undefined) payload[to] = first[from];
    };
    carry("first_utm_source", "utm_source");
    carry("first_utm_medium", "utm_medium");
    carry("first_utm_campaign", "utm_campaign");
    carry("first_landing_page", "landing_page");
    carry("first_referrer", "referrer");
    carry("first_date_visited", "date_visited");
    payload.touch_count = history.length;
    payload.attribution_history = history;
    if (lastSeenAt) payload.last_seen_at = lastSeenAt;
    return payload;
}

function persistAnalyticsPayload(): void {
    if (typeof window === "undefined" || !memoryPayload) return;
    // An explicit refusal outranks `requireConsent: false`, and may
    // have been recorded by an earlier page on another subdomain.
    if (isAnalyticsConsentDenied()) return;
    try {
        // Both are overwritten rather than written once: memoryPayload was
        // built by folding whatever they already held into the current page,
        // so it is always a superset of what it replaces.
        if (window.sessionStorage) {
            sessionStorage.setItem(
                ANALYTICS_STORAGE_KEY,
                JSON.stringify(memoryPayload)
            );
        }
        writeAnalyticsCookie(memoryPayload);
    } catch {
        /* privacy mode / quota — attribution is best-effort */
    }
}

/**
 * Capture the first-touch payload (memory always; sessionStorage + cookie once
 * consent allows). Safe to call multiple times.
 */
export function ensureAnalyticsPayload(
    opts?: AnalyticsCollectorOptions
): void {
    if (typeof window === "undefined") return;
    // Consent is required unless the site explicitly opts out.
    options = { ...opts, requireConsent: opts?.requireConsent !== false };
    resolvedCookieDomain = undefined; // re-resolve if cookieDomain changed
    // Closed before anything below can fail: an error on the way (blocked
    // storage, a stored value that cannot be read) must leave the gate shut.
    consentGranted = false;
    try {
        // Seed memory in first-touch order: an existing sessionStorage payload
        // (booking boot or an earlier SDK page in this tab), then the
        // cross-subdomain cookie (merged over this page's own params so
        // anything new in the URL is kept but the original touch wins), then
        // a fresh capture.
        // Fold this page view into every history already on the device: this
        // tab's own, and the cross-subdomain cookie's (which may carry touches
        // from another subdomain this tab has never seen).
        const raw = window.sessionStorage
            ? sessionStorage.getItem(ANALYTICS_STORAGE_KEY)
            : null;
        let stored: Touch | null = null;
        if (raw) {
            try {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
                    stored = parsed as Touch;
                }
            } catch {
                /* not ours, or cut short: start over from this page */
            }
        }
        const cookie = readAnalyticsCookiePayload();
        const current = captureCurrentPage();
        const now = Date.now();
        const lastSeen = timeOf(lastSeenOf(stored, cookie));
        // A payload without last_seen_at predates it and was session-scoped,
        // so this page view belongs to the same visit.
        const newVisit = !isNaN(lastSeen) && now - lastSeen > SESSION_GAP_MS;
        const history = applyTouch(
            withinWindow(
                mergeHistories(historyOf(stored), historyOf(cookie)),
                now
            ),
            current,
            newVisit
        );
        memoryPayload = composePayload(history, current.date_visited as string);

        lastNotifiedConsent = null;
        if (options.requireConsent) {
            attachCmpListeners();
            lastDetectedConsent = null;
            if (detectedConsent() === null) {
                // No CMP, or one that has not answered yet. Waiting is not a
                // refusal, so no denial marker is recorded — other consumers
                // must not read "no answer yet" as "the visitor said no".
                consentGranted = false;
            } else {
                // A CMP that has already answered by the time we boot. Route
                // it through the same path as a runtime change rather than
                // just setting the flag, so a refusal is written to the
                // shared marker where the booking widget's boot can see it —
                // that CMP fires no event for an answer it gave earlier.
                applyDetectedConsent();
            }
        } else {
            consentGranted = true;
            lastDetectedConsent = detectedConsent();
            syncAttributionLifetime();
        }
        attachLifetimeListeners();
        watchConsent();
    } catch {
        /* privacy mode / quota — attribution is best-effort */
    }
}

// ---------------------------------------------------------------------------
// Enhanced insights & upload payload
// ---------------------------------------------------------------------------

/**
 * Page paths become JSON keys in `time_per_page` and appear as segments of
 * funnel condition fields, which the backend SQL splits on dots — so dots must
 * be normalized out. MUST stay in sync with normalizePagePath in the main
 * repo's frontends/booking/src/utilities/enhancedInsights.ts and
 * frontends/assistant/src/components/funnels/conditionUtils.ts.
 * Rules: pathname only (no query/hash), leading slash, no trailing slash
 * (except root), dots replaced with underscores.
 */
function pagePathOnly(path: string): string {
    let p = path.trim();
    if (!p) return "";
    const cutAt = p.search(/[?#]/);
    if (cutAt >= 0) p = p.slice(0, cutAt);
    if (!p.startsWith("/")) p = "/" + p;
    if (p.length > 1 && p.endsWith("/")) p = p.slice(0, -1);
    return p;
}

function normalizePagePath(path: string): string {
    // Dots only have to go in `time_per_page`, where the path becomes a JSON
    // key that the backend splits on dots. `pages` is a value matched with
    // ilike, so it keeps them — mangling `/om-oss.html` there would break
    // existing funnel conditions.
    return pagePathOnly(path).replace(/\./g, "_");
}

/**
 * Shape the EnhancedInsightsTool's raw page-visit history into the summary
 * object stored under `enhanced_insights` in lead/session analytics — scalar
 * summaries alongside the (capped) raw visits, because funnel conditions
 * operate on JSON-path scalars. Same output as the booking frontend's
 * readEnhancedInsights.
 */
export function readEnhancedInsights(): Record<string, unknown> | null {
    try {
        if (typeof window === "undefined" || !window.localStorage) return null;
        const raw = window.localStorage.getItem(INSIGHTS_STORAGE_KEY);
        if (!raw) return null;

        const parsed = JSON.parse(raw) as { visits?: PageVisit[] };
        const visits = Array.isArray(parsed?.visits)
            ? parsed.visits.filter(
                  (v) =>
                      v &&
                      typeof v.page === "string" &&
                      typeof v.enteredAt === "number"
              )
            : [];
        const firstVisit = visits[0];
        const lastVisit = visits[visits.length - 1];
        if (!firstVisit || !lastVisit) return null;

        // Query strings are stripped here as well as at write time, so
        // histories recorded before that change stop counting one page as
        // several.
        const uniquePages: string[] = [];
        for (const v of visits) {
            const page = pagePathOnly(v.page);
            if (page && uniquePages.indexOf(page) === -1) uniquePages.push(page);
        }
        const totalTimeMs = visits.reduce((sum, v) => sum + visitMs(v), 0);

        // Total dwell time per normalized page path, in whole seconds — the
        // basis for "visited page X (for more than Y seconds)" funnel entry
        // conditions.
        const msPerPage: Record<string, number> = {};
        for (const v of visits) {
            const key = normalizePagePath(v.page);
            if (!key) continue;
            msPerPage[key] = (msPerPage[key] ?? 0) + visitMs(v);
        }
        const timePerPage: Record<string, number> = {};
        Object.entries(msPerPage)
            .slice(0, MAX_PAGES)
            .forEach(([k, ms]) => {
                timePerPage[k] = Math.round(ms / 1000);
            });

        return {
            time_per_page: timePerPage,
            visits: visits.slice(-MAX_VISITS),
            visit_count: visits.length,
            session_count: countSessions(visits),
            unique_pages: uniquePages.length,
            total_time_seconds: Math.round(totalTimeMs / 1000),
            pages: uniquePages.join(","),
            first_visit_at: new Date(firstVisit.enteredAt).toISOString(),
            last_visit_at: new Date(lastVisit.enteredAt).toISOString(),
        };
    } catch {
        return null;
    }
}

/**
 * Merged analytics payload for upload, as a JSON string (the same wire format
 * the booking frontend uses for `ainternal_lead_analytics`): the first-touch
 * payload plus the current `enhanced_insights` snapshot. Returns null when
 * there is nothing to report, or when consent is required and has not been
 * granted.
 */
export function collectAnalytics(): string | null {
    try {
        if (!isAnalyticsConsentGranted()) return null;
        let payload: Record<string, unknown> = {};
        if (typeof window !== "undefined" && window.sessionStorage) {
            const base = sessionStorage.getItem(ANALYTICS_STORAGE_KEY);
            if (base) {
                const parsed = JSON.parse(base);
                if (parsed && typeof parsed === "object") {
                    payload = parsed;
                }
            }
        }
        if (Object.keys(payload).length === 0 && memoryPayload) {
            payload = { ...memoryPayload };
        }
        let enhancedInsights = readEnhancedInsights();
        if (options.shareInsightsAcrossSubdomains !== false) {
            enhancedInsights = mergeInsights(
                enhancedInsights,
                readForeignInsightsSummaries()
            );
        }
        if (enhancedInsights) {
            payload.enhanced_insights = enhancedInsights;
        }
        // Device class (desktop/mobile/tablet) for the "nett vs mobil" split;
        // top level, not per touch, and never the raw user agent.
        const device = detectDevice();
        if (device) payload.device = device;
        return Object.keys(payload).length > 0 ? JSON.stringify(payload) : null;
    } catch {
        return null;
    }
}
