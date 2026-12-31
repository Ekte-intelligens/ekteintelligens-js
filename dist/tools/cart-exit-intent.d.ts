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
export declare class CartExitIntent {
    private host;
    private popup;
    private started;
    private leaveWarning;
    private knownCart;
    private lastInteraction;
    private lastCartCheck;
    private cartCheckTimer?;
    private stayTimer?;
    private askedHere;
    constructor(host: CartExitIntentHost);
    start(): void;
    stop(): void;
    /** Whether the visitor may be asked now, cart aside. */
    private mayAsk;
    private readonly onMouseOut;
    private readonly onInteraction;
    private readonly onKeyDown;
    private readonly onBeforeUnload;
    private checkCart;
    private ask;
    private hasAsked;
    private rememberAsked;
    private hasDeclined;
    private rememberDeclined;
}
//# sourceMappingURL=cart-exit-intent.d.ts.map