import { CartConsentConfig, CartConsentTexts } from "../types";
import { Locale } from "./locale";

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
export const CART_CONSENT_DEFAULT_TEXTS: Record<string, CartConsentTexts> = {
    en: {
        title: "Want a reminder if you get interrupted?",
        body: "If you don't get to finish, we can send you an email or text message with a link straight back to where you left off, so you don't have to start over. We only use the contact details you enter here for that, and you can say no at any time.",
        accept: "Yes, remind me",
        decline: "No thanks",
        checkbox:
            "Send me a reminder with a link back here if I don't finish",
        privacy_label: "Privacy policy",
        exit_title: "Leaving already? We can save your cart",
        exit_body: "Enter your email address and we'll send you a reminder with a link straight back to your cart, so you can finish when it suits you. We only use the address for this, and you can unsubscribe in the reminder.",
        exit_email: "Email address",
        exit_accept: "Yes, send me a reminder",
        exit_decline: "No thanks",
        exit_invalid: "Enter a valid email address",
        exit_done: "Thanks! We'll send you a link if you don't finish.",
    },
    nb: {
        title: "Vil du ha en påminnelse hvis du blir avbrutt?",
        body: "Hvis du ikke rekker å fullføre, kan vi sende deg en e-post eller SMS med lenke rett tilbake dit du slapp, så du slipper å begynne på nytt. Vi bruker kontaktinformasjonen du oppgir her kun til dette, og du kan når som helst si nei.",
        accept: "Ja takk, send påminnelse",
        decline: "Nei takk",
        checkbox:
            "Send meg en påminnelse med lenke tilbake hit hvis jeg ikke fullfører",
        privacy_label: "Personvernerklæring",
        exit_title: "På vei ut? Vi kan ta vare på handlekurven din",
        exit_body: "Skriv inn e-postadressen din, så sender vi deg en påminnelse med lenke rett tilbake til handlekurven, slik at du kan fullføre når det passer. Vi bruker adressen kun til dette, og du kan melde deg av i påminnelsen.",
        exit_email: "E-postadresse",
        exit_accept: "Ja takk, send påminnelse",
        exit_decline: "Nei takk",
        exit_invalid: "Skriv inn en gyldig e-postadresse",
        exit_done: "Takk! Vi sender deg en lenke hvis du ikke fullfører.",
    },
    sv: {
        title: "Vill du ha en påminnelse om du blir avbruten?",
        body: "Om du inte hinner slutföra kan vi skicka ett mejl eller sms med en länk direkt tillbaka dit du var, så att du slipper börja om. Vi använder kontaktuppgifterna du anger här enbart till detta, och du kan när som helst säga nej.",
        accept: "Ja tack, skicka påminnelse",
        decline: "Nej tack",
        checkbox:
            "Skicka en påminnelse med en länk tillbaka hit om jag inte slutför",
        privacy_label: "Integritetspolicy",
        exit_title: "På väg härifrån? Vi kan spara din varukorg",
        exit_body: "Ange din e-postadress så skickar vi en påminnelse med en länk direkt tillbaka till varukorgen, så att du kan slutföra när det passar. Vi använder adressen enbart till detta, och du kan avregistrera dig i påminnelsen.",
        exit_email: "E-postadress",
        exit_accept: "Ja tack, skicka påminnelse",
        exit_decline: "Nej tack",
        exit_invalid: "Ange en giltig e-postadress",
        exit_done: "Tack! Vi skickar en länk om du inte slutför.",
    },
    da: {
        title: "Vil du have en påmindelse, hvis du bliver afbrudt?",
        body: "Hvis du ikke når at blive færdig, kan vi sende dig en e-mail eller sms med et link direkte tilbage til, hvor du slap, så du ikke skal begynde forfra. Vi bruger kun de kontaktoplysninger, du angiver her, til dette, og du kan til enhver tid sige nej.",
        accept: "Ja tak, send påmindelse",
        decline: "Nej tak",
        checkbox:
            "Send mig en påmindelse med et link tilbage hertil, hvis jeg ikke bliver færdig",
        privacy_label: "Privatlivspolitik",
        exit_title: "På vej væk? Vi kan gemme din kurv",
        exit_body: "Skriv din e-mailadresse, så sender vi dig en påmindelse med et link direkte tilbage til kurven, så du kan gøre den færdig, når det passer dig. Vi bruger kun adressen til dette, og du kan afmelde dig i påmindelsen.",
        exit_email: "E-mailadresse",
        exit_accept: "Ja tak, send påmindelse",
        exit_decline: "Nej tak",
        exit_invalid: "Skriv en gyldig e-mailadresse",
        exit_done: "Tak! Vi sender dig et link, hvis du ikke bliver færdig.",
    },
    de: {
        title: "Möchten Sie eine Erinnerung, falls Sie unterbrochen werden?",
        body: "Wenn Sie nicht fertig werden, können wir Ihnen eine E-Mail oder SMS mit einem Link direkt zurück an die Stelle senden, an der Sie aufgehört haben, damit Sie nicht von vorn beginnen müssen. Wir verwenden die hier angegebenen Kontaktdaten nur dafür, und Sie können jederzeit Nein sagen.",
        accept: "Ja, bitte erinnern",
        decline: "Nein danke",
        checkbox:
            "Senden Sie mir eine Erinnerung mit einem Link hierher zurück, falls ich nicht fertig werde",
        privacy_label: "Datenschutzerklärung",
        exit_title: "Schon auf dem Sprung? Wir merken uns Ihren Warenkorb",
        exit_body: "Geben Sie Ihre E-Mail-Adresse ein, und wir senden Ihnen eine Erinnerung mit einem Link direkt zurück zu Ihrem Warenkorb, damit Sie abschließen können, wann es Ihnen passt. Wir verwenden die Adresse nur dafür, und Sie können sich in der Erinnerung abmelden.",
        exit_email: "E-Mail-Adresse",
        exit_accept: "Ja, bitte erinnern",
        exit_decline: "Nein danke",
        exit_invalid: "Bitte geben Sie eine gültige E-Mail-Adresse ein",
        exit_done: "Danke! Wir senden Ihnen einen Link, falls Sie nicht abschließen.",
    },
    es: {
        title: "¿Quieres un recordatorio si te interrumpen?",
        body: "Si no llegas a terminar, podemos enviarte un correo electrónico o un SMS con un enlace directo al punto donde lo dejaste, para que no tengas que empezar de nuevo. Solo usamos para esto los datos de contacto que indiques aquí, y puedes decir que no en cualquier momento.",
        accept: "Sí, quiero el recordatorio",
        decline: "No, gracias",
        checkbox:
            "Quiero recibir un recordatorio con un enlace para volver aquí si no termino",
        privacy_label: "Política de privacidad",
        exit_title: "¿Ya te vas? Podemos guardar tu carrito",
        exit_body: "Escribe tu correo electrónico y te enviaremos un recordatorio con un enlace directo a tu carrito, para que termines cuando te venga bien. Solo usamos la dirección para esto, y puedes darte de baja en el recordatorio.",
        exit_email: "Correo electrónico",
        exit_accept: "Sí, quiero el recordatorio",
        exit_decline: "No, gracias",
        exit_invalid: "Escribe un correo electrónico válido",
        exit_done: "¡Gracias! Te enviaremos un enlace si no terminas.",
    },
    it: {
        title: "Vuoi un promemoria se vieni interrotto?",
        body: "Se non riesci a completare, possiamo inviarti un'e-mail o un SMS con un link per tornare direttamente al punto in cui eri rimasto, così non devi ricominciare da capo. Usiamo i dati di contatto che inserisci qui solo per questo, e puoi dire di no in qualsiasi momento.",
        accept: "Sì, inviami un promemoria",
        decline: "No, grazie",
        checkbox:
            "Inviami un promemoria con un link per tornare qui se non completo",
        privacy_label: "Informativa sulla privacy",
        exit_title: "Stai già andando via? Possiamo salvare il tuo carrello",
        exit_body: "Inserisci il tuo indirizzo e-mail e ti invieremo un promemoria con un link per tornare direttamente al carrello, così puoi completare quando ti è comodo. Usiamo l'indirizzo solo per questo, e puoi disiscriverti dal promemoria.",
        exit_email: "Indirizzo e-mail",
        exit_accept: "Sì, inviami un promemoria",
        exit_decline: "No, grazie",
        exit_invalid: "Inserisci un indirizzo e-mail valido",
        exit_done: "Grazie! Ti invieremo un link se non completi.",
    },
};

