import {
    ensureAnalyticsPayload,
    hasStorageConsent,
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

// jsdom keeps session cookies for ever, so writes are tracked here to tell
// which cookies a browser would drop when it closes.
const cookieProperty = Object.getOwnPropertyDescriptor(Document.prototype, "cookie")!;
const sessionCookies = new Set<string>();
const written: string[] = [];
Object.defineProperty(document, "cookie", {
    configurable: true,
    get: () => cookieProperty.get!.call(document),
    set: (value: string) => {
        written.push(value);
        const name = value.split("=")[0]!;
        if (/max-age=|expires=/i.test(value)) sessionCookies.delete(name);
        else sessionCookies.add(name);
        cookieProperty.set!.call(document, value);
    },
});
const dropCookie = (name: string) =>
    cookieProperty.set!.call(
        document,
        `${name}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT`
    );

/** A new browser session: the tab's storage and the session cookies are gone. */
const closeBrowser = () => {
    sessionStorage.clear();
    sessionCookies.forEach(dropCookie);
    sessionCookies.clear();
};

const history = (): Record<string, unknown>[] => {
    const raw = sessionStorage.getItem("assistantAnalyticsPayload");
    return raw ? (JSON.parse(raw).attribution_history as Record<string, unknown>[]) : [];
};

describe("attribution history across visits", () => {
    beforeEach(() => {
        jest.useFakeTimers();
        sessionStorage.clear();
        ["ei_analytics", "ei_analytics_consent"].forEach(dropCookie);
        sessionCookies.clear();
        written.length = 0;
        delete (window as any).Cookiebot;
        delete (window as any).dataLayer;
        // The visitor has accepted storage: the history may outlive the session.
        document.cookie = "ei_analytics_consent=1; path=/; max-age=15552000";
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
        visit("/?gclid=g1", "https://www.google.com/", START);
        setAnalyticsConsent(false);
        const marker = written.filter((c) => c.indexOf("ei_analytics_consent=0") === 0)[0]!;
        const maxAge = Number(/max-age=(\d+)/.exec(marker)![1]);
        expect(maxAge * 1000).toBeGreaterThan(30 * DAY);

        closeBrowser();
        expect(isAnalyticsConsentDenied()).toBe(true);
        visit("/", "", START + DAY);
        expect(sessionStorage.getItem("assistantAnalyticsPayload")).toBeNull();

        setAnalyticsConsent(true);
        expect(isAnalyticsConsentDenied()).toBe(false);
        expect(history()).toHaveLength(1);
    });
});

describe("how long the attribution is kept", () => {
    const acceptWithCookiebot = (statistics: boolean) => {
        (window as any).Cookiebot = {
            hasResponse: true,
            consent: { statistics, marketing: false },
        };
    };
    const lastAnalyticsWrite = () =>
        written.filter((c) => c.indexOf("ei_analytics=") === 0).pop()!;

    beforeEach(() => {
        jest.useFakeTimers();
        sessionStorage.clear();
        ["ei_analytics", "ei_analytics_consent"].forEach(dropCookie);
        sessionCookies.clear();
        written.length = 0;
        delete (window as any).Cookiebot;
        delete (window as any).dataLayer;
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it("is a session cookie without an answer: a later session starts over", () => {
        visit("/?fbclid=abc", "https://l.facebook.com/", START);
        expect(lastAnalyticsWrite()).not.toMatch(/max-age/);
        expect(hasStorageConsent()).toBe(false);

        closeBrowser();
        visit("/hytter", "https://www.google.com/", START + 3 * DAY);

        const touches = history();
        expect(touches).toHaveLength(1);
        expect(touches[0]!.fbclid).toBeUndefined();
    });

    it("still collects multiple touches within the session without an answer", () => {
        visit("/?fbclid=abc", "https://l.facebook.com/", START);
        visit("/?utm_source=nyhetsbrev", "", START + 60 * 1000);

        expect(history()).toHaveLength(2);
    });

    it("lasts 30 days once the consent tool reports an acceptance", () => {
        acceptWithCookiebot(true);
        visit("/?fbclid=abc", "https://l.facebook.com/", START);
        expect(lastAnalyticsWrite()).toMatch(/max-age=2592000/);

        // A page without the consent tool loaded yet still knows.
        delete (window as any).Cookiebot;
        closeBrowser();
        visit("/hytter", "https://www.google.com/", START + 3 * DAY);

        expect(history()).toHaveLength(2);
    });

    it("reads an acceptance from Google Consent Mode, but not its defaults", () => {
        const gtag = function (..._args: unknown[]) {
            // eslint-disable-next-line prefer-rest-params
            (window as any).dataLayer.push(arguments);
        };
        (window as any).dataLayer = [];
        gtag("consent", "default", { analytics_storage: "granted" });
        visit("/?fbclid=abc", "https://l.facebook.com/", START);
        expect(lastAnalyticsWrite()).not.toMatch(/max-age/);

        gtag("consent", "update", { analytics_storage: "granted", ad_storage: "denied" });
        visit("/hytter", "http://localhost/", START + 60 * 1000);
        expect(lastAnalyticsWrite()).toMatch(/max-age=2592000/);
    });

    it("picks up an answer given after the page booted", () => {
        visit("/?fbclid=abc", "https://l.facebook.com/", START);
        expect(lastAnalyticsWrite()).not.toMatch(/max-age/);

        acceptWithCookiebot(true);
        window.dispatchEvent(new Event("CookiebotOnAccept"));

        expect(lastAnalyticsWrite()).toMatch(/max-age=2592000/);
    });

    it("goes back to a session cookie when the acceptance is withdrawn", () => {
        acceptWithCookiebot(true);
        visit("/?fbclid=abc", "https://l.facebook.com/", START);

        acceptWithCookiebot(false);
        visit("/hytter", "http://localhost/", START + 60 * 1000);

        expect(lastAnalyticsWrite()).not.toMatch(/max-age/);
        expect(document.cookie).not.toMatch(/ei_analytics_consent=/);
        // Not a refusal of storage as such: the session's history is kept.
        expect(history()).toHaveLength(1);

        closeBrowser();
        visit("/", "", START + DAY);
        expect(history()[0]!.fbclid).toBeUndefined();
    });
});
