import { SDKOptions } from './types';
import { AbandonedCartTool } from './tools/abandoned-cart';
import { OrganizationPipelineTool } from './tools/organization-pipeline';
import { EnhancedInsightsTool } from './tools/enhanced-insights';
import { LinkTrackingTool } from './tools/link-tracking';
import { CartRestoreTool } from './tools/cart-restore';
import { SearchEmailTool } from './tools/search-email';

export declare class EkteIntelligensSDK {
    private options;
    private tools;
    private _isInitialized;
    constructor(options: SDKOptions);
    initialize(): Promise<boolean>;
    getAbandonedCartTool(): AbandonedCartTool | undefined;
    getOrganizationPipelineTool(): OrganizationPipelineTool | undefined;
    getEnhancedInsightsTool(): EnhancedInsightsTool | undefined;
    getLinkTrackingTool(): LinkTrackingTool | undefined;
    getCartRestoreTool(): CartRestoreTool | undefined;
    getSearchEmailTool(): SearchEmailTool | undefined;
    /**
     * Grant or revoke analytics-persistence consent. Wire this to the CMP's
     * consent callback (Cookiebot, OneTrust and TCF-compliant CMPs are also
     * auto-detected). Not needed with `requireConsent: false`.
     * Revoking clears the persisted payload and cookie.
     */
    setConsent(granted: boolean): void;
    /**
     * Report the visitor's answer about abandoned-cart reminders, for sites
     * that ask for it themselves. Only counts when the checkout campaign is
     * set to collect consent externally in the assistant; the site is then
     * responsible for having asked. Nothing is captured for such a campaign
     * until this has been called with `true`. `false` takes the answer back
     * and withdraws a cart already captured. The answer is remembered on
     * the device, so one call per answer is enough. May be called before
     * initialize().
     */
    setAbandonedCartConsent(granted: boolean): void;
    destroy(): void;
    isInitialized(): boolean;
}
//# sourceMappingURL=sdk.d.ts.map