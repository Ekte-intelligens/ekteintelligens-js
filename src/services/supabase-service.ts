import { createClient, SupabaseClient } from "@supabase/supabase-js";
import {
    CheckoutCampaign,
    CartSessionPayload,
    CartSessionResponse,
    CartRestoreOutcome,
    CartRestoreSpec,
    OrganizationPipelineCampaign,
    OrganizationPipelinePayload,
} from "../types";

export class SupabaseService {
    /**
     * Campaign reads shared by every tool on the page, so each tool that
     * checks the campaign does not cost its own request. Failed reads are
     * not kept.
     */
    private static campaigns = new Map<
        string,
        Promise<CheckoutCampaign | null>
    >();

    private client: SupabaseClient;
    private url: string;

    constructor(supabaseUrl?: string, supabaseAnonKey?: string) {
        // Use your backend Supabase credentials by default
        const url = supabaseUrl || "https://yoflhmaayrceswiwvxba.supabase.co";
        const key =
            supabaseAnonKey ||
            "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlvZmxobWFheXJjZXN3aXd2eGJhIiwicm9sZSI6ImFub24iLCJpYXQiOjE2NzI5MzQ4MzUsImV4cCI6MTk4ODUxMDgzNX0.dq8OdZylVnB1Gwa_nYLALxUHk2NOPmRlhS_YbA7E8pg";
        this.url = url;
        this.client = createClient(url, key, {
            // The SDK never signs anyone in. Without these the client keeps
            // its own session handling switched on: it reads and may write
            // an `sb-...-auth-token` in the site's localStorage, and looks
            // for a login in the page's URL, which is the site's own.
            auth: {
                persistSession: false,
                autoRefreshToken: false,
                detectSessionInUrl: false,
            },
            global: { fetch: SupabaseService.fetchKeepingEventsAlive },
        });
    }

    /**
     * Events are often sent just before the page navigates away (a restored
     * cart continuing to checkout, a tracked link redirecting). `keepalive`
     * lets those requests finish after the page is gone. Only for the small
     * `create-event` calls: browsers cap keepalive bodies at 64 kB.
     */
    private static fetchKeepingEventsAlive(
        input: RequestInfo | URL,
        init?: RequestInit
    ): Promise<Response> {
        const url =
            typeof input === "string"
                ? input
                : input instanceof URL
                  ? input.href
                  : input.url;
        // A withdrawn cart consent as well: the visitor often leaves or
        // reloads right after saying no, and the "no" must still arrive.
        const isWithdrawal =
            url.includes("/functions/v1/cart-checkout-session") &&
            typeof init?.body === "string" &&
            init.body.length < 4000 &&
            /"granted":\s*false/.test(init.body);
        return fetch(
            input,
            url.includes("/functions/v1/create-event") || isWithdrawal
                ? { ...init, keepalive: true }
                : init
        );
    }

    async getCheckoutCampaign(
        campaignId: string
    ): Promise<CheckoutCampaign | null> {
        const cacheKey = `${this.url}|${campaignId}`;
        const cached = SupabaseService.campaigns.get(cacheKey);
        if (cached) {
            return cached;
        }
        const pending = this.fetchCheckoutCampaign(campaignId);
        SupabaseService.campaigns.set(cacheKey, pending);
        const campaign = await pending;
        if (!campaign) {
            SupabaseService.campaigns.delete(cacheKey);
        }
        return campaign;
    }

    /** For tests: forget every campaign read so far. */
    static clearCampaignCache(): void {
        SupabaseService.campaigns.clear();
    }

    private async fetchCheckoutCampaign(
        campaignId: string
    ): Promise<CheckoutCampaign | null> {
        try {
            const { data, error } = await this.client
                .from("organizations_checkout_campaigns")
                .select("*")
                .eq("id", campaignId)
                .single();

            if (error) {
                console.error("Error fetching checkout campaign:", error);
                return null;
            }

            return data as CheckoutCampaign;
        } catch (error) {
            console.error("Error fetching checkout campaign:", error);
            return null;
        }
    }

    async submitCartSession(
        payload: CartSessionPayload
    ): Promise<CartSessionResponse | null> {
        try {
            //Check local storage for ei_test variable and if it is true.
            const eiTest = localStorage.getItem("ei_test");
            const config: {
                is_test?: boolean;
            } = {};
            if (eiTest === "true") {
                config.is_test = true;
            }
            const { data, error } = await this.client.functions.invoke(
                "cart-checkout-session",
                {
                    body: { ...payload, config },
                }
            );

            if (error) {
                console.error(
                    "Error calling cart-checkout-session function:",
                    error
                );
                return null;
            }

            return data as CartSessionResponse;
        } catch (error) {
            console.error(
                "Error calling cart-checkout-session function:",
                error
            );
            return null;
        }
    }

