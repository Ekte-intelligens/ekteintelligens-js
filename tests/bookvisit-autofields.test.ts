import { AbandonedCartTool } from "../src/tools/abandoned-cart";
import { SDKOptions } from "../src/types";

jest.mock("../src/services/supabase-service", () => ({
    SupabaseService: jest.fn().mockImplementation(() => ({
        getCheckoutCampaign: jest.fn().mockResolvedValue(null),
        submitCartSession: jest.fn().mockResolvedValue({ success: true }),
    })),
}));

describe("BookVisit contact section", () => {
    const options: SDKOptions = {
        organizationId: "test-org-id",
        checkoutCampaignId: "test-campaign-id",
        features: { abandonedCart: true },
    };

    // BookVisit's own booker fields, which stay on the page next to ours
    const NATIVE_FIELDS = `
        <div data-testid="checkout_responsible_for_booking_section">
            <input id="customer-firstName" name="firstName">
            <input id="customer-lastName" name="lastName">
            <input id="customer-emailAddress" name="emailAddress" type="email">
            <input id="customer-phoneCountryCode" name="phoneCountryCode" type="tel" autocomplete="tel-country-code">
            <input id="customer-phoneNumber" name="phoneNumber" type="tel" autocomplete="tel-national">
        </div>`;
    const CHECKOUT = `<div id="main_content_container">${NATIVE_FIELDS}</div>`;

    let tool: AbandonedCartTool;

    const inject = () => {
        tool = new AbandonedCartTool(options);
        (tool as any).injectBookVisitAutofields(null);
    };

    // Let MutationObserver callbacks run, including ones our own changes cause
    const flushObservers = async () => {
        for (let i = 0; i < 3; i++) await Promise.resolve();
    };

    const ours = () => document.querySelectorAll("[data-ei-autofields]");
    const input = (id: string) =>
        document.querySelector<HTMLInputElement>(`#${id}`)!;
    const type = (id: string, value: string) => {
        const field = input(id);
        field.value = value;
        field.dispatchEvent(new Event("input"));
        field.dispatchEvent(new Event("blur"));
    };

    const events = (name: string) =>
        ((window as any).dataLayer as any[]).filter((e) => e.event === name);

    const useLanguage = (language: string) =>
        jest.spyOn(navigator, "languages", "get").mockReturnValue([language]);

    beforeEach(() => {
        window.history.replaceState({}, "", "/checkout");
        sessionStorage.clear();
        (window as any).dataLayer = [];
    });

    afterEach(() => {
        tool?.destroy();
        jest.restoreAllMocks();
        jest.useRealTimers();
    });

    it("is added above BookVisit's own fields, with fields of its own", () => {
        document.body.innerHTML = CHECKOUT;

        inject();

        expect(ours()).toHaveLength(1);
        expect(document.getElementById("main_content_container")!.firstElementChild).toBe(ours()[0]);
        expect(input("ei-contact-email").name).toBe("ei-contact-email");
        expect(input("ei-contact-phone")).not.toBeNull();
        expect(input("ei-contact-phone-country-code")).not.toBeNull();
        // BookVisit's fields are untouched, and no id or name is on the page twice
        expect(document.querySelectorAll("#customer-emailAddress")).toHaveLength(1);
        expect(document.querySelectorAll('input[name="emailAddress"]')).toHaveLength(1);
        expect(ours()[0]!.querySelector('input[type="email"], input[type="tel"]')).toBeNull();
        expect(ours()[0]!.querySelector("[required]")).toBeNull();
    });

    it("is headed 'Kontaktinfo i tilfelle avbrudd' for Norwegian visitors", () => {
        useLanguage("nb-NO");
        document.body.innerHTML = CHECKOUT;

        inject();

        const heading = ours()[0]!.querySelector("[data-ei-autofields-heading]")!;
        expect(heading.textContent).toBe("Kontaktinfo i tilfelle avbrudd");
        expect(ours()[0]!.getAttribute("aria-label")).toBe("Kontaktinfo i tilfelle avbrudd");
    });

    it("is headed in English for other visitors", () => {
        useLanguage("de-DE");
        document.body.innerHTML = CHECKOUT;

        inject();

        expect(ours()[0]!.querySelector("[data-ei-autofields-heading]")!.textContent).toBe(
            "Contact details in case of interruption",
        );
    });

    it("is added once main_content_container is rendered", async () => {
        document.body.innerHTML = `<div id="app"></div>`;

        inject();
        expect(ours()).toHaveLength(0);

        document.getElementById("app")!.innerHTML = CHECKOUT;
        await flushObservers();

        expect(ours()).toHaveLength(1);
    });

    it("is put back when the page re-renders the container, keeping typed values", async () => {
        document.body.innerHTML = `<div id="app">${CHECKOUT}</div>`;

        inject();
        input("ei-contact-email").value = "kari@example.com";

        document.getElementById("app")!.innerHTML = CHECKOUT;
        await flushObservers();

        expect(ours()).toHaveLength(1);
        expect(input("ei-contact-email").value).toBe("kari@example.com");
    });

    it("is taken off when leaving checkout and put back on return", async () => {
        document.body.innerHTML = CHECKOUT;

        inject();
        expect(ours()).toHaveLength(1);

        window.history.pushState({}, "", "/payment");
        document.body.appendChild(document.createElement("div"));
        await flushObservers();
        expect(ours()).toHaveLength(0);

        window.history.pushState({}, "", "/en/checkout/");
        document.body.appendChild(document.createElement("div"));
        await flushObservers();
        expect(ours()).toHaveLength(1);
    });

    it("stops following the page after destroy", async () => {
        document.body.innerHTML = `<div id="app"></div>`;

        inject();
        tool.destroy();
        document.getElementById("app")!.innerHTML = CHECKOUT;
        await flushObservers();

        expect(ours()).toHaveLength(0);
    });

    it("settles without looping after our own changes", async () => {
        document.body.innerHTML = CHECKOUT;

        inject();
        const insert = jest.spyOn(Element.prototype, "insertAdjacentElement");
        await flushObservers();
        await flushObservers();

        expect(insert).not.toHaveBeenCalled();
    });

    it("keeps what was typed for the payment page, and forgets what was emptied", () => {
        document.body.innerHTML = CHECKOUT;
        inject();

        type("ei-contact-email", "test@example.com");
        type("ei-contact-phone-country-code", "47");
        type("ei-contact-phone", "12345678");
        expect(sessionStorage.getItem("autofield_email")).toBe("test@example.com");
        expect(sessionStorage.getItem("autofield_phoneCountryCode")).toBe("47");
        expect(sessionStorage.getItem("autofield_phoneNumber")).toBe("12345678");

        type("ei-contact-email", "");
        expect(sessionStorage.getItem("autofield_email")).toBeNull();
    });

    it("is not written to by BookVisit's own fields", () => {
        document.body.innerHTML = CHECKOUT;
        inject();

        type("customer-phoneNumber", "99999999");

        expect(sessionStorage.getItem("autofield_phoneNumber")).toBeNull();
    });

    it("pushes a shown event once, with its fields", async () => {
        document.body.innerHTML = `<div id="app">${CHECKOUT}</div>`;

        inject();
        document.getElementById("app")!.innerHTML = CHECKOUT;
        await flushObservers();

        expect(events("ei_autofields_shown")).toEqual([
            { event: "ei_autofields_shown", ei_autofields: "email,phoneNumber" },
        ]);
    });

    describe("through initialize()", () => {
        const { SupabaseService } = jest.requireMock("../src/services/supabase-service");

        let submitCartSession: jest.Mock;

        const initialize = async (bookvisit?: { autofields?: boolean }) => {
            submitCartSession = jest.fn().mockResolvedValue({ id: "session-1", success: true });
            SupabaseService.mockImplementationOnce(() => ({
                getCheckoutCampaign: jest.fn().mockResolvedValue({
                    id: "test-campaign-id",
                    type: "bookvisit",
                    config: bookvisit ? { bookvisit } : {},
                    input_mapping: null,
                }),
                submitCartSession,
            }));
            tool = new AbandonedCartTool(options);
            (tool as any).fetchBookVisitBasket = jest.fn().mockResolvedValue(null);
            expect(await tool.initialize()).toBe(true);
        };

        // Past the upload debounce, and through the upload itself
        const settle = async () => {
            await jest.advanceTimersByTimeAsync(400);
        };
        const lastContent = () =>
            submitCartSession.mock.calls[submitCartSession.mock.calls.length - 1]![0].content;

        beforeEach(() => {
            jest.useFakeTimers();
            localStorage.clear();
        });

        it("is on without the campaign asking for it", async () => {
            document.body.innerHTML = CHECKOUT;

            await initialize();

            expect(ours()).toHaveLength(1);
        });

        it("is off when the campaign sets autofields: false", async () => {
            document.body.innerHTML = CHECKOUT;

            await initialize({ autofields: false });
            expect(ours()).toHaveLength(0);

            // BookVisit's own e-mail field is then read, as before
            type("customer-emailAddress", "kari@example.com");
            await settle();
            expect(lastContent()).toEqual({ emailAddress: "kari@example.com" });
        });

        it("is added when initialized on another page and navigating to checkout", async () => {
            window.history.replaceState({}, "", "/rooms");
            document.body.innerHTML = CHECKOUT;

            await initialize();
            expect(ours()).toHaveLength(0);

            window.history.pushState({}, "", "/checkout");
            document.body.appendChild(document.createElement("div"));
            await flushObservers();

            expect(ours()).toHaveLength(1);
        });

        it("is added again, once, after the tool is destroyed and re-created", async () => {
            document.body.innerHTML = CHECKOUT;

            await initialize();
            expect(ours()).toHaveLength(1);

            tool.destroy();
            expect(ours()).toHaveLength(0);

            await initialize();
            expect(ours()).toHaveLength(1);
        });

        it("stores what the visitor gives it and copies it to BookVisit's fields", async () => {
            document.body.innerHTML = CHECKOUT;
            await initialize();

            type("ei-contact-email", "kari@example.com");
            type("ei-contact-phone-country-code", "47");
            type("ei-contact-phone", "12345678");
            await settle();

            expect(lastContent()).toEqual({
                email: "kari@example.com",
                phoneCountryCode: "47",
                phone_number: "12345678",
            });
            expect(input("customer-emailAddress").value).toBe("kari@example.com");
            expect(input("customer-phoneCountryCode").value).toBe("47");
            expect(input("customer-phoneNumber").value).toBe("12345678");
        });

        it("leaves a BookVisit field the visitor filled in alone", async () => {
            document.body.innerHTML = CHECKOUT;
            await initialize();
            input("customer-emailAddress").value = "work@example.com";

            type("ei-contact-email", "kari@example.com");
            await settle();

            expect(input("customer-emailAddress").value).toBe("work@example.com");
        });

        it("follows a correction into the BookVisit field it filled", async () => {
            document.body.innerHTML = CHECKOUT;
            await initialize();

            type("ei-contact-email", "kari@exampel.com");
            type("ei-contact-email", "kari@example.com");
            await settle();

            expect(input("customer-emailAddress").value).toBe("kari@example.com");
        });

        it("follows a correction into a field another prefill filled first", async () => {
            const { CheckoutPrefill } = jest.requireActual("../src/utils/checkout-prefill");
            sessionStorage.setItem("ei_search_email", "kari@exampel.com");
            document.body.innerHTML = CHECKOUT;
            // The search e-mail tool fills BookVisit's field with its own prefill
            const searchPrefill = new CheckoutPrefill();
            searchPrefill.fill({ email: "kari@exampel.com" });
            await initialize();
            await settle();
            expect(input("customer-emailAddress").value).toBe("kari@exampel.com");

            type("ei-contact-email", "kari@example.com");
            await settle();

            expect(input("customer-emailAddress").value).toBe("kari@example.com");
            searchPrefill.destroy();
        });

        it("keeps the country code when the number is given after an empty try", async () => {
            document.body.innerHTML = CHECKOUT;
            await initialize();

            type("ei-contact-phone-country-code", "47");
            type("ei-contact-phone", "");
            type("ei-contact-phone", "12345678");
            await settle();

            expect(lastContent()).toEqual({ phoneCountryCode: "47", phone_number: "12345678" });
        });

        it("does not read BookVisit's own contact fields while it is on the page", async () => {
            document.body.innerHTML = CHECKOUT;
            await initialize();

            type("customer-emailAddress", "other@example.com");
            type("customer-phoneNumber", "99999999");
            await settle();
            expect(submitCartSession).not.toHaveBeenCalled();

            // Other fields are still read, once there is a contact
            type("customer-firstName", "Kari");
            type("ei-contact-email", "kari@example.com");
            await settle();
            expect(lastContent()).toEqual({ firstName: "Kari", email: "kari@example.com" });
        });

        it("takes an emptied address off the session", async () => {
            document.body.innerHTML = CHECKOUT;
            await initialize();
            type("ei-contact-email", "kari@example.com");
            type("ei-contact-phone-country-code", "47");
            type("ei-contact-phone", "12345678");
            await settle();

            type("ei-contact-email", "");
            await settle();
            expect(lastContent()).toEqual({ phoneCountryCode: "47", phone_number: "12345678" });

            type("ei-contact-phone", "");
            await settle();
            expect(lastContent()).toEqual({});
            expect(submitCartSession.mock.calls[submitCartSession.mock.calls.length - 1]![0].id).toBe("session-1");

            // With no contact left, nothing more is sent
            const calls = submitCartSession.mock.calls.length;
            type("customer-firstName", "Kari");
            await settle();
            expect(submitCartSession).toHaveBeenCalledTimes(calls);
        });

        it("uses the campaign's field mapping for its fields", async () => {
            document.body.innerHTML = CHECKOUT;
            submitCartSession = jest.fn().mockResolvedValue({ id: "session-1", success: true });
            SupabaseService.mockImplementationOnce(() => ({
                getCheckoutCampaign: jest.fn().mockResolvedValue({
                    id: "test-campaign-id",
                    type: "bookvisit",
                    config: {},
                    input_mapping: {
                        field_mappings: { emailAddress: "contact_email", phoneNumber: "mobile" },
                    },
                }),
                submitCartSession,
            }));
            tool = new AbandonedCartTool(options);
            (tool as any).fetchBookVisitBasket = jest.fn().mockResolvedValue(null);
            await tool.initialize();

            type("ei-contact-email", "kari@example.com");
            await settle();

            expect(lastContent()).toEqual({ contact_email: "kari@example.com" });
        });

        it("shows the address from the search box, and stores it with the next field", async () => {
            sessionStorage.setItem("ei_search_email", "kari@example.com");
            document.body.innerHTML = CHECKOUT;

            await initialize();
            await settle();

            expect(input("ei-contact-email").value).toBe("kari@example.com");
            expect(submitCartSession).not.toHaveBeenCalled();

            type("customer-firstName", "Kari");
            await settle();
            expect(lastContent()).toEqual({ email: "kari@example.com", firstName: "Kari" });
        });

        it("does not put the search box's address back once the visitor removed it", async () => {
            sessionStorage.setItem("ei_search_email", "kari@example.com");
            document.body.innerHTML = `<div id="app">${CHECKOUT}</div>`;
            await initialize();

            type("ei-contact-email", "");
            document.getElementById("app")!.innerHTML = CHECKOUT;
            await flushObservers();
            await settle();

            expect(input("ei-contact-email").value).toBe("");
            expect(sessionStorage.getItem("ei_search_email")).toBeNull();
            expect(submitCartSession).not.toHaveBeenCalled();
        });

        it("starts no session for an address taken back before it was uploaded", async () => {
            document.body.innerHTML = CHECKOUT;
            await initialize();
            type("customer-firstName", "Kari");

            type("ei-contact-email", "kari@example.com");
            type("ei-contact-email", "");
            await settle();

            expect(submitCartSession).not.toHaveBeenCalled();
        });

        it("puts back what was given earlier in the session, without uploading it again", async () => {
            sessionStorage.setItem("autofield_email", "kari@example.com");
            document.body.innerHTML = CHECKOUT;

            await initialize();
            await settle();

            expect(input("ei-contact-email").value).toBe("kari@example.com");
            expect(submitCartSession).not.toHaveBeenCalled();

            // It is still part of the session when something else is added
            type("ei-contact-phone", "12345678");
            await settle();
            expect(lastContent()).toEqual({ email: "kari@example.com", phone_number: "12345678" });
        });
    });
});
