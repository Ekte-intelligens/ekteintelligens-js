export interface SDKOptions {
    organizationId: string;
    checkoutCampaignId: string;
    pipelineCampaignId?: string;
    supabaseUrl?: string; // Optional - will use your backend by default
    supabaseAnonKey?: string; // Optional - will use your backend by default
    features?: {
        abandonedCart?: boolean;
        organizationPipeline?: boolean;
        enhancedInsights?: boolean;
        /**
         * Remember the check-in / check-out dates a visitor searched for
         * (listing-page URL params such as `from`/`to`, `start`/`end`,
         * `checkin`/`checkout`) and attach them to cart sessions whose
         * products carry no dates, plus `ei_stay` in the analytics payload.
         * Defaults to true. Persistence follows the analytics consent gate.
         */
        stayCapture?: boolean;
        /**
         * BookVisit: when a visitor arrives from an abandoned-cart link
         * (`?s=`) and their BookVisit session has expired, rebuild the cart
         * from the stored session and continue to add-ons. Also needs
         * `config.bookvisit.restore: true` on the checkout campaign.
         */
        cartRestore?: boolean;
        /**
         * BookVisit: an email field in the search box, below the guest
         * picker, whose value is filled into the checkout form. Switched on
         * per hotel with `config.bookvisit.search_email: true` on the
         * checkout campaign; set this to `false` to keep it off for a site.
         * Left unset, it follows the campaign switch on sites with
         * `abandonedCart` on.
         */
        searchEmail?: boolean;
    };
    config?: {
        completedCheckout?: boolean;
    };
    /**
     * Parent domain for the cross-subdomain `ei_analytics` cookie, e.g.
     * ".site.com". When omitted, the widest domain the browser accepts a
     * cookie on is probed automatically.
     */
    cookieDomain?: string;
    /**
     * Defaults to TRUE: analytics is held in memory and nothing is persisted
     * (sessionStorage/cookie/localStorage) or attached to uploads until
     * consent is granted via sdk.setConsent(true) or an auto-detected
     * consent tool (Cookiebot, OneTrust, TCF, or any tool that reports to
     * Google Consent Mode). Set explicitly to false to persist immediately,
     * without waiting for an answer.
     */
    requireConsent?: boolean;
    /**
     * Where the cart session id (`ei_session_id`) is kept.
     *
     * - `"always"` (default): in localStorage at once. The id is what
     *   reports a booking as completed on the confirmation page, so that the
     *   visitor is not reminded of a booking they finished. It is removed
     *   30 days after it was first stored, and when the booking is completed.
     * - `"consent"`: in memory, and in localStorage only once the visitor has
     *   accepted storage, has given their contact details in the BookVisit
     *   contact section, or has restored a cart from a link. A completed
     *   checkout is then reported by the booking engine's own cart ids.
     *
     * Before choosing `"consent"` for a site, check on its confirmation page
     * that a booking made without a stored id is still marked completed.
     * Campaigns of type `default` have no engine id to fall back on, so with
     * `"consent"` a buyer who has not accepted storage and books after a
     * page load is reminded of a booking they finished.
     */
    sessionIdStorage?: "always" | "consent";
    /**
     * When true, enhanced-insights page history is also shared across
     * subdomains: a compact per-origin summary (scalars + dwell-capped
     * time_per_page, never raw visits) is kept in the `ei_insights` cookie,
     * and uploads merge the other origins' summaries into this origin's
     * history. Defaults to TRUE — a visitor who browses site.com and then
     * converts on booking.site.com should arrive with the history they
     * actually have. Set explicitly to false to keep insights per-origin.
     */
    shareInsightsAcrossSubdomains?: boolean;
}

export interface InputMapping {
    form_selector?: string;
    inputs?: string[];
    field_mappings?: Record<string, string>; // Map from user field names to internal field names
    excluded_inputs?: string[]; // Match against input.name or input.id (case-insensitive); excluded inputs are never observed or stored
}

export interface ProductMapping {
    [key: string]: any;
}

export interface CheckoutCampaign {
    id: string;
    product_mapping: ProductMapping;
    input_mapping: InputMapping | null;
    total_selector?: string; // Selector for cart total (id, class, or complex selector)
    average_checkout_value?: number;
    type: "bookvisit" | "synxis" | "elinapms" | "default";
    config: {
        bookvisit?: {
            channel_id: string;
            /**
             * Our contact section ("Kontaktinfo i tilfelle avbrudd") on
             * checkout, where the e-mail address and phone number of a cart
             * session are asked for. On unless set to `false`.
             */
            autofields?: boolean;
            /** Per-hotel switch for features.cartRestore. */
            restore?: boolean;
            /** Switches on the search-box email field for this hotel. */
            search_email?: boolean;
        };
        /** How visitors are asked before a cart is captured. */
        consent?: CartConsentConfig;
    };
}

