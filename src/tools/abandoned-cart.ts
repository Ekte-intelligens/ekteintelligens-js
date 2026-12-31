import { InputDetector } from "../utils/input-detector";
import { ProductDetector } from "../utils/product-detector";
import { TotalExtractor } from "../utils/total-extractor";
import { SupabaseService } from "../services/supabase-service";
import { BookVisitClient } from "../services/bookvisit-client";
import { CheckoutPrefill } from "../utils/checkout-prefill";
import { SearchEmailTool } from "./search-email";
import { Locale } from "../utils/locale";
import { CartConsent } from "./cart-consent";
import { CartExitIntent } from "./cart-exit-intent";
import {
    CartConsentPopup,
    createCartConsentCheckbox,
    popupConsentText,
    resolveCartConsentTexts,
} from "../utils/cart-consent-ui";
import {
    collectAnalytics,
    isAnalyticsConsentDenied,
    isAnalyticsConsentGranted,
    onAnalyticsConsentChange,
} from "../utils/analytics-collector";
import {
    applyStayToProducts,
    clearStay,
    getCurrentStay,
} from "./stay-capture";
import {
    SDKOptions,
    CartSessionPayload,
    CheckoutCampaign,
    CheckoutContact,
    InputMapping,
} from "../types";

let hasInitializedAutofields = false;

// The cart session id. It is always kept here, for as long as the page lives.
//
// By default (`sessionIdStorage: "always"`) it is also written to the device
// (localStorage `ei_session_id`) at once. That id is what tells the backend
// which cart a booking completed when the visitor lands on the confirmation
// page, usually after a page load. Without it the cart stays open and the
// visitor is reminded of a booking they finished.
//
// With `sessionIdStorage: "consent"` it is only written to the device when
// the visitor has accepted storage (or the site set `requireConsent: false`),
// has given their contact details in our contact section, which asks for
// them for exactly this purpose, or has restored a cart from a link. A later
// page then finds its session again through the contact details (reloads) or
// the booking engine's own cart ids (the confirmation page). That last step
// has not been confirmed for every engine, and `default` campaigns have no
// engine id at all. Switch a site to "consent" only after seeing a booking
// made there without a stored id reported as completed.
const SESSION_ID_STORAGE_KEY = "ei_session_id";
// When the id on the device was first stored (ms since epoch). The id is
// dropped 30 days after that: the same time the attribution cookie lives, and
// well past the 24 hours the backend lets a session take updates. Until then
// it is still needed to report a late booking as completed, which stops the
// reminders for that cart.
//
// The value is "<ms>:<why>:<id>". The id is repeated so that a date left
// behind by another id is not taken for this one's: a cached older build of
// this script writes the id without touching the date.
//
// <why> is the reason the id is on the device, one letter (SESSION_ID_BASES).
// It decides what may happen to the id later: an id that is there because the
// visitor accepted storage, or from the time ids were stored for everyone,
// must not be replaced by a new one without consent, and goes on a refusal.
// One that is there because the visitor gave their contact details in our
// contact section, or asked for a cart back through a link, stays for that
// purpose and is carried over to the session that follows it.
const SESSION_ID_STORED_AT_KEY = "ei_session_id_at";
export const SESSION_ID_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

type SessionIdBasis = "consent" | "contact" | "restore" | "always" | "unknown";
const SESSION_ID_BASES: Record<string, SessionIdBasis> = {
    c: "consent",
    s: "contact",
    r: "restore",
    a: "always",
    u: "unknown",
};
const basisCode = (basis: SessionIdBasis): string =>
    Object.keys(SESSION_ID_BASES).find(
        (code) => SESSION_ID_BASES[code] === basis,
    ) ?? "u";

/**
 * When `id` was first stored and why, or null when no date on the device is
 * its own. A date without a reason ("<ms>:<id>") counts as "unknown".
 */
function sessionIdMark(
    id: string,
): { storedAt: number; basis: SessionIdBasis } | null {
    const raw = localStorage.getItem(SESSION_ID_STORED_AT_KEY);
    if (!raw) return null;
    const cut = raw.indexOf(":");
    if (cut < 1) return null;
    const storedAt = Number(raw.slice(0, cut));
    if (!Number.isFinite(storedAt) || storedAt <= 0) return null;
    const rest = raw.slice(cut + 1);
    if (rest === id) return { storedAt, basis: "unknown" };
    const basis = SESSION_ID_BASES[rest.charAt(0)];
    if (basis && rest.charAt(1) === ":" && rest.slice(2) === id) {
        return { storedAt, basis };
    }
    return null;
}

/** When `id` was first stored, or null when no date on the device is its own. */
function sessionIdStoredAt(id: string): number | null {
    return sessionIdMark(id)?.storedAt ?? null;
}

function stampSessionId(
    id: string,
    basis: SessionIdBasis = "unknown",
    storedAt: number = Date.now(),
): void {
    localStorage.setItem(
        SESSION_ID_STORED_AT_KEY,
        `${storedAt}:${basisCode(basis)}:${id}`,
    );
}
let sessionIdStorage: "always" | "consent" = "always";
let memorySessionId: string | undefined;
// Whether the visitor has seen our contact section on this page load.
let contactSectionShown = false;
let hasSessionConsentListener = false;

function storedSessionId(): string | null {
    try {
        if (typeof window === "undefined" || !window.localStorage) {
            return null;
        }
        const id = localStorage.getItem(SESSION_ID_STORAGE_KEY);
        if (!id) {
            return null;
        }
        const storedAt = sessionIdStoredAt(id);
        if (storedAt === null) {
            // Stored by a version that kept no date: its age is unknown, so
            // the 30 days count from now. So is the reason it is there.
            stampSessionId(id, "unknown");
            return id;
        }
        if (Date.now() - storedAt > SESSION_ID_MAX_AGE_MS) {
            localStorage.removeItem(SESSION_ID_STORAGE_KEY);
            localStorage.removeItem(SESSION_ID_STORED_AT_KEY);
            return null;
        }
        return id;
    } catch {
        return null;
    }
}

function removeStoredSessionId(): void {
    try {
        if (typeof window !== "undefined" && window.localStorage) {
            localStorage.removeItem(SESSION_ID_STORAGE_KEY);
            localStorage.removeItem(SESSION_ID_STORED_AT_KEY);
        }
    } catch (error) {
        console.warn("Failed to clear session ID from localStorage:", error);
    }
}

/** Why the id now on the device is there, or null when none is. */
function storedSessionIdBasis(): SessionIdBasis | null {
    try {
        const id = storedSessionId();
        return id ? (sessionIdMark(id)?.basis ?? "unknown") : null;
    } catch {
        return null;
    }
}

/**
 * Whether the id on the device stays there through a refusal: it does when
 * the visitor's own request is why it is stored (contact section, a cart
 * they asked to get back).
 */
function storedIdOutlastsRefusal(): boolean {
    const basis = storedSessionIdBasis();
    return basis === "contact" || basis === "restore";
}

/**
 * The reason `id` may be written to the device now, or null when it may not.
 * A null answer for an id other than the stored one means the stored one is
 * out of date and has to go (see where this is used).
 *
 * `fromUpload` is false when nothing was just uploaded: the contact section
 * being on the page is then no reason, since the visitor may not have used it.
 */
function basisForStoring(id: string, fromUpload = true): SessionIdBasis | null {
    const current = storedSessionId();
    const basis = current ? (storedSessionIdBasis() ?? "unknown") : null;
    // The visitor's own request comes first and carries over to the session
    // that follows: an id that is there for that reason must not turn into
    // one stored "on consent", which a later refusal would take away.
    if (basis === "contact" || basis === "restore") return basis;
    if (sessionIdStorage !== "consent") return "always";
    if (fromUpload && contactSectionShown) return "contact";
    if (isAnalyticsConsentGranted()) return "consent";
    if (!current || !basis) return null;
    // Anything else was stored on consent, or before consent was asked for:
    // it stays while it is the same id and has not been refused, but a new
    // id would be a new write, and that needs consent.
    if (current === id && !isAnalyticsConsentDenied()) return basis;
    return null;
}

/**
 * After a refusal: take the id off the device, unless the visitor's own
 * request is why it is there. Only the reason stored with the id counts, not
 * whether the site uses the contact section. The id stays in memory for this
 * page.
 */
function removeRefusedSessionId(): void {
    if (sessionIdStorage === "consent" && !storedIdOutlastsRefusal()) {
        removeStoredSessionId();
    }
}

/** Follow the visitor's answer about storage as it changes. */
function followSessionConsent(): void {
    if (hasSessionConsentListener) return;
    hasSessionConsentListener = true;
    onAnalyticsConsentChange((granted) => {
        if (granted) {
            if (memorySessionId) {
                AbandonedCartTool.saveSessionIdToStorage(
                    memorySessionId,
                    basisForStoring(memorySessionId, false) ?? "consent",
                );
            }
        } else {
            removeRefusedSessionId();
        }
    });
}

/**
 * Post-discount reservation price read from the SBE's own
 * /gw/itinerary/v1/createReservation response. Kept module-level (and in
 * sessionStorage) so it survives the tool being re-created on the SPA move
 * from room selection to /checkout.
 */
interface SynxisCapturedReservation {
    id: string;
    total: number;
    originalTotal: number | null;
    currency: string | null;
    hasDiscount?: boolean;
    promotionDiscount?: number | null;
}

const SYNXIS_CREATE_RESERVATION_PATH = "/gw/itinerary/v1/createReservation";
const SYNXIS_RESV_STORAGE_PREFIX = "ei_synxis_resv_";
const synxisCapturedReservations = new Map<string, SynxisCapturedReservation>();
// The captured reservations that are in sessionStorage as they are now. The
// rest wait for the visitor's consent (storeCapturedSynxisReservations).
const synxisStoredReservationIds = new Set<string>();
let hasInstalledSynxisCapture = false;

export class AbandonedCartTool {
    private options: SDKOptions;
    private supabaseService: SupabaseService;
    private inputDetector?: InputDetector;
    private productDetector?: ProductDetector;
    private totalExtractor?: TotalExtractor;
    private campaign?: CheckoutCampaign;
    private totalAverage: number = 0;
    private _sessionId?: string;
    private isInitialized = false;
    private previousContent: Record<string, any> = {};
    private previousProducts: any[] = [];
    private previousTotal: number = 0;
    private debounceTimer?: ReturnType<typeof setTimeout>;
    private pendingContentUpdate?: {
        content: Record<string, any>;
        sessionId?: string;
    };
    private isSubmitting = false; // Lock to prevent concurrent submissions
    // Our contact section on BookVisit's checkout. Kept in memory while off
    // the page so typed values survive being re-added.
    private autofieldSection?: HTMLElement;
    private autofieldObserver?: MutationObserver;
    private listenerRefreshTimer?: ReturnType<typeof setTimeout>;
    private contactPrefill = new CheckoutPrefill();
    // The GA4 dataLayer event goes out at most once per page load, so the
    // section being re-added does not inflate the counts
    private hasTrackedAutofieldsShown = false;
    // Our own question about cart reminders (see CartConsent): the popup,
    // and the checkbox that stays by the contact fields afterwards.
    private consentPopup = new CartConsentPopup();
    private consentCheckbox?: HTMLElement;
    private stopFollowingCartConsent?: () => void;
    private consentGranted = false;
    private hasTrackedConsentShown = false;
    // Checkouts without our contact section: the page is watched for its
    // own contact fields, which is where the visitor is asked.
    private asksByPageFields = false;
    private consentObserver?: MutationObserver;
    private consentSyncTimer?: ReturnType<typeof setTimeout>;
    // The contact field the visitor last went into, for campaigns that do
    // not say which form they read (see syncPageConsent).
    private engagedContactInput?: HTMLInputElement;
    private isWithdrawing = false;
    // The separate question on leaving (config.consent.exit_intent)
    private exitIntent?: CartExitIntent;

    constructor(options: SDKOptions) {
        this.options = options;
        this.supabaseService = new SupabaseService(
            options.supabaseUrl,
            options.supabaseAnonKey,
        );
    }

    async initialize(): Promise<boolean> {
        if (this.isInitialized) {
            return true;
        }

        try {
            // Check for existing session ID in localStorage
            sessionIdStorage =
                this.options.sessionIdStorage === "consent"
                    ? "consent"
                    : "always";
            this.loadSessionIdFromStorage();
            followSessionConsent();
            // One kept from before the visitor refused storage
            if (isAnalyticsConsentDenied()) {
                removeRefusedSessionId();
            }

            // Check if checkout is completed and clean up session if needed
            if (this.options.config?.completedCheckout && this._sessionId) {
                await this.handleCompletedCheckout();
                return true; // Return early since checkout is completed
            }

            // Fetch campaign data from Supabase
            const campaign = await this.supabaseService.getCheckoutCampaign(
                this.options.checkoutCampaignId,
            );

            this.totalAverage = campaign?.average_checkout_value
                ? campaign.average_checkout_value
                : 0;

            if (!campaign) {
                console.error("Failed to fetch checkout campaign data");
                return false;
            }

            // Store campaign for later use
            this.campaign = campaign;

            // A completed checkout in a browser that did not keep our session
            // id: the booking engine's cart ids say which session it was.
            if (this.options.config?.completedCheckout) {
                await this.reportCompletedByEngineIds();
            }

            // Nothing is captured for a campaign until its organization has
            // confirmed, in the assistant, that its privacy policy covers
            // cart reminders. Completed bookings are still reported above,
            // for carts captured earlier.
            CartConsent.configure(
                this.options.checkoutCampaignId,
                campaign.config?.consent,
            );
            if (!CartConsent.isPrivacyPolicyConfirmed()) {
                this.isInitialized = true;
                return true;
            }

            // SynXis: read the post-discount price off the SBE's own
            // createReservation call. The call fires when the visitor picks a
            // room, so the wrappers go in before anything else here.
            if (campaign.type === "synxis") {
                this.installSynxisReservationCapture();
            }

            // Initialize input detector with the campaign's input mapping
            this.inputDetector = new InputDetector(campaign.input_mapping);

            // Only initialize product detector and total extractor for non-bookvisit campaigns
            // For bookvisit campaigns, we'll fetch products and totals from the API
            if (
                campaign.type !== "bookvisit" &&
                campaign.type !== "synxis" &&
                campaign.type !== "elinapms"
            ) {
                // Initialize product detector with the campaign's product mapping
                this.productDetector = new ProductDetector(
                    campaign.product_mapping,
                );

                // Initialize total extractor with the campaign's total selector
                this.totalExtractor = new TotalExtractor(
                    campaign.total_selector,
                );
            }

            // Set up the content update callback with debouncing
            this.inputDetector.setOnContentUpdate(
                this.debouncedHandleContentUpdate.bind(this),
            );

            // Set session ID if we have one from localStorage
            if (this._sessionId) {
                this.inputDetector.setSessionId(this._sessionId);
            }

            // A cart is only captured for a visitor who has agreed to
            // reminders. Their answer can come, or be taken back, at any
            // time while the page lives.
            this.consentGranted = CartConsent.isGranted();
            this.stopFollowingCartConsent = CartConsent.onChange(() =>
                this.handleCartConsentChange(),
            );
            // A "no" given on an earlier page, or before this tool started,
            // for a cart that is still stored
            this.withdrawRefusedCart();

            // BookVisit: our contact section on checkout, on unless the
            // campaign switches it off. While it is on the page it is the
            // only place contact details are read from.
            // Not limited to loading on /checkout: BookVisit is an SPA, so
            // visitors usually reach checkout without a page load. The
            // section only shows up while on checkout.
            const usesContactSection =
                campaign.type === "bookvisit" &&
                campaign.config?.bookvisit?.autofields !== false;
            if (usesContactSection) {
                this.inputDetector.setContactSource("[data-ei-autofields]");
            }
            if (usesContactSection && !hasInitializedAutofields) {
                hasInitializedAutofields = true;
                // Runs on every page now, so a failure here must not stop
                // cart tracking from starting below
                try {
                    this.injectBookVisitAutofields(campaign.input_mapping);
                } catch (error) {
                    console.error("Failed to inject BookVisit autofields:", error);
                }
            }

            // Every other checkout: the visitor is asked when the page's
            // own e-mail or phone field is there, and the checkbox goes
            // next to that field.
            if (!usesContactSection) {
                this.asksByPageFields = true;
                try {
                    this.watchPageForContactFields();
                } catch (error) {
                    console.error("Failed to set up the consent question:", error);
                }
            }

            // The question on leaving, for campaigns that have it on. Not on
            // the confirmation page: that cart is bought.
            if (!this.options.config?.completedCheckout) {
                try {
                    this.exitIntent = new CartExitIntent({
                        hasCart: () => this.cartHasProducts(),
                        hasContact: () =>
                            this.inputDetector?.hasEmailOrPhoneNumber() ??
                            false,
                        submit: (email, text, locale) =>
                            this.captureExitEmail(email, text, locale),
                        track: (event) => this.pushExitEvent(event),
                    });
                    this.exitIntent.start();
                } catch (error) {
                    console.error("Failed to set up the exit question:", error);
                }
            }

            // Check if we're on the payment page and fill in fields from sessionStorage
            this.checkAndFillPaymentPageFields();

            // Start listening to input events
            // This happens after autofields are injected, so they'll be included if input mapping allows
            this.inputDetector.startListening();

            // Set up URL change listener for SPA navigation
            this.setupUrlChangeListener();

            this.isInitialized = true;
            return true;
        } catch (error) {
            console.error("Failed to initialize abandoned cart tool:", error);
            return false;
        }
    }

