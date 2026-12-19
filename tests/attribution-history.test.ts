import {
    ensureAnalyticsPayload,
    isAnalyticsConsentDenied,
    setAnalyticsConsent,
} from "../src/utils/analytics-collector";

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

    it("credits a tracked e-mail link over the ad that came before it", () => {
        visit("/?gclid=g1", "https://www.google.com/", START);
        closeBrowser();
        visit("/kasse?s=Ab12", "", START + 2 * DAY);
        // The next page inherits the code from the referrer: same touch.
        visit("/kasse/2", "http://localhost/kasse?s=Ab12", START + 2 * DAY + 60 * 1000);

        const touches = history();
        expect(touches).toHaveLength(2);
        expect(touches[1]!.s).toBe("Ab12");
    });

    it("does not split a tracked link that also carries campaign parameters", () => {
        visit("/?s=Ab12&utm_source=nyhetsbrev", "", START);
        visit("/hytter", "http://localhost/?s=Ab12&utm_source=nyhetsbrev", START + 1000);

        expect(history()).toHaveLength(1);
    });

    it("does not mistake a site search (?s=) for a tracked link", () => {
        visit("/?gclid=g1", "https://www.google.com/", START);
        visit("/?s=hytte", "http://localhost/", START + 60 * 1000);
        visit("/hytte-1", "http://localhost/?s=hytte", START + 120 * 1000);

        expect(history()).toHaveLength(1);
    });

    it.each([
        "https://payment.example.com/",
        "https://accounts.google.com/",
        "https://mail.google.com/",
        "android-app://com.google.android.gm/",
        "https://customer-main-site.example/",
    ])("keeps the ad when a new visit comes from %s", (referrer) => {
        visit("/?gclid=g1", "https://www.google.com/", START);
        visit("/", referrer, START + DAY);

        expect(history()).toHaveLength(1);
    });

    it("counts the Google app as Google", () => {
        visit("/?fbclid=abc", "https://l.facebook.com/", START);
        visit("/", "android-app://com.google.android.googlequicksearchbox/", START + DAY);
        visit("/", "https://www.google.no/", START + 2 * DAY);

        expect(history()).toHaveLength(2);
    });

    it("keeps every source of a long ad journey across browser sessions", () => {
        const clickId = (n: number) => `IwAR${n}` + "x".repeat(150);
        const extras = "&lang=nb&room=" + "y".repeat(120);
        for (let n = 0; n < 4; n++) {
            closeBrowser();
            visit(
                `/?fbclid=${clickId(n)}&utm_source=facebook&utm_campaign=c${n}${extras}`,
                "https://l.facebook.com/l.php?u=" + "z".repeat(400),
                START + n * DAY
            );
        }
        closeBrowser();
        visit("/", "", START + 6 * DAY);

        const touches = history();
        expect(touches).toHaveLength(4);
        expect(touches.map((t) => t.utm_campaign)).toEqual(["c0", "c1", "c2", "c3"]);
        expect(touches[0]!.fbclid).toBe(clickId(0));
    });

    it("remembers a refusal after the browser closes, until the visitor accepts", () => {
        const written: string[] = [];
        const cookie = Object.getOwnPropertyDescriptor(Document.prototype, "cookie")!;
        const spy = jest
            .spyOn(document, "cookie", "set")
            .mockImplementation((value) => {
                written.push(value);
                cookie.set!.call(document, value);
            });
        try {
            visit("/?gclid=g1", "https://www.google.com/", START);
            setAnalyticsConsent(false);
            const marker = written.filter((c) => c.indexOf("ei_analytics_consent=0") === 0)[0]!;
            const maxAge = Number(/max-age=(\d+)/.exec(marker)![1]);
            expect(maxAge * 1000).toBeGreaterThan(30 * DAY);
            expect(isAnalyticsConsentDenied()).toBe(true);

            visit("/", "", START + DAY);
            expect(sessionStorage.getItem("assistantAnalyticsPayload")).toBeNull();

            setAnalyticsConsent(true);
            expect(isAnalyticsConsentDenied()).toBe(false);
            expect(history()).toHaveLength(1);
        } finally {
            spy.mockRestore();
        }
    });
});
