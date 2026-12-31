import { CartConsentConfig, CartConsentTexts } from '../types';

/**
 * Our own question about cart reminders: the popup shown when the visitor
 * reaches the contact fields, and the checkbox that stays by those fields.
 *
 * The texts say what happens (a reminder by e-mail or text message, with a
 * link back), what the contact details are used for and that the visitor can
 * say no at any time. "No" is as easy to choose as "yes": the two buttons
 * have the same size, and the checkbox is never ticked for the visitor.
 *
 * An organization can replace the texts per language and set the colours in
 * the assistant (`config.consent.popup` on the checkout campaign). Its texts
 * are put on the page as text, never as HTML.
 *
 * The same default texts are in the assistant, where the popup is previewed
 * (frontends/assistant/src/services/supabase/checkoutCampaigns/consent.ts).
 * Change them in both places.
 */
export declare const CART_CONSENT_DEFAULT_TEXTS: Record<string, CartConsentTexts>;
export interface ResolvedCartConsentTexts {
    locale: string;
    texts: CartConsentTexts;
}
/**
 * The texts for this visitor: the page's language (`<html lang>`) before the
 * browser's, English when we have neither. The organization's own text for
 * that language replaces ours, field by field; a language only the
 * organization has texts for is used when it has all of them.
 */
export declare function resolveCartConsentTexts(config: CartConsentConfig | null | undefined): ResolvedCartConsentTexts;
/** A link target the organization typed in: http(s) only. */
export declare function safeHttpUrl(value: unknown, httpsOnly?: boolean): string | null;
/** What the visitor agrees to in the popup, as kept with their answer. */
export declare function popupConsentText(texts: CartConsentTexts): string;
export declare class CartConsentPopup {
    private static readonly Z_INDEX;
    private root?;
    private previousFocus?;
    private onKeyDown?;
    isVisible(): boolean;
    show(params: {
        config: CartConsentConfig | null | undefined;
        resolved: ResolvedCartConsentTexts;
        onAccept: () => void;
        onDecline: () => void;
    }): void;
    hide(): void;
}
/**
 * The checkbox by the contact fields. Never read by cart capture
 * (`data-ei-no-capture`), and never ticked for the visitor: `checked` only
 * shows an answer they have already given.
 */
export declare function createCartConsentCheckbox(params: {
    config: CartConsentConfig | null | undefined;
    resolved: ResolvedCartConsentTexts;
    checked: boolean;
    onChange: (checked: boolean) => void;
}): HTMLElement;
/** What the visitor agrees to in the exit popup, as kept with their answer. */
export declare function exitConsentText(texts: CartConsentTexts): string;
/**
 * The popup for a visitor who is about to leave with a cart: it asks for
 * their e-mail address and whether they want a reminder. Sending the form
 * is the yes; nothing is prefilled or ticked for them. Always a dialog over
 * the page, in the colours of the consent popup.
 */
export declare class CartExitPopup {
    private static readonly Z_INDEX;
    private root?;
    private previousFocus?;
    private doneTimer?;
    isVisible(): boolean;
    show(params: {
        config: CartConsentConfig | null | undefined;
        resolved: ResolvedCartConsentTexts;
        onSubmit: (email: string) => void;
        onDecline: () => void;
    }): void;
    hide(): void;
}
//# sourceMappingURL=cart-consent-ui.d.ts.map