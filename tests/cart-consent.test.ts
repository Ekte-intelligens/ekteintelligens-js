import { AbandonedCartTool } from "../src/tools/abandoned-cart";
import {
    CartConsent,
    CART_CONSENT_DENIAL_MAX_AGE_MS,
    CART_CONSENT_GRANT_MAX_AGE_MS,
} from "../src/tools/cart-consent";
import { EkteIntelligensSDK } from "../src/sdk";
import { SDKOptions } from "../src/types";

// This suite runs against the real CartConsent (see tests/setupJest.ts).

const mockSubmitted: any[] = [];
const mockCampaign: { type: string; config: any; input_mapping: any } = {
    type: "default",
    config: {},
    input_mapping: null,
};

jest.mock("../src/services/supabase-service", () => ({
    SupabaseService: jest.fn().mockImplementation(() => ({
        getCheckoutCampaign: jest.fn().mockImplementation(async () => ({
            id: "campaign-1",
            type: mockCampaign.type,
            average_checkout_value: 0,
            config: mockCampaign.config,
            input_mapping: mockCampaign.input_mapping,
            product_mapping: null,
            total_selector: null,
        })),
        submitCartSession: jest.fn().mockImplementation(async (payload) => {
            mockSubmitted.push(JSON.parse(JSON.stringify(payload)));
            return { id: payload.id || "session-1", success: true };
        }),
        deleteCartSession: jest.fn().mockResolvedValue(true),
        completeCartSessionByEngineIds: jest.fn().mockResolvedValue(true),
        createEvent: jest.fn().mockResolvedValue(true),
    })),
}));

const CONFIRMED = { privacy_policy_confirmed_at: "2027-01-02T10:00:00.000Z" };
const options: SDKOptions = {
    organizationId: "org-1",
    checkoutCampaignId: "campaign-1",
    features: { abandonedCart: true },
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
// Past the 300 ms debounce of an upload
const settle = () => sleep(450);

const popup = () =>
    document.querySelector<HTMLElement>("[data-ei-cart-consent-popup]");
const checkbox = () =>
    document.querySelector<HTMLInputElement>(
        "[data-ei-cart-consent-checkbox] input",
    );
const click = (selector: string) =>
    document.querySelector<HTMLElement>(selector)!.click();
const blur = (selector: string, value: string) => {
    const input = document.querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event("input"));
    input.dispatchEvent(new Event("blur"));
};
// The visitor goes into a field
const enter = (selector: string) =>
    document
        .querySelector<HTMLInputElement>(selector)!
        .dispatchEvent(new Event("focusin", { bubbles: true }));
const tick = (checked: boolean) => {
    const box = checkbox()!;
    box.checked = checked;
    box.dispatchEvent(new Event("change"));
};
const uploads = () => mockSubmitted.filter((p) => p.consent?.granted === true);
const withdrawals = () =>
    mockSubmitted.filter((p) => p.consent?.granted === false);

