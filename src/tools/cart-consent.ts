import { detectedMarketingConsent } from "../utils/analytics-collector";
import { CartConsentConfig, CartConsentRecord } from "../types";

/**
 * Whether a cart may be captured for this visitor.
 *
 * Two things have to be in place (see CartConsentConfig):
 *
 * 1. The organization has confirmed in the assistant that its privacy policy
 *    covers cart reminders. Until then the campaign captures nothing.
 * 2. The visitor has agreed: to our own question (popup or checkbox), in the
 *    site's consent tool when the campaign accepts marketing consent, or to
 *    the site itself when the campaign collects consent externally.
 *
 * The visitor's own answer is kept on the device (localStorage
 * `ei_cart_consent`) so that they are asked once, not on every visit.
 * Remembering an answer about consent needs no consent of its own. A "no" to
 * our own question always wins, also over marketing consent given elsewhere:
 * it is the more specific answer.
 *
 * Module-level, like the cart session id: the tool is re-created while the
 * page lives, the answer is not.
 */

const STORAGE_KEY = "ei_cart_consent";
// A yes is asked for again after a year, a no after half a year. The
// checkbox by the contact fields is there in the meantime.
export const CART_CONSENT_GRANT_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;
export const CART_CONSENT_DENIAL_MAX_AGE_MS = 180 * 24 * 60 * 60 * 1000;
// How often a change in the site's consent tool is looked for.
const WATCH_MS = 1000;

type OwnSource = "popup" | "checkbox" | "exit_popup" | "external";

interface StoredAnswer {
    /** Campaign the answer was given for. */
    c: string;
    g: 0 | 1;
    s: OwnSource;
    /** ms since epoch */
    at: number;
    /** The text agreed to, and its language. */
    t?: string;
    l?: string;
}

let campaignId: string | null = null;
let settings: CartConsentConfig | null = null;
// The answers when the device cannot keep them (private mode, blocked
// storage): they then last for the page.
let memoryAnswers: StoredAnswer[] = [];
// When marketing consent was first seen granted on this page.
let marketingSeenAt: number | null = null;
let listeners: Array<() => void> = [];
let watchTimer: ReturnType<typeof setInterval> | undefined;
let lastGranted = false;

const isExternalAnswer = (answer: StoredAnswer) => answer.s === "external";

// Set when the device refused a write: the answers in memory then count.
let storageFailed = false;

function readStored(): StoredAnswer[] {
    // The device refused the last write: what it holds is older than the
    // answers in memory, and a stored "yes" must not outlive a later "no".
    if (storageFailed) return memoryAnswers;
    let raw: string | null;
    try {
        if (typeof window === "undefined" || !window.localStorage) {
            return memoryAnswers;
        }
        raw = localStorage.getItem(STORAGE_KEY);
    } catch {
        return memoryAnswers;
    }
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.filter(
            (entry): entry is StoredAnswer =>
                !!entry &&
                typeof entry === "object" &&
                typeof entry.c === "string" &&
                (entry.g === 0 || entry.g === 1) &&
                typeof entry.at === "number" &&
                (entry.s === "popup" ||
                    entry.s === "checkbox" ||
                    entry.s === "exit_popup" ||
                    entry.s === "external"),
        );
    } catch {
        return [];
    }
}

function isFresh(answer: StoredAnswer, now: number): boolean {
    const maxAge = answer.g
        ? CART_CONSENT_GRANT_MAX_AGE_MS
        : CART_CONSENT_DENIAL_MAX_AGE_MS;
    return now - answer.at <= maxAge;
}

/**
 * Keep `answer` in place of the earlier one of its kind (the visitor's own,
 * or the site's) for its campaign. Answers past their age go at the same time.
 */
