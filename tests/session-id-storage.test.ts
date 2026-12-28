import { AbandonedCartTool } from "../src/tools/abandoned-cart";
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

    it("is written to the device as before unless the site asks for consent-based storage", async () => {
        await start({ type: "default" }, undefined, undefined);
        tool.destroy();
        service = undefined as any;
        SupabaseService.mockReset();
        // No sessionIdStorage option at all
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
        await tool.initialize();
        await giveEmail();

        expect(stored()).toBe("session-1");

        setAnalyticsConsent(false);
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

    it("keeps one a BookVisit visitor refused storage after, since the contact section is why it is there", async () => {
        setAnalyticsConsent(false);
        localStorage.setItem("ei_session_id", "old-session");
        await start({ type: "bookvisit" });

        expect(stored()).toBe("old-session");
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

    // Last: the contact section counts as shown for the rest of the page load
    it("is written without that answer when the contact came from our contact section", async () => {
        window.history.replaceState({}, "", "/checkout");
        document.body.innerHTML = `<div id="main_content_container"></div>`;
        await start({ type: "bookvisit" });

        type("ei-contact-email", "kari@example.com");
        await settle();

        expect(stored()).toBe("session-1");
    });
});
