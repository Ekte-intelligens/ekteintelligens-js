import { InputMapping } from '../types';

export declare class InputDetector {
    /** Inputs inside an element with this attribute are never captured. */
    static readonly NO_CAPTURE_ATTRIBUTE = "data-ei-no-capture";
    private inputMapping;
    private content;
    private sessionId?;
    private hasEmailOrPhone;
    private onContentUpdate?;
    private contactSource;
    constructor(inputMapping: InputMapping | null);
    private cleanInputMapping;
    private cleanSelector;
    setOnContentUpdate(callback: (content: Record<string, any>, sessionId?: string) => void): void;
    setSessionId(sessionId: string): void;
    /**
     * Name a section of the page that contact details are asked for in (our
     * contact section on BookVisit's checkout). While it is on the page, the
     * page's other e-mail and phone inputs are not read, and neither are the
     * section's own inputs: their owner reports them with setField and
     * removeField. Off the page, everything is read as usual.
     */
    setContactSource(selector: string | null): void;
    /**
     * Store a field given outside the inputs this detector listens on, and
     * report it like any other. `silent` stores it without reporting.
     */
    setField(fieldName: string, value: string, options?: {
        silent?: boolean;
    }): void;
    /**
     * Forget a field the visitor took back. Reported once more, so the
     * stored session loses it too; after that nothing is reported until an
     * e-mail address or phone number is given again.
     */
    removeField(fieldName: string): void;
    /** Whether any field of `content` is an e-mail address or phone number. */
    containsEmailOrPhone(content: Record<string, any>): boolean;
    private static readonly CONTACT_NAME;
    private isContactInput;
    /**
     * The first e-mail or phone field among the inputs this detector reads,
     * or null when the page has none (yet). By the field itself, or by the
     * name the campaign's mapping gives it.
     */
    findContactInput(): HTMLInputElement | null;
    /**
     * Whether the campaign says which form or inputs it reads. Without that
     * every input on every page is read, so a contact field being on the
     * page says nothing about the visitor being at checkout.
     */
    hasMapping(): boolean;
    /** Whether `input` is an e-mail or phone field this detector reads. */
    isReadContactInput(input: HTMLInputElement): boolean;
    private isShownContactInput;
    /** See setContactSource. */
    private isLeftToContactSource;
    private readonly boundHandleInputBlur;
    startListening(): void;
    stopListening(): void;
    private static readonly IGNORED_INPUT_TYPES;
    private static readonly SENSITIVE_NAME;
    /**
     * Credentials, payment-card and national-id inputs are never observed or
     * stored, whatever the campaign's input mapping says. Detected by input
     * type, the autocomplete hint (cc-*, *-password, one-time-code) and
     * name/id.
     */
    private isSensitiveInput;
    private getTargetInputs;
    private isInputExcluded;
    private handleInputBlur;
    private getFieldName;
    private isEmailOrPhone;
    private isValidEmail;
    private isValidPhone;
    getContent(): Record<string, any>;
    hasEmailOrPhoneNumber(): boolean;
}
//# sourceMappingURL=input-detector.d.ts.map