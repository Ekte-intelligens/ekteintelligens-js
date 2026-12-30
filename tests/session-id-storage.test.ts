import {
    AbandonedCartTool,
    SESSION_ID_MAX_AGE_MS,
} from "../src/tools/abandoned-cart";
import {
    ensureAnalyticsPayload,
    setAnalyticsConsent,
} from "../src/utils/analytics-collector";
import { SDKOptions } from "../src/types";

jest.mock("../src/services/supabase-service", () => ({
    SupabaseService: jest.fn(),
}));

describe("where the cart session id is kept", () => {
    const { SupabaseService } = jest.requireMock("../src/services/supabase-service");

    const options: SDKOptions = {
        organizationId: "test-org-id",
        checkoutCampaignId: "test-campaign-id",
        features: { abandonedCart: true },
        sessionIdStorage: "consent",
    };

    let tool: AbandonedCartTool;
    let service: {
        getCheckoutCampaign: jest.Mock;
        submitCartSession: jest.Mock;
        deleteCartSession: jest.Mock;
        completeCartSessionByEngineIds: jest.Mock;
    };

    const start = async (
        campaign: Record<string, unknown> = { type: "default" },
        config?: SDKOptions["config"],
        sessionIdStorage: SDKOptions["sessionIdStorage"] = "consent",
    ) => {
        service = {
            getCheckoutCampaign: jest.fn().mockResolvedValue({
                id: "test-campaign-id",
                product_mapping: {},
                input_mapping: null,
                config: {},
                ...campaign,
            }),
            submitCartSession: jest.fn().mockResolvedValue({ id: "session-1", success: true }),
            deleteCartSession: jest.fn().mockResolvedValue(true),
            completeCartSessionByEngineIds: jest.fn().mockResolvedValue(true),
        };
        SupabaseService.mockImplementation(() => service);
        tool = new AbandonedCartTool({ ...options, config, sessionIdStorage });
        (tool as any).fetchBookVisitBasket = jest.fn().mockResolvedValue(null);
        expect(await tool.initialize()).toBe(true);
    };

    const type = (id: string, value: string) => {
        const field = document.querySelector<HTMLInputElement>(`#${id}`)!;
        field.value = value;
        field.dispatchEvent(new Event("input"));
        field.dispatchEvent(new Event("blur"));
    };
    const settle = async () => {
        await jest.advanceTimersByTimeAsync(400);
    };
    const giveEmail = async () => {
        type("email", "kari@example.com");
        await settle();
    };
    const stored = () => localStorage.getItem("ei_session_id");
    const dropCookie = (name: string) => {
        document.cookie = `${name}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
    };

    beforeEach(() => {
        jest.useFakeTimers();
        localStorage.clear();
        sessionStorage.clear();
        ["ei_analytics", "ei_analytics_consent", "sbeSessionID", "shoppingCartId"].forEach(dropCookie);
        delete (window as any).Cookiebot;
        delete (window as any).dataLayer;
        window.history.replaceState({}, "", "/booking");
        document.body.innerHTML = `<input id="email" name="email" type="email">`;
        // As the SDK does before any tool starts: consent is required
        ensureAnalyticsPayload({});
    });

    afterEach(() => {
        tool?.destroy();
        jest.useRealTimers();
    });

    it("is written to the device at once by default, when the site sets no option at all", async () => {
        const plain = {
            getCheckoutCampaign: jest.fn().mockResolvedValue({
                id: "test-campaign-id",
                type: "default",
                product_mapping: {},
                input_mapping: null,
                config: {},
            }),
            submitCartSession: jest.fn().mockResolvedValue({ id: "session-1", success: true }),
        };
        SupabaseService.mockImplementation(() => plain);
        // No sessionIdStorage option at all
        tool = new AbandonedCartTool({
            organizationId: "test-org-id",
            checkoutCampaignId: "test-campaign-id",
            features: { abandonedCart: true },
        });
        expect(await tool.initialize()).toBe(true);
        await giveEmail();

        expect(plain.submitCartSession).toHaveBeenCalled();
        // The stored id is what reports the booking as completed later
        expect(stored()).toBe("session-1");
        expect(tool.getSessionId()).toBe("session-1");
        expect(localStorage.getItem("ei_session_id_at")).toMatch(
            /^\d+:a:session-1$/,
        );
    });

    it("is not written to the device before an answer on a site that set sessionIdStorage: \"consent\"", async () => {
        await start({ type: "default" }, undefined, "consent");
        await giveEmail();

        expect(stored()).toBeNull();
        expect(tool.getSessionId()).toBe("session-1");
    });

    it("by default keeps the stored id when the visitor refuses storage", async () => {
        const plain = {
            getCheckoutCampaign: jest.fn().mockResolvedValue({
                id: "test-campaign-id",
                type: "default",
                product_mapping: {},
                input_mapping: null,
                config: {},
            }),
            submitCartSession: jest.fn().mockResolvedValue({ id: "session-1", success: true }),
        };
        SupabaseService.mockImplementation(() => plain);
        tool = new AbandonedCartTool({
            organizationId: "test-org-id",
            checkoutCampaignId: "test-campaign-id",
            features: { abandonedCart: true },
        });
        expect(await tool.initialize()).toBe(true);
        await giveEmail();

        setAnalyticsConsent(false);

        expect(stored()).toBe("session-1");
    });

    it("is written to the device at once on a site that set sessionIdStorage: \"always\"", async () => {
        await start({ type: "default" }, undefined, "always");
        await giveEmail();

        expect(stored()).toBe("session-1");
    });

    it("is not written to the device before the visitor accepts storage", async () => {
        await start();
        await giveEmail();

        expect(service.submitCartSession).toHaveBeenCalledTimes(1);
        expect(stored()).toBeNull();
        expect(tool.getSessionId()).toBe("session-1");

        // The same session is still updated for as long as the page lives
        type("email", "kari.nordmann@example.com");
        await settle();
        expect(service.submitCartSession.mock.calls[1]![0].id).toBe("session-1");
    });

    it("is written once the visitor accepts, and taken off again on a refusal", async () => {
        await start();
        await giveEmail();
        expect(stored()).toBeNull();

        setAnalyticsConsent(true);
        expect(stored()).toBe("session-1");

        setAnalyticsConsent(false);
        expect(stored()).toBeNull();
        expect(tool.getSessionId()).toBe("session-1");
    });

    it("is written at once for a visitor who has already accepted", async () => {
        setAnalyticsConsent(true);
        await start();
        await giveEmail();

        expect(stored()).toBe("session-1");
    });

    it("is written at once on a site that set requireConsent: false", async () => {
        ensureAnalyticsPayload({ requireConsent: false });
        await start();
        await giveEmail();

        expect(stored()).toBe("session-1");
    });

    it("drops one kept from before the visitor refused, but still uses it on this page", async () => {
        setAnalyticsConsent(false);
        localStorage.setItem("ei_session_id", "old-session");
        await start();

        expect(stored()).toBeNull();
        expect(tool.getSessionId()).toBe("old-session");
    });

    it("drops one a BookVisit visitor refused storage after, when the contact section is not why it is there", async () => {
        setAnalyticsConsent(false);
        localStorage.setItem("ei_session_id", "old-session");
        await start({ type: "bookvisit" });

        expect(stored()).toBeNull();
        expect(tool.getSessionId()).toBe("old-session");
    });

    it("marks a completed checkout by the engine's cart ids when it has no session id", async () => {
        document.cookie = "sbeSessionID=sbe-session-123; path=/";
        document.cookie = "shoppingCartId=cart-456789; path=/";

        await start({ type: "synxis" }, { completedCheckout: true });

        expect(service.deleteCartSession).not.toHaveBeenCalled();
        expect(service.completeCartSessionByEngineIds).toHaveBeenCalledWith({
            organization_id: "test-org-id",
            checkout_campaign_id: "test-campaign-id",
            metadata: expect.objectContaining({
                sbeSessionId: "sbe-session-123",
                shoppingCartId: "cart-456789",
            }),
        });
    });

    it("marks a completed checkout by its session id when it has one", async () => {
        localStorage.setItem("ei_session_id", "session-9");

        await start({ type: "synxis" }, { completedCheckout: true });

        expect(service.deleteCartSession).toHaveBeenCalledWith("session-9");
        expect(service.completeCartSessionByEngineIds).not.toHaveBeenCalled();
        expect(stored()).toBeNull();
    });

    it("sends nothing about a completed checkout when there is nothing to name it by", async () => {
        await start({ type: "default" }, { completedCheckout: true });

        expect(service.deleteCartSession).not.toHaveBeenCalled();
        expect(service.completeCartSessionByEngineIds).not.toHaveBeenCalled();
    });

    it("stores the date with the id, and keeps that date while the session is the same", async () => {
        ensureAnalyticsPayload({ requireConsent: false });
        await start();
        await giveEmail();

        const storedAt = localStorage.getItem("ei_session_id_at");
        // "c": on the device because storage is allowed
        expect(storedAt).toMatch(/^\d+:c:session-1$/);

        AbandonedCartTool.saveSessionIdToStorage("session-1");
        expect(localStorage.getItem("ei_session_id_at")).toBe(storedAt);
    });

    it("drops an id stored more than 30 days ago and does not use it", async () => {
        localStorage.setItem("ei_session_id", "old-session");
        localStorage.setItem(
            "ei_session_id_at",
            `${Date.now() - SESSION_ID_MAX_AGE_MS - 1000}:old-session`,
        );
        await start();

        expect(stored()).toBeNull();
        expect(localStorage.getItem("ei_session_id_at")).toBeNull();
        expect(tool.getSessionId()).toBeUndefined();
    });

    it("keeps an id stored less than 30 days ago", async () => {
        localStorage.setItem("ei_session_id", "recent-session");
        localStorage.setItem(
            "ei_session_id_at",
            `${Date.now() - SESSION_ID_MAX_AGE_MS + 60_000}:recent-session`,
        );
        await start();

        expect(stored()).toBe("recent-session");
        expect(tool.getSessionId()).toBe("recent-session");
    });

    it("gives an id stored without a date 30 days from now", async () => {
        localStorage.setItem("ei_session_id", "undated-session");
        await start();

        expect(stored()).toBe("undated-session");
        // "u": the reason it is there is not known either
        expect(localStorage.getItem("ei_session_id_at")).toMatch(
            /^\d+:u:undated-session$/,
        );
    });

    it("does not take another id's old date for this one's", async () => {
        // As a cached older build leaves it: a new id, the date untouched
        localStorage.setItem("ei_session_id", "newer-session");
        localStorage.setItem(
            "ei_session_id_at",
            `${Date.now() - SESSION_ID_MAX_AGE_MS - 1000}:older-session`,
        );
        await start();

        expect(stored()).toBe("newer-session");
        expect(localStorage.getItem("ei_session_id_at")).toMatch(
            /^\d+:u:newer-session$/,
        );
    });

    it("takes the date away with the id when a checkout is completed", async () => {
        localStorage.setItem("ei_session_id", "session-9");
        localStorage.setItem("ei_session_id_at", `${Date.now()}:session-9`);

        await start({ type: "synxis" }, { completedCheckout: true });

        expect(stored()).toBeNull();
        expect(localStorage.getItem("ei_session_id_at")).toBeNull();
    });

    // --- An id may only be replaced or kept for the reason it was stored ---

    it("does not store a new id for a visitor who has given no answer, and drops the outdated one", async () => {
        // As left by the time every visitor got one: an id, no answer
        localStorage.setItem("ei_session_id", "legacy-session");
        await start();
        expect(stored()).toBe("legacy-session");

        // The backend starts a new session (the old one is past its day)
        await giveEmail();

        expect(tool.getSessionId()).toBe("session-1");
        expect(stored()).toBeNull();
        expect(localStorage.getItem("ei_session_id_at")).toBeNull();
    });

    it("keeps the same id for a visitor who has given no answer, with its first date", async () => {
        const storedAt = Date.now() - 5 * 24 * 60 * 60 * 1000;
        localStorage.setItem("ei_session_id", "session-1");
        localStorage.setItem("ei_session_id_at", `${storedAt}:u:session-1`);
        await start();
        await giveEmail();

        expect(stored()).toBe("session-1");
        expect(localStorage.getItem("ei_session_id_at")).toBe(
            `${storedAt}:u:session-1`,
        );
    });

    it("takes a stored id off at once on the first refusal, without waiting for the next page", async () => {
        localStorage.setItem("ei_session_id", "legacy-session");
        await start();
        expect(stored()).toBe("legacy-session");

        setAnalyticsConsent(false);

        expect(stored()).toBeNull();
        expect(localStorage.getItem("ei_session_id_at")).toBeNull();
        expect(tool.getSessionId()).toBe("legacy-session");
    });

    it("records consent as the reason when the visitor accepts", async () => {
        await start();
        await giveEmail();
        setAnalyticsConsent(true);

        expect(localStorage.getItem("ei_session_id_at")).toMatch(
            /^\d+:c:session-1$/,
        );
    });

    it("keeps a restored cart's id when the visitor refuses storage on this page", async () => {
        // As the cart restore leaves it: the visitor asked for the cart back
        AbandonedCartTool.saveSessionIdToStorage("restored-session", "restore");
        expect(localStorage.getItem("ei_session_id_at")).toMatch(
            /^\d+:r:restored-session$/,
        );
        await start();

        setAnalyticsConsent(false);

        expect(stored()).toBe("restored-session");
    });

    it("keeps a restored cart's id on a later page for a visitor who has refused storage", async () => {
        setAnalyticsConsent(false);
        AbandonedCartTool.saveSessionIdToStorage("restored-session", "restore");
        await start();

        expect(stored()).toBe("restored-session");
        expect(tool.getSessionId()).toBe("restored-session");
    });

    it("lets a restored cart's id be followed by the session that replaces it, without an answer", async () => {
        AbandonedCartTool.saveSessionIdToStorage("restored-session", "restore");
        await start();
        await giveEmail();

        expect(stored()).toBe("session-1");
        expect(localStorage.getItem("ei_session_id_at")).toMatch(
            /^\d+:r:session-1$/,
        );
    });

    it("lets an id stored through the contact section be followed on a later page without it", async () => {
        localStorage.setItem("ei_session_id", "contact-session");
        localStorage.setItem(
            "ei_session_id_at",
            `${Date.now()}:s:contact-session`,
        );
        await start();
        await giveEmail();

        expect(stored()).toBe("session-1");
        expect(localStorage.getItem("ei_session_id_at")).toMatch(
            /^\d+:s:session-1$/,
        );
    });

    it("does not let an id stored on consent be replaced once the acceptance is no longer known", async () => {
        localStorage.setItem("ei_session_id", "accepted-session");
        localStorage.setItem(
            "ei_session_id_at",
            `${Date.now()}:c:accepted-session`,
        );
        await start();
        await giveEmail();

        expect(tool.getSessionId()).toBe("session-1");
        expect(stored()).toBeNull();
    });

    it.each([
        ["c", null],
        ["u", null],
        ["s", "old-session"],
        ["r", "old-session"],
    ])("on BookVisit, a refusal goes by the reason the id was stored for (%s)", async (code, expected) => {
        const mark = `${Date.now()}:${code}:old-session`;
        localStorage.setItem("ei_session_id", "old-session");
        localStorage.setItem("ei_session_id_at", mark);
        await start({ type: "bookvisit" });
        expect(stored()).toBe("old-session");

        setAnalyticsConsent(false);
        expect(stored()).toBe(expected);

        // And on the next page, with the refusal already given
        tool.destroy();
        localStorage.setItem("ei_session_id", "old-session");
        localStorage.setItem("ei_session_id_at", mark);
        await start({ type: "bookvisit" });
        expect(stored()).toBe(expected);
    });

    it("still writes the id at once on a site that set sessionIdStorage: \"always\", whatever is stored", async () => {
        localStorage.setItem("ei_session_id", "legacy-session");
        await start({ type: "default" }, undefined, "always");
        await giveEmail();

        expect(stored()).toBe("session-1");
        expect(localStorage.getItem("ei_session_id_at")).toMatch(
            /^\d+:a:session-1$/,
        );
    });

    it("keeps a restored cart's id when the visitor accepts and later refuses", async () => {
        AbandonedCartTool.saveSessionIdToStorage("restored-session", "restore");
        await start();

        setAnalyticsConsent(true);
        // Still there at the visitor's own request, not "on consent"
        expect(localStorage.getItem("ei_session_id_at")).toMatch(
            /^\d+:r:restored-session$/,
        );

        setAnalyticsConsent(false);
        expect(stored()).toBe("restored-session");
    });

    it("keeps the restore reason when a visitor who had accepted gets a new id after a restore", async () => {
        setAnalyticsConsent(true);
        AbandonedCartTool.saveSessionIdToStorage("restored-session", "restore");
        await start();
        await giveEmail();

        expect(stored()).toBe("session-1");
        expect(localStorage.getItem("ei_session_id_at")).toMatch(
            /^\d+:r:session-1$/,
        );

        setAnalyticsConsent(false);
        expect(stored()).toBe("session-1");
    });

    it("keeps an id stored through the contact section on a refusal, on a page without the section", async () => {
        localStorage.setItem("ei_session_id", "contact-session");
        localStorage.setItem(
            "ei_session_id_at",
            `${Date.now()}:s:contact-session`,
        );
        await start();

        setAnalyticsConsent(false);

        expect(stored()).toBe("contact-session");
    });

    it("does not replace an id left by \"always\" storage once the site asks for consent", async () => {
        localStorage.setItem("ei_session_id", "always-session");
        localStorage.setItem(
            "ei_session_id_at",
            `${Date.now()}:a:always-session`,
        );
        await start();
        await giveEmail();

        expect(tool.getSessionId()).toBe("session-1");
        expect(stored()).toBeNull();
    });

    it("reads a date written without a reason as an id whose reason is unknown", async () => {
        const storedAt = Date.now() - 1000;
        localStorage.setItem("ei_session_id", "older-format");
        localStorage.setItem("ei_session_id_at", `${storedAt}:older-format`);
        await start();

        expect(stored()).toBe("older-format");
        setAnalyticsConsent(false);
        expect(stored()).toBeNull();
    });

    it("takes a BookVisit visitor's id off when the refusal comes while the campaign is still being read", async () => {
        localStorage.setItem("ei_session_id", "old-session");
        let deliver: (campaign: unknown) => void = () => undefined;
        service = {
            getCheckoutCampaign: jest.fn().mockReturnValue(
                new Promise((resolve) => {
                    deliver = resolve;
                }),
            ),
            submitCartSession: jest.fn().mockResolvedValue({ id: "session-1", success: true }),
            deleteCartSession: jest.fn().mockResolvedValue(true),
            completeCartSessionByEngineIds: jest.fn().mockResolvedValue(true),
        };
        SupabaseService.mockImplementation(() => service);
        tool = new AbandonedCartTool({ ...options });
        (tool as any).fetchBookVisitBasket = jest.fn().mockResolvedValue(null);
        const initialized = tool.initialize();

        setAnalyticsConsent(false);
        expect(stored()).toBeNull();

        deliver({
            id: "test-campaign-id",
            product_mapping: {},
            input_mapping: null,
            config: {},
            type: "bookvisit",
        });
        expect(await initialized).toBe(true);
        expect(stored()).toBeNull();
        expect(tool.getSessionId()).toBe("old-session");
    });

    it("takes it off then on a site without the contact section too", async () => {
        localStorage.setItem("ei_session_id", "old-session");
        let deliver: (campaign: unknown) => void = () => undefined;
        service = {
            getCheckoutCampaign: jest.fn().mockReturnValue(
                new Promise((resolve) => {
                    deliver = resolve;
                }),
            ),
            submitCartSession: jest.fn().mockResolvedValue({ id: "session-1", success: true }),
            deleteCartSession: jest.fn().mockResolvedValue(true),
            completeCartSessionByEngineIds: jest.fn().mockResolvedValue(true),
        };
        SupabaseService.mockImplementation(() => service);
        tool = new AbandonedCartTool({ ...options });
        const initialized = tool.initialize();

        setAnalyticsConsent(false);

        deliver({
            id: "test-campaign-id",
            product_mapping: {},
            input_mapping: null,
            config: {},
            type: "default",
        });
        expect(await initialized).toBe(true);
        expect(stored()).toBeNull();
    });

    it("takes the id off when the campaign cannot be read and the visitor has refused", async () => {
        localStorage.setItem("ei_session_id", "old-session");
        service = {
            getCheckoutCampaign: jest.fn().mockResolvedValue(null),
            submitCartSession: jest.fn(),
            deleteCartSession: jest.fn(),
            completeCartSessionByEngineIds: jest.fn(),
        };
        SupabaseService.mockImplementation(() => service);
        tool = new AbandonedCartTool({ ...options });
        const initialized = tool.initialize();
        setAnalyticsConsent(false);

        expect(await initialized).toBe(false);
        expect(stored()).toBeNull();
    });

    // Last: the contact section counts as shown for the rest of the page load
    it("is written without that answer when the contact came from our contact section", async () => {
        window.history.replaceState({}, "", "/checkout");
        document.body.innerHTML = `<div id="main_content_container"></div>`;
        await start({ type: "bookvisit" });

        type("ei-contact-email", "kari@example.com");
        await settle();

        expect(stored()).toBe("session-1");
        expect(localStorage.getItem("ei_session_id_at")).toMatch(
            /^\d+:s:session-1$/,
        );

        setAnalyticsConsent(false);
        expect(stored()).toBe("session-1");
    });

    it("does not count the contact section as the reason when it is only on the page", async () => {
        window.history.replaceState({}, "", "/checkout");
        document.body.innerHTML = `<div id="main_content_container"></div>`;
        localStorage.setItem("ei_session_id", "old-session");
        await start({ type: "bookvisit" });

        setAnalyticsConsent(true);
        expect(localStorage.getItem("ei_session_id_at")).toMatch(
            /^\d+:c:old-session$/,
        );

        setAnalyticsConsent(false);
        expect(stored()).toBeNull();
    });
});
