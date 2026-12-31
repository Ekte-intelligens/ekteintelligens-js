import { CartConsent } from "./cart-consent";
import {
    CartExitPopup,
    exitConsentText,
    resolveCartConsentTexts,
} from "../utils/cart-consent-ui";

/**
 * A second question, for visitors who are about to leave with a cart and
 * have given no contact details: a popup that asks for their e-mail address
 * and whether they want a reminder. Switched on per checkout campaign
 * (`config.consent.exit_intent.enabled`), and separate from the consent
 * popup shown by the contact fields.
 *
 * Two things open it:
 *
 * - the mouse leaving the page at the top, towards the tab bar and the
 *   close button (desktop only: a touch screen has no such signal);
 * - with `leave_warning`, the tab being closed. A page cannot show anything
 *   of its own at that moment. All it can do is have the browser ask
 *   "leave site?", in the browser's own words. If the visitor then chooses
 *   to stay, our popup opens.
 *
 * The browser's dialog would also come up when the visitor moves on within
 * the booking (to the payment page, for one), which must never be in the
 * way. So it is only raised when the visitor has not clicked, submitted or
 * pressed Enter in the page during the last seconds: closing the tab,
 * typing an address and the back button are not preceded by that.
 *
 * Asked once per browser session, and not again for half a year after a
 * "no thanks". Never asked of a visitor who has said no to the consent
 * question, who has already given an address, or without a cart.
 */
export interface CartExitIntentHost {
    /** Whether the cart has anything in it. May ask the booking engine. */
    hasCart(): Promise<boolean>;
    /** Whether an e-mail address or phone number has been given already. */
    hasContact(): boolean;
    /** The visitor asked for a reminder to this address. */
    submit(email: string, text: string, locale: string): void;
    /** A dataLayer event, like the consent popup's. */
    track(event: string): void;
}

const ASKED_KEY = "ei_cart_exit_asked";
const DECLINED_KEY = "ei_cart_exit_declined";
const DECLINED_MAX_AGE_MS = 180 * 24 * 60 * 60 * 1000;
// A navigation this soon after a click, submit or Enter is the visitor
// moving on within the site, not leaving it.
const INTERACTION_QUIET_MS = 10_000;
// How long after a click the cart is looked at again, and how often at most.
const CART_CHECK_DELAY_MS = 1500;
const CART_CHECK_MIN_GAP_MS = 5000;
// How soon after the browser's dialog our popup opens, if the visitor stayed.
const STAY_DELAY_MS = 400;

export class CartExitIntent {
    private popup = new CartExitPopup();
    private started = false;
    private leaveWarning = false;
    private knownCart = false;
    private lastInteraction = 0;
    private lastCartCheck = 0;
    private cartCheckTimer?: ReturnType<typeof setTimeout>;
    private stayTimer?: ReturnType<typeof setTimeout>;
    private askedHere = false;

    constructor(private host: CartExitIntentHost) {}

    public start(): void {
        const config = CartConsent.settings().exit_intent;
        if (
            this.started ||
            typeof window === "undefined" ||
            config?.enabled !== true ||
            CartConsent.isExternal() ||
            !CartConsent.isPrivacyPolicyConfirmed() ||
            this.hasAsked() ||
            this.hasDeclined()
        ) {
            return;
        }
        this.started = true;
        this.leaveWarning = config.leave_warning !== false;
        document.addEventListener("mouseout", this.onMouseOut);
        document.addEventListener("click", this.onInteraction, true);
        document.addEventListener("submit", this.onInteraction, true);
        document.addEventListener("keydown", this.onKeyDown, true);
        // Listening for beforeunload keeps a page out of the browser's
        // back/forward cache, so only where the warning is wanted.
        if (this.leaveWarning) {
            window.addEventListener("beforeunload", this.onBeforeUnload);
        }
        this.checkCart();
    }

    public stop(): void {
        if (!this.started) {
            this.popup.hide();
            return;
        }
        this.started = false;
        document.removeEventListener("mouseout", this.onMouseOut);
        document.removeEventListener("click", this.onInteraction, true);
        document.removeEventListener("submit", this.onInteraction, true);
        document.removeEventListener("keydown", this.onKeyDown, true);
        window.removeEventListener("beforeunload", this.onBeforeUnload);
        if (this.cartCheckTimer) clearTimeout(this.cartCheckTimer);
        if (this.stayTimer) clearTimeout(this.stayTimer);
        this.cartCheckTimer = undefined;
        this.stayTimer = undefined;
        this.popup.hide();
    }

