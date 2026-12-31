import { CartConsentConfig, CartConsentRecord } from '../types';

export declare const CART_CONSENT_GRANT_MAX_AGE_MS: number;
export declare const CART_CONSENT_DENIAL_MAX_AGE_MS: number;
export declare class CartConsent {
    /**
     * Take the campaign's settings into use. Called by the cart tool once it
     * has read the campaign.
     */
    static configure(id: string, config: CartConsentConfig | null | undefined): void;
    /**
     * Whether the organization has confirmed that its privacy policy covers
     * cart reminders. False until the campaign has been read.
     */
    static isPrivacyPolicyConfirmed(): boolean;
    /** The campaign leaves the asking to the site. */
    static isExternal(): boolean;
    static settings(): CartConsentConfig;
    /** The visitor's answer to our own question, when they have given one. */
    static ownAnswer(): "granted" | "denied" | null;
    private static marketingGranted;
    /**
     * The agreement a cart is captured on, or null when there is none. This
     * is what goes with every cart upload.
     */
    static current(): CartConsentRecord | null;
    static isGranted(): boolean;
    /**
     * Whether what is kept for reminders may go on the device before a cart
     * is captured (the address from the search box, a reservation read from
     * the booking engine): the visitor has agreed to cart reminders, or has
     * accepted marketing storage in the site's consent tool. Unlike
     * isGranted, marketing counts here whatever the campaign's setting:
     * this is about storage, not about sending reminders.
     */
    static allowsStorage(): boolean;
    /**
     * Whether the visitor has said no: to our own question, to the site
     * (external campaigns), or to marketing in the site's consent tool
     * where that is what the campaign goes by. Not the same as "has not
     * agreed": a visitor who has not been asked has refused nothing.
     */
    static isRefused(): boolean;
    /** Whether the visitor is to be asked our own question now. */
    static needsAnswer(): boolean;
    /**
     * Whether our checkbox belongs by the contact fields: for visitors who
     * have answered our own question, so that they can change the answer.
     */
    static showsCheckbox(): boolean;
    /** The visitor said yes to our own question. */
    static grant(source: "popup" | "checkbox" | "exit_popup", text?: string, locale?: string): void;
    /** The visitor said no to our own question, or took a yes back. */
    static deny(source: "popup" | "checkbox" | "exit_popup"): void;
    /**
     * The site reports the visitor's answer (sdk.setAbandonedCartConsent).
     * Only counts for campaigns set to collect consent externally. May be
     * called before the campaign has been read.
     */
    static setExternal(granted: boolean, id?: string): void;
    /**
     * The record that takes an agreement back for a cart already captured:
     * sent once when the visitor's yes is gone again.
     */
    static withdrawal(): CartConsentRecord;
    /**
     * Hear about every answer the visitor gives (also a first "no", which
     * changes what is shown but not what is captured), and about marketing
     * consent coming or going. Returns the undo.
     */
    static onChange(listener: () => void): () => void;
    /** For tests: forget the campaign and what is held in memory. */
    static reset(): void;
}
//# sourceMappingURL=cart-consent.d.ts.map