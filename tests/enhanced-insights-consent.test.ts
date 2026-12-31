import { EkteIntelligensSDK } from "../src/sdk";

jest.mock("../src/services/supabase-service", () => ({
    SupabaseService: jest.fn().mockImplementation(() => ({})),
}));

// The page history (`ei_enhanced_insights` in localStorage, `ei_insights`
// cookie) is only recorded once the visitor has accepted storage, unless the
// site explicitly set `requireConsent: false`.

const dropCookie = (name: string) => {
    document.cookie = `${name}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
};
const flush = async () => {
    for (let i = 0; i < 5; i++) await Promise.resolve();
};
const stored = () => localStorage.getItem("ei_enhanced_insights");

describe("page history and consent", () => {
    let sdk: EkteIntelligensSDK | undefined;

    const start = async (requireConsent?: boolean) => {
        sdk = new EkteIntelligensSDK({
            organizationId: "test-org-id",
            requireConsent,
            features: { enhancedInsights: true },
        } as any);
        await sdk.initialize();
    };

    beforeEach(() => {
        localStorage.clear();
        sessionStorage.clear();
        ["ei_analytics", "ei_analytics_consent", "ei_insights"].forEach(dropCookie);
        delete (window as any).Cookiebot;
        delete (window as any).dataLayer;
    });

    afterEach(() => {
        sdk?.destroy();
        sdk = undefined;
        localStorage.clear();
    });

    // First in the file: it needs the SDK as it is when the page has just
    // loaded it, before any earlier test has closed the gate.
    it("stays closed when what is stored cannot be read", async () => {
        sessionStorage.setItem("assistantAnalyticsPayload", "{not json");
        await start();

        expect(sdk!.getEnhancedInsightsTool()).toBeUndefined();
        expect(stored()).toBeNull();

        // And still opens on an acceptance.
        sdk!.setConsent(true);
        await flush();
        expect(sdk!.getEnhancedInsightsTool()).toBeDefined();
    });

    it("records nothing without an answer by default", async () => {
        await start();

        expect(sdk!.getEnhancedInsightsTool()).toBeUndefined();
        expect(stored()).toBeNull();
        expect(document.cookie).not.toMatch(/ei_insights=/);
    });

    it("starts on an acceptance and stops when it is taken back", async () => {
        await start();

        sdk!.setConsent(true);
        await flush();
        expect(sdk!.getEnhancedInsightsTool()).toBeDefined();
        expect(stored()).not.toBeNull();

        sdk!.setConsent(false);
        await flush();
        expect(sdk!.getEnhancedInsightsTool()).toBeUndefined();
        // Removed, not rewritten as an empty record.
        expect(stored()).toBeNull();
        expect(document.cookie).not.toMatch(/ei_insights=/);
    });

    it("records at once only when a site sets requireConsent: false", async () => {
        await start(false);

        expect(sdk!.getEnhancedInsightsTool()).toBeDefined();
        expect(stored()).not.toBeNull();
    });
});