/** The texts of the consent popup and checkbox, in one language. */
export interface CartConsentTexts {
    title: string;
    body: string;
    accept: string;
    decline: string;
    /** The checkbox by the contact fields. */
    checkbox: string;
    /** The link to the privacy policy. */
    privacy_label: string;
    /** The popup shown when the visitor is about to leave (exit_intent). */
    exit_title: string;
    exit_body: string;
    /** Label of its e-mail field. */
    exit_email: string;
    exit_accept: string;
    exit_decline: string;
    /** Shown when the address typed is not one. */
    exit_invalid: string;
    /** Shown for a moment after the visitor has asked for a reminder. */
    exit_done: string;
}

/**
 * `config.consent` of a checkout campaign, set in the assistant.
 *
 * Nothing is captured for a campaign until the organization has confirmed
 * that its privacy policy covers cart reminders
 * (`privacy_policy_confirmed_at`). After that a cart is only captured for a
 * visitor who has agreed, in one of three ways:
 *
 * - our own question: a popup when the visitor reaches the contact fields,
 *   and a checkbox by those fields afterwards (the default);
 * - the site's consent tool, when `marketing_consent_sufficient` is on and
 *   the visitor has accepted marketing there. Visitors who have not are
 *   asked our own question;
 * - the site itself, when `external` is on: nothing is asked, and nothing is
 *   captured until the site calls `sdk.setAbandonedCartConsent(true)`.
 */
export interface CartConsentConfig {
    /** ISO time. Missing: cart capture is off for the campaign. */
    privacy_policy_confirmed_at?: string | null;
    marketing_consent_sufficient?: boolean;
    external?: boolean;
    popup?: {
        /** Shown as a link in the popup and by the checkbox. http(s) only. */
        privacy_url?: string;
        /** Per language code ("nb", "en", ...). Empty values use our text. */
        texts?: Record<string, Partial<CartConsentTexts>>;
        style?: {
            /** "center": dialog over a dimmed page. "bottom": card at the bottom. */
            position?: "center" | "bottom";
            background?: string;
            text?: string;
            button_background?: string;
            button_text?: string;
            /** Corner radius in px. */
            radius?: number;
            /** Shown above the title. https only. */
            image_url?: string;
        };
    };
    /**
     * A second, separate question for visitors who are about to leave with
     * a cart and have given no contact details: a popup that asks for their
     * e-mail address and whether they want a reminder. Off unless enabled.
     *
     * It opens when the mouse leaves the page towards the tab bar. With
     * `leave_warning` (on unless false) the browser's own "leave site?"
     * dialog is also raised when the tab is closed, and our popup opens if
     * the visitor chooses to stay. The browser decides that dialog's
     * wording; it cannot be changed.
     *
     * Not shown to a visitor who has said no to either question, nor for
     * campaigns with `external`.
     */
    exit_intent?: {
        enabled?: boolean;
        leave_warning?: boolean;
    };
    /**
     * For checkouts without our contact section: the element the checkbox
     * is placed after. Left out, it goes after the e-mail or phone field.
     */
    checkbox_selector?: string;
}

/** The visitor's agreement as it is sent with a cart session. */
export interface CartConsentRecord {
    granted: boolean;
    /**
     * popup / checkbox: the visitor answered our own question.
     * exit_popup: asked for a reminder in the popup shown on leaving.
     * marketing: accepted marketing in the site's consent tool.
     * external: the site reported it with setAbandonedCartConsent.
     */
    source: "popup" | "checkbox" | "exit_popup" | "marketing" | "external";
    /** ISO time of the answer. */
    at: string;
    /** What the visitor was shown when they agreed (our own question). */
    text?: string;
    locale?: string;
}

/** A room as stored in a BookVisit cart session's `products`. */
export interface BookVisitRoomProduct extends DetectedProduct {
    /** BookVisit roomId. */
    id: string;
    type: "room";
    /** YYYY-MM-DD */
    startDate: string;
    /** YYYY-MM-DD */
    endDate: string;
    price: number;
    /** Missing on sessions saved before v1.4.0; `ratePlan` (name) is the fallback. */
    ratePlanId?: string;
    ratePlan?: string;
    roomConfig?: {
        adults?: number;
        childAges?: number[] | null;
        [key: string]: any;
    } | null;
}