describe("CartConsent", () => {
    beforeEach(() => {
        localStorage.clear();
        delete (window as any).Cookiebot;
    });

    it("grants nothing before the privacy policy is confirmed", () => {
        CartConsent.configure("campaign-1", {});
        CartConsent.grant("popup");

        expect(CartConsent.isPrivacyPolicyConfirmed()).toBe(false);
        expect(CartConsent.isGranted()).toBe(false);
        expect(CartConsent.needsAnswer()).toBe(false);
    });

    it("asks until the visitor has answered, and keeps the answer", () => {
        CartConsent.configure("campaign-1", CONFIRMED);
        expect(CartConsent.needsAnswer()).toBe(true);
        expect(CartConsent.isGranted()).toBe(false);

        CartConsent.grant("popup", "the text", "nb");

        expect(CartConsent.needsAnswer()).toBe(false);
        expect(CartConsent.current()).toMatchObject({
            granted: true,
            source: "popup",
            text: "the text",
            locale: "nb",
        });
        // A later page load reads it from the device
        CartConsent.reset();
        CartConsent.configure("campaign-1", CONFIRMED);
        expect(CartConsent.isGranted()).toBe(true);
    });

    it("keeps a no, and offers the checkbox after it", () => {
        CartConsent.configure("campaign-1", CONFIRMED);
        CartConsent.deny("popup");

        expect(CartConsent.isGranted()).toBe(false);
        expect(CartConsent.needsAnswer()).toBe(false);
        expect(CartConsent.showsCheckbox()).toBe(true);
        expect(CartConsent.ownAnswer()).toBe("denied");
    });

    it("keeps answers per campaign", () => {
        CartConsent.configure("campaign-1", CONFIRMED);
        CartConsent.grant("popup");
        CartConsent.configure("campaign-2", CONFIRMED);

        expect(CartConsent.isGranted()).toBe(false);
        expect(CartConsent.needsAnswer()).toBe(true);
    });

    it("asks again once an answer is too old", () => {
        const now = jest.spyOn(Date, "now");
        now.mockReturnValue(1_800_000_000_000);
        CartConsent.configure("campaign-1", CONFIRMED);
        CartConsent.grant("popup");
        now.mockReturnValue(1_800_000_000_000 + CART_CONSENT_GRANT_MAX_AGE_MS + 1);
        expect(CartConsent.isGranted()).toBe(false);
        expect(CartConsent.needsAnswer()).toBe(true);

        CartConsent.deny("popup");
        now.mockReturnValue(
            1_800_000_000_000 +
                CART_CONSENT_GRANT_MAX_AGE_MS +
                CART_CONSENT_DENIAL_MAX_AGE_MS +
                2,
        );
        expect(CartConsent.needsAnswer()).toBe(true);
        now.mockRestore();
    });

    it("takes marketing consent only for campaigns that accept it", () => {
        (window as any).Cookiebot = {
            hasResponse: true,
            consent: { statistics: true, marketing: true },
        };
        CartConsent.configure("campaign-1", CONFIRMED);
        expect(CartConsent.isGranted()).toBe(false);

        CartConsent.configure("campaign-1", {
            ...CONFIRMED,
            marketing_consent_sufficient: true,
        });
        expect(CartConsent.current()).toMatchObject({
            granted: true,
            source: "marketing",
        });
        expect(CartConsent.needsAnswer()).toBe(false);
        expect(CartConsent.showsCheckbox()).toBe(false);
    });

    it("does not take statistics consent for marketing consent", () => {
        (window as any).Cookiebot = {
            hasResponse: true,
            consent: { statistics: true, marketing: false },
        };
        CartConsent.configure("campaign-1", {
            ...CONFIRMED,
            marketing_consent_sufficient: true,
        });

        expect(CartConsent.isGranted()).toBe(false);
        expect(CartConsent.needsAnswer()).toBe(true);
    });

    it("lets the visitor's own no win over marketing consent", () => {
        (window as any).Cookiebot = {
            hasResponse: true,
            consent: { statistics: true, marketing: true },
        };
        CartConsent.configure("campaign-1", {
            ...CONFIRMED,
            marketing_consent_sufficient: true,
        });
        CartConsent.deny("checkbox");

        expect(CartConsent.isGranted()).toBe(false);
    });

    it("waits for the site's own answer when consent is collected externally", () => {
        CartConsent.configure("campaign-1", { ...CONFIRMED, external: true });
        // Our own question is not asked, and an answer to it does not count
        expect(CartConsent.needsAnswer()).toBe(false);
        CartConsent.grant("popup");
        expect(CartConsent.isGranted()).toBe(false);

        CartConsent.setExternal(true);
        expect(CartConsent.current()).toMatchObject({
            granted: true,
            source: "external",
        });
        CartConsent.setExternal(false);
        expect(CartConsent.isGranted()).toBe(false);
    });

    it("goes by the last answer when the device stops taking writes", () => {
        CartConsent.configure("campaign-1", CONFIRMED);
        CartConsent.grant("popup");
        const setItem = jest
            .spyOn(Storage.prototype, "setItem")
            .mockImplementation(() => {
                throw new Error("QuotaExceededError");
            });

        CartConsent.deny("checkbox");

        expect(CartConsent.isGranted()).toBe(false);
        expect(CartConsent.ownAnswer()).toBe("denied");
        setItem.mockRestore();
    });

    it("tells a no from not having been asked", () => {
        CartConsent.configure("campaign-1", CONFIRMED);
        expect(CartConsent.isRefused()).toBe(false);
        CartConsent.deny("popup");
        expect(CartConsent.isRefused()).toBe(true);
        CartConsent.grant("checkbox");
        expect(CartConsent.isRefused()).toBe(false);
    });

    it("ignores the site's answer for campaigns that ask for themselves", () => {
        CartConsent.configure("campaign-1", CONFIRMED);
        CartConsent.setExternal(true);

        expect(CartConsent.isGranted()).toBe(false);
        expect(CartConsent.needsAnswer()).toBe(true);
    });
});

