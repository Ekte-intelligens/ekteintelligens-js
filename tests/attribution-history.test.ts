import {
    collectAnalytics,
    ensureAnalyticsPayload,
    hasStorageConsent,
    isAnalyticsConsentGranted,
    isAnalyticsConsentDenied,
    setAnalyticsConsent,
} from "../src/utils/analytics-collector";

const DAY = 24 * 60 * 60 * 1000;
const START = Date.parse("2026-12-01T10:00:00Z");

// These suites cover the storage rules for sites that opted out of the
// consent requirement; the default is covered at the end of the file.
const visit = (
    path: string,
    referrer: string,
    at: number,
    options: { requireConsent?: boolean } = { requireConsent: false }
) => {
    jest.setSystemTime(at);
    window.history.replaceState({}, "", path);
    Object.defineProperty(document, "referrer", {
        value: referrer,
        configurable: true,
    });
    ensureAnalyticsPayload(options);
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

describe("consent is required by default", () => {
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

    it("stores and uploads nothing until the visitor accepts", () => {
        visit("/?fbclid=abc", "https://l.facebook.com/", START, {});

        expect(sessionStorage.getItem("assistantAnalyticsPayload")).toBeNull();
        expect(written.filter((c) => c.indexOf("ei_analytics") === 0)).toEqual([]);
        expect(isAnalyticsConsentGranted()).toBe(false);
        expect(collectAnalytics()).toBeNull();

        setAnalyticsConsent(true);
        expect(history()[0]!.fbclid).toBe("abc");
        expect(JSON.parse(collectAnalytics()!).fbclid).toBe("abc");
    });

    it("starts from an acceptance the consent tool already gave", () => {
        (window as any).Cookiebot = {
            hasResponse: true,
            consent: { statistics: true, marketing: false },
        };
        visit("/?fbclid=abc", "https://l.facebook.com/", START, {});

        expect(history()).toHaveLength(1);
    });

    // The page's TCF listener: attached once, whichever test loads the API
    let tcfCallback: Function | undefined;

    const gtag = function (..._args: unknown[]) {
        // gtag pushes its arguments object, not an array
        // eslint-disable-next-line prefer-rest-params
        ((window as any).dataLayer = (window as any).dataLayer || []).push(arguments);
    };

    it("starts from an acceptance reported to Google Consent Mode, but not from its defaults", () => {
        gtag("consent", "default", { analytics_storage: "granted", ad_storage: "granted" });
        visit("/?fbclid=abc", "https://l.facebook.com/", START, {});
        expect(sessionStorage.getItem("assistantAnalyticsPayload")).toBeNull();

        gtag("consent", "update", { analytics_storage: "granted", ad_storage: "denied" });
        visit("/hytter", "http://localhost/", START + 60 * 1000, {});
        expect(history()).toHaveLength(1);
    });

    it("picks up a Consent Mode answer given after the page booted", () => {
        gtag("consent", "default", { analytics_storage: "denied", ad_storage: "denied" });
        visit("/?fbclid=abc", "https://l.facebook.com/", START, {});
        expect(sessionStorage.getItem("assistantAnalyticsPayload")).toBeNull();

        gtag("consent", "update", { analytics_storage: "granted" });
        jest.advanceTimersByTime(1000);

        expect(history()[0]!.fbclid).toBe("abc");
        expect(collectAnalytics()).not.toBeNull();
    });

    it("stops and clears when Consent Mode reports a refusal, until the visitor accepts", () => {
        gtag("consent", "update", { analytics_storage: "granted", ad_storage: "granted" });
        visit("/?fbclid=abc", "https://l.facebook.com/", START, {});
        expect(history()).toHaveLength(1);

        gtag("consent", "update", { analytics_storage: "denied", ad_storage: "denied" });
        jest.advanceTimersByTime(1000);
        expect(sessionStorage.getItem("assistantAnalyticsPayload")).toBeNull();
        expect(isAnalyticsConsentDenied()).toBe(true);
        expect(collectAnalytics()).toBeNull();

        gtag("consent", "update", { analytics_storage: "granted" });
        jest.advanceTimersByTime(1000);
        expect(isAnalyticsConsentDenied()).toBe(false);
        expect(history()).toHaveLength(1);
    });

    it("does not take a Consent Mode 'denied' for a refusal when the visitor never accepted", () => {
        // Some tools report this on every page before the banner is answered
        gtag("consent", "update", { analytics_storage: "denied", ad_storage: "denied" });
        visit("/?fbclid=abc", "https://l.facebook.com/", START, {});

        expect(isAnalyticsConsentDenied()).toBe(false);
        expect(isAnalyticsConsentGranted()).toBe(false);
        expect(sessionStorage.getItem("assistantAnalyticsPayload")).toBeNull();

        gtag("consent", "update", { analytics_storage: "granted" });
        jest.advanceTimersByTime(1000);
        expect(history()[0]!.fbclid).toBe("abc");
    });

    it("reads an answer a consent tool gave through Tag Manager's consent API", () => {
        (window as any).google_tag_data = {
            ics: { entries: { analytics_storage: { default: false }, ad_storage: { default: false } } },
        };
        visit("/?fbclid=abc", "https://l.facebook.com/", START, {});
        expect(sessionStorage.getItem("assistantAnalyticsPayload")).toBeNull();

        (window as any).google_tag_data.ics.entries.analytics_storage.update = true;
        jest.advanceTimersByTime(1000);
        expect(history()).toHaveLength(1);
        delete (window as any).google_tag_data;
    });

    it("listens to a TCF consent tool that loads after the page booted", () => {
        visit("/?fbclid=abc", "https://l.facebook.com/", START, {});
        (window as any).__tcfapi = (_command: string, _version: number, callback: Function) => {
            tcfCallback = callback;
            callback({ eventStatus: "useractioncomplete", purpose: { consents: { 1: true, 8: true } } }, true);
        };

        jest.advanceTimersByTime(1000);

        expect(history()).toHaveLength(1);
        delete (window as any).__tcfapi;
    });

    it("does not let TCF grant over a 'denied' the same tool reported to Consent Mode", () => {
        gtag("consent", "update", { analytics_storage: "denied", ad_storage: "denied" });
        visit("/?fbclid=abc", "https://l.facebook.com/", START, {});
        // The listener the previous test attached, answering again
        tcfCallback!({ eventStatus: "useractioncomplete", purpose: { consents: { 1: true, 8: true } } }, true);
        jest.advanceTimersByTime(3000);

        expect(isAnalyticsConsentGranted()).toBe(false);
        expect(sessionStorage.getItem("assistantAnalyticsPayload")).toBeNull();
    });

    it("does not take OneTrust's default groups for an answer", () => {
        // Opt-out set-up: statistics and marketing are on before anyone has
        // answered, and OneTrust has told Google Consent Mode so.
        (window as any).OnetrustActiveGroups = ",C0001,C0002,C0004,";
        (window as any).OneTrust = { IsAlertBoxClosed: () => false };
        gtag("consent", "update", { analytics_storage: "granted", ad_storage: "granted" });
        visit("/?fbclid=abc", "https://l.facebook.com/", START, {});
        jest.advanceTimersByTime(3000);

        expect(isAnalyticsConsentGranted()).toBe(false);
        expect(isAnalyticsConsentDenied()).toBe(false);
        expect(sessionStorage.getItem("assistantAnalyticsPayload")).toBeNull();
        expect(document.cookie).not.toMatch(/ei_analytics=/);

        // The visitor answers the banner.
        (window as any).OneTrust = { IsAlertBoxClosed: () => true };
        window.dispatchEvent(new Event("OneTrustGroupsUpdated"));
        expect(isAnalyticsConsentGranted()).toBe(true);
        expect(history()).toHaveLength(1);

        delete (window as any).OnetrustActiveGroups;
        delete (window as any).OneTrust;
    });

    it("needs a statistics or marketing purpose from TCF, not the storage purpose alone", () => {
        visit("/?fbclid=abc", "https://l.facebook.com/", START, {});
        tcfCallback!({ eventStatus: "useractioncomplete", purpose: { consents: { 1: true } } }, true);
        expect(isAnalyticsConsentGranted()).toBe(false);
        expect(sessionStorage.getItem("assistantAnalyticsPayload")).toBeNull();

        // A statistics purpose without the storage purpose is not enough either.
        tcfCallback!({ eventStatus: "useractioncomplete", purpose: { consents: { 8: true } } }, true);
        expect(isAnalyticsConsentGranted()).toBe(false);

        tcfCallback!({ eventStatus: "useractioncomplete", purpose: { consents: { 1: true, 3: true } } }, true);
        expect(isAnalyticsConsentGranted()).toBe(true);
        expect(history()).toHaveLength(1);
    });

    it("leaves an answer given with setConsent alone while the consent tool says nothing new", () => {
        visit("/?fbclid=abc", "https://l.facebook.com/", START, {});
        setAnalyticsConsent(true);

        jest.advanceTimersByTime(5000);

        expect(history()).toHaveLength(1);
        expect(isAnalyticsConsentGranted()).toBe(true);
    });

    it("stores without an answer only when a site sets requireConsent: false", () => {
        visit("/?fbclid=abc", "https://l.facebook.com/", START, {
            requireConsent: false,
        });

        expect(history()).toHaveLength(1);
    });
});