    /**
     * Debounced version of handleContentUpdate to prevent multiple rapid calls
     * from auto-fill operations from creating multiple session IDs
     */
    private debouncedHandleContentUpdate(
        content: Record<string, any>,
        sessionId?: string,
    ) {
        // Store the latest content update
        this.pendingContentUpdate = { content, sessionId };

        // Clear existing timer if any
        if (this.debounceTimer) {
            clearTimeout(this.debounceTimer);
        }

        // Set a new timer to process the update after a delay
        // This batches rapid auto-fill events into a single update
        this.debounceTimer = setTimeout(() => {
            if (this.pendingContentUpdate) {
                // Clear BEFORE the call: when a submission is in flight,
                // handleContentUpdate re-queues synchronously into
                // pendingContentUpdate, and clearing afterwards dropped that
                // re-queued update.
                const pending = this.pendingContentUpdate;
                this.pendingContentUpdate = undefined;
                this.handleContentUpdate(pending.content, pending.sessionId);
            }
        }, 300); // 300ms debounce delay
    }

    private async handleContentUpdate(
        content: Record<string, any>,
        sessionId?: string,
    ) {
        // Nothing leaves the page for a visitor who has not agreed to
        // reminders. What they typed stays in memory, and goes out if they
        // agree later (handleCartConsentChange).
        if (!CartConsent.isGranted()) {
            return;
        }

        // Prevent concurrent submissions to avoid duplicate sessions
        if (this.isSubmitting) {
            // Re-queue this update to be processed after current submission completes
            this.pendingContentUpdate = { content, sessionId };
            // Set a timer to retry after a short delay
            if (this.debounceTimer) {
                clearTimeout(this.debounceTimer);
            }
            this.debounceTimer = setTimeout(() => {
                if (this.pendingContentUpdate) {
                    const pending = this.pendingContentUpdate;
                    this.pendingContentUpdate = undefined;
                    this.handleContentUpdate(
                        pending.content,
                        pending.sessionId,
                    );
                }
            }, 100); // Short retry delay
            return;
        }

        // Take the lock BEFORE the first await. The basket fetches below are
        // network calls; when the lock was only set after them, a second blur
        // during the fetch passed the check above with no session id yet and
        // both calls inserted a session (duplicate sessions and leads).
        this.isSubmitting = true;

        try {
            if (this.hasNothingToStartWith(content, sessionId)) {
                return;
            }

            // For bookvisit campaigns, fetch products and total from API
            // For other campaigns, use the traditional selector-based approach
            let products: any[] = [];
            let total: number = this.totalAverage;

            if (this.campaign?.type === "bookvisit") {
                const bookvisitData = await this.withBasketTimeout(
                    this.fetchBookVisitBasket(),
                );
                if (bookvisitData) {
                    products = bookvisitData.products;
                    total = bookvisitData.total;
                }
            } else if (this.campaign?.type === "synxis") {
                const synxisData = await this.withBasketTimeout(
                    this.fetchSynxisBasket(),
                );
                if (synxisData) {
                    products = synxisData.products;
                    total = synxisData.total;
                }
            } else if (this.campaign?.type === "elinapms") {
                const elinaData = await this.fetchElinapmsBasket();
                if (elinaData) {
                    products = elinaData.products;
                    total = elinaData.total;
                }
            } else {
                // Detect products on the page using selectors
                products = this.productDetector?.detectProducts() || [];

                // Extract cart total using selector
                total =
                    this.totalExtractor?.extractTotal() || this.totalAverage;
            }

            // The stay the visitor searched for (listing-page URL params),
            // for engines whose cart carries no dates (Elina PMS). Rows that
            // already have dates are left alone. Off with
            // features.stayCapture: false.
            const stay = this.options.features?.stayCapture === false
                ? null
                : getCurrentStay();
            products = applyStayToProducts(products, stay);

            // Again: the basket fetch above takes a while.
            if (this.hasNothingToStartWith(content, sessionId)) {
                return;
            }
            // So does this: the visitor may have taken their yes back.
            const consent = CartConsent.current();
            if (!consent) {
                return;
            }

            // Check if content has actually changed
            const contentChanged = this.hasContentChanged(
                content,
                products,
                total,
            );

            if (!contentChanged) {
                return;
            }

            // Get current page URL with query parameters
            const currentUrl =
                typeof window !== "undefined" ? window.location.href : "";

            // Always prioritize this._sessionId if it exists (from previous successful submission or localStorage)
            // This ensures we update existing sessions instead of creating duplicates
            const effectiveSessionId = this._sessionId || sessionId;

            // Re-collected on every upload so the enhanced_insights snapshot
            // tracks the visit as it unfolds; the edge function only writes
            // the column when a value is present.
            const analytics = this.withStay(collectAnalytics(), stay);

            // Snapshot what is actually sent. `content` is the detector's
            // live object: a field blurred while the request is in flight
            // mutates it, and recording that as "previous" afterwards made
            // the next update look unchanged — the field was never uploaded.
            const sentContent = { ...content };

            const payload: CartSessionPayload = {
                organization_id: this.options.organizationId,
                checkout_campaign_id: this.options.checkoutCampaignId,
                content: sentContent,
                products: products,
                url: currentUrl,
                total: total,
                id: effectiveSessionId,
                consent,
                ...(analytics ? { analytics } : {}),
                ...(this.campaign?.type === "synxis" &&
                (this as any)._synxisSessionIds
                    ? { metadata: (this as any)._synxisSessionIds }
                    : {}),
                ...(this.campaign?.type === "elinapms" &&
                (this as any)._elinapmsSessionIds
                    ? { metadata: (this as any)._elinapmsSessionIds }
                    : {}),
                ...(this.campaign?.type === "bookvisit" &&
                (this as any)._bookvisitSessionIds
                    ? { metadata: (this as any)._bookvisitSessionIds }
                    : {}),
            };

            const response =
                await this.supabaseService.submitCartSession(payload);

            if (response && response.id) {
                // Store the session ID for future updates
                this._sessionId = response.id;
                memorySessionId = response.id;
                this.inputDetector?.setSessionId(response.id);

                // On the device only when the visitor allows it. When it
                // may not be written and another id is on the device, that
                // one belongs to a session the backend no longer uses: it
                // goes, so nothing stays stored that consent does not cover.
                const basis = basisForStoring(response.id);
                if (basis) {
                    AbandonedCartTool.saveSessionIdToStorage(
                        response.id,
                        basis,
                    );
                } else {
                    const current = storedSessionId();
                    if (current && current !== response.id) {
                        removeStoredSessionId();
                    }
                }

                // Update previous content after successful upload
                this.previousContent = sentContent;
                this.previousProducts = [...products];
                this.previousTotal = total;
            } else {
                console.error("Failed to submit cart session");
            }
        } catch (error) {
            console.error("Error handling content update:", error);
        } finally {
            // Always release the lock, even if there was an error
            this.isSubmitting = false;
        }
    }

    /**
     * No session yet and no e-mail address or phone number to start one
     * with: the visitor took their contact details back before anything was
     * uploaded.
     */
    private hasNothingToStartWith(
        content: Record<string, any>,
        sessionId?: string,
    ): boolean {
        return (
            !(this._sessionId || sessionId) &&
            !!this.inputDetector &&
            !this.inputDetector.containsEmailOrPhone(content)
        );
    }

    /**
     * Add the captured stay to the analytics JSON as `ei_stay`, next to
     * `enhanced_insights`. Only when analytics is being sent at all (consent),
     * so the stay never travels on its own.
     */
    private withStay(
        analytics: string | null,
        stay: ReturnType<typeof getCurrentStay>,
    ): string | null {
        if (!analytics || !stay) return analytics;
        try {
            const parsed = JSON.parse(analytics);
            if (!parsed || typeof parsed !== "object") return analytics;
            parsed.ei_stay = stay;
            return JSON.stringify(parsed);
        } catch {
            return analytics;
        }
    }

    /**
     * The submission lock is held while the basket is fetched, so a basket
     * request that hangs must not hold it indefinitely. On timeout the update
     * goes out without basket data — the same path as a failed basket fetch.
     */
    private async withBasketTimeout<T>(
        work: Promise<T | null>,
    ): Promise<T | null> {
        let timer: ReturnType<typeof setTimeout> | undefined;
        const timeout = new Promise<null>((resolve) => {
            timer = setTimeout(() => {
                console.warn("Basket fetch timed out, continuing without it");
                resolve(null);
            }, AbandonedCartTool.BASKET_FETCH_TIMEOUT_MS);
        });
        try {
            return await Promise.race([work, timeout]);
        } finally {
            if (timer) clearTimeout(timer);
        }
    }

    private static readonly BASKET_FETCH_TIMEOUT_MS = 8000;

    private hasContentChanged(
        content: Record<string, any>,
        products: any[],
        total: number,
    ): boolean {
        // If this is the first update (previousContent is empty), always consider it changed
        if (
            Object.keys(this.previousContent).length === 0 &&
            this.previousProducts.length === 0 &&
            this.previousTotal === 0
        ) {
            return true;
        }

        // Check if content has changed
        const contentChanged =
            JSON.stringify(content) !== JSON.stringify(this.previousContent);

        // Check if products have changed
        const productsChanged =
            JSON.stringify(products) !== JSON.stringify(this.previousProducts);

        // Check if total has changed
        const totalChanged = total !== this.previousTotal;

        return contentChanged || productsChanged || totalChanged;
    }

    public destroy(): void {
        // Clear any pending debounce timer
        if (this.debounceTimer) {
            clearTimeout(this.debounceTimer);
            this.debounceTimer = undefined;
        }

        // Clear URL check interval if it exists
        if ((this as any)._urlCheckInterval) {
            clearInterval((this as any)._urlCheckInterval);
            (this as any)._urlCheckInterval = undefined;
        }

        this.contactPrefill.destroy();
        this.exitIntent?.stop();
        this.exitIntent = undefined;
        this.stopFollowingCartConsent?.();
        this.stopFollowingCartConsent = undefined;
        this.consentPopup.hide();
        this.consentObserver?.disconnect();
        this.consentObserver = undefined;
        if (this.consentSyncTimer) {
            clearTimeout(this.consentSyncTimer);
            this.consentSyncTimer = undefined;
        }
        this.consentCheckbox?.remove();
        this.consentCheckbox = undefined;
        this.asksByPageFields = false;
        this.engagedContactInput = undefined;
        if (typeof document !== "undefined") {
            document.removeEventListener(
                "focusin",
                this.boundNoteContactFocus,
                true,
            );
        }
        // Stop syncing autofields so they are not re-added or re-attached
        this.stopSyncingAutofields();
        if (this.autofieldSection) {
            // Take our fields off the page and let a new instance (e.g. after
            // the SDK is re-created) inject its own without duplicates
            this.autofieldSection.remove();
            this.autofieldSection = undefined;
            hasInitializedAutofields = false;
        }

        // Disconnect iframe observer if it exists
        if ((this as any)._iframeObserver) {
            (this as any)._iframeObserver.disconnect();
            (this as any)._iframeObserver = undefined;
        }

        // Process any pending content update before destroying
        if (this.pendingContentUpdate) {
            this.handleContentUpdate(
                this.pendingContentUpdate.content,
                this.pendingContentUpdate.sessionId,
            );
            this.pendingContentUpdate = undefined;
        }

        if (this.inputDetector) {
            this.inputDetector.stopListening();
        }
        this.isInitialized = false;
        this._sessionId = undefined;
        memorySessionId = undefined;
        this.isSubmitting = false; // Reset lock

        // Clear session ID from localStorage
        this.clearSessionIdFromStorage();
    }

    public getContent(): Record<string, any> {
        return this.inputDetector?.getContent() || {};
    }

    public hasEmailOrPhone(): boolean {
        return this.inputDetector?.hasEmailOrPhoneNumber() || false;
    }

    public getSessionId(): string | undefined {
        return this._sessionId;
    }

    /**
     * Reset the change tracking to force the next update to be uploaded
     * Useful for testing or when you want to ensure the latest data is uploaded
     */
    public resetChangeTracking(): void {
        this.previousContent = {};
        this.previousProducts = [];
        this.previousTotal = 0;
    }

