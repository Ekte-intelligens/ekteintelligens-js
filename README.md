# EkteIntelligens SDK

A TypeScript SDK for e-commerce tools including abandoned cart tracking and other features.

## Installation

### NPM

```bash
npm install ekteintelligens-sdk
```

### CDN (jsDelivr)

```html
<script src="https://cdn.jsdelivr.net/npm/ekteintelligens-sdk@latest/dist/index.js"></script>
```

## Quick Start

### Using NPM/ES Modules

```typescript
import { EkteIntelligensSDK } from "ekteintelligens-sdk";

const sdk = new EkteIntelligensSDK({
    organizationId: "your-org-id",
    checkoutCampaignId: "your-campaign-id",
    // Supabase credentials are optional - SDK uses our backend by default
    features: {
        abandonedCart: true,
    },
});

await sdk.initialize();
```

### Using CDN

```html
<script>
    const sdk = new EkteIntelligensSDK({
        organizationId: "your-org-id",
        checkoutCampaignId: "your-campaign-id",
        // Supabase credentials are optional - SDK uses our backend by default
        features: {
            abandonedCart: true,
        },
    });

    sdk.initialize().then(() => {
        console.log("SDK initialized successfully");
    });
</script>
```

## Configuration

### SDKOptions

```typescript
interface SDKOptions {
    organizationId: string; // Your organization ID
    checkoutCampaignId: string; // Your checkout campaign ID
    supabaseUrl?: string; // Optional - SDK uses our backend by default
    supabaseAnonKey?: string; // Optional - SDK uses our backend by default
    features?: {
        abandonedCart?: boolean; // Enable abandoned cart tracking
        stayCapture?: boolean; // Remember searched check-in/check-out dates (default true)
        cartRestore?: boolean; // BookVisit: rebuild expired carts from abandoned-cart links (v1.4.0)
        searchEmail?: boolean; // BookVisit: email field in the search box. Follows the campaign switch in the assistant when abandonedCart is on; set false to force it off
    };
}
```

### Source attribution and consent

Where a visitor came from (campaign parameters, click ids, tracked links,
referrer) is kept as a history of touches in the `ei_analytics` cookie, shared
across the site's subdomains.

-   **Without an answer from the visitor** nothing is stored or attached to
    uploads (`requireConsent` defaults to `true` from v1.5.0). The source is
    held in memory for the page view only.
-   **Once the visitor has accepted** storage for statistics or marketing, the
    cookie lives 30 days after the latest page view, so a visitor who clicks
    an ad and books days later keeps the ad as a source. An acceptance is read
    from Cookiebot, OneTrust, IAB TCF, or Google Consent Mode updates
    (`gtag('consent', 'update', ...)`, which covers Cookie Information,
    CookieYes, Complianz and others), or given with `sdk.setConsent(true)`.
    An answer given after the page loaded is picked up within a second. It
    is remembered for 180 days in the `ei_analytics_consent` cookie (`1`).
    Only the visitor's own answer counts: OneTrust's groups are read once
    its banner has been answered (before that they are its defaults), and
    from TCF the storage purpose (1) must come with at least one statistics
    or marketing purpose (2-4, 7-10).
    A "denied" in Google Consent Mode only counts as a refusal after an
    acceptance; before that it just leaves the visitor unanswered, since
    some tools report it on every page until the banner is answered.
-   **Sites with no consent tool, or one that reports to none of these**,
    must call `sdk.setConsent(true / false)` themselves or set
    `requireConsent: false`; otherwise nothing is ever stored.
-   **A refusal** (`ei_analytics_consent=0`, remembered for 180 days) clears
    what was stored.
-   **`requireConsent: false`** is the behaviour before v1.5.0: the history is
    stored at once, in a session cookie until the visitor accepts, and a
    withdrawn acceptance takes the cookie back to session lifetime.
-   The gate covers attribution, page history (`enhancedInsights`) and the
    stored stay, and whether the cart session id is written to the device
    (see below). Cart capture itself (form values, products) and tracked-link
    events do not wait for consent.

Safari limits cookies set by scripts to 7 days, and to 24 hours for some
visits from ad links, whatever the cookie asks for.

