import { SDKOptions, CheckoutContact } from '../types';

export declare const SESSION_ID_MAX_AGE_MS: number;
type SessionIdBasis = "consent" | "contact" | "restore" | "always" | "unknown";
export declare class AbandonedCartTool {
    private options;
    private supabaseService;
    private inputDetector?;
    private productDetector?;
    private totalExtractor?;
    private campaign?;
    private totalAverage;
    private _sessionId?;
    private isInitialized;
    private previousContent;
    private previousProducts;
    private previousTotal;
    private debounceTimer?;
    private pendingContentUpdate?;
    private isSubmitting;
    private autofieldSection?;
    private autofieldObserver?;
    private listenerRefreshTimer?;
    private contactPrefill;
    private hasTrackedAutofieldsShown;
    private consentPopup;
    private consentCheckbox?;
    private stopFollowingCartConsent?;
    private consentGranted;
    private hasTrackedConsentShown;
    private asksByPageFields;
    private consentObserver?;
    private consentSyncTimer?;
    private engagedContactInput?;
    private isWithdrawing;
    private exitIntent?;
    constructor(options: SDKOptions);
    initialize(): Promise<boolean>;
    /**
     * Debounced version of handleContentUpdate to prevent multiple rapid calls
     * from auto-fill operations from creating multiple session IDs
     */
    private debouncedHandleContentUpdate;
    private handleContentUpdate;
    /**
     * No session yet and no e-mail address or phone number to start one
     * with: the visitor took their contact details back before anything was
     * uploaded.
     */
    private hasNothingToStartWith;
    /**
     * Add the captured stay to the analytics JSON as `ei_stay`, next to
     * `enhanced_insights`. Only when analytics is being sent at all (consent),
     * so the stay never travels on its own.
     */
    private withStay;
    /**
     * The submission lock is held while the basket is fetched, so a basket
     * request that hangs must not hold it indefinitely. On timeout the update
     * goes out without basket data — the same path as a failed basket fetch.
     */
    private withBasketTimeout;
    private static readonly BASKET_FETCH_TIMEOUT_MS;
    private hasContentChanged;
    destroy(): void;
    getContent(): Record<string, any>;
    hasEmailOrPhone(): boolean;
    getSessionId(): string | undefined;
    /**
     * Reset the change tracking to force the next update to be uploaded
     * Useful for testing or when you want to ensure the latest data is uploaded
     */
    resetChangeTracking(): void;
    /**
     * The session id from this page load, or else the one kept on the device
     */
    private loadSessionIdFromStorage;
    /**
     * Save session ID to localStorage. Public so a restored cart can adopt
     * its original session before this tool initializes: the visitor asked
     * for that cart back by opening its link, and the restore moves on to
     * checkout with a page load.
     */
    static saveSessionIdToStorage(sessionId: string, basis?: SessionIdBasis): void;
    /**
     * Clear session ID from localStorage
     */
    private clearSessionIdFromStorage;
    /**
     * Tell the backend which cart was completed by the booking engine's own
     * ids for it, when there is no session id to say it with. Best-effort:
     * an engine that no longer exposes the cart on its confirmation page
     * leaves nothing to send.
     */
    private reportCompletedByEngineIds;
    /**
     * Handle completed checkout by deleting the session from database and clearing localStorage
     */
    private handleCompletedCheckout;
    /**
     * Fetch basket data from BookVisit API
     */
    private fetchBookVisitBasket;
    /**
     * Identifiers of a BookVisit basket: the basket/booking id from the API
     * response (field names differ between API versions, so several are
     * tried), plus `sbe_rc`/`basketId` from the page URL when present.
     * Never throws; null when nothing was found.
     */
    private getBookVisitSessionIds;
    /**
     * Extract products and total from BookVisit API response
     */
    private extractBookVisitProductsAndTotal;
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
    private injectBookVisitAutofields;
    /**
     * Stop keeping our contact section in sync with the page
     */
    private stopSyncingAutofields;
    /**
     * Keep our contact section at the top of BookVisit's checkout, and off
     * every other page
     */
    private syncAutofields;
    /**
     * Listen on the inputs BookVisit has rendered since the last time, at
     * most a few times a second. Listening twice on one input is a no-op.
     */
    private scheduleListenerRefresh;
    private static readonly LISTENER_REFRESH_MS;
    /**
     * Push a GA4 custom event to the dataLayer when our contact section is
     * shown. ei_autofields lists its fields.
     */
    private pushAutofieldsEvent;
    /**
     * Check whether the current page is BookVisit's checkout page
     */
    private isBookVisitCheckoutPage;
    /**
     * The contact fields of our section: always the e-mail address, and the
     * phone number unless the campaign's input mapping names contact fields
     * without it.
     */
    private getContactFields;
    /**
     * Determine which fields to include based on input_mapping
     */
    private getFieldsToInclude;
    /**
     * Check if any of the target field names exist in the field mappings
     * The values (not keys) represent the system mappings (first_name, last_name, phone_number, email)
     */
    private hasFieldMapping;
    /**
     * Check if any of the target field names exist in the input selectors
     */
    private hasInputSelector;
    /**
     * Get localized text for the contact section
     */
    private getLocalizedText;
    /**
     * Our contact section for BookVisit's checkout. The inputs have their own
     * names and ids, and are not `type="email"` / `type="tel"`, so neither
     * BookVisit's form code nor our checkout prefill takes them for
     * BookVisit's fields. Nothing here is required.
     */
    private createBookVisitFormSection;
    /**
     * Fetch basket data from SynXis cart API with dataLayer fallback
     */
    private fetchSynxisBasket;
    /**
     * Fetch basket data from SynXis cart REST API
     */
    private fetchSynxisCartApi;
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
    private extractSynxisCartApiData;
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
    private selectSynxisTotal;
    /**
     * Wrap window.fetch and XMLHttpRequest so the SBE's createReservation
     * response can be read as it goes past. The fetch Response is cloned and
     * the XHR body is read after loadend; the page's own handling is never
     * touched and nothing in here may throw. Installed once per page and only
     * useful when the script also runs on the room-selection page. With
     * nothing captured, extractSynxisCartApiData() silently falls back.
     */
    private installSynxisReservationCapture;
    private isSynxisCreateReservationUrl;
    private readSynxisReservationResponse;
    /**
     * Pull { id, total, originalTotal, currency } out of a createReservation
     * response and keep it in memory + sessionStorage. The reservation may sit
     * at the root or inside a wrapper (e.g. Reservations[0]), so the node is
     * searched for rather than addressed. The first response's shape is logged
     * once so the real layout can be confirmed on a live checkout.
     */
    private captureSynxisReservationResponse;
    /**
     * Find the first object that looks like a reservation (has an Id and
     * Prices.Total.Total), searching a few levels into wrappers and arrays.
     */
    private findSynxisReservationNode;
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
    private storeCapturedSynxisReservations;
    private getCapturedSynxisReservation;
    /**
     * Read the cart total as rendered on the SynXis checkout page.
     * Accounts for promo/discount adjustments applied client-side that
     * aren't reflected in the /gw/v1/cart/ API response.
     */
    private getSynxisActualTotal;
    /**
     * Parse a locale-formatted price string like "12 980,50 kr", "NOK 3,310"
     * or "12,980.50 kr". See parseLocalizedNumber for the separator rules.
     */
    private parseSynxisPrice;
    /**
     * Parse a locale-formatted number. Everything but digits, ".", "," and
     * "-" is dropped first (currency codes, nbsp, narrow nbsp). With both "."
     * and "," present the rightmost one is the decimal mark. With only one
     * kind present it is a thousands separator when it occurs more than once
     * or when exactly three digits follow it ("3,310" is 3310, not 3.31);
     * otherwise it is the decimal mark ("980,5", "980.50").
     */
    private parseLocalizedNumber;
    /**
     * Get SynXis session identifiers from cookies and URL parameters
     */
    private getSynxisSessionIds;
    /**
     * Get SynXis-related entries from window.dataLayer (fallback)
     */
    private getSynxisDataLayer;
    /**
     * Extract products and total from SynXis dataLayer entries (fallback)
     */
    private extractSynxisProductsFromDataLayer;
    /**
     * Read basket data from an Elina PMS booking page (e.g. /Confirm/SignUpOnBooking).
     * Elina exposes everything we need directly in the DOM — no API call required.
     * Returns null if cart elements aren't on the page, so totalAverage is used instead.
     */
    private fetchElinapmsBasket;
    /**
     * Stay dates from an Elina element (or the document): the element's own
     * data-startdate/enddate, else the first descendant that carries them.
     * Only ISO dates are accepted; nights is computed when absent.
     */
    private readElinapmsStay;
    /**
     * Resolve the booking total from the Elina PMS booking page.
     * Prefers the hidden #Total form input (the value posted on submit).
     * Falls back to summing accommodation base + fees + addons, mirroring the
     * Elina dataLayer script used for begin_checkout tracking.
     */
    private extractElinapmsTotal;
    /**
     * Read Elina PMS / Norgesbooking session identifiers from cookies.
     * bookingShoppingCart_0 is a server-side cart GUID; the browser sending
     * this cookie to /Confirm/SignUpOnBooking re-renders the original cart.
     */
    private getElinapmsSessionIds;
    /**
     * Parse a number string from the Elina PMS DOM. Handles both European
     * ("2 840,00" or "2&nbsp;840,00") and US ("2,840.00" and "2,840") formats,
     * see parseLocalizedNumber for the separator rules. Unparseable input is 0.
     */
    private parseElinapmsNumber;
    /**
     * Get cookie value by name
     */
    private getCookie;
    /**
     * sessionStorage key for each contact input, by the BookVisit field it
     * stands in for. Read again on the payment page.
     */
    private static readonly CONTACT_STORAGE_KEYS;
    /** Session content key for each contact input without a field mapping. */
    private static readonly CONTACT_DEFAULT_FIELDS;
    private contactInput;
    private contactInputs;
    /**
     * The session content key a contact input is stored under: the campaign's
     * field mapping for the BookVisit field it stands in for, so sessions
     * keep the keys they had when the address came from BookVisit's own form.
     */
    private contactFieldName;
    /**
     * Keep contact details for our contact section that were not typed into
     * it: the ones a restored cart was saved with. Never over a value the
     * visitor has given since.
     */
    static rememberContact(contact: CheckoutContact): void;
    /**
     * Listen on our contact inputs. They are created once and kept while off
     * the page, so this runs once.
     */
    private attachContactListeners;
    /**
     * Put what the visitor already gave in this browser session into the
     * empty inputs of our section: typed here before a reload, typed into the
     * search box's e-mail field, or saved with a cart they restored. It shows
     * in the section, where they can take it back, and counts as given. It is
     * not uploaded by itself, only with the next thing the visitor fills in.
     */
    private seedContactInputs;
    private readonly boundSaveContactToStorage;
    private readonly boundHandleContactBlur;
    /** An emptied input forgets its stored value too. */
    private saveContactToStorage;
    /**
     * A contact input the visitor filled in is stored on the cart session and
     * copied to BookVisit's own field. One they emptied is taken off the
     * session again: removing the address is how a visitor says they do not
     * want to be contacted about this cart.
     */
    private handleContactBlur;
    /**
     * Fill what the visitor gave us into BookVisit's own checkout fields, so
     * they do not type it twice. Fields they already filled are left alone.
     */
    private copyContactToCheckout;
    /**
     * The visitor answered our question, the site reported an answer, or
     * marketing consent came or went.
     */
    private handleCartConsentChange;
    /**
     * The visitor agreed after they had started typing: what they gave is
     * now kept and uploaded, as it would have been had they agreed first.
     */
    private captureAfterConsent;
    /**
     * The visitor took their yes back. Nothing more is uploaded (the gate in
     * handleContentUpdate), the contact details kept in this browser session
     * go, and a cart already captured is withdrawn on the backend so that no
     * reminder is sent for it.
     */
    private withdrawCartConsent;
    /**
     * Withdraw a stored cart the visitor has said no to, when that has not
     * been done yet: the "no" came on another page, before this tool
     * started, as a first answer, or the request for it failed.
     */
    private withdrawRefusedCart;
    private static readonly WITHDRAWN_KEY;
    private withdrawnSessionId;
    private setWithdrawnSessionId;
    private sendCartWithdrawal;
    /** Ask our own question, once at a time. */
    private askForCartConsent;
    /** Our checkbox, showing the answer the visitor has given. */
    private cartConsentCheckbox;
    /**
     * BookVisit: our checkbox inside the contact section, for visitors who
     * have answered our own question. Not for those whose yes came from the
     * site's consent tool: they change it there.
     */
    private syncSectionConsentCheckbox;
    /**
     * Checkouts without our contact section: watch the page for its own
     * e-mail or phone field. Booking engines render their forms late and
     * without a page load.
     */
    private watchPageForContactFields;
    private readonly boundNoteContactFocus;
    /**
     * Ask the visitor when the page has a contact field, and keep our
     * checkbox next to that field once they have answered.
     */
    private syncPageConsent;
    /**
     * The element our checkbox goes after: the one the campaign names
     * (`config.consent.checkbox_selector`), or else the page's e-mail or
     * phone field together with the label and wrapper that hold only it.
     */
    private pageConsentAnchor;
    /** Whether the cart has anything in it, by the campaign's own source. */
    private cartHasProducts;
    /**
     * The visitor asked for a reminder in the popup shown on leaving: that
     * is their agreement, and the address goes on the cart like one typed
     * into the contact fields.
     */
    private captureExitEmail;
    private pushExitEvent;
    /** GA4 custom events for the consent question, like ei_autofields_shown. */
    private pushConsentEvent;
    /**
     * Check if we're on the payment page and fill in fields from sessionStorage
     */
    private checkAndFillPaymentPageFields;
    /**
     * Fill in payment page fields from sessionStorage
     * Handles both main document and iframe scenarios
     */
    private fillPaymentPageFields;
    /**
     * Try to send data to cross-origin iframe using postMessage
     * Attempts multiple message formats in case the iframe uses different conventions
     */
    private tryPostMessageToIframe;
    /**
     * Set up a MutationObserver to watch for dynamically added iframes
     */
    private setupIframeWatcher;
    /**
     * Save value to sessionStorage
     */
    private saveToSessionStorage;
    private removeFromSessionStorage;
    /**
     * Get value from sessionStorage
     */
    private getFromSessionStorage;
    /**
     * Set up listener for URL changes (for SPA navigation)
     */
    private setupUrlChangeListener;
}
export {};
//# sourceMappingURL=abandoned-cart.d.ts.map