    /**
     * The session id from this page load, or else the one kept on the device
     */
    private loadSessionIdFromStorage(): void {
        const sessionId = memorySessionId ?? storedSessionId();
        if (sessionId) {
            this._sessionId = sessionId;
            memorySessionId = sessionId;
        }
    }

    /**
     * Save session ID to localStorage. Public so a restored cart can adopt
     * its original session before this tool initializes: the visitor asked
     * for that cart back by opening its link, and the restore moves on to
     * checkout with a page load.
     */
    public static saveSessionIdToStorage(
        sessionId: string,
        basis: SessionIdBasis = "unknown",
    ): void {
        memorySessionId = sessionId;
        if (typeof window !== "undefined" && window.localStorage) {
            try {
                // The date follows the id: a session that is still the same
                // one keeps the date it was first stored. The reason is
                // written each time, except that "unknown" never replaces a
                // reason already recorded for this id.
                // Nor does anything replace "contact" or "restore": an id that
                // is there at the visitor's own request stays so.
                const mark = sessionIdMark(sessionId);
                const keepsItsReason =
                    !!mark &&
                    (basis === "unknown" ||
                        ((mark.basis === "contact" ||
                            mark.basis === "restore") &&
                            basis !== "contact" &&
                            basis !== "restore"));
                stampSessionId(
                    sessionId,
                    keepsItsReason ? mark!.basis : basis,
                    mark?.storedAt,
                );
                localStorage.setItem(SESSION_ID_STORAGE_KEY, sessionId);
            } catch (error) {
                console.warn(
                    "Failed to save session ID to localStorage:",
                    error,
                );
            }
        }
    }

    /**
     * Clear session ID from localStorage
     */
    private clearSessionIdFromStorage(): void {
        removeStoredSessionId();
    }

    /**
     * Tell the backend which cart was completed by the booking engine's own
     * ids for it, when there is no session id to say it with. Best-effort:
     * an engine that no longer exposes the cart on its confirmation page
     * leaves nothing to send.
     */
    private async reportCompletedByEngineIds(): Promise<void> {
        if (this._sessionId || !this.campaign) {
            return;
        }
        try {
            let ids: Record<string, unknown> | null = null;
            if (this.campaign.type === "synxis") {
                ids = this.getSynxisSessionIds();
            } else if (this.campaign.type === "elinapms") {
                ids = this.getElinapmsSessionIds();
            } else if (this.campaign.type === "bookvisit") {
                await this.withBasketTimeout(this.fetchBookVisitBasket());
                ids = (this as any)._bookvisitSessionIds ?? null;
            }
            if (!ids) {
                return;
            }
            await this.supabaseService.completeCartSessionByEngineIds({
                organization_id: this.options.organizationId,
                checkout_campaign_id: this.options.checkoutCampaignId,
                metadata: ids,
            });
            // The searched stay belongs to the booking just made.
            clearStay();
        } catch (error) {
            console.error("Error reporting completed checkout:", error);
        }
    }

    /**
     * Handle completed checkout by deleting the session from database and clearing localStorage
     */
    private async handleCompletedCheckout(): Promise<void> {
        if (!this._sessionId) {
            return;
        }

        try {
            // Delete the session from the database
            const deleted = await this.supabaseService.deleteCartSession(
                this._sessionId,
            );

            if (!deleted) {
                console.warn(
                    "Failed to delete completed checkout session from database",
                );
            }
        } catch (error) {
            console.error("Error deleting completed checkout session:", error);
        } finally {
            // Always clear the session from localStorage and memory, even if database deletion failed
            this.clearSessionIdFromStorage();
            this._sessionId = undefined;
            memorySessionId = undefined;
            // The searched stay belongs to the booking just made.
            clearStay();
        }
    }

    /**
     * Fetch basket data from BookVisit API
     */
    private async fetchBookVisitBasket(): Promise<{
        products: any[];
        total: number;
    } | null> {
        if (!this.campaign || this.campaign.type !== "bookvisit") {
            return null;
        }

        const channelId = this.campaign.config?.bookvisit?.channel_id;
        if (!channelId) {
            console.error("BookVisit channel_id not found in campaign config");
            return null;
        }

        try {
            const data = await new BookVisitClient(channelId).getBasket();
            if (!data) {
                return null;
            }
            // Basket / booking references, sent as `metadata` like the SynXis
            // and Elina scrapers do, so the backend can match this cart to the
            // PMS booking it becomes.
            const sessionIds = this.getBookVisitSessionIds(data);
            if (sessionIds) {
                (this as any)._bookvisitSessionIds = sessionIds;
            }
            return this.extractBookVisitProductsAndTotal(data);
        } catch (error) {
            console.error("Error fetching BookVisit basket:", error);
            return null;
        }
    }

    /**
     * Identifiers of a BookVisit basket: the basket/booking id from the API
     * response (field names differ between API versions, so several are
     * tried), plus `sbe_rc`/`basketId` from the page URL when present.
     * Never throws; null when nothing was found.
     */
    private getBookVisitSessionIds(data: any): {
        shoppingCartId: string | null;
        sbeRc: string | null;
        sbeRcDecoded: string | null;
        bookingReference: string | null;
        guestCountry: string | null;
    } | null {
        try {
            const text = (value: unknown): string | null =>
                typeof value === "string" && value.trim()
                    ? value.trim()
                    : typeof value === "number" && isFinite(value)
                      ? String(value)
                      : null;
            const booking = data?.booking ?? {};
            const bookingData = booking?.bookingData ?? {};
            const shoppingCartId =
                text(booking?.basketId) ??
                text(booking?.id) ??
                text(bookingData?.basketId) ??
                text(data?.basketId) ??
                text(data?.id);
            const bookingReference =
                text(bookingData?.bookingNumber) ??
                text(bookingData?.bookingCode) ??
                text(bookingData?.reservationNumber) ??
                text(booking?.bookingNumber) ??
                text(booking?.bookingCode);
            const guestCountry =
                text(bookingData?.customer?.countryCode) ??
                text(bookingData?.customer?.country) ??
                text(bookingData?.guest?.countryCode) ??
                text(booking?.customer?.countryCode);

            let sbeRc: string | null = null;
            let sbeRcDecoded: string | null = null;
            if (typeof window !== "undefined") {
                const params = new URLSearchParams(window.location.search);
                sbeRc = params.get("sbe_rc") ?? params.get("sbeRc");
                if (sbeRc) {
                    try {
                        sbeRcDecoded = atob(sbeRc);
                    } catch {
                        sbeRcDecoded = null;
                    }
                }
            }
            if (!shoppingCartId && !bookingReference && !sbeRc) {
                return null;
            }
            return {
                shoppingCartId,
                sbeRc,
                sbeRcDecoded,
                bookingReference,
                guestCountry,
            };
        } catch {
            return null;
        }
    }

    /**
     * Extract products and total from BookVisit API response
     */
    private extractBookVisitProductsAndTotal(data: any): {
        products: any[];
        total: number;
    } {
        const products: any[] = [];
        let total = 0;

        try {
            const bookingData = data?.booking?.bookingData;
            if (!bookingData) {
                return { products, total };
            }

            // Extract total price
            total = bookingData.totalPrice || 0;

            // Guest country (ISO code) when the basket carries it — a
            // nationality signal for booking reports, not contact details.
            const guestCountry =
                typeof bookingData.customer?.countryCode === "string"
                    ? bookingData.customer.countryCode
                    : typeof bookingData.customer?.country === "string"
                      ? bookingData.customer.country
                      : undefined;

            // Extract products from rooms
            const rooms = bookingData.rooms || [];
            const roomDescriptions = bookingData.roomDescriptions || [];
            const addOnDescriptions = bookingData.addOnDescriptions || [];

            rooms.forEach((room: any) => {
                // Find room description
                const roomDescription = roomDescriptions.find(
                    (desc: any) => desc.id === room.roomId,
                );

                // Calculate room price
                const roomPrice = room.totalPrice || 0;

                const imageUrl = roomDescription?.images?.[0]?.uri;
                const imagesUrls = roomDescription?.images?.map(
                    (image: any) => image.uri,
                );

                // Create product from room
                const product: any = {
                    id: room.roomId,
                    name: roomDescription?.name || "Room",
                    price: roomPrice,
                    quantity: 1,
                    type: "room",
                    startDate: room.startDate,
                    endDate: room.endDate,
                    roomConfig: room.roomConfig,
                    image: imageUrl,
                    images: imagesUrls,
                    ...(guestCountry ? { guestCountry } : {}),
                };

                // Add rate plan information if available
                if (room.priceInfo && room.priceInfo.length > 0) {
                    const ratePlanId = room.priceInfo[0].ratePlanId;
                    if (ratePlanId) {
                        product.ratePlanId = ratePlanId;
                    }
                    const ratePlanDescription =
                        bookingData.ratePlanDescriptions?.find(
                            (desc: any) => desc.id === ratePlanId,
                        );
                    if (ratePlanDescription) {
                        product.ratePlan = ratePlanDescription.name;
                    }
                }

                products.push(product);

                // Add mandatory add-ons as separate products if they have a price
                // Only include add-ons that are not included in the room rate or have a separate charge
                const mandatoryAddOns = room.mandatoryAddOns || [];

                mandatoryAddOns.forEach((addOn: any) => {
                    // Include add-ons that have a total price > 0 (charged separately)
                    const addOnTotalPrice = addOn.totalPrice || 0;
                    if (addOnTotalPrice > 0) {
                        const addOnDescription = addOnDescriptions.find(
                            (desc: any) => desc.id === addOn.addOnId,
                        );

                        products.push({
                            id: addOn.addOnId,
                            name: addOnDescription?.name || "Add-on",
                            price: addOnTotalPrice,
                            quantity: addOn.numberOfUnits || 1,
                            type: "addon",
                            roomId: room.roomId,
                            date: addOn.date,
                        });
                    }
                });
            });

            // Also include optional add-ons from bookingData if they exist
            const optionalAddOns = bookingData.optionalAddOns || [];

            optionalAddOns.forEach((addOn: any) => {
                const addOnTotalPrice = addOn.totalPrice || 0;
                if (addOnTotalPrice > 0) {
                    const addOnDescription = addOnDescriptions.find(
                        (desc: any) => desc.id === addOn.addOnId,
                    );

                    products.push({
                        id: addOn.addOnId,
                        name: addOnDescription?.name || "Add-on",
                        price: addOnTotalPrice,
                        quantity: addOn.numberOfUnits || 1,
                        type: "addon",
                        roomId: addOn.roomId,
                        date: addOn.date,
                    });
                }
            });
        } catch (error) {
            console.error(
                "Error extracting BookVisit products and total:",
                error,
            );
        }

        return { products, total };
    }

    /**
     * Put our contact section ("Kontaktinfo i tilfelle avbrudd") on
     * BookVisit's checkout. On unless the campaign sets
     * `config.bookvisit.autofields: false`.
     *
     * The section sits above BookVisit's own form and is where the e-mail
     * address and phone number of a cart session come from: BookVisit's own
     * contact fields are not read while it is on the page (see
     * InputDetector.setContactSource). What the visitor gives here is copied
     * to BookVisit's fields, and emptying a field here takes it off the
     * session again.
     */
    private injectBookVisitAutofields(inputMapping: InputMapping | null): void {
        if (typeof document === "undefined") {
            return;
        }

        const template = document.createElement("template");
        template.innerHTML = this.createBookVisitFormSection(
            this.getContactFields(inputMapping),
        );
        this.autofieldSection = template.content.querySelector<HTMLElement>(
            "[data-ei-autofields]",
        )!;
        this.attachContactListeners();

        // BookVisit renders main_content_container late, re-renders it (which
        // wipes out our section) and moves between steps without a page
        // load, so the page is watched rather than decided on once.
        if (typeof MutationObserver !== "undefined") {
            this.autofieldObserver = new MutationObserver(() =>
                this.syncAutofields(),
            );
            this.autofieldObserver.observe(document.body, {
                childList: true,
                subtree: true,
            });
        }

        this.syncAutofields();
    }

    /**
     * Stop keeping our contact section in sync with the page
     */
    private stopSyncingAutofields(): void {
        this.autofieldObserver?.disconnect();
        this.autofieldObserver = undefined;
        if (this.listenerRefreshTimer) {
            clearTimeout(this.listenerRefreshTimer);
            this.listenerRefreshTimer = undefined;
        }
    }

    /**
     * Keep our contact section at the top of BookVisit's checkout, and off
     * every other page
     */
    private syncAutofields(): void {
        const section = this.autofieldSection;
        if (!section) {
            return;
        }

        // Only relevant on checkout. Keep watching when off it, since SPA
        // navigation can bring the visitor (back) to checkout at any time.
        if (!this.isBookVisitCheckoutPage()) {
            if (section.parentElement) {
                section.remove();
            }
            // Left checkout without answering: asked again next time
            this.consentPopup.hide();
            return;
        }

        // BookVisit renders its form after the container, and again whenever
        // it re-renders, so the inputs on the page keep changing.
        this.scheduleListenerRefresh();

        const container = document.getElementById("main_content_container");

        // Not answered yet: the visitor is asked first, and the section
        // waits for the answer.
        if (CartConsent.needsAnswer()) {
            if (section.parentElement) {
                section.remove();
            }
            if (container) {
                this.askForCartConsent();
            }
            return;
        }
        this.consentPopup.hide();
        // The site asks for itself and has not reported a yes: no section.
        if (!CartConsent.isGranted() && !CartConsent.showsCheckbox()) {
            if (section.parentElement) {
                section.remove();
            }
            return;
        }
        // After a "no" the section is still there, with our checkbox unticked
        // next to the fields: nothing typed in it is captured or stored until
        // the box is ticked. After a "yes" the box is ticked, and unticking
        // it takes the yes back.
        this.syncSectionConsentCheckbox();

        // Not rendered yet (or being re-rendered), try again on the next change
        if (!container || section.parentElement === container) {
            return;
        }

        this.seedContactInputs();
        container.insertAdjacentElement("afterbegin", section);
        contactSectionShown = true;
        if (!this.hasTrackedAutofieldsShown) {
            this.hasTrackedAutofieldsShown = true;
            this.pushAutofieldsEvent("ei_autofields_shown");
        }
        // What the visitor gave before the form was (re-)rendered
        this.copyContactToCheckout();
    }

    /**
     * Listen on the inputs BookVisit has rendered since the last time, at
     * most a few times a second. Listening twice on one input is a no-op.
     */
    private scheduleListenerRefresh(): void {
        if (this.listenerRefreshTimer || !this.inputDetector) {
            return;
        }
        this.listenerRefreshTimer = setTimeout(() => {
            this.listenerRefreshTimer = undefined;
            this.inputDetector?.startListening();
        }, AbandonedCartTool.LISTENER_REFRESH_MS);
    }

    private static readonly LISTENER_REFRESH_MS = 250;