const LOCALE_ALIASES: Record<string, string> = { no: "nb", nn: "nb" };
const TEXT_KEYS: Array<keyof CartConsentTexts> = [
    "title",
    "body",
    "accept",
    "decline",
    "checkbox",
    "privacy_label",
    "exit_title",
    "exit_body",
    "exit_email",
    "exit_accept",
    "exit_decline",
    "exit_invalid",
    "exit_done",
];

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
export function resolveCartConsentTexts(
    config: CartConsentConfig | null | undefined,
): ResolvedCartConsentTexts {
    const custom = config?.popup?.texts ?? {};
    const pageLanguage =
        typeof document !== "undefined"
            ? (document.documentElement.lang || "").split("-")[0].toLowerCase()
            : "";
    const cleaned = (locale: string): Partial<CartConsentTexts> => {
        const own = custom[locale];
        const result: Partial<CartConsentTexts> = {};
        if (!own || typeof own !== "object") return result;
        for (const key of TEXT_KEYS) {
            const value = own[key];
            if (typeof value === "string" && value.trim()) {
                result[key] = value.trim();
            }
        }
        return result;
    };
    for (const candidate of [pageLanguage, Locale.getUserLocale()]) {
        if (!candidate) continue;
        const locale = LOCALE_ALIASES[candidate] ?? candidate;
        const own = cleaned(locale);
        const ours = CART_CONSENT_DEFAULT_TEXTS[locale];
        if (ours) return { locale, texts: { ...ours, ...own } };
        if (TEXT_KEYS.every((key) => own[key])) {
            return { locale, texts: own as CartConsentTexts };
        }
    }
    return {
        locale: "en",
        texts: { ...CART_CONSENT_DEFAULT_TEXTS.en!, ...cleaned("en") },
    };
}