    /** Whether the visitor may be asked now, cart aside. */
    private mayAsk(): boolean {
        return (
            this.started &&
            !this.askedHere &&
            !this.popup.isVisible() &&
            // The consent question comes first and is not talked over
            !document.querySelector("[data-ei-cart-consent-popup]") &&
            CartConsent.ownAnswer() !== "denied" &&
            !this.host.hasContact() &&
            !this.hasAsked() &&
            !this.hasDeclined()
        );
    }

    private readonly onMouseOut = (event: MouseEvent) => {
        // Out of the window at its top edge, not from one element to another
        if (event.relatedTarget || event.clientY > 0 || !this.mayAsk()) {
            return;
        }
        void this.host
            .hasCart()
            .then((hasCart) => {
                this.knownCart = hasCart;
                if (hasCart) this.ask();
            })
            .catch(() => undefined);
    };

    private readonly onInteraction = () => {
        this.lastInteraction = Date.now();
        // The click may have put something in the cart, or emptied it
        if (
            this.cartCheckTimer ||
            Date.now() - this.lastCartCheck < CART_CHECK_MIN_GAP_MS
        ) {
            return;
        }
        this.cartCheckTimer = setTimeout(() => {
            this.cartCheckTimer = undefined;
            this.checkCart();
        }, CART_CHECK_DELAY_MS);
    };

    private readonly onKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Enter") this.onInteraction();
    };

    private readonly onBeforeUnload = (event: BeforeUnloadEvent) => {
        if (
            !this.knownCart ||
            !this.mayAsk() ||
            Date.now() - this.lastInteraction < INTERACTION_QUIET_MS
        ) {
            return;
        }
        // The browser now asks in its own words. Timers stand still while
        // it does: this one only runs if the visitor stayed.
        event.preventDefault();
        event.returnValue = "";
        if (this.stayTimer) clearTimeout(this.stayTimer);
        this.stayTimer = setTimeout(() => {
            this.stayTimer = undefined;
            if (this.mayAsk()) this.ask();
        }, STAY_DELAY_MS);
    };

    private checkCart(): void {
        if (!this.started || this.askedHere) return;
        this.lastCartCheck = Date.now();
        void this.host
            .hasCart()
            .then((hasCart) => {
                this.knownCart = hasCart;
            })
            .catch(() => undefined);
    }

    private ask(): void {
        if (!this.mayAsk()) return;
        this.askedHere = true;
        this.rememberAsked();
        // Asked once: the browser's dialog has no more to lead up to
        window.removeEventListener("beforeunload", this.onBeforeUnload);
        const config = CartConsent.settings();
        const resolved = resolveCartConsentTexts(config);
        this.host.track("ei_cart_exit_shown");
        this.popup.show({
            config,
            resolved,
            onSubmit: (email) => {
                this.host.track("ei_cart_exit_granted");
                this.host.submit(
                    email,
                    exitConsentText(resolved.texts),
                    resolved.locale,
                );
            },
            onDecline: () => {
                this.host.track("ei_cart_exit_declined");
                this.rememberDeclined();
            },
        });
    }

    private hasAsked(): boolean {
        try {
            return sessionStorage.getItem(ASKED_KEY) === "1";
        } catch {
            return this.askedHere;
        }
    }

    private rememberAsked(): void {
        try {
            sessionStorage.setItem(ASKED_KEY, "1");
        } catch {
            /* asked once per page then */
        }
    }

    private hasDeclined(): boolean {
        try {
            const at = Number(localStorage.getItem(DECLINED_KEY));
            return at > 0 && Date.now() - at <= DECLINED_MAX_AGE_MS;
        } catch {
            return false;
        }
    }

    private rememberDeclined(): void {
        try {
            localStorage.setItem(DECLINED_KEY, String(Date.now()));
        } catch {
            /* asked again in a later browser session */
        }
    }
}