    /**
     * Push a GA4 custom event to the dataLayer when our contact section is
     * shown. ei_autofields lists its fields.
     */
    private pushAutofieldsEvent(event: "ei_autofields_shown"): void {
        try {
            const fields = Array.from(
                this.autofieldSection?.querySelectorAll<HTMLElement>(
                    "[data-ei-autofield]",
                ) ?? [],
            )
                .map((wrapper) => wrapper.dataset.eiAutofield)
                .join(",");
            const w = window as any;
            w.dataLayer = w.dataLayer || [];
            w.dataLayer.push({
                event,
                ...(fields ? { ei_autofields: fields } : {}),
            });
        } catch (error) {
            console.warn("Failed to push autofields event to dataLayer:", error);
        }
    }

    /**
     * Check whether the current page is BookVisit's checkout page
     */
    private isBookVisitCheckoutPage(): boolean {
        // Also matches a prefixed path, e.g. a language: /en/checkout
        return /\/checkout\/?$/.test(window.location.pathname);
    }

    /**
     * The contact fields of our section: always the e-mail address, and the
     * phone number unless the campaign's input mapping names contact fields
     * without it.
     */
    private getContactFields(inputMapping: InputMapping | null): string[] {
        const mapped = this.getFieldsToInclude(inputMapping);
        return mapped.includes("phoneNumber")
            ? ["email", "phoneNumber"]
            : ["email"];
    }

    /**
     * Determine which fields to include based on input_mapping
     */
    private getFieldsToInclude(inputMapping: InputMapping | null): string[] {
        const fields: string[] = [];
        const fieldMappings = inputMapping?.field_mappings || {};
        const inputSelectors = inputMapping?.inputs || [];

        // Check for firstName - values in field_mappings are system mappings (first_name)
        if (
            this.hasFieldMapping(fieldMappings, ["first_name"]) ||
            this.hasInputSelector(inputSelectors, [
                "firstName",
                "firstname",
                "first_name",
                "given-name",
            ])
        ) {
            fields.push("firstName");
        }

        // Check for lastName - values in field_mappings are system mappings (last_name)
        if (
            this.hasFieldMapping(fieldMappings, ["last_name"]) ||
            this.hasInputSelector(inputSelectors, [
                "lastName",
                "lastname",
                "last_name",
                "family-name",
            ])
        ) {
            fields.push("lastName");
        }

        // Check for email - values in field_mappings are system mappings (email)
        if (
            this.hasFieldMapping(fieldMappings, ["email"]) ||
            this.hasInputSelector(inputSelectors, [
                "email",
                "emailAddress",
                "email_address",
                "e-mail",
            ])
        ) {
            fields.push("email");
        }

        // Check for phoneNumber - values in field_mappings are system mappings (phone_number)
        if (
            this.hasFieldMapping(fieldMappings, ["phone_number"]) ||
            this.hasInputSelector(inputSelectors, [
                "phoneNumber",
                "phonenumber",
                "phone_number",
                "phone",
                "tel",
                "telephone",
            ])
        ) {
            fields.push("phoneNumber");
        }

        // If no fields found but autofields is enabled, include all four by default
        // This ensures we always inject something useful
        if (fields.length === 0) {
            return ["firstName", "lastName", "email", "phoneNumber"];
        }

        return fields;
    }

    /**
     * Check if any of the target field names exist in the field mappings
     * The values (not keys) represent the system mappings (first_name, last_name, phone_number, email)
     */
    private hasFieldMapping(
        fieldMappings: Record<string, string>,
        targetNames: string[],
    ): boolean {
        // Check the values (system mappings) primarily, as they represent the standardized field names
        for (const value of Object.values(fieldMappings)) {
            const valueLower = value.toLowerCase();
            for (const target of targetNames) {
                const targetLower = target.toLowerCase();
                // Primary check: value matches (system mapping)
                if (valueLower === targetLower) {
                    return true;
                }
            }
        }
        return false;
    }

    /**
     * Check if any of the target field names exist in the input selectors
     */
    private hasInputSelector(
        inputSelectors: string[],
        targetNames: string[],
    ): boolean {
        for (const selector of inputSelectors) {
            const selectorLower = selector.toLowerCase();
            for (const target of targetNames) {
                const targetLower = target.toLowerCase();
                if (selectorLower.includes(targetLower)) {
                    return true;
                }
            }
        }
        return false;
    }

    /**
     * Get localized text for the contact section
     */
    private getLocalizedText(
        key: "heading" | "email" | "phoneNumber",
    ): string {
        const locale = Locale.getUserLocale();

        // Translation map for email and phone number
        const translations: Record<string, Record<string, string>> = {
            heading: {
                en: "Contact details in case of interruption",
                nb: "Kontaktinfo i tilfelle avbrudd", // Norwegian Bokmål
                nn: "Kontaktinfo i tilfelle avbrudd", // Nynorsk browsers get Bokmål, like the sites themselves
                no: "Kontaktinfo i tilfelle avbrudd", // Norwegian (generic)
            },
            email: {
                en: "Email",
                nb: "E-post", // Norwegian Bokmål
                nn: "E-post", // Norwegian Nynorsk
                no: "E-post", // Norwegian (generic)
                sv: "E-post", // Swedish
                da: "E-mail", // Danish
                de: "E-Mail", // German
                fr: "E-mail", // French
                es: "Correo electrónico", // Spanish
                it: "E-mail", // Italian
                nl: "E-mail", // Dutch
                pl: "E-mail", // Polish
            },
            phoneNumber: {
                en: "Phone number",
                nb: "Telefonnummer", // Norwegian Bokmål
                nn: "Telefonnummer", // Norwegian Nynorsk
                no: "Telefonnummer", // Norwegian (generic)
                sv: "Telefonnummer", // Swedish
                da: "Telefonnummer", // Danish
                de: "Telefonnummer", // German
                fr: "Numéro de téléphone", // French
                es: "Número de teléfono", // Spanish
                it: "Numero di telefono", // Italian
                nl: "Telefoonnummer", // Dutch
                pl: "Numer telefonu", // Polish
            },
        };

        // Get translation for the locale, default to English if locale is unknown
        const localeTranslation = translations[key][locale];
        if (localeTranslation) {
            return localeTranslation;
        }

        // Default to English for unknown locales
        return translations[key]["en"] || key;
    }

    /**
     * Our contact section for BookVisit's checkout. The inputs have their own
     * names and ids, and are not `type="email"` / `type="tel"`, so neither
     * BookVisit's form code nor our checkout prefill takes them for
     * BookVisit's fields. Nothing here is required.
     */
    private createBookVisitFormSection(fields: string[]): string {
        const hasEmail = fields.includes("email");
        const hasPhone = fields.includes("phoneNumber");

        const heading = this.getLocalizedText("heading");
        const emailLabel = this.getLocalizedText("email");
        const phoneLabel = this.getLocalizedText("phoneNumber");

        const inputClass =
            "bv:box-border bv:flex bv:h-[40px] bv:w-full bv:pl-[14px] bv:rounded-bv_inputRoundedCorners bv:border-solid bv:bv_inputBorder bv:disabled:cursor-not-allowed bv:disabled:opacity-50 bv:font-bv_bodyFontFamily bv:text-bv_bodyFontSize bv:placeholder:text-bv_inputColor/70 bv:focus:outline-hidden! bv:focus:ring-2 bv:bg-bv_inputBackground bv:text-bv_inputColor";

        let inputFieldsHtml =
            '<div data-ei-autofield-grid class="bv:m-0 bv:grid bv:gap-[10px] bv:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] bv:mt-[20px] bv:bv_small:grid-cols-1">';

        if (hasEmail) {
            inputFieldsHtml += `
                <div data-ei-autofield="email" style="display: contents;">
                <label for="ei-contact-email" class="bv:sr-only">${emailLabel}</label>
                <div class="bv:relative bv:w-full">
                    <input id="ei-contact-email" data-ei-contact="emailAddress" autocomplete="email" inputmode="email" autocapitalize="off" spellcheck="false" class="${inputClass}" placeholder="${emailLabel}" type="text" name="ei-contact-email">
                </div>
                </div>
            `;
        }

        if (hasPhone) {
            inputFieldsHtml += `
                <div data-ei-autofield="phoneNumber" style="display: contents;">
                <div class="bv:relative">
                    <div class="bv:flex bv:flex-col bv:justify-start">
                        <div class="bv:flex bv:flex-row bv:flex-nowrap bv:items-center bv:justify-start bv:gap-[8px]">
                            <div class="bv:relative bv:m-0 bv:min-w-[80px] bv:max-w-[80px] bv:p-0">
                                <label for="ei-contact-phone-country-code" class="bv:sr-only">${phoneLabel}</label>
                                <span class="bv:absolute bv:left-[6px] bv:top-1/2 bv:z-2 bv:block bv:w-auto bv:-translate-y-1/2 bv:border-2 bv:border-solid bv:border-transparent bv:text-bv_inputColor bv:opacity-70 bv:shadow-none">
                                    <svg data-prefix="far" data-icon="plus" class="svg-inline--fa fa-plus " role="img" viewBox="0 0 448 512" aria-hidden="true">
                                        <path fill="currentColor" d="M248 56c0-13.3-10.7-24-24-24s-24 10.7-24 24l0 176-176 0c-13.3 0-24 10.7-24 24s10.7 24 24 24l176 0 0 176c0 13.3 10.7 24 24 24s24-10.7 24-24l0-176 176 0c13.3 0 24-10.7 24-24s-10.7-24-24-24l-176 0 0-176z"></path>
                                    </svg>
                                </span>
                                <div class="bv:relative bv:w-full">
                                    <input id="ei-contact-phone-country-code" data-ei-contact="phoneCountryCode" inputmode="numeric" aria-label="${phoneLabel} - country code" pattern="[0-9]*" autocomplete="tel-country-code" class="bv:box-border bv:flex bv:h-[40px] bv:w-full bv:rounded-bv_inputRoundedCorners bv:border-solid bv:bv_inputBorder bv:disabled:cursor-not-allowed bv:disabled:opacity-50 bv:font-bv_bodyFontFamily bv:text-bv_bodyFontSize bv:placeholder:text-bv_inputColor/70 bv:focus:outline-hidden! bv:focus:ring-2 bv:bg-bv_inputBackground bv:text-bv_inputColor bv:min-w-[80px] bv:max-w-[80px] bv:pl-[26px]" placeholder="" type="text" name="ei-contact-phone-country-code">
                                </div>
                            </div>
                            <label for="ei-contact-phone" class="bv:sr-only">${phoneLabel}</label>
                            <div class="bv:relative bv:w-full">
                                <input id="ei-contact-phone" data-ei-contact="phoneNumber" inputmode="tel" pattern="[0-9]*" autocomplete="tel-national" class="${inputClass}" placeholder="${phoneLabel}" type="text" name="ei-contact-phone">
                            </div>
                        </div>
                    </div>
                </div>
                </div>
            `;
        }

        inputFieldsHtml += "</div>";

        const sectionHtml = `
            <div data-ei-autofields class="bv:mx-0 bv:px-0 bv:pt-0 bv:pb-[40px] bv:w-full" aria-label="${heading}" role="group" style="scroll-margin-top: 20px;">
                <div class="bv:mb-[15px] bv:flex bv:items-center bv:justify-between bv:gap-[15px]">
                    <div data-orientation="horizontal" role="none" class="bv:bg-bv_dividerBorderColor bv:h-bv_dividerBorderWidth bv:w-full bv:flex-1"></div>
                    <p data-ei-autofields-heading class="bv:bv_text bv:font-bv_bodyBoldFontWeight bv:opacity-bv_bodyMutedOpacity bv:text-bv_bodyFontSize bv:font-bv_bodyFontFamily" role="group" tabindex="-1">${heading}</p>
                    <div data-orientation="horizontal" role="none" class="bv:bg-bv_dividerBorderColor bv:h-bv_dividerBorderWidth bv:w-full bv:flex-1"></div>
                </div>
                <div data-ei-autofields-card class="bv:rounded-bv_cardBorderRadius bv:border-bv_cardBorderWidth bv:border-bv_cardBorderColor bv:bg-bv_cardBackground bv:text-bv_cardColor bv:shadow-bv_cardBoxShadow bv_card bv:relative bv:border-solid bv:select-none [&_.bv_card]:bv:shadow-none [&_.bv_card]:bv:bg-bv_cardInnerBackground bv:p-[25px] bv:bv_small:p-[20px]">
                    ${inputFieldsHtml}
                </div>
            </div>
        `;

        return sectionHtml;
    }

    /**
     * Fetch basket data from SynXis cart API with dataLayer fallback
     */
    private async fetchSynxisBasket(): Promise<{
        products: any[];
        total: number;
    } | null> {
        if (!this.campaign || this.campaign.type !== "synxis") {
            return null;
        }

        const sessionIds = this.getSynxisSessionIds();
        if (sessionIds) {
            (this as any)._synxisSessionIds = sessionIds;
        }

        const cartResult = await this.fetchSynxisCartApi();
        if (cartResult) {
            return cartResult;
        }

        try {
            const dataLayer = this.getSynxisDataLayer();
            if (dataLayer && dataLayer.length > 0) {
                return this.extractSynxisProductsFromDataLayer(dataLayer);
            }
        } catch (error) {
            console.error("SynXis: dataLayer fallback failed:", error);
        }

        return null;
    }

