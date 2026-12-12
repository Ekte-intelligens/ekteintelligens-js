import { createClient } from "@supabase/supabase-js";
import { SupabaseService } from "../src/services/supabase-service";

jest.mock("@supabase/supabase-js", () => {
    return {
        createClient: jest.fn(() => ({
            from: jest.fn().mockReturnThis(),
            select: jest.fn().mockReturnThis(),
            eq: jest.fn().mockReturnThis(),
            single: jest.fn().mockResolvedValue({
                data: {
                    id: "test-campaign-id",
                    product_mapping: {},
                    input_mapping: null,
                },
                error: null,
            }),
            functions: {
                invoke: jest.fn().mockResolvedValue({
                    data: { id: "test-session-id", success: true },
                    error: null,
                }),
            },
        })),
    };
});

describe("SupabaseService", () => {
    const supabaseUrl = "https://test.supabase.co";
    const supabaseAnonKey = "test-key";

    it("should fetch checkout campaign", async () => {
        const service = new SupabaseService(supabaseUrl, supabaseAnonKey);
        const campaign = await service.getCheckoutCampaign("test-campaign-id");
        expect(campaign).toBeDefined();
        expect(campaign?.id).toBe("test-campaign-id");
    });

    it("reads a campaign once for all tools on the page", async () => {
        SupabaseService.clearCampaignCache();
        const first = new SupabaseService(supabaseUrl, supabaseAnonKey);
        const second = new SupabaseService(supabaseUrl, supabaseAnonKey);
        const [a, b] = await Promise.all([
            first.getCheckoutCampaign("shared-id"),
            second.getCheckoutCampaign("shared-id"),
        ]);
        expect(a).toBe(b);
        expect((first as any).client.from).toHaveBeenCalledTimes(1);
        expect((second as any).client.from).not.toHaveBeenCalled();
    });

    it("reads the campaign again after a failed read", async () => {
        SupabaseService.clearCampaignCache();
        const service = new SupabaseService(supabaseUrl, supabaseAnonKey);
        const single = jest
            .fn()
            .mockResolvedValueOnce({ data: null, error: { message: "offline" } })
            .mockResolvedValueOnce({ data: { id: "retry-id" }, error: null });
        (service as any).client.from = jest.fn(() => ({
            select: () => ({ eq: () => ({ single }) }),
        }));
        jest.spyOn(console, "error").mockImplementation(() => undefined);
        await expect(service.getCheckoutCampaign("retry-id")).resolves.toBeNull();
        await expect(service.getCheckoutCampaign("retry-id")).resolves.toEqual({ id: "retry-id" });
        expect(single).toHaveBeenCalledTimes(2);
    });

    it("should submit cart session", async () => {
        const service = new SupabaseService(supabaseUrl, supabaseAnonKey);
        const response = await service.submitCartSession({
            organization_id: "org",
            checkout_campaign_id: "camp",
            content: {},
        });
        expect(response).toBeDefined();
        expect(response?.id).toBe("test-session-id");
        expect(response?.success).toBe(true);
    });

    describe("getCartRestore", () => {
        const invokeOf = (service: SupabaseService): jest.Mock =>
            (service as any).client.functions.invoke;
        const read = (service: SupabaseService) =>
            service.getCartRestore("abc123", null, "org", "camp");

        it("returns null when the function answers 404", async () => {
            const service = new SupabaseService(supabaseUrl, supabaseAnonKey);
            invokeOf(service).mockResolvedValue({
                data: null,
                error: { name: "FunctionsHttpError", context: { status: 404 } },
            });
            await expect(read(service)).resolves.toBeNull();
        });

        it("throws when the call fails for another reason", async () => {
            const service = new SupabaseService(supabaseUrl, supabaseAnonKey);
            for (const error of [
                { name: "FunctionsHttpError", context: { status: 429 } },
                { name: "FunctionsFetchError", context: new Error("offline") },
            ]) {
                invokeOf(service).mockResolvedValue({ data: null, error });
                await expect(read(service)).rejects.toBe(error);
            }
        });

        it("returns the cart with empty contact details as null", async () => {
            const service = new SupabaseService(supabaseUrl, supabaseAnonKey);
            invokeOf(service).mockResolvedValue({
                data: { session_id: "", products: [{ id: "room" }], email: "a@b.no" },
                error: null,
            });
            await expect(read(service)).resolves.toEqual({
                session_id: null,
                products: [{ id: "room" }],
                email: "a@b.no",
                phone: null,
                phone_country_code: null,
            });
        });
    });

    it("keeps create-event requests alive across a navigation, and only those", async () => {
        new SupabaseService(supabaseUrl, supabaseAnonKey);
        const clientFetch = (createClient as jest.Mock).mock.calls.at(-1)[2].global.fetch;
        const fetchMock = jest.fn().mockResolvedValue({} as Response);
        (global as any).fetch = fetchMock;

        await clientFetch(`${supabaseUrl}/functions/v1/create-event`, { method: "POST" });
        await clientFetch(`${supabaseUrl}/functions/v1/cart-checkout-session`, { method: "POST" });

        expect(fetchMock.mock.calls[0][1]).toEqual({ method: "POST", keepalive: true });
        expect(fetchMock.mock.calls[1][1]).toEqual({ method: "POST" });
    });
});