    async deleteCartSession(sessionId: string): Promise<boolean> {
        try {
            const { error } = await this.client.functions.invoke(
                "delete-checkout-session",
                {
                    body: { session_id: sessionId },
                }
            );

            if (error) {
                console.error(
                    "Error calling delete-cart-session function:",
                    error
                );
                return false;
            }

            return true;
        } catch (error) {
            console.error("Error calling delete-cart-session function:", error);
            return false;
        }
    }

    /**
     * Mark a cart session completed when the browser was not allowed to keep
     * its session id: the booking engine's own cart ids find it instead.
     */
    async completeCartSessionByEngineIds(payload: {
        organization_id: string;
        checkout_campaign_id: string;
        metadata: Record<string, unknown>;
    }): Promise<boolean> {
        try {
            const { error } = await this.client.functions.invoke(
                "delete-checkout-session",
                {
                    body: payload,
                }
            );

            if (error) {
                console.error(
                    "Error calling delete-cart-session function:",
                    error
                );
                return false;
            }

            return true;
        } catch (error) {
            console.error("Error calling delete-cart-session function:", error);
            return false;
        }
    }

    /**
     * Record an assistant event via the `create-event` edge function.
     *
     * The `funnel_subscriber` variant is used for shortlink-open tracking:
     * the function resolves `id_short_encoded` to a funnel subscriber and
     * writes an `opened_link` event for them.
     */
    async createAssistantEvent(
        payload:
            | { id_short_encoded: string; type: "funnel_subscriber" }
            | {
                  id_short_encoded: string;
                  type: "cart_restore";
                  outcome: CartRestoreOutcome;
              },
    ): Promise<boolean> {
        try {
            const { error } = await this.client.functions.invoke(
                "create-event",
                {
                    body: payload,
                }
            );

            if (error) {
                console.error("Error calling create-event function:", error);
                return false;
            }

            return true;
        } catch (error) {
            console.error("Error calling create-event function:", error);
            return false;
        }
    }

    /**
     * Read back the restorable part of a cart session for the `?s=` id of an
     * abandoned-cart link. The session id and contact details are only
     * returned when `restoreToken` (the link's `rt`) matches.
     *
     * Null when there is nothing to restore for the link: the function
     * answers 404 for unknown, expired and already-booked carts, and for
     * `?s=` links of funnels that have no cart at all. Throws when the call
     * itself fails, so the two can be told apart.
     */
    async getCartRestore(
        shortId: string,
        restoreToken: string | null,
        organizationId: string,
        checkoutCampaignId: string
    ): Promise<CartRestoreSpec | null> {
        const { data, error } = await this.client.functions.invoke(
            "get-checkout-session-restore",
            {
                body: {
                    id_short_encoded: shortId,
                    restore_token: restoreToken ?? undefined,
                    organization_id: organizationId,
                    checkout_campaign_id: checkoutCampaignId,
                },
            }
        );

        if (error) {
            // FunctionsHttpError carries the Response as `context`.
            if ((error as { context?: { status?: number } }).context?.status === 404) {
                return null;
            }
            throw error;
        }

        const spec = data as CartRestoreSpec | null;
        if (!spec || !Array.isArray(spec.products)) {
            return null;
        }
        const text = (value: unknown) =>
            typeof value === "string" && value ? value : null;
        return {
            ...spec,
            session_id: text(spec.session_id),
            email: text(spec.email),
            phone: text(spec.phone),
            phone_country_code: text(spec.phone_country_code),
        };
    }

    async getPipelineCampaign(
        campaignId: string
    ): Promise<OrganizationPipelineCampaign | null> {
        try {
            const { data, error } = await this.client
                .from("organizations_pipelines_campaigns")
                .select("*")
                .eq("id", campaignId)
                .single();

            if (error) {
                console.error("Error fetching pipeline campaign:", error);
                return null;
            }

            return data as OrganizationPipelineCampaign;
        } catch (error) {
            console.error("Error fetching pipeline campaign:", error);
            return null;
        }
    }

    async runOrganizationPipeline(
        payload: OrganizationPipelinePayload
    ): Promise<boolean> {
        try {
            const { error } = await this.client.functions.invoke(
                "run-organization-pipeline",
                {
                    body: payload,
                }
            );

            if (error) {
                console.error(
                    "Error calling run-organization-pipeline function:",
                    error
                );
                return false;
            }

            return true;
        } catch (error) {
            console.error(
                "Error calling run-organization-pipeline function:",
                error
            );
            return false;
        }
    }
}