    /**
     * Fetch basket data from SynXis cart REST API
     */
    private async fetchSynxisCartApi(): Promise<{
        products: any[];
        total: number;
    } | null> {
        const cartId = this.getCookie("shoppingCartId");
        if (!cartId) {
            console.warn("SynXis: No shoppingCartId cookie found");
            return null;
        }

        try {
            const resp = await fetch(
                `/gw/v1/cart/${cartId}?businesscontext=BE`,
                {
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json",
                        Accept: "application/json",
                    },
                },
            );

            if (!resp.ok) {
                console.error(
                    `SynXis cart API error: ${resp.status} ${resp.statusText}`,
                );
                return null;
            }

            const data = await resp.json();
            return this.extractSynxisCartApiData(data);
        } catch (error) {
            console.error("SynXis: Error fetching cart API:", error);
            return null;
        }
    }

    /**
     * Extract products and total from SynXis cart API response
     *
     * The /gw/v1/cart/ endpoint can return multiple pending reservations under
     * the same shoppingCartId cookie (accumulated from prior incomplete bookings).
     * We filter down to the reservation the user is actually checking out, matched
     * via the sbe_rc URL param (base64 UUID = reservation.id). Fallback: the
     * reservation with the highest itineraryNumber (most recently created).
     *
     * The API's Total.Amount is the list price, which doesn't reflect promo
     * discounts that the SBE applies client-side at reservation time. The root
     * `total` is picked in this order:
     *   1. the reservation captured from the SBE's own createReservation
     *      response (post-discount, see installSynxisReservationCapture)
     *   2. selectSynxisTotal(): the API total, or the DOM-visible price when it
     *      looks like a plausible promo on it
     * The DOM price is also exposed per-product as `actualTotal` for reference.
     *
     * Possible future fallback: the SBE's Redux store holds the same figure at
     * reservation.byId[<id>].Prices.Total.Total, but reaching it goes through
     * React internals, so it is deliberately not read here.
     */
    private extractSynxisCartApiData(data: any): {
        products: any[];
        total: number;
    } {
        const products: any[] = [];
        let total = 0;
        const activeIds: string[] = [];

        const actualTotal = this.getSynxisActualTotal();
        const sessionIds = (this as any)._synxisSessionIds as
            | { sbeRcDecoded?: string | null }
            | undefined;

        try {
            const shoppingCarts = data?.ShoppingCart || [];

            const allReservations: Array<{
                resv: any;
                itineraryNumber: string;
            }> = [];
            for (const cart of shoppingCarts) {
                const reservations =
                    cart?.UpdatedData?.itinerary?.reservations || [];
                for (const resv of reservations) {
                    allReservations.push({
                        resv,
                        itineraryNumber: cart?.Itemid || "",
                    });
                }
            }

            let activeReservations = allReservations;
            if (sessionIds?.sbeRcDecoded) {
                const matched = allReservations.filter(
                    ({ resv }) => resv.id === sessionIds.sbeRcDecoded,
                );
                if (matched.length > 0) {
                    activeReservations = matched;
                }
            }
            if (
                activeReservations === allReservations &&
                allReservations.length > 1
            ) {
                activeReservations = [...allReservations]
                    .sort((a, b) =>
                        b.itineraryNumber.localeCompare(a.itineraryNumber),
                    )
                    .slice(0, 1);
            }

            for (const { resv } of activeReservations) {
                const extras = resv.extrasFromShopping || {};
                const stay = resv.stayCriteria || {};
                const guests = resv.guestCriteria || {};
                const prices = extras.prices || {};
                const captured = this.getCapturedSynxisReservation(resv.id);
                if (resv.id) {
                    activeIds.push(String(resv.id));
                }

                const totalPrice =
                    prices?.Total?.Price?.Total?.AmountWithTaxesFees ||
                    prices?.Total?.Price?.Total?.Amount ||
                    prices?.Total?.Price?.Amount ||
                    0;

                const dailyPrices = (prices?.Daily || []).map((day: any) => ({
                    date: day.Date,
                    amount: day.Price?.Total?.Amount || day.Price?.Amount || 0,
                    amountWithTax: day.Price?.Total?.AmountWithTaxesFees || 0,
                    tax: day.Price?.Tax?.Amount || 0,
                    fees: day.Price?.Fees?.Amount || 0,
                    currency: day.Price?.CurrencyCode,
                    inventory: day.AvailableInventory,
                }));

                const product: any = {
                    id: resv.id,
                    confirmationNumber: resv.confirmationNumber,
                    itineraryNumber: resv.itineraryNumber,
                    name: extras.displayname || "Room",
                    roomCode: stay.roomCode,
                    rateCode: stay.rateCode,
                    price: totalPrice,
                    actualTotal: actualTotal,
                    discountedTotal: captured?.total ?? null,
                    originalTotal: captured?.originalTotal ?? null,
                    dailyRate: extras.amount || extras.amountWithTaxesFees,
                    currency: extras.currencyCode,
                    dailyPrices: dailyPrices,
                    taxes: prices?.Total?.Price?.Tax?.Amount || 0,
                    fees: prices?.Total?.Price?.Fees?.Amount || 0,
                    startDate: stay.startDate?.split("T")[0],
                    endDate: stay.endDate?.split("T")[0],
                    nights: dailyPrices.length || null,
                    adults: guests.numAdults || 1,
                    children: guests.numChildren || 0,
                    hotelId: String(resv.hotelId),
                    chainId: String(resv.chainId),
                    bedDescription: extras.bedDescription,
                    bedType: extras.bedType,
                    bedQuantity: extras.bedQuantity,
                    maxRoomSize: extras.maxRoomSize,
                    minRoomSize: extras.minRoomSize,
                    guestLimit: extras.guestLimit,
                    inventory: extras.inventory,
                    bookingPolicyCode: extras.bookingPolicyCode,
                    cancelPolicyCode: extras.cancelPolicyCode,
                    status: resv.status,
                    type: "room",
                    quantity: 1,
                    addons: resv.addOns || [],
                    image:
                        extras.coverImage ||
                        extras.imageUrls?.[0]?.Path ||
                        null,
                };

                products.push(product);
                total += totalPrice;
            }
        } catch (error) {
            console.error("SynXis: Error extracting cart API data:", error);
        }

        // A captured createReservation response is the price the checkout
        // summary renders from, so it wins when we have one for every active
        // reservation. Otherwise weigh the API total against the DOM price.
        const capturedTotals = activeIds.map(
            (id) => this.getCapturedSynxisReservation(id)?.total ?? null,
        );
        if (
            capturedTotals.length > 0 &&
            capturedTotals.every((t) => t !== null && t > 0)
        ) {
            total = capturedTotals.reduce<number>(
                (sum, t) => sum + (t as number),
                0,
            );
        } else {
            total = this.selectSynxisTotal(total, actualTotal);
        }

        return { products, total };
    }

    /**
     * Pick the root total from the cart API sum and the DOM-visible price.
     *
     * The API total is the list price and the default. The DOM price is
     * post-discount but parsed from locale-formatted text, so it only wins
     * when it looks like a plausible promo on the API total: above zero, no
     * higher than the API total (a promo never raises the price) and not cut
     * by half or more. Anything else is logged and ignored. With no API total
     * we take the DOM price, then the campaign average.
     */
    private selectSynxisTotal(
        apiTotal: number,
        domTotal: number | null,
    ): number {
        const dom = domTotal !== null && domTotal > 0 ? domTotal : null;

        if (apiTotal > 0) {
            if (dom !== null) {
                if (dom <= apiTotal && dom > apiTotal * 0.5) {
                    return dom;
                }
                console.warn(
                    `SynXis: Ignoring DOM total ${dom}, API total is ${apiTotal}`,
                );
            }
            return apiTotal;
        }

        if (dom !== null) {
            return dom;
        }
        return this.totalAverage || 0;
    }

    /**
     * Wrap window.fetch and XMLHttpRequest so the SBE's createReservation
     * response can be read as it goes past. The fetch Response is cloned and
     * the XHR body is read after loadend; the page's own handling is never
     * touched and nothing in here may throw. Installed once per page and only
     * useful when the script also runs on the room-selection page. With
     * nothing captured, extractSynxisCartApiData() silently falls back.
     */
    private installSynxisReservationCapture(): void {
        if (hasInstalledSynxisCapture || typeof window === "undefined") {
            return;
        }
        hasInstalledSynxisCapture = true;

        try {
            if (typeof window.fetch === "function") {
                const originalFetch = window.fetch;
                window.fetch = (
                    input: RequestInfo | URL,
                    init?: RequestInit,
                ) => {
                    const promise = originalFetch.call(window, input, init);
                    try {
                        const url =
                            typeof input === "string"
                                ? input
                                : input instanceof URL
                                  ? input.href
                                  : (input as Request)?.url;
                        if (this.isSynxisCreateReservationUrl(url)) {
                            promise.then(
                                (resp) =>
                                    this.readSynxisReservationResponse(resp),
                                () => {
                                    // The page handles its own failures
                                },
                            );
                        }
                    } catch {
                        // Capture must never affect the page's request
                    }
                    return promise;
                };
            }
        } catch (error) {
            console.warn("SynXis: Could not wrap fetch:", error);
        }

        try {
            const xhrProto =
                typeof XMLHttpRequest !== "undefined"
                    ? XMLHttpRequest.prototype
                    : null;
            if (xhrProto) {
                const originalOpen = xhrProto.open;
                const originalSend = xhrProto.send;
                const tool = this;
                xhrProto.open = function (
                    this: XMLHttpRequest,
                    ...args: any[]
                ) {
                    try {
                        (this as any).__eiSynxisUrl = String(args[1] ?? "");
                    } catch {
                        // Ignore, the request just won't be inspected
                    }
                    return (originalOpen as any).apply(this, args);
                };
                xhrProto.send = function (
                    this: XMLHttpRequest,
                    ...args: any[]
                ) {
                    try {
                        if (
                            tool.isSynxisCreateReservationUrl(
                                (this as any).__eiSynxisUrl,
                            )
                        ) {
                            this.addEventListener("loadend", () => {
                                try {
                                    const body =
                                        this.responseType === "" ||
                                        this.responseType === "text"
                                            ? JSON.parse(this.responseText)
                                            : this.response;
                                    tool.captureSynxisReservationResponse(body);
                                } catch {
                                    // Not JSON or not readable; nothing to keep
                                }
                            });
                        }
                    } catch {
                        // Capture must never affect the page's request
                    }
                    return (originalSend as any).apply(this, args);
                };
            }
        } catch (error) {
            console.warn("SynXis: Could not wrap XMLHttpRequest:", error);
        }
    }

    private isSynxisCreateReservationUrl(url: unknown): boolean {
        return (
            typeof url === "string" &&
            url.toLowerCase().includes(
                SYNXIS_CREATE_RESERVATION_PATH.toLowerCase(),
            )
        );
    }

    private readSynxisReservationResponse(resp: Response): void {
        try {
            if (!resp || !resp.ok) {
                return;
            }
            resp.clone()
                .json()
                .then(
                    (data) => this.captureSynxisReservationResponse(data),
                    () => {
                        // Not JSON; nothing to keep
                    },
                );
        } catch {
            // Never surface capture problems to the page
        }
    }

    /**
     * Pull { id, total, originalTotal, currency } out of a createReservation
     * response and keep it in memory + sessionStorage. The reservation may sit
     * at the root or inside a wrapper (e.g. Reservations[0]), so the node is
     * searched for rather than addressed. The first response's shape is logged
     * once so the real layout can be confirmed on a live checkout.
     */
    private captureSynxisReservationResponse(
        data: any,
    ): SynxisCapturedReservation | null {
        try {
            const found = this.findSynxisReservationNode(data);
            if (!found) {
                return null;
            }

            const node = found.node;
            const totals =
                node.Prices?.Total?.Total ?? node.prices?.Total?.Total ?? {};
            const id = node.Id ?? node.id;
            const total = Number(totals.AmountWithTaxesFees ?? totals.Amount);
            if (!id || !Number.isFinite(total) || total <= 0) {
                return null;
            }

            const original = Number(totals.OriginalAmount);
            const captured: SynxisCapturedReservation = {
                id: String(id),
                total,
                originalTotal:
                    totals.OriginalAmount != null && Number.isFinite(original)
                        ? original
                        : null,
                currency:
                    node.CurrencyCode ??
                    node.currencyCode ??
                    node.Prices?.Total?.CurrencyCode ??
                    totals.CurrencyCode ??
                    null,
                hasDiscount: node.hasDiscount ?? node.HasDiscount,
                promotionDiscount:
                    node.promotionDiscount ?? node.PromotionDiscount ?? null,
            };

            synxisCapturedReservations.set(captured.id, captured);
            // A reservation captured again may have changed.
            synxisStoredReservationIds.delete(captured.id);
            this.storeCapturedSynxisReservations();
            return captured;
        } catch (error) {
            console.warn(
                "SynXis: Could not read createReservation response:",
                error,
            );
            return null;
        }
    }

    /**
     * Find the first object that looks like a reservation (has an Id and
     * Prices.Total.Total), searching a few levels into wrappers and arrays.
     */
    private findSynxisReservationNode(
        data: any,
        path = "",
        depth = 0,
    ): { node: any; path: string } | null {
        if (!data || typeof data !== "object" || depth > 4) {
            return null;
        }

        const totals = data.Prices?.Total?.Total ?? data.prices?.Total?.Total;
        if (totals && typeof totals === "object" && (data.Id ?? data.id)) {
            return { node: data, path };
        }

        const entries: Array<[string, any]> = Array.isArray(data)
            ? data.map((value, index) => [String(index), value])
            : Object.entries(data);
        for (const [key, value] of entries) {
            if (!value || typeof value !== "object") {
                continue;
            }
            const hit = this.findSynxisReservationNode(
                value,
                path ? `${path}.${key}` : key,
                depth + 1,
            );
            if (hit) {
                return hit;
            }
        }
        return null;
    }

    /**
     * Captured reservation by id: memory first, then the sessionStorage copy
     * written on the room-selection page.
     */
    /**
     * Captured reservations go into sessionStorage (for the checkout page,
     * when that is a page load away) only once the visitor has agreed to
     * cart reminders or accepted marketing storage. Until then they are
     * held on the page.
     */
    private storeCapturedSynxisReservations(): void {
        if (
            synxisStoredReservationIds.size === synxisCapturedReservations.size ||
            !CartConsent.allowsStorage()
        ) {
            return;
        }
        synxisCapturedReservations.forEach((captured, id) => {
            if (synxisStoredReservationIds.has(id)) {
                return;
            }
            this.saveToSessionStorage(
                SYNXIS_RESV_STORAGE_PREFIX + id,
                JSON.stringify(captured),
            );
            synxisStoredReservationIds.add(id);
        });
    }

    private getCapturedSynxisReservation(
        id: string | null | undefined,
    ): SynxisCapturedReservation | null {
        if (!id) {
            return null;
        }
        const key = String(id);

        // The consent tool has no event for marketing: an acceptance given
        // since the reservation was read is picked up when it is used.
        this.storeCapturedSynxisReservations();

        const inMemory = synxisCapturedReservations.get(key);
        if (inMemory) {
            return inMemory;
        }

        const raw = this.getFromSessionStorage(SYNXIS_RESV_STORAGE_PREFIX + key);
        if (!raw) {
            return null;
        }
        try {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed.total === "number") {
                synxisCapturedReservations.set(key, parsed);
                synxisStoredReservationIds.add(key);
                return parsed;
            }
        } catch {
            // Corrupt entry; ignore it
        }
        return null;
    }

    /**
     * Read the cart total as rendered on the SynXis checkout page.
     * Accounts for promo/discount adjustments applied client-side that
     * aren't reflected in the /gw/v1/cart/ API response.
     */
    private getSynxisActualTotal(): number | null {
        if (typeof document === "undefined") {
            return null;
        }

        const priceEl = document.querySelector(".price-summary_price span");
        if (!priceEl?.textContent) {
            return null;
        }

        return this.parseSynxisPrice(priceEl.textContent);
    }

    /**
     * Parse a locale-formatted price string like "12 980,50 kr", "NOK 3,310"
     * or "12,980.50 kr". See parseLocalizedNumber for the separator rules.
     */
    private parseSynxisPrice(text: string): number | null {
        return this.parseLocalizedNumber(text);
    }

    /**
     * Parse a locale-formatted number. Everything but digits, ".", "," and
     * "-" is dropped first (currency codes, nbsp, narrow nbsp). With both "."
     * and "," present the rightmost one is the decimal mark. With only one
     * kind present it is a thousands separator when it occurs more than once
     * or when exactly three digits follow it ("3,310" is 3310, not 3.31);
     * otherwise it is the decimal mark ("980,5", "980.50").
     */
    private parseLocalizedNumber(
        text: string | null | undefined,
    ): number | null {
        if (text === null || text === undefined) {
            return null;
        }
        const cleaned = String(text).replace(/[^\d,.-]/g, "");
        if (!cleaned) {
            return null;
        }

        const lastDot = cleaned.lastIndexOf(".");
        const lastComma = cleaned.lastIndexOf(",");

        let normalized: string;
        if (lastDot !== -1 && lastComma !== -1) {
            normalized =
                lastDot > lastComma
                    ? cleaned.replace(/,/g, "")
                    : cleaned.replace(/\./g, "").replace(",", ".");
        } else if (lastDot === -1 && lastComma === -1) {
            normalized = cleaned;
        } else {
            const sep = lastDot !== -1 ? "." : ",";
            const last = Math.max(lastDot, lastComma);
            const count = cleaned.split(sep).length - 1;
            const digitsAfter = cleaned.length - last - 1;
            const isThousands = count > 1 || digitsAfter === 3;
            normalized = isThousands
                ? cleaned.split(sep).join("")
                : cleaned.replace(sep, ".");
        }

        const result = parseFloat(normalized);
        return isNaN(result) ? null : result;
    }

    /**
     * Get SynXis session identifiers from cookies and URL parameters
     */
    private getSynxisSessionIds(): {
        sbeSessionId: string | null;
        shoppingCartId: string | null;
        sbeRc: string | null;
        sbeRcDecoded: string | null;
    } | null {
        const sbeSessionId = this.getCookie("sbeSessionID");
        const shoppingCartId = this.getCookie("shoppingCartId");

        let sbeRc: string | null = null;
        let sbeRcDecoded: string | null = null;
        if (typeof window !== "undefined") {
            const params = new URLSearchParams(window.location.search);
            sbeRc = params.get("sbe_rc");
            if (sbeRc) {
                try {
                    sbeRcDecoded = atob(sbeRc);
                } catch {
                    // Invalid base64
                }
            }
        }

        if (!sbeSessionId && !shoppingCartId && !sbeRc) {
            return null;
        }

        return { sbeSessionId, shoppingCartId, sbeRc, sbeRcDecoded };
    }

    /**
     * Get SynXis-related entries from window.dataLayer (fallback)
     */
    private getSynxisDataLayer(): any[] | null {
        if (typeof window === "undefined") {
            return null;
        }

        const dataLayer = (window as any).dataLayer;
        if (!Array.isArray(dataLayer)) {
            return null;
        }

        return dataLayer.filter((entry: any) => {
            return (
                entry.Cart ||
                entry.ecommerce?.checkout ||
                entry.ecommerce?.items ||
                entry.HName ||
                entry.HOTEL_ID ||
                entry.event === "checkout" ||
                entry.event === "checkoutLoad" ||
                entry.event === "app" ||
                entry.event === "purchase" ||
                entry.event === "confirmation" ||
                entry.event === "rooms.add" ||
                entry.TotalCost != null
            );
        });
    }

    /**
     * Extract products and total from SynXis dataLayer entries (fallback)
     */
    private extractSynxisProductsFromDataLayer(dataLayerEntries: any[]): {
        products: any[];
        total: number;
    } {
        const products: any[] = [];
        let total = 0;

        try {
            const main =
                dataLayerEntries.find((e) => e.event === "checkout") ||
                dataLayerEntries.find((e) => e.event === "purchase") ||
                dataLayerEntries.find((e) => e.event === "app" && e.Cart) ||
                dataLayerEntries.find((e) => e.Cart) ||
                dataLayerEntries.find((e) => e.event === "app") ||
                {};

            total =
                main.TotalCostWithTax ||
                main.TotalCost ||
                main.ItineraryPrice ||
                this.totalAverage ||
                0;

            const cart: any[] = main.Cart || [];
            if (cart.length > 0) {
                cart.forEach((item: any) => {
                    products.push({
                        id: item.RoomCode || item.HOTEL_ID,
                        name: item.RoomName || "Room",
                        price: item.TotalCostWithTax || item.TotalCost || 0,
                        quantity: 1,
                        type: "room",
                        startDate: item.ArrivalDt,
                        endDate: item.DepartDt,
                        roomCode: item.RoomCode,
                        rateCode: item.RateCode,
                        rateName: item.RateName,
                        hotelName: item.HName,
                        hotelId: item.HOTEL_ID,
                        chainName: item.ChainNm,
                        chainId: item.CHAIN_ID,
                        nights: item.NightsQty,
                        adults: item.AdultQty,
                        children: item.ChildQty,
                        dailyRate: item.DailyRateWithTax || item.DailyRate,
                        currency: item.CurrCode,
                        taxes: item.Taxes || 0,
                        status: item.DetailedResvStatus || item.ResvStatus,
                    });
                });
            } else if (main.RoomCode || main.RoomName) {
                products.push({
                    id: main.RoomCode || main.HOTEL_ID,
                    name: main.RoomName || "Room",
                    price: total,
                    quantity: 1,
                    type: "room",
                    startDate: main.ArrivalDt,
                    endDate: main.DepartDt,
                    roomCode: main.RoomCode,
                    rateCode: main.RateCode,
                    rateName: main.RateName,
                    hotelName: main.HName,
                    hotelId: main.HOTEL_ID,
                    nights: main.NightsQty,
                    adults: main.AdultQty,
                    children: main.ChildQty,
                    dailyRate: main.ItineraryDailyRate,
                    currency: main.CurrCode,
                    taxes: main.Taxes || 0,
                });
            }
        } catch (error) {
            console.error("SynXis: Error extracting dataLayer data:", error);
        }

        return { products, total };
    }

    /**
     * Read basket data from an Elina PMS booking page (e.g. /Confirm/SignUpOnBooking).
     * Elina exposes everything we need directly in the DOM — no API call required.
     * Returns null if cart elements aren't on the page, so totalAverage is used instead.
     */
    private async fetchElinapmsBasket(): Promise<{
        products: any[];
        total: number;
    } | null> {
        if (!this.campaign || this.campaign.type !== "elinapms") {
            return null;
        }
        if (typeof document === "undefined") {
            return null;
        }

        try {
            const cartItems = document.querySelectorAll(
                ".shoppingCartItem.align-centre",
            );
            if (cartItems.length === 0) {
                return null;
            }

            // Capture Elina's server-side cart key. The browser-scoped
            // bookingShoppingCart_0 GUID is the only stable handle on this
            // cart — sending it lets the backend correlate sessions and build
            // a "return to /Confirm/SignUpOnBooking" CTA later.
            const sessionIds = this.getElinapmsSessionIds();
            if (sessionIds) {
                (this as any)._elinapmsSessionIds = sessionIds;
            }

            // The stay is on the page as ISO data attributes (data-startdate /
            // data-enddate / data-nights), read by Elina's own analytics
            // script too. Per item when the item carries them, else the
            // page-level block (one stay per cart). Exact, so safe for the
            // reminder e-mails, unlike a remembered URL search.
            const pageStay = this.readElinapmsStay(document);
            const products = Array.from(cartItems).map((el) => {
                const cart = el as HTMLElement;
                const stay = this.readElinapmsStay(cart) ?? pageStay;
                return {
                    id: cart.dataset.id,
                    name: cart.dataset.tagname,
                    price: this.parseElinapmsNumber(cart.dataset.tagprice),
                    quantity: 1,
                    type: "accommodation",
                    category: cart.dataset.tagcategory,
                    locationId: cart.dataset.accid,
                    ratePlanId: cart.dataset.rateruleId,
                    ...(stay ?? {}),
                };
            });

            const total = this.extractElinapmsTotal();
            return { products, total };
        } catch (error) {
            console.error("Error extracting Elina PMS basket:", error);
            return null;
        }
    }

    /**
     * Stay dates from an Elina element (or the document): the element's own
     * data-startdate/enddate, else the first descendant that carries them.
     * Only ISO dates are accepted; nights is computed when absent.
     */
    private readElinapmsStay(
        root: ParentNode & { dataset?: DOMStringMap },
    ): { startDate: string; endDate: string; nights: number } | null {
        try {
            const own = (root as HTMLElement).dataset;
            const holder: HTMLElement | null =
                own && own.startdate && own.enddate
                    ? (root as HTMLElement)
                    : (root.querySelector("[data-startdate][data-enddate]") as HTMLElement | null);
            if (!holder) return null;
            const iso = /^(\d{4})-(\d{2})-(\d{2})/;
            const start = iso.exec(holder.dataset.startdate ?? "");
            const end = iso.exec(holder.dataset.enddate ?? "");
            if (!start || !end) return null;
            const startDate = start[0];
            const endDate = end[0];
            const computed = Math.round(
                (Date.UTC(+end[1]!, +end[2]! - 1, +end[3]!) -
                    Date.UTC(+start[1]!, +start[2]! - 1, +start[3]!)) /
                    86_400_000,
            );
            if (computed < 1 || computed > 60) return null;
            const declared = Number(holder.dataset.nights);
            const nights =
                Number.isInteger(declared) && declared > 0 ? declared : computed;
            return { startDate, endDate, nights };
        } catch {
            return null;
        }
    }

    /**
     * Resolve the booking total from the Elina PMS booking page.
     * Prefers the hidden #Total form input (the value posted on submit).
     * Falls back to summing accommodation base + fees + addons, mirroring the
     * Elina dataLayer script used for begin_checkout tracking.
     */
    private extractElinapmsTotal(): number {
        const totalInput = document.getElementById(
            "Total",
        ) as HTMLInputElement | null;
        if (totalInput && totalInput.value) {
            const t = this.parseElinapmsNumber(totalInput.value);
            if (t > 0) return t;
        }

        const accommodationTotal =
            document.getElementById("accommodationTotal");
        if (!accommodationTotal) {
            return this.totalAverage;
        }

        const baseEl = accommodationTotal.querySelector(".formattedCurrency");
        const baseVal = baseEl
            ? this.parseElinapmsNumber(baseEl.textContent)
            : 0;

        const feesEl =
            accommodationTotal.querySelector<HTMLElement>(".plusFees");
        const feeVal = feesEl
            ? this.parseElinapmsNumber(feesEl.dataset.att)
            : 0;

        let addonsVal = 0;
        const addonsDiv = document.getElementById("addonsTotal");
        if (addonsDiv) {
            const addonsEl = addonsDiv.querySelector(".formattedCurrency");
            addonsVal = addonsEl
                ? this.parseElinapmsNumber(addonsEl.textContent)
                : 0;
        }

        return baseVal + feeVal + addonsVal;
    }

    /**
     * Read Elina PMS / Norgesbooking session identifiers from cookies.
     * bookingShoppingCart_0 is a server-side cart GUID; the browser sending
     * this cookie to /Confirm/SignUpOnBooking re-renders the original cart.
     */
    private getElinapmsSessionIds(): {
        bookingShoppingCart: string | null;
    } | null {
        const cart = this.getCookie("bookingShoppingCart_0");
        if (!cart) return null;
        return { bookingShoppingCart: cart };
    }

    /**
     * Parse a number string from the Elina PMS DOM. Handles both European
     * ("2 840,00" or "2&nbsp;840,00") and US ("2,840.00" and "2,840") formats,
     * see parseLocalizedNumber for the separator rules. Unparseable input is 0.
     */
    private parseElinapmsNumber(input: string | null | undefined): number {
        return this.parseLocalizedNumber(input) ?? 0;
    }

    /**
     * Get cookie value by name
     */
    private getCookie(name: string): string | null {
        if (typeof document === "undefined") {
            return null;
        }

        const value = `; ${document.cookie}`;
        const parts = value.split(`; ${name}=`);
        if (parts.length === 2) {
            return parts.pop()?.split(";").shift() || null;
        }
        return null;
    }

    /**
     * sessionStorage key for each contact input, by the BookVisit field it
     * stands in for. Read again on the payment page.
     */
    private static readonly CONTACT_STORAGE_KEYS: Record<string, string> = {
        emailAddress: "autofield_email",
        phoneCountryCode: "autofield_phoneCountryCode",
        phoneNumber: "autofield_phoneNumber",
    };

    /** Session content key for each contact input without a field mapping. */
    private static readonly CONTACT_DEFAULT_FIELDS: Record<string, string> = {
        emailAddress: "email",
        phoneCountryCode: "phoneCountryCode",
        phoneNumber: "phone_number",
    };

    private contactInput(kind: string): HTMLInputElement | null {
        return (
            this.autofieldSection?.querySelector<HTMLInputElement>(
                `input[data-ei-contact="${kind}"]`,
            ) ?? null
        );
    }

    private contactInputs(): HTMLInputElement[] {
        return Array.from(
            this.autofieldSection?.querySelectorAll<HTMLInputElement>(
                "input[data-ei-contact]",
            ) ?? [],
        );
    }

    /**
     * The session content key a contact input is stored under: the campaign's
     * field mapping for the BookVisit field it stands in for, so sessions
     * keep the keys they had when the address came from BookVisit's own form.
     */
    private contactFieldName(kind: string): string {
        return (
            this.campaign?.input_mapping?.field_mappings?.[kind] ??
            AbandonedCartTool.CONTACT_DEFAULT_FIELDS[kind] ??
            kind
        );
    }

    /**
     * Keep contact details for our contact section that were not typed into
     * it: the ones a restored cart was saved with. Never over a value the
     * visitor has given since.
     */
    public static rememberContact(contact: CheckoutContact): void {
        const { countryCode, number } = contact.phone
            ? CheckoutPrefill.splitPhone(contact)
            : { countryCode: null, number: "" };
        const values: Record<string, string | null | undefined> = {
            emailAddress: contact.email,
            phoneCountryCode: countryCode,
            phoneNumber: number,
        };
        try {
            for (const kind of Object.keys(values)) {
                const key = AbandonedCartTool.CONTACT_STORAGE_KEYS[kind]!;
                if (values[kind] && !sessionStorage.getItem(key)) {
                    sessionStorage.setItem(key, values[kind] as string);
                }
            }
        } catch {
            /* the contact is still filled into BookVisit's own fields */
        }
    }

    /**
     * Listen on our contact inputs. They are created once and kept while off
     * the page, so this runs once.
     */
    private attachContactListeners(): void {
        for (const input of this.contactInputs()) {
            input.addEventListener("input", this.boundSaveContactToStorage);
            input.addEventListener("blur", this.boundHandleContactBlur);
        }
    }

    /**
     * Put what the visitor already gave in this browser session into the
     * empty inputs of our section: typed here before a reload, typed into the
     * search box's e-mail field, or saved with a cart they restored. It shows
     * in the section, where they can take it back, and counts as given. It is
     * not uploaded by itself, only with the next thing the visitor fills in.
     */
    private seedContactInputs(): void {
        for (const input of this.contactInputs()) {
            if (input.value) {
                continue;
            }
            const kind = input.dataset.eiContact ?? "";
            const key = AbandonedCartTool.CONTACT_STORAGE_KEYS[kind];
            const stored =
                (key ? this.getFromSessionStorage(key) : null) ||
                (kind === "emailAddress"
                    ? SearchEmailTool.currentEmail()
                    : null);
            if (!stored) {
                continue;
            }
            input.value = stored;
            this.saveContactToStorage(input);
            this.inputDetector?.setField(this.contactFieldName(kind), stored, {
                silent: true,
            });
        }
    }

    private readonly boundSaveContactToStorage = (event: Event) =>
        this.saveContactToStorage(event.target as HTMLInputElement);

    private readonly boundHandleContactBlur = (event: Event) =>
        this.handleContactBlur(event);

    /** An emptied input forgets its stored value too. */
    private saveContactToStorage(input: HTMLInputElement): void {
        const key =
            AbandonedCartTool.CONTACT_STORAGE_KEYS[
                input.dataset.eiContact ?? ""
            ];
        if (!key) {
            return;
        }
        const value = input.value.trim();
        if (value) {
            // Not kept on the device before the visitor has agreed. What
            // is in the inputs then is stored when they do.
            if (!CartConsent.isGranted()) {
                return;
            }
            this.saveToSessionStorage(key, value);
            // A corrected address replaces the one from the search box, which
            // is otherwise filled into BookVisit's field again.
            if (
                input.dataset.eiContact === "emailAddress" &&
                SearchEmailTool.currentEmail() &&
                CheckoutPrefill.clean(value, null, null)?.email
            ) {
                SearchEmailTool.forgetEmail();
                this.saveToSessionStorage(SearchEmailTool.STORAGE_KEY, value);
            }
            return;
        }
        this.removeFromSessionStorage(key);
        // Or the search box's address would be put straight back
        if (input.dataset.eiContact === "emailAddress") {
            SearchEmailTool.forgetEmail();
        }
    }

    /**
     * A contact input the visitor filled in is stored on the cart session and
     * copied to BookVisit's own field. One they emptied is taken off the
     * session again: removing the address is how a visitor says they do not
     * want to be contacted about this cart.
     */
    private handleContactBlur(event: Event): void {
        const input = event.target as HTMLInputElement;
        this.saveContactToStorage(input);
        if (!this.inputDetector) {
            return;
        }

        const kind = input.dataset.eiContact ?? "";
        const value = input.value.trim();
        if (value) {
            // The country code belongs to the number: it may have been taken
            // off the session with an earlier, emptied number.
            const countryCode =
                kind === "phoneNumber"
                    ? this.contactInput("phoneCountryCode")?.value.trim()
                    : "";
            if (countryCode) {
                this.inputDetector.setField(
                    this.contactFieldName("phoneCountryCode"),
                    countryCode,
                    { silent: true },
                );
            }
            this.inputDetector.setField(this.contactFieldName(kind), value);
            this.copyContactToCheckout();
            return;
        }

        this.inputDetector.removeField(this.contactFieldName(kind));
        // A country code on its own is not a phone number.
        if (kind === "phoneNumber") {
            this.inputDetector.removeField(
                this.contactFieldName("phoneCountryCode"),
            );
        }
    }

    /**
     * Fill what the visitor gave us into BookVisit's own checkout fields, so
     * they do not type it twice. Fields they already filled are left alone.
     */
    private copyContactToCheckout(): void {
        if (!this.autofieldSection?.isConnected) {
            return;
        }
        const contact = CheckoutPrefill.clean(
            this.contactInput("emailAddress")?.value,
            this.contactInput("phoneNumber")?.value,
            this.contactInput("phoneCountryCode")?.value,
        );
        if (contact) {
            this.contactPrefill.fill(contact);
        }
    }

    // -----------------------------------------------------------------
    // Consent to cart reminders (see CartConsent)
    // -----------------------------------------------------------------

    /**
     * The visitor answered our question, the site reported an answer, or
     * marketing consent came or went.
     */
    private handleCartConsentChange(): void {
        const granted = CartConsent.isGranted();
        const changed = granted !== this.consentGranted;
        this.consentGranted = granted;
        if (granted) {
            // What was read from the booking engine before the visitor
            // agreed may be kept now.
            this.storeCapturedSynxisReservations();
            SearchEmailTool.storeHeldEmail();
            if (changed) {
                this.captureAfterConsent();
            }
        } else if (changed) {
            void this.withdrawCartConsent();
        } else {
            // A first "no" changes nothing here, but a cart may be stored
            // from an earlier visit or from the link the visitor came by.
            this.withdrawRefusedCart();
        }
        this.syncAutofields();
        this.syncPageConsent();
    }

    /**
     * The visitor agreed after they had started typing: what they gave is
     * now kept and uploaded, as it would have been had they agreed first.
     */
    private captureAfterConsent(): void {
        this.setWithdrawnSessionId(null);
        for (const input of this.contactInputs()) {
            if (input.value.trim()) {
                this.saveContactToStorage(input);
            }
        }
        if (this.inputDetector?.hasEmailOrPhoneNumber()) {
            this.debouncedHandleContentUpdate(
                this.inputDetector.getContent(),
                this._sessionId,
            );
        }
    }

    /**
     * The visitor took their yes back. Nothing more is uploaded (the gate in
     * handleContentUpdate), the contact details kept in this browser session
     * go, and a cart already captured is withdrawn on the backend so that no
     * reminder is sent for it.
     */
    private async withdrawCartConsent(): Promise<void> {
        if (this.isWithdrawing) {
            return;
        }
        this.isWithdrawing = true;
        try {
            await this.sendCartWithdrawal();
        } finally {
            this.isWithdrawing = false;
        }
    }

    /**
     * Withdraw a stored cart the visitor has said no to, when that has not
     * been done yet: the "no" came on another page, before this tool
     * started, as a first answer, or the request for it failed.
     */
    private withdrawRefusedCart(): void {
        if (
            this._sessionId &&
            !CartConsent.isGranted() &&
            CartConsent.isRefused() &&
            this.withdrawnSessionId() !== this._sessionId
        ) {
            void this.withdrawCartConsent();
        }
    }

    // The session the backend has confirmed as withdrawn, so that it is not
    // asked again on every page. Not personal: the id of an emptied session.
    private static readonly WITHDRAWN_KEY = "ei_cart_withdrawn";

    private withdrawnSessionId(): string | null {
        try {
            return localStorage.getItem(AbandonedCartTool.WITHDRAWN_KEY);
        } catch {
            return null;
        }
    }

    private setWithdrawnSessionId(sessionId: string | null): void {
        try {
            if (sessionId) {
                localStorage.setItem(AbandonedCartTool.WITHDRAWN_KEY, sessionId);
            } else {
                localStorage.removeItem(AbandonedCartTool.WITHDRAWN_KEY);
            }
        } catch {
            /* asked again on the next page */
        }
    }

    private async sendCartWithdrawal(): Promise<void> {
        if (this.debounceTimer) {
            clearTimeout(this.debounceTimer);
            this.debounceTimer = undefined;
        }
        this.pendingContentUpdate = undefined;
        for (const key of Object.values(AbandonedCartTool.CONTACT_STORAGE_KEYS)) {
            this.removeFromSessionStorage(key);
        }
        // An upload on its way must not land after the withdrawal.
        // The wait covers a slow basket fetch (8 s) and the upload after it.
        for (let i = 0; i < 250 && this.isSubmitting; i++) {
            await new Promise((resolve) => setTimeout(resolve, 100));
        }
        // What was uploaded is gone: a later yes uploads everything again.
        this.resetChangeTracking();
        const sessionId = this._sessionId;
        if (!sessionId || CartConsent.isGranted()) {
            return;
        }
        try {
            const response = await this.supabaseService.submitCartSession({
                organization_id: this.options.organizationId,
                checkout_campaign_id: this.options.checkoutCampaignId,
                id: sessionId,
                content: {},
                consent: CartConsent.withdrawal(),
            });
            // Only an answer from the backend settles it: a request that
            // failed is made again on the next page (withdrawRefusedCart).
            if (response?.success && !CartConsent.isGranted()) {
                this.setWithdrawnSessionId(sessionId);
            }
        } catch (error) {
            console.error("Error withdrawing cart consent:", error);
        }
    }

    /** Ask our own question, once at a time. */
    private askForCartConsent(): void {
        if (this.consentPopup.isVisible()) {
            return;
        }
        const config = CartConsent.settings();
        const resolved = resolveCartConsentTexts(config);
        this.consentPopup.show({
            config,
            resolved,
            onAccept: () => {
                this.pushConsentEvent("ei_cart_consent_granted", "popup");
                CartConsent.grant(
                    "popup",
                    popupConsentText(resolved.texts),
                    resolved.locale,
                );
            },
            onDecline: () => {
                this.pushConsentEvent("ei_cart_consent_declined", "popup");
                CartConsent.deny("popup");
            },
        });
        if (!this.hasTrackedConsentShown) {
            this.hasTrackedConsentShown = true;
            this.pushConsentEvent("ei_cart_consent_shown", "popup");
        }
    }

    /** Our checkbox, showing the answer the visitor has given. */
    private cartConsentCheckbox(): HTMLElement {
        if (!this.consentCheckbox) {
            const config = CartConsent.settings();
            const resolved = resolveCartConsentTexts(config);
            this.consentCheckbox = createCartConsentCheckbox({
                config,
                resolved,
                checked: CartConsent.ownAnswer() === "granted",
                onChange: (checked) => {
                    if (checked) {
                        this.pushConsentEvent(
                            "ei_cart_consent_granted",
                            "checkbox",
                        );
                        CartConsent.grant(
                            "checkbox",
                            resolved.texts.checkbox,
                            resolved.locale,
                        );
                    } else {
                        this.pushConsentEvent(
                            "ei_cart_consent_declined",
                            "checkbox",
                        );
                        CartConsent.deny("checkbox");
                    }
                },
            });
        }
        const input =
            this.consentCheckbox.querySelector<HTMLInputElement>("input");
        const checked = CartConsent.ownAnswer() === "granted";
        if (input && input.checked !== checked) {
            input.checked = checked;
        }
        return this.consentCheckbox;
    }

    /**
     * BookVisit: our checkbox inside the contact section, for visitors who
     * have answered our own question. Not for those whose yes came from the
     * site's consent tool: they change it there.
     */
    private syncSectionConsentCheckbox(): void {
        const card = this.autofieldSection?.querySelector<HTMLElement>(
            "[data-ei-autofields-card]",
        );
        if (!card) {
            return;
        }
        if (!CartConsent.showsCheckbox()) {
            if (this.consentCheckbox?.parentElement === card) {
                this.consentCheckbox.remove();
            }
            return;
        }
        const checkbox = this.cartConsentCheckbox();
        if (checkbox.parentElement !== card) {
            card.appendChild(checkbox);
        }
    }

    /**
     * Checkouts without our contact section: watch the page for its own
     * e-mail or phone field. Booking engines render their forms late and
     * without a page load.
     */
    private watchPageForContactFields(): void {
        if (typeof document === "undefined") {
            return;
        }
        if (typeof MutationObserver !== "undefined") {
            this.consentObserver = new MutationObserver(() => {
                if (this.consentSyncTimer) {
                    return;
                }
                this.consentSyncTimer = setTimeout(() => {
                    this.consentSyncTimer = undefined;
                    this.syncPageConsent();
                }, AbandonedCartTool.LISTENER_REFRESH_MS);
            });
            this.consentObserver.observe(document.body, {
                childList: true,
                subtree: true,
            });
        }
        document.addEventListener("focusin", this.boundNoteContactFocus, true);
        this.syncPageConsent();
    }

    private readonly boundNoteContactFocus = (event: Event) => {
        const target = event.target;
        if (
            target instanceof HTMLInputElement &&
            target !== this.engagedContactInput &&
            this.inputDetector?.isReadContactInput?.(target)
        ) {
            this.engagedContactInput = target;
            this.syncPageConsent();
        }
    };

    /**
     * Ask the visitor when the page has a contact field, and keep our
     * checkbox next to that field once they have answered.
     */
    private syncPageConsent(): void {
        if (!this.asksByPageFields || typeof document === "undefined") {
            return;
        }
        const anchor = this.pageConsentAnchor();
        if (!anchor) {
            this.consentPopup.hide();
            this.consentCheckbox?.remove();
            return;
        }
        if (CartConsent.needsAnswer()) {
            this.consentCheckbox?.remove();
            this.askForCartConsent();
            return;
        }
        this.consentPopup.hide();
        if (!CartConsent.showsCheckbox()) {
            this.consentCheckbox?.remove();
            return;
        }
        const checkbox = this.cartConsentCheckbox();
        if (anchor.nextElementSibling !== checkbox) {
            anchor.insertAdjacentElement("afterend", checkbox);
        }
    }

    /**
     * The element our checkbox goes after: the one the campaign names
     * (`config.consent.checkbox_selector`), or else the page's e-mail or
     * phone field together with the label and wrapper that hold only it.
     */
    private pageConsentAnchor(): HTMLElement | null {
        const selector = CartConsent.settings().checkbox_selector;
        if (typeof selector === "string" && selector.trim()) {
            try {
                const named = document.querySelector<HTMLElement>(selector);
                if (named) {
                    return named;
                }
            } catch {
                /* not a selector: the field is used instead */
            }
        }
        // A campaign that names its form or inputs is on its checkout when
        // a contact field of those is on the page. One that reads every
        // input is not: any page may have a newsletter or login field. For
        // those the visitor is asked when they go into a contact field, and
        // the checkbox goes by that field.
        const input = this.inputDetector?.hasMapping?.()
            ? this.inputDetector.findContactInput?.()
            : this.engagedContactInput?.isConnected
              ? this.engagedContactInput
              : null;
        if (!input) {
            return null;
        }
        const fieldsIn = (element: Element) =>
            Array.from(
                element.querySelectorAll("input, select, textarea"),
            ).filter(
                (field) => !field.closest("[data-ei-cart-consent-checkbox]"),
            ).length;
        // At most the label and the wrapper around the field: further up is
        // the page's own layout (the app root, a table row), where an extra
        // element does not belong.
        let anchor: HTMLElement = input;
        for (let level = 0; level < 2; level++) {
            const parent = anchor.parentElement;
            if (
                !parent ||
                parent === document.body ||
                parent.parentElement === document.body ||
                !/^(DIV|LABEL|SPAN|P)$/.test(parent.tagName) ||
                fieldsIn(parent) !== 1
            ) {
                break;
            }
            anchor = parent;
        }
        return anchor;
    }

    /** Whether the cart has anything in it, by the campaign's own source. */
    private async cartHasProducts(): Promise<boolean> {
        try {
            if (this.campaign?.type === "bookvisit") {
                const basket = await this.withBasketTimeout(
                    this.fetchBookVisitBasket(),
                );
                return (basket?.products.length ?? 0) > 0;
            }
            if (this.campaign?.type === "synxis") {
                const basket = await this.withBasketTimeout(
                    this.fetchSynxisBasket(),
                );
                return (basket?.products.length ?? 0) > 0;
            }
            if (this.campaign?.type === "elinapms") {
                const basket = await this.fetchElinapmsBasket();
                return (basket?.products.length ?? 0) > 0;
            }
            return (this.productDetector?.detectProducts() ?? []).length > 0;
        } catch {
            return false;
        }
    }

    /**
     * The visitor asked for a reminder in the popup shown on leaving: that
     * is their agreement, and the address goes on the cart like one typed
     * into the contact fields.
     */
    private captureExitEmail(email: string, text: string, locale: string): void {
        CartConsent.grant("exit_popup", text, locale);
        const ours = this.contactInput("emailAddress");
        if (ours && !ours.value.trim()) {
            ours.value = email;
            this.saveContactToStorage(ours);
        }
        this.inputDetector?.setField(
            this.contactFieldName("emailAddress"),
            email,
        );
    }

    private pushExitEvent(event: string): void {
        try {
            const w = window as any;
            w.dataLayer = w.dataLayer || [];
            w.dataLayer.push({ event });
        } catch (error) {
            console.warn("Failed to push exit event to dataLayer:", error);
        }
    }

    /** GA4 custom events for the consent question, like ei_autofields_shown. */
    private pushConsentEvent(
        event:
            | "ei_cart_consent_shown"
            | "ei_cart_consent_granted"
            | "ei_cart_consent_declined",
        via: "popup" | "checkbox",
    ): void {
        try {
            const w = window as any;
            w.dataLayer = w.dataLayer || [];
            w.dataLayer.push({ event, ei_cart_consent_via: via });
        } catch (error) {
            console.warn("Failed to push consent event to dataLayer:", error);
        }
    }

    /**
     * Check if we're on the payment page and fill in fields from sessionStorage
     */
    private checkAndFillPaymentPageFields(): void {
        if (typeof window === "undefined") {
            return;
        }

        const currentPath = window.location.pathname;
        if (!currentPath.includes("payment/netseasy")) {
            return;
        }

        // Wait for the payment page fields to be available (including in iframes)
        this.fillPaymentPageFields();
    }

    /**
     * Fill in payment page fields from sessionStorage
     * Handles both main document and iframe scenarios
     */
    private fillPaymentPageFields(): void {
        if (typeof document === "undefined") {
            return;
        }

        // Use a retry mechanism since the fields might not be immediately available
        // Increased retries and interval for iframe scenarios
        let retries = 0;
        const maxRetries = 30; // Increased for iframe loading
        const retryInterval = 300; // ms - increased for iframe loading

        // Helper function to search for inputs in a document (main or iframe)
        const searchAndFillInDocument = (doc: Document): boolean => {
            let allFieldsFound = true;

            // Fill email field
            const email = this.getFromSessionStorage("autofield_email");
            if (email) {
                const emailInput = doc.getElementById(
                    "registrationManualEmail",
                ) as HTMLInputElement;
                if (emailInput && !emailInput.value) {
                    emailInput.value = email;
                    // Trigger input event to notify the form
                    emailInput.dispatchEvent(
                        new Event("input", { bubbles: true }),
                    );
                    emailInput.dispatchEvent(
                        new Event("change", { bubbles: true }),
                    );
                } else if (!emailInput) {
                    allFieldsFound = false;
                }
            }

            // Fill phone number fields
            const phoneCountryCode = this.getFromSessionStorage(
                "autofield_phoneCountryCode",
            );
            const phoneNumber = this.getFromSessionStorage(
                "autofield_phoneNumber",
            );

            if (phoneCountryCode || phoneNumber) {
                // Find the country code hidden input
                const countryCodeInput = doc.querySelector<HTMLInputElement>(
                    'input[name="country-code"]',
                );
                if (countryCodeInput && phoneCountryCode) {
                    // Set the hidden input value
                    countryCodeInput.value = phoneCountryCode;
                    // Try to update the react-select component
                    countryCodeInput.dispatchEvent(
                        new Event("change", { bubbles: true }),
                    );

                    // Also try to find and update the react-select input field
                    const reactSelectInput =
                        doc.querySelector<HTMLInputElement>(
                            '#registrationManualPhonePrefix input[type="text"]',
                        );
                    if (reactSelectInput) {
                        reactSelectInput.value = phoneCountryCode;
                        reactSelectInput.dispatchEvent(
                            new Event("input", { bubbles: true }),
                        );
                        reactSelectInput.dispatchEvent(
                            new Event("change", { bubbles: true }),
                        );
                    }

                    // Try to find the react-select container and update display
                    const reactSelectContainer = doc.getElementById(
                        "registrationManualPhonePrefix",
                    );
                    if (reactSelectContainer) {
                        // Try to find the value display element and update it
                        const valueDisplay = reactSelectContainer.querySelector(
                            ".css-1yh68ch-singleValue",
                        );
                        if (valueDisplay) {
                            valueDisplay.textContent = phoneCountryCode;
                        }
                    }
                } else if (phoneCountryCode && !countryCodeInput) {
                    allFieldsFound = false;
                }

                // Fill the phone number field
                const phoneNumberInput = doc.getElementById(
                    "registrationManualPhoneNumber",
                ) as HTMLInputElement;
                if (
                    phoneNumberInput &&
                    phoneNumber &&
                    !phoneNumberInput.value
                ) {
                    phoneNumberInput.value = phoneNumber;
                    // Trigger input event to notify the form
                    phoneNumberInput.dispatchEvent(
                        new Event("input", { bubbles: true }),
                    );
                    phoneNumberInput.dispatchEvent(
                        new Event("change", { bubbles: true }),
                    );
                } else if (phoneNumber && !phoneNumberInput) {
                    allFieldsFound = false;
                }
            }

            return allFieldsFound;
        };

        const tryFillFields = () => {
            let allFieldsFound = true;

            // First, try to fill in the main document
            const mainDocFound = searchAndFillInDocument(document);
            if (!mainDocFound) {
                allFieldsFound = false;
            }

            // Also check all iframes in the document
            const iframes = document.querySelectorAll("iframe");
            let iframeFound = false;

            iframes.forEach((iframe) => {
                try {
                    // Try to access iframe content (may fail due to cross-origin restrictions)
                    const iframeDoc =
                        iframe.contentDocument ||
                        iframe.contentWindow?.document;
                    if (iframeDoc) {
                        const iframeDocFound =
                            searchAndFillInDocument(iframeDoc);
                        if (iframeDocFound) {
                            iframeFound = true;
                        } else {
                            allFieldsFound = false;
                        }
                    }
                } catch (error) {
                    // Cross-origin iframe - cannot access directly
                    // Try using postMessage as a workaround (requires iframe to listen for messages)
                    this.tryPostMessageToIframe(iframe);
                }
            });

            // If fields were found in either main doc or iframe, we're done
            if (mainDocFound || iframeFound) {
                allFieldsFound = true;
            }

            // If not all fields were found and we haven't exceeded retries, try again
            if (!allFieldsFound && retries < maxRetries) {
                retries++;
                setTimeout(tryFillFields, retryInterval);
            } else if (retries >= maxRetries && !allFieldsFound) {
                console.warn(
                    "Payment page fields not found after maximum retries. Fields may be in a cross-origin iframe or not yet loaded.",
                );
            }
        };

        // Start trying to fill fields
        tryFillFields();

        // Also set up MutationObserver to watch for dynamically added iframes
        this.setupIframeWatcher();
    }

    /**
     * Try to send data to cross-origin iframe using postMessage
     * Attempts multiple message formats in case the iframe uses different conventions
     */
    private tryPostMessageToIframe(iframe: HTMLIFrameElement): void {
        try {
            const email = this.getFromSessionStorage("autofield_email");
            const phoneCountryCode = this.getFromSessionStorage(
                "autofield_phoneCountryCode",
            );
            const phoneNumber = this.getFromSessionStorage(
                "autofield_phoneNumber",
            );

            // Only send if we have data to send
            if (!email && !phoneCountryCode && !phoneNumber) {
                return;
            }

            // Get iframe's origin for security
            let targetOrigin = "*";
            if (iframe.src) {
                try {
                    targetOrigin = new URL(iframe.src).origin;
                } catch (e) {
                    // If src is not a valid URL, use *
                }
            }

            // Check if this is a payment provider iframe
            const isDibsIframe =
                iframe.src?.includes("dibspayment.eu") ||
                iframe.src?.includes("dibs.") ||
                iframe.name?.toLowerCase().includes("dibs");

            const isNetsEasyIframe =
                iframe.src?.includes("netseasy") ||
                iframe.src?.includes("nets.eu") ||
                iframe.src?.includes("nexigroup.com") ||
                iframe.src?.includes("dibspayment.eu") || // Dibs is part of Nexi Group
                iframe.name?.toLowerCase().includes("nets") ||
                iframe.name?.toLowerCase().includes("easy");

            if (!iframe.contentWindow) {
                return;
            }

            // Try multiple message formats
            const messages = [
                // Format 1: Our standard format
                {
                    type: "ekteintelligens-autofill",
                    email: email || null,
                    phoneCountryCode: phoneCountryCode || null,
                    phoneNumber: phoneNumber || null,
                },
                // Format 2: Dibs/Nets Easy-specific formats
                ...(isDibsIframe || isNetsEasyIframe
                    ? [
                          {
                              type: "dibs-autofill",
                              email: email || null,
                              phoneCountryCode: phoneCountryCode || null,
                              phoneNumber: phoneNumber || null,
                          },
                          {
                              type: "nets-easy-autofill",
                              email: email || null,
                              phoneCountryCode: phoneCountryCode || null,
                              phoneNumber: phoneNumber || null,
                          },
                          {
                              action: "autofill",
                              data: {
                                  email: email || null,
                                  phoneCountryCode: phoneCountryCode || null,
                                  phoneNumber: phoneNumber || null,
                              },
                          },
                          {
                              event: "customer-data",
                              customer: {
                                  email: email || null,
                                  phone: phoneNumber
                                      ? `${phoneCountryCode || ""}${phoneNumber}`
                                      : null,
                                  phoneCountryCode: phoneCountryCode || null,
                              },
                          },
                      ]
                    : []),
                // Format 3: Generic autofill format
                {
                    action: "autofill-fields",
                    email: email || null,
                    phoneCountryCode: phoneCountryCode || null,
                    phoneNumber: phoneNumber || null,
                },
            ];

            // Send all message formats
            messages.forEach((message) => {
                try {
                    iframe.contentWindow!.postMessage(message, targetOrigin);
                } catch (e) {
                    // Ignore errors for individual messages
                }
            });
        } catch (error) {
            console.warn("Failed to send postMessage to iframe:", error);
        }
    }

    /**
     * Set up a MutationObserver to watch for dynamically added iframes
     */
    private setupIframeWatcher(): void {
        if (typeof document === "undefined") {
            return;
        }

        // Don't set up multiple observers
        if ((this as any)._iframeObserver) {
            return;
        }

        // Watch for new iframes being added to the DOM
        const observer = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                mutation.addedNodes.forEach((node) => {
                    if (node.nodeType === Node.ELEMENT_NODE) {
                        const element = node as HTMLElement;

                        // Check if the added node is an iframe
                        if (element.tagName === "IFRAME") {
                            const iframe = element as HTMLIFrameElement;
                            // Wait for iframe to load, then try to fill fields
                            iframe.addEventListener("load", () => {
                                setTimeout(() => {
                                    this.fillPaymentPageFields();
                                }, 500); // Give iframe content time to render
                            });
                        }

                        // Also check for iframes nested inside the added node
                        const nestedIframes =
                            element.querySelectorAll("iframe");
                        nestedIframes.forEach((iframe) => {
                            iframe.addEventListener("load", () => {
                                setTimeout(() => {
                                    this.fillPaymentPageFields();
                                }, 500);
                            });
                        });
                    }
                });
            });
        });

        // Start observing (wait for body if not ready)
        if (document.body) {
            observer.observe(document.body, {
                childList: true,
                subtree: true,
            });
        } else {
            // Wait for DOM to be ready
            document.addEventListener("DOMContentLoaded", () => {
                if (document.body) {
                    observer.observe(document.body, {
                        childList: true,
                        subtree: true,
                    });
                }
            });
        }

        // Store observer so we can disconnect it later if needed
        (this as any)._iframeObserver = observer;
    }

    /**
     * Save value to sessionStorage
     */
    private saveToSessionStorage(key: string, value: string): void {
        if (typeof window !== "undefined" && window.sessionStorage) {
            try {
                sessionStorage.setItem(key, value);
            } catch (error) {
                console.warn(
                    `Failed to save to sessionStorage (${key}):`,
                    error,
                );
            }
        }
    }

    private removeFromSessionStorage(key: string): void {
        if (typeof window !== "undefined" && window.sessionStorage) {
            try {
                sessionStorage.removeItem(key);
            } catch (error) {
                console.warn(
                    `Failed to remove from sessionStorage (${key}):`,
                    error,
                );
            }
        }
    }

    /**
     * Get value from sessionStorage
     */
    private getFromSessionStorage(key: string): string | null {
        if (typeof window !== "undefined" && window.sessionStorage) {
            try {
                return sessionStorage.getItem(key);
            } catch (error) {
                console.warn(
                    `Failed to get from sessionStorage (${key}):`,
                    error,
                );
                return null;
            }
        }
        return null;
    }

    /**
     * Set up listener for URL changes (for SPA navigation)
     */
    private setupUrlChangeListener(): void {
        if (typeof window === "undefined") {
            return;
        }

        // Check on initial load
        this.checkAndFillPaymentPageFields();

        // Listen for popstate events (back/forward navigation)
        window.addEventListener("popstate", () => {
            setTimeout(() => {
                this.checkAndFillPaymentPageFields();
            }, 100);
        });

        // Use MutationObserver to detect URL changes in SPAs
        // This watches for changes to the history API
        let lastUrl = window.location.href;
        const urlCheckInterval = setInterval(() => {
            const currentUrl = window.location.href;
            if (currentUrl !== lastUrl) {
                lastUrl = currentUrl;
                this.checkAndFillPaymentPageFields();
                // In case the navigation did not change the DOM (yet)
                this.syncAutofields();
            }
        }, 500);

        // Store interval ID so we can clear it on destroy
        (this as any)._urlCheckInterval = urlCheckInterval;
    }
}