describe("cart capture and consent", () => {
    let tool: AbandonedCartTool | undefined;

    // Starts the tool. The campaigns here name no form, so the visitor is
    // asked when they go into a contact field: `enterEmail` does that.
    const start = async (enterEmail = true) => {
        tool = new AbandonedCartTool(options);
        await tool.initialize();
        if (enterEmail && document.querySelector('[name="email"]')) {
            enter('[name="email"]');
        }
        return tool;
    };

    beforeEach(() => {
        mockSubmitted.length = 0;
        mockCampaign.type = "default";
        mockCampaign.config = { consent: { ...CONFIRMED } };
        mockCampaign.input_mapping = null;
        localStorage.clear();
        sessionStorage.clear();
        delete (window as any).Cookiebot;
        (window as any).dataLayer = [];
        window.history.replaceState({}, "", "/");
        document.documentElement.lang = "en";
        document.body.innerHTML = `
            <form>
                <div class="field"><label>Email</label><input name="email" type="email" /></div>
                <div class="field"><input name="first_name" /></div>
            </form>`;
    });

    afterEach(() => {
        tool?.destroy();
        tool = undefined;
        document.body.innerHTML = "";
    });

    it("captures nothing and asks nothing before the privacy policy is confirmed", async () => {
        mockCampaign.config = {};
        await start();

        blur('[name="email"]', "kari@example.com");
        await settle();

        expect(popup()).toBeNull();
        expect(checkbox()).toBeNull();
        expect(mockSubmitted).toHaveLength(0);
    });

    it("asks when the page has a contact field, and uploads nothing meanwhile", async () => {
        await start();

        expect(popup()).not.toBeNull();
        expect(popup()!.textContent).toContain("reminder");
        blur('[name="email"]', "kari@example.com");
        await settle();

        expect(mockSubmitted).toHaveLength(0);
    });

    it("does not ask on a page without a contact field", async () => {
        document.body.innerHTML = `<input name="search" />`;
        await start();
        enter('[name="search"]');

        expect(popup()).toBeNull();
    });

    it("a campaign that names no form asks only when the visitor goes into a contact field", async () => {
        // e.g. a newsletter field in the footer of every page
        await start(false);
        expect(popup()).toBeNull();

        enter('[name="first_name"]');
        expect(popup()).toBeNull();

        enter('[name="email"]');
        expect(popup()).not.toBeNull();
    });

    it("a campaign that names its form asks when that form's contact field is on the page", async () => {
        mockCampaign.input_mapping = { form_selector: "form" };
        await start(false);

        expect(popup()).not.toBeNull();
    });

    it("does not ask for a contact field the page keeps hidden", async () => {
        mockCampaign.input_mapping = { form_selector: "form" };
        document.body.innerHTML = `
            <form><div style="display:none"><input type="email" name="newsletter_email" /></div></form>`;
        await start(false);

        expect(popup()).toBeNull();
    });

    it("keeps the checkbox by the field, not after the page's own root", async () => {
        document.body.innerHTML = `<div id="app"><input type="email" name="email" /></div>`;
        await start();
        click("[data-ei-cart-consent-decline]");

        const box = checkbox()!.closest("[data-ei-cart-consent-checkbox]")!;
        expect(box.parentElement!.id).toBe("app");
        expect(box.previousElementSibling).toBe(
            document.querySelector('[name="email"]'),
        );
    });

    it("withdraws a cart stored earlier when the visitor's first answer is no", async () => {
        // From before the question existed, or the link the visitor came by
        localStorage.setItem("ei_session_id", "session-old");
        await start();
        expect(popup()).not.toBeNull();

        click("[data-ei-cart-consent-decline]");
        await settle();

        expect(withdrawals()).toHaveLength(1);
        expect(withdrawals()[0]).toMatchObject({
            id: "session-old",
            content: {},
            consent: { granted: false, source: "popup" },
        });
    });

    it("withdraws on the next page when the no came where no request could be sent, and only once", async () => {
        localStorage.setItem("ei_session_id", "session-old");
        CartConsent.configure("campaign-1", CONFIRMED);
        CartConsent.deny("checkbox");

        await start();
        await settle();
        expect(withdrawals()).toHaveLength(1);

        tool!.destroy();
        localStorage.setItem("ei_session_id", "session-old");
        await start();
        await settle();
        expect(withdrawals()).toHaveLength(1);
    });

    it("leaves a stored cart alone while the visitor has not answered", async () => {
        localStorage.setItem("ei_session_id", "session-old");
        await start();
        await settle();

        expect(mockSubmitted).toHaveLength(0);
    });

    it("uploads what was typed once the visitor says yes, with the agreement", async () => {
        await start();
        blur('[name="email"]', "kari@example.com");

        click("[data-ei-cart-consent-accept]");
        await settle();

        expect(popup()).toBeNull();
        expect(uploads()).toHaveLength(1);
        expect(uploads()[0].content.email).toBe("kari@example.com");
        expect(uploads()[0].consent).toMatchObject({
            granted: true,
            source: "popup",
            locale: "en",
        });
        expect(uploads()[0].consent.text).toContain("Yes, remind me");
        // The checkbox stays by the field, ticked, as the way back
        expect(checkbox()!.checked).toBe(true);
    });

    it("after a no: an unticked checkbox by the field, and still no upload", async () => {
        await start();

        click("[data-ei-cart-consent-decline]");
        blur('[name="email"]', "kari@example.com");
        await settle();

        expect(popup()).toBeNull();
        expect(checkbox()!.checked).toBe(false);
        // Right after the field's own wrapper, not inside the next field
        expect(
            document
                .querySelector('[name="email"]')!
                .closest(".field")!.nextElementSibling,
        ).toBe(checkbox()!.closest("[data-ei-cart-consent-checkbox]"));
        expect(mockSubmitted).toHaveLength(0);
    });

    it("does not ask again on the next page after a no", async () => {
        await start();
        click("[data-ei-cart-consent-decline]");
        tool!.destroy();

        await start();

        expect(popup()).toBeNull();
        expect(checkbox()!.checked).toBe(false);
    });

    it("captures from the moment the checkbox is ticked", async () => {
        await start();
        click("[data-ei-cart-consent-decline]");
        blur('[name="email"]', "kari@example.com");

        tick(true);
        await settle();

        expect(uploads()).toHaveLength(1);
        expect(uploads()[0].consent).toMatchObject({
            granted: true,
            source: "checkbox",
        });
        expect(uploads()[0].consent.text).toContain("Send me a reminder");
    });

    it("withdraws the cart when the visitor unticks the checkbox", async () => {
        await start();
        click("[data-ei-cart-consent-accept]");
        blur('[name="email"]', "kari@example.com");
        await settle();
        expect(uploads()).toHaveLength(1);

        tick(false);
        await settle();
        blur('[name="first_name"]', "Kari");
        await settle();

        expect(withdrawals()).toHaveLength(1);
        expect(withdrawals()[0]).toMatchObject({
            id: "session-1",
            content: {},
            consent: { granted: false, source: "checkbox" },
        });
        // And nothing after it
        expect(mockSubmitted[mockSubmitted.length - 1].consent.granted).toBe(
            false,
        );
    });

    it("Escape answers no", async () => {
        await start();

        popup()!.dispatchEvent(
            new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
        );

        expect(popup()).toBeNull();
        expect(CartConsent.ownAnswer()).toBe("denied");
    });

    it("shows the organization's own text for the page's language", async () => {
        document.documentElement.lang = "nb";
        mockCampaign.config = {
            consent: {
                ...CONFIRMED,
                popup: {
                    privacy_url: "https://hotel.example/personvern",
                    texts: { nb: { title: "<b>Egen tittel</b>" } },
                },
            },
        };
        await start();

        // As text, never as markup; our text for what was left empty
        expect(popup()!.querySelector("h2")!.textContent).toBe(
            "<b>Egen tittel</b>",
        );
        expect(popup()!.querySelector("b")).toBeNull();
        expect(popup()!.textContent).toContain("Nei takk");
        expect(popup()!.querySelector("a")!.getAttribute("href")).toBe(
            "https://hotel.example/personvern",
        );
    });

    it("drops a privacy link that is not a web address", async () => {
        mockCampaign.config = {
            consent: {
                ...CONFIRMED,
                popup: { privacy_url: "javascript:alert(1)" },
            },
        };
        await start();

        expect(popup()!.querySelector("a")).toBeNull();
    });

    it("captures on marketing consent without asking, for campaigns that accept it", async () => {
        (window as any).Cookiebot = {
            hasResponse: true,
            consent: { statistics: false, marketing: true },
        };
        mockCampaign.config = {
            consent: { ...CONFIRMED, marketing_consent_sufficient: true },
        };
        await start();

        blur('[name="email"]', "kari@example.com");
        await settle();

        expect(popup()).toBeNull();
        expect(checkbox()).toBeNull();
        expect(uploads()).toHaveLength(1);
        expect(uploads()[0].consent.source).toBe("marketing");
    });

    it("stops and withdraws when marketing consent is taken back", async () => {
        (window as any).Cookiebot = {
            hasResponse: true,
            consent: { statistics: false, marketing: true },
        };
        mockCampaign.config = {
            consent: { ...CONFIRMED, marketing_consent_sufficient: true },
        };
        await start();
        blur('[name="email"]', "kari@example.com");
        await settle();

        (window as any).Cookiebot.consent.marketing = false;
        await sleep(1300);

        expect(withdrawals()).toHaveLength(1);
        expect(withdrawals()[0].consent.source).toBe("marketing");
        // Now it is our own question's turn
        expect(popup()).not.toBeNull();
    });

    it("leaves the asking to the site when consent is collected externally", async () => {
        mockCampaign.config = { consent: { ...CONFIRMED, external: true } };
        const sdk = new EkteIntelligensSDK(options);
        await start();
        blur('[name="email"]', "kari@example.com");
        await settle();
        expect(popup()).toBeNull();
        expect(checkbox()).toBeNull();
        expect(mockSubmitted).toHaveLength(0);

        sdk.setAbandonedCartConsent(true);
        await settle();

        expect(uploads()).toHaveLength(1);
        expect(uploads()[0].consent.source).toBe("external");

        sdk.setAbandonedCartConsent(false);
        await settle();
        expect(withdrawals()).toHaveLength(1);
    });

    it("withdraws when the site reports a no before the SDK has started", async () => {
        mockCampaign.config = { consent: { ...CONFIRMED, external: true } };
        localStorage.setItem("ei_session_id", "session-old");
        new EkteIntelligensSDK(options).setAbandonedCartConsent(false);

        await start();
        await settle();

        expect(withdrawals()).toHaveLength(1);
        expect(withdrawals()[0].consent.source).toBe("external");
    });

    it("leaves the asking to the site, also for the contact section", async () => {
        mockCampaign.config = { consent: { ...CONFIRMED, external: true } };
        const sdk = new EkteIntelligensSDK(options);
        await start();

        blur('[name="email"]', "kari@example.com");
        await settle();
        expect(popup()).toBeNull();
        expect(checkbox()).toBeNull();
        expect(mockSubmitted).toHaveLength(0);

        sdk.setAbandonedCartConsent(true);
        await settle();

        expect(uploads()).toHaveLength(1);
        expect(uploads()[0].consent.source).toBe("external");

        sdk.setAbandonedCartConsent(false);
        await settle();
        expect(withdrawals()).toHaveLength(1);
    });

    describe("BookVisit contact section", () => {
        const section = () =>
            document.querySelector<HTMLElement>("[data-ei-autofields]");

        beforeEach(() => {
            mockCampaign.type = "bookvisit";
            mockCampaign.config = {
                bookvisit: { channel_id: "channel" },
                consent: { ...CONFIRMED },
            };
            window.history.replaceState({}, "", "/checkout");
            document.body.innerHTML = `
                <div id="main_content_container">
                    <input id="customer-emailAddress" name="emailAddress" type="email">
                </div>`;
            (global as any).fetch = jest.fn().mockResolvedValue({
                ok: true,
                json: async () => ({
                    booking: { bookingData: { totalPrice: 1000, rooms: [] } },
                }),
            });
        });

        it("asks first, and shows the section once the visitor says yes", async () => {
            await start();
            expect(popup()).not.toBeNull();
            expect(section()).toBeNull();

            click("[data-ei-cart-consent-accept]");

            expect(popup()).toBeNull();
            expect(section()).not.toBeNull();
            expect(checkbox()!.checked).toBe(true);
            expect(section()!.contains(checkbox())).toBe(true);
        });

        it("after a no: the section with an unticked checkbox, nothing kept or uploaded", async () => {
            await start();
            click("[data-ei-cart-consent-decline]");

            expect(section()).not.toBeNull();
            expect(checkbox()!.checked).toBe(false);

            blur("#ei-contact-email", "kari@example.com");
            await settle();

            expect(sessionStorage.getItem("autofield_email")).toBeNull();
            expect(mockSubmitted).toHaveLength(0);

            tick(true);
            await settle();

            expect(sessionStorage.getItem("autofield_email")).toBe(
                "kari@example.com",
            );
            expect(uploads()).toHaveLength(1);
            expect(uploads()[0].content.email).toBe("kari@example.com");
        });

        it("shows the section at once to a visitor who agreed earlier", async () => {
            CartConsent.configure("campaign-1", CONFIRMED);
            CartConsent.grant("popup");
            await start();

            expect(popup()).toBeNull();
            expect(section()).not.toBeNull();
        });

        it("forgets the stored contact details when the yes is taken back", async () => {
            await start();
            click("[data-ei-cart-consent-accept]");
            blur("#ei-contact-email", "kari@example.com");
            await settle();
            expect(sessionStorage.getItem("autofield_email")).toBe(
                "kari@example.com",
            );

            tick(false);
            await settle();

            expect(sessionStorage.getItem("autofield_email")).toBeNull();
            expect(withdrawals()).toHaveLength(1);
        });

        it("shows no section when the site asks for itself and has not said yes", async () => {
            mockCampaign.config.consent.external = true;
            await start();

            expect(popup()).toBeNull();
            expect(section()).toBeNull();

            CartConsent.setExternal(true);

            expect(section()).not.toBeNull();
            expect(checkbox()).toBeNull();
        });
    });
});
