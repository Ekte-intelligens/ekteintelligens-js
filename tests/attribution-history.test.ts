import { ensureAnalyticsPayload } from "../src/utils/analytics-collector";

const DAY = 24 * 60 * 60 * 1000;
const START = Date.parse("2026-12-01T10:00:00Z");

const visit = (path: string, referrer: string, at: number) => {
    jest.setSystemTime(at);
    window.history.replaceState({}, "", path);
    Object.defineProperty(document, "referrer", {
        value: referrer,
        configurable: true,
    });
    ensureAnalyticsPayload();
};

/** A new browser session: the tab's storage is gone, cookies remain. */
const closeBrowser = () => sessionStorage.clear();

const history = (): Record<string, unknown>[] => {
    const raw = sessionStorage.getItem("assistantAnalyticsPayload");
    return raw ? (JSON.parse(raw).attribution_history as Record<string, unknown>[]) : [];
};

describe("attribution history across visits", () => {
    beforeEach(() => {
        jest.useFakeTimers();
        sessionStorage.clear();
        document.cookie = "ei_analytics=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it("keeps a Meta ad click when the guest returns days later via Google search", () => {
        visit("/?fbclid=abc", "https://l.facebook.com/", START);
        closeBrowser();
        visit("/hytter", "https://www.google.com/", START + 3 * DAY);

        const touches = history();
        expect(touches).toHaveLength(2);
        expect(touches[0]!.fbclid).toBe("abc");
        expect(touches[1]!.referrer).toBe("https://www.google.com/");
    });

    it("does not add a touch for an external referrer within the same visit", () => {
        visit("/?gclid=g1", "https://www.google.com/", START);
        visit("/kasse", "https://payment.example.com/", START + 10 * 60 * 1000);

        expect(history()).toHaveLength(1);
    });

    it("does not add a touch for a direct return", () => {
        visit("/?gclid=g1", "https://www.google.com/", START);
        closeBrowser();
        visit("/", "", START + DAY);

        expect(history()).toHaveLength(1);
    });

    it("does not repeat an organic source that is already the latest touch", () => {
        visit("/", "https://www.google.com/", START);
        closeBrowser();
        visit("/", "https://www.google.com/", START + DAY);

        expect(history()).toHaveLength(1);
    });

    it("still adds a touch for new campaign parameters mid-visit", () => {
        visit("/", "https://www.google.com/", START);
        visit("/?utm_source=nyhetsbrev&utm_medium=email", "", START + 60 * 1000);

        expect(history()).toHaveLength(2);
    });

    it("drops touches older than the 30-day window", () => {
        visit("/?fbclid=old", "https://l.facebook.com/", START);
        visit("/", "https://www.google.com/", START + 31 * DAY);

        const touches = history();
        expect(touches).toHaveLength(1);
        expect(touches[0]!.fbclid).toBeUndefined();
    });
});
