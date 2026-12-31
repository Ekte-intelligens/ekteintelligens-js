import { AbandonedCartTool } from "../src/tools/abandoned-cart";
import { CartConsent } from "../src/tools/cart-consent";
import { SDKOptions } from "../src/types";

// Runs against the real CartConsent (file name contains "consent", see
// tests/setupJest.ts).

const mockSubmitted: any[] = [];
const mockCampaign: { config: any; product_mapping: any } = {
    config: {},
    product_mapping: null,
};

jest.mock("../src/services/supabase-service", () => ({
    SupabaseService: jest.fn().mockImplementation(() => ({
        getCheckoutCampaign: jest.fn().mockImplementation(async () => ({
            id: "campaign-1",
            type: "default",
            average_checkout_value: 0,
            config: mockCampaign.config,
            input_mapping: null,
            product_mapping: mockCampaign.product_mapping,
            total_selector: null,
        })),
        submitCartSession: jest.fn().mockImplementation(async (payload) => {
            mockSubmitted.push(JSON.parse(JSON.stringify(payload)));
            return { id: payload.id || "session-1", success: true };
        }),
    })),
}));

// One product on the page is a cart
jest.mock("../src/utils/product-detector", () => ({
    ProductDetector: jest.fn().mockImplementation(() => ({
        detectProducts: () => (global as any).__products ?? [],
    })),
}));

const CONFIRMED = { privacy_policy_confirmed_at: "2027-01-02T10:00:00.000Z" };
const options: SDKOptions = {
    organizationId: "org-1",
    checkoutCampaignId: "campaign-1",
    features: { abandonedCart: true },
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const settle = () => sleep(450);
const tick = () => sleep(0);

const exitPopup = () =>
    document.querySelector<HTMLElement>("[data-ei-cart-exit-popup]");
const leaveByTheTop = () =>
    document.dispatchEvent(
        new MouseEvent("mouseout", { clientY: -5, relatedTarget: null }),
    );
const closeTheTab = () => {
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
};
const typeEmail = (value: string) => {
    exitPopup()!.querySelector<HTMLInputElement>("input")!.value = value;
};
const sendForm = () =>
    exitPopup()!
        .querySelector("form")!
        .dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));