### Where the cart session id is kept (v1.5.0)

By default (`sessionIdStorage: "always"`) the id of a visitor's cart session
is written to the device (localStorage `ei_session_id`) at once. The id is
what tells the backend which cart a booking completed when the visitor lands
on the confirmation page; without it the cart stays open and the visitor is
reminded of a booking they finished. It is removed 30 days after it was first
stored, and when the booking is completed.

With `sessionIdStorage: "consent"` the id is held in memory while the page
lives, and written to the device only when:

-   the visitor has accepted storage (or the site set `requireConsent: false`),
    or
-   the visitor gave their contact details in the BookVisit contact section,
    which asks for them for this purpose, or
-   the visitor opened an abandoned-cart link and the cart was restored.

A refusal takes it off the device again at once, except in the last two
cases, where the visitor's own request is why it is there. Only the reason
stored with the id counts: a BookVisit site using the contact section does not
keep an id that was stored for another reason.

The reason an id was stored is kept with it, and decides what may follow:

-   An id stored on acceptance, or left from the time every visitor got one,
    is never replaced by a new one without consent. When the backend starts a
    new session for such a visitor, the new id stays in memory and the old
    one is taken off the device.
-   An id stored through the contact section or a cart restore is followed by
    the session that replaces it, for the same reason.

Once on the device, the id is removed 30 days after it was first stored, and
when the booking is completed. The date and the reason are kept beside it in
`ei_session_id_at` (`<time>:<reason>:<id>`).

`"consent"` was briefly made the default on 2026-12-29 and is an option again
since 2026-12-30: a completed booking has to be reported without a stored id
first (next paragraph), and where it is not, buyers are sent reminders.

A completed booking must still be reported without a stored id, and that has
not been confirmed for every booking engine: check a site's confirmation
page. Campaigns of type `default` have no engine id to fall back on. Without
a stored id:

-   **after a page reload** the backend finds the session again by the same
    e-mail address or phone number (within 24 hours);
-   **on the confirmation page** (`config.completedCheckout: true`) the SDK
    sends the booking engine's own cart ids instead, and the backend marks
    every open session with those ids completed. This needs the `delete-checkout-session`
    and `cart-checkout-session` functions deployed from the same change, and
    it only works where the engine still exposes the cart there. Campaigns of
    type `default` have no such id: a visitor who has not accepted storage
    and books after a page load can still get a reminder.

### Consent to cart reminders (v1.6.0)

A cart is only captured when two things are in place. Both are also checked
by the `cart-checkout-session` function, so an older cached build of this
script cannot get around them.

1.  **The organization has confirmed its privacy policy.** In the assistant
    (Handlekurver, "Samtykke og personvern") a member confirms that the
    privacy policy covers cart reminders. Until then the campaign captures
    nothing and asks nothing. Completed bookings are still reported, for
    carts captured earlier.
2.  **The visitor has agreed.** How they are asked is set per checkout
    campaign (`config.consent`, see `CartConsentConfig` in `src/types`):

    -   **Our own question (default).** When the visitor reaches the contact
        fields, a popup asks whether they want a reminder if they are
        interrupted. On BookVisit that is the checkout page. On other
        checkouts with an input mapping (`form_selector` or `inputs`) it is
        the page where a contact field of that mapping is shown. A campaign
        without a mapping reads every input on every page, so there the
        visitor is asked when they go into an e-mail or phone field, and
        the checkbox goes by that field. A "yes" starts capture, including what was typed before it.
        After an answer, a checkbox stays by the contact fields: unticked
        after a "no", ticked after a "yes". Ticking it gives the agreement
        later; unticking it takes it back. Escape answers no. The answer is
        kept in localStorage (`ei_cart_consent`): a yes for a year, a no for
        half a year.
    -   **Marketing consent** (`marketing_consent_sufficient`). Visitors who
        have accepted marketing in the site's consent tool are not asked:
        Cookiebot ("marketing"), OneTrust (group C0004), Cookie Information
        (`cookie_cat_marketing`) or `ad_storage` in Google Consent Mode.
        Statistics consent alone is not enough. Everyone else gets our own
        question, and a "no" to it wins over the consent tool.
    -   **The site asks for itself** (`external`). Nothing is asked or
        shown, and nothing is captured until the site calls
        `sdk.setAbandonedCartConsent(true)`. `false` takes it back. The
        organization is responsible for having asked.