function store(answer: StoredAnswer): void {
    const now = Date.now();
    const kept = readStored().filter(
        (entry) =>
            isFresh(entry, now) &&
            !(
                entry.c === answer.c &&
                isExternalAnswer(entry) === isExternalAnswer(answer)
            ),
    );
    kept.push(answer);
    memoryAnswers = kept;
    try {
        if (typeof window !== "undefined" && window.localStorage) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(kept));
            storageFailed = false;
        }
    } catch {
        // Kept in memory for this page
        storageFailed = true;
    }
}

function answerOf(external: boolean): StoredAnswer | null {
    if (!campaignId) return null;
    const now = Date.now();
    return (
        readStored().find(
            (entry) =>
                entry.c === campaignId &&
                isExternalAnswer(entry) === external &&
                isFresh(entry, now),
        ) ?? null
    );
}

function toRecord(answer: StoredAnswer): CartConsentRecord {
    return {
        granted: answer.g === 1,
        source: answer.s,
        at: new Date(answer.at).toISOString(),
        ...(answer.t ? { text: answer.t } : {}),
        ...(answer.l ? { locale: answer.l } : {}),
    };
}

function notify(): void {
    lastGranted = CartConsent.isGranted();
    for (const listener of [...listeners]) {
        try {
            listener();
        } catch {
            /* one listener failing must not stop the rest */
        }
    }
}

/** The consent tool's answer has no event of its own: tell when it moved. */
function notifyIfChanged(): void {
    if (CartConsent.isGranted() !== lastGranted) notify();
}

export class CartConsent {
    /**
     * Take the campaign's settings into use. Called by the cart tool once it
     * has read the campaign.
     */
    public static configure(
        id: string,
        config: CartConsentConfig | null | undefined,
    ): void {
        campaignId = id;
        settings = config && typeof config === "object" ? config : {};
        lastGranted = CartConsent.isGranted();
        // The consent tool has no event that covers every tool, so its
        // answer is looked at now and then, and only for campaigns that
        // accept it.
        if (watchTimer) {
            clearInterval(watchTimer);
            watchTimer = undefined;
        }
        if (
            settings.marketing_consent_sufficient === true &&
            CartConsent.isPrivacyPolicyConfirmed() &&
            typeof window !== "undefined"
        ) {
            watchTimer = setInterval(notifyIfChanged, WATCH_MS);
        }
    }

    /**
     * Whether the organization has confirmed that its privacy policy covers
     * cart reminders. False until the campaign has been read.
     */
    public static isPrivacyPolicyConfirmed(): boolean {
        const confirmedAt = settings?.privacy_policy_confirmed_at;
        return typeof confirmedAt === "string" && confirmedAt.trim() !== "";
    }

    /** The campaign leaves the asking to the site. */
    public static isExternal(): boolean {
        return settings?.external === true;
    }

    public static settings(): CartConsentConfig {
        return settings ?? {};
    }

    /** The visitor's answer to our own question, when they have given one. */
    public static ownAnswer(): "granted" | "denied" | null {
        const answer = answerOf(false);
        if (!answer) return null;
        return answer.g ? "granted" : "denied";
    }

    private static marketingGranted(): boolean {
        if (settings?.marketing_consent_sufficient !== true) return false;
        if (detectedMarketingConsent() !== true) {
            marketingSeenAt = null;
            return false;
        }
        if (marketingSeenAt === null) marketingSeenAt = Date.now();
        return true;
    }

    /**
     * The agreement a cart is captured on, or null when there is none. This
     * is what goes with every cart upload.
     */
    public static current(): CartConsentRecord | null {
        if (!CartConsent.isPrivacyPolicyConfirmed()) return null;
        if (CartConsent.isExternal()) {
            const reported = answerOf(true);
            return reported?.g ? toRecord(reported) : null;
        }
        const own = answerOf(false);
        if (own) return own.g ? toRecord(own) : null;
        if (CartConsent.marketingGranted()) {
            return {
                granted: true,
                source: "marketing",
                at: new Date(marketingSeenAt ?? Date.now()).toISOString(),
            };
        }
        return null;
    }

    public static isGranted(): boolean {
        return CartConsent.current() !== null;
    }