describe("the question on leaving", () => {
    let tool: AbandonedCartTool | undefined;
    const start = async () => {
        tool = new AbandonedCartTool(options);
        await tool.initialize();
        await tick();
        return tool;
    };

    beforeEach(() => {
        mockSubmitted.length = 0;
        mockCampaign.config = {
            consent: { ...CONFIRMED, exit_intent: { enabled: true } },
        };
        (global as any).__products = [{ id: "room-1", name: "Room" }];
        localStorage.clear();
        sessionStorage.clear();
        (window as any).dataLayer = [];
        document.documentElement.lang = "en";
        document.body.innerHTML = `<main><button id="add">Add</button></main>`;
    });

    afterEach(() => {
        tool?.destroy();
        tool = undefined;
        document.body.innerHTML = "";
    });

    it("is off unless the campaign switches it on", async () => {
        mockCampaign.config = { consent: { ...CONFIRMED } };
        await start();

        leaveByTheTop();
        await tick();

        expect(exitPopup()).toBeNull();
        expect(closeTheTab()).toBe(false);
    });

    it("is off until the privacy policy is confirmed", async () => {
        mockCampaign.config = { consent: { exit_intent: { enabled: true } } };
        await start();

        leaveByTheTop();
        await tick();

        expect(exitPopup()).toBeNull();
    });

    it("asks for the e-mail address when the mouse leaves at the top with a cart", async () => {
        await start();

        leaveByTheTop();
        await tick();

        expect(exitPopup()).not.toBeNull();
        expect(exitPopup()!.textContent).toContain("reminder");
        expect(exitPopup()!.querySelector("input")!.value).toBe("");
    });

    it("does not ask without a cart", async () => {
        (global as any).__products = [];
        await start();

        leaveByTheTop();
        await tick();

        expect(exitPopup()).toBeNull();
        expect(closeTheTab()).toBe(false);
    });

    it("does not ask when the mouse only moves between elements or out at the side", async () => {
        await start();

        document.dispatchEvent(
            new MouseEvent("mouseout", {
                clientY: -5,
                relatedTarget: document.body,
            }),
        );
        document.dispatchEvent(
            new MouseEvent("mouseout", { clientY: 300, relatedTarget: null }),
        );
        await tick();

        expect(exitPopup()).toBeNull();
    });

    it("captures the cart with the address and the agreement once the visitor sends it", async () => {
        await start();
        leaveByTheTop();
        await tick();

        typeEmail("kari@example.com");
        sendForm();
        await settle();

        expect(mockSubmitted).toHaveLength(1);
        expect(mockSubmitted[0].content.email).toBe("kari@example.com");
        expect(mockSubmitted[0].products).toHaveLength(1);
        expect(mockSubmitted[0].consent).toMatchObject({
            granted: true,
            source: "exit_popup",
            locale: "en",
        });
        expect(mockSubmitted[0].consent.text).toContain(
            "Yes, send me a reminder",
        );
        expect(exitPopup()!.textContent).toContain("Thanks");
    });

    it("takes nothing that is not an e-mail address", async () => {
        await start();
        leaveByTheTop();
        await tick();

        typeEmail("kari@");
        sendForm();
        await settle();

        expect(exitPopup()!.textContent).toContain("valid email");
        expect(mockSubmitted).toHaveLength(0);
        expect(CartConsent.isGranted()).toBe(false);
    });

    it("after a no thanks: nothing captured, and not asked again", async () => {
        await start();
        leaveByTheTop();
        await tick();

        exitPopup()!
            .querySelector<HTMLElement>("[data-ei-cart-exit-decline]")!
            .click();
        await settle();
        expect(exitPopup()).toBeNull();
        expect(mockSubmitted).toHaveLength(0);

        // A later visit, in a new browser session
        tool!.destroy();
        sessionStorage.clear();
        await start();
        leaveByTheTop();
        await tick();
        expect(exitPopup()).toBeNull();
        expect(closeTheTab()).toBe(false);
    });

    it("asks once per browser session", async () => {
        await start();
        leaveByTheTop();
        await tick();
        exitPopup()!.dispatchEvent(
            new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
        );
        localStorage.removeItem("ei_cart_exit_declined");
        tool!.destroy();

        await start();
        leaveByTheTop();
        await tick();

        expect(exitPopup()).toBeNull();
    });

    it("leaves alone a visitor who said no to the consent question", async () => {
        CartConsent.configure("campaign-1", CONFIRMED);
        CartConsent.deny("popup");
        await start();

        leaveByTheTop();
        await tick();

        expect(exitPopup()).toBeNull();
        expect(closeTheTab()).toBe(false);
    });

    it("is not for campaigns that collect consent themselves", async () => {
        mockCampaign.config.consent.external = true;
        await start();

        leaveByTheTop();
        await tick();

        expect(exitPopup()).toBeNull();
    });

    describe("closing the tab", () => {
        it("has the browser ask, and opens our popup if the visitor stays", async () => {
            await start();

            expect(closeTheTab()).toBe(true);
            expect(exitPopup()).toBeNull();
            await sleep(500);

            expect(exitPopup()).not.toBeNull();
            // The browser is not made to ask a second time
            expect(closeTheTab()).toBe(false);
        });

        it("stays out of the way when the visitor is moving on within the site", async () => {
            await start();

            document.getElementById("add")!.click();

            expect(closeTheTab()).toBe(false);
            await sleep(500);
            expect(exitPopup()).toBeNull();
        });

        it("can be switched off on its own", async () => {
            mockCampaign.config.consent.exit_intent.leave_warning = false;
            await start();

            expect(closeTheTab()).toBe(false);
            leaveByTheTop();
            await tick();
            expect(exitPopup()).not.toBeNull();
        });
    });
});