Every upload carries the agreement as `consent`
(`{ granted, source, at, text, locale }`), and the backend keeps it on the
session. When the agreement is taken back, the SDK stops uploading, removes
the contact details it kept in sessionStorage and sends
`consent: { granted: false }` for its session, which the backend then
empties. A "no" for a cart stored earlier (from a previous visit, or the
link the visitor came by) withdraws that cart too, and a withdrawal the
backend has not confirmed is sent again on the next page.

The popup's texts (per language), privacy link, colours, corner radius,
image and position are set in the assistant. Texts are put on the page as
text, never as HTML. The built-in texts cover en, nb, sv, da, de, es and it;
the page's language (`<html lang>`) decides, then the browser's.

dataLayer events: `ei_cart_consent_shown`, `ei_cart_consent_granted` and
`ei_cart_consent_declined`, with `ei_cart_consent_via` (`popup` or
`checkbox`).

#### The question on leaving (optional)

With `config.consent.exit_intent.enabled` on the campaign, a second,
separate popup is shown to a visitor who is about to leave with something in
the cart and has given no contact details. It asks for their e-mail address
and whether they want a reminder. Sending the form is the agreement
(`source: "exit_popup"`), and the cart is captured with that address.

-   It opens when the mouse leaves the page at the top, towards the tab bar.
    A touch screen has no such signal, so it is rarely seen on mobile.
-   With `leave_warning` (on unless `false`) the browser's own "leave site?"
    dialog is raised when the tab is closed, and the popup opens if the
    visitor chooses to stay. A page cannot show anything of its own while a
    tab closes, and the browser decides that dialog's wording.
-   The browser's dialog is not raised within ten seconds of a click, a
    form submit or Enter in the page, so it stays out of the way when the
    visitor moves on within the booking (to payment, for one). It is the
    part to watch on a new site: a booking engine that redirects more than
    ten seconds after the last click would get the dialog.
-   Asked once per browser session, and not again for half a year after a
    "no thanks". Not shown to a visitor who said no to the consent question,
    on the confirmation page, or for campaigns with `external`.
-   dataLayer events: `ei_cart_exit_shown`, `ei_cart_exit_granted`,
    `ei_cart_exit_declined`.

On BookVisit the contact section below is only shown once the visitor has
answered. After a "no" it is still there, with the unticked checkbox:
nothing typed into it is stored or uploaded until the box is ticked.

### BookVisit contact section (v1.5.0)