/** What `get-checkout-session-restore` returns. */
export interface CartRestoreSpec {
    /**
     * The cart session the link belongs to. Like the contact details below,
     * only returned for links carrying their secret `rt` token.
     */
    session_id: string | null;
    products: DetectedProduct[];
    /** A promo code we issued for this cart, applied on restore. */
    promo_code?: string | null;
    /** Contact details the cart was saved with, filled into checkout. */
    email?: string | null;
    /** The phone number, national ("12345678") or full ("+4712345678"). */
    phone?: string | null;
    /** Digits only ("47"), when the site stores it apart from the number. */
    phone_country_code?: string | null;
}

/** Contact details carried from a restore to the checkout form. */
export interface CheckoutContact {
    email?: string;
    phone?: string;
    phoneCountryCode?: string;
}

export interface BookVisitRoomConfig {
    adults: number;
    childAges: number[];
}

export interface BookVisitSearchRequest {
    startDate: string;
    endDate: string;
    roomConfigs: BookVisitRoomConfig[];
    promoCode?: string;
}

/** One bookable rate from a BookVisit search, flattened. */
export interface BookVisitSearchHit {
    hitKey: string;
    roomId: string | null;
    ratePlanId: string | null;
    ratePlanName: string | null;
    /** Integer, in the basket's currency. */
    price: number | null;
    currency: string | null;
    /** The guests this hit is for; rooms are matched on it. */
    roomConfig: BookVisitRoomConfig | null;
}

export interface BookVisitSearchResult {
    /** Sent back with every room added from this search. */
    resultId: string;
    hits: BookVisitSearchHit[];
}

export type CartRestoreOutcome =
    | "restored"
    | "restored_price_changed"
    | "basket_exists"
    | "unavailable"
    | "invalid_link"
    | "no_token"
    | "timeout"
    | "cancelled"
    | "failed";

export type CartRestoreNoticeKind =
    | "priceChanged"
    | "promoApplied"
    | "unavailable"
    | "failed";

export interface CartRestoreNotice {
    kind: CartRestoreNoticeKind;
    /** Integers, in `currency`. */
    oldPrice?: number;
    newPrice?: number;
    savings?: number;
    currency?: string | null;
    promoCode?: string;
}

export interface Content {
    [key: string]: any;
}

export interface DetectedProduct {
    id?: string;
    name?: string;
    price?: number;
    quantity?: number;
    [key: string]: any;
}

export interface CartSessionPayload {
    organization_id: string;
    checkout_campaign_id: string;
    content: Content;
    products?: DetectedProduct[];
    url?: string; // Current page URL with query parameters
    total?: number; // Cart total value
    id?: string;
    /**
     * The visitor's agreement to cart reminders. The backend stores no cart
     * without one; `granted: false` withdraws it for the session in `id`.
     */
    consent?: CartConsentRecord;
    /**
     * JSON string: attribution payload (latest touch + first_* + history),
     * `enhanced_insights`, `device` ('desktop' | 'mobile' | 'tablet') and,
     * when a stay was captured, `ei_stay` (see StayParams).
     */
    analytics?: string;
    metadata?: {
        sbeSessionId?: string | null;
        shoppingCartId?: string | null;
        sbeRc?: string | null;
        sbeRcDecoded?: string | null;
        bookingShoppingCart?: string | null;
        /** BookVisit: booking number / code when the basket carries one. */
        bookingReference?: string | null;
        /** BookVisit: guest country code from the basket, when present. */
        guestCountry?: string | null;
    };
}

/** A stay the visitor searched for, read from listing-page URL params. */
export interface StayParams {
    /** YYYY-MM-DD */
    checkin: string;
    /** YYYY-MM-DD */
    checkout: string;
    adults?: number;
    children?: number;
    /** ISO timestamp of the page view it was read from. */
    captured_at: string;
    /** origin + pathname of that page. */
    url: string;
}

export interface CartSessionResponse {
    id: string;
    success: boolean;
    message?: string;
}

export interface OrganizationPipelineInputMapping {
    [fieldName: string]: {
        type: "input" | "button" | "checkbox";
        selector_type: "name" | "id" | "querySelector" | "class" | string;
        selector_value: string;
        default_value?: any;
        mode?: "toggle";
        true_value?: string; // For checkbox type: value that represents true
    };
}

export interface OrganizationPipelineCampaign {
    id: string;
    input_mapping: OrganizationPipelineInputMapping;
    button_mapping: {
        selector_type: string;
        selector_value: string;
    };
    additional_properties?: Record<string, any>;
    organization_id: string;
}

export interface OrganizationPipelinePayload {
    [key: string]: any;
    ainternal_pipeline_campaign_id: string;
}
