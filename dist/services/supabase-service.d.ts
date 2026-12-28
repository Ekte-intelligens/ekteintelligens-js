import { CheckoutCampaign, CartSessionPayload, CartSessionResponse, CartRestoreOutcome, CartRestoreSpec, OrganizationPipelineCampaign, OrganizationPipelinePayload } from '../types';

export declare class SupabaseService {
    /**
     * Campaign reads shared by every tool on the page, so each tool that
     * checks the campaign does not cost its own request. Failed reads are
     * not kept.
     */
    private static campaigns;
    private client;
    private url;
    constructor(supabaseUrl?: string, supabaseAnonKey?: string);
    /**
     * Events are often sent just before the page navigates away (a restored
     * cart continuing to checkout, a tracked link redirecting). `keepalive`
     * lets those requests finish after the page is gone. Only for the small
     * `create-event` calls: browsers cap keepalive bodies at 64 kB.
     */
    private static fetchKeepingEventsAlive;
    getCheckoutCampaign(campaignId: string): Promise<CheckoutCampaign | null>;
    /** For tests: forget every campaign read so far. */
    static clearCampaignCache(): void;
    private fetchCheckoutCampaign;
    submitCartSession(payload: CartSessionPayload): Promise<CartSessionResponse | null>;
    deleteCartSession(sessionId: string): Promise<boolean>;
    /**
     * Mark a cart session completed when the browser was not allowed to keep
     * its session id: the booking engine's own cart ids find it instead.
     */
    completeCartSessionByEngineIds(payload: {
        organization_id: string;
        checkout_campaign_id: string;
        metadata: Record<string, unknown>;
    }): Promise<boolean>;
    /**
     * Record an assistant event via the `create-event` edge function.
     *
     * The `funnel_subscriber` variant is used for shortlink-open tracking:
     * the function resolves `id_short_encoded` to a funnel subscriber and
     * writes an `opened_link` event for them.
     */
    createAssistantEvent(payload: {
        id_short_encoded: string;
        type: "funnel_subscriber";
    } | {
        id_short_encoded: string;
        type: "cart_restore";
        outcome: CartRestoreOutcome;
    }): Promise<boolean>;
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
    getCartRestore(shortId: string, restoreToken: string | null, organizationId: string, checkoutCampaignId: string): Promise<CartRestoreSpec | null>;
    getPipelineCampaign(campaignId: string): Promise<OrganizationPipelineCampaign | null>;
    runOrganizationPipeline(payload: OrganizationPipelinePayload): Promise<boolean>;
}
//# sourceMappingURL=supabase-service.d.ts.map