On BookVisit's checkout the SDK adds a section of its own above BookVisit's
form, headed "Kontaktinfo i tilfelle avbrudd" ("Contact details in case of
interruption" for visitors whose browser is not set to Norwegian), with an
e-mail field and a phone field. It is on for every BookVisit campaign; set
`config.bookvisit.autofields: false` on the checkout campaign to turn it off.

-   **It is where a cart session's contact details come from.** While the
    section is on the page, BookVisit's own e-mail and phone fields are not
    read. Other fields (names) are read as before, and nothing is uploaded
    until the visitor has given an address or number in the section.
-   **What the visitor gives is copied to BookVisit's own fields**, so they do
    not type it twice. A field they filled in themselves is left alone.
-   **Emptying a field takes it off the session.** The session is updated
    without it, and with no contact left nothing more is sent. This only
    changes the stored session: a reminder that has already been scheduled
    for the address is not cancelled by it.
-   **It shows what the visitor already gave**: an address typed into the
    search box's e-mail field, or the contact a restored cart was saved
    with. That is stored with the next field the visitor fills in, and can be
    removed in the section like anything typed there.
-   The fields have their own names (`ei-contact-email`,
    `ei-contact-phone-country-code`, `ei-contact-phone`) and nothing in the
    section is required.
-   If the section cannot be shown (BookVisit's `main_content_container` is
    missing), BookVisit's own fields are read as before.
-   The section no longer asks for first and last name.

### Stay capture, device and session_count (v1.3.0)

-   **Stay capture** (`features.stayCapture`, default `true`): on every page
    view the SDK looks for stay dates in the URL query (`from`/`to` in US
    `MM/DD/YYYY`, `start`/`end` in `DD/MM/YYYY`, plus `checkin`/`checkout`,
    `check_in`/`check_out`, `arrival`/`departure`, `fromDate`/`toDate`,
    `startDate`/`endDate` in ISO, `DD.MM.YYYY`, `DD/MM/YYYY` or `MM/DD/YYYY`;
    optional numeric `adults`/`children`/`guests`). The latest stay is kept in
    memory and, under the same consent gate as attribution, in localStorage
    `ei_stay_params` for 7 days (cleared when a checkout completes). On cart
    upload, product rows without `startDate`/`endDate` get them (plus
    `nights`) from the captured stay, and the analytics payload carries
    `ei_stay`:
    `{ checkin: "2026-12-27", checkout: "2027-01-03", adults?, children?, captured_at: ISO, url: "https://site/path" }`.
-   **`device`**: `"desktop" | "mobile" | "tablet"` at the top level of the
    analytics payload (client hints first, then a small user-agent check; the
    raw user agent is never stored).
-   **`enhanced_insights.session_count`**: page views grouped into sessions by
    30-minute gaps, next to `visit_count` (which counts page views).
-   **BookVisit `metadata`**: basket id, booking reference and guest country
    from the basket API, like the SynXis and Elina scrapers already send.

## Features

**Elina PMS cart dates.** The Elina booking page carries the stay as ISO data
attributes (`data-startdate`, `data-enddate`, `data-nights`, the same ones
Elina's own analytics script reads). The cart scraper now copies them onto
each product row as `startDate`/`endDate`/`nights`, per item when the item
has them, otherwise from the page-level block. These are exact, so they feed
reminder e-mails and reporting directly; the URL stay capture only fills in
when the page has no attributes.

### Abandoned Cart Tracking

The abandoned cart tool automatically tracks user input on your checkout forms and submits data to your Supabase edge function when email or phone number is detected.

#### How it works:

1. **Campaign Configuration**: Fetches campaign settings from `organizations_checkout_campaigns` table
2. **Input Mapping**:
    - If `input_mapping` is null: listens to all inputs
    - If `input_mapping.form_selector` is set: listens to inputs within that form
    - If `input_mapping.inputs` is set: listens to specific input selectors
    - `input_mapping.excluded_inputs` (names or ids) are never observed
    - Whatever the mapping says, credential, payment-card and national-id inputs are never observed or stored: `type="password"`, `autocomplete` of `cc-*` / `current-password` / `new-password` / `one-time-code`, and names or ids such as `password`, `cvc`, `cardNumber`, `ssn`. The `cart-checkout-session` endpoint drops the same keys server-side
    - A checkbox or radio is only stored while it is checked
3. **Product Detection**: Automatically detects products on the page using product mapping or common e-commerce patterns
4. **Data Collection**: Collects input data on blur events
5. **Session Management**: Creates and updates checkout sessions via Supabase edge function with content, products, and current page URL

#### Input Mapping Examples:

The SDK supports four main input mapping scenarios:

**1. Field mapping for email/phone detection:**

```typescript
input_mapping: {
    inputs: ["#email", "#phone", "#name"],
    field_mappings: {
        "emailAddress": "email",
        "checkoutField-phoneNumber": "phone_number",
        "firstName": "first_name"
    }
}
```

**2. Collecting all input fields on page:**

```typescript
input_mapping: null; // Listens to all inputs on the page
```

**3. Collecting all input fields of form/parent:**

```typescript
input_mapping: {
    form_selector: "#checkout-form"; // Listens to all inputs within the form
}

// Or for any parent container:
input_mapping: {
    form_selector: "#customer-section"; // Listens to all inputs within the section
}
```

**4. Collecting specific input fields only:**

```typescript
input_mapping: {
    inputs: ["#email", "#phone", "#name", "#address"]
}

// With field mappings:
input_mapping: {
    inputs: ["#email", "#phone", "#name", "#address"],
    field_mappings: {
        "emailAddress": "email",
        "checkoutField-phoneNumber": "phone_number",
        "firstName": "first_name",
        "lastName": "last_name"
    }
}
```

#### Product Mapping Examples:

```typescript
// Custom product mapping with standard fields
product_mapping: {
    ".product-item": {
        id_selector: "data-product-id",
        name_selector: ".product-name",
        price_selector: ".product-price",
        quantity_selector: ".product-quantity",
        additional_fields: {
            category: ".product-category",
            brand: ".product-brand"
        }
    }
}

// Flexible field mapping for complex selectors
product_mapping: {
    "#room-details-1": {
        fields: {
            Rominfo: "div > div.bv-flex.bv-flex-col > div:nth-child(1) > p:nth-child(2)",
            Innsjekking: "div > div.bv-flex.bv-flex-col > div:nth-child(2) > p:nth-child(2)",
            Pris: ".price-selector",
            Romtype: ".room-type-selector"
        }
    }
}

// Multiple product detection
product_mapping: {
    ".room-item": {
        fields: {
            Romnavn: ".room-name",
            Pris: ".room-price",
            Beskrivelse: ".room-description"
        }
    },
    ".package-item": {
        fields: {
            Pakkenavn: ".package-name",
            Inkluderer: ".package-includes",
            Varighet: ".package-duration"
        }
    }
}

// Auto-detect common patterns (when product_mapping is empty)
product_mapping: {}
```

#### Total Selector Examples:

```typescript
// Simple ID selector
total_selector: "#cart-total";

// Class selector
total_selector: ".cart-total";

// Complex selector
total_selector: ".checkout-summary .total-amount";

// Data attribute selector
total_selector: "[data-cart-total]";

// Nested selector
total_selector: ".cart-container .summary .total-value";
```

#### Real-World Example: BookVisit Hotel Booking

For a BookVisit hotel booking page, the SDK configuration would be:

```typescript
// Input mapping for form fields with field mappings
input_mapping: {
    inputs: [
        "[data-testid='customer_info_form_firstname']",
        "[data-testid='customer_info_form_lastname']",
        "[data-testid='customer_info_form_email']",
        "[data-testid='customer_info_form_validateemail']",
        "[data-testid='customer_info_form_co_address']",
        "[data-testid='customer_info_form_city']",
        "[data-testid='customer_info_form_postal_code']",
        "[data-testid='customer_info_form_street']",
        "[data-testid='customer_info_form_phone_number']"
    ],
    field_mappings: {
        "emailAddress": "email",
        "checkoutField-phoneNumber": "phone_number",
        "firstName": "first_name",
        "lastName": "last_name",
        "confirmEmailAddress": "confirm_email",
        "coAddress": "co_address",
        "postalCode": "postal_code"
    }
}

// Product mapping for room details
product_mapping: {
    "#room-details-1": {
        fields: {
            Rominfo: ".room-detail-row:nth-child(1) .room-detail-value",
            Innsjekking: ".room-detail-row:nth-child(2) .room-detail-value",
            Avreise: ".room-detail-row:nth-child(3) .room-detail-value",
            Gjester: ".room-detail-row:nth-child(4) .room-detail-value",
            Inkluderer: ".room-detail-row:nth-child(5) .room-detail-value",
            Pris: ".room-detail-row:nth-child(6) .room-detail-value"
        }
    }
}

// Total selector for booking price
total_selector: "#cart-total"
```

This configuration will extract:

-   **Form Data**: Customer information (name, email, phone, address)
-   **Product Data**: Room details (type, check-in/out, guests, amenities, price)
-   **Total**: Booking total price (1 790 NOK)
-   **URL**: Current page URL with query parameters

### Shortlink Open Tracking

Always on — no feature flag required. On every `sdk.initialize()` the SDK
checks the page URL for an `?s=` parameter. This parameter carries the encoded
funnel-subscriber id used in shortlinks we send out (e.g. abandoned-cart
emails). When present, the SDK records an `opened_link` event for that
subscriber via the `create-event` edge function.

-   Fires once per browser session per distinct `?s=` value (deduped via
    `sessionStorage`), so reloads and SPA re-renders don't double-count.
-   It is a complete no-op when no `?s=` parameter is in the URL.
-   Runs fire-and-forget, so it never delays SDK initialization.

### BookVisit Cart Restore (v1.4.0)

BookVisit's `bv_jwt` session expires after an hour, which empties the basket.
When a visitor comes back through an abandoned-cart link
(`?s=<id_short_encoded>&rt=<restore_token>`), cart restore rebuilds the basket
and takes them to `/checkout`. Links without `rt` (sent before the token
existed, or written by hand without `{{restore_token}}`) restore the rooms
only: no email or phone prefill, and a new cart session.

Enable it with `features.cartRestore: true` **and** `"restore": true` in the
checkout campaign's `config.bookvisit`, so it can be switched on per hotel.

1. Runs once per `?s=` value per browser session
   (`sessionStorage.ei_cart_restore_attempted_ids`).
2. Starts an 8-second timer and reads the stored rooms from
   `get-checkout-session-restore`. When there is nothing to restore (an
   unknown or old link, a cart that was booked in the meantime, or the `?s=`
   link of a funnel without a cart) it stops here without showing anything.
3. Shows a full-page overlay, waits for BookVisit to issue a fresh `bv_jwt`,
   and does nothing if the basket already has rooms. When the timer expires,
   all requests are aborted, the overlay is removed and a "could not
   restore" banner is shown. Closing the overlay cancels the restore.
4. With a valid `rt`, adopts the original cart session id
   (`localStorage.ei_session_id`), so a restore on another device keeps
   updating the same cart session.
5. Searches the same dates and guests and matches each room on `roomId` and
   `ratePlanId`. Carts saved before v1.4.0 have no `ratePlanId` and are
   matched on the rate plan name instead. A different rate is never
   substituted.
6. Adds the rooms, then does a full navigation to checkout, where the saved
   email and phone number are filled in once the form renders. Fields the
   visitor already filled are left alone. A split country code / number
   (`autocomplete="tel-country-code"` / `"tel-national"`, as on BookVisit)
   gets each part; a single `type="tel"` field gets `+<code><number>`.

Rooms, email and phone only: add-ons and other guest details are not restored. A multi-room cart is
restored completely or not at all. These banners are shown:

| Outcome                                  | Banner                                          |
| ---------------------------------------- | ----------------------------------------------- |
| Restored, same price                     | none                                            |
| Restored, price differs from stored cart | old and new price (on the checkout page)        |
| Our promo code applied                   | the code and the amount saved                   |
| Room or rate gone, or stay in the past   | "no longer available", visitor stays on page    |
| BookVisit API error or timeout           | "could not restore"                             |
| Nothing to restore for the link          | none                                            |

When the restore session carries a `promo_code`, the same search runs with and
without the code. The search without the code is used to detect price
changes, and the room is added with the promo rate's `hitKey`. Every outcome
is recorded through `create-event` with `type: "cart_restore"`; the request is
sent with `keepalive`, so it survives the navigation to checkout.

#### Testing on a live booking site before release

`npm run test:restore` builds the SDK and opens Chrome with two windows. It
needs nothing deployed.

1. Window 1 is the live booking site (Bardøla by default). Choose a room, go
   to checkout and fill in any contact fields. The BookVisit basket and the
   typed email/phone are captured and saved to `.restore-test/cart.json`.
   Window 2 opens 15 seconds after the last change at checkout.
2. Window 2 is a fresh browser profile, so it acts as another device. It
   opens `/en/accommodation?s=…` with this build injected. The captured cart
   is served in place of the `get-checkout-session-restore` edge function,
   `config.bookvisit.restore` is treated as true, and nothing is written to
   Supabase. The BookVisit calls are real.

The terminal prints the BookVisit requests, the outcome, the landing page
the banner and the rooms in the new basket. Options go after the script
name, without dashes (`npm run test:restore reuse old-price=6000`):

-   `reuse` skips window 1 and restores the last captured cart again.
-   `old-price=6000` pretends the stored price was 6000, to show the
    price-change banner.
-   `promo=CODE` restores with a promo code, to show the savings banner.
-   `hotel=highland` runs against Highland Lodge instead of Bardøla.

## API Reference

### EkteIntelligensSDK

#### Methods

-   `initialize(): Promise<boolean>` - Initialize the SDK and enabled features
-   `destroy(): void` - Clean up resources and stop all tools
-   `isInitialized(): boolean` - Check if SDK is initialized
-   `getAbandonedCartTool(): AbandonedCartTool | undefined` - Get the abandoned cart tool instance
-   `getCartRestoreTool(): CartRestoreTool | undefined` - Get the cart restore tool; `getLastOutcome()` returns this page's restore outcome
-   `setAbandonedCartConsent(granted: boolean): void` - Report the visitor's answer about cart reminders, for campaigns set to collect consent externally (see "Consent to cart reminders"). Ignored for other campaigns

### AbandonedCartTool

#### Methods

-   `getContent(): Record<string, any>` - Get current collected content
-   `hasEmailOrPhone(): boolean` - Check if email or phone has been collected
-   `destroy(): void` - Stop listening to inputs and clean up

## Development

### Setup

```bash
npm install
```

### Development

```bash
npm run dev
```

### Build

```bash
npm run build
```

### Type Checking

```bash
npm run type-check
```

## Database Schema

### organizations_checkout_campaigns

```sql
CREATE TABLE organizations_checkout_campaigns (
  id UUID PRIMARY KEY,
  product_mapping JSONB,
  input_mapping JSONB,
  total_selector TEXT -- Selector for cart total (id, class, or complex selector)
);
```

## Edge Functions

### create-event

Used by shortlink open tracking. Accepts:

```typescript
{
    id_short_encoded: string; // Encoded funnel-subscriber id from the ?s= param
    type: "funnel_subscriber";
}
```

Cart restore also sends one event per restore attempt:

```typescript
{
    id_short_encoded: string;
    type: "cart_restore";
    outcome: "restored" | "restored_price_changed" | "basket_exists"
        | "unavailable" | "invalid_link" | "no_token" | "timeout"
        | "cancelled" | "failed";
}
```

### get-checkout-session-restore

Used by cart restore. Called with the public anon key and ids taken from a
URL. `id_short_encoded` can be guessed, so the session id, email and phone are
only returned when `restore_token` matches the link's secret
`funnels_subscribers.restore_token`; otherwise they are `null` and only the
rooms come back. Nothing else personal is returned: no rest of `content`,
analytics or URL. Rate limited per IP.

Accepts:

```typescript
{
    id_short_encoded: string; // the ?s= param
    restore_token?: string; // the rt= param
    organization_id: string;
    checkout_campaign_id: string;
}
```

and returns 404 for unknown links, links of another organisation, links older
than 30 days and carts that are completed or empty, otherwise:

```typescript
interface CartRestoreSpec {
    session_id: string | null; // the cart session, with a valid restore_token
    products: any[]; // the session's products array, unchanged
    promo_code?: string | null; // a code we issued for this cart, if any
    email?: string | null; // the saved email, with a valid restore_token
    phone?: string | null; // national ("12345678") or full ("+4712345678")
    phone_country_code?: string | null; // digits ("47"), if stored separately
}
```

### cart-checkout-session

The SDK expects a Supabase edge function named `cart-checkout-session` that accepts:

```typescript
interface CartSessionPayload {
    organization_id: string;
    checkout_campaign_id: string;
    content: Record<string, any>;
    products?: any[];
    url?: string; // Current page URL with query parameters
    total?: number; // Cart total value
    id?: string; // Session ID for updates
    // The visitor's agreement to cart reminders. Required: without it the
    // function answers { success: false, reason } and stores nothing.
    // granted: false withdraws the session in `id`.
    consent?: {
        granted: boolean;
        source: "popup" | "checkbox" | "marketing" | "external";
        at: string;
        text?: string;
        locale?: string;
    };
}
```

And returns:

```typescript
interface CartSessionResponse {
    id: string;
    success: boolean;
    message?: string;
}
```

## License

MIT