    /**
     * Whether what is kept for reminders may go on the device before a cart
     * is captured (the address from the search box, a reservation read from
     * the booking engine): the visitor has agreed to cart reminders, or has
     * accepted marketing storage in the site's consent tool. Unlike
     * isGranted, marketing counts here whatever the campaign's setting:
     * this is about storage, not about sending reminders.
     */
    public static allowsStorage(): boolean {
        return CartConsent.isGranted() || detectedMarketingConsent() === true;
    }

    /**
     * Whether the visitor has said no: to our own question, to the site
     * (external campaigns), or to marketing in the site's consent tool
     * where that is what the campaign goes by. Not the same as "has not
     * agreed": a visitor who has not been asked has refused nothing.
     */
    public static isRefused(): boolean {
        if (CartConsent.isExternal()) {
            return answerOf(true)?.g === 0;
        }
        const own = answerOf(false);
        if (own) return own.g === 0;
        return (
            settings?.marketing_consent_sufficient === true &&
            detectedMarketingConsent() === false
        );
    }

    /** Whether the visitor is to be asked our own question now. */
    public static needsAnswer(): boolean {
        return (
            CartConsent.isPrivacyPolicyConfirmed() &&
            !CartConsent.isExternal() &&
            answerOf(false) === null &&
            !CartConsent.marketingGranted()
        );
    }

    /**
     * Whether our checkbox belongs by the contact fields: for visitors who
     * have answered our own question, so that they can change the answer.
     */
    public static showsCheckbox(): boolean {
        return (
            CartConsent.isPrivacyPolicyConfirmed() &&
            !CartConsent.isExternal() &&
            answerOf(false) !== null
        );
    }

    /** The visitor said yes to our own question. */
    public static grant(
        source: "popup" | "checkbox" | "exit_popup",
        text?: string,
        locale?: string,
    ): void {
        if (!campaignId) return;
        store({
            c: campaignId,
            g: 1,
            s: source,
            at: Date.now(),
            ...(text ? { t: text.slice(0, 2000) } : {}),
            ...(locale ? { l: locale } : {}),
        });
        notify();
    }

    /** The visitor said no to our own question, or took a yes back. */
    public static deny(source: "popup" | "checkbox" | "exit_popup"): void {
        if (!campaignId) return;
        store({ c: campaignId, g: 0, s: source, at: Date.now() });
        notify();
    }

    /**
     * The site reports the visitor's answer (sdk.setAbandonedCartConsent).
     * Only counts for campaigns set to collect consent externally. May be
     * called before the campaign has been read.
     */
    public static setExternal(granted: boolean, id?: string): void {
        const target = campaignId ?? id;
        if (!target) return;
        store({ c: target, g: granted ? 1 : 0, s: "external", at: Date.now() });
        notify();
    }

    /**
     * The record that takes an agreement back for a cart already captured:
     * sent once when the visitor's yes is gone again.
     */
    public static withdrawal(): CartConsentRecord {
        const answer = answerOf(CartConsent.isExternal());
        return {
            granted: false,
            source: CartConsent.isExternal()
                ? "external"
                : answer && !answer.g
                  ? answer.s
                  : "marketing",
            at: new Date(answer && !answer.g ? answer.at : Date.now()).toISOString(),
        };
    }

    /**
     * Hear about every answer the visitor gives (also a first "no", which
     * changes what is shown but not what is captured), and about marketing
     * consent coming or going. Returns the undo.
     */
    public static onChange(listener: () => void): () => void {
        listeners.push(listener);
        return () => {
            listeners = listeners.filter((item) => item !== listener);
        };
    }

    /** For tests: forget the campaign and what is held in memory. */
    public static reset(): void {
        campaignId = null;
        settings = null;
        memoryAnswers = [];
        storageFailed = false;
        marketingSeenAt = null;
        listeners = [];
        lastGranted = false;
        if (watchTimer) {
            clearInterval(watchTimer);
            watchTimer = undefined;
        }
    }
}
