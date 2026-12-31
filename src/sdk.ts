import { SDKOptions } from "./types";
import { AbandonedCartTool } from "./tools/abandoned-cart";
import { OrganizationPipelineTool } from "./tools/organization-pipeline";
import { EnhancedInsightsTool } from "./tools/enhanced-insights";
import {
    ensureAnalyticsPayload,
    setAnalyticsConsent,
    isAnalyticsConsentGranted,
    onAnalyticsConsentChange,
} from "./utils/analytics-collector";
import { LinkTrackingTool } from "./tools/link-tracking";
import { CartRestoreTool } from "./tools/cart-restore";
import { SearchEmailTool } from "./tools/search-email";
import { startStayCapture } from "./tools/stay-capture";
import { CartConsent } from "./tools/cart-consent";

export class EkteIntelligensSDK {
    private options: SDKOptions;
    private tools: Map<string, any> = new Map();
    private _isInitialized = false;

    constructor(options: SDKOptions) {
        this.options = options;
    }

    async initialize(): Promise<boolean> {
        if (this._isInitialized) {
            return true;
        }

        try {
            // Capture first-touch attribution (UTM params, referrer, landing
            // page) regardless of which features are enabled — cart sessions
            // attach it, same-origin forms that read
            // `assistantAnalyticsPayload` depend on it, and the ei_analytics
            // cookie hands it across subdomains (e.g. site.com →
            // booking.site.com in a new tab). Nothing persists until
            // setConsent(true) or a CMP grants it, unless the site set
            // `requireConsent: false`.
            ensureAnalyticsPayload({
                cookieDomain: this.options.cookieDomain,
                requireConsent: this.options.requireConsent,
                shareInsightsAcrossSubdomains:
                    this.options.shareInsightsAcrossSubdomains,
            });
            // Remember the stay (check-in/check-out) the visitor searched for
            // when a listing page puts it in the URL, so a cart captured on a
            // later page can carry the dates. Persistence follows the same
            // consent gate as attribution. features.stayCapture: false turns
            // it off.
            // Only for sites that capture carts: nothing is read or stored
            // for customers who use the SDK for forms or tracking alone.
            startStayCapture({
                enabled:
                    !!this.options.features?.abandonedCart &&
                    this.options.features?.stayCapture !== false,
            });
            // Shortlink-open tracking always runs. It is a no-op unless the
            // URL carries an `?s=` funnel-subscriber parameter, so there is
            // no feature flag for it.
            const linkTrackingTool = new LinkTrackingTool(this.options);
            await linkTrackingTool.initialize();
            this.tools.set("linkTracking", linkTrackingTool);

            // Before the abandoned-cart tool, so a restored cart's original
            // session id is in storage when that tool loads it.
            if (this.options.features?.cartRestore) {
                const cartRestoreTool = new CartRestoreTool(this.options);
                await cartRestoreTool.initialize();
                this.tools.set("cartRestore", cartRestoreTool);
            }

            // Initialize enabled features
            if (this.options.features?.abandonedCart) {
                const abandonedCartTool = new AbandonedCartTool(this.options);
                await abandonedCartTool.initialize();
                this.tools.set("abandonedCart", abandonedCartTool);
            }

            // On unless switched off here: the campaign's
            // `config.bookvisit.search_email` decides whether it runs.
            if (SearchEmailTool.isRequested(this.options)) {
                const searchEmailTool = new SearchEmailTool(this.options);
                await searchEmailTool.initialize();
                this.tools.set("searchEmail", searchEmailTool);
            }

            if (this.options.features?.organizationPipeline) {
                const organizationPipelineTool = new OrganizationPipelineTool(
                    this.options,
                );
                await organizationPipelineTool.initialize();
                this.tools.set(
                    "organizationPipeline",
                    organizationPipelineTool,
                );
            }

            if (this.options.features?.enhancedInsights) {
                // Page-visit recording writes to localStorage, so it may
                // only start once consent is granted — and must stop (and
                // wipe its history) if consent is revoked. With
                // `requireConsent: false` it initializes immediately.
                const startInsights = async () => {
                    if (this.tools.has("enhancedInsights")) return;
                    const enhancedInsightsTool = new EnhancedInsightsTool(
                        this.options,
                    );
                    await enhancedInsightsTool.initialize();
                    this.tools.set("enhancedInsights", enhancedInsightsTool);
                };
                if (isAnalyticsConsentGranted()) {
                    await startInsights();
                }
                if (this.options.requireConsent !== false) {
                    onAnalyticsConsentChange((granted) => {
                        if (granted) {
                            void startInsights();
                        } else {
                            const tool: EnhancedInsightsTool | undefined =
                                this.tools.get("enhancedInsights");
                            if (tool) {
                                tool.destroy();
                                tool.clearData();
                                this.tools.delete("enhancedInsights");
                            }
                        }
                    });
                }
            }

            this._isInitialized = true;
            return true;
        } catch (error) {
            // console.error("Failed to initialize EkteIntelligens SDK:", error);
            return false;
        }
    }

    // Public API methods
    public getAbandonedCartTool(): AbandonedCartTool | undefined {
        return this.tools.get("abandonedCart");
    }

    public getOrganizationPipelineTool(): OrganizationPipelineTool | undefined {
        return this.tools.get("organizationPipeline");
    }

    public getEnhancedInsightsTool(): EnhancedInsightsTool | undefined {
        return this.tools.get("enhancedInsights");
    }

    public getLinkTrackingTool(): LinkTrackingTool | undefined {
        return this.tools.get("linkTracking");
    }

    public getCartRestoreTool(): CartRestoreTool | undefined {
        return this.tools.get("cartRestore");
    }

    public getSearchEmailTool(): SearchEmailTool | undefined {
        return this.tools.get("searchEmail");
    }

    /**
     * Grant or revoke analytics-persistence consent. Wire this to the CMP's
     * consent callback (Cookiebot, OneTrust and TCF-compliant CMPs are also
     * auto-detected). Not needed with `requireConsent: false`.
     * Revoking clears the persisted payload and cookie.
     */
    public setConsent(granted: boolean): void {
        setAnalyticsConsent(granted);
    }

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
    public setAbandonedCartConsent(granted: boolean): void {
        CartConsent.setExternal(granted === true, this.options.checkoutCampaignId);
    }

    public destroy(): void {
        this.tools.forEach((tool) => {
            if (tool.destroy) {
                tool.destroy();
            }
        });
        this.tools.clear();
        this._isInitialized = false;
    }

    public isInitialized(): boolean {
        return this._isInitialized;
    }
}