/** A link target the organization typed in: http(s) only. */
export function safeHttpUrl(
    value: unknown,
    httpsOnly = false,
): string | null {
    if (typeof value !== "string" || !value.trim()) return null;
    try {
        const url = new URL(value.trim());
        if (url.protocol === "https:") return url.href;
        if (url.protocol === "http:" && !httpsOnly) return url.href;
    } catch {
        /* not a URL */
    }
    return null;
}

function privacyLink(
    config: CartConsentConfig | null | undefined,
    label: string,
): HTMLAnchorElement | null {
    const href = safeHttpUrl(config?.popup?.privacy_url);
    if (!href) return null;
    const link = document.createElement("a");
    link.href = href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = label;
    link.style.cssText = "color:inherit;text-decoration:underline";
    return link;
}

/** What the visitor agrees to in the popup, as kept with their answer. */
export function popupConsentText(texts: CartConsentTexts): string {
    return `${texts.title}\n${texts.body}\n[${texts.accept}]`;
}

export class CartConsentPopup {
    private static readonly Z_INDEX = "2147483645";

    private root?: HTMLElement;
    private previousFocus?: Element | null;
    private onKeyDown?: (event: KeyboardEvent) => void;

    public isVisible(): boolean {
        return !!this.root?.isConnected;
    }

    public show(params: {
        config: CartConsentConfig | null | undefined;
        resolved: ResolvedCartConsentTexts;
        onAccept: () => void;
        onDecline: () => void;
    }): void {
        if (typeof document === "undefined" || this.isVisible()) {
            return;
        }
        const { config, resolved, onAccept, onDecline } = params;
        const { texts } = resolved;
        const style = config?.popup?.style ?? {};
        const centered = style.position !== "bottom";
        const radius =
            typeof style.radius === "number" &&
            style.radius >= 0 &&
            style.radius <= 40
                ? style.radius
                : 12;

        const root = document.createElement("div");
        root.setAttribute("data-ei-cart-consent-popup", "");
        root.setAttribute("lang", resolved.locale);
        root.style.cssText = [
            "position:fixed",
            `z-index:${CartConsentPopup.Z_INDEX}`,
            "box-sizing:border-box",
            "display:flex",
            "justify-content:center",
            centered
                ? "inset:0;align-items:center;padding:16px;background:rgba(0,0,0,0.45)"
                : "left:0;right:0;bottom:0;align-items:flex-end;padding:12px;pointer-events:none",
        ].join(";");

        const card = document.createElement("div");
        card.setAttribute("role", "dialog");
        card.setAttribute("aria-modal", centered ? "true" : "false");
        card.setAttribute("aria-labelledby", "ei-cart-consent-title");
        card.setAttribute("aria-describedby", "ei-cart-consent-body");
        card.tabIndex = -1;
        card.style.cssText = [
            "box-sizing:border-box",
            "width:100%",
            "max-width:440px",
            "max-height:calc(100vh - 32px)",
            "overflow:auto",
            "padding:24px",
            `border-radius:${radius}px`,
            "background:#ffffff",
            "color:#1a1a1a",
            "box-shadow:0 10px 40px rgba(0,0,0,0.25)",
            "font-family:inherit",
            "font-size:15px",
            "line-height:1.5",
            "text-align:left",
            "pointer-events:auto",
            "outline:none",
        ].join(";");
        // Through the style object, so a value from the settings can only
        // ever be a colour: anything else is dropped by the browser.
        if (style.background) card.style.background = style.background;
        if (style.text) card.style.color = style.text;

        const imageUrl = safeHttpUrl(style.image_url, true);
        if (imageUrl) {
            const image = document.createElement("img");
            image.src = imageUrl;
            image.alt = "";
            image.style.cssText =
                "display:block;max-width:100%;max-height:120px;margin:0 0 16px;border-radius:6px";
            card.appendChild(image);
        }

        const title = document.createElement("h2");
        title.id = "ei-cart-consent-title";
        title.textContent = texts.title;
        title.style.cssText =
            "margin:0 0 8px;font-size:19px;line-height:1.3;font-weight:600;color:inherit";

        const body = document.createElement("p");
        body.id = "ei-cart-consent-body";
        body.textContent = texts.body;
        body.style.cssText = "margin:0;color:inherit";

        card.append(title, body);

        const link = privacyLink(config, texts.privacy_label);
        if (link) {
            const linkRow = document.createElement("p");
            linkRow.style.cssText = "margin:8px 0 0;font-size:14px";
            linkRow.appendChild(link);
            card.appendChild(linkRow);
        }

        const buttons = document.createElement("div");
        buttons.style.cssText =
            "display:flex;flex-wrap:wrap;gap:10px;margin-top:20px";

        const buttonStyle = [
            "flex:1 1 150px",
            "min-height:44px",
            "padding:10px 16px",
            "box-sizing:border-box",
            `border-radius:${Math.min(radius, 22)}px`,
            "font:inherit",
            "font-weight:600",
            "cursor:pointer",
        ].join(";");

        const accept = document.createElement("button");
        accept.type = "button";
        accept.setAttribute("data-ei-cart-consent-accept", "");
        accept.textContent = texts.accept;
        accept.style.cssText = `${buttonStyle};border:2px solid #1a1a1a;background:#1a1a1a;color:#ffffff`;
        if (style.button_background) {
            accept.style.background = style.button_background;
            accept.style.borderColor = style.button_background;
        }
        if (style.button_text) accept.style.color = style.button_text;

        const decline = document.createElement("button");
        decline.type = "button";
        decline.setAttribute("data-ei-cart-consent-decline", "");
        decline.textContent = texts.decline;
        decline.style.cssText = `${buttonStyle};border:2px solid currentColor;background:transparent;color:inherit`;

        const finish = (answer: () => void) => {
            this.hide();
            answer();
        };
        accept.addEventListener("click", () => finish(onAccept));
        decline.addEventListener("click", () => finish(onDecline));
        // "No" first in the page order, so it is not the harder one to reach
        buttons.append(decline, accept);
        card.appendChild(buttons);
        root.appendChild(card);

        // Escape answers no. Tab stays inside the dialog while it covers
        // the page.
        this.onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                event.stopPropagation();
                finish(onDecline);
                return;
            }
            if (event.key !== "Tab" || !centered) return;
            const stops = Array.from(
                card.querySelectorAll<HTMLElement>("a[href], button"),
            );
            if (!stops.length) return;
            const first = stops[0]!;
            const last = stops[stops.length - 1]!;
            const active = document.activeElement;
            if (event.shiftKey && (active === first || active === card)) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && active === last) {
                event.preventDefault();
                first.focus();
            }
        };
        root.addEventListener("keydown", this.onKeyDown);

        this.previousFocus = document.activeElement;
        document.body.appendChild(root);
        this.root = root;
        // Only the covering dialog takes the focus: the card at the bottom
        // must not pull the visitor out of the field they are typing in.
        if (centered) {
            try {
                card.focus({ preventScroll: true });
            } catch {
                /* focus is a convenience */
            }
        }
    }

    public hide(): void {
        const root = this.root;
        if (!root) return;
        this.root = undefined;
        if (this.onKeyDown) root.removeEventListener("keydown", this.onKeyDown);
        const hadFocus = root.contains(document.activeElement);
        root.remove();
        if (hadFocus && this.previousFocus instanceof HTMLElement) {
            try {
                this.previousFocus.focus({ preventScroll: true });
            } catch {
                /* the page keeps the focus where it is */
            }
        }
        this.previousFocus = undefined;
    }
}

/**
 * The checkbox by the contact fields. Never read by cart capture
 * (`data-ei-no-capture`), and never ticked for the visitor: `checked` only
 * shows an answer they have already given.
 */
export function createCartConsentCheckbox(params: {
    config: CartConsentConfig | null | undefined;
    resolved: ResolvedCartConsentTexts;
    checked: boolean;
    onChange: (checked: boolean) => void;
}): HTMLElement {
    const { config, resolved, checked, onChange } = params;
    const wrapper = document.createElement("div");
    wrapper.setAttribute("data-ei-cart-consent-checkbox", "");
    wrapper.setAttribute("data-ei-no-capture", "");
    wrapper.setAttribute("lang", resolved.locale);
    wrapper.style.cssText =
        "display:flex;align-items:flex-start;gap:10px;margin:12px 0 0;font:inherit;font-size:14px;line-height:1.4;color:inherit;text-align:left";

    const input = document.createElement("input");
    input.type = "checkbox";
    input.id = "ei-cart-consent";
    input.name = "ei-cart-consent";
    input.checked = checked;
    input.style.cssText =
        "flex:0 0 auto;width:18px;height:18px;margin:1px 0 0;cursor:pointer;appearance:auto;-webkit-appearance:checkbox";
    input.addEventListener("change", () => onChange(input.checked));

    const text = document.createElement("span");
    const label = document.createElement("label");
    label.htmlFor = input.id;
    label.textContent = resolved.texts.checkbox;
    label.style.cssText = "cursor:pointer";
    text.appendChild(label);
    const link = privacyLink(config, resolved.texts.privacy_label);
    if (link) {
        text.append(" ", link);
    }

    wrapper.append(input, text);
    return wrapper;
}

/** What the visitor agrees to in the exit popup, as kept with their answer. */
export function exitConsentText(texts: CartConsentTexts): string {
    return `${texts.exit_title}\n${texts.exit_body}\n[${texts.exit_accept}]`;
}

const EXIT_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * The popup for a visitor who is about to leave with a cart: it asks for
 * their e-mail address and whether they want a reminder. Sending the form
 * is the yes; nothing is prefilled or ticked for them. Always a dialog over
 * the page, in the colours of the consent popup.
 */
export class CartExitPopup {
    private static readonly Z_INDEX = "2147483645";

    private root?: HTMLElement;
    private previousFocus?: Element | null;
    private doneTimer?: ReturnType<typeof setTimeout>;

    public isVisible(): boolean {
        return !!this.root?.isConnected;
    }

    public show(params: {
        config: CartConsentConfig | null | undefined;
        resolved: ResolvedCartConsentTexts;
        onSubmit: (email: string) => void;
        onDecline: () => void;
    }): void {
        if (typeof document === "undefined" || this.isVisible()) {
            return;
        }
        const { config, resolved, onSubmit, onDecline } = params;
        const { texts } = resolved;
        const style = config?.popup?.style ?? {};
        const radius =
            typeof style.radius === "number" &&
            style.radius >= 0 &&
            style.radius <= 40
                ? style.radius
                : 12;

        const root = document.createElement("div");
        root.setAttribute("data-ei-cart-exit-popup", "");
        root.setAttribute("data-ei-no-capture", "");
        root.setAttribute("lang", resolved.locale);
        root.style.cssText = [
            "position:fixed",
            "inset:0",
            `z-index:${CartExitPopup.Z_INDEX}`,
            "box-sizing:border-box",
            "display:flex",
            "align-items:center",
            "justify-content:center",
            "padding:16px",
            "background:rgba(0,0,0,0.45)",
        ].join(";");

        const card = document.createElement("form");
        card.noValidate = true;
        card.setAttribute("role", "dialog");
        card.setAttribute("aria-modal", "true");
        card.setAttribute("aria-labelledby", "ei-cart-exit-title");
        card.setAttribute("aria-describedby", "ei-cart-exit-body");
        card.style.cssText = [
            "box-sizing:border-box",
            "width:100%",
            "max-width:440px",
            "max-height:calc(100vh - 32px)",
            "overflow:auto",
            "margin:0",
            "padding:24px",
            `border-radius:${radius}px`,
            "background:#ffffff",
            "color:#1a1a1a",
            "box-shadow:0 10px 40px rgba(0,0,0,0.25)",
            "font-family:inherit",
            "font-size:15px",
            "line-height:1.5",
            "text-align:left",
        ].join(";");
        if (style.background) card.style.background = style.background;
        if (style.text) card.style.color = style.text;

        const title = document.createElement("h2");
        title.id = "ei-cart-exit-title";
        title.textContent = texts.exit_title;
        title.style.cssText =
            "margin:0 0 8px;font-size:19px;line-height:1.3;font-weight:600;color:inherit";

        const body = document.createElement("p");
        body.id = "ei-cart-exit-body";
        body.textContent = texts.exit_body;
        body.style.cssText = "margin:0;color:inherit";

        const label = document.createElement("label");
        label.htmlFor = "ei-cart-exit-email";
        label.textContent = texts.exit_email;
        label.style.cssText =
            "display:block;margin:16px 0 6px;font-size:14px;font-weight:600";

        // Our own name and no type="email": neither the page's form code nor
        // our capture takes it for the checkout's own field.
        const input = document.createElement("input");
        input.id = "ei-cart-exit-email";
        input.name = "ei-cart-exit-email";
        input.type = "text";
        input.inputMode = "email";
        input.autocomplete = "email";
        input.spellcheck = false;
        input.setAttribute("autocapitalize", "off");
        input.setAttribute("aria-describedby", "ei-cart-exit-error");
        input.style.cssText = [
            "box-sizing:border-box",
            "display:block",
            "width:100%",
            "min-height:44px",
            "padding:10px 12px",
            "border:1px solid #767676",
            `border-radius:${Math.min(radius, 10)}px`,
            "background:#ffffff",
            "color:#1a1a1a",
            "font:inherit",
            "font-size:16px",
        ].join(";");

        const error = document.createElement("p");
        error.id = "ei-cart-exit-error";
        error.setAttribute("role", "alert");
        error.style.cssText =
            "margin:6px 0 0;min-height:1.4em;font-size:14px;color:#b3261e";

        card.append(title, body, label, input, error);

        const link = privacyLink(config, texts.privacy_label);
        if (link) {
            const linkRow = document.createElement("p");
            linkRow.style.cssText = "margin:4px 0 0;font-size:14px";
            linkRow.appendChild(link);
            card.appendChild(linkRow);
        }

        const buttons = document.createElement("div");
        buttons.style.cssText =
            "display:flex;flex-wrap:wrap;gap:10px;margin-top:16px";
        const buttonStyle = [
            "flex:1 1 150px",
            "min-height:44px",
            "padding:10px 16px",
            "box-sizing:border-box",
            `border-radius:${Math.min(radius, 22)}px`,
            "font:inherit",
            "font-weight:600",
            "cursor:pointer",
        ].join(";");

        const decline = document.createElement("button");
        decline.type = "button";
        decline.setAttribute("data-ei-cart-exit-decline", "");
        decline.textContent = texts.exit_decline;
        decline.style.cssText = `${buttonStyle};border:2px solid currentColor;background:transparent;color:inherit`;

        const accept = document.createElement("button");
        accept.type = "submit";
        accept.setAttribute("data-ei-cart-exit-accept", "");
        accept.textContent = texts.exit_accept;
        accept.style.cssText = `${buttonStyle};border:2px solid #1a1a1a;background:#1a1a1a;color:#ffffff`;
        if (style.button_background) {
            accept.style.background = style.button_background;
            accept.style.borderColor = style.button_background;
        }
        if (style.button_text) accept.style.color = style.button_text;

        buttons.append(decline, accept);
        card.appendChild(buttons);
        root.appendChild(card);

        decline.addEventListener("click", () => {
            this.hide();
            onDecline();
        });
        card.addEventListener("submit", (event) => {
            event.preventDefault();
            const email = input.value.trim();
            if (!EXIT_EMAIL.test(email)) {
                error.textContent = texts.exit_invalid;
                input.setAttribute("aria-invalid", "true");
                input.focus();
                return;
            }
            onSubmit(email);
            // A word of thanks in place of the form, then gone
            card.replaceChildren();
            const done = document.createElement("p");
            done.setAttribute("role", "status");
            done.textContent = texts.exit_done;
            done.style.cssText = "margin:0;font-size:16px;font-weight:600";
            card.appendChild(done);
            this.doneTimer = setTimeout(() => this.hide(), 2500);
        });
        root.addEventListener("keydown", (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                event.stopPropagation();
                const answered = !card.contains(input);
                this.hide();
                if (!answered) onDecline();
                return;
            }
            if (event.key !== "Tab") return;
            const stops = Array.from(
                card.querySelectorAll<HTMLElement>("a[href], button, input"),
            );
            if (!stops.length) return;
            const first = stops[0]!;
            const last = stops[stops.length - 1]!;
            const active = document.activeElement;
            if (event.shiftKey && active === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && active === last) {
                event.preventDefault();
                first.focus();
            }
        });

        this.previousFocus = document.activeElement;
        document.body.appendChild(root);
        this.root = root;
        try {
            input.focus({ preventScroll: true });
        } catch {
            /* focus is a convenience */
        }
    }

    public hide(): void {
        if (this.doneTimer) {
            clearTimeout(this.doneTimer);
            this.doneTimer = undefined;
        }
        const root = this.root;
        if (!root) return;
        this.root = undefined;
        const hadFocus = root.contains(document.activeElement);
        root.remove();
        if (hadFocus && this.previousFocus instanceof HTMLElement) {
            try {
                this.previousFocus.focus({ preventScroll: true });
            } catch {
                /* the page keeps the focus where it is */
            }
        }
        this.previousFocus = undefined;
    }
}
