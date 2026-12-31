var Ni = Object.defineProperty;
var Ui = (i, e, t) => e in i ? Ni(i, e, { enumerable: !0, configurable: !0, writable: !0, value: t }) : i[e] = t;
var h = (i, e, t) => Ui(i, typeof e != "symbol" ? e + "" : e, t);
const W = class W {
  constructor(e) {
    h(this, "inputMapping");
    h(this, "content", {});
    h(this, "sessionId");
    h(this, "hasEmailOrPhone", !1);
    h(this, "onContentUpdate");
    h(this, "contactSource", null);
    // One stable reference: `.bind(this)` returns a new function on every
    // call, so removeEventListener(this.handleInputBlur.bind(this)) never
    // removed anything and a stop/start cycle stacked duplicate listeners.
    // Adding the same reference twice is a no-op, so restarts are safe too.
    h(this, "boundHandleInputBlur", (e) => this.handleInputBlur(e));
    this.inputMapping = this.cleanInputMapping(e);
  }
  cleanInputMapping(e) {
    if (!e) return e;
    const t = { ...e };
    return t.form_selector && (t.form_selector = this.cleanSelector(
      t.form_selector
    )), t.inputs && t.inputs.length > 0 && (t.inputs = t.inputs.map(
      (n) => this.cleanSelector(n)
    )), t;
  }
  cleanSelector(e) {
    return e.replace(/\\\\/g, "\\");
  }
  setOnContentUpdate(e) {
    this.onContentUpdate = e;
  }
  setSessionId(e) {
    this.sessionId = e;
  }
  /**
   * Name a section of the page that contact details are asked for in (our
   * contact section on BookVisit's checkout). While it is on the page, the
   * page's other e-mail and phone inputs are not read, and neither are the
   * section's own inputs: their owner reports them with setField and
   * removeField. Off the page, everything is read as usual.
   */
  setContactSource(e) {
    this.contactSource = e;
  }
  /**
   * Store a field given outside the inputs this detector listens on, and
   * report it like any other. `silent` stores it without reporting.
   */
  setField(e, t, n) {
    this.content[e] = t, this.isEmailOrPhone(e, t) && (this.hasEmailOrPhone = !0), !(n != null && n.silent) && this.hasEmailOrPhone && this.onContentUpdate && this.onContentUpdate(this.content, this.sessionId);
  }
  /**
   * Forget a field the visitor took back. Reported once more, so the
   * stored session loses it too; after that nothing is reported until an
   * e-mail address or phone number is given again.
   */
  removeField(e) {
    e in this.content && (delete this.content[e], this.hasEmailOrPhone && this.onContentUpdate && this.onContentUpdate(this.content, this.sessionId), this.hasEmailOrPhone = this.containsEmailOrPhone(this.content));
  }
  /** Whether any field of `content` is an e-mail address or phone number. */
  containsEmailOrPhone(e) {
    return Object.keys(e).some(
      (t) => this.isEmailOrPhone(t, String(e[t]))
    );
  }
  isContactInput(e) {
    const t = (e.getAttribute("type") || "").toLowerCase();
    if (t === "email" || t === "tel") return !0;
    const n = (e.getAttribute("autocomplete") || "").toLowerCase();
    return /(^|\s)(email|tel(-[a-z-]+)?)(\s|$)/.test(n) ? !0 : W.CONTACT_NAME.test(e.name || "") || W.CONTACT_NAME.test(e.id || "");
  }
  /**
   * The first e-mail or phone field among the inputs this detector reads,
   * or null when the page has none (yet). By the field itself, or by the
   * name the campaign's mapping gives it.
   */
  findContactInput() {
    return typeof document > "u" ? null : this.getTargetInputs().find(
      (e) => this.isShownContactInput(e)
    ) ?? null;
  }
  /**
   * Whether the campaign says which form or inputs it reads. Without that
   * every input on every page is read, so a contact field being on the
   * page says nothing about the visitor being at checkout.
   */
  hasMapping() {
    var e, t;
    return !!((e = this.inputMapping) != null && e.form_selector || (t = this.inputMapping) != null && t.inputs && this.inputMapping.inputs.length > 0);
  }
  /** Whether `input` is an e-mail or phone field this detector reads. */
  isReadContactInput(e) {
    return this.getTargetInputs().includes(e) && this.isShownContactInput(e);
  }
  isShownContactInput(e) {
    if (!e.isConnected || !this.isContactInput(e) && !/mail|phone|(^|[^a-z])tel/i.test(this.getFieldName(e)))
      return !1;
    for (let t = e; t; t = t.parentElement) {
      if (t.hidden || t.getAttribute("aria-hidden") === "true")
        return !1;
      try {
        const n = window.getComputedStyle(t);
        if (n.display === "none" || n.visibility === "hidden")
          return !1;
      } catch {
      }
    }
    return !0;
  }
  /** See setContactSource. */
  isLeftToContactSource(e) {
    if (!this.contactSource || typeof document > "u")
      return !1;
    const t = document.querySelector(this.contactSource);
    return t ? t.contains(e) || this.isContactInput(e) : !1;
  }
  startListening() {
    this.getTargetInputs().forEach((t) => {
      t.addEventListener("blur", this.boundHandleInputBlur);
    });
  }
  stopListening() {
    this.getTargetInputs().forEach((t) => {
      t.removeEventListener("blur", this.boundHandleInputBlur);
    });
  }
  /**
   * Credentials, payment-card and national-id inputs are never observed or
   * stored, whatever the campaign's input mapping says. Detected by input
   * type, the autocomplete hint (cc-*, *-password, one-time-code) and
   * name/id.
   */
  isSensitiveInput(e) {
    const t = (e.getAttribute("type") || e.type || "").toLowerCase();
    if (W.IGNORED_INPUT_TYPES.has(t)) return !0;
    const n = (e.getAttribute("autocomplete") || "").toLowerCase();
    return /(^|\s)(cc-[a-z-]+|current-password|new-password|one-time-code)(\s|$)/.test(
      n
    ) ? !0 : W.SENSITIVE_NAME.test(e.name || "") || W.SENSITIVE_NAME.test(e.id || "");
  }
  getTargetInputs() {
    const e = (t) => t.filter(
      (n) => !this.isInputExcluded(n) && !this.isSensitiveInput(n) && !n.closest(`[${W.NO_CAPTURE_ATTRIBUTE}]`)
    );
    if (!this.inputMapping)
      return e(
        Array.from(document.querySelectorAll("input"))
      );
    if (this.inputMapping.form_selector) {
      const t = document.querySelector(
        this.inputMapping.form_selector
      );
      if (t)
        return e(
          Array.from(t.querySelectorAll("input"))
        );
    }
    return this.inputMapping.inputs && this.inputMapping.inputs.length > 0 ? e(
      this.inputMapping.inputs.map((t) => document.querySelector(t)).filter(
        (t) => t !== null
      )
    ) : e(Array.from(document.querySelectorAll("input")));
  }
  isInputExcluded(e) {
    var r;
    const t = (r = this.inputMapping) == null ? void 0 : r.excluded_inputs;
    if (!t || t.length === 0) return !1;
    const n = (e.name || "").toLowerCase(), s = (e.id || "").toLowerCase();
    return t.some((o) => {
      const a = o.toLowerCase();
      return n !== "" && a === n || s !== "" && a === s;
    });
  }
  handleInputBlur(e) {
    const t = e.target;
    if (this.isInputExcluded(t) || this.isSensitiveInput(t) || this.isLeftToContactSource(t)) return;
    const n = this.getFieldName(t);
    if ((t.type === "checkbox" || t.type === "radio") && !t.checked) {
      t.type === "checkbox" && n in this.content && (delete this.content[n], this.hasEmailOrPhone && this.onContentUpdate && this.onContentUpdate(this.content, this.sessionId));
      return;
    }
    const s = t.value.trim();
    s && (this.content[n] = s, this.isEmailOrPhone(n, s) && (this.hasEmailOrPhone = !0), this.hasEmailOrPhone && this.onContentUpdate && this.onContentUpdate(this.content, this.sessionId));
  }
  getFieldName(e) {
    var n, s;
    let t = e.name || e.id || e.getAttribute("data-field") || e.type || "unknown";
    if ((n = this.inputMapping) != null && n.field_mappings && this.inputMapping.field_mappings[t])
      t = this.inputMapping.field_mappings[t];
    else if ((s = this.inputMapping) != null && s.field_mappings) {
      const r = e.getAttribute("autocomplete-data");
      r && this.inputMapping.field_mappings[r] && (t = this.inputMapping.field_mappings[r]);
    }
    return t;
  }
  isEmailOrPhone(e, t) {
    const n = e.toLowerCase();
    return n.includes("email") || n.includes("mail") ? this.isValidEmail(t) : n.includes("phone") || n.includes("tel") ? this.isValidPhone(t) : this.isValidEmail(t) || this.isValidPhone(t);
  }
  isValidEmail(e) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
  }
  isValidPhone(e) {
    return /^[\+]?[0-9\s\-\(\)]{7,}$/.test(e);
  }
  getContent() {
    return { ...this.content };
  }
  hasEmailOrPhoneNumber() {
    return this.hasEmailOrPhone;
  }
};
/** Inputs inside an element with this attribute are never captured. */
h(W, "NO_CAPTURE_ATTRIBUTE", "data-ei-no-capture"), // name/id fragments of e-mail and phone fields.
h(W, "CONTACT_NAME", /e-?mail|epost|phone|telefon|mobil|(^|[^a-z])tel([^a-z]|$)/i), // Input types that never hold contact details worth recovering a cart
// with. `password` is the one that matters: checkouts with a login or
// create-account form had the password uploaded as session content.
h(W, "IGNORED_INPUT_TYPES", /* @__PURE__ */ new Set([
  "password",
  "hidden",
  "file",
  "submit",
  "button",
  "reset",
  "image"
])), // name/id fragments of credential, payment-card and national-id fields.
// Short fragments need boundaries so ordinary fields are not dropped:
// "businessName" contains "ssn", "accNumber" contains "ccnumber",
// "cardNotes" starts like "cardNo".
h(W, "SENSITIVE_NAME", /passw|passord|pwd|cvc|cvv|card[-_ ]?(number|(num|no)([^a-z]|$))|security[-_ ]?code|kontonummer|account[-_ ]?number|personnummer|f[oø]dselsnummer|(^|[^a-z])(ssn|iban)([^a-z]|$)|(^|[^a-z])cc[-_]?(number|num|csc|exp)/i);
let pt = W;
class Fi {
  constructor(e) {
    h(this, "productMapping");
    this.productMapping = this.cleanProductMapping(e);
  }
  cleanProductMapping(e) {
    if (!e) return e;
    if (e.fields) {
      const t = { ...e }, n = {};
      for (const [s, r] of Object.entries(
        e.fields
      ))
        n[s] = this.cleanSelector(
          r
        );
      return t.fields = n, t;
    }
    return e;
  }
  cleanSelector(e) {
    return e.replace(/\\\\/g, "\\");
  }
  detectProducts() {
    const e = [];
    return !this.productMapping || Object.keys(this.productMapping).length === 0 ? this.detectCommonProducts() : this.productMapping.fields ? this.detectProductsWithFieldsMapping() : e;
  }
  detectProductsWithFieldsMapping() {
    const e = [], t = this.productMapping.fields;
    if (!t)
      return e;
    const n = Object.values(t), s = this.findCommonParentSelector(n);
    if (s && document.querySelectorAll(s).forEach((o) => {
      const a = this.extractProductFromFieldsMapping(
        o,
        t
      );
      a && Object.keys(a).length > 0 && e.push(a);
    }), e.length === 0) {
      const r = this.extractProductFromFieldsMapping(
        document.body,
        t
      );
      r && Object.keys(r).length > 0 && e.push(r);
    }
    return e.length === 0 && this.findElementsWithAnySelector(n).forEach((o) => {
      const a = this.extractProductFromFieldsMapping(
        o,
        t
      );
      a && Object.keys(a).length > 0 && e.push(a);
    }), e;
  }
  findCommonParentSelector(e) {
    const t = e[0];
    if (!t) return null;
    const n = t.split(" > ");
    if (n.length > 1) {
      const r = n[0];
      if (e.every(
        (a) => a.startsWith(r)
      ))
        return r;
    }
    const s = [
      "body",
      "main",
      "#content",
      "#main",
      ".main",
      ".content"
    ];
    for (const r of s)
      if (document.querySelectorAll(r).length > 0)
        return r;
    return null;
  }
  extractProductFromFieldsMapping(e, t) {
    try {
      const n = {};
      for (const [s, r] of Object.entries(t)) {
        let o = this.extractValue(e, r);
        if (o === null && r.startsWith("data-")) {
          const a = document.querySelectorAll(
            `[${r}]`
          );
          a.length > 0 && (o = a[0].getAttribute(
            r
          ));
        }
        o !== null && (s.toLowerCase().includes("price") ? n[s] = this.extractPrice(
          e,
          r
        ) : s.toLowerCase().includes("quantity") ? n[s] = this.extractQuantity(
          e,
          r
        ) : n[s] = o);
      }
      return Object.keys(n).length > 0 ? n : null;
    } catch (n) {
      return console.warn(
        "Error extracting product from fields mapping:",
        n
      ), null;
    }
  }
  detectCommonProducts() {
    const e = [], t = [
      "[data-product-id]",
      ".product-item",
      ".cart-item",
      "[data-sku]",
      ".product",
      ".item"
    ];
    for (const n of t)
      document.querySelectorAll(n).forEach((r) => {
        const o = this.extractProductFromCommonElement(r);
        o && e.push(o);
      });
    return e;
  }
  extractProductFromCommonElement(e) {
    try {
      const t = {
        id: this.extractValue(e, "data-product-id") || this.extractValue(e, "data-sku") || this.extractValue(e, "id") || "",
        name: this.extractValue(e, "data-product-name") || this.extractValue(e, "title") || this.extractTextContent(
          e,
          ".product-name, .item-name, .title"
        ) || "",
        price: this.extractPrice(e, "data-price") || this.extractPrice(e, "data-price-amount") || 0,
        quantity: this.extractQuantity(e, "data-quantity") || this.extractQuantity(e, "quantity") || 1
      };
      return t.id || t.name ? t : null;
    } catch (t) {
      return console.warn(
        "Error extracting product from common element:",
        t
      ), null;
    }
  }
  extractValue(e, t) {
    var n, s, r;
    try {
      if (t.startsWith("data-"))
        return e.getAttribute(t) || null;
      if (t.startsWith(">"))
        try {
          const a = e.querySelector(t);
          return a && ((n = a.textContent) == null ? void 0 : n.trim()) || null;
        } catch (a) {
          return console.warn(`Invalid selector: ${t}`, a), null;
        }
      if (t.includes(",")) {
        const a = t.split(",").map((c) => c.trim());
        for (const c of a)
          try {
            const l = e.querySelector(c);
            if (l)
              return ((s = l.textContent) == null ? void 0 : s.trim()) || null;
          } catch (l) {
            console.warn(
              `Invalid selector in comma list: ${c}`,
              l
            );
            continue;
          }
        return null;
      }
      const o = e.querySelector(t);
      return o && ((r = o.textContent) == null ? void 0 : r.trim()) || null;
    } catch (o) {
      return console.warn(
        `Error extracting value with selector: ${t}`,
        o
      ), null;
    }
  }
  extractTextContent(e, t) {
    var s;
    const n = e.querySelector(t);
    return n && ((s = n.textContent) == null ? void 0 : s.trim()) || null;
  }
  extractPrice(e, t) {
    const n = this.extractValue(e, t);
    if (!n) return 0;
    let s = n.replace(/^[A-Z]{3}\s*/i, "");
    if (s = s.replace(/^[€$£¥]\s*/i, ""), s = s.replace(/[^\d.,]/g, ""), s.includes(",")) {
      const o = s.split(",");
      o.length === 2 && o[1].length === 3 ? s = o[0] + o[1] : s = s.replace(",", ".");
    }
    const r = parseFloat(s);
    return isNaN(r) ? 0 : r;
  }
  extractQuantity(e, t) {
    const n = this.extractValue(e, t);
    if (!n) return 1;
    const s = parseInt(n);
    return isNaN(s) ? 1 : s;
  }
  findElementsWithAnySelector(e) {
    const t = /* @__PURE__ */ new Set();
    for (const n of e)
      try {
        document.querySelectorAll(n).forEach((r) => t.add(r));
      } catch (s) {
        console.warn(`Invalid selector: ${n}`, s);
      }
    return Array.from(t);
  }
}
class Mi {
  constructor(e) {
    h(this, "totalSelector");
    this.totalSelector = e ? this.cleanSelector(e) : void 0;
  }
  cleanSelector(e) {
    return e.replace(/\\\\/g, "\\");
  }
  extractTotal() {
    var e;
    if (!this.totalSelector)
      return 0;
    try {
      const t = document.querySelector(this.totalSelector);
      if (!t)
        return console.warn(`Total selector not found: ${this.totalSelector}`), 0;
      const n = ((e = t.textContent) == null ? void 0 : e.trim()) || "";
      if (!n)
        return console.warn(
          `No text content found for total selector: ${this.totalSelector}`
        ), 0;
      let s = n.replace(/[^\d.,]/g, "");
      const r = s.includes(","), o = s.includes(".");
      if (r && o) {
        const c = s.lastIndexOf(","), l = s.lastIndexOf(".");
        c > l ? s.substring(c + 1).length === 2 ? (s = s.replace(/\./g, ""), s = s.replace(",", ".")) : s = s.replace(/,/g, "") : s = s.replace(/,/g, "");
      } else if (r && !o) {
        const c = s.match(/,/g);
        if ((c ? c.length : 0) > 1)
          s = s.replace(/,/g, "");
        else {
          const u = s.match(/,(\d+)$/);
          u && u[1].length === 3 ? s = s.replace(",", "") : s = s.replace(",", ".");
        }
      } else if (!r && o) {
        const c = s.match(/\./g);
        if ((c ? c.length : 0) > 1)
          s = s.replace(/\./g, "");
        else {
          const u = s.match(/\.(\d+)$/);
          u && u[1].length === 3 && (s = s.replace(".", ""));
        }
      }
      const a = parseFloat(s);
      return isNaN(a) ? (console.warn(`Could not parse total value: ${n}`), 0) : Math.round(a);
    } catch (t) {
      return console.warn(
        `Error extracting total with selector: ${this.totalSelector}`,
        t
      ), 0;
    }
  }
  hasTotalSelector() {
    return !!this.totalSelector;
  }
}
const Bi = (i) => {
  let e;
  return i ? e = i : typeof fetch > "u" ? e = (...t) => Promise.resolve().then(() => Ke).then(({ default: n }) => n(...t)) : e = fetch, (...t) => e(...t);
};
class En extends Error {
  constructor(e, t = "FunctionsError", n) {
    super(e), this.name = t, this.context = n;
  }
}
class zi extends En {
  constructor(e) {
    super("Failed to send a request to the Edge Function", "FunctionsFetchError", e);
  }
}
class Xn extends En {
  constructor(e) {
    super("Relay Error invoking the Edge Function", "FunctionsRelayError", e);
  }
}
class Qn extends En {
  constructor(e) {
    super("Edge Function returned a non-2xx status code", "FunctionsHttpError", e);
  }
}
var Qt;
(function(i) {
  i.Any = "any", i.ApNortheast1 = "ap-northeast-1", i.ApNortheast2 = "ap-northeast-2", i.ApSouth1 = "ap-south-1", i.ApSoutheast1 = "ap-southeast-1", i.ApSoutheast2 = "ap-southeast-2", i.CaCentral1 = "ca-central-1", i.EuCentral1 = "eu-central-1", i.EuWest1 = "eu-west-1", i.EuWest2 = "eu-west-2", i.EuWest3 = "eu-west-3", i.SaEast1 = "sa-east-1", i.UsEast1 = "us-east-1", i.UsWest1 = "us-west-1", i.UsWest2 = "us-west-2";
})(Qt || (Qt = {}));
var qi = function(i, e, t, n) {
  function s(r) {
    return r instanceof t ? r : new t(function(o) {
      o(r);
    });
  }
  return new (t || (t = Promise))(function(r, o) {
    function a(u) {
      try {
        l(n.next(u));
      } catch (d) {
        o(d);
      }
    }
    function c(u) {
      try {
        l(n.throw(u));
      } catch (d) {
        o(d);
      }
    }
    function l(u) {
      u.done ? r(u.value) : s(u.value).then(a, c);
    }
    l((n = n.apply(i, e || [])).next());
  });
};
class Ki {
  constructor(e, { headers: t = {}, customFetch: n, region: s = Qt.Any } = {}) {
    this.url = e, this.headers = t, this.region = s, this.fetch = Bi(n);
  }
  /**
   * Updates the authorization header
   * @param token - the new jwt token sent in the authorisation header
   */
  setAuth(e) {
    this.headers.Authorization = `Bearer ${e}`;
  }
  /**
   * Invokes a function
   * @param functionName - The name of the Function to invoke.
   * @param options - Options for invoking the Function.
   */
  invoke(e, t = {}) {
    var n;
    return qi(this, void 0, void 0, function* () {
      try {
        const { headers: s, method: r, body: o } = t;
        let a = {}, { region: c } = t;
        c || (c = this.region);
        const l = new URL(`${this.url}/${e}`);
        c && c !== "any" && (a["x-region"] = c, l.searchParams.set("forceFunctionRegion", c));
        let u;
        o && (s && !Object.prototype.hasOwnProperty.call(s, "Content-Type") || !s) && (typeof Blob < "u" && o instanceof Blob || o instanceof ArrayBuffer ? (a["Content-Type"] = "application/octet-stream", u = o) : typeof o == "string" ? (a["Content-Type"] = "text/plain", u = o) : typeof FormData < "u" && o instanceof FormData ? u = o : (a["Content-Type"] = "application/json", u = JSON.stringify(o)));
        const d = yield this.fetch(l.toString(), {
          method: r || "POST",
          // headers priority is (high to low):
          // 1. invoke-level headers
          // 2. client-level headers
          // 3. default Content-Type header
          headers: Object.assign(Object.assign(Object.assign({}, a), this.headers), s),
          body: u
        }).catch((v) => {
          throw new zi(v);
        }), f = d.headers.get("x-relay-error");
        if (f && f === "true")
          throw new Xn(d);
        if (!d.ok)
          throw new Qn(d);
        let p = ((n = d.headers.get("Content-Type")) !== null && n !== void 0 ? n : "text/plain").split(";")[0].trim(), g;
        return p === "application/json" ? g = yield d.json() : p === "application/octet-stream" ? g = yield d.blob() : p === "text/event-stream" ? g = d : p === "multipart/form-data" ? g = yield d.formData() : g = yield d.text(), { data: g, error: null, response: d };
      } catch (s) {
        return {
          data: null,
          error: s,
          response: s instanceof Qn || s instanceof Xn ? s.context : void 0
        };
      }
    });
  }
}
var V = typeof globalThis < "u" ? globalThis : typeof window < "u" ? window : typeof global < "u" ? global : typeof self < "u" ? self : {};
function Hi(i) {
  if (i.__esModule) return i;
  var e = i.default;
  if (typeof e == "function") {
    var t = function n() {
      return this instanceof n ? Reflect.construct(e, arguments, this.constructor) : e.apply(this, arguments);
    };
    t.prototype = e.prototype;
  } else t = {};
  return Object.defineProperty(t, "__esModule", { value: !0 }), Object.keys(i).forEach(function(n) {
    var s = Object.getOwnPropertyDescriptor(i, n);
    Object.defineProperty(t, n, s.get ? s : {
      enumerable: !0,
      get: function() {
        return i[n];
      }
    });
  }), t;
}
var K = {}, Cn = {}, It = {}, rt = {}, At = {}, Pt = {}, Wi = function() {
  if (typeof self < "u")
    return self;
  if (typeof window < "u")
    return window;
  if (typeof global < "u")
    return global;
  throw new Error("unable to locate global object");
}, Be = Wi();
const Vi = Be.fetch, Ds = Be.fetch.bind(Be), js = Be.Headers, Gi = Be.Request, Ji = Be.Response, Ke = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  Headers: js,
  Request: Gi,
  Response: Ji,
  default: Ds,
  fetch: Vi
}, Symbol.toStringTag, { value: "Module" })), Yi = /* @__PURE__ */ Hi(Ke);
var Ot = {};
Object.defineProperty(Ot, "__esModule", { value: !0 });
let Xi = class extends Error {
  constructor(e) {
    super(e.message), this.name = "PostgrestError", this.details = e.details, this.hint = e.hint, this.code = e.code;
  }
};
Ot.default = Xi;
var $s = V && V.__importDefault || function(i) {
  return i && i.__esModule ? i : { default: i };
};
Object.defineProperty(Pt, "__esModule", { value: !0 });
const Qi = $s(Yi), Zi = $s(Ot);
let er = class {
  constructor(e) {
    this.shouldThrowOnError = !1, this.method = e.method, this.url = e.url, this.headers = e.headers, this.schema = e.schema, this.body = e.body, this.shouldThrowOnError = e.shouldThrowOnError, this.signal = e.signal, this.isMaybeSingle = e.isMaybeSingle, e.fetch ? this.fetch = e.fetch : typeof fetch > "u" ? this.fetch = Qi.default : this.fetch = fetch;
  }
  /**
   * If there's an error with the query, throwOnError will reject the promise by
   * throwing the error instead of returning it as part of a successful response.
   *
   * {@link https://github.com/supabase/supabase-js/issues/92}
   */
  throwOnError() {
    return this.shouldThrowOnError = !0, this;
  }
  /**
   * Set an HTTP header for the request.
   */
  setHeader(e, t) {
    return this.headers = Object.assign({}, this.headers), this.headers[e] = t, this;
  }
  then(e, t) {
    this.schema === void 0 || (["GET", "HEAD"].includes(this.method) ? this.headers["Accept-Profile"] = this.schema : this.headers["Content-Profile"] = this.schema), this.method !== "GET" && this.method !== "HEAD" && (this.headers["Content-Type"] = "application/json");
    const n = this.fetch;
    let s = n(this.url.toString(), {
      method: this.method,
      headers: this.headers,
      body: JSON.stringify(this.body),
      signal: this.signal
    }).then(async (r) => {
      var o, a, c;
      let l = null, u = null, d = null, f = r.status, p = r.statusText;
      if (r.ok) {
        if (this.method !== "HEAD") {
          const S = await r.text();
          S === "" || (this.headers.Accept === "text/csv" || this.headers.Accept && this.headers.Accept.includes("application/vnd.pgrst.plan+text") ? u = S : u = JSON.parse(S));
        }
        const v = (o = this.headers.Prefer) === null || o === void 0 ? void 0 : o.match(/count=(exact|planned|estimated)/), m = (a = r.headers.get("content-range")) === null || a === void 0 ? void 0 : a.split("/");
        v && m && m.length > 1 && (d = parseInt(m[1])), this.isMaybeSingle && this.method === "GET" && Array.isArray(u) && (u.length > 1 ? (l = {
          // https://github.com/PostgREST/postgrest/blob/a867d79c42419af16c18c3fb019eba8df992626f/src/PostgREST/Error.hs#L553
          code: "PGRST116",
          details: `Results contain ${u.length} rows, application/vnd.pgrst.object+json requires 1 row`,
          hint: null,
          message: "JSON object requested, multiple (or no) rows returned"
        }, u = null, d = null, f = 406, p = "Not Acceptable") : u.length === 1 ? u = u[0] : u = null);
      } else {
        const v = await r.text();
        try {
          l = JSON.parse(v), Array.isArray(l) && r.status === 404 && (u = [], l = null, f = 200, p = "OK");
        } catch {
          r.status === 404 && v === "" ? (f = 204, p = "No Content") : l = {
            message: v
          };
        }
        if (l && this.isMaybeSingle && (!((c = l == null ? void 0 : l.details) === null || c === void 0) && c.includes("0 rows")) && (l = null, f = 200, p = "OK"), l && this.shouldThrowOnError)
          throw new Zi.default(l);
      }
      return {
        error: l,
        data: u,
        count: d,
        status: f,
        statusText: p
      };
    });
    return this.shouldThrowOnError || (s = s.catch((r) => {
      var o, a, c;
      return {
        error: {
          message: `${(o = r == null ? void 0 : r.name) !== null && o !== void 0 ? o : "FetchError"}: ${r == null ? void 0 : r.message}`,
          details: `${(a = r == null ? void 0 : r.stack) !== null && a !== void 0 ? a : ""}`,
          hint: "",
          code: `${(c = r == null ? void 0 : r.code) !== null && c !== void 0 ? c : ""}`
        },
        data: null,
        count: null,
        status: 0,
        statusText: ""
      };
    })), s.then(e, t);
  }
  /**
   * Override the type of the returned `data`.
   *
   * @typeParam NewResult - The new result type to override with
   * @deprecated Use overrideTypes<yourType, { merge: false }>() method at the end of your call chain instead
   */
  returns() {
    return this;
  }
  /**
   * Override the type of the returned `data` field in the response.
   *
   * @typeParam NewResult - The new type to cast the response data to
   * @typeParam Options - Optional type configuration (defaults to { merge: true })
   * @typeParam Options.merge - When true, merges the new type with existing return type. When false, replaces the existing types entirely (defaults to true)
   * @example
   * ```typescript
   * // Merge with existing types (default behavior)
   * const query = supabase
   *   .from('users')
   *   .select()
   *   .overrideTypes<{ custom_field: string }>()
   *
   * // Replace existing types completely
   * const replaceQuery = supabase
   *   .from('users')
   *   .select()
   *   .overrideTypes<{ id: number; name: string }, { merge: false }>()
   * ```
   * @returns A PostgrestBuilder instance with the new type
   */
  overrideTypes() {
    return this;
  }
};
Pt.default = er;
var tr = V && V.__importDefault || function(i) {
  return i && i.__esModule ? i : { default: i };
};
Object.defineProperty(At, "__esModule", { value: !0 });
const nr = tr(Pt);
let sr = class extends nr.default {
  /**
   * Perform a SELECT on the query result.
   *
   * By default, `.insert()`, `.update()`, `.upsert()`, and `.delete()` do not
   * return modified rows. By calling this method, modified rows are returned in
   * `data`.
   *
   * @param columns - The columns to retrieve, separated by commas
   */
  select(e) {
    let t = !1;
    const n = (e ?? "*").split("").map((s) => /\s/.test(s) && !t ? "" : (s === '"' && (t = !t), s)).join("");
    return this.url.searchParams.set("select", n), this.headers.Prefer && (this.headers.Prefer += ","), this.headers.Prefer += "return=representation", this;
  }
  /**
   * Order the query result by `column`.
   *
   * You can call this method multiple times to order by multiple columns.
   *
   * You can order referenced tables, but it only affects the ordering of the
   * parent table if you use `!inner` in the query.
   *
   * @param column - The column to order by
   * @param options - Named parameters
   * @param options.ascending - If `true`, the result will be in ascending order
   * @param options.nullsFirst - If `true`, `null`s appear first. If `false`,
   * `null`s appear last.
   * @param options.referencedTable - Set this to order a referenced table by
   * its columns
   * @param options.foreignTable - Deprecated, use `options.referencedTable`
   * instead
   */
  order(e, { ascending: t = !0, nullsFirst: n, foreignTable: s, referencedTable: r = s } = {}) {
    const o = r ? `${r}.order` : "order", a = this.url.searchParams.get(o);
    return this.url.searchParams.set(o, `${a ? `${a},` : ""}${e}.${t ? "asc" : "desc"}${n === void 0 ? "" : n ? ".nullsfirst" : ".nullslast"}`), this;
  }
  /**
   * Limit the query result by `count`.
   *
   * @param count - The maximum number of rows to return
   * @param options - Named parameters
   * @param options.referencedTable - Set this to limit rows of referenced
   * tables instead of the parent table
   * @param options.foreignTable - Deprecated, use `options.referencedTable`
   * instead
   */
  limit(e, { foreignTable: t, referencedTable: n = t } = {}) {
    const s = typeof n > "u" ? "limit" : `${n}.limit`;
    return this.url.searchParams.set(s, `${e}`), this;
  }
  /**
   * Limit the query result by starting at an offset `from` and ending at the offset `to`.
   * Only records within this range are returned.
   * This respects the query order and if there is no order clause the range could behave unexpectedly.
   * The `from` and `to` values are 0-based and inclusive: `range(1, 3)` will include the second, third
   * and fourth rows of the query.
   *
   * @param from - The starting index from which to limit the result
   * @param to - The last index to which to limit the result
   * @param options - Named parameters
   * @param options.referencedTable - Set this to limit rows of referenced
   * tables instead of the parent table
   * @param options.foreignTable - Deprecated, use `options.referencedTable`
   * instead
   */
  range(e, t, { foreignTable: n, referencedTable: s = n } = {}) {
    const r = typeof s > "u" ? "offset" : `${s}.offset`, o = typeof s > "u" ? "limit" : `${s}.limit`;
    return this.url.searchParams.set(r, `${e}`), this.url.searchParams.set(o, `${t - e + 1}`), this;
  }
  /**
   * Set the AbortSignal for the fetch request.
   *
   * @param signal - The AbortSignal to use for the fetch request
   */
  abortSignal(e) {
    return this.signal = e, this;
  }
  /**
   * Return `data` as a single object instead of an array of objects.
   *
   * Query result must be one row (e.g. using `.limit(1)`), otherwise this
   * returns an error.
   */
  single() {
    return this.headers.Accept = "application/vnd.pgrst.object+json", this;
  }
  /**
   * Return `data` as a single object instead of an array of objects.
   *
   * Query result must be zero or one row (e.g. using `.limit(1)`), otherwise
   * this returns an error.
   */
  maybeSingle() {
    return this.method === "GET" ? this.headers.Accept = "application/json" : this.headers.Accept = "application/vnd.pgrst.object+json", this.isMaybeSingle = !0, this;
  }
  /**
   * Return `data` as a string in CSV format.
   */
  csv() {
    return this.headers.Accept = "text/csv", this;
  }
  /**
   * Return `data` as an object in [GeoJSON](https://geojson.org) format.
   */
  geojson() {
    return this.headers.Accept = "application/geo+json", this;
  }
  /**
   * Return `data` as the EXPLAIN plan for the query.
   *
   * You need to enable the
   * [db_plan_enabled](https://supabase.com/docs/guides/database/debugging-performance#enabling-explain)
   * setting before using this method.
   *
   * @param options - Named parameters
   *
   * @param options.analyze - If `true`, the query will be executed and the
   * actual run time will be returned
   *
   * @param options.verbose - If `true`, the query identifier will be returned
   * and `data` will include the output columns of the query
   *
   * @param options.settings - If `true`, include information on configuration
   * parameters that affect query planning
   *
   * @param options.buffers - If `true`, include information on buffer usage
   *
   * @param options.wal - If `true`, include information on WAL record generation
   *
   * @param options.format - The format of the output, can be `"text"` (default)
   * or `"json"`
   */
  explain({ analyze: e = !1, verbose: t = !1, settings: n = !1, buffers: s = !1, wal: r = !1, format: o = "text" } = {}) {
    var a;
    const c = [
      e ? "analyze" : null,
      t ? "verbose" : null,
      n ? "settings" : null,
      s ? "buffers" : null,
      r ? "wal" : null
    ].filter(Boolean).join("|"), l = (a = this.headers.Accept) !== null && a !== void 0 ? a : "application/json";
    return this.headers.Accept = `application/vnd.pgrst.plan+${o}; for="${l}"; options=${c};`, o === "json" ? this : this;
  }
  /**
   * Rollback the query.
   *
   * `data` will still be returned, but the query is not committed.
   */
  rollback() {
    var e;
    return ((e = this.headers.Prefer) !== null && e !== void 0 ? e : "").trim().length > 0 ? this.headers.Prefer += ",tx=rollback" : this.headers.Prefer = "tx=rollback", this;
  }
  /**
   * Override the type of the returned `data`.
   *
   * @typeParam NewResult - The new result type to override with
   * @deprecated Use overrideTypes<yourType, { merge: false }>() method at the end of your call chain instead
   */
  returns() {
    return this;
  }
};
At.default = sr;
var ir = V && V.__importDefault || function(i) {
  return i && i.__esModule ? i : { default: i };
};
Object.defineProperty(rt, "__esModule", { value: !0 });
const rr = ir(At);
let or = class extends rr.default {
  /**
   * Match only rows where `column` is equal to `value`.
   *
   * To check if the value of `column` is NULL, you should use `.is()` instead.
   *
   * @param column - The column to filter on
   * @param value - The value to filter with
   */
  eq(e, t) {
    return this.url.searchParams.append(e, `eq.${t}`), this;
  }
  /**
   * Match only rows where `column` is not equal to `value`.
   *
   * @param column - The column to filter on
   * @param value - The value to filter with
   */
  neq(e, t) {
    return this.url.searchParams.append(e, `neq.${t}`), this;
  }
  /**
   * Match only rows where `column` is greater than `value`.
   *
   * @param column - The column to filter on
   * @param value - The value to filter with
   */
  gt(e, t) {
    return this.url.searchParams.append(e, `gt.${t}`), this;
  }
  /**
   * Match only rows where `column` is greater than or equal to `value`.
   *
   * @param column - The column to filter on
   * @param value - The value to filter with
   */
  gte(e, t) {
    return this.url.searchParams.append(e, `gte.${t}`), this;
  }
  /**
   * Match only rows where `column` is less than `value`.
   *
   * @param column - The column to filter on
   * @param value - The value to filter with
   */
  lt(e, t) {
    return this.url.searchParams.append(e, `lt.${t}`), this;
  }
  /**
   * Match only rows where `column` is less than or equal to `value`.
   *
   * @param column - The column to filter on
   * @param value - The value to filter with
   */
  lte(e, t) {
    return this.url.searchParams.append(e, `lte.${t}`), this;
  }
  /**
   * Match only rows where `column` matches `pattern` case-sensitively.
   *
   * @param column - The column to filter on
   * @param pattern - The pattern to match with
   */
  like(e, t) {
    return this.url.searchParams.append(e, `like.${t}`), this;
  }
  /**
   * Match only rows where `column` matches all of `patterns` case-sensitively.
   *
   * @param column - The column to filter on
   * @param patterns - The patterns to match with
   */
  likeAllOf(e, t) {
    return this.url.searchParams.append(e, `like(all).{${t.join(",")}}`), this;
  }
  /**
   * Match only rows where `column` matches any of `patterns` case-sensitively.
   *
   * @param column - The column to filter on
   * @param patterns - The patterns to match with
   */
  likeAnyOf(e, t) {
    return this.url.searchParams.append(e, `like(any).{${t.join(",")}}`), this;
  }
  /**
   * Match only rows where `column` matches `pattern` case-insensitively.
   *
   * @param column - The column to filter on
   * @param pattern - The pattern to match with
   */
  ilike(e, t) {
    return this.url.searchParams.append(e, `ilike.${t}`), this;
  }
  /**
   * Match only rows where `column` matches all of `patterns` case-insensitively.
   *
   * @param column - The column to filter on
   * @param patterns - The patterns to match with
   */
  ilikeAllOf(e, t) {
    return this.url.searchParams.append(e, `ilike(all).{${t.join(",")}}`), this;
  }
  /**
   * Match only rows where `column` matches any of `patterns` case-insensitively.
   *
   * @param column - The column to filter on
   * @param patterns - The patterns to match with
   */
  ilikeAnyOf(e, t) {
    return this.url.searchParams.append(e, `ilike(any).{${t.join(",")}}`), this;
  }
  /**
   * Match only rows where `column` IS `value`.
   *
   * For non-boolean columns, this is only relevant for checking if the value of
   * `column` is NULL by setting `value` to `null`.
   *
   * For boolean columns, you can also set `value` to `true` or `false` and it
   * will behave the same way as `.eq()`.
   *
   * @param column - The column to filter on
   * @param value - The value to filter with
   */
  is(e, t) {
    return this.url.searchParams.append(e, `is.${t}`), this;
  }
  /**
   * Match only rows where `column` is included in the `values` array.
   *
   * @param column - The column to filter on
   * @param values - The values array to filter with
   */
  in(e, t) {
    const n = Array.from(new Set(t)).map((s) => typeof s == "string" && new RegExp("[,()]").test(s) ? `"${s}"` : `${s}`).join(",");
    return this.url.searchParams.append(e, `in.(${n})`), this;
  }
  /**
   * Only relevant for jsonb, array, and range columns. Match only rows where
   * `column` contains every element appearing in `value`.
   *
   * @param column - The jsonb, array, or range column to filter on
   * @param value - The jsonb, array, or range value to filter with
   */
  contains(e, t) {
    return typeof t == "string" ? this.url.searchParams.append(e, `cs.${t}`) : Array.isArray(t) ? this.url.searchParams.append(e, `cs.{${t.join(",")}}`) : this.url.searchParams.append(e, `cs.${JSON.stringify(t)}`), this;
  }
  /**
   * Only relevant for jsonb, array, and range columns. Match only rows where
   * every element appearing in `column` is contained by `value`.
   *
   * @param column - The jsonb, array, or range column to filter on
   * @param value - The jsonb, array, or range value to filter with
   */
  containedBy(e, t) {
    return typeof t == "string" ? this.url.searchParams.append(e, `cd.${t}`) : Array.isArray(t) ? this.url.searchParams.append(e, `cd.{${t.join(",")}}`) : this.url.searchParams.append(e, `cd.${JSON.stringify(t)}`), this;
  }
  /**
   * Only relevant for range columns. Match only rows where every element in
   * `column` is greater than any element in `range`.
   *
   * @param column - The range column to filter on
   * @param range - The range to filter with
   */
  rangeGt(e, t) {
    return this.url.searchParams.append(e, `sr.${t}`), this;
  }
  /**
   * Only relevant for range columns. Match only rows where every element in
   * `column` is either contained in `range` or greater than any element in
   * `range`.
   *
   * @param column - The range column to filter on
   * @param range - The range to filter with
   */
  rangeGte(e, t) {
    return this.url.searchParams.append(e, `nxl.${t}`), this;
  }
  /**
   * Only relevant for range columns. Match only rows where every element in
   * `column` is less than any element in `range`.
   *
   * @param column - The range column to filter on
   * @param range - The range to filter with
   */
  rangeLt(e, t) {
    return this.url.searchParams.append(e, `sl.${t}`), this;
  }
  /**
   * Only relevant for range columns. Match only rows where every element in
   * `column` is either contained in `range` or less than any element in
   * `range`.
   *
   * @param column - The range column to filter on
   * @param range - The range to filter with
   */
  rangeLte(e, t) {
    return this.url.searchParams.append(e, `nxr.${t}`), this;
  }
  /**
   * Only relevant for range columns. Match only rows where `column` is
   * mutually exclusive to `range` and there can be no element between the two
   * ranges.
   *
   * @param column - The range column to filter on
   * @param range - The range to filter with
   */
  rangeAdjacent(e, t) {
    return this.url.searchParams.append(e, `adj.${t}`), this;
  }
  /**
   * Only relevant for array and range columns. Match only rows where
   * `column` and `value` have an element in common.
   *
   * @param column - The array or range column to filter on
   * @param value - The array or range value to filter with
   */
  overlaps(e, t) {
    return typeof t == "string" ? this.url.searchParams.append(e, `ov.${t}`) : this.url.searchParams.append(e, `ov.{${t.join(",")}}`), this;
  }
  /**
   * Only relevant for text and tsvector columns. Match only rows where
   * `column` matches the query string in `query`.
   *
   * @param column - The text or tsvector column to filter on
   * @param query - The query text to match with
   * @param options - Named parameters
   * @param options.config - The text search configuration to use
   * @param options.type - Change how the `query` text is interpreted
   */
  textSearch(e, t, { config: n, type: s } = {}) {
    let r = "";
    s === "plain" ? r = "pl" : s === "phrase" ? r = "ph" : s === "websearch" && (r = "w");
    const o = n === void 0 ? "" : `(${n})`;
    return this.url.searchParams.append(e, `${r}fts${o}.${t}`), this;
  }
  /**
   * Match only rows where each column in `query` keys is equal to its
   * associated value. Shorthand for multiple `.eq()`s.
   *
   * @param query - The object to filter with, with column names as keys mapped
   * to their filter values
   */
  match(e) {
    return Object.entries(e).forEach(([t, n]) => {
      this.url.searchParams.append(t, `eq.${n}`);
    }), this;
  }
  /**
   * Match only rows which doesn't satisfy the filter.
   *
   * Unlike most filters, `opearator` and `value` are used as-is and need to
   * follow [PostgREST
   * syntax](https://postgrest.org/en/stable/api.html#operators). You also need
   * to make sure they are properly sanitized.
   *
   * @param column - The column to filter on
   * @param operator - The operator to be negated to filter with, following
   * PostgREST syntax
   * @param value - The value to filter with, following PostgREST syntax
   */
  not(e, t, n) {
    return this.url.searchParams.append(e, `not.${t}.${n}`), this;
  }
  /**
   * Match only rows which satisfy at least one of the filters.
   *
   * Unlike most filters, `filters` is used as-is and needs to follow [PostgREST
   * syntax](https://postgrest.org/en/stable/api.html#operators). You also need
   * to make sure it's properly sanitized.
   *
   * It's currently not possible to do an `.or()` filter across multiple tables.
   *
   * @param filters - The filters to use, following PostgREST syntax
   * @param options - Named parameters
   * @param options.referencedTable - Set this to filter on referenced tables
   * instead of the parent table
   * @param options.foreignTable - Deprecated, use `referencedTable` instead
   */
  or(e, { foreignTable: t, referencedTable: n = t } = {}) {
    const s = n ? `${n}.or` : "or";
    return this.url.searchParams.append(s, `(${e})`), this;
  }
  /**
   * Match only rows which satisfy the filter. This is an escape hatch - you
   * should use the specific filter methods wherever possible.
   *
   * Unlike most filters, `opearator` and `value` are used as-is and need to
   * follow [PostgREST
   * syntax](https://postgrest.org/en/stable/api.html#operators). You also need
   * to make sure they are properly sanitized.
   *
   * @param column - The column to filter on
   * @param operator - The operator to filter with, following PostgREST syntax
   * @param value - The value to filter with, following PostgREST syntax
   */
  filter(e, t, n) {
    return this.url.searchParams.append(e, `${t}.${n}`), this;
  }
};
rt.default = or;
var ar = V && V.__importDefault || function(i) {
  return i && i.__esModule ? i : { default: i };
};
Object.defineProperty(It, "__esModule", { value: !0 });
const Ge = ar(rt);
let cr = class {
  constructor(e, { headers: t = {}, schema: n, fetch: s }) {
    this.url = e, this.headers = t, this.schema = n, this.fetch = s;
  }
  /**
   * Perform a SELECT query on the table or view.
   *
   * @param columns - The columns to retrieve, separated by commas. Columns can be renamed when returned with `customName:columnName`
   *
   * @param options - Named parameters
   *
   * @param options.head - When set to `true`, `data` will not be returned.
   * Useful if you only need the count.
   *
   * @param options.count - Count algorithm to use to count rows in the table or view.
   *
   * `"exact"`: Exact but slow count algorithm. Performs a `COUNT(*)` under the
   * hood.
   *
   * `"planned"`: Approximated but fast count algorithm. Uses the Postgres
   * statistics under the hood.
   *
   * `"estimated"`: Uses exact count for low numbers and planned count for high
   * numbers.
   */
  select(e, { head: t = !1, count: n } = {}) {
    const s = t ? "HEAD" : "GET";
    let r = !1;
    const o = (e ?? "*").split("").map((a) => /\s/.test(a) && !r ? "" : (a === '"' && (r = !r), a)).join("");
    return this.url.searchParams.set("select", o), n && (this.headers.Prefer = `count=${n}`), new Ge.default({
      method: s,
      url: this.url,
      headers: this.headers,
      schema: this.schema,
      fetch: this.fetch,
      allowEmpty: !1
    });
  }
  /**
   * Perform an INSERT into the table or view.
   *
   * By default, inserted rows are not returned. To return it, chain the call
   * with `.select()`.
   *
   * @param values - The values to insert. Pass an object to insert a single row
   * or an array to insert multiple rows.
   *
   * @param options - Named parameters
   *
   * @param options.count - Count algorithm to use to count inserted rows.
   *
   * `"exact"`: Exact but slow count algorithm. Performs a `COUNT(*)` under the
   * hood.
   *
   * `"planned"`: Approximated but fast count algorithm. Uses the Postgres
   * statistics under the hood.
   *
   * `"estimated"`: Uses exact count for low numbers and planned count for high
   * numbers.
   *
   * @param options.defaultToNull - Make missing fields default to `null`.
   * Otherwise, use the default value for the column. Only applies for bulk
   * inserts.
   */
  insert(e, { count: t, defaultToNull: n = !0 } = {}) {
    const s = "POST", r = [];
    if (this.headers.Prefer && r.push(this.headers.Prefer), t && r.push(`count=${t}`), n || r.push("missing=default"), this.headers.Prefer = r.join(","), Array.isArray(e)) {
      const o = e.reduce((a, c) => a.concat(Object.keys(c)), []);
      if (o.length > 0) {
        const a = [...new Set(o)].map((c) => `"${c}"`);
        this.url.searchParams.set("columns", a.join(","));
      }
    }
    return new Ge.default({
      method: s,
      url: this.url,
      headers: this.headers,
      schema: this.schema,
      body: e,
      fetch: this.fetch,
      allowEmpty: !1
    });
  }
  /**
   * Perform an UPSERT on the table or view. Depending on the column(s) passed
   * to `onConflict`, `.upsert()` allows you to perform the equivalent of
   * `.insert()` if a row with the corresponding `onConflict` columns doesn't
   * exist, or if it does exist, perform an alternative action depending on
   * `ignoreDuplicates`.
   *
   * By default, upserted rows are not returned. To return it, chain the call
   * with `.select()`.
   *
   * @param values - The values to upsert with. Pass an object to upsert a
   * single row or an array to upsert multiple rows.
   *
   * @param options - Named parameters
   *
   * @param options.onConflict - Comma-separated UNIQUE column(s) to specify how
   * duplicate rows are determined. Two rows are duplicates if all the
   * `onConflict` columns are equal.
   *
   * @param options.ignoreDuplicates - If `true`, duplicate rows are ignored. If
   * `false`, duplicate rows are merged with existing rows.
   *
   * @param options.count - Count algorithm to use to count upserted rows.
   *
   * `"exact"`: Exact but slow count algorithm. Performs a `COUNT(*)` under the
   * hood.
   *
   * `"planned"`: Approximated but fast count algorithm. Uses the Postgres
   * statistics under the hood.
   *
   * `"estimated"`: Uses exact count for low numbers and planned count for high
   * numbers.
   *
   * @param options.defaultToNull - Make missing fields default to `null`.
   * Otherwise, use the default value for the column. This only applies when
   * inserting new rows, not when merging with existing rows under
   * `ignoreDuplicates: false`. This also only applies when doing bulk upserts.
   */
  upsert(e, { onConflict: t, ignoreDuplicates: n = !1, count: s, defaultToNull: r = !0 } = {}) {
    const o = "POST", a = [`resolution=${n ? "ignore" : "merge"}-duplicates`];
    if (t !== void 0 && this.url.searchParams.set("on_conflict", t), this.headers.Prefer && a.push(this.headers.Prefer), s && a.push(`count=${s}`), r || a.push("missing=default"), this.headers.Prefer = a.join(","), Array.isArray(e)) {
      const c = e.reduce((l, u) => l.concat(Object.keys(u)), []);
      if (c.length > 0) {
        const l = [...new Set(c)].map((u) => `"${u}"`);
        this.url.searchParams.set("columns", l.join(","));
      }
    }
    return new Ge.default({
      method: o,
      url: this.url,
      headers: this.headers,
      schema: this.schema,
      body: e,
      fetch: this.fetch,
      allowEmpty: !1
    });
  }
  /**
   * Perform an UPDATE on the table or view.
   *
   * By default, updated rows are not returned. To return it, chain the call
   * with `.select()` after filters.
   *
   * @param values - The values to update with
   *
   * @param options - Named parameters
   *
   * @param options.count - Count algorithm to use to count updated rows.
   *
   * `"exact"`: Exact but slow count algorithm. Performs a `COUNT(*)` under the
   * hood.
   *
   * `"planned"`: Approximated but fast count algorithm. Uses the Postgres
   * statistics under the hood.
   *
   * `"estimated"`: Uses exact count for low numbers and planned count for high
   * numbers.
   */
  update(e, { count: t } = {}) {
    const n = "PATCH", s = [];
    return this.headers.Prefer && s.push(this.headers.Prefer), t && s.push(`count=${t}`), this.headers.Prefer = s.join(","), new Ge.default({
      method: n,
      url: this.url,
      headers: this.headers,
      schema: this.schema,
      body: e,
      fetch: this.fetch,
      allowEmpty: !1
    });
  }
  /**
   * Perform a DELETE on the table or view.
   *
   * By default, deleted rows are not returned. To return it, chain the call
   * with `.select()` after filters.
   *
   * @param options - Named parameters
   *
   * @param options.count - Count algorithm to use to count deleted rows.
   *
   * `"exact"`: Exact but slow count algorithm. Performs a `COUNT(*)` under the
   * hood.
   *
   * `"planned"`: Approximated but fast count algorithm. Uses the Postgres
   * statistics under the hood.
   *
   * `"estimated"`: Uses exact count for low numbers and planned count for high
   * numbers.
   */
  delete({ count: e } = {}) {
    const t = "DELETE", n = [];
    return e && n.push(`count=${e}`), this.headers.Prefer && n.unshift(this.headers.Prefer), this.headers.Prefer = n.join(","), new Ge.default({
      method: t,
      url: this.url,
      headers: this.headers,
      schema: this.schema,
      fetch: this.fetch,
      allowEmpty: !1
    });
  }
};
It.default = cr;
var Rt = {}, Lt = {};
Object.defineProperty(Lt, "__esModule", { value: !0 });
Lt.version = void 0;
Lt.version = "0.0.0-automated";
Object.defineProperty(Rt, "__esModule", { value: !0 });
Rt.DEFAULT_HEADERS = void 0;
const lr = Lt;
Rt.DEFAULT_HEADERS = { "X-Client-Info": `postgrest-js/${lr.version}` };
var Ns = V && V.__importDefault || function(i) {
  return i && i.__esModule ? i : { default: i };
};
Object.defineProperty(Cn, "__esModule", { value: !0 });
const ur = Ns(It), dr = Ns(rt), hr = Rt;
let fr = class Us {
  // TODO: Add back shouldThrowOnError once we figure out the typings
  /**
   * Creates a PostgREST client.
   *
   * @param url - URL of the PostgREST endpoint
   * @param options - Named parameters
   * @param options.headers - Custom headers
   * @param options.schema - Postgres schema to switch to
   * @param options.fetch - Custom fetch
   */
  constructor(e, { headers: t = {}, schema: n, fetch: s } = {}) {
    this.url = e, this.headers = Object.assign(Object.assign({}, hr.DEFAULT_HEADERS), t), this.schemaName = n, this.fetch = s;
  }
  /**
   * Perform a query on a table or a view.
   *
   * @param relation - The table or view name to query
   */
  from(e) {
    const t = new URL(`${this.url}/${e}`);
    return new ur.default(t, {
      headers: Object.assign({}, this.headers),
      schema: this.schemaName,
      fetch: this.fetch
    });
  }
  /**
   * Select a schema to query or perform an function (rpc) call.
   *
   * The schema needs to be on the list of exposed schemas inside Supabase.
   *
   * @param schema - The schema to query
   */
  schema(e) {
    return new Us(this.url, {
      headers: this.headers,
      schema: e,
      fetch: this.fetch
    });
  }
  /**
   * Perform a function call.
   *
   * @param fn - The function name to call
   * @param args - The arguments to pass to the function call
   * @param options - Named parameters
   * @param options.head - When set to `true`, `data` will not be returned.
   * Useful if you only need the count.
   * @param options.get - When set to `true`, the function will be called with
   * read-only access mode.
   * @param options.count - Count algorithm to use to count rows returned by the
   * function. Only applicable for [set-returning
   * functions](https://www.postgresql.org/docs/current/functions-srf.html).
   *
   * `"exact"`: Exact but slow count algorithm. Performs a `COUNT(*)` under the
   * hood.
   *
   * `"planned"`: Approximated but fast count algorithm. Uses the Postgres
   * statistics under the hood.
   *
   * `"estimated"`: Uses exact count for low numbers and planned count for high
   * numbers.
   */
  rpc(e, t = {}, { head: n = !1, get: s = !1, count: r } = {}) {
    let o;
    const a = new URL(`${this.url}/rpc/${e}`);
    let c;
    n || s ? (o = n ? "HEAD" : "GET", Object.entries(t).filter(([u, d]) => d !== void 0).map(([u, d]) => [u, Array.isArray(d) ? `{${d.join(",")}}` : `${d}`]).forEach(([u, d]) => {
      a.searchParams.append(u, d);
    })) : (o = "POST", c = t);
    const l = Object.assign({}, this.headers);
    return r && (l.Prefer = `count=${r}`), new dr.default({
      method: o,
      url: a,
      headers: l,
      schema: this.schemaName,
      body: c,
      fetch: this.fetch,
      allowEmpty: !1
    });
  }
};
Cn.default = fr;
var He = V && V.__importDefault || function(i) {
  return i && i.__esModule ? i : { default: i };
};
Object.defineProperty(K, "__esModule", { value: !0 });
K.PostgrestError = K.PostgrestBuilder = K.PostgrestTransformBuilder = K.PostgrestFilterBuilder = K.PostgrestQueryBuilder = K.PostgrestClient = void 0;
const Fs = He(Cn);
K.PostgrestClient = Fs.default;
const Ms = He(It);
K.PostgrestQueryBuilder = Ms.default;
const Bs = He(rt);
K.PostgrestFilterBuilder = Bs.default;
const zs = He(At);
K.PostgrestTransformBuilder = zs.default;
const qs = He(Pt);
K.PostgrestBuilder = qs.default;
const Ks = He(Ot);
K.PostgrestError = Ks.default;
var pr = K.default = {
  PostgrestClient: Fs.default,
  PostgrestQueryBuilder: Ms.default,
  PostgrestFilterBuilder: Bs.default,
  PostgrestTransformBuilder: zs.default,
  PostgrestBuilder: qs.default,
  PostgrestError: Ks.default
};
const {
  PostgrestClient: gr,
  PostgrestQueryBuilder: Ic,
  PostgrestFilterBuilder: Ac,
  PostgrestTransformBuilder: Pc,
  PostgrestBuilder: Oc,
  PostgrestError: Rc
} = pr;
function mr() {
  if (typeof WebSocket < "u")
    return WebSocket;
  if (typeof global.WebSocket < "u")
    return global.WebSocket;
  if (typeof window.WebSocket < "u")
    return window.WebSocket;
  if (typeof self.WebSocket < "u")
    return self.WebSocket;
  throw new Error("`WebSocket` is not supported in this environment");
}
const yr = mr(), vr = "2.11.15", br = `realtime-js/${vr}`, wr = "1.0.0", Hs = 1e4, _r = 1e3;
var et;
(function(i) {
  i[i.connecting = 0] = "connecting", i[i.open = 1] = "open", i[i.closing = 2] = "closing", i[i.closed = 3] = "closed";
})(et || (et = {}));
var M;
(function(i) {
  i.closed = "closed", i.errored = "errored", i.joined = "joined", i.joining = "joining", i.leaving = "leaving";
})(M || (M = {}));
var X;
(function(i) {
  i.close = "phx_close", i.error = "phx_error", i.join = "phx_join", i.reply = "phx_reply", i.leave = "phx_leave", i.access_token = "access_token";
})(X || (X = {}));
var Zt;
(function(i) {
  i.websocket = "websocket";
})(Zt || (Zt = {}));
var Ee;
(function(i) {
  i.Connecting = "connecting", i.Open = "open", i.Closing = "closing", i.Closed = "closed";
})(Ee || (Ee = {}));
class Sr {
  constructor() {
    this.HEADER_LENGTH = 1;
  }
  decode(e, t) {
    return e.constructor === ArrayBuffer ? t(this._binaryDecode(e)) : t(typeof e == "string" ? JSON.parse(e) : {});
  }
  _binaryDecode(e) {
    const t = new DataView(e), n = new TextDecoder();
    return this._decodeBroadcast(e, t, n);
  }
  _decodeBroadcast(e, t, n) {
    const s = t.getUint8(1), r = t.getUint8(2);
    let o = this.HEADER_LENGTH + 2;
    const a = n.decode(e.slice(o, o + s));
    o = o + s;
    const c = n.decode(e.slice(o, o + r));
    o = o + r;
    const l = JSON.parse(n.decode(e.slice(o, e.byteLength)));
    return { ref: null, topic: a, event: c, payload: l };
  }
}
class Ws {
  constructor(e, t) {
    this.callback = e, this.timerCalc = t, this.timer = void 0, this.tries = 0, this.callback = e, this.timerCalc = t;
  }
  reset() {
    this.tries = 0, clearTimeout(this.timer);
  }
  // Cancels any previous scheduleTimeout and schedules callback
  scheduleTimeout() {
    clearTimeout(this.timer), this.timer = setTimeout(() => {
      this.tries = this.tries + 1, this.callback();
    }, this.timerCalc(this.tries + 1));
  }
}
var R;
(function(i) {
  i.abstime = "abstime", i.bool = "bool", i.date = "date", i.daterange = "daterange", i.float4 = "float4", i.float8 = "float8", i.int2 = "int2", i.int4 = "int4", i.int4range = "int4range", i.int8 = "int8", i.int8range = "int8range", i.json = "json", i.jsonb = "jsonb", i.money = "money", i.numeric = "numeric", i.oid = "oid", i.reltime = "reltime", i.text = "text", i.time = "time", i.timestamp = "timestamp", i.timestamptz = "timestamptz", i.timetz = "timetz", i.tsrange = "tsrange", i.tstzrange = "tstzrange";
})(R || (R = {}));
const Zn = (i, e, t = {}) => {
  var n;
  const s = (n = t.skipTypes) !== null && n !== void 0 ? n : [];
  return Object.keys(e).reduce((r, o) => (r[o] = kr(o, i, e, s), r), {});
}, kr = (i, e, t, n) => {
  const s = e.find((a) => a.name === i), r = s == null ? void 0 : s.type, o = t[i];
  return r && !n.includes(r) ? Vs(r, o) : en(o);
}, Vs = (i, e) => {
  if (i.charAt(0) === "_") {
    const t = i.slice(1, i.length);
    return Tr(e, t);
  }
  switch (i) {
    case R.bool:
      return Er(e);
    case R.float4:
    case R.float8:
    case R.int2:
    case R.int4:
    case R.int8:
    case R.numeric:
    case R.oid:
      return Cr(e);
    case R.json:
    case R.jsonb:
      return xr(e);
    case R.timestamp:
      return Ir(e);
    case R.abstime:
    case R.date:
    case R.daterange:
    case R.int4range:
    case R.int8range:
    case R.money:
    case R.reltime:
    case R.text:
    case R.time:
    case R.timestamptz:
    case R.timetz:
    case R.tsrange:
    case R.tstzrange:
      return en(e);
    default:
      return en(e);
  }
}, en = (i) => i, Er = (i) => {
  switch (i) {
    case "t":
      return !0;
    case "f":
      return !1;
    default:
      return i;
  }
}, Cr = (i) => {
  if (typeof i == "string") {
    const e = parseFloat(i);
    if (!Number.isNaN(e))
      return e;
  }
  return i;
}, xr = (i) => {
  if (typeof i == "string")
    try {
      return JSON.parse(i);
    } catch (e) {
      return console.log(`JSON parse error: ${e}`), i;
    }
  return i;
}, Tr = (i, e) => {
  if (typeof i != "string")
    return i;
  const t = i.length - 1, n = i[t];
  if (i[0] === "{" && n === "}") {
    let r;
    const o = i.slice(1, t);
    try {
      r = JSON.parse("[" + o + "]");
    } catch {
      r = o ? o.split(",") : [];
    }
    return r.map((a) => Vs(e, a));
  }
  return i;
}, Ir = (i) => typeof i == "string" ? i.replace(" ", "T") : i, Gs = (i) => {
  let e = i;
  return e = e.replace(/^ws/i, "http"), e = e.replace(/(\/socket\/websocket|\/socket|\/websocket)\/?$/i, ""), e.replace(/\/+$/, "");
};
class Mt {
  /**
   * Initializes the Push
   *
   * @param channel The Channel
   * @param event The event, for example `"phx_join"`
   * @param payload The payload, for example `{user_id: 123}`
   * @param timeout The push timeout in milliseconds
   */
  constructor(e, t, n = {}, s = Hs) {
    this.channel = e, this.event = t, this.payload = n, this.timeout = s, this.sent = !1, this.timeoutTimer = void 0, this.ref = "", this.receivedResp = null, this.recHooks = [], this.refEvent = null;
  }
  resend(e) {
    this.timeout = e, this._cancelRefEvent(), this.ref = "", this.refEvent = null, this.receivedResp = null, this.sent = !1, this.send();
  }
  send() {
    this._hasReceived("timeout") || (this.startTimeout(), this.sent = !0, this.channel.socket.push({
      topic: this.channel.topic,
      event: this.event,
      payload: this.payload,
      ref: this.ref,
      join_ref: this.channel._joinRef()
    }));
  }
  updatePayload(e) {
    this.payload = Object.assign(Object.assign({}, this.payload), e);
  }
  receive(e, t) {
    var n;
    return this._hasReceived(e) && t((n = this.receivedResp) === null || n === void 0 ? void 0 : n.response), this.recHooks.push({ status: e, callback: t }), this;
  }
  startTimeout() {
    if (this.timeoutTimer)
      return;
    this.ref = this.channel.socket._makeRef(), this.refEvent = this.channel._replyEventName(this.ref);
    const e = (t) => {
      this._cancelRefEvent(), this._cancelTimeout(), this.receivedResp = t, this._matchReceive(t);
    };
    this.channel._on(this.refEvent, {}, e), this.timeoutTimer = setTimeout(() => {
      this.trigger("timeout", {});
    }, this.timeout);
  }
  trigger(e, t) {
    this.refEvent && this.channel._trigger(this.refEvent, { status: e, response: t });
  }
  destroy() {
    this._cancelRefEvent(), this._cancelTimeout();
  }
  _cancelRefEvent() {
    this.refEvent && this.channel._off(this.refEvent, {});
  }
  _cancelTimeout() {
    clearTimeout(this.timeoutTimer), this.timeoutTimer = void 0;
  }
  _matchReceive({ status: e, response: t }) {
    this.recHooks.filter((n) => n.status === e).forEach((n) => n.callback(t));
  }
  _hasReceived(e) {
    return this.receivedResp && this.receivedResp.status === e;
  }
}
var es;
(function(i) {
  i.SYNC = "sync", i.JOIN = "join", i.LEAVE = "leave";
})(es || (es = {}));
class tt {
  /**
   * Initializes the Presence.
   *
   * @param channel - The RealtimeChannel
   * @param opts - The options,
   *        for example `{events: {state: 'state', diff: 'diff'}}`
   */
  constructor(e, t) {
    this.channel = e, this.state = {}, this.pendingDiffs = [], this.joinRef = null, this.caller = {
      onJoin: () => {
      },
      onLeave: () => {
      },
      onSync: () => {
      }
    };
    const n = (t == null ? void 0 : t.events) || {
      state: "presence_state",
      diff: "presence_diff"
    };
    this.channel._on(n.state, {}, (s) => {
      const { onJoin: r, onLeave: o, onSync: a } = this.caller;
      this.joinRef = this.channel._joinRef(), this.state = tt.syncState(this.state, s, r, o), this.pendingDiffs.forEach((c) => {
        this.state = tt.syncDiff(this.state, c, r, o);
      }), this.pendingDiffs = [], a();
    }), this.channel._on(n.diff, {}, (s) => {
      const { onJoin: r, onLeave: o, onSync: a } = this.caller;
      this.inPendingSyncState() ? this.pendingDiffs.push(s) : (this.state = tt.syncDiff(this.state, s, r, o), a());
    }), this.onJoin((s, r, o) => {
      this.channel._trigger("presence", {
        event: "join",
        key: s,
        currentPresences: r,
        newPresences: o
      });
    }), this.onLeave((s, r, o) => {
      this.channel._trigger("presence", {
        event: "leave",
        key: s,
        currentPresences: r,
        leftPresences: o
      });
    }), this.onSync(() => {
      this.channel._trigger("presence", { event: "sync" });
    });
  }
  /**
   * Used to sync the list of presences on the server with the
   * client's state.
   *
   * An optional `onJoin` and `onLeave` callback can be provided to
   * react to changes in the client's local presences across
   * disconnects and reconnects with the server.
   *
   * @internal
   */
  static syncState(e, t, n, s) {
    const r = this.cloneDeep(e), o = this.transformState(t), a = {}, c = {};
    return this.map(r, (l, u) => {
      o[l] || (c[l] = u);
    }), this.map(o, (l, u) => {
      const d = r[l];
      if (d) {
        const f = u.map((m) => m.presence_ref), p = d.map((m) => m.presence_ref), g = u.filter((m) => p.indexOf(m.presence_ref) < 0), v = d.filter((m) => f.indexOf(m.presence_ref) < 0);
        g.length > 0 && (a[l] = g), v.length > 0 && (c[l] = v);
      } else
        a[l] = u;
    }), this.syncDiff(r, { joins: a, leaves: c }, n, s);
  }
  /**
   * Used to sync a diff of presence join and leave events from the
   * server, as they happen.
   *
   * Like `syncState`, `syncDiff` accepts optional `onJoin` and
   * `onLeave` callbacks to react to a user joining or leaving from a
   * device.
   *
   * @internal
   */
  static syncDiff(e, t, n, s) {
    const { joins: r, leaves: o } = {
      joins: this.transformState(t.joins),
      leaves: this.transformState(t.leaves)
    };
    return n || (n = () => {
    }), s || (s = () => {
    }), this.map(r, (a, c) => {
      var l;
      const u = (l = e[a]) !== null && l !== void 0 ? l : [];
      if (e[a] = this.cloneDeep(c), u.length > 0) {
        const d = e[a].map((p) => p.presence_ref), f = u.filter((p) => d.indexOf(p.presence_ref) < 0);
        e[a].unshift(...f);
      }
      n(a, u, c);
    }), this.map(o, (a, c) => {
      let l = e[a];
      if (!l)
        return;
      const u = c.map((d) => d.presence_ref);
      l = l.filter((d) => u.indexOf(d.presence_ref) < 0), e[a] = l, s(a, l, c), l.length === 0 && delete e[a];
    }), e;
  }
  /** @internal */
  static map(e, t) {
    return Object.getOwnPropertyNames(e).map((n) => t(n, e[n]));
  }
  /**
   * Remove 'metas' key
   * Change 'phx_ref' to 'presence_ref'
   * Remove 'phx_ref' and 'phx_ref_prev'
   *
   * @example
   * // returns {
   *  abc123: [
   *    { presence_ref: '2', user_id: 1 },
   *    { presence_ref: '3', user_id: 2 }
   *  ]
   * }
   * RealtimePresence.transformState({
   *  abc123: {
   *    metas: [
   *      { phx_ref: '2', phx_ref_prev: '1' user_id: 1 },
   *      { phx_ref: '3', user_id: 2 }
   *    ]
   *  }
   * })
   *
   * @internal
   */
  static transformState(e) {
    return e = this.cloneDeep(e), Object.getOwnPropertyNames(e).reduce((t, n) => {
      const s = e[n];
      return "metas" in s ? t[n] = s.metas.map((r) => (r.presence_ref = r.phx_ref, delete r.phx_ref, delete r.phx_ref_prev, r)) : t[n] = s, t;
    }, {});
  }
  /** @internal */
  static cloneDeep(e) {
    return JSON.parse(JSON.stringify(e));
  }
  /** @internal */
  onJoin(e) {
    this.caller.onJoin = e;
  }
  /** @internal */
  onLeave(e) {
    this.caller.onLeave = e;
  }
  /** @internal */
  onSync(e) {
    this.caller.onSync = e;
  }
  /** @internal */
  inPendingSyncState() {
    return !this.joinRef || this.joinRef !== this.channel._joinRef();
  }
}
var ts;
(function(i) {
  i.ALL = "*", i.INSERT = "INSERT", i.UPDATE = "UPDATE", i.DELETE = "DELETE";
})(ts || (ts = {}));
var ns;
(function(i) {
  i.BROADCAST = "broadcast", i.PRESENCE = "presence", i.POSTGRES_CHANGES = "postgres_changes", i.SYSTEM = "system";
})(ns || (ns = {}));
var se;
(function(i) {
  i.SUBSCRIBED = "SUBSCRIBED", i.TIMED_OUT = "TIMED_OUT", i.CLOSED = "CLOSED", i.CHANNEL_ERROR = "CHANNEL_ERROR";
})(se || (se = {}));
class xn {
  constructor(e, t = { config: {} }, n) {
    this.topic = e, this.params = t, this.socket = n, this.bindings = {}, this.state = M.closed, this.joinedOnce = !1, this.pushBuffer = [], this.subTopic = e.replace(/^realtime:/i, ""), this.params.config = Object.assign({
      broadcast: { ack: !1, self: !1 },
      presence: { key: "" },
      private: !1
    }, t.config), this.timeout = this.socket.timeout, this.joinPush = new Mt(this, X.join, this.params, this.timeout), this.rejoinTimer = new Ws(() => this._rejoinUntilConnected(), this.socket.reconnectAfterMs), this.joinPush.receive("ok", () => {
      this.state = M.joined, this.rejoinTimer.reset(), this.pushBuffer.forEach((s) => s.send()), this.pushBuffer = [];
    }), this._onClose(() => {
      this.rejoinTimer.reset(), this.socket.log("channel", `close ${this.topic} ${this._joinRef()}`), this.state = M.closed, this.socket._remove(this);
    }), this._onError((s) => {
      this._isLeaving() || this._isClosed() || (this.socket.log("channel", `error ${this.topic}`, s), this.state = M.errored, this.rejoinTimer.scheduleTimeout());
    }), this.joinPush.receive("timeout", () => {
      this._isJoining() && (this.socket.log("channel", `timeout ${this.topic}`, this.joinPush.timeout), this.state = M.errored, this.rejoinTimer.scheduleTimeout());
    }), this._on(X.reply, {}, (s, r) => {
      this._trigger(this._replyEventName(r), s);
    }), this.presence = new tt(this), this.broadcastEndpointURL = Gs(this.socket.endPoint) + "/api/broadcast", this.private = this.params.config.private || !1;
  }
  /** Subscribe registers your client with the server */
  subscribe(e, t = this.timeout) {
    var n, s;
    if (this.socket.isConnected() || this.socket.connect(), this.state == M.closed) {
      const { config: { broadcast: r, presence: o, private: a } } = this.params;
      this._onError((u) => e == null ? void 0 : e(se.CHANNEL_ERROR, u)), this._onClose(() => e == null ? void 0 : e(se.CLOSED));
      const c = {}, l = {
        broadcast: r,
        presence: o,
        postgres_changes: (s = (n = this.bindings.postgres_changes) === null || n === void 0 ? void 0 : n.map((u) => u.filter)) !== null && s !== void 0 ? s : [],
        private: a
      };
      this.socket.accessTokenValue && (c.access_token = this.socket.accessTokenValue), this.updateJoinPayload(Object.assign({ config: l }, c)), this.joinedOnce = !0, this._rejoin(t), this.joinPush.receive("ok", async ({ postgres_changes: u }) => {
        var d;
        if (this.socket.setAuth(), u === void 0) {
          e == null || e(se.SUBSCRIBED);
          return;
        } else {
          const f = this.bindings.postgres_changes, p = (d = f == null ? void 0 : f.length) !== null && d !== void 0 ? d : 0, g = [];
          for (let v = 0; v < p; v++) {
            const m = f[v], { filter: { event: S, schema: k, table: y, filter: _ } } = m, A = u && u[v];
            if (A && A.event === S && A.schema === k && A.table === y && A.filter === _)
              g.push(Object.assign(Object.assign({}, m), { id: A.id }));
            else {
              this.unsubscribe(), this.state = M.errored, e == null || e(se.CHANNEL_ERROR, new Error("mismatch between server and client bindings for postgres changes"));
              return;
            }
          }
          this.bindings.postgres_changes = g, e && e(se.SUBSCRIBED);
          return;
        }
      }).receive("error", (u) => {
        this.state = M.errored, e == null || e(se.CHANNEL_ERROR, new Error(JSON.stringify(Object.values(u).join(", ") || "error")));
      }).receive("timeout", () => {
        e == null || e(se.TIMED_OUT);
      });
    }
    return this;
  }
  presenceState() {
    return this.presence.state;
  }
  async track(e, t = {}) {
    return await this.send({
      type: "presence",
      event: "track",
      payload: e
    }, t.timeout || this.timeout);
  }
  async untrack(e = {}) {
    return await this.send({
      type: "presence",
      event: "untrack"
    }, e);
  }
  on(e, t, n) {
    return this._on(e, t, n);
  }
  /**
   * Sends a message into the channel.
   *
   * @param args Arguments to send to channel
   * @param args.type The type of event to send
   * @param args.event The name of the event being sent
   * @param args.payload Payload to be sent
   * @param opts Options to be used during the send process
   */
  async send(e, t = {}) {
    var n, s;
    if (!this._canPush() && e.type === "broadcast") {
      const { event: r, payload: o } = e, c = {
        method: "POST",
        headers: {
          Authorization: this.socket.accessTokenValue ? `Bearer ${this.socket.accessTokenValue}` : "",
          apikey: this.socket.apiKey ? this.socket.apiKey : "",
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          messages: [
            {
              topic: this.subTopic,
              event: r,
              payload: o,
              private: this.private
            }
          ]
        })
      };
      try {
        const l = await this._fetchWithTimeout(this.broadcastEndpointURL, c, (n = t.timeout) !== null && n !== void 0 ? n : this.timeout);
        return await ((s = l.body) === null || s === void 0 ? void 0 : s.cancel()), l.ok ? "ok" : "error";
      } catch (l) {
        return l.name === "AbortError" ? "timed out" : "error";
      }
    } else
      return new Promise((r) => {
        var o, a, c;
        const l = this._push(e.type, e, t.timeout || this.timeout);
        e.type === "broadcast" && !(!((c = (a = (o = this.params) === null || o === void 0 ? void 0 : o.config) === null || a === void 0 ? void 0 : a.broadcast) === null || c === void 0) && c.ack) && r("ok"), l.receive("ok", () => r("ok")), l.receive("error", () => r("error")), l.receive("timeout", () => r("timed out"));
      });
  }
  updateJoinPayload(e) {
    this.joinPush.updatePayload(e);
  }
  /**
   * Leaves the channel.
   *
   * Unsubscribes from server events, and instructs channel to terminate on server.
   * Triggers onClose() hooks.
   *
   * To receive leave acknowledgements, use the a `receive` hook to bind to the server ack, ie:
   * channel.unsubscribe().receive("ok", () => alert("left!") )
   */
  unsubscribe(e = this.timeout) {
    this.state = M.leaving;
    const t = () => {
      this.socket.log("channel", `leave ${this.topic}`), this._trigger(X.close, "leave", this._joinRef());
    };
    this.joinPush.destroy();
    let n = null;
    return new Promise((s) => {
      n = new Mt(this, X.leave, {}, e), n.receive("ok", () => {
        t(), s("ok");
      }).receive("timeout", () => {
        t(), s("timed out");
      }).receive("error", () => {
        s("error");
      }), n.send(), this._canPush() || n.trigger("ok", {});
    }).finally(() => {
      n == null || n.destroy();
    });
  }
  /**
   * Teardown the channel.
   *
   * Destroys and stops related timers.
   */
  teardown() {
    this.pushBuffer.forEach((e) => e.destroy()), this.rejoinTimer && clearTimeout(this.rejoinTimer.timer), this.joinPush.destroy();
  }
  /** @internal */
  async _fetchWithTimeout(e, t, n) {
    const s = new AbortController(), r = setTimeout(() => s.abort(), n), o = await this.socket.fetch(e, Object.assign(Object.assign({}, t), { signal: s.signal }));
    return clearTimeout(r), o;
  }
  /** @internal */
  _push(e, t, n = this.timeout) {
    if (!this.joinedOnce)
      throw `tried to push '${e}' to '${this.topic}' before joining. Use channel.subscribe() before pushing events`;
    let s = new Mt(this, e, t, n);
    return this._canPush() ? s.send() : (s.startTimeout(), this.pushBuffer.push(s)), s;
  }
  /**
   * Overridable message hook
   *
   * Receives all events for specialized message handling before dispatching to the channel callbacks.
   * Must return the payload, modified or unmodified.
   *
   * @internal
   */
  _onMessage(e, t, n) {
    return t;
  }
  /** @internal */
  _isMember(e) {
    return this.topic === e;
  }
  /** @internal */
  _joinRef() {
    return this.joinPush.ref;
  }
  /** @internal */
  _trigger(e, t, n) {
    var s, r;
    const o = e.toLocaleLowerCase(), { close: a, error: c, leave: l, join: u } = X;
    if (n && [a, c, l, u].indexOf(o) >= 0 && n !== this._joinRef())
      return;
    let f = this._onMessage(o, t, n);
    if (t && !f)
      throw "channel onMessage callbacks must return the payload, modified or unmodified";
    ["insert", "update", "delete"].includes(o) ? (s = this.bindings.postgres_changes) === null || s === void 0 || s.filter((p) => {
      var g, v, m;
      return ((g = p.filter) === null || g === void 0 ? void 0 : g.event) === "*" || ((m = (v = p.filter) === null || v === void 0 ? void 0 : v.event) === null || m === void 0 ? void 0 : m.toLocaleLowerCase()) === o;
    }).map((p) => p.callback(f, n)) : (r = this.bindings[o]) === null || r === void 0 || r.filter((p) => {
      var g, v, m, S, k, y;
      if (["broadcast", "presence", "postgres_changes"].includes(o))
        if ("id" in p) {
          const _ = p.id, A = (g = p.filter) === null || g === void 0 ? void 0 : g.event;
          return _ && ((v = t.ids) === null || v === void 0 ? void 0 : v.includes(_)) && (A === "*" || (A == null ? void 0 : A.toLocaleLowerCase()) === ((m = t.data) === null || m === void 0 ? void 0 : m.type.toLocaleLowerCase()));
        } else {
          const _ = (k = (S = p == null ? void 0 : p.filter) === null || S === void 0 ? void 0 : S.event) === null || k === void 0 ? void 0 : k.toLocaleLowerCase();
          return _ === "*" || _ === ((y = t == null ? void 0 : t.event) === null || y === void 0 ? void 0 : y.toLocaleLowerCase());
        }
      else
        return p.type.toLocaleLowerCase() === o;
    }).map((p) => {
      if (typeof f == "object" && "ids" in f) {
        const g = f.data, { schema: v, table: m, commit_timestamp: S, type: k, errors: y } = g;
        f = Object.assign(Object.assign({}, {
          schema: v,
          table: m,
          commit_timestamp: S,
          eventType: k,
          new: {},
          old: {},
          errors: y
        }), this._getPayloadRecords(g));
      }
      p.callback(f, n);
    });
  }
  /** @internal */
  _isClosed() {
    return this.state === M.closed;
  }
  /** @internal */
  _isJoined() {
    return this.state === M.joined;
  }
  /** @internal */
  _isJoining() {
    return this.state === M.joining;
  }
  /** @internal */
  _isLeaving() {
    return this.state === M.leaving;
  }
  /** @internal */
  _replyEventName(e) {
    return `chan_reply_${e}`;
  }
  /** @internal */
  _on(e, t, n) {
    const s = e.toLocaleLowerCase(), r = {
      type: s,
      filter: t,
      callback: n
    };
    return this.bindings[s] ? this.bindings[s].push(r) : this.bindings[s] = [r], this;
  }
  /** @internal */
  _off(e, t) {
    const n = e.toLocaleLowerCase();
    return this.bindings[n] = this.bindings[n].filter((s) => {
      var r;
      return !(((r = s.type) === null || r === void 0 ? void 0 : r.toLocaleLowerCase()) === n && xn.isEqual(s.filter, t));
    }), this;
  }
  /** @internal */
  static isEqual(e, t) {
    if (Object.keys(e).length !== Object.keys(t).length)
      return !1;
    for (const n in e)
      if (e[n] !== t[n])
        return !1;
    return !0;
  }
  /** @internal */
  _rejoinUntilConnected() {
    this.rejoinTimer.scheduleTimeout(), this.socket.isConnected() && this._rejoin();
  }
  /**
   * Registers a callback that will be executed when the channel closes.
   *
   * @internal
   */
  _onClose(e) {
    this._on(X.close, {}, e);
  }
  /**
   * Registers a callback that will be executed when the channel encounteres an error.
   *
   * @internal
   */
  _onError(e) {
    this._on(X.error, {}, (t) => e(t));
  }
  /**
   * Returns `true` if the socket is connected and the channel has been joined.
   *
   * @internal
   */
  _canPush() {
    return this.socket.isConnected() && this._isJoined();
  }
  /** @internal */
  _rejoin(e = this.timeout) {
    this._isLeaving() || (this.socket._leaveOpenTopic(this.topic), this.state = M.joining, this.joinPush.resend(e));
  }
  /** @internal */
  _getPayloadRecords(e) {
    const t = {
      new: {},
      old: {}
    };
    return (e.type === "INSERT" || e.type === "UPDATE") && (t.new = Zn(e.columns, e.record)), (e.type === "UPDATE" || e.type === "DELETE") && (t.old = Zn(e.columns, e.old_record)), t;
  }
}
const ss = () => {
}, Ar = `
  addEventListener("message", (e) => {
    if (e.data.event === "start") {
      setInterval(() => postMessage({ event: "keepAlive" }), e.data.interval);
    }
  });`;
class Pr {
  /**
   * Initializes the Socket.
   *
   * @param endPoint The string WebSocket endpoint, ie, "ws://example.com/socket", "wss://example.com", "/socket" (inherited host & protocol)
   * @param httpEndpoint The string HTTP endpoint, ie, "https://example.com", "/" (inherited host & protocol)
   * @param options.transport The Websocket Transport, for example WebSocket. This can be a custom implementation
   * @param options.timeout The default timeout in milliseconds to trigger push timeouts.
   * @param options.params The optional params to pass when connecting.
   * @param options.headers Deprecated: headers cannot be set on websocket connections and this option will be removed in the future.
   * @param options.heartbeatIntervalMs The millisec interval to send a heartbeat message.
   * @param options.logger The optional function for specialized logging, ie: logger: (kind, msg, data) => { console.log(`${kind}: ${msg}`, data) }
   * @param options.logLevel Sets the log level for Realtime
   * @param options.encode The function to encode outgoing messages. Defaults to JSON: (payload, callback) => callback(JSON.stringify(payload))
   * @param options.decode The function to decode incoming messages. Defaults to Serializer's decode.
   * @param options.reconnectAfterMs he optional function that returns the millsec reconnect interval. Defaults to stepped backoff off.
   * @param options.worker Use Web Worker to set a side flow. Defaults to false.
   * @param options.workerUrl The URL of the worker script. Defaults to https://realtime.supabase.com/worker.js that includes a heartbeat event call to keep the connection alive.
   */
  constructor(e, t) {
    var n;
    this.accessTokenValue = null, this.apiKey = null, this.channels = new Array(), this.endPoint = "", this.httpEndpoint = "", this.headers = {}, this.params = {}, this.timeout = Hs, this.heartbeatIntervalMs = 25e3, this.heartbeatTimer = void 0, this.pendingHeartbeatRef = null, this.heartbeatCallback = ss, this.ref = 0, this.logger = ss, this.conn = null, this.sendBuffer = [], this.serializer = new Sr(), this.stateChangeCallbacks = {
      open: [],
      close: [],
      error: [],
      message: []
    }, this.accessToken = null, this._resolveFetch = (r) => {
      let o;
      return r ? o = r : typeof fetch > "u" ? o = (...a) => Promise.resolve().then(() => Ke).then(({ default: c }) => c(...a)) : o = fetch, (...a) => o(...a);
    }, this.endPoint = `${e}/${Zt.websocket}`, this.httpEndpoint = Gs(e), t != null && t.transport ? this.transport = t.transport : this.transport = null, t != null && t.params && (this.params = t.params), t != null && t.timeout && (this.timeout = t.timeout), t != null && t.logger && (this.logger = t.logger), (t != null && t.logLevel || t != null && t.log_level) && (this.logLevel = t.logLevel || t.log_level, this.params = Object.assign(Object.assign({}, this.params), { log_level: this.logLevel })), t != null && t.heartbeatIntervalMs && (this.heartbeatIntervalMs = t.heartbeatIntervalMs);
    const s = (n = t == null ? void 0 : t.params) === null || n === void 0 ? void 0 : n.apikey;
    if (s && (this.accessTokenValue = s, this.apiKey = s), this.reconnectAfterMs = t != null && t.reconnectAfterMs ? t.reconnectAfterMs : (r) => [1e3, 2e3, 5e3, 1e4][r - 1] || 1e4, this.encode = t != null && t.encode ? t.encode : (r, o) => o(JSON.stringify(r)), this.decode = t != null && t.decode ? t.decode : this.serializer.decode.bind(this.serializer), this.reconnectTimer = new Ws(async () => {
      this.disconnect(), this.connect();
    }, this.reconnectAfterMs), this.fetch = this._resolveFetch(t == null ? void 0 : t.fetch), t != null && t.worker) {
      if (typeof window < "u" && !window.Worker)
        throw new Error("Web Worker is not supported");
      this.worker = (t == null ? void 0 : t.worker) || !1, this.workerUrl = t == null ? void 0 : t.workerUrl;
    }
    this.accessToken = (t == null ? void 0 : t.accessToken) || null;
  }
  /**
   * Connects the socket, unless already connected.
   */
  connect() {
    if (!this.conn) {
      if (this.transport || (this.transport = yr), !this.transport)
        throw new Error("No transport provided");
      this.conn = new this.transport(this.endpointURL()), this.setupConnection();
    }
  }
  /**
   * Returns the URL of the websocket.
   * @returns string The URL of the websocket.
   */
  endpointURL() {
    return this._appendParams(this.endPoint, Object.assign({}, this.params, { vsn: wr }));
  }
  /**
   * Disconnects the socket.
   *
   * @param code A numeric status code to send on disconnect.
   * @param reason A custom reason for the disconnect.
   */
  disconnect(e, t) {
    this.conn && (this.conn.onclose = function() {
    }, e ? this.conn.close(e, t ?? "") : this.conn.close(), this.conn = null, this.heartbeatTimer && clearInterval(this.heartbeatTimer), this.reconnectTimer.reset(), this.channels.forEach((n) => n.teardown()));
  }
  /**
   * Returns all created channels
   */
  getChannels() {
    return this.channels;
  }
  /**
   * Unsubscribes and removes a single channel
   * @param channel A RealtimeChannel instance
   */
  async removeChannel(e) {
    const t = await e.unsubscribe();
    return this.channels.length === 0 && this.disconnect(), t;
  }
  /**
   * Unsubscribes and removes all channels
   */
  async removeAllChannels() {
    const e = await Promise.all(this.channels.map((t) => t.unsubscribe()));
    return this.channels = [], this.disconnect(), e;
  }
  /**
   * Logs the message.
   *
   * For customized logging, `this.logger` can be overridden.
   */
  log(e, t, n) {
    this.logger(e, t, n);
  }
  /**
   * Returns the current state of the socket.
   */
  connectionState() {
    switch (this.conn && this.conn.readyState) {
      case et.connecting:
        return Ee.Connecting;
      case et.open:
        return Ee.Open;
      case et.closing:
        return Ee.Closing;
      default:
        return Ee.Closed;
    }
  }
  /**
   * Returns `true` is the connection is open.
   */
  isConnected() {
    return this.connectionState() === Ee.Open;
  }
  channel(e, t = { config: {} }) {
    const n = `realtime:${e}`, s = this.getChannels().find((r) => r.topic === n);
    if (s)
      return s;
    {
      const r = new xn(`realtime:${e}`, t, this);
      return this.channels.push(r), r;
    }
  }
  /**
   * Push out a message if the socket is connected.
   *
   * If the socket is not connected, the message gets enqueued within a local buffer, and sent out when a connection is next established.
   */
  push(e) {
    const { topic: t, event: n, payload: s, ref: r } = e, o = () => {
      this.encode(e, (a) => {
        var c;
        (c = this.conn) === null || c === void 0 || c.send(a);
      });
    };
    this.log("push", `${t} ${n} (${r})`, s), this.isConnected() ? o() : this.sendBuffer.push(o);
  }
  /**
   * Sets the JWT access token used for channel subscription authorization and Realtime RLS.
   *
   * If param is null it will use the `accessToken` callback function or the token set on the client.
   *
   * On callback used, it will set the value of the token internal to the client.
   *
   * @param token A JWT string to override the token set on the client.
   */
  async setAuth(e = null) {
    let t = e || this.accessToken && await this.accessToken() || this.accessTokenValue;
    this.accessTokenValue != t && (this.accessTokenValue = t, this.channels.forEach((n) => {
      const s = {
        access_token: t,
        version: br
      };
      t && n.updateJoinPayload(s), n.joinedOnce && n._isJoined() && n._push(X.access_token, {
        access_token: t
      });
    }));
  }
  /**
   * Sends a heartbeat message if the socket is connected.
   */
  async sendHeartbeat() {
    var e;
    if (!this.isConnected()) {
      this.heartbeatCallback("disconnected");
      return;
    }
    if (this.pendingHeartbeatRef) {
      this.pendingHeartbeatRef = null, this.log("transport", "heartbeat timeout. Attempting to re-establish connection"), this.heartbeatCallback("timeout"), (e = this.conn) === null || e === void 0 || e.close(_r, "hearbeat timeout");
      return;
    }
    this.pendingHeartbeatRef = this._makeRef(), this.push({
      topic: "phoenix",
      event: "heartbeat",
      payload: {},
      ref: this.pendingHeartbeatRef
    }), this.heartbeatCallback("sent"), await this.setAuth();
  }
  onHeartbeat(e) {
    this.heartbeatCallback = e;
  }
  /**
   * Flushes send buffer
   */
  flushSendBuffer() {
    this.isConnected() && this.sendBuffer.length > 0 && (this.sendBuffer.forEach((e) => e()), this.sendBuffer = []);
  }
  /**
   * Return the next message ref, accounting for overflows
   *
   * @internal
   */
  _makeRef() {
    let e = this.ref + 1;
    return e === this.ref ? this.ref = 0 : this.ref = e, this.ref.toString();
  }
  /**
   * Unsubscribe from channels with the specified topic.
   *
   * @internal
   */
  _leaveOpenTopic(e) {
    let t = this.channels.find((n) => n.topic === e && (n._isJoined() || n._isJoining()));
    t && (this.log("transport", `leaving duplicate topic "${e}"`), t.unsubscribe());
  }
  /**
   * Removes a subscription from the socket.
   *
   * @param channel An open subscription.
   *
   * @internal
   */
  _remove(e) {
    this.channels = this.channels.filter((t) => t.topic !== e.topic);
  }
  /**
   * Sets up connection handlers.
   *
   * @internal
   */
  setupConnection() {
    this.conn && (this.conn.binaryType = "arraybuffer", this.conn.onopen = () => this._onConnOpen(), this.conn.onerror = (e) => this._onConnError(e), this.conn.onmessage = (e) => this._onConnMessage(e), this.conn.onclose = (e) => this._onConnClose(e));
  }
  /** @internal */
  _onConnMessage(e) {
    this.decode(e.data, (t) => {
      let { topic: n, event: s, payload: r, ref: o } = t;
      n === "phoenix" && s === "phx_reply" && this.heartbeatCallback(t.payload.status == "ok" ? "ok" : "error"), o && o === this.pendingHeartbeatRef && (this.pendingHeartbeatRef = null), this.log("receive", `${r.status || ""} ${n} ${s} ${o && "(" + o + ")" || ""}`, r), Array.from(this.channels).filter((a) => a._isMember(n)).forEach((a) => a._trigger(s, r, o)), this.stateChangeCallbacks.message.forEach((a) => a(t));
    });
  }
  /** @internal */
  _onConnOpen() {
    this.log("transport", `connected to ${this.endpointURL()}`), this.flushSendBuffer(), this.reconnectTimer.reset(), this.worker ? this.workerRef || this._startWorkerHeartbeat() : this._startHeartbeat(), this.stateChangeCallbacks.open.forEach((e) => e());
  }
  /** @internal */
  _startHeartbeat() {
    this.heartbeatTimer && clearInterval(this.heartbeatTimer), this.heartbeatTimer = setInterval(() => this.sendHeartbeat(), this.heartbeatIntervalMs);
  }
  /** @internal */
  _startWorkerHeartbeat() {
    this.workerUrl ? this.log("worker", `starting worker for from ${this.workerUrl}`) : this.log("worker", "starting default worker");
    const e = this._workerObjectUrl(this.workerUrl);
    this.workerRef = new Worker(e), this.workerRef.onerror = (t) => {
      this.log("worker", "worker error", t.message), this.workerRef.terminate();
    }, this.workerRef.onmessage = (t) => {
      t.data.event === "keepAlive" && this.sendHeartbeat();
    }, this.workerRef.postMessage({
      event: "start",
      interval: this.heartbeatIntervalMs
    });
  }
  /** @internal */
  _onConnClose(e) {
    this.log("transport", "close", e), this._triggerChanError(), this.heartbeatTimer && clearInterval(this.heartbeatTimer), this.reconnectTimer.scheduleTimeout(), this.stateChangeCallbacks.close.forEach((t) => t(e));
  }
  /** @internal */
  _onConnError(e) {
    this.log("transport", `${e}`), this._triggerChanError(), this.stateChangeCallbacks.error.forEach((t) => t(e));
  }
  /** @internal */
  _triggerChanError() {
    this.channels.forEach((e) => e._trigger(X.error));
  }
  /** @internal */
  _appendParams(e, t) {
    if (Object.keys(t).length === 0)
      return e;
    const n = e.match(/\?/) ? "&" : "?", s = new URLSearchParams(t);
    return `${e}${n}${s}`;
  }
  _workerObjectUrl(e) {
    let t;
    if (e)
      t = e;
    else {
      const n = new Blob([Ar], { type: "application/javascript" });
      t = URL.createObjectURL(n);
    }
    return t;
  }
}
class Tn extends Error {
  constructor(e) {
    super(e), this.__isStorageError = !0, this.name = "StorageError";
  }
}
function N(i) {
  return typeof i == "object" && i !== null && "__isStorageError" in i;
}
class Or extends Tn {
  constructor(e, t, n) {
    super(e), this.name = "StorageApiError", this.status = t, this.statusCode = n;
  }
  toJSON() {
    return {
      name: this.name,
      message: this.message,
      status: this.status,
      statusCode: this.statusCode
    };
  }
}
class tn extends Tn {
  constructor(e, t) {
    super(e), this.name = "StorageUnknownError", this.originalError = t;
  }
}
var Rr = function(i, e, t, n) {
  function s(r) {
    return r instanceof t ? r : new t(function(o) {
      o(r);
    });
  }
  return new (t || (t = Promise))(function(r, o) {
    function a(u) {
      try {
        l(n.next(u));
      } catch (d) {
        o(d);
      }
    }
    function c(u) {
      try {
        l(n.throw(u));
      } catch (d) {
        o(d);
      }
    }
    function l(u) {
      u.done ? r(u.value) : s(u.value).then(a, c);
    }
    l((n = n.apply(i, e || [])).next());
  });
};
const Js = (i) => {
  let e;
  return i ? e = i : typeof fetch > "u" ? e = (...t) => Promise.resolve().then(() => Ke).then(({ default: n }) => n(...t)) : e = fetch, (...t) => e(...t);
}, Lr = () => Rr(void 0, void 0, void 0, function* () {
  return typeof Response > "u" ? (yield Promise.resolve().then(() => Ke)).Response : Response;
}), nn = (i) => {
  if (Array.isArray(i))
    return i.map((t) => nn(t));
  if (typeof i == "function" || i !== Object(i))
    return i;
  const e = {};
  return Object.entries(i).forEach(([t, n]) => {
    const s = t.replace(/([-_][a-z])/gi, (r) => r.toUpperCase().replace(/[-_]/g, ""));
    e[s] = nn(n);
  }), e;
}, Dr = (i) => {
  if (typeof i != "object" || i === null)
    return !1;
  const e = Object.getPrototypeOf(i);
  return (e === null || e === Object.prototype || Object.getPrototypeOf(e) === null) && !(Symbol.toStringTag in i) && !(Symbol.iterator in i);
};
var Ie = function(i, e, t, n) {
  function s(r) {
    return r instanceof t ? r : new t(function(o) {
      o(r);
    });
  }
  return new (t || (t = Promise))(function(r, o) {
    function a(u) {
      try {
        l(n.next(u));
      } catch (d) {
        o(d);
      }
    }
    function c(u) {
      try {
        l(n.throw(u));
      } catch (d) {
        o(d);
      }
    }
    function l(u) {
      u.done ? r(u.value) : s(u.value).then(a, c);
    }
    l((n = n.apply(i, e || [])).next());
  });
};
const Bt = (i) => i.msg || i.message || i.error_description || i.error || JSON.stringify(i), jr = (i, e, t) => Ie(void 0, void 0, void 0, function* () {
  const n = yield Lr();
  i instanceof n && !(t != null && t.noResolveJson) ? i.json().then((s) => {
    const r = i.status || 500, o = (s == null ? void 0 : s.statusCode) || r + "";
    e(new Or(Bt(s), r, o));
  }).catch((s) => {
    e(new tn(Bt(s), s));
  }) : e(new tn(Bt(i), i));
}), $r = (i, e, t, n) => {
  const s = { method: i, headers: (e == null ? void 0 : e.headers) || {} };
  return i === "GET" || !n ? s : (Dr(n) ? (s.headers = Object.assign({ "Content-Type": "application/json" }, e == null ? void 0 : e.headers), s.body = JSON.stringify(n)) : s.body = n, Object.assign(Object.assign({}, s), t));
};
function ot(i, e, t, n, s, r) {
  return Ie(this, void 0, void 0, function* () {
    return new Promise((o, a) => {
      i(t, $r(e, n, s, r)).then((c) => {
        if (!c.ok)
          throw c;
        return n != null && n.noResolveJson ? c : c.json();
      }).then((c) => o(c)).catch((c) => jr(c, a, n));
    });
  });
}
function gt(i, e, t, n) {
  return Ie(this, void 0, void 0, function* () {
    return ot(i, "GET", e, t, n);
  });
}
function ie(i, e, t, n, s) {
  return Ie(this, void 0, void 0, function* () {
    return ot(i, "POST", e, n, s, t);
  });
}
function sn(i, e, t, n, s) {
  return Ie(this, void 0, void 0, function* () {
    return ot(i, "PUT", e, n, s, t);
  });
}
function Nr(i, e, t, n) {
  return Ie(this, void 0, void 0, function* () {
    return ot(i, "HEAD", e, Object.assign(Object.assign({}, t), { noResolveJson: !0 }), n);
  });
}
function Ys(i, e, t, n, s) {
  return Ie(this, void 0, void 0, function* () {
    return ot(i, "DELETE", e, n, s, t);
  });
}
var q = function(i, e, t, n) {
  function s(r) {
    return r instanceof t ? r : new t(function(o) {
      o(r);
    });
  }
  return new (t || (t = Promise))(function(r, o) {
    function a(u) {
      try {
        l(n.next(u));
      } catch (d) {
        o(d);
      }
    }
    function c(u) {
      try {
        l(n.throw(u));
      } catch (d) {
        o(d);
      }
    }
    function l(u) {
      u.done ? r(u.value) : s(u.value).then(a, c);
    }
    l((n = n.apply(i, e || [])).next());
  });
};
const Ur = {
  limit: 100,
  offset: 0,
  sortBy: {
    column: "name",
    order: "asc"
  }
}, is = {
  cacheControl: "3600",
  contentType: "text/plain;charset=UTF-8",
  upsert: !1
};
class Fr {
  constructor(e, t = {}, n, s) {
    this.url = e, this.headers = t, this.bucketId = n, this.fetch = Js(s);
  }
  /**
   * Uploads a file to an existing bucket or replaces an existing file at the specified path with a new one.
   *
   * @param method HTTP method.
   * @param path The relative file path. Should be of the format `folder/subfolder/filename.png`. The bucket must already exist before attempting to upload.
   * @param fileBody The body of the file to be stored in the bucket.
   */
  uploadOrUpdate(e, t, n, s) {
    return q(this, void 0, void 0, function* () {
      try {
        let r;
        const o = Object.assign(Object.assign({}, is), s);
        let a = Object.assign(Object.assign({}, this.headers), e === "POST" && { "x-upsert": String(o.upsert) });
        const c = o.metadata;
        typeof Blob < "u" && n instanceof Blob ? (r = new FormData(), r.append("cacheControl", o.cacheControl), c && r.append("metadata", this.encodeMetadata(c)), r.append("", n)) : typeof FormData < "u" && n instanceof FormData ? (r = n, r.append("cacheControl", o.cacheControl), c && r.append("metadata", this.encodeMetadata(c))) : (r = n, a["cache-control"] = `max-age=${o.cacheControl}`, a["content-type"] = o.contentType, c && (a["x-metadata"] = this.toBase64(this.encodeMetadata(c)))), s != null && s.headers && (a = Object.assign(Object.assign({}, a), s.headers));
        const l = this._removeEmptyFolders(t), u = this._getFinalPath(l), d = yield (e == "PUT" ? sn : ie)(this.fetch, `${this.url}/object/${u}`, r, Object.assign({ headers: a }, o != null && o.duplex ? { duplex: o.duplex } : {}));
        return {
          data: { path: l, id: d.Id, fullPath: d.Key },
          error: null
        };
      } catch (r) {
        if (N(r))
          return { data: null, error: r };
        throw r;
      }
    });
  }
  /**
   * Uploads a file to an existing bucket.
   *
   * @param path The file path, including the file name. Should be of the format `folder/subfolder/filename.png`. The bucket must already exist before attempting to upload.
   * @param fileBody The body of the file to be stored in the bucket.
   */
  upload(e, t, n) {
    return q(this, void 0, void 0, function* () {
      return this.uploadOrUpdate("POST", e, t, n);
    });
  }
  /**
   * Upload a file with a token generated from `createSignedUploadUrl`.
   * @param path The file path, including the file name. Should be of the format `folder/subfolder/filename.png`. The bucket must already exist before attempting to upload.
   * @param token The token generated from `createSignedUploadUrl`
   * @param fileBody The body of the file to be stored in the bucket.
   */
  uploadToSignedUrl(e, t, n, s) {
    return q(this, void 0, void 0, function* () {
      const r = this._removeEmptyFolders(e), o = this._getFinalPath(r), a = new URL(this.url + `/object/upload/sign/${o}`);
      a.searchParams.set("token", t);
      try {
        let c;
        const l = Object.assign({ upsert: is.upsert }, s), u = Object.assign(Object.assign({}, this.headers), { "x-upsert": String(l.upsert) });
        typeof Blob < "u" && n instanceof Blob ? (c = new FormData(), c.append("cacheControl", l.cacheControl), c.append("", n)) : typeof FormData < "u" && n instanceof FormData ? (c = n, c.append("cacheControl", l.cacheControl)) : (c = n, u["cache-control"] = `max-age=${l.cacheControl}`, u["content-type"] = l.contentType);
        const d = yield sn(this.fetch, a.toString(), c, { headers: u });
        return {
          data: { path: r, fullPath: d.Key },
          error: null
        };
      } catch (c) {
        if (N(c))
          return { data: null, error: c };
        throw c;
      }
    });
  }
  /**
   * Creates a signed upload URL.
   * Signed upload URLs can be used to upload files to the bucket without further authentication.
   * They are valid for 2 hours.
   * @param path The file path, including the current file name. For example `folder/image.png`.
   * @param options.upsert If set to true, allows the file to be overwritten if it already exists.
   */
  createSignedUploadUrl(e, t) {
    return q(this, void 0, void 0, function* () {
      try {
        let n = this._getFinalPath(e);
        const s = Object.assign({}, this.headers);
        t != null && t.upsert && (s["x-upsert"] = "true");
        const r = yield ie(this.fetch, `${this.url}/object/upload/sign/${n}`, {}, { headers: s }), o = new URL(this.url + r.url), a = o.searchParams.get("token");
        if (!a)
          throw new Tn("No token returned by API");
        return { data: { signedUrl: o.toString(), path: e, token: a }, error: null };
      } catch (n) {
        if (N(n))
          return { data: null, error: n };
        throw n;
      }
    });
  }
  /**
   * Replaces an existing file at the specified path with a new one.
   *
   * @param path The relative file path. Should be of the format `folder/subfolder/filename.png`. The bucket must already exist before attempting to update.
   * @param fileBody The body of the file to be stored in the bucket.
   */
  update(e, t, n) {
    return q(this, void 0, void 0, function* () {
      return this.uploadOrUpdate("PUT", e, t, n);
    });
  }
  /**
   * Moves an existing file to a new path in the same bucket.
   *
   * @param fromPath The original file path, including the current file name. For example `folder/image.png`.
   * @param toPath The new file path, including the new file name. For example `folder/image-new.png`.
   * @param options The destination options.
   */
  move(e, t, n) {
    return q(this, void 0, void 0, function* () {
      try {
        return { data: yield ie(this.fetch, `${this.url}/object/move`, {
          bucketId: this.bucketId,
          sourceKey: e,
          destinationKey: t,
          destinationBucket: n == null ? void 0 : n.destinationBucket
        }, { headers: this.headers }), error: null };
      } catch (s) {
        if (N(s))
          return { data: null, error: s };
        throw s;
      }
    });
  }
  /**
   * Copies an existing file to a new path in the same bucket.
   *
   * @param fromPath The original file path, including the current file name. For example `folder/image.png`.
   * @param toPath The new file path, including the new file name. For example `folder/image-copy.png`.
   * @param options The destination options.
   */
  copy(e, t, n) {
    return q(this, void 0, void 0, function* () {
      try {
        return { data: { path: (yield ie(this.fetch, `${this.url}/object/copy`, {
          bucketId: this.bucketId,
          sourceKey: e,
          destinationKey: t,
          destinationBucket: n == null ? void 0 : n.destinationBucket
        }, { headers: this.headers })).Key }, error: null };
      } catch (s) {
        if (N(s))
          return { data: null, error: s };
        throw s;
      }
    });
  }
  /**
   * Creates a signed URL. Use a signed URL to share a file for a fixed amount of time.
   *
   * @param path The file path, including the current file name. For example `folder/image.png`.
   * @param expiresIn The number of seconds until the signed URL expires. For example, `60` for a URL which is valid for one minute.
   * @param options.download triggers the file as a download if set to true. Set this parameter as the name of the file if you want to trigger the download with a different filename.
   * @param options.transform Transform the asset before serving it to the client.
   */
  createSignedUrl(e, t, n) {
    return q(this, void 0, void 0, function* () {
      try {
        let s = this._getFinalPath(e), r = yield ie(this.fetch, `${this.url}/object/sign/${s}`, Object.assign({ expiresIn: t }, n != null && n.transform ? { transform: n.transform } : {}), { headers: this.headers });
        const o = n != null && n.download ? `&download=${n.download === !0 ? "" : n.download}` : "";
        return r = { signedUrl: encodeURI(`${this.url}${r.signedURL}${o}`) }, { data: r, error: null };
      } catch (s) {
        if (N(s))
          return { data: null, error: s };
        throw s;
      }
    });
  }
  /**
   * Creates multiple signed URLs. Use a signed URL to share a file for a fixed amount of time.
   *
   * @param paths The file paths to be downloaded, including the current file names. For example `['folder/image.png', 'folder2/image2.png']`.
   * @param expiresIn The number of seconds until the signed URLs expire. For example, `60` for URLs which are valid for one minute.
   * @param options.download triggers the file as a download if set to true. Set this parameter as the name of the file if you want to trigger the download with a different filename.
   */
  createSignedUrls(e, t, n) {
    return q(this, void 0, void 0, function* () {
      try {
        const s = yield ie(this.fetch, `${this.url}/object/sign/${this.bucketId}`, { expiresIn: t, paths: e }, { headers: this.headers }), r = n != null && n.download ? `&download=${n.download === !0 ? "" : n.download}` : "";
        return {
          data: s.map((o) => Object.assign(Object.assign({}, o), { signedUrl: o.signedURL ? encodeURI(`${this.url}${o.signedURL}${r}`) : null })),
          error: null
        };
      } catch (s) {
        if (N(s))
          return { data: null, error: s };
        throw s;
      }
    });
  }
  /**
   * Downloads a file from a private bucket. For public buckets, make a request to the URL returned from `getPublicUrl` instead.
   *
   * @param path The full path and file name of the file to be downloaded. For example `folder/image.png`.
   * @param options.transform Transform the asset before serving it to the client.
   */
  download(e, t) {
    return q(this, void 0, void 0, function* () {
      const s = typeof (t == null ? void 0 : t.transform) < "u" ? "render/image/authenticated" : "object", r = this.transformOptsToQueryString((t == null ? void 0 : t.transform) || {}), o = r ? `?${r}` : "";
      try {
        const a = this._getFinalPath(e);
        return { data: yield (yield gt(this.fetch, `${this.url}/${s}/${a}${o}`, {
          headers: this.headers,
          noResolveJson: !0
        })).blob(), error: null };
      } catch (a) {
        if (N(a))
          return { data: null, error: a };
        throw a;
      }
    });
  }
  /**
   * Retrieves the details of an existing file.
   * @param path
   */
  info(e) {
    return q(this, void 0, void 0, function* () {
      const t = this._getFinalPath(e);
      try {
        const n = yield gt(this.fetch, `${this.url}/object/info/${t}`, {
          headers: this.headers
        });
        return { data: nn(n), error: null };
      } catch (n) {
        if (N(n))
          return { data: null, error: n };
        throw n;
      }
    });
  }
  /**
   * Checks the existence of a file.
   * @param path
   */
  exists(e) {
    return q(this, void 0, void 0, function* () {
      const t = this._getFinalPath(e);
      try {
        return yield Nr(this.fetch, `${this.url}/object/${t}`, {
          headers: this.headers
        }), { data: !0, error: null };
      } catch (n) {
        if (N(n) && n instanceof tn) {
          const s = n.originalError;
          if ([400, 404].includes(s == null ? void 0 : s.status))
            return { data: !1, error: n };
        }
        throw n;
      }
    });
  }
  /**
   * A simple convenience function to get the URL for an asset in a public bucket. If you do not want to use this function, you can construct the public URL by concatenating the bucket URL with the path to the asset.
   * This function does not verify if the bucket is public. If a public URL is created for a bucket which is not public, you will not be able to download the asset.
   *
   * @param path The path and name of the file to generate the public URL for. For example `folder/image.png`.
   * @param options.download Triggers the file as a download if set to true. Set this parameter as the name of the file if you want to trigger the download with a different filename.
   * @param options.transform Transform the asset before serving it to the client.
   */
  getPublicUrl(e, t) {
    const n = this._getFinalPath(e), s = [], r = t != null && t.download ? `download=${t.download === !0 ? "" : t.download}` : "";
    r !== "" && s.push(r);
    const a = typeof (t == null ? void 0 : t.transform) < "u" ? "render/image" : "object", c = this.transformOptsToQueryString((t == null ? void 0 : t.transform) || {});
    c !== "" && s.push(c);
    let l = s.join("&");
    return l !== "" && (l = `?${l}`), {
      data: { publicUrl: encodeURI(`${this.url}/${a}/public/${n}${l}`) }
    };
  }
  /**
   * Deletes files within the same bucket
   *
   * @param paths An array of files to delete, including the path and file name. For example [`'folder/image.png'`].
   */
  remove(e) {
    return q(this, void 0, void 0, function* () {
      try {
        return { data: yield Ys(this.fetch, `${this.url}/object/${this.bucketId}`, { prefixes: e }, { headers: this.headers }), error: null };
      } catch (t) {
        if (N(t))
          return { data: null, error: t };
        throw t;
      }
    });
  }
  /**
   * Get file metadata
   * @param id the file id to retrieve metadata
   */
  // async getMetadata(
  //   id: string
  // ): Promise<
  //   | {
  //       data: Metadata
  //       error: null
  //     }
  //   | {
  //       data: null
  //       error: StorageError
  //     }
  // > {
  //   try {
  //     const data = await get(this.fetch, `${this.url}/metadata/${id}`, { headers: this.headers })
  //     return { data, error: null }
  //   } catch (error) {
  //     if (isStorageError(error)) {
  //       return { data: null, error }
  //     }
  //     throw error
  //   }
  // }
  /**
   * Update file metadata
   * @param id the file id to update metadata
   * @param meta the new file metadata
   */
  // async updateMetadata(
  //   id: string,
  //   meta: Metadata
  // ): Promise<
  //   | {
  //       data: Metadata
  //       error: null
  //     }
  //   | {
  //       data: null
  //       error: StorageError
  //     }
  // > {
  //   try {
  //     const data = await post(
  //       this.fetch,
  //       `${this.url}/metadata/${id}`,
  //       { ...meta },
  //       { headers: this.headers }
  //     )
  //     return { data, error: null }
  //   } catch (error) {
  //     if (isStorageError(error)) {
  //       return { data: null, error }
  //     }
  //     throw error
  //   }
  // }
  /**
   * Lists all the files within a bucket.
   * @param path The folder path.
   * @param options Search options including limit (defaults to 100), offset, sortBy, and search
   */
  list(e, t, n) {
    return q(this, void 0, void 0, function* () {
      try {
        const s = Object.assign(Object.assign(Object.assign({}, Ur), t), { prefix: e || "" });
        return { data: yield ie(this.fetch, `${this.url}/object/list/${this.bucketId}`, s, { headers: this.headers }, n), error: null };
      } catch (s) {
        if (N(s))
          return { data: null, error: s };
        throw s;
      }
    });
  }
  encodeMetadata(e) {
    return JSON.stringify(e);
  }
  toBase64(e) {
    return typeof Buffer < "u" ? Buffer.from(e).toString("base64") : btoa(e);
  }
  _getFinalPath(e) {
    return `${this.bucketId}/${e.replace(/^\/+/, "")}`;
  }
  _removeEmptyFolders(e) {
    return e.replace(/^\/|\/$/g, "").replace(/\/+/g, "/");
  }
  transformOptsToQueryString(e) {
    const t = [];
    return e.width && t.push(`width=${e.width}`), e.height && t.push(`height=${e.height}`), e.resize && t.push(`resize=${e.resize}`), e.format && t.push(`format=${e.format}`), e.quality && t.push(`quality=${e.quality}`), t.join("&");
  }
}
const Mr = "2.10.4", Br = { "X-Client-Info": `storage-js/${Mr}` };
var Re = function(i, e, t, n) {
  function s(r) {
    return r instanceof t ? r : new t(function(o) {
      o(r);
    });
  }
  return new (t || (t = Promise))(function(r, o) {
    function a(u) {
      try {
        l(n.next(u));
      } catch (d) {
        o(d);
      }
    }
    function c(u) {
      try {
        l(n.throw(u));
      } catch (d) {
        o(d);
      }
    }
    function l(u) {
      u.done ? r(u.value) : s(u.value).then(a, c);
    }
    l((n = n.apply(i, e || [])).next());
  });
};
class zr {
  constructor(e, t = {}, n, s) {
    const r = new URL(e);
    s != null && s.useNewHostname && /supabase\.(co|in|red)$/.test(r.hostname) && !r.hostname.includes("storage.supabase.") && (r.hostname = r.hostname.replace("supabase.", "storage.supabase.")), this.url = r.href, this.headers = Object.assign(Object.assign({}, Br), t), this.fetch = Js(n);
  }
  /**
   * Retrieves the details of all Storage buckets within an existing project.
   */
  listBuckets() {
    return Re(this, void 0, void 0, function* () {
      try {
        return { data: yield gt(this.fetch, `${this.url}/bucket`, { headers: this.headers }), error: null };
      } catch (e) {
        if (N(e))
          return { data: null, error: e };
        throw e;
      }
    });
  }
  /**
   * Retrieves the details of an existing Storage bucket.
   *
   * @param id The unique identifier of the bucket you would like to retrieve.
   */
  getBucket(e) {
    return Re(this, void 0, void 0, function* () {
      try {
        return { data: yield gt(this.fetch, `${this.url}/bucket/${e}`, { headers: this.headers }), error: null };
      } catch (t) {
        if (N(t))
          return { data: null, error: t };
        throw t;
      }
    });
  }
  /**
   * Creates a new Storage bucket
   *
   * @param id A unique identifier for the bucket you are creating.
   * @param options.public The visibility of the bucket. Public buckets don't require an authorization token to download objects, but still require a valid token for all other operations. By default, buckets are private.
   * @param options.fileSizeLimit specifies the max file size in bytes that can be uploaded to this bucket.
   * The global file size limit takes precedence over this value.
   * The default value is null, which doesn't set a per bucket file size limit.
   * @param options.allowedMimeTypes specifies the allowed mime types that this bucket can accept during upload.
   * The default value is null, which allows files with all mime types to be uploaded.
   * Each mime type specified can be a wildcard, e.g. image/*, or a specific mime type, e.g. image/png.
   * @returns newly created bucket id
   * @param options.type (private-beta) specifies the bucket type. see `BucketType` for more details.
   *   - default bucket type is `STANDARD`
   */
  createBucket(e, t = {
    public: !1
  }) {
    return Re(this, void 0, void 0, function* () {
      try {
        return { data: yield ie(this.fetch, `${this.url}/bucket`, {
          id: e,
          name: e,
          type: t.type,
          public: t.public,
          file_size_limit: t.fileSizeLimit,
          allowed_mime_types: t.allowedMimeTypes
        }, { headers: this.headers }), error: null };
      } catch (n) {
        if (N(n))
          return { data: null, error: n };
        throw n;
      }
    });
  }
  /**
   * Updates a Storage bucket
   *
   * @param id A unique identifier for the bucket you are updating.
   * @param options.public The visibility of the bucket. Public buckets don't require an authorization token to download objects, but still require a valid token for all other operations.
   * @param options.fileSizeLimit specifies the max file size in bytes that can be uploaded to this bucket.
   * The global file size limit takes precedence over this value.
   * The default value is null, which doesn't set a per bucket file size limit.
   * @param options.allowedMimeTypes specifies the allowed mime types that this bucket can accept during upload.
   * The default value is null, which allows files with all mime types to be uploaded.
   * Each mime type specified can be a wildcard, e.g. image/*, or a specific mime type, e.g. image/png.
   */
  updateBucket(e, t) {
    return Re(this, void 0, void 0, function* () {
      try {
        return { data: yield sn(this.fetch, `${this.url}/bucket/${e}`, {
          id: e,
          name: e,
          public: t.public,
          file_size_limit: t.fileSizeLimit,
          allowed_mime_types: t.allowedMimeTypes
        }, { headers: this.headers }), error: null };
      } catch (n) {
        if (N(n))
          return { data: null, error: n };
        throw n;
      }
    });
  }
  /**
   * Removes all objects inside a single bucket.
   *
   * @param id The unique identifier of the bucket you would like to empty.
   */
  emptyBucket(e) {
    return Re(this, void 0, void 0, function* () {
      try {
        return { data: yield ie(this.fetch, `${this.url}/bucket/${e}/empty`, {}, { headers: this.headers }), error: null };
      } catch (t) {
        if (N(t))
          return { data: null, error: t };
        throw t;
      }
    });
  }
  /**
   * Deletes an existing bucket. A bucket can't be deleted with existing objects inside it.
   * You must first `empty()` the bucket.
   *
   * @param id The unique identifier of the bucket you would like to delete.
   */
  deleteBucket(e) {
    return Re(this, void 0, void 0, function* () {
      try {
        return { data: yield Ys(this.fetch, `${this.url}/bucket/${e}`, {}, { headers: this.headers }), error: null };
      } catch (t) {
        if (N(t))
          return { data: null, error: t };
        throw t;
      }
    });
  }
}
class qr extends zr {
  constructor(e, t = {}, n, s) {
    super(e, t, n, s);
  }
  /**
   * Perform file operation in a bucket.
   *
   * @param id The bucket id to operate on.
   */
  from(e) {
    return new Fr(this.url, this.headers, e, this.fetch);
  }
}
const Kr = "2.53.0";
let Qe = "";
typeof Deno < "u" ? Qe = "deno" : typeof document < "u" ? Qe = "web" : typeof navigator < "u" && navigator.product === "ReactNative" ? Qe = "react-native" : Qe = "node";
const Hr = { "X-Client-Info": `supabase-js-${Qe}/${Kr}` }, Wr = {
  headers: Hr
}, Vr = {
  schema: "public"
}, Gr = {
  autoRefreshToken: !0,
  persistSession: !0,
  detectSessionInUrl: !0,
  flowType: "implicit"
}, Jr = {};
var Yr = function(i, e, t, n) {
  function s(r) {
    return r instanceof t ? r : new t(function(o) {
      o(r);
    });
  }
  return new (t || (t = Promise))(function(r, o) {
    function a(u) {
      try {
        l(n.next(u));
      } catch (d) {
        o(d);
      }
    }
    function c(u) {
      try {
        l(n.throw(u));
      } catch (d) {
        o(d);
      }
    }
    function l(u) {
      u.done ? r(u.value) : s(u.value).then(a, c);
    }
    l((n = n.apply(i, e || [])).next());
  });
};
const Xr = (i) => {
  let e;
  return i ? e = i : typeof fetch > "u" ? e = Ds : e = fetch, (...t) => e(...t);
}, Qr = () => typeof Headers > "u" ? js : Headers, Zr = (i, e, t) => {
  const n = Xr(t), s = Qr();
  return (r, o) => Yr(void 0, void 0, void 0, function* () {
    var a;
    const c = (a = yield e()) !== null && a !== void 0 ? a : i;
    let l = new s(o == null ? void 0 : o.headers);
    return l.has("apikey") || l.set("apikey", i), l.has("Authorization") || l.set("Authorization", `Bearer ${c}`), n(r, Object.assign(Object.assign({}, o), { headers: l }));
  });
};
var eo = function(i, e, t, n) {
  function s(r) {
    return r instanceof t ? r : new t(function(o) {
      o(r);
    });
  }
  return new (t || (t = Promise))(function(r, o) {
    function a(u) {
      try {
        l(n.next(u));
      } catch (d) {
        o(d);
      }
    }
    function c(u) {
      try {
        l(n.throw(u));
      } catch (d) {
        o(d);
      }
    }
    function l(u) {
      u.done ? r(u.value) : s(u.value).then(a, c);
    }
    l((n = n.apply(i, e || [])).next());
  });
};
function to(i) {
  return i.endsWith("/") ? i : i + "/";
}
function no(i, e) {
  var t, n;
  const { db: s, auth: r, realtime: o, global: a } = i, { db: c, auth: l, realtime: u, global: d } = e, f = {
    db: Object.assign(Object.assign({}, c), s),
    auth: Object.assign(Object.assign({}, l), r),
    realtime: Object.assign(Object.assign({}, u), o),
    storage: {},
    global: Object.assign(Object.assign(Object.assign({}, d), a), { headers: Object.assign(Object.assign({}, (t = d == null ? void 0 : d.headers) !== null && t !== void 0 ? t : {}), (n = a == null ? void 0 : a.headers) !== null && n !== void 0 ? n : {}) }),
    accessToken: () => eo(this, void 0, void 0, function* () {
      return "";
    })
  };
  return i.accessToken ? f.accessToken = i.accessToken : delete f.accessToken, f;
}
const Xs = "2.71.1", Ue = 30 * 1e3, rn = 3, zt = rn * Ue, so = "http://localhost:9999", io = "supabase.auth.token", ro = { "X-Client-Info": `gotrue-js/${Xs}` }, on = "X-Supabase-Api-Version", Qs = {
  "2024-01-01": {
    timestamp: Date.parse("2024-01-01T00:00:00.0Z"),
    name: "2024-01-01"
  }
}, oo = /^([a-z0-9_-]{4})*($|[a-z0-9_-]{3}$|[a-z0-9_-]{2}$)$/i, ao = 10 * 60 * 1e3;
class In extends Error {
  constructor(e, t, n) {
    super(e), this.__isAuthError = !0, this.name = "AuthError", this.status = t, this.code = n;
  }
}
function C(i) {
  return typeof i == "object" && i !== null && "__isAuthError" in i;
}
class co extends In {
  constructor(e, t, n) {
    super(e, t, n), this.name = "AuthApiError", this.status = t, this.code = n;
  }
}
function lo(i) {
  return C(i) && i.name === "AuthApiError";
}
class Zs extends In {
  constructor(e, t) {
    super(e), this.name = "AuthUnknownError", this.originalError = t;
  }
}
class be extends In {
  constructor(e, t, n, s) {
    super(e, n, s), this.name = t, this.status = n;
  }
}
class ue extends be {
  constructor() {
    super("Auth session missing!", "AuthSessionMissingError", 400, void 0);
  }
}
function uo(i) {
  return C(i) && i.name === "AuthSessionMissingError";
}
class lt extends be {
  constructor() {
    super("Auth session or user missing", "AuthInvalidTokenResponseError", 500, void 0);
  }
}
class ut extends be {
  constructor(e) {
    super(e, "AuthInvalidCredentialsError", 400, void 0);
  }
}
class dt extends be {
  constructor(e, t = null) {
    super(e, "AuthImplicitGrantRedirectError", 500, void 0), this.details = null, this.details = t;
  }
  toJSON() {
    return {
      name: this.name,
      message: this.message,
      status: this.status,
      details: this.details
    };
  }
}
function ho(i) {
  return C(i) && i.name === "AuthImplicitGrantRedirectError";
}
class rs extends be {
  constructor(e, t = null) {
    super(e, "AuthPKCEGrantCodeExchangeError", 500, void 0), this.details = null, this.details = t;
  }
  toJSON() {
    return {
      name: this.name,
      message: this.message,
      status: this.status,
      details: this.details
    };
  }
}
class an extends be {
  constructor(e, t) {
    super(e, "AuthRetryableFetchError", t, void 0);
  }
}
function qt(i) {
  return C(i) && i.name === "AuthRetryableFetchError";
}
class os extends be {
  constructor(e, t, n) {
    super(e, "AuthWeakPasswordError", t, "weak_password"), this.reasons = n;
  }
}
class cn extends be {
  constructor(e) {
    super(e, "AuthInvalidJwtError", 400, "invalid_jwt");
  }
}
const mt = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_".split(""), as = ` 	
\r=`.split(""), fo = (() => {
  const i = new Array(128);
  for (let e = 0; e < i.length; e += 1)
    i[e] = -1;
  for (let e = 0; e < as.length; e += 1)
    i[as[e].charCodeAt(0)] = -2;
  for (let e = 0; e < mt.length; e += 1)
    i[mt[e].charCodeAt(0)] = e;
  return i;
})();
function cs(i, e, t) {
  if (i !== null)
    for (e.queue = e.queue << 8 | i, e.queuedBits += 8; e.queuedBits >= 6; ) {
      const n = e.queue >> e.queuedBits - 6 & 63;
      t(mt[n]), e.queuedBits -= 6;
    }
  else if (e.queuedBits > 0)
    for (e.queue = e.queue << 6 - e.queuedBits, e.queuedBits = 6; e.queuedBits >= 6; ) {
      const n = e.queue >> e.queuedBits - 6 & 63;
      t(mt[n]), e.queuedBits -= 6;
    }
}
function ei(i, e, t) {
  const n = fo[i];
  if (n > -1)
    for (e.queue = e.queue << 6 | n, e.queuedBits += 6; e.queuedBits >= 8; )
      t(e.queue >> e.queuedBits - 8 & 255), e.queuedBits -= 8;
  else {
    if (n === -2)
      return;
    throw new Error(`Invalid Base64-URL character "${String.fromCharCode(i)}"`);
  }
}
function ls(i) {
  const e = [], t = (o) => {
    e.push(String.fromCodePoint(o));
  }, n = {
    utf8seq: 0,
    codepoint: 0
  }, s = { queue: 0, queuedBits: 0 }, r = (o) => {
    mo(o, n, t);
  };
  for (let o = 0; o < i.length; o += 1)
    ei(i.charCodeAt(o), s, r);
  return e.join("");
}
function po(i, e) {
  if (i <= 127) {
    e(i);
    return;
  } else if (i <= 2047) {
    e(192 | i >> 6), e(128 | i & 63);
    return;
  } else if (i <= 65535) {
    e(224 | i >> 12), e(128 | i >> 6 & 63), e(128 | i & 63);
    return;
  } else if (i <= 1114111) {
    e(240 | i >> 18), e(128 | i >> 12 & 63), e(128 | i >> 6 & 63), e(128 | i & 63);
    return;
  }
  throw new Error(`Unrecognized Unicode codepoint: ${i.toString(16)}`);
}
function go(i, e) {
  for (let t = 0; t < i.length; t += 1) {
    let n = i.charCodeAt(t);
    if (n > 55295 && n <= 56319) {
      const s = (n - 55296) * 1024 & 65535;
      n = (i.charCodeAt(t + 1) - 56320 & 65535 | s) + 65536, t += 1;
    }
    po(n, e);
  }
}
function mo(i, e, t) {
  if (e.utf8seq === 0) {
    if (i <= 127) {
      t(i);
      return;
    }
    for (let n = 1; n < 6; n += 1)
      if (!(i >> 7 - n & 1)) {
        e.utf8seq = n;
        break;
      }
    if (e.utf8seq === 2)
      e.codepoint = i & 31;
    else if (e.utf8seq === 3)
      e.codepoint = i & 15;
    else if (e.utf8seq === 4)
      e.codepoint = i & 7;
    else
      throw new Error("Invalid UTF-8 sequence");
    e.utf8seq -= 1;
  } else if (e.utf8seq > 0) {
    if (i <= 127)
      throw new Error("Invalid UTF-8 sequence");
    e.codepoint = e.codepoint << 6 | i & 63, e.utf8seq -= 1, e.utf8seq === 0 && t(e.codepoint);
  }
}
function yo(i) {
  const e = [], t = { queue: 0, queuedBits: 0 }, n = (s) => {
    e.push(s);
  };
  for (let s = 0; s < i.length; s += 1)
    ei(i.charCodeAt(s), t, n);
  return new Uint8Array(e);
}
function vo(i) {
  const e = [];
  return go(i, (t) => e.push(t)), new Uint8Array(e);
}
function bo(i) {
  const e = [], t = { queue: 0, queuedBits: 0 }, n = (s) => {
    e.push(s);
  };
  return i.forEach((s) => cs(s, t, n)), cs(null, t, n), e.join("");
}
function wo(i) {
  return Math.round(Date.now() / 1e3) + i;
}
function _o() {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function(i) {
    const e = Math.random() * 16 | 0;
    return (i == "x" ? e : e & 3 | 8).toString(16);
  });
}
const J = () => typeof window < "u" && typeof document < "u", we = {
  tested: !1,
  writable: !1
}, ti = () => {
  if (!J())
    return !1;
  try {
    if (typeof globalThis.localStorage != "object")
      return !1;
  } catch {
    return !1;
  }
  if (we.tested)
    return we.writable;
  const i = `lswt-${Math.random()}${Math.random()}`;
  try {
    globalThis.localStorage.setItem(i, i), globalThis.localStorage.removeItem(i), we.tested = !0, we.writable = !0;
  } catch {
    we.tested = !0, we.writable = !1;
  }
  return we.writable;
};
function So(i) {
  const e = {}, t = new URL(i);
  if (t.hash && t.hash[0] === "#")
    try {
      new URLSearchParams(t.hash.substring(1)).forEach((s, r) => {
        e[r] = s;
      });
    } catch {
    }
  return t.searchParams.forEach((n, s) => {
    e[s] = n;
  }), e;
}
const ni = (i) => {
  let e;
  return i ? e = i : typeof fetch > "u" ? e = (...t) => Promise.resolve().then(() => Ke).then(({ default: n }) => n(...t)) : e = fetch, (...t) => e(...t);
}, ko = (i) => typeof i == "object" && i !== null && "status" in i && "ok" in i && "json" in i && typeof i.json == "function", Fe = async (i, e, t) => {
  await i.setItem(e, JSON.stringify(t));
}, _e = async (i, e) => {
  const t = await i.getItem(e);
  if (!t)
    return null;
  try {
    return JSON.parse(t);
  } catch {
    return t;
  }
}, ce = async (i, e) => {
  await i.removeItem(e);
};
class Dt {
  constructor() {
    this.promise = new Dt.promiseConstructor((e, t) => {
      this.resolve = e, this.reject = t;
    });
  }
}
Dt.promiseConstructor = Promise;
function Kt(i) {
  const e = i.split(".");
  if (e.length !== 3)
    throw new cn("Invalid JWT structure");
  for (let n = 0; n < e.length; n++)
    if (!oo.test(e[n]))
      throw new cn("JWT not in base64url format");
  return {
    // using base64url lib
    header: JSON.parse(ls(e[0])),
    payload: JSON.parse(ls(e[1])),
    signature: yo(e[2]),
    raw: {
      header: e[0],
      payload: e[1]
    }
  };
}
async function Eo(i) {
  return await new Promise((e) => {
    setTimeout(() => e(null), i);
  });
}
function Co(i, e) {
  return new Promise((n, s) => {
    (async () => {
      for (let r = 0; r < 1 / 0; r++)
        try {
          const o = await i(r);
          if (!e(r, null, o)) {
            n(o);
            return;
          }
        } catch (o) {
          if (!e(r, o)) {
            s(o);
            return;
          }
        }
    })();
  });
}
function xo(i) {
  return ("0" + i.toString(16)).substr(-2);
}
function To() {
  const e = new Uint32Array(56);
  if (typeof crypto > "u") {
    const t = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~", n = t.length;
    let s = "";
    for (let r = 0; r < 56; r++)
      s += t.charAt(Math.floor(Math.random() * n));
    return s;
  }
  return crypto.getRandomValues(e), Array.from(e, xo).join("");
}
async function Io(i) {
  const t = new TextEncoder().encode(i), n = await crypto.subtle.digest("SHA-256", t), s = new Uint8Array(n);
  return Array.from(s).map((r) => String.fromCharCode(r)).join("");
}
async function Ao(i) {
  if (!(typeof crypto < "u" && typeof crypto.subtle < "u" && typeof TextEncoder < "u"))
    return console.warn("WebCrypto API is not supported. Code challenge method will default to use plain instead of sha256."), i;
  const t = await Io(i);
  return btoa(t).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
async function Le(i, e, t = !1) {
  const n = To();
  let s = n;
  t && (s += "/PASSWORD_RECOVERY"), await Fe(i, `${e}-code-verifier`, s);
  const r = await Ao(n);
  return [r, n === r ? "plain" : "s256"];
}
const Po = /^2[0-9]{3}-(0[1-9]|1[0-2])-(0[1-9]|1[0-9]|2[0-9]|3[0-1])$/i;
function Oo(i) {
  const e = i.headers.get(on);
  if (!e || !e.match(Po))
    return null;
  try {
    return /* @__PURE__ */ new Date(`${e}T00:00:00.0Z`);
  } catch {
    return null;
  }
}
function Ro(i) {
  if (!i)
    throw new Error("Missing exp claim");
  const e = Math.floor(Date.now() / 1e3);
  if (i <= e)
    throw new Error("JWT has expired");
}
function Lo(i) {
  switch (i) {
    case "RS256":
      return {
        name: "RSASSA-PKCS1-v1_5",
        hash: { name: "SHA-256" }
      };
    case "ES256":
      return {
        name: "ECDSA",
        namedCurve: "P-256",
        hash: { name: "SHA-256" }
      };
    default:
      throw new Error("Invalid alg claim");
  }
}
const Do = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
function De(i) {
  if (!Do.test(i))
    throw new Error("@supabase/auth-js: Expected parameter to be UUID but is not");
}
function Ht() {
  const i = {};
  return new Proxy(i, {
    get: (e, t) => {
      if (t === "__isUserNotAvailableProxy")
        return !0;
      if (typeof t == "symbol") {
        const n = t.toString();
        if (n === "Symbol(Symbol.toPrimitive)" || n === "Symbol(Symbol.toStringTag)" || n === "Symbol(util.inspect.custom)")
          return;
      }
      throw new Error(`@supabase/auth-js: client was created with userStorage option and there was no user stored in the user storage. Accessing the "${t}" property of the session object is not supported. Please use getUser() instead.`);
    },
    set: (e, t) => {
      throw new Error(`@supabase/auth-js: client was created with userStorage option and there was no user stored in the user storage. Setting the "${t}" property of the session object is not supported. Please use getUser() to fetch a user object you can manipulate.`);
    },
    deleteProperty: (e, t) => {
      throw new Error(`@supabase/auth-js: client was created with userStorage option and there was no user stored in the user storage. Deleting the "${t}" property of the session object is not supported. Please use getUser() to fetch a user object you can manipulate.`);
    }
  });
}
function us(i) {
  return JSON.parse(JSON.stringify(i));
}
var jo = function(i, e) {
  var t = {};
  for (var n in i) Object.prototype.hasOwnProperty.call(i, n) && e.indexOf(n) < 0 && (t[n] = i[n]);
  if (i != null && typeof Object.getOwnPropertySymbols == "function")
    for (var s = 0, n = Object.getOwnPropertySymbols(i); s < n.length; s++)
      e.indexOf(n[s]) < 0 && Object.prototype.propertyIsEnumerable.call(i, n[s]) && (t[n[s]] = i[n[s]]);
  return t;
};
const ke = (i) => i.msg || i.message || i.error_description || i.error || JSON.stringify(i), $o = [502, 503, 504];
async function ds(i) {
  var e;
  if (!ko(i))
    throw new an(ke(i), 0);
  if ($o.includes(i.status))
    throw new an(ke(i), i.status);
  let t;
  try {
    t = await i.json();
  } catch (r) {
    throw new Zs(ke(r), r);
  }
  let n;
  const s = Oo(i);
  if (s && s.getTime() >= Qs["2024-01-01"].timestamp && typeof t == "object" && t && typeof t.code == "string" ? n = t.code : typeof t == "object" && t && typeof t.error_code == "string" && (n = t.error_code), n) {
    if (n === "weak_password")
      throw new os(ke(t), i.status, ((e = t.weak_password) === null || e === void 0 ? void 0 : e.reasons) || []);
    if (n === "session_not_found")
      throw new ue();
  } else if (typeof t == "object" && t && typeof t.weak_password == "object" && t.weak_password && Array.isArray(t.weak_password.reasons) && t.weak_password.reasons.length && t.weak_password.reasons.reduce((r, o) => r && typeof o == "string", !0))
    throw new os(ke(t), i.status, t.weak_password.reasons);
  throw new co(ke(t), i.status || 500, n);
}
const No = (i, e, t, n) => {
  const s = { method: i, headers: (e == null ? void 0 : e.headers) || {} };
  return i === "GET" ? s : (s.headers = Object.assign({ "Content-Type": "application/json;charset=UTF-8" }, e == null ? void 0 : e.headers), s.body = JSON.stringify(n), Object.assign(Object.assign({}, s), t));
};
async function T(i, e, t, n) {
  var s;
  const r = Object.assign({}, n == null ? void 0 : n.headers);
  r[on] || (r[on] = Qs["2024-01-01"].name), n != null && n.jwt && (r.Authorization = `Bearer ${n.jwt}`);
  const o = (s = n == null ? void 0 : n.query) !== null && s !== void 0 ? s : {};
  n != null && n.redirectTo && (o.redirect_to = n.redirectTo);
  const a = Object.keys(o).length ? "?" + new URLSearchParams(o).toString() : "", c = await Uo(i, e, t + a, {
    headers: r,
    noResolveJson: n == null ? void 0 : n.noResolveJson
  }, {}, n == null ? void 0 : n.body);
  return n != null && n.xform ? n == null ? void 0 : n.xform(c) : { data: Object.assign({}, c), error: null };
}
async function Uo(i, e, t, n, s, r) {
  const o = No(e, n, s, r);
  let a;
  try {
    a = await i(t, Object.assign({}, o));
  } catch (c) {
    throw console.error(c), new an(ke(c), 0);
  }
  if (a.ok || await ds(a), n != null && n.noResolveJson)
    return a;
  try {
    return await a.json();
  } catch (c) {
    await ds(c);
  }
}
function te(i) {
  var e;
  let t = null;
  zo(i) && (t = Object.assign({}, i), i.expires_at || (t.expires_at = wo(i.expires_in)));
  const n = (e = i.user) !== null && e !== void 0 ? e : i;
  return { data: { session: t, user: n }, error: null };
}
function hs(i) {
  const e = te(i);
  return !e.error && i.weak_password && typeof i.weak_password == "object" && Array.isArray(i.weak_password.reasons) && i.weak_password.reasons.length && i.weak_password.message && typeof i.weak_password.message == "string" && i.weak_password.reasons.reduce((t, n) => t && typeof n == "string", !0) && (e.data.weak_password = i.weak_password), e;
}
function ge(i) {
  var e;
  return { data: { user: (e = i.user) !== null && e !== void 0 ? e : i }, error: null };
}
function Fo(i) {
  return { data: i, error: null };
}
function Mo(i) {
  const { action_link: e, email_otp: t, hashed_token: n, redirect_to: s, verification_type: r } = i, o = jo(i, ["action_link", "email_otp", "hashed_token", "redirect_to", "verification_type"]), a = {
    action_link: e,
    email_otp: t,
    hashed_token: n,
    redirect_to: s,
    verification_type: r
  }, c = Object.assign({}, o);
  return {
    data: {
      properties: a,
      user: c
    },
    error: null
  };
}
function Bo(i) {
  return i;
}
function zo(i) {
  return i.access_token && i.refresh_token && i.expires_in;
}
const Wt = ["global", "local", "others"];
var qo = function(i, e) {
  var t = {};
  for (var n in i) Object.prototype.hasOwnProperty.call(i, n) && e.indexOf(n) < 0 && (t[n] = i[n]);
  if (i != null && typeof Object.getOwnPropertySymbols == "function")
    for (var s = 0, n = Object.getOwnPropertySymbols(i); s < n.length; s++)
      e.indexOf(n[s]) < 0 && Object.prototype.propertyIsEnumerable.call(i, n[s]) && (t[n[s]] = i[n[s]]);
  return t;
};
class Ko {
  constructor({ url: e = "", headers: t = {}, fetch: n }) {
    this.url = e, this.headers = t, this.fetch = ni(n), this.mfa = {
      listFactors: this._listFactors.bind(this),
      deleteFactor: this._deleteFactor.bind(this)
    };
  }
  /**
   * Removes a logged-in session.
   * @param jwt A valid, logged-in JWT.
   * @param scope The logout sope.
   */
  async signOut(e, t = Wt[0]) {
    if (Wt.indexOf(t) < 0)
      throw new Error(`@supabase/auth-js: Parameter scope must be one of ${Wt.join(", ")}`);
    try {
      return await T(this.fetch, "POST", `${this.url}/logout?scope=${t}`, {
        headers: this.headers,
        jwt: e,
        noResolveJson: !0
      }), { data: null, error: null };
    } catch (n) {
      if (C(n))
        return { data: null, error: n };
      throw n;
    }
  }
  /**
   * Sends an invite link to an email address.
   * @param email The email address of the user.
   * @param options Additional options to be included when inviting.
   */
  async inviteUserByEmail(e, t = {}) {
    try {
      return await T(this.fetch, "POST", `${this.url}/invite`, {
        body: { email: e, data: t.data },
        headers: this.headers,
        redirectTo: t.redirectTo,
        xform: ge
      });
    } catch (n) {
      if (C(n))
        return { data: { user: null }, error: n };
      throw n;
    }
  }
  /**
   * Generates email links and OTPs to be sent via a custom email provider.
   * @param email The user's email.
   * @param options.password User password. For signup only.
   * @param options.data Optional user metadata. For signup only.
   * @param options.redirectTo The redirect url which should be appended to the generated link
   */
  async generateLink(e) {
    try {
      const { options: t } = e, n = qo(e, ["options"]), s = Object.assign(Object.assign({}, n), t);
      return "newEmail" in n && (s.new_email = n == null ? void 0 : n.newEmail, delete s.newEmail), await T(this.fetch, "POST", `${this.url}/admin/generate_link`, {
        body: s,
        headers: this.headers,
        xform: Mo,
        redirectTo: t == null ? void 0 : t.redirectTo
      });
    } catch (t) {
      if (C(t))
        return {
          data: {
            properties: null,
            user: null
          },
          error: t
        };
      throw t;
    }
  }
  // User Admin API
  /**
   * Creates a new user.
   * This function should only be called on a server. Never expose your `service_role` key in the browser.
   */
  async createUser(e) {
    try {
      return await T(this.fetch, "POST", `${this.url}/admin/users`, {
        body: e,
        headers: this.headers,
        xform: ge
      });
    } catch (t) {
      if (C(t))
        return { data: { user: null }, error: t };
      throw t;
    }
  }
  /**
   * Get a list of users.
   *
   * This function should only be called on a server. Never expose your `service_role` key in the browser.
   * @param params An object which supports `page` and `perPage` as numbers, to alter the paginated results.
   */
  async listUsers(e) {
    var t, n, s, r, o, a, c;
    try {
      const l = { nextPage: null, lastPage: 0, total: 0 }, u = await T(this.fetch, "GET", `${this.url}/admin/users`, {
        headers: this.headers,
        noResolveJson: !0,
        query: {
          page: (n = (t = e == null ? void 0 : e.page) === null || t === void 0 ? void 0 : t.toString()) !== null && n !== void 0 ? n : "",
          per_page: (r = (s = e == null ? void 0 : e.perPage) === null || s === void 0 ? void 0 : s.toString()) !== null && r !== void 0 ? r : ""
        },
        xform: Bo
      });
      if (u.error)
        throw u.error;
      const d = await u.json(), f = (o = u.headers.get("x-total-count")) !== null && o !== void 0 ? o : 0, p = (c = (a = u.headers.get("link")) === null || a === void 0 ? void 0 : a.split(",")) !== null && c !== void 0 ? c : [];
      return p.length > 0 && (p.forEach((g) => {
        const v = parseInt(g.split(";")[0].split("=")[1].substring(0, 1)), m = JSON.parse(g.split(";")[1].split("=")[1]);
        l[`${m}Page`] = v;
      }), l.total = parseInt(f)), { data: Object.assign(Object.assign({}, d), l), error: null };
    } catch (l) {
      if (C(l))
        return { data: { users: [] }, error: l };
      throw l;
    }
  }
  /**
   * Get user by id.
   *
   * @param uid The user's unique identifier
   *
   * This function should only be called on a server. Never expose your `service_role` key in the browser.
   */
  async getUserById(e) {
    De(e);
    try {
      return await T(this.fetch, "GET", `${this.url}/admin/users/${e}`, {
        headers: this.headers,
        xform: ge
      });
    } catch (t) {
      if (C(t))
        return { data: { user: null }, error: t };
      throw t;
    }
  }
  /**
   * Updates the user data.
   *
   * @param attributes The data you want to update.
   *
   * This function should only be called on a server. Never expose your `service_role` key in the browser.
   */
  async updateUserById(e, t) {
    De(e);
    try {
      return await T(this.fetch, "PUT", `${this.url}/admin/users/${e}`, {
        body: t,
        headers: this.headers,
        xform: ge
      });
    } catch (n) {
      if (C(n))
        return { data: { user: null }, error: n };
      throw n;
    }
  }
  /**
   * Delete a user. Requires a `service_role` key.
   *
   * @param id The user id you want to remove.
   * @param shouldSoftDelete If true, then the user will be soft-deleted from the auth schema. Soft deletion allows user identification from the hashed user ID but is not reversible.
   * Defaults to false for backward compatibility.
   *
   * This function should only be called on a server. Never expose your `service_role` key in the browser.
   */
  async deleteUser(e, t = !1) {
    De(e);
    try {
      return await T(this.fetch, "DELETE", `${this.url}/admin/users/${e}`, {
        headers: this.headers,
        body: {
          should_soft_delete: t
        },
        xform: ge
      });
    } catch (n) {
      if (C(n))
        return { data: { user: null }, error: n };
      throw n;
    }
  }
  async _listFactors(e) {
    De(e.userId);
    try {
      const { data: t, error: n } = await T(this.fetch, "GET", `${this.url}/admin/users/${e.userId}/factors`, {
        headers: this.headers,
        xform: (s) => ({ data: { factors: s }, error: null })
      });
      return { data: t, error: n };
    } catch (t) {
      if (C(t))
        return { data: null, error: t };
      throw t;
    }
  }
  async _deleteFactor(e) {
    De(e.userId), De(e.id);
    try {
      return { data: await T(this.fetch, "DELETE", `${this.url}/admin/users/${e.userId}/factors/${e.id}`, {
        headers: this.headers
      }), error: null };
    } catch (t) {
      if (C(t))
        return { data: null, error: t };
      throw t;
    }
  }
}
function fs(i = {}) {
  return {
    getItem: (e) => i[e] || null,
    setItem: (e, t) => {
      i[e] = t;
    },
    removeItem: (e) => {
      delete i[e];
    }
  };
}
function Ho() {
  if (typeof globalThis != "object")
    try {
      Object.defineProperty(Object.prototype, "__magic__", {
        get: function() {
          return this;
        },
        configurable: !0
      }), __magic__.globalThis = __magic__, delete Object.prototype.__magic__;
    } catch {
      typeof self < "u" && (self.globalThis = self);
    }
}
const je = {
  /**
   * @experimental
   */
  debug: !!(globalThis && ti() && globalThis.localStorage && globalThis.localStorage.getItem("supabase.gotrue-js.locks.debug") === "true")
};
class si extends Error {
  constructor(e) {
    super(e), this.isAcquireTimeout = !0;
  }
}
class Wo extends si {
}
async function Vo(i, e, t) {
  je.debug && console.log("@supabase/gotrue-js: navigatorLock: acquire lock", i, e);
  const n = new globalThis.AbortController();
  return e > 0 && setTimeout(() => {
    n.abort(), je.debug && console.log("@supabase/gotrue-js: navigatorLock acquire timed out", i);
  }, e), await Promise.resolve().then(() => globalThis.navigator.locks.request(i, e === 0 ? {
    mode: "exclusive",
    ifAvailable: !0
  } : {
    mode: "exclusive",
    signal: n.signal
  }, async (s) => {
    if (s) {
      je.debug && console.log("@supabase/gotrue-js: navigatorLock: acquired", i, s.name);
      try {
        return await t();
      } finally {
        je.debug && console.log("@supabase/gotrue-js: navigatorLock: released", i, s.name);
      }
    } else {
      if (e === 0)
        throw je.debug && console.log("@supabase/gotrue-js: navigatorLock: not immediately available", i), new Wo(`Acquiring an exclusive Navigator LockManager lock "${i}" immediately failed`);
      if (je.debug)
        try {
          const r = await globalThis.navigator.locks.query();
          console.log("@supabase/gotrue-js: Navigator LockManager state", JSON.stringify(r, null, "  "));
        } catch (r) {
          console.warn("@supabase/gotrue-js: Error when querying Navigator LockManager state", r);
        }
      return console.warn("@supabase/gotrue-js: Navigator LockManager returned a null lock when using #request without ifAvailable set to true, it appears this browser is not following the LockManager spec https://developer.mozilla.org/en-US/docs/Web/API/LockManager/request"), await t();
    }
  }));
}
Ho();
const Go = {
  url: so,
  storageKey: io,
  autoRefreshToken: !0,
  persistSession: !0,
  detectSessionInUrl: !0,
  headers: ro,
  flowType: "implicit",
  debug: !1,
  hasCustomAuthorizationHeader: !1
};
async function ps(i, e, t) {
  return await t();
}
const $e = {};
class st {
  /**
   * Create a new client for use in the browser.
   */
  constructor(e) {
    var t, n;
    this.userStorage = null, this.memoryStorage = null, this.stateChangeEmitters = /* @__PURE__ */ new Map(), this.autoRefreshTicker = null, this.visibilityChangedCallback = null, this.refreshingDeferred = null, this.initializePromise = null, this.detectSessionInUrl = !0, this.hasCustomAuthorizationHeader = !1, this.suppressGetSessionWarning = !1, this.lockAcquired = !1, this.pendingInLock = [], this.broadcastChannel = null, this.logger = console.log, this.instanceID = st.nextInstanceID, st.nextInstanceID += 1, this.instanceID > 0 && J() && console.warn("Multiple GoTrueClient instances detected in the same browser context. It is not an error, but this should be avoided as it may produce undefined behavior when used concurrently under the same storage key.");
    const s = Object.assign(Object.assign({}, Go), e);
    if (this.logDebugMessages = !!s.debug, typeof s.debug == "function" && (this.logger = s.debug), this.persistSession = s.persistSession, this.storageKey = s.storageKey, this.autoRefreshToken = s.autoRefreshToken, this.admin = new Ko({
      url: s.url,
      headers: s.headers,
      fetch: s.fetch
    }), this.url = s.url, this.headers = s.headers, this.fetch = ni(s.fetch), this.lock = s.lock || ps, this.detectSessionInUrl = s.detectSessionInUrl, this.flowType = s.flowType, this.hasCustomAuthorizationHeader = s.hasCustomAuthorizationHeader, s.lock ? this.lock = s.lock : J() && (!((t = globalThis == null ? void 0 : globalThis.navigator) === null || t === void 0) && t.locks) ? this.lock = Vo : this.lock = ps, this.jwks || (this.jwks = { keys: [] }, this.jwks_cached_at = Number.MIN_SAFE_INTEGER), this.mfa = {
      verify: this._verify.bind(this),
      enroll: this._enroll.bind(this),
      unenroll: this._unenroll.bind(this),
      challenge: this._challenge.bind(this),
      listFactors: this._listFactors.bind(this),
      challengeAndVerify: this._challengeAndVerify.bind(this),
      getAuthenticatorAssuranceLevel: this._getAuthenticatorAssuranceLevel.bind(this)
    }, this.persistSession ? (s.storage ? this.storage = s.storage : ti() ? this.storage = globalThis.localStorage : (this.memoryStorage = {}, this.storage = fs(this.memoryStorage)), s.userStorage && (this.userStorage = s.userStorage)) : (this.memoryStorage = {}, this.storage = fs(this.memoryStorage)), J() && globalThis.BroadcastChannel && this.persistSession && this.storageKey) {
      try {
        this.broadcastChannel = new globalThis.BroadcastChannel(this.storageKey);
      } catch (r) {
        console.error("Failed to create a new BroadcastChannel, multi-tab state changes will not be available", r);
      }
      (n = this.broadcastChannel) === null || n === void 0 || n.addEventListener("message", async (r) => {
        this._debug("received broadcast notification from other tab or client", r), await this._notifyAllSubscribers(r.data.event, r.data.session, !1);
      });
    }
    this.initialize();
  }
  /**
   * The JWKS used for verifying asymmetric JWTs
   */
  get jwks() {
    var e, t;
    return (t = (e = $e[this.storageKey]) === null || e === void 0 ? void 0 : e.jwks) !== null && t !== void 0 ? t : { keys: [] };
  }
  set jwks(e) {
    $e[this.storageKey] = Object.assign(Object.assign({}, $e[this.storageKey]), { jwks: e });
  }
  get jwks_cached_at() {
    var e, t;
    return (t = (e = $e[this.storageKey]) === null || e === void 0 ? void 0 : e.cachedAt) !== null && t !== void 0 ? t : Number.MIN_SAFE_INTEGER;
  }
  set jwks_cached_at(e) {
    $e[this.storageKey] = Object.assign(Object.assign({}, $e[this.storageKey]), { cachedAt: e });
  }
  _debug(...e) {
    return this.logDebugMessages && this.logger(`GoTrueClient@${this.instanceID} (${Xs}) ${(/* @__PURE__ */ new Date()).toISOString()}`, ...e), this;
  }
  /**
   * Initializes the client session either from the url or from storage.
   * This method is automatically called when instantiating the client, but should also be called
   * manually when checking for an error from an auth redirect (oauth, magiclink, password recovery, etc).
   */
  async initialize() {
    return this.initializePromise ? await this.initializePromise : (this.initializePromise = (async () => await this._acquireLock(-1, async () => await this._initialize()))(), await this.initializePromise);
  }
  /**
   * IMPORTANT:
   * 1. Never throw in this method, as it is called from the constructor
   * 2. Never return a session from this method as it would be cached over
   *    the whole lifetime of the client
   */
  async _initialize() {
    var e;
    try {
      const t = So(window.location.href);
      let n = "none";
      if (this._isImplicitGrantCallback(t) ? n = "implicit" : await this._isPKCECallback(t) && (n = "pkce"), J() && this.detectSessionInUrl && n !== "none") {
        const { data: s, error: r } = await this._getSessionFromURL(t, n);
        if (r) {
          if (this._debug("#_initialize()", "error detecting session from URL", r), ho(r)) {
            const c = (e = r.details) === null || e === void 0 ? void 0 : e.code;
            if (c === "identity_already_exists" || c === "identity_not_found" || c === "single_identity_not_deletable")
              return { error: r };
          }
          return await this._removeSession(), { error: r };
        }
        const { session: o, redirectType: a } = s;
        return this._debug("#_initialize()", "detected session in URL", o, "redirect type", a), await this._saveSession(o), setTimeout(async () => {
          a === "recovery" ? await this._notifyAllSubscribers("PASSWORD_RECOVERY", o) : await this._notifyAllSubscribers("SIGNED_IN", o);
        }, 0), { error: null };
      }
      return await this._recoverAndRefresh(), { error: null };
    } catch (t) {
      return C(t) ? { error: t } : {
        error: new Zs("Unexpected error during initialization", t)
      };
    } finally {
      await this._handleVisibilityChange(), this._debug("#_initialize()", "end");
    }
  }
  /**
   * Creates a new anonymous user.
   *
   * @returns A session where the is_anonymous claim in the access token JWT set to true
   */
  async signInAnonymously(e) {
    var t, n, s;
    try {
      const r = await T(this.fetch, "POST", `${this.url}/signup`, {
        headers: this.headers,
        body: {
          data: (n = (t = e == null ? void 0 : e.options) === null || t === void 0 ? void 0 : t.data) !== null && n !== void 0 ? n : {},
          gotrue_meta_security: { captcha_token: (s = e == null ? void 0 : e.options) === null || s === void 0 ? void 0 : s.captchaToken }
        },
        xform: te
      }), { data: o, error: a } = r;
      if (a || !o)
        return { data: { user: null, session: null }, error: a };
      const c = o.session, l = o.user;
      return o.session && (await this._saveSession(o.session), await this._notifyAllSubscribers("SIGNED_IN", c)), { data: { user: l, session: c }, error: null };
    } catch (r) {
      if (C(r))
        return { data: { user: null, session: null }, error: r };
      throw r;
    }
  }
  /**
   * Creates a new user.
   *
   * Be aware that if a user account exists in the system you may get back an
   * error message that attempts to hide this information from the user.
   * This method has support for PKCE via email signups. The PKCE flow cannot be used when autoconfirm is enabled.
   *
   * @returns A logged-in session if the server has "autoconfirm" ON
   * @returns A user if the server has "autoconfirm" OFF
   */
  async signUp(e) {
    var t, n, s;
    try {
      let r;
      if ("email" in e) {
        const { email: u, password: d, options: f } = e;
        let p = null, g = null;
        this.flowType === "pkce" && ([p, g] = await Le(this.storage, this.storageKey)), r = await T(this.fetch, "POST", `${this.url}/signup`, {
          headers: this.headers,
          redirectTo: f == null ? void 0 : f.emailRedirectTo,
          body: {
            email: u,
            password: d,
            data: (t = f == null ? void 0 : f.data) !== null && t !== void 0 ? t : {},
            gotrue_meta_security: { captcha_token: f == null ? void 0 : f.captchaToken },
            code_challenge: p,
            code_challenge_method: g
          },
          xform: te
        });
      } else if ("phone" in e) {
        const { phone: u, password: d, options: f } = e;
        r = await T(this.fetch, "POST", `${this.url}/signup`, {
          headers: this.headers,
          body: {
            phone: u,
            password: d,
            data: (n = f == null ? void 0 : f.data) !== null && n !== void 0 ? n : {},
            channel: (s = f == null ? void 0 : f.channel) !== null && s !== void 0 ? s : "sms",
            gotrue_meta_security: { captcha_token: f == null ? void 0 : f.captchaToken }
          },
          xform: te
        });
      } else
        throw new ut("You must provide either an email or phone number and a password");
      const { data: o, error: a } = r;
      if (a || !o)
        return { data: { user: null, session: null }, error: a };
      const c = o.session, l = o.user;
      return o.session && (await this._saveSession(o.session), await this._notifyAllSubscribers("SIGNED_IN", c)), { data: { user: l, session: c }, error: null };
    } catch (r) {
      if (C(r))
        return { data: { user: null, session: null }, error: r };
      throw r;
    }
  }
  /**
   * Log in an existing user with an email and password or phone and password.
   *
   * Be aware that you may get back an error message that will not distinguish
   * between the cases where the account does not exist or that the
   * email/phone and password combination is wrong or that the account can only
   * be accessed via social login.
   */
  async signInWithPassword(e) {
    try {
      let t;
      if ("email" in e) {
        const { email: r, password: o, options: a } = e;
        t = await T(this.fetch, "POST", `${this.url}/token?grant_type=password`, {
          headers: this.headers,
          body: {
            email: r,
            password: o,
            gotrue_meta_security: { captcha_token: a == null ? void 0 : a.captchaToken }
          },
          xform: hs
        });
      } else if ("phone" in e) {
        const { phone: r, password: o, options: a } = e;
        t = await T(this.fetch, "POST", `${this.url}/token?grant_type=password`, {
          headers: this.headers,
          body: {
            phone: r,
            password: o,
            gotrue_meta_security: { captcha_token: a == null ? void 0 : a.captchaToken }
          },
          xform: hs
        });
      } else
        throw new ut("You must provide either an email or phone number and a password");
      const { data: n, error: s } = t;
      return s ? { data: { user: null, session: null }, error: s } : !n || !n.session || !n.user ? { data: { user: null, session: null }, error: new lt() } : (n.session && (await this._saveSession(n.session), await this._notifyAllSubscribers("SIGNED_IN", n.session)), {
        data: Object.assign({ user: n.user, session: n.session }, n.weak_password ? { weakPassword: n.weak_password } : null),
        error: s
      });
    } catch (t) {
      if (C(t))
        return { data: { user: null, session: null }, error: t };
      throw t;
    }
  }
  /**
   * Log in an existing user via a third-party provider.
   * This method supports the PKCE flow.
   */
  async signInWithOAuth(e) {
    var t, n, s, r;
    return await this._handleProviderSignIn(e.provider, {
      redirectTo: (t = e.options) === null || t === void 0 ? void 0 : t.redirectTo,
      scopes: (n = e.options) === null || n === void 0 ? void 0 : n.scopes,
      queryParams: (s = e.options) === null || s === void 0 ? void 0 : s.queryParams,
      skipBrowserRedirect: (r = e.options) === null || r === void 0 ? void 0 : r.skipBrowserRedirect
    });
  }
  /**
   * Log in an existing user by exchanging an Auth Code issued during the PKCE flow.
   */
  async exchangeCodeForSession(e) {
    return await this.initializePromise, this._acquireLock(-1, async () => this._exchangeCodeForSession(e));
  }
  /**
   * Signs in a user by verifying a message signed by the user's private key.
   * Only Solana supported at this time, using the Sign in with Solana standard.
   */
  async signInWithWeb3(e) {
    const { chain: t } = e;
    if (t === "solana")
      return await this.signInWithSolana(e);
    throw new Error(`@supabase/auth-js: Unsupported chain "${t}"`);
  }
  async signInWithSolana(e) {
    var t, n, s, r, o, a, c, l, u, d, f, p;
    let g, v;
    if ("message" in e)
      g = e.message, v = e.signature;
    else {
      const { chain: m, wallet: S, statement: k, options: y } = e;
      let _;
      if (J())
        if (typeof S == "object")
          _ = S;
        else {
          const b = window;
          if ("solana" in b && typeof b.solana == "object" && ("signIn" in b.solana && typeof b.solana.signIn == "function" || "signMessage" in b.solana && typeof b.solana.signMessage == "function"))
            _ = b.solana;
          else
            throw new Error("@supabase/auth-js: No compatible Solana wallet interface on the window object (window.solana) detected. Make sure the user already has a wallet installed and connected for this app. Prefer passing the wallet interface object directly to signInWithWeb3({ chain: 'solana', wallet: resolvedUserWallet }) instead.");
        }
      else {
        if (typeof S != "object" || !(y != null && y.url))
          throw new Error("@supabase/auth-js: Both wallet and url must be specified in non-browser environments.");
        _ = S;
      }
      const A = new URL((t = y == null ? void 0 : y.url) !== null && t !== void 0 ? t : window.location.href);
      if ("signIn" in _ && _.signIn) {
        const b = await _.signIn(Object.assign(Object.assign(Object.assign({ issuedAt: (/* @__PURE__ */ new Date()).toISOString() }, y == null ? void 0 : y.signInWithSolana), {
          // non-overridable properties
          version: "1",
          domain: A.host,
          uri: A.href
        }), k ? { statement: k } : null));
        let x;
        if (Array.isArray(b) && b[0] && typeof b[0] == "object")
          x = b[0];
        else if (b && typeof b == "object" && "signedMessage" in b && "signature" in b)
          x = b;
        else
          throw new Error("@supabase/auth-js: Wallet method signIn() returned unrecognized value");
        if ("signedMessage" in x && "signature" in x && (typeof x.signedMessage == "string" || x.signedMessage instanceof Uint8Array) && x.signature instanceof Uint8Array)
          g = typeof x.signedMessage == "string" ? x.signedMessage : new TextDecoder().decode(x.signedMessage), v = x.signature;
        else
          throw new Error("@supabase/auth-js: Wallet method signIn() API returned object without signedMessage and signature fields");
      } else {
        if (!("signMessage" in _) || typeof _.signMessage != "function" || !("publicKey" in _) || typeof _ != "object" || !_.publicKey || !("toBase58" in _.publicKey) || typeof _.publicKey.toBase58 != "function")
          throw new Error("@supabase/auth-js: Wallet does not have a compatible signMessage() and publicKey.toBase58() API");
        g = [
          `${A.host} wants you to sign in with your Solana account:`,
          _.publicKey.toBase58(),
          ...k ? ["", k, ""] : [""],
          "Version: 1",
          `URI: ${A.href}`,
          `Issued At: ${(s = (n = y == null ? void 0 : y.signInWithSolana) === null || n === void 0 ? void 0 : n.issuedAt) !== null && s !== void 0 ? s : (/* @__PURE__ */ new Date()).toISOString()}`,
          ...!((r = y == null ? void 0 : y.signInWithSolana) === null || r === void 0) && r.notBefore ? [`Not Before: ${y.signInWithSolana.notBefore}`] : [],
          ...!((o = y == null ? void 0 : y.signInWithSolana) === null || o === void 0) && o.expirationTime ? [`Expiration Time: ${y.signInWithSolana.expirationTime}`] : [],
          ...!((a = y == null ? void 0 : y.signInWithSolana) === null || a === void 0) && a.chainId ? [`Chain ID: ${y.signInWithSolana.chainId}`] : [],
          ...!((c = y == null ? void 0 : y.signInWithSolana) === null || c === void 0) && c.nonce ? [`Nonce: ${y.signInWithSolana.nonce}`] : [],
          ...!((l = y == null ? void 0 : y.signInWithSolana) === null || l === void 0) && l.requestId ? [`Request ID: ${y.signInWithSolana.requestId}`] : [],
          ...!((d = (u = y == null ? void 0 : y.signInWithSolana) === null || u === void 0 ? void 0 : u.resources) === null || d === void 0) && d.length ? [
            "Resources",
            ...y.signInWithSolana.resources.map((x) => `- ${x}`)
          ] : []
        ].join(`
`);
        const b = await _.signMessage(new TextEncoder().encode(g), "utf8");
        if (!b || !(b instanceof Uint8Array))
          throw new Error("@supabase/auth-js: Wallet signMessage() API returned an recognized value");
        v = b;
      }
    }
    try {
      const { data: m, error: S } = await T(this.fetch, "POST", `${this.url}/token?grant_type=web3`, {
        headers: this.headers,
        body: Object.assign({ chain: "solana", message: g, signature: bo(v) }, !((f = e.options) === null || f === void 0) && f.captchaToken ? { gotrue_meta_security: { captcha_token: (p = e.options) === null || p === void 0 ? void 0 : p.captchaToken } } : null),
        xform: te
      });
      if (S)
        throw S;
      return !m || !m.session || !m.user ? {
        data: { user: null, session: null },
        error: new lt()
      } : (m.session && (await this._saveSession(m.session), await this._notifyAllSubscribers("SIGNED_IN", m.session)), { data: Object.assign({}, m), error: S });
    } catch (m) {
      if (C(m))
        return { data: { user: null, session: null }, error: m };
      throw m;
    }
  }
  async _exchangeCodeForSession(e) {
    const t = await _e(this.storage, `${this.storageKey}-code-verifier`), [n, s] = (t ?? "").split("/");
    try {
      const { data: r, error: o } = await T(this.fetch, "POST", `${this.url}/token?grant_type=pkce`, {
        headers: this.headers,
        body: {
          auth_code: e,
          code_verifier: n
        },
        xform: te
      });
      if (await ce(this.storage, `${this.storageKey}-code-verifier`), o)
        throw o;
      return !r || !r.session || !r.user ? {
        data: { user: null, session: null, redirectType: null },
        error: new lt()
      } : (r.session && (await this._saveSession(r.session), await this._notifyAllSubscribers("SIGNED_IN", r.session)), { data: Object.assign(Object.assign({}, r), { redirectType: s ?? null }), error: o });
    } catch (r) {
      if (C(r))
        return { data: { user: null, session: null, redirectType: null }, error: r };
      throw r;
    }
  }
  /**
   * Allows signing in with an OIDC ID token. The authentication provider used
   * should be enabled and configured.
   */
  async signInWithIdToken(e) {
    try {
      const { options: t, provider: n, token: s, access_token: r, nonce: o } = e, a = await T(this.fetch, "POST", `${this.url}/token?grant_type=id_token`, {
        headers: this.headers,
        body: {
          provider: n,
          id_token: s,
          access_token: r,
          nonce: o,
          gotrue_meta_security: { captcha_token: t == null ? void 0 : t.captchaToken }
        },
        xform: te
      }), { data: c, error: l } = a;
      return l ? { data: { user: null, session: null }, error: l } : !c || !c.session || !c.user ? {
        data: { user: null, session: null },
        error: new lt()
      } : (c.session && (await this._saveSession(c.session), await this._notifyAllSubscribers("SIGNED_IN", c.session)), { data: c, error: l });
    } catch (t) {
      if (C(t))
        return { data: { user: null, session: null }, error: t };
      throw t;
    }
  }
  /**
   * Log in a user using magiclink or a one-time password (OTP).
   *
   * If the `{{ .ConfirmationURL }}` variable is specified in the email template, a magiclink will be sent.
   * If the `{{ .Token }}` variable is specified in the email template, an OTP will be sent.
   * If you're using phone sign-ins, only an OTP will be sent. You won't be able to send a magiclink for phone sign-ins.
   *
   * Be aware that you may get back an error message that will not distinguish
   * between the cases where the account does not exist or, that the account
   * can only be accessed via social login.
   *
   * Do note that you will need to configure a Whatsapp sender on Twilio
   * if you are using phone sign in with the 'whatsapp' channel. The whatsapp
   * channel is not supported on other providers
   * at this time.
   * This method supports PKCE when an email is passed.
   */
  async signInWithOtp(e) {
    var t, n, s, r, o;
    try {
      if ("email" in e) {
        const { email: a, options: c } = e;
        let l = null, u = null;
        this.flowType === "pkce" && ([l, u] = await Le(this.storage, this.storageKey));
        const { error: d } = await T(this.fetch, "POST", `${this.url}/otp`, {
          headers: this.headers,
          body: {
            email: a,
            data: (t = c == null ? void 0 : c.data) !== null && t !== void 0 ? t : {},
            create_user: (n = c == null ? void 0 : c.shouldCreateUser) !== null && n !== void 0 ? n : !0,
            gotrue_meta_security: { captcha_token: c == null ? void 0 : c.captchaToken },
            code_challenge: l,
            code_challenge_method: u
          },
          redirectTo: c == null ? void 0 : c.emailRedirectTo
        });
        return { data: { user: null, session: null }, error: d };
      }
      if ("phone" in e) {
        const { phone: a, options: c } = e, { data: l, error: u } = await T(this.fetch, "POST", `${this.url}/otp`, {
          headers: this.headers,
          body: {
            phone: a,
            data: (s = c == null ? void 0 : c.data) !== null && s !== void 0 ? s : {},
            create_user: (r = c == null ? void 0 : c.shouldCreateUser) !== null && r !== void 0 ? r : !0,
            gotrue_meta_security: { captcha_token: c == null ? void 0 : c.captchaToken },
            channel: (o = c == null ? void 0 : c.channel) !== null && o !== void 0 ? o : "sms"
          }
        });
        return { data: { user: null, session: null, messageId: l == null ? void 0 : l.message_id }, error: u };
      }
      throw new ut("You must provide either an email or phone number.");
    } catch (a) {
      if (C(a))
        return { data: { user: null, session: null }, error: a };
      throw a;
    }
  }
  /**
   * Log in a user given a User supplied OTP or TokenHash received through mobile or email.
   */
  async verifyOtp(e) {
    var t, n;
    try {
      let s, r;
      "options" in e && (s = (t = e.options) === null || t === void 0 ? void 0 : t.redirectTo, r = (n = e.options) === null || n === void 0 ? void 0 : n.captchaToken);
      const { data: o, error: a } = await T(this.fetch, "POST", `${this.url}/verify`, {
        headers: this.headers,
        body: Object.assign(Object.assign({}, e), { gotrue_meta_security: { captcha_token: r } }),
        redirectTo: s,
        xform: te
      });
      if (a)
        throw a;
      if (!o)
        throw new Error("An error occurred on token verification.");
      const c = o.session, l = o.user;
      return c != null && c.access_token && (await this._saveSession(c), await this._notifyAllSubscribers(e.type == "recovery" ? "PASSWORD_RECOVERY" : "SIGNED_IN", c)), { data: { user: l, session: c }, error: null };
    } catch (s) {
      if (C(s))
        return { data: { user: null, session: null }, error: s };
      throw s;
    }
  }
  /**
   * Attempts a single-sign on using an enterprise Identity Provider. A
   * successful SSO attempt will redirect the current page to the identity
   * provider authorization page. The redirect URL is implementation and SSO
   * protocol specific.
   *
   * You can use it by providing a SSO domain. Typically you can extract this
   * domain by asking users for their email address. If this domain is
   * registered on the Auth instance the redirect will use that organization's
   * currently active SSO Identity Provider for the login.
   *
   * If you have built an organization-specific login page, you can use the
   * organization's SSO Identity Provider UUID directly instead.
   */
  async signInWithSSO(e) {
    var t, n, s;
    try {
      let r = null, o = null;
      return this.flowType === "pkce" && ([r, o] = await Le(this.storage, this.storageKey)), await T(this.fetch, "POST", `${this.url}/sso`, {
        body: Object.assign(Object.assign(Object.assign(Object.assign(Object.assign({}, "providerId" in e ? { provider_id: e.providerId } : null), "domain" in e ? { domain: e.domain } : null), { redirect_to: (n = (t = e.options) === null || t === void 0 ? void 0 : t.redirectTo) !== null && n !== void 0 ? n : void 0 }), !((s = e == null ? void 0 : e.options) === null || s === void 0) && s.captchaToken ? { gotrue_meta_security: { captcha_token: e.options.captchaToken } } : null), { skip_http_redirect: !0, code_challenge: r, code_challenge_method: o }),
        headers: this.headers,
        xform: Fo
      });
    } catch (r) {
      if (C(r))
        return { data: null, error: r };
      throw r;
    }
  }
  /**
   * Sends a reauthentication OTP to the user's email or phone number.
   * Requires the user to be signed-in.
   */
  async reauthenticate() {
    return await this.initializePromise, await this._acquireLock(-1, async () => await this._reauthenticate());
  }
  async _reauthenticate() {
    try {
      return await this._useSession(async (e) => {
        const { data: { session: t }, error: n } = e;
        if (n)
          throw n;
        if (!t)
          throw new ue();
        const { error: s } = await T(this.fetch, "GET", `${this.url}/reauthenticate`, {
          headers: this.headers,
          jwt: t.access_token
        });
        return { data: { user: null, session: null }, error: s };
      });
    } catch (e) {
      if (C(e))
        return { data: { user: null, session: null }, error: e };
      throw e;
    }
  }
  /**
   * Resends an existing signup confirmation email, email change email, SMS OTP or phone change OTP.
   */
  async resend(e) {
    try {
      const t = `${this.url}/resend`;
      if ("email" in e) {
        const { email: n, type: s, options: r } = e, { error: o } = await T(this.fetch, "POST", t, {
          headers: this.headers,
          body: {
            email: n,
            type: s,
            gotrue_meta_security: { captcha_token: r == null ? void 0 : r.captchaToken }
          },
          redirectTo: r == null ? void 0 : r.emailRedirectTo
        });
        return { data: { user: null, session: null }, error: o };
      } else if ("phone" in e) {
        const { phone: n, type: s, options: r } = e, { data: o, error: a } = await T(this.fetch, "POST", t, {
          headers: this.headers,
          body: {
            phone: n,
            type: s,
            gotrue_meta_security: { captcha_token: r == null ? void 0 : r.captchaToken }
          }
        });
        return { data: { user: null, session: null, messageId: o == null ? void 0 : o.message_id }, error: a };
      }
      throw new ut("You must provide either an email or phone number and a type");
    } catch (t) {
      if (C(t))
        return { data: { user: null, session: null }, error: t };
      throw t;
    }
  }
  /**
   * Returns the session, refreshing it if necessary.
   *
   * The session returned can be null if the session is not detected which can happen in the event a user is not signed-in or has logged out.
   *
   * **IMPORTANT:** This method loads values directly from the storage attached
   * to the client. If that storage is based on request cookies for example,
   * the values in it may not be authentic and therefore it's strongly advised
   * against using this method and its results in such circumstances. A warning
   * will be emitted if this is detected. Use {@link #getUser()} instead.
   */
  async getSession() {
    return await this.initializePromise, await this._acquireLock(-1, async () => this._useSession(async (t) => t));
  }
  /**
   * Acquires a global lock based on the storage key.
   */
  async _acquireLock(e, t) {
    this._debug("#_acquireLock", "begin", e);
    try {
      if (this.lockAcquired) {
        const n = this.pendingInLock.length ? this.pendingInLock[this.pendingInLock.length - 1] : Promise.resolve(), s = (async () => (await n, await t()))();
        return this.pendingInLock.push((async () => {
          try {
            await s;
          } catch {
          }
        })()), s;
      }
      return await this.lock(`lock:${this.storageKey}`, e, async () => {
        this._debug("#_acquireLock", "lock acquired for storage key", this.storageKey);
        try {
          this.lockAcquired = !0;
          const n = t();
          for (this.pendingInLock.push((async () => {
            try {
              await n;
            } catch {
            }
          })()), await n; this.pendingInLock.length; ) {
            const s = [...this.pendingInLock];
            await Promise.all(s), this.pendingInLock.splice(0, s.length);
          }
          return await n;
        } finally {
          this._debug("#_acquireLock", "lock released for storage key", this.storageKey), this.lockAcquired = !1;
        }
      });
    } finally {
      this._debug("#_acquireLock", "end");
    }
  }
  /**
   * Use instead of {@link #getSession} inside the library. It is
   * semantically usually what you want, as getting a session involves some
   * processing afterwards that requires only one client operating on the
   * session at once across multiple tabs or processes.
   */
  async _useSession(e) {
    this._debug("#_useSession", "begin");
    try {
      const t = await this.__loadSession();
      return await e(t);
    } finally {
      this._debug("#_useSession", "end");
    }
  }
  /**
   * NEVER USE DIRECTLY!
   *
   * Always use {@link #_useSession}.
   */
  async __loadSession() {
    this._debug("#__loadSession()", "begin"), this.lockAcquired || this._debug("#__loadSession()", "used outside of an acquired lock!", new Error().stack);
    try {
      let e = null;
      const t = await _e(this.storage, this.storageKey);
      if (this._debug("#getSession()", "session from storage", t), t !== null && (this._isValidSession(t) ? e = t : (this._debug("#getSession()", "session from storage is not valid"), await this._removeSession())), !e)
        return { data: { session: null }, error: null };
      const n = e.expires_at ? e.expires_at * 1e3 - Date.now() < zt : !1;
      if (this._debug("#__loadSession()", `session has${n ? "" : " not"} expired`, "expires_at", e.expires_at), !n) {
        if (this.userStorage) {
          const o = await _e(this.userStorage, this.storageKey + "-user");
          o != null && o.user ? e.user = o.user : e.user = Ht();
        }
        if (this.storage.isServer && e.user) {
          let o = this.suppressGetSessionWarning;
          e = new Proxy(e, {
            get: (c, l, u) => (!o && l === "user" && (console.warn("Using the user object as returned from supabase.auth.getSession() or from some supabase.auth.onAuthStateChange() events could be insecure! This value comes directly from the storage medium (usually cookies on the server) and may not be authentic. Use supabase.auth.getUser() instead which authenticates the data by contacting the Supabase Auth server."), o = !0, this.suppressGetSessionWarning = !0), Reflect.get(c, l, u))
          });
        }
        return { data: { session: e }, error: null };
      }
      const { session: s, error: r } = await this._callRefreshToken(e.refresh_token);
      return r ? { data: { session: null }, error: r } : { data: { session: s }, error: null };
    } finally {
      this._debug("#__loadSession()", "end");
    }
  }
  /**
   * Gets the current user details if there is an existing session. This method
   * performs a network request to the Supabase Auth server, so the returned
   * value is authentic and can be used to base authorization rules on.
   *
   * @param jwt Takes in an optional access token JWT. If no JWT is provided, the JWT from the current session is used.
   */
  async getUser(e) {
    return e ? await this._getUser(e) : (await this.initializePromise, await this._acquireLock(-1, async () => await this._getUser()));
  }
  async _getUser(e) {
    try {
      return e ? await T(this.fetch, "GET", `${this.url}/user`, {
        headers: this.headers,
        jwt: e,
        xform: ge
      }) : await this._useSession(async (t) => {
        var n, s, r;
        const { data: o, error: a } = t;
        if (a)
          throw a;
        return !(!((n = o.session) === null || n === void 0) && n.access_token) && !this.hasCustomAuthorizationHeader ? { data: { user: null }, error: new ue() } : await T(this.fetch, "GET", `${this.url}/user`, {
          headers: this.headers,
          jwt: (r = (s = o.session) === null || s === void 0 ? void 0 : s.access_token) !== null && r !== void 0 ? r : void 0,
          xform: ge
        });
      });
    } catch (t) {
      if (C(t))
        return uo(t) && (await this._removeSession(), await ce(this.storage, `${this.storageKey}-code-verifier`)), { data: { user: null }, error: t };
      throw t;
    }
  }
  /**
   * Updates user data for a logged in user.
   */
  async updateUser(e, t = {}) {
    return await this.initializePromise, await this._acquireLock(-1, async () => await this._updateUser(e, t));
  }
  async _updateUser(e, t = {}) {
    try {
      return await this._useSession(async (n) => {
        const { data: s, error: r } = n;
        if (r)
          throw r;
        if (!s.session)
          throw new ue();
        const o = s.session;
        let a = null, c = null;
        this.flowType === "pkce" && e.email != null && ([a, c] = await Le(this.storage, this.storageKey));
        const { data: l, error: u } = await T(this.fetch, "PUT", `${this.url}/user`, {
          headers: this.headers,
          redirectTo: t == null ? void 0 : t.emailRedirectTo,
          body: Object.assign(Object.assign({}, e), { code_challenge: a, code_challenge_method: c }),
          jwt: o.access_token,
          xform: ge
        });
        if (u)
          throw u;
        return o.user = l.user, await this._saveSession(o), await this._notifyAllSubscribers("USER_UPDATED", o), { data: { user: o.user }, error: null };
      });
    } catch (n) {
      if (C(n))
        return { data: { user: null }, error: n };
      throw n;
    }
  }
  /**
   * Sets the session data from the current session. If the current session is expired, setSession will take care of refreshing it to obtain a new session.
   * If the refresh token or access token in the current session is invalid, an error will be thrown.
   * @param currentSession The current session that minimally contains an access token and refresh token.
   */
  async setSession(e) {
    return await this.initializePromise, await this._acquireLock(-1, async () => await this._setSession(e));
  }
  async _setSession(e) {
    try {
      if (!e.access_token || !e.refresh_token)
        throw new ue();
      const t = Date.now() / 1e3;
      let n = t, s = !0, r = null;
      const { payload: o } = Kt(e.access_token);
      if (o.exp && (n = o.exp, s = n <= t), s) {
        const { session: a, error: c } = await this._callRefreshToken(e.refresh_token);
        if (c)
          return { data: { user: null, session: null }, error: c };
        if (!a)
          return { data: { user: null, session: null }, error: null };
        r = a;
      } else {
        const { data: a, error: c } = await this._getUser(e.access_token);
        if (c)
          throw c;
        r = {
          access_token: e.access_token,
          refresh_token: e.refresh_token,
          user: a.user,
          token_type: "bearer",
          expires_in: n - t,
          expires_at: n
        }, await this._saveSession(r), await this._notifyAllSubscribers("SIGNED_IN", r);
      }
      return { data: { user: r.user, session: r }, error: null };
    } catch (t) {
      if (C(t))
        return { data: { session: null, user: null }, error: t };
      throw t;
    }
  }
  /**
   * Returns a new session, regardless of expiry status.
   * Takes in an optional current session. If not passed in, then refreshSession() will attempt to retrieve it from getSession().
   * If the current session's refresh token is invalid, an error will be thrown.
   * @param currentSession The current session. If passed in, it must contain a refresh token.
   */
  async refreshSession(e) {
    return await this.initializePromise, await this._acquireLock(-1, async () => await this._refreshSession(e));
  }
  async _refreshSession(e) {
    try {
      return await this._useSession(async (t) => {
        var n;
        if (!e) {
          const { data: o, error: a } = t;
          if (a)
            throw a;
          e = (n = o.session) !== null && n !== void 0 ? n : void 0;
        }
        if (!(e != null && e.refresh_token))
          throw new ue();
        const { session: s, error: r } = await this._callRefreshToken(e.refresh_token);
        return r ? { data: { user: null, session: null }, error: r } : s ? { data: { user: s.user, session: s }, error: null } : { data: { user: null, session: null }, error: null };
      });
    } catch (t) {
      if (C(t))
        return { data: { user: null, session: null }, error: t };
      throw t;
    }
  }
  /**
   * Gets the session data from a URL string
   */
  async _getSessionFromURL(e, t) {
    try {
      if (!J())
        throw new dt("No browser detected.");
      if (e.error || e.error_description || e.error_code)
        throw new dt(e.error_description || "Error in URL with unspecified error_description", {
          error: e.error || "unspecified_error",
          code: e.error_code || "unspecified_code"
        });
      switch (t) {
        case "implicit":
          if (this.flowType === "pkce")
            throw new rs("Not a valid PKCE flow url.");
          break;
        case "pkce":
          if (this.flowType === "implicit")
            throw new dt("Not a valid implicit grant flow url.");
          break;
        default:
      }
      if (t === "pkce") {
        if (this._debug("#_initialize()", "begin", "is PKCE flow", !0), !e.code)
          throw new rs("No code detected.");
        const { data: k, error: y } = await this._exchangeCodeForSession(e.code);
        if (y)
          throw y;
        const _ = new URL(window.location.href);
        return _.searchParams.delete("code"), window.history.replaceState(window.history.state, "", _.toString()), { data: { session: k.session, redirectType: null }, error: null };
      }
      const { provider_token: n, provider_refresh_token: s, access_token: r, refresh_token: o, expires_in: a, expires_at: c, token_type: l } = e;
      if (!r || !a || !o || !l)
        throw new dt("No session defined in URL");
      const u = Math.round(Date.now() / 1e3), d = parseInt(a);
      let f = u + d;
      c && (f = parseInt(c));
      const p = f - u;
      p * 1e3 <= Ue && console.warn(`@supabase/gotrue-js: Session as retrieved from URL expires in ${p}s, should have been closer to ${d}s`);
      const g = f - d;
      u - g >= 120 ? console.warn("@supabase/gotrue-js: Session as retrieved from URL was issued over 120s ago, URL could be stale", g, f, u) : u - g < 0 && console.warn("@supabase/gotrue-js: Session as retrieved from URL was issued in the future? Check the device clock for skew", g, f, u);
      const { data: v, error: m } = await this._getUser(r);
      if (m)
        throw m;
      const S = {
        provider_token: n,
        provider_refresh_token: s,
        access_token: r,
        expires_in: d,
        expires_at: f,
        refresh_token: o,
        token_type: l,
        user: v.user
      };
      return window.location.hash = "", this._debug("#_getSessionFromURL()", "clearing window.location.hash"), { data: { session: S, redirectType: e.type }, error: null };
    } catch (n) {
      if (C(n))
        return { data: { session: null, redirectType: null }, error: n };
      throw n;
    }
  }
  /**
   * Checks if the current URL contains parameters given by an implicit oauth grant flow (https://www.rfc-editor.org/rfc/rfc6749.html#section-4.2)
   */
  _isImplicitGrantCallback(e) {
    return !!(e.access_token || e.error_description);
  }
  /**
   * Checks if the current URL and backing storage contain parameters given by a PKCE flow
   */
  async _isPKCECallback(e) {
    const t = await _e(this.storage, `${this.storageKey}-code-verifier`);
    return !!(e.code && t);
  }
  /**
   * Inside a browser context, `signOut()` will remove the logged in user from the browser session and log them out - removing all items from localstorage and then trigger a `"SIGNED_OUT"` event.
   *
   * For server-side management, you can revoke all refresh tokens for a user by passing a user's JWT through to `auth.api.signOut(JWT: string)`.
   * There is no way to revoke a user's access token jwt until it expires. It is recommended to set a shorter expiry on the jwt for this reason.
   *
   * If using `others` scope, no `SIGNED_OUT` event is fired!
   */
  async signOut(e = { scope: "global" }) {
    return await this.initializePromise, await this._acquireLock(-1, async () => await this._signOut(e));
  }
  async _signOut({ scope: e } = { scope: "global" }) {
    return await this._useSession(async (t) => {
      var n;
      const { data: s, error: r } = t;
      if (r)
        return { error: r };
      const o = (n = s.session) === null || n === void 0 ? void 0 : n.access_token;
      if (o) {
        const { error: a } = await this.admin.signOut(o, e);
        if (a && !(lo(a) && (a.status === 404 || a.status === 401 || a.status === 403)))
          return { error: a };
      }
      return e !== "others" && (await this._removeSession(), await ce(this.storage, `${this.storageKey}-code-verifier`)), { error: null };
    });
  }
  /**
   * Receive a notification every time an auth event happens.
   * @param callback A callback function to be invoked when an auth event happens.
   */
  onAuthStateChange(e) {
    const t = _o(), n = {
      id: t,
      callback: e,
      unsubscribe: () => {
        this._debug("#unsubscribe()", "state change callback with id removed", t), this.stateChangeEmitters.delete(t);
      }
    };
    return this._debug("#onAuthStateChange()", "registered callback with id", t), this.stateChangeEmitters.set(t, n), (async () => (await this.initializePromise, await this._acquireLock(-1, async () => {
      this._emitInitialSession(t);
    })))(), { data: { subscription: n } };
  }
  async _emitInitialSession(e) {
    return await this._useSession(async (t) => {
      var n, s;
      try {
        const { data: { session: r }, error: o } = t;
        if (o)
          throw o;
        await ((n = this.stateChangeEmitters.get(e)) === null || n === void 0 ? void 0 : n.callback("INITIAL_SESSION", r)), this._debug("INITIAL_SESSION", "callback id", e, "session", r);
      } catch (r) {
        await ((s = this.stateChangeEmitters.get(e)) === null || s === void 0 ? void 0 : s.callback("INITIAL_SESSION", null)), this._debug("INITIAL_SESSION", "callback id", e, "error", r), console.error(r);
      }
    });
  }
  /**
   * Sends a password reset request to an email address. This method supports the PKCE flow.
   *
   * @param email The email address of the user.
   * @param options.redirectTo The URL to send the user to after they click the password reset link.
   * @param options.captchaToken Verification token received when the user completes the captcha on the site.
   */
  async resetPasswordForEmail(e, t = {}) {
    let n = null, s = null;
    this.flowType === "pkce" && ([n, s] = await Le(
      this.storage,
      this.storageKey,
      !0
      // isPasswordRecovery
    ));
    try {
      return await T(this.fetch, "POST", `${this.url}/recover`, {
        body: {
          email: e,
          code_challenge: n,
          code_challenge_method: s,
          gotrue_meta_security: { captcha_token: t.captchaToken }
        },
        headers: this.headers,
        redirectTo: t.redirectTo
      });
    } catch (r) {
      if (C(r))
        return { data: null, error: r };
      throw r;
    }
  }
  /**
   * Gets all the identities linked to a user.
   */
  async getUserIdentities() {
    var e;
    try {
      const { data: t, error: n } = await this.getUser();
      if (n)
        throw n;
      return { data: { identities: (e = t.user.identities) !== null && e !== void 0 ? e : [] }, error: null };
    } catch (t) {
      if (C(t))
        return { data: null, error: t };
      throw t;
    }
  }
  /**
   * Links an oauth identity to an existing user.
   * This method supports the PKCE flow.
   */
  async linkIdentity(e) {
    var t;
    try {
      const { data: n, error: s } = await this._useSession(async (r) => {
        var o, a, c, l, u;
        const { data: d, error: f } = r;
        if (f)
          throw f;
        const p = await this._getUrlForProvider(`${this.url}/user/identities/authorize`, e.provider, {
          redirectTo: (o = e.options) === null || o === void 0 ? void 0 : o.redirectTo,
          scopes: (a = e.options) === null || a === void 0 ? void 0 : a.scopes,
          queryParams: (c = e.options) === null || c === void 0 ? void 0 : c.queryParams,
          skipBrowserRedirect: !0
        });
        return await T(this.fetch, "GET", p, {
          headers: this.headers,
          jwt: (u = (l = d.session) === null || l === void 0 ? void 0 : l.access_token) !== null && u !== void 0 ? u : void 0
        });
      });
      if (s)
        throw s;
      return J() && !(!((t = e.options) === null || t === void 0) && t.skipBrowserRedirect) && window.location.assign(n == null ? void 0 : n.url), { data: { provider: e.provider, url: n == null ? void 0 : n.url }, error: null };
    } catch (n) {
      if (C(n))
        return { data: { provider: e.provider, url: null }, error: n };
      throw n;
    }
  }
  /**
   * Unlinks an identity from a user by deleting it. The user will no longer be able to sign in with that identity once it's unlinked.
   */
  async unlinkIdentity(e) {
    try {
      return await this._useSession(async (t) => {
        var n, s;
        const { data: r, error: o } = t;
        if (o)
          throw o;
        return await T(this.fetch, "DELETE", `${this.url}/user/identities/${e.identity_id}`, {
          headers: this.headers,
          jwt: (s = (n = r.session) === null || n === void 0 ? void 0 : n.access_token) !== null && s !== void 0 ? s : void 0
        });
      });
    } catch (t) {
      if (C(t))
        return { data: null, error: t };
      throw t;
    }
  }
  /**
   * Generates a new JWT.
   * @param refreshToken A valid refresh token that was returned on login.
   */
  async _refreshAccessToken(e) {
    const t = `#_refreshAccessToken(${e.substring(0, 5)}...)`;
    this._debug(t, "begin");
    try {
      const n = Date.now();
      return await Co(async (s) => (s > 0 && await Eo(200 * Math.pow(2, s - 1)), this._debug(t, "refreshing attempt", s), await T(this.fetch, "POST", `${this.url}/token?grant_type=refresh_token`, {
        body: { refresh_token: e },
        headers: this.headers,
        xform: te
      })), (s, r) => {
        const o = 200 * Math.pow(2, s);
        return r && qt(r) && // retryable only if the request can be sent before the backoff overflows the tick duration
        Date.now() + o - n < Ue;
      });
    } catch (n) {
      if (this._debug(t, "error", n), C(n))
        return { data: { session: null, user: null }, error: n };
      throw n;
    } finally {
      this._debug(t, "end");
    }
  }
  _isValidSession(e) {
    return typeof e == "object" && e !== null && "access_token" in e && "refresh_token" in e && "expires_at" in e;
  }
  async _handleProviderSignIn(e, t) {
    const n = await this._getUrlForProvider(`${this.url}/authorize`, e, {
      redirectTo: t.redirectTo,
      scopes: t.scopes,
      queryParams: t.queryParams
    });
    return this._debug("#_handleProviderSignIn()", "provider", e, "options", t, "url", n), J() && !t.skipBrowserRedirect && window.location.assign(n), { data: { provider: e, url: n }, error: null };
  }
  /**
   * Recovers the session from LocalStorage and refreshes the token
   * Note: this method is async to accommodate for AsyncStorage e.g. in React native.
   */
  async _recoverAndRefresh() {
    var e, t;
    const n = "#_recoverAndRefresh()";
    this._debug(n, "begin");
    try {
      const s = await _e(this.storage, this.storageKey);
      if (s && this.userStorage) {
        let o = await _e(this.userStorage, this.storageKey + "-user");
        !this.storage.isServer && Object.is(this.storage, this.userStorage) && !o && (o = { user: s.user }, await Fe(this.userStorage, this.storageKey + "-user", o)), s.user = (e = o == null ? void 0 : o.user) !== null && e !== void 0 ? e : Ht();
      } else if (s && !s.user && !s.user) {
        const o = await _e(this.storage, this.storageKey + "-user");
        o && (o != null && o.user) ? (s.user = o.user, await ce(this.storage, this.storageKey + "-user"), await Fe(this.storage, this.storageKey, s)) : s.user = Ht();
      }
      if (this._debug(n, "session from storage", s), !this._isValidSession(s)) {
        this._debug(n, "session is not valid"), s !== null && await this._removeSession();
        return;
      }
      const r = ((t = s.expires_at) !== null && t !== void 0 ? t : 1 / 0) * 1e3 - Date.now() < zt;
      if (this._debug(n, `session has${r ? "" : " not"} expired with margin of ${zt}s`), r) {
        if (this.autoRefreshToken && s.refresh_token) {
          const { error: o } = await this._callRefreshToken(s.refresh_token);
          o && (console.error(o), qt(o) || (this._debug(n, "refresh failed with a non-retryable error, removing the session", o), await this._removeSession()));
        }
      } else if (s.user && s.user.__isUserNotAvailableProxy === !0)
        try {
          const { data: o, error: a } = await this._getUser(s.access_token);
          !a && (o != null && o.user) ? (s.user = o.user, await this._saveSession(s), await this._notifyAllSubscribers("SIGNED_IN", s)) : this._debug(n, "could not get user data, skipping SIGNED_IN notification");
        } catch (o) {
          console.error("Error getting user data:", o), this._debug(n, "error getting user data, skipping SIGNED_IN notification", o);
        }
      else
        await this._notifyAllSubscribers("SIGNED_IN", s);
    } catch (s) {
      this._debug(n, "error", s), console.error(s);
      return;
    } finally {
      this._debug(n, "end");
    }
  }
  async _callRefreshToken(e) {
    var t, n;
    if (!e)
      throw new ue();
    if (this.refreshingDeferred)
      return this.refreshingDeferred.promise;
    const s = `#_callRefreshToken(${e.substring(0, 5)}...)`;
    this._debug(s, "begin");
    try {
      this.refreshingDeferred = new Dt();
      const { data: r, error: o } = await this._refreshAccessToken(e);
      if (o)
        throw o;
      if (!r.session)
        throw new ue();
      await this._saveSession(r.session), await this._notifyAllSubscribers("TOKEN_REFRESHED", r.session);
      const a = { session: r.session, error: null };
      return this.refreshingDeferred.resolve(a), a;
    } catch (r) {
      if (this._debug(s, "error", r), C(r)) {
        const o = { session: null, error: r };
        return qt(r) || await this._removeSession(), (t = this.refreshingDeferred) === null || t === void 0 || t.resolve(o), o;
      }
      throw (n = this.refreshingDeferred) === null || n === void 0 || n.reject(r), r;
    } finally {
      this.refreshingDeferred = null, this._debug(s, "end");
    }
  }
  async _notifyAllSubscribers(e, t, n = !0) {
    const s = `#_notifyAllSubscribers(${e})`;
    this._debug(s, "begin", t, `broadcast = ${n}`);
    try {
      this.broadcastChannel && n && this.broadcastChannel.postMessage({ event: e, session: t });
      const r = [], o = Array.from(this.stateChangeEmitters.values()).map(async (a) => {
        try {
          await a.callback(e, t);
        } catch (c) {
          r.push(c);
        }
      });
      if (await Promise.all(o), r.length > 0) {
        for (let a = 0; a < r.length; a += 1)
          console.error(r[a]);
        throw r[0];
      }
    } finally {
      this._debug(s, "end");
    }
  }
  /**
   * set currentSession and currentUser
   * process to _startAutoRefreshToken if possible
   */
  async _saveSession(e) {
    this._debug("#_saveSession()", e), this.suppressGetSessionWarning = !0;
    const t = Object.assign({}, e), n = t.user && t.user.__isUserNotAvailableProxy === !0;
    if (this.userStorage) {
      !n && t.user && await Fe(this.userStorage, this.storageKey + "-user", {
        user: t.user
      });
      const s = Object.assign({}, t);
      delete s.user;
      const r = us(s);
      await Fe(this.storage, this.storageKey, r);
    } else {
      const s = us(t);
      await Fe(this.storage, this.storageKey, s);
    }
  }
  async _removeSession() {
    this._debug("#_removeSession()"), await ce(this.storage, this.storageKey), await ce(this.storage, this.storageKey + "-code-verifier"), await ce(this.storage, this.storageKey + "-user"), this.userStorage && await ce(this.userStorage, this.storageKey + "-user"), await this._notifyAllSubscribers("SIGNED_OUT", null);
  }
  /**
   * Removes any registered visibilitychange callback.
   *
   * {@see #startAutoRefresh}
   * {@see #stopAutoRefresh}
   */
  _removeVisibilityChangedCallback() {
    this._debug("#_removeVisibilityChangedCallback()");
    const e = this.visibilityChangedCallback;
    this.visibilityChangedCallback = null;
    try {
      e && J() && (window != null && window.removeEventListener) && window.removeEventListener("visibilitychange", e);
    } catch (t) {
      console.error("removing visibilitychange callback failed", t);
    }
  }
  /**
   * This is the private implementation of {@link #startAutoRefresh}. Use this
   * within the library.
   */
  async _startAutoRefresh() {
    await this._stopAutoRefresh(), this._debug("#_startAutoRefresh()");
    const e = setInterval(() => this._autoRefreshTokenTick(), Ue);
    this.autoRefreshTicker = e, e && typeof e == "object" && typeof e.unref == "function" ? e.unref() : typeof Deno < "u" && typeof Deno.unrefTimer == "function" && Deno.unrefTimer(e), setTimeout(async () => {
      await this.initializePromise, await this._autoRefreshTokenTick();
    }, 0);
  }
  /**
   * This is the private implementation of {@link #stopAutoRefresh}. Use this
   * within the library.
   */
  async _stopAutoRefresh() {
    this._debug("#_stopAutoRefresh()");
    const e = this.autoRefreshTicker;
    this.autoRefreshTicker = null, e && clearInterval(e);
  }
  /**
   * Starts an auto-refresh process in the background. The session is checked
   * every few seconds. Close to the time of expiration a process is started to
   * refresh the session. If refreshing fails it will be retried for as long as
   * necessary.
   *
   * If you set the {@link GoTrueClientOptions#autoRefreshToken} you don't need
   * to call this function, it will be called for you.
   *
   * On browsers the refresh process works only when the tab/window is in the
   * foreground to conserve resources as well as prevent race conditions and
   * flooding auth with requests. If you call this method any managed
   * visibility change callback will be removed and you must manage visibility
   * changes on your own.
   *
   * On non-browser platforms the refresh process works *continuously* in the
   * background, which may not be desirable. You should hook into your
   * platform's foreground indication mechanism and call these methods
   * appropriately to conserve resources.
   *
   * {@see #stopAutoRefresh}
   */
  async startAutoRefresh() {
    this._removeVisibilityChangedCallback(), await this._startAutoRefresh();
  }
  /**
   * Stops an active auto refresh process running in the background (if any).
   *
   * If you call this method any managed visibility change callback will be
   * removed and you must manage visibility changes on your own.
   *
   * See {@link #startAutoRefresh} for more details.
   */
  async stopAutoRefresh() {
    this._removeVisibilityChangedCallback(), await this._stopAutoRefresh();
  }
  /**
   * Runs the auto refresh token tick.
   */
  async _autoRefreshTokenTick() {
    this._debug("#_autoRefreshTokenTick()", "begin");
    try {
      await this._acquireLock(0, async () => {
        try {
          const e = Date.now();
          try {
            return await this._useSession(async (t) => {
              const { data: { session: n } } = t;
              if (!n || !n.refresh_token || !n.expires_at) {
                this._debug("#_autoRefreshTokenTick()", "no session");
                return;
              }
              const s = Math.floor((n.expires_at * 1e3 - e) / Ue);
              this._debug("#_autoRefreshTokenTick()", `access token expires in ${s} ticks, a tick lasts ${Ue}ms, refresh threshold is ${rn} ticks`), s <= rn && await this._callRefreshToken(n.refresh_token);
            });
          } catch (t) {
            console.error("Auto refresh tick failed with error. This is likely a transient error.", t);
          }
        } finally {
          this._debug("#_autoRefreshTokenTick()", "end");
        }
      });
    } catch (e) {
      if (e.isAcquireTimeout || e instanceof si)
        this._debug("auto refresh token tick lock not available");
      else
        throw e;
    }
  }
  /**
   * Registers callbacks on the browser / platform, which in-turn run
   * algorithms when the browser window/tab are in foreground. On non-browser
   * platforms it assumes always foreground.
   */
  async _handleVisibilityChange() {
    if (this._debug("#_handleVisibilityChange()"), !J() || !(window != null && window.addEventListener))
      return this.autoRefreshToken && this.startAutoRefresh(), !1;
    try {
      this.visibilityChangedCallback = async () => await this._onVisibilityChanged(!1), window == null || window.addEventListener("visibilitychange", this.visibilityChangedCallback), await this._onVisibilityChanged(!0);
    } catch (e) {
      console.error("_handleVisibilityChange", e);
    }
  }
  /**
   * Callback registered with `window.addEventListener('visibilitychange')`.
   */
  async _onVisibilityChanged(e) {
    const t = `#_onVisibilityChanged(${e})`;
    this._debug(t, "visibilityState", document.visibilityState), document.visibilityState === "visible" ? (this.autoRefreshToken && this._startAutoRefresh(), e || (await this.initializePromise, await this._acquireLock(-1, async () => {
      if (document.visibilityState !== "visible") {
        this._debug(t, "acquired the lock to recover the session, but the browser visibilityState is no longer visible, aborting");
        return;
      }
      await this._recoverAndRefresh();
    }))) : document.visibilityState === "hidden" && this.autoRefreshToken && this._stopAutoRefresh();
  }
  /**
   * Generates the relevant login URL for a third-party provider.
   * @param options.redirectTo A URL or mobile address to send the user to after they are confirmed.
   * @param options.scopes A space-separated list of scopes granted to the OAuth application.
   * @param options.queryParams An object of key-value pairs containing query parameters granted to the OAuth application.
   */
  async _getUrlForProvider(e, t, n) {
    const s = [`provider=${encodeURIComponent(t)}`];
    if (n != null && n.redirectTo && s.push(`redirect_to=${encodeURIComponent(n.redirectTo)}`), n != null && n.scopes && s.push(`scopes=${encodeURIComponent(n.scopes)}`), this.flowType === "pkce") {
      const [r, o] = await Le(this.storage, this.storageKey), a = new URLSearchParams({
        code_challenge: `${encodeURIComponent(r)}`,
        code_challenge_method: `${encodeURIComponent(o)}`
      });
      s.push(a.toString());
    }
    if (n != null && n.queryParams) {
      const r = new URLSearchParams(n.queryParams);
      s.push(r.toString());
    }
    return n != null && n.skipBrowserRedirect && s.push(`skip_http_redirect=${n.skipBrowserRedirect}`), `${e}?${s.join("&")}`;
  }
  async _unenroll(e) {
    try {
      return await this._useSession(async (t) => {
        var n;
        const { data: s, error: r } = t;
        return r ? { data: null, error: r } : await T(this.fetch, "DELETE", `${this.url}/factors/${e.factorId}`, {
          headers: this.headers,
          jwt: (n = s == null ? void 0 : s.session) === null || n === void 0 ? void 0 : n.access_token
        });
      });
    } catch (t) {
      if (C(t))
        return { data: null, error: t };
      throw t;
    }
  }
  async _enroll(e) {
    try {
      return await this._useSession(async (t) => {
        var n, s;
        const { data: r, error: o } = t;
        if (o)
          return { data: null, error: o };
        const a = Object.assign({ friendly_name: e.friendlyName, factor_type: e.factorType }, e.factorType === "phone" ? { phone: e.phone } : { issuer: e.issuer }), { data: c, error: l } = await T(this.fetch, "POST", `${this.url}/factors`, {
          body: a,
          headers: this.headers,
          jwt: (n = r == null ? void 0 : r.session) === null || n === void 0 ? void 0 : n.access_token
        });
        return l ? { data: null, error: l } : (e.factorType === "totp" && (!((s = c == null ? void 0 : c.totp) === null || s === void 0) && s.qr_code) && (c.totp.qr_code = `data:image/svg+xml;utf-8,${c.totp.qr_code}`), { data: c, error: null });
      });
    } catch (t) {
      if (C(t))
        return { data: null, error: t };
      throw t;
    }
  }
  /**
   * {@see GoTrueMFAApi#verify}
   */
  async _verify(e) {
    return this._acquireLock(-1, async () => {
      try {
        return await this._useSession(async (t) => {
          var n;
          const { data: s, error: r } = t;
          if (r)
            return { data: null, error: r };
          const { data: o, error: a } = await T(this.fetch, "POST", `${this.url}/factors/${e.factorId}/verify`, {
            body: { code: e.code, challenge_id: e.challengeId },
            headers: this.headers,
            jwt: (n = s == null ? void 0 : s.session) === null || n === void 0 ? void 0 : n.access_token
          });
          return a ? { data: null, error: a } : (await this._saveSession(Object.assign({ expires_at: Math.round(Date.now() / 1e3) + o.expires_in }, o)), await this._notifyAllSubscribers("MFA_CHALLENGE_VERIFIED", o), { data: o, error: a });
        });
      } catch (t) {
        if (C(t))
          return { data: null, error: t };
        throw t;
      }
    });
  }
  /**
   * {@see GoTrueMFAApi#challenge}
   */
  async _challenge(e) {
    return this._acquireLock(-1, async () => {
      try {
        return await this._useSession(async (t) => {
          var n;
          const { data: s, error: r } = t;
          return r ? { data: null, error: r } : await T(this.fetch, "POST", `${this.url}/factors/${e.factorId}/challenge`, {
            body: { channel: e.channel },
            headers: this.headers,
            jwt: (n = s == null ? void 0 : s.session) === null || n === void 0 ? void 0 : n.access_token
          });
        });
      } catch (t) {
        if (C(t))
          return { data: null, error: t };
        throw t;
      }
    });
  }
  /**
   * {@see GoTrueMFAApi#challengeAndVerify}
   */
  async _challengeAndVerify(e) {
    const { data: t, error: n } = await this._challenge({
      factorId: e.factorId
    });
    return n ? { data: null, error: n } : await this._verify({
      factorId: e.factorId,
      challengeId: t.id,
      code: e.code
    });
  }
  /**
   * {@see GoTrueMFAApi#listFactors}
   */
  async _listFactors() {
    const { data: { user: e }, error: t } = await this.getUser();
    if (t)
      return { data: null, error: t };
    const n = (e == null ? void 0 : e.factors) || [], s = n.filter((o) => o.factor_type === "totp" && o.status === "verified"), r = n.filter((o) => o.factor_type === "phone" && o.status === "verified");
    return {
      data: {
        all: n,
        totp: s,
        phone: r
      },
      error: null
    };
  }
  /**
   * {@see GoTrueMFAApi#getAuthenticatorAssuranceLevel}
   */
  async _getAuthenticatorAssuranceLevel() {
    return this._acquireLock(-1, async () => await this._useSession(async (e) => {
      var t, n;
      const { data: { session: s }, error: r } = e;
      if (r)
        return { data: null, error: r };
      if (!s)
        return {
          data: { currentLevel: null, nextLevel: null, currentAuthenticationMethods: [] },
          error: null
        };
      const { payload: o } = Kt(s.access_token);
      let a = null;
      o.aal && (a = o.aal);
      let c = a;
      ((n = (t = s.user.factors) === null || t === void 0 ? void 0 : t.filter((d) => d.status === "verified")) !== null && n !== void 0 ? n : []).length > 0 && (c = "aal2");
      const u = o.amr || [];
      return { data: { currentLevel: a, nextLevel: c, currentAuthenticationMethods: u }, error: null };
    }));
  }
  async fetchJwk(e, t = { keys: [] }) {
    let n = t.keys.find((a) => a.kid === e);
    if (n)
      return n;
    const s = Date.now();
    if (n = this.jwks.keys.find((a) => a.kid === e), n && this.jwks_cached_at + ao > s)
      return n;
    const { data: r, error: o } = await T(this.fetch, "GET", `${this.url}/.well-known/jwks.json`, {
      headers: this.headers
    });
    if (o)
      throw o;
    return !r.keys || r.keys.length === 0 || (this.jwks = r, this.jwks_cached_at = s, n = r.keys.find((a) => a.kid === e), !n) ? null : n;
  }
  /**
   * Extracts the JWT claims present in the access token by first verifying the
   * JWT against the server's JSON Web Key Set endpoint
   * `/.well-known/jwks.json` which is often cached, resulting in significantly
   * faster responses. Prefer this method over {@link #getUser} which always
   * sends a request to the Auth server for each JWT.
   *
   * If the project is not using an asymmetric JWT signing key (like ECC or
   * RSA) it always sends a request to the Auth server (similar to {@link
   * #getUser}) to verify the JWT.
   *
   * @param jwt An optional specific JWT you wish to verify, not the one you
   *            can obtain from {@link #getSession}.
   * @param options Various additional options that allow you to customize the
   *                behavior of this method.
   */
  async getClaims(e, t = {}) {
    try {
      let n = e;
      if (!n) {
        const { data: p, error: g } = await this.getSession();
        if (g || !p.session)
          return { data: null, error: g };
        n = p.session.access_token;
      }
      const { header: s, payload: r, signature: o, raw: { header: a, payload: c } } = Kt(n);
      t != null && t.allowExpired || Ro(r.exp);
      const l = !s.alg || s.alg.startsWith("HS") || !s.kid || !("crypto" in globalThis && "subtle" in globalThis.crypto) ? null : await this.fetchJwk(s.kid, t != null && t.keys ? { keys: t.keys } : t == null ? void 0 : t.jwks);
      if (!l) {
        const { error: p } = await this.getUser(n);
        if (p)
          throw p;
        return {
          data: {
            claims: r,
            header: s,
            signature: o
          },
          error: null
        };
      }
      const u = Lo(s.alg), d = await crypto.subtle.importKey("jwk", l, u, !0, [
        "verify"
      ]);
      if (!await crypto.subtle.verify(u, d, o, vo(`${a}.${c}`)))
        throw new cn("Invalid JWT signature");
      return {
        data: {
          claims: r,
          header: s,
          signature: o
        },
        error: null
      };
    } catch (n) {
      if (C(n))
        return { data: null, error: n };
      throw n;
    }
  }
}
st.nextInstanceID = 0;
const Jo = st;
class Yo extends Jo {
  constructor(e) {
    super(e);
  }
}
var Xo = function(i, e, t, n) {
  function s(r) {
    return r instanceof t ? r : new t(function(o) {
      o(r);
    });
  }
  return new (t || (t = Promise))(function(r, o) {
    function a(u) {
      try {
        l(n.next(u));
      } catch (d) {
        o(d);
      }
    }
    function c(u) {
      try {
        l(n.throw(u));
      } catch (d) {
        o(d);
      }
    }
    function l(u) {
      u.done ? r(u.value) : s(u.value).then(a, c);
    }
    l((n = n.apply(i, e || [])).next());
  });
};
class Qo {
  /**
   * Create a new client for use in the browser.
   * @param supabaseUrl The unique Supabase URL which is supplied when you create a new project in your project dashboard.
   * @param supabaseKey The unique Supabase Key which is supplied when you create a new project in your project dashboard.
   * @param options.db.schema You can switch in between schemas. The schema needs to be on the list of exposed schemas inside Supabase.
   * @param options.auth.autoRefreshToken Set to "true" if you want to automatically refresh the token before expiring.
   * @param options.auth.persistSession Set to "true" if you want to automatically save the user session into local storage.
   * @param options.auth.detectSessionInUrl Set to "true" if you want to automatically detects OAuth grants in the URL and signs in the user.
   * @param options.realtime Options passed along to realtime-js constructor.
   * @param options.storage Options passed along to the storage-js constructor.
   * @param options.global.fetch A custom fetch implementation.
   * @param options.global.headers Any additional headers to send with each network request.
   */
  constructor(e, t, n) {
    var s, r, o;
    if (this.supabaseUrl = e, this.supabaseKey = t, !e)
      throw new Error("supabaseUrl is required.");
    if (!t)
      throw new Error("supabaseKey is required.");
    const a = to(e), c = new URL(a);
    this.realtimeUrl = new URL("realtime/v1", c), this.realtimeUrl.protocol = this.realtimeUrl.protocol.replace("http", "ws"), this.authUrl = new URL("auth/v1", c), this.storageUrl = new URL("storage/v1", c), this.functionsUrl = new URL("functions/v1", c);
    const l = `sb-${c.hostname.split(".")[0]}-auth-token`, u = {
      db: Vr,
      realtime: Jr,
      auth: Object.assign(Object.assign({}, Gr), { storageKey: l }),
      global: Wr
    }, d = no(n ?? {}, u);
    this.storageKey = (s = d.auth.storageKey) !== null && s !== void 0 ? s : "", this.headers = (r = d.global.headers) !== null && r !== void 0 ? r : {}, d.accessToken ? (this.accessToken = d.accessToken, this.auth = new Proxy({}, {
      get: (f, p) => {
        throw new Error(`@supabase/supabase-js: Supabase Client is configured with the accessToken option, accessing supabase.auth.${String(p)} is not possible`);
      }
    })) : this.auth = this._initSupabaseAuthClient((o = d.auth) !== null && o !== void 0 ? o : {}, this.headers, d.global.fetch), this.fetch = Zr(t, this._getAccessToken.bind(this), d.global.fetch), this.realtime = this._initRealtimeClient(Object.assign({ headers: this.headers, accessToken: this._getAccessToken.bind(this) }, d.realtime)), this.rest = new gr(new URL("rest/v1", c).href, {
      headers: this.headers,
      schema: d.db.schema,
      fetch: this.fetch
    }), this.storage = new qr(this.storageUrl.href, this.headers, this.fetch, n == null ? void 0 : n.storage), d.accessToken || this._listenForAuthEvents();
  }
  /**
   * Supabase Functions allows you to deploy and invoke edge functions.
   */
  get functions() {
    return new Ki(this.functionsUrl.href, {
      headers: this.headers,
      customFetch: this.fetch
    });
  }
  /**
   * Perform a query on a table or a view.
   *
   * @param relation - The table or view name to query
   */
  from(e) {
    return this.rest.from(e);
  }
  // NOTE: signatures must be kept in sync with PostgrestClient.schema
  /**
   * Select a schema to query or perform an function (rpc) call.
   *
   * The schema needs to be on the list of exposed schemas inside Supabase.
   *
   * @param schema - The schema to query
   */
  schema(e) {
    return this.rest.schema(e);
  }
  // NOTE: signatures must be kept in sync with PostgrestClient.rpc
  /**
   * Perform a function call.
   *
   * @param fn - The function name to call
   * @param args - The arguments to pass to the function call
   * @param options - Named parameters
   * @param options.head - When set to `true`, `data` will not be returned.
   * Useful if you only need the count.
   * @param options.get - When set to `true`, the function will be called with
   * read-only access mode.
   * @param options.count - Count algorithm to use to count rows returned by the
   * function. Only applicable for [set-returning
   * functions](https://www.postgresql.org/docs/current/functions-srf.html).
   *
   * `"exact"`: Exact but slow count algorithm. Performs a `COUNT(*)` under the
   * hood.
   *
   * `"planned"`: Approximated but fast count algorithm. Uses the Postgres
   * statistics under the hood.
   *
   * `"estimated"`: Uses exact count for low numbers and planned count for high
   * numbers.
   */
  rpc(e, t = {}, n = {}) {
    return this.rest.rpc(e, t, n);
  }
  /**
   * Creates a Realtime channel with Broadcast, Presence, and Postgres Changes.
   *
   * @param {string} name - The name of the Realtime channel.
   * @param {Object} opts - The options to pass to the Realtime channel.
   *
   */
  channel(e, t = { config: {} }) {
    return this.realtime.channel(e, t);
  }
  /**
   * Returns all Realtime channels.
   */
  getChannels() {
    return this.realtime.getChannels();
  }
  /**
   * Unsubscribes and removes Realtime channel from Realtime client.
   *
   * @param {RealtimeChannel} channel - The name of the Realtime channel.
   *
   */
  removeChannel(e) {
    return this.realtime.removeChannel(e);
  }
  /**
   * Unsubscribes and removes all Realtime channels from Realtime client.
   */
  removeAllChannels() {
    return this.realtime.removeAllChannels();
  }
  _getAccessToken() {
    var e, t;
    return Xo(this, void 0, void 0, function* () {
      if (this.accessToken)
        return yield this.accessToken();
      const { data: n } = yield this.auth.getSession();
      return (t = (e = n.session) === null || e === void 0 ? void 0 : e.access_token) !== null && t !== void 0 ? t : null;
    });
  }
  _initSupabaseAuthClient({ autoRefreshToken: e, persistSession: t, detectSessionInUrl: n, storage: s, storageKey: r, flowType: o, lock: a, debug: c }, l, u) {
    const d = {
      Authorization: `Bearer ${this.supabaseKey}`,
      apikey: `${this.supabaseKey}`
    };
    return new Yo({
      url: this.authUrl.href,
      headers: Object.assign(Object.assign({}, d), l),
      storageKey: r,
      autoRefreshToken: e,
      persistSession: t,
      detectSessionInUrl: n,
      storage: s,
      flowType: o,
      lock: a,
      debug: c,
      fetch: u,
      // auth checks if there is a custom authorizaiton header using this flag
      // so it knows whether to return an error when getUser is called with no session
      hasCustomAuthorizationHeader: "Authorization" in this.headers
    });
  }
  _initRealtimeClient(e) {
    return new Pr(this.realtimeUrl.href, Object.assign(Object.assign({}, e), { params: Object.assign({ apikey: this.supabaseKey }, e == null ? void 0 : e.params) }));
  }
  _listenForAuthEvents() {
    return this.auth.onAuthStateChange((t, n) => {
      this._handleTokenChanged(t, "CLIENT", n == null ? void 0 : n.access_token);
    });
  }
  _handleTokenChanged(e, t, n) {
    (e === "TOKEN_REFRESHED" || e === "SIGNED_IN") && this.changedAccessToken !== n ? this.changedAccessToken = n : e === "SIGNED_OUT" && (this.realtime.setAuth(), t == "STORAGE" && this.auth.signOut(), this.changedAccessToken = void 0);
  }
}
const Zo = (i, e, t) => new Qo(i, e, t);
function ea() {
  if (typeof window < "u" || typeof process > "u" || process.version === void 0 || process.version === null)
    return !1;
  const i = process.version.match(/^v(\d+)\./);
  return i ? parseInt(i[1], 10) <= 18 : !1;
}
ea() && console.warn("⚠️  Node.js 18 and below are deprecated and will no longer be supported in future versions of @supabase/supabase-js. Please upgrade to Node.js 20 or later. For more information, visit: https://github.com/orgs/supabase/discussions/37217");
const he = class he {
  constructor(e, t) {
    h(this, "client");
    h(this, "url");
    const n = e || "https://yoflhmaayrceswiwvxba.supabase.co", s = t || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlvZmxobWFheXJjZXN3aXd2eGJhIiwicm9sZSI6ImFub24iLCJpYXQiOjE2NzI5MzQ4MzUsImV4cCI6MTk4ODUxMDgzNX0.dq8OdZylVnB1Gwa_nYLALxUHk2NOPmRlhS_YbA7E8pg";
    this.url = n, this.client = Zo(n, s, {
      // The SDK never signs anyone in. Without these the client keeps
      // its own session handling switched on: it reads and may write
      // an `sb-...-auth-token` in the site's localStorage, and looks
      // for a login in the page's URL, which is the site's own.
      auth: {
        persistSession: !1,
        autoRefreshToken: !1,
        detectSessionInUrl: !1
      },
      global: { fetch: he.fetchKeepingEventsAlive }
    });
  }
  /**
   * Events are often sent just before the page navigates away (a restored
   * cart continuing to checkout, a tracked link redirecting). `keepalive`
   * lets those requests finish after the page is gone. Only for the small
   * `create-event` calls: browsers cap keepalive bodies at 64 kB.
   */
  static fetchKeepingEventsAlive(e, t) {
    const n = typeof e == "string" ? e : e instanceof URL ? e.href : e.url, s = n.includes("/functions/v1/cart-checkout-session") && typeof (t == null ? void 0 : t.body) == "string" && t.body.length < 4e3 && /"granted":\s*false/.test(t.body);
    return fetch(
      e,
      n.includes("/functions/v1/create-event") || s ? { ...t, keepalive: !0 } : t
    );
  }
  async getCheckoutCampaign(e) {
    const t = `${this.url}|${e}`, n = he.campaigns.get(t);
    if (n)
      return n;
    const s = this.fetchCheckoutCampaign(e);
    he.campaigns.set(t, s);
    const r = await s;
    return r || he.campaigns.delete(t), r;
  }
  /** For tests: forget every campaign read so far. */
  static clearCampaignCache() {
    he.campaigns.clear();
  }
  async fetchCheckoutCampaign(e) {
    try {
      const { data: t, error: n } = await this.client.from("organizations_checkout_campaigns").select("*").eq("id", e).single();
      return n ? (console.error("Error fetching checkout campaign:", n), null) : t;
    } catch (t) {
      return console.error("Error fetching checkout campaign:", t), null;
    }
  }
  async submitCartSession(e) {
    try {
      const t = localStorage.getItem("ei_test"), n = {};
      t === "true" && (n.is_test = !0);
      const { data: s, error: r } = await this.client.functions.invoke(
        "cart-checkout-session",
        {
          body: { ...e, config: n }
        }
      );
      return r ? (console.error(
        "Error calling cart-checkout-session function:",
        r
      ), null) : s;
    } catch (t) {
      return console.error(
        "Error calling cart-checkout-session function:",
        t
      ), null;
    }
  }
  async deleteCartSession(e) {
    try {
      const { error: t } = await this.client.functions.invoke(
        "delete-checkout-session",
        {
          body: { session_id: e }
        }
      );
      return t ? (console.error(
        "Error calling delete-cart-session function:",
        t
      ), !1) : !0;
    } catch (t) {
      return console.error("Error calling delete-cart-session function:", t), !1;
    }
  }
  /**
   * Mark a cart session completed when the browser was not allowed to keep
   * its session id: the booking engine's own cart ids find it instead.
   */
  async completeCartSessionByEngineIds(e) {
    try {
      const { error: t } = await this.client.functions.invoke(
        "delete-checkout-session",
        {
          body: e
        }
      );
      return t ? (console.error(
        "Error calling delete-cart-session function:",
        t
      ), !1) : !0;
    } catch (t) {
      return console.error("Error calling delete-cart-session function:", t), !1;
    }
  }
  /**
   * Record an assistant event via the `create-event` edge function.
   *
   * The `funnel_subscriber` variant is used for shortlink-open tracking:
   * the function resolves `id_short_encoded` to a funnel subscriber and
   * writes an `opened_link` event for them.
   */
  async createAssistantEvent(e) {
    try {
      const { error: t } = await this.client.functions.invoke(
        "create-event",
        {
          body: e
        }
      );
      return t ? (console.error("Error calling create-event function:", t), !1) : !0;
    } catch (t) {
      return console.error("Error calling create-event function:", t), !1;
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
  async getCartRestore(e, t, n, s) {
    var l;
    const { data: r, error: o } = await this.client.functions.invoke(
      "get-checkout-session-restore",
      {
        body: {
          id_short_encoded: e,
          restore_token: t ?? void 0,
          organization_id: n,
          checkout_campaign_id: s
        }
      }
    );
    if (o) {
      if (((l = o.context) == null ? void 0 : l.status) === 404)
        return null;
      throw o;
    }
    const a = r;
    if (!a || !Array.isArray(a.products))
      return null;
    const c = (u) => typeof u == "string" && u ? u : null;
    return {
      ...a,
      session_id: c(a.session_id),
      email: c(a.email),
      phone: c(a.phone),
      phone_country_code: c(a.phone_country_code)
    };
  }
  async getPipelineCampaign(e) {
    try {
      const { data: t, error: n } = await this.client.from("organizations_pipelines_campaigns").select("*").eq("id", e).single();
      return n ? (console.error("Error fetching pipeline campaign:", n), null) : t;
    } catch (t) {
      return console.error("Error fetching pipeline campaign:", t), null;
    }
  }
  async runOrganizationPipeline(e) {
    try {
      const { error: t } = await this.client.functions.invoke(
        "run-organization-pipeline",
        {
          body: e
        }
      );
      return t ? (console.error(
        "Error calling run-organization-pipeline function:",
        t
      ), !1) : !0;
    } catch (t) {
      return console.error(
        "Error calling run-organization-pipeline function:",
        t
      ), !1;
    }
  }
};
/**
 * Campaign reads shared by every tool on the page, so each tool that
 * checks the campaign does not cost its own request. Failed reads are
 * not kept.
 */
h(he, "campaigns", /* @__PURE__ */ new Map());
let Te = he;
const B = class B {
  constructor(e) {
    this.channelId = e;
  }
  getToken() {
    var n;
    if (typeof document > "u")
      return null;
    const t = `; ${document.cookie}`.split(`; ${B.TOKEN_COOKIE}=`);
    return t.length === 2 && ((n = t.pop()) == null ? void 0 : n.split(";").shift()) || null;
  }
  /**
   * BookVisit issues a fresh token shortly after its app boots, so on a
   * restore link the cookie may not exist yet. Resolves null on abort.
   */
  waitForToken(e) {
    return new Promise((t) => {
      const n = () => {
        if (e.aborted) {
          t(null);
          return;
        }
        const s = this.getToken();
        if (s) {
          t(s);
          return;
        }
        setTimeout(n, B.TOKEN_POLL_MS);
      };
      n();
    });
  }
  async getBasket(e) {
    return this.request(
      `${B.BASKET_PATH}?IncludePaymentHistory=false&ChannelId=${encodeURIComponent(this.channelId)}`,
      { method: "GET" },
      e
    );
  }
  static basketHasRooms(e) {
    var n, s;
    const t = (s = (n = e == null ? void 0 : e.booking) == null ? void 0 : n.bookingData) == null ? void 0 : s.rooms;
    return Array.isArray(t) && t.length > 0;
  }
  async search(e, t) {
    const n = await this.request(
      B.SEARCH_PATH,
      {
        method: "POST",
        body: JSON.stringify({
          startDate: e.startDate,
          endDate: e.endDate,
          roomConfigs: e.roomConfigs,
          filter: {
            ...B.SEARCH_FILTER,
            ...e.promoCode ? { promoCode: e.promoCode } : {}
          },
          channelId: this.channelId
        })
      },
      t
    ), s = this.text(n == null ? void 0 : n.resultId);
    return !n || !s ? null : { resultId: s, hits: this.parseSearchHits(n) };
  }
  /**
   * Add one searched room to the basket. The first room of a basket is
   * added with `useExistingBasket: false`, which creates the basket.
   */
  async addRoom(e, t, n, s) {
    const r = await this.request(
      B.ADD_ROOM_PATH,
      {
        method: "PATCH",
        body: JSON.stringify({
          hitkey: e,
          nrOfUnits: 1,
          resultId: t,
          useExistingBasket: n,
          channelId: this.channelId
        })
      },
      s
    );
    return (r == null ? void 0 : r.success) !== !0 ? (r && console.error("BookVisit could not add room:", r.errorString), !1) : !0;
  }
  async request(e, t, n) {
    const s = this.getToken();
    if (!s)
      return console.warn("BookVisit JWT token not found in cookies"), null;
    try {
      const r = await fetch(`${B.API_BASE}${e}`, {
        ...t,
        credentials: "include",
        signal: n,
        headers: {
          authorization: `Bearer ${s}`,
          ...t.body ? { "content-type": "application/json" } : {}
        }
      });
      return r.ok ? await r.json() : (console.error(
        `BookVisit API error: ${r.status} ${r.statusText}`
      ), null);
    } catch (r) {
      return n != null && n.aborted || console.error(`BookVisit request to ${e} failed:`, r), null;
    }
  }
  /**
   * One entry per bookable `hitKey`: `roomsResult[].rateAlternatives[]
   * .ratesPerRoomConfig[]`. Member-only rates (`isLocked`) and packages
   * are left out, since the visitor cannot book them as a plain room.
   */
  parseSearchHits(e) {
    const t = /* @__PURE__ */ new Map();
    for (const s of Array.isArray(e == null ? void 0 : e.ratePlanContent) ? e.ratePlanContent : []) {
      const r = this.text((s == null ? void 0 : s.ratePlanId) ?? (s == null ? void 0 : s.id)), o = this.text(s == null ? void 0 : s.name);
      r && o && t.set(r, o);
    }
    const n = [];
    for (const s of Array.isArray(e == null ? void 0 : e.roomsResult) ? e.roomsResult : []) {
      const r = this.text(s == null ? void 0 : s.roomId);
      if (!(!r || s != null && s.isPackage))
        for (const o of Array.isArray(s.rateAlternatives) ? s.rateAlternatives : []) {
          if (o != null && o.packageId) continue;
          const a = this.text((o == null ? void 0 : o.rateplanId) ?? (o == null ? void 0 : o.ratePlanId)), c = (a ? t.get(a) : void 0) ?? this.text(o == null ? void 0 : o.displayName), l = this.text(o == null ? void 0 : o.currency) ?? this.text(e == null ? void 0 : e.currencyCode);
          for (const u of Array.isArray(o.ratesPerRoomConfig) ? o.ratesPerRoomConfig : []) {
            const d = this.text(u == null ? void 0 : u.hitKey);
            !d || (u == null ? void 0 : u.isLocked) === !0 || n.push({
              hitKey: d,
              roomId: r,
              ratePlanId: a,
              ratePlanName: c,
              price: this.amount(u == null ? void 0 : u.totalPrice),
              currency: l,
              roomConfig: this.roomConfig(u == null ? void 0 : u.roomConfig)
            });
          }
        }
    }
    return n;
  }
  amount(e) {
    const t = (e == null ? void 0 : e.priceInclVAT) ?? (e == null ? void 0 : e.displayPrice);
    return typeof t == "number" && isFinite(t) ? Math.round(t) : null;
  }
  roomConfig(e) {
    return !e || !Number.isInteger(e.adults) ? null : {
      adults: e.adults,
      childAges: Array.isArray(e.childAges) ? e.childAges : []
    };
  }
  text(e) {
    return typeof e == "string" && e.trim() ? e.trim() : typeof e == "number" && isFinite(e) ? String(e) : null;
  }
};
h(B, "API_BASE", "https://restapi.bookvisit.com"), h(B, "BASKET_PATH", "/baskets/basket-v1"), h(B, "SEARCH_PATH", "/accommodation/search-v1"), h(B, "ADD_ROOM_PATH", "/baskets/rooms/add-v1"), h(B, "TOKEN_COOKIE", "bv_jwt"), h(B, "TOKEN_POLL_MS", 200), h(B, "SEARCH_FILTER", {
  roomContent: "Full",
  packageContent: "Full",
  addOnContent: "Full",
  includeFullyBooked: !1,
  includeRooms: !0,
  includePackages: !1,
  includeSearchResultAlerts: !0
});
let it = B;
const O = class O {
  constructor() {
    h(this, "stopWaiting");
  }
  /** The usable parts of a stored contact, or null when there are none. */
  static clean(e, t, n) {
    const s = {}, r = e == null ? void 0 : e.trim();
    r && O.EMAIL_PATTERN.test(r) && (s.email = r);
    const o = t == null ? void 0 : t.replace(/[^\d+]/g, "");
    if (o && o.replace(/\D/g, "").length >= 4) {
      s.phone = o;
      const a = n == null ? void 0 : n.replace(/\D/g, "");
      a && (s.phoneCountryCode = a);
    }
    return s.email || s.phone ? s : null;
  }
  fill(e) {
    O.waiting.forEach((c) => {
      var l;
      return (l = c.stopWaiting) == null ? void 0 : l.call(c);
    });
    const t = this.targets(e), n = (c) => {
      c.target && O.visitorFields.add(c.target);
    };
    document.addEventListener("pointerdown", n, !0), document.addEventListener("keydown", n, !0);
    const s = () => t.forEach((c) => this.fillTarget(c, e));
    s();
    const r = setInterval(s, O.CHECK_EVERY_MS), o = setTimeout(() => a(), O.WAIT_MS), a = () => {
      clearInterval(r), clearTimeout(o), document.removeEventListener("pointerdown", n, !0), document.removeEventListener("keydown", n, !0), this.stopWaiting = void 0, O.waiting.delete(this);
    };
    this.stopWaiting = a, O.waiting.add(this);
  }
  destroy() {
    var e;
    (e = this.stopWaiting) == null || e.call(this);
  }
  targets(e) {
    const t = [];
    return e.email && t.push("email"), e.phone && t.push("phone"), t;
  }
  fillTarget(e, t) {
    if (e === "email") {
      const a = this.find(O.EMAIL_FIELD);
      a && this.setIfEmpty(a, t.email);
      return;
    }
    const { countryCode: n, number: s } = O.splitPhone(t), r = this.find(O.NATIONAL_FIELD);
    if (r) {
      const a = this.find(O.COUNTRY_CODE_FIELD);
      a && n && this.setIfEmpty(a, n), this.setIfEmpty(r, s);
      return;
    }
    const o = this.find(O.PHONE_FIELD);
    o && this.setIfEmpty(o, n ? `+${n}${s}` : s);
  }
  /** "+4712345678" with no separate code is kept whole as the number. */
  static splitPhone(e) {
    const t = e.phone;
    if (!e.phoneCountryCode)
      return { countryCode: null, number: t };
    const n = e.phoneCountryCode, s = t.replace(/\D/g, ""), r = t.startsWith("+") && s.startsWith(n) ? s.slice(n.length) : s;
    return { countryCode: n, number: r };
  }
  /** Never one of our own contact inputs: those are where values come from. */
  find(e) {
    return Array.from(
      document.querySelectorAll(e)
    ).find((t) => !t.closest("[data-ei-autofields]")) ?? null;
  }
  /**
   * Set a value the way typing does, so frameworks that track input
   * state (React's value tracker) see the change.
   */
  setIfEmpty(e, t) {
    var s;
    if (O.visitorFields.has(e))
      return;
    if (e.value) {
      const r = O.filledFields.get(e);
      if (r === void 0) {
        O.visitorFields.add(e);
        return;
      }
      if (r !== e.value || e.value === t) return;
    }
    O.filledFields.set(e, t);
    const n = (s = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value"
    )) == null ? void 0 : s.set;
    n ? n.call(e, t) : e.value = t, e.dispatchEvent(new Event("input", { bubbles: !0 })), e.dispatchEvent(new Event("change", { bubbles: !0 }));
  }
};
h(O, "WAIT_MS", 2e4), h(O, "CHECK_EVERY_MS", 250), h(O, "EMAIL_PATTERN", /^[^\s@]+@[^\s@]+\.[^\s@]+$/), h(O, "EMAIL_FIELD", 'input[type="email"]'), h(O, "COUNTRY_CODE_FIELD", 'input[autocomplete="tel-country-code"]'), h(O, "NATIONAL_FIELD", 'input[autocomplete="tel-national"]'), h(O, "PHONE_FIELD", 'input[type="tel"]'), // Shared by every prefill on the page (search e-mail, cart restore, our
// contact section): a value one of them filled must not look like the
// visitor's own to the next.
/** Fields the visitor interacted with, or that held a value of theirs. */
h(O, "visitorFields", /* @__PURE__ */ new WeakSet()), /** The value we last put in each field we filled. */
h(O, "filledFields", /* @__PURE__ */ new WeakMap()), /** Prefills still filling. The latest one wins, so two never take turns. */
h(O, "waiting", /* @__PURE__ */ new Set());
let H = O;
class jt {
  /**
   * The visitor's language code from browser settings ("en-US" -> "en",
   * "nb-NO" -> "nb"). Defaults to "en".
   */
  static getUserLocale() {
    return typeof navigator > "u" ? "en" : navigator.languages && navigator.languages.length > 0 ? navigator.languages[0].split("-")[0].toLowerCase() : navigator.language ? navigator.language.split("-")[0].toLowerCase() : "en";
  }
}
const fe = class fe {
  static get(e) {
    return fe.TEXT[fe.locale()][e];
  }
  static locale() {
    const e = typeof document < "u" ? document.documentElement.lang.split("-")[0].toLowerCase() : "";
    for (const t of [e, jt.getUserLocale()]) {
      const n = fe.LOCALE_ALIASES[t] ?? t;
      if (fe.TEXT[n])
        return n;
    }
    return "en";
  }
};
h(fe, "TEXT", {
  en: { email: "Email" },
  nb: { email: "E-post" },
  sv: { email: "E-post" },
  da: { email: "E-mail" },
  de: { email: "E-Mail" }
}), h(fe, "LOCALE_ALIASES", {
  no: "nb",
  nn: "nb"
});
let ln = fe;
const $t = "assistantAnalyticsPayload", ta = "ei_enhanced_insights", An = "ei_analytics", Pn = "ei_insights", ye = "ei_analytics_consent", na = 3500, sa = 10, ia = 3, ra = 50, oa = 100, aa = 8, ca = 30, ii = ca * 24 * 60 * 60 * 1e3, ri = 180 * 24 * 60 * 60, oi = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "utm_id",
  "gclid",
  "gbraid",
  "wbraid",
  "dclid",
  "gad_source",
  "gad_campaign",
  "fbclid",
  "ttclid",
  "msclkid",
  "twclid",
  "li_fat_id",
  "epik",
  "irclickid",
  "mc_cid",
  "ad_name"
], la = [
  "attribution_history",
  "touch_count",
  "first_utm_source",
  "first_utm_medium",
  "first_utm_campaign",
  "first_landing_page",
  "first_referrer",
  "first_date_visited",
  "enhanced_insights",
  "last_seen_at"
], ai = 30 * 60 * 1e3;
function ua(i) {
  let e = 0, t = -1 / 0;
  const n = i.filter((s) => typeof s.enteredAt == "number").sort((s, r) => s.enteredAt - r.enteredAt);
  for (const s of n)
    s.enteredAt - t > ai && (e += 1), t = Math.max(s.enteredAt, s.enteredAt + un(s));
  return e;
}
function da() {
  try {
    if (typeof navigator > "u") return null;
    const i = String(navigator.userAgent ?? "");
    if (/ipad|tablet|playbook|silk/i.test(i) || /android(?!.*mobile)/i.test(i)) return "tablet";
    const e = navigator.userAgentData;
    return e && typeof e.mobile == "boolean" ? e.mobile ? "mobile" : "desktop" : /mobi|iphone|ipod|android|windows phone|opera mini/i.test(i) ? "mobile" : i ? "desktop" : null;
  } catch {
    return null;
  }
}
function un(i) {
  return typeof i.activeMs == "number" && i.activeMs > 0 ? i.activeMs : typeof i.leftAt == "number" && i.leftAt > i.enteredAt ? i.leftAt - i.enteredAt : 0;
}
let Q = {}, Me = null, xe = !1, gs = !1, ms = !1, Vt, ze = null, ys = !1, ne;
const ci = [];
let dn = null;
function at(i) {
  if (typeof document > "u") return [];
  const e = i + "=", t = [];
  for (const n of ("; " + document.cookie).split("; ")) {
    if (n.slice(0, e.length) !== e) continue;
    const s = n.slice(e.length).split(";")[0];
    if (s)
      try {
        t.push(decodeURIComponent(s));
      } catch {
      }
  }
  return t;
}
function li() {
  if (ne !== void 0) return ne;
  ne = null;
  try {
    if (Q.cookieDomain)
      return ne = Q.cookieDomain.replace(/^\./, ""), ne;
    const i = window.location.hostname;
    if (!i || /^[\d.]+$/.test(i) || i === "localhost")
      return null;
    const e = i.split("."), t = "ei_domain_probe";
    for (let n = e.length - 2; n >= 0; n--) {
      const s = e.slice(n).join(".");
      if (document.cookie = `${t}=1; domain=.${s}; path=/; SameSite=Lax`, document.cookie.indexOf(`${t}=1`) !== -1)
        return document.cookie = `${t}=; domain=.${s}; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT`, ne = s, ne;
    }
  } catch {
  }
  return ne;
}
function Nt(i, e, t) {
  try {
    const n = encodeURIComponent(JSON.stringify(e));
    if (n.length > na) return !1;
    const s = li(), r = window.location.protocol === "https:" ? "; Secure" : "";
    return document.cookie = `${i}=${n}` + (s ? `; domain=.${s}` : "") + (t ? `; max-age=${t}` : "") + `; path=/; SameSite=Lax${r}`, !0;
  } catch {
    return !1;
  }
}
function Ut(i) {
  try {
    const e = li(), t = "; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    document.cookie = `${i}=${t}`, e && (document.cookie = `${i}=; domain=.${e}${t}`);
  } catch {
  }
}
function ui(i) {
  const e = [];
  for (const t of at(i))
    try {
      const n = JSON.parse(t);
      n && typeof n == "object" && !Array.isArray(n) && e.push(n);
    } catch {
    }
  return e;
}
function di() {
  const i = {};
  for (const e of ui(Pn))
    for (const [t, n] of Object.entries(e)) {
      if (!n || typeof n != "object" || Array.isArray(n))
        continue;
      const s = i[t];
      s && String(n.last_visit_at ?? "") <= String(s.last_visit_at ?? "") || (i[t] = n);
    }
  return i;
}
const ha = ["landing_page", "referrer"], fa = 150;
function pa(i) {
  const e = {};
  for (const t of oi.concat(["s", "platform", "date_visited"]))
    i[t] !== void 0 && (e[t] = i[t]);
  for (const t of ha) {
    const n = i[t];
    n !== void 0 && (e[t] = typeof n == "string" ? n.slice(0, fa) : n);
  }
  return e;
}
function ga(i) {
  const e = ka() ? ii / 1e3 : void 0, t = (r) => Nt(An, r, e);
  if (t(i)) return;
  const n = vi(i), s = bt(i).map(pa);
  if (!t(fn(s, n)))
    for (let r = s.length - 1; r >= 2; r--) {
      const o = [s[0], ...s.slice(-(r - 1))];
      if (t(fn(o, n))) return;
    }
}
function ma() {
  Ut(An);
}
function ya() {
  const i = ui(An);
  if (i.length === 0) return null;
  const e = (s) => {
    const r = bt(s), o = r[0], a = o && typeof o.date_visited == "string" ? o.date_visited : "";
    return { touches: r.length, at: a };
  };
  let t = i[0], n = e(t);
  for (const s of i.slice(1)) {
    const r = e(s);
    (r.touches > n.touches || r.touches === n.touches && !!r.at && (!n.at || r.at < n.at)) && (t = s, n = r);
  }
  return t;
}
function va() {
  const i = _i();
  if (!i) return null;
  const { visits: e, time_per_page: t, ...n } = i, s = {};
  return Object.entries(t ?? {}).sort((r, o) => o[1] - r[1]).slice(0, sa).forEach(([r, o]) => {
    s[r] = o;
  }), { ...n, time_per_page: s };
}
function ba() {
  try {
    if (typeof window > "u" || Q.shareInsightsAcrossSubdomains === !1 || !We())
      return;
    const i = va();
    if (!i) return;
    const e = window.location.hostname, t = di();
    let n = Object.entries(t).filter(([r, o]) => r !== e && o && typeof o == "object").sort(
      (r, o) => {
        var a, c;
        return String(((a = r[1]) == null ? void 0 : a.last_visit_at) ?? "").localeCompare(
          String(((c = o[1]) == null ? void 0 : c.last_visit_at) ?? "")
        );
      }
    );
    n = n.slice(
      Math.max(0, n.length - (ia - 1))
    );
    let s = i;
    for (; ; ) {
      const r = {};
      for (const [a, c] of n) r[a] = c;
      if (r[e] = s, Nt(Pn, r)) return;
      if (n.length > 0) {
        n = n.slice(1);
        continue;
      }
      if (s.time_per_page) {
        const { time_per_page: a, ...c } = s;
        s = c;
        continue;
      }
      const o = typeof s.pages == "string" ? s.pages : "";
      if (o) {
        const a = o.split(",");
        s = {
          ...s,
          pages: a.slice(Math.ceil(a.length / 2)).join(",")
        };
        continue;
      }
      return;
    }
  } catch {
  }
}
function wa() {
  if (typeof window > "u") return [];
  const i = di(), e = window.location.hostname;
  return Object.entries(i).filter(
    ([t, n]) => t !== e && n && typeof n == "object" && !Array.isArray(n)
  ).map(([, t]) => t);
}
function _a(i, e) {
  if (e.length === 0) return i;
  const t = i ? [i, ...e] : e, n = (f) => typeof f == "number" && isFinite(f) ? f : 0;
  let s = 0, r = 0, o = 0;
  const a = [], c = {};
  let l = null, u = null;
  for (const f of t) {
    s += n(f.visit_count), r += n(f.session_count), o += n(f.total_time_seconds), typeof f.pages == "string" && f.pages.split(",").forEach((m) => {
      m && a.indexOf(m) === -1 && a.push(m);
    });
    const p = f.time_per_page;
    if (p && typeof p == "object" && !Array.isArray(p))
      for (const [m, S] of Object.entries(
        p
      ))
        c[m] = (c[m] ?? 0) + n(S);
    const g = typeof f.first_visit_at == "string" ? f.first_visit_at : null, v = typeof f.last_visit_at == "string" ? f.last_visit_at : null;
    g && (!l || g < l) && (l = g), v && (!u || v > u) && (u = v);
  }
  const d = {
    time_per_page: c,
    visit_count: s,
    unique_pages: a.length,
    total_time_seconds: o,
    pages: a.join(",")
  };
  return t.every((f) => typeof f.session_count == "number") && (d.session_count = r), l && (d.first_visit_at = l), u && (d.last_visit_at = u), i && Array.isArray(i.visits) && (d.visits = i.visits), d;
}
function On(i) {
  return typeof i.OnetrustActiveGroups == "string" && !!i.OnetrustActiveGroups;
}
function hi(i) {
  var e;
  try {
    return typeof ((e = i.OneTrust) == null ? void 0 : e.IsAlertBoxClosed) == "function" && i.OneTrust.IsAlertBoxClosed() ? !0 : /(?:^|; )OptanonAlertBoxClosed=/.test(document.cookie);
  } catch {
    return !1;
  }
}
function fi() {
  try {
    const i = window, e = i.Cookiebot;
    if (e && e.consent && typeof e.consent.statistics == "boolean" && e.hasResponse)
      return !!(e.consent.statistics || e.consent.marketing);
    if (On(i) && hi(i))
      return /C0002|C0004/.test(i.OnetrustActiveGroups);
  } catch {
  }
  return null;
}
function Sa() {
  try {
    const i = window.dataLayer;
    if (!i || typeof i.length != "number")
      return vs();
    let e, t, n = !1;
    for (let s = 0; s < i.length; s++) {
      const r = i[s];
      if (!r || r[0] !== "consent" || r[1] !== "update")
        continue;
      const o = r[2];
      !o || typeof o != "object" || (o.analytics_storage !== void 0 && (e = o.analytics_storage, n = !0), o.ad_storage !== void 0 && (t = o.ad_storage, n = !0));
    }
    return n ? e === "granted" || t === "granted" : vs();
  } catch {
    return null;
  }
}
function vs() {
  var i, e;
  try {
    const t = (e = (i = window.google_tag_data) == null ? void 0 : i.ics) == null ? void 0 : e.entries;
    if (!t || typeof t != "object") return null;
    const n = (o) => {
      var c;
      const a = (c = t[o]) == null ? void 0 : c.update;
      return a === !0 || a === "granted" ? !0 : a === !1 || a === "denied" ? !1 : null;
    }, s = n("analytics_storage"), r = n("ad_storage");
    return s === null && r === null ? null : s === !0 || r === !0;
  } catch {
    return null;
  }
}
function Gt() {
  var i, e, t, n, s;
  try {
    const r = window, o = r.Cookiebot;
    if (o && o.consent && typeof o.consent.marketing == "boolean" && o.hasResponse)
      return o.consent.marketing;
    if (On(r))
      return hi(r) ? /C0004/.test(r.OnetrustActiveGroups) : null;
    if (typeof ((i = r.CookieInformation) == null ? void 0 : i.getConsentGivenFor) == "function") {
      const l = r.CookieInformation.getConsentGivenFor(
        "cookie_cat_marketing"
      );
      if (typeof l == "boolean") return l;
    }
    const a = r.dataLayer;
    if (a && typeof a.length == "number") {
      let l;
      for (let u = 0; u < a.length; u++) {
        const d = a[u];
        if (!d || d[0] !== "consent" || d[1] !== "update")
          continue;
        const f = d[2];
        f && typeof f == "object" && f.ad_storage !== void 0 && (l = f.ad_storage);
      }
      if (l !== void 0) return l === "granted";
    }
    const c = (s = (n = (t = (e = r.google_tag_data) == null ? void 0 : e.ics) == null ? void 0 : t.entries) == null ? void 0 : n.ad_storage) == null ? void 0 : s.update;
    if (c === !0 || c === "granted") return !0;
    if (c === !1 || c === "denied") return !1;
  } catch {
  }
  return null;
}
function ve() {
  const i = fi();
  if (i !== null) return i;
  try {
    if (On(window)) return null;
  } catch {
  }
  return Sa();
}
function ka() {
  if (Ve()) return !1;
  const i = ve();
  return i !== null ? i : at(ye).indexOf("1") !== -1;
}
function pi() {
  Ut(ye), Nt(ye, 1, ri);
}
function yt() {
  try {
    if (Ve()) return;
    const i = ve(), e = at(ye).indexOf("1") !== -1;
    i === !0 && !e ? pi() : i === !1 && e && Ut(ye), We() && bi();
  } catch {
  }
}
function Ea() {
  if (!(ys || typeof window > "u")) {
    ys = !0;
    try {
      for (const i of [
        "CookiebotOnConsentReady",
        "CookiebotOnAccept",
        "CookiebotOnDecline",
        "OneTrustGroupsUpdated",
        "CookieInformationConsentGiven",
        "load"
      ])
        window.addEventListener(i, yt);
      setTimeout(yt, 2e3);
    } catch {
    }
  }
}
function Rn() {
  const i = ze, e = ve();
  if (ze = e, e !== null) {
    if (e === !1 && fi() === null && !(i === !0 || at(ye).indexOf("1") !== -1)) {
      xe = !1;
      return;
    }
    Dn(e);
  }
}
const Ca = [2, 3, 4, 7, 8, 9, 10];
function xa(i) {
  var t;
  const e = (t = i == null ? void 0 : i.purpose) == null ? void 0 : t.consents;
  return !e || !e[1] ? !1 : Ca.some((n) => !!e[n]);
}
function gi() {
  if (ms) return;
  const i = window.__tcfapi;
  typeof i == "function" && (ms = !0, i("addEventListener", 2, (e, t) => {
    !t || !e || !Q.requireConsent || (e.eventStatus === "tcloaded" || e.eventStatus === "useractioncomplete") && Dn(
      xa(e) && ve() !== !1
    );
  }));
}
function Ta() {
  if (gs || typeof window > "u") return;
  gs = !0;
  const i = () => {
    Q.requireConsent && Rn();
  };
  try {
    window.addEventListener("CookiebotOnConsentReady", i), window.addEventListener("CookiebotOnAccept", i), window.addEventListener("CookiebotOnDecline", i), window.addEventListener("OneTrustGroupsUpdated", i), window.addEventListener("CookieInformationConsentGiven", i), gi();
  } catch {
  }
}
const Ia = 1e3;
function Aa() {
  if (!(typeof window > "u"))
    try {
      Vt && clearInterval(Vt), Vt = setInterval(() => {
        try {
          if (Q.requireConsent && gi(), ve() === ze) return;
          Q.requireConsent ? Rn() : (ze = ve(), yt());
        } catch {
        }
      }, Ia);
    } catch {
    }
}
function We() {
  return Ve() ? !1 : Q.requireConsent === !1 || xe;
}
function Ve() {
  return at(ye).indexOf("0") !== -1;
}
function Ln(i) {
  ci.push(i);
}
function Dn(i) {
  const e = i !== xe, t = !i && dn !== !1;
  if (dn = i, xe = i, i)
    pi(), bi();
  else {
    Nt(ye, 0, ri), ma(), Ut(Pn);
    try {
      sessionStorage.removeItem($t);
    } catch {
    }
  }
  if (e || t)
    for (const n of ci)
      try {
        n(i);
      } catch {
      }
}
const Pa = /^[A-Za-z0-9]{4,8}$/;
function vt(i) {
  const e = i.toLowerCase().split("."), t = e[e.length - 2] ?? "", n = e[e.length - 1] ?? "", s = e.length >= 3 && t.length <= 3 && n.length === 2 ? 3 : 2;
  return e.slice(-s).join(".");
}
function Oa(i = typeof document > "u" ? "" : document.referrer, e = typeof window > "u" ? "" : window.location.hostname) {
  try {
    if (!i) return {};
    const t = new URL(i);
    if (vt(t.hostname) !== vt(e)) return {};
    const n = t.searchParams.get("s");
    return n && Pa.test(n) ? { s: n } : {};
  } catch {
    return {};
  }
}
function Ra() {
  const i = {};
  for (const [e, t] of new URL(
    window.location.href
  ).searchParams.entries())
    i[e] = t;
  return {
    ...Oa(),
    ...i,
    landing_page: window.location.origin + window.location.pathname,
    date_visited: (/* @__PURE__ */ new Date()).toISOString(),
    referrer: document.referrer
  };
}
function hn(i) {
  return oi.filter((e) => i[e] !== void 0).map((e) => e + "=" + String(i[e])).join("&");
}
function bt(i) {
  if (!i) return [];
  const e = i.attribution_history;
  if (Array.isArray(e))
    return e.filter(
      (n) => !!n && typeof n == "object" && !Array.isArray(n)
    );
  const t = {};
  for (const [n, s] of Object.entries(i))
    la.indexOf(n) === -1 && (t[n] = s);
  return Object.keys(t).length > 0 ? [t] : [];
}
function La(...i) {
  const e = /* @__PURE__ */ new Set(), t = [];
  for (const n of i)
    for (const s of n) {
      const r = String(s.date_visited ?? "") + "|" + hn(s);
      e.has(r) || (e.add(r), t.push(s));
    }
  return t.sort(
    (n, s) => String(n.date_visited ?? "").localeCompare(String(s.date_visited ?? ""))
  );
}
function bs(i) {
  return i.length <= aa ? i : [i[0], ...i.slice(-7)];
}
function mi(i) {
  return typeof i == "string" ? Date.parse(i) : NaN;
}
function Da(i, e) {
  return i.filter((t) => !(mi(t.date_visited) < e - ii));
}
const ja = [
  ["google", /(^|\.)google\.[a-z.]+$|googlequicksearchbox/],
  ["facebook", /(^|\.)(facebook|fb)\.com$/],
  ["instagram", /(^|\.)instagram\.com$/],
  ["bing", /(^|\.)bing\.com$/],
  ["duckduckgo", /(^|\.)duckduckgo\.com$/],
  ["chatgpt", /(^|\.)chatgpt\.com$/],
  ["tiktok", /(^|\.)tiktok\.com$/],
  ["snapchat", /(^|\.)snapchat\.com$/],
  ["linkedin", /(^|\.)linkedin\.com$/],
  ["pinterest", /(^|\.)pinterest\.[a-z.]+$/],
  ["yahoo", /(^|\.)yahoo\.com$/]
], $a = /^(mail|accounts|login|pay|payments|tagassistant)\.|\.android\.gm$/;
function yi(i) {
  const e = typeof i.referrer == "string" ? /^[a-z-]+:\/\/(?:www\.)?([^/:?#]+)/i.exec(i.referrer) : null;
  return e ? e[1].toLowerCase() : "";
}
function ws(i) {
  const e = yi(i);
  if (!e || $a.test(e)) return "";
  const t = ja.filter(([, n]) => n.test(e))[0];
  return t ? t[0] : "";
}
function Na(i) {
  if (typeof i.s != "string" || !i.s) return !1;
  const e = yi(i);
  return !e || vt(e) !== vt(window.location.hostname);
}
function vi(...i) {
  let e = null;
  for (const t of i) {
    const n = t == null ? void 0 : t.last_seen_at;
    typeof n == "string" && (!e || n > e) && (e = n);
  }
  return e;
}
function Ua(i, e, t) {
  if (i.length === 0) return [e];
  const n = i[i.length - 1], s = hn(e), r = hn(n);
  if (s && s !== r || Na(e) && e.s !== n.s)
    return bs([...i, e]);
  if (s || !t) return i;
  const o = ws(e);
  return !o || !r && !n.s && o === ws(n) ? i : bs([...i, e]);
}
function fn(i, e) {
  if (i.length === 0) return {};
  const t = i[0], s = { ...i[i.length - 1] }, r = (o, a) => {
    t[a] !== void 0 && (s[o] = t[a]);
  };
  return r("first_utm_source", "utm_source"), r("first_utm_medium", "utm_medium"), r("first_utm_campaign", "utm_campaign"), r("first_landing_page", "landing_page"), r("first_referrer", "referrer"), r("first_date_visited", "date_visited"), s.touch_count = i.length, s.attribution_history = i, e && (s.last_seen_at = e), s;
}
function bi() {
  if (!(typeof window > "u" || !Me) && !Ve())
    try {
      window.sessionStorage && sessionStorage.setItem(
        $t,
        JSON.stringify(Me)
      ), ga(Me);
    } catch {
    }
}
function Fa(i) {
  if (!(typeof window > "u")) {
    Q = { ...i, requireConsent: (i == null ? void 0 : i.requireConsent) !== !1 }, ne = void 0, xe = !1;
    try {
      const e = window.sessionStorage ? sessionStorage.getItem($t) : null;
      let t = null;
      if (e)
        try {
          const l = JSON.parse(e);
          l && typeof l == "object" && !Array.isArray(l) && (t = l);
        } catch {
        }
      const n = ya(), s = Ra(), r = Date.now(), o = mi(vi(t, n)), a = !isNaN(o) && r - o > ai, c = Ua(
        Da(
          La(bt(t), bt(n)),
          r
        ),
        s,
        a
      );
      Me = fn(c, s.date_visited), dn = null, Q.requireConsent ? (Ta(), ze = null, ve() === null ? xe = !1 : Rn()) : (xe = !0, ze = ve(), yt()), Ea(), Aa();
    } catch {
    }
  }
}
function wi(i) {
  let e = i.trim();
  if (!e) return "";
  const t = e.search(/[?#]/);
  return t >= 0 && (e = e.slice(0, t)), e.startsWith("/") || (e = "/" + e), e.length > 1 && e.endsWith("/") && (e = e.slice(0, -1)), e;
}
function Ma(i) {
  return wi(i).replace(/\./g, "_");
}
function _i() {
  try {
    if (typeof window > "u" || !window.localStorage) return null;
    const i = window.localStorage.getItem(ta);
    if (!i) return null;
    const e = JSON.parse(i), t = Array.isArray(e == null ? void 0 : e.visits) ? e.visits.filter(
      (l) => l && typeof l.page == "string" && typeof l.enteredAt == "number"
    ) : [], n = t[0], s = t[t.length - 1];
    if (!n || !s) return null;
    const r = [];
    for (const l of t) {
      const u = wi(l.page);
      u && r.indexOf(u) === -1 && r.push(u);
    }
    const o = t.reduce((l, u) => l + un(u), 0), a = {};
    for (const l of t) {
      const u = Ma(l.page);
      u && (a[u] = (a[u] ?? 0) + un(l));
    }
    const c = {};
    return Object.entries(a).slice(0, oa).forEach(([l, u]) => {
      c[l] = Math.round(u / 1e3);
    }), {
      time_per_page: c,
      visits: t.slice(-ra),
      visit_count: t.length,
      session_count: ua(t),
      unique_pages: r.length,
      total_time_seconds: Math.round(o / 1e3),
      pages: r.join(","),
      first_visit_at: new Date(n.enteredAt).toISOString(),
      last_visit_at: new Date(s.enteredAt).toISOString()
    };
  } catch {
    return null;
  }
}
function Ba() {
  try {
    if (!We()) return null;
    let i = {};
    if (typeof window < "u" && window.sessionStorage) {
      const n = sessionStorage.getItem($t);
      if (n) {
        const s = JSON.parse(n);
        s && typeof s == "object" && (i = s);
      }
    }
    Object.keys(i).length === 0 && Me && (i = { ...Me });
    let e = _i();
    Q.shareInsightsAcrossSubdomains !== !1 && (e = _a(
      e,
      wa()
    )), e && (i.enhanced_insights = e);
    const t = da();
    return t && (i.device = t), Object.keys(i).length > 0 ? JSON.stringify(i) : null;
  } catch {
    return null;
  }
}
const Si = "ei_cart_consent", za = 365 * 24 * 60 * 60 * 1e3, qa = 180 * 24 * 60 * 60 * 1e3, Ka = 1e3;
let re = null, F = null, nt = [], Je = null, Ze = [], Se, wt = !1;
const pn = (i) => i.s === "external";
let _t = !1;
function ki() {
  if (_t) return nt;
  let i;
  try {
    if (typeof window > "u" || !window.localStorage)
      return nt;
    i = localStorage.getItem(Si);
  } catch {
    return nt;
  }
  if (!i) return [];
  try {
    const e = JSON.parse(i);
    return Array.isArray(e) ? e.filter(
      (t) => !!t && typeof t == "object" && typeof t.c == "string" && (t.g === 0 || t.g === 1) && typeof t.at == "number" && (t.s === "popup" || t.s === "checkbox" || t.s === "exit_popup" || t.s === "external")
    ) : [];
  } catch {
    return [];
  }
}
function Ei(i, e) {
  const t = i.g ? za : qa;
  return e - i.at <= t;
}
function Jt(i) {
  const e = Date.now(), t = ki().filter(
    (n) => Ei(n, e) && !(n.c === i.c && pn(n) === pn(i))
  );
  t.push(i), nt = t;
  try {
    typeof window < "u" && window.localStorage && (localStorage.setItem(Si, JSON.stringify(t)), _t = !1);
  } catch {
    _t = !0;
  }
}
function le(i) {
  if (!re) return null;
  const e = Date.now();
  return ki().find(
    (t) => t.c === re && pn(t) === i && Ei(t, e)
  ) ?? null;
}
function _s(i) {
  return {
    granted: i.g === 1,
    source: i.s,
    at: new Date(i.at).toISOString(),
    ...i.t ? { text: i.t } : {},
    ...i.l ? { locale: i.l } : {}
  };
}
function ft() {
  wt = w.isGranted();
  for (const i of [...Ze])
    try {
      i();
    } catch {
    }
}
function Ha() {
  w.isGranted() !== wt && ft();
}
class w {
  /**
   * Take the campaign's settings into use. Called by the cart tool once it
   * has read the campaign.
   */
  static configure(e, t) {
    re = e, F = t && typeof t == "object" ? t : {}, wt = w.isGranted(), Se && (clearInterval(Se), Se = void 0), F.marketing_consent_sufficient === !0 && w.isPrivacyPolicyConfirmed() && typeof window < "u" && (Se = setInterval(Ha, Ka));
  }
  /**
   * Whether the organization has confirmed that its privacy policy covers
   * cart reminders. False until the campaign has been read.
   */
  static isPrivacyPolicyConfirmed() {
    const e = F == null ? void 0 : F.privacy_policy_confirmed_at;
    return typeof e == "string" && e.trim() !== "";
  }
  /** The campaign leaves the asking to the site. */
  static isExternal() {
    return (F == null ? void 0 : F.external) === !0;
  }
  static settings() {
    return F ?? {};
  }
  /** The visitor's answer to our own question, when they have given one. */
  static ownAnswer() {
    const e = le(!1);
    return e ? e.g ? "granted" : "denied" : null;
  }
  static marketingGranted() {
    return (F == null ? void 0 : F.marketing_consent_sufficient) !== !0 ? !1 : Gt() !== !0 ? (Je = null, !1) : (Je === null && (Je = Date.now()), !0);
  }
  /**
   * The agreement a cart is captured on, or null when there is none. This
   * is what goes with every cart upload.
   */
  static current() {
    if (!w.isPrivacyPolicyConfirmed()) return null;
    if (w.isExternal()) {
      const t = le(!0);
      return t != null && t.g ? _s(t) : null;
    }
    const e = le(!1);
    return e ? e.g ? _s(e) : null : w.marketingGranted() ? {
      granted: !0,
      source: "marketing",
      at: new Date(Je ?? Date.now()).toISOString()
    } : null;
  }
  static isGranted() {
    return w.current() !== null;
  }
  /**
   * Whether what is kept for reminders may go on the device before a cart
   * is captured (the address from the search box, a reservation read from
   * the booking engine): the visitor has agreed to cart reminders, or has
   * accepted marketing storage in the site's consent tool. Unlike
   * isGranted, marketing counts here whatever the campaign's setting:
   * this is about storage, not about sending reminders.
   */
  static allowsStorage() {
    return w.isGranted() || Gt() === !0;
  }
  /**
   * Whether the visitor has said no: to our own question, to the site
   * (external campaigns), or to marketing in the site's consent tool
   * where that is what the campaign goes by. Not the same as "has not
   * agreed": a visitor who has not been asked has refused nothing.
   */
  static isRefused() {
    var t;
    if (w.isExternal())
      return ((t = le(!0)) == null ? void 0 : t.g) === 0;
    const e = le(!1);
    return e ? e.g === 0 : (F == null ? void 0 : F.marketing_consent_sufficient) === !0 && Gt() === !1;
  }
  /** Whether the visitor is to be asked our own question now. */
  static needsAnswer() {
    return w.isPrivacyPolicyConfirmed() && !w.isExternal() && le(!1) === null && !w.marketingGranted();
  }
  /**
   * Whether our checkbox belongs by the contact fields: for visitors who
   * have answered our own question, so that they can change the answer.
   */
  static showsCheckbox() {
    return w.isPrivacyPolicyConfirmed() && !w.isExternal() && le(!1) !== null;
  }
  /** The visitor said yes to our own question. */
  static grant(e, t, n) {
    re && (Jt({
      c: re,
      g: 1,
      s: e,
      at: Date.now(),
      ...t ? { t: t.slice(0, 2e3) } : {},
      ...n ? { l: n } : {}
    }), ft());
  }
  /** The visitor said no to our own question, or took a yes back. */
  static deny(e) {
    re && (Jt({ c: re, g: 0, s: e, at: Date.now() }), ft());
  }
  /**
   * The site reports the visitor's answer (sdk.setAbandonedCartConsent).
   * Only counts for campaigns set to collect consent externally. May be
   * called before the campaign has been read.
   */
  static setExternal(e, t) {
    const n = re ?? t;
    n && (Jt({ c: n, g: e ? 1 : 0, s: "external", at: Date.now() }), ft());
  }
  /**
   * The record that takes an agreement back for a cart already captured:
   * sent once when the visitor's yes is gone again.
   */
  static withdrawal() {
    const e = le(w.isExternal());
    return {
      granted: !1,
      source: w.isExternal() ? "external" : e && !e.g ? e.s : "marketing",
      at: new Date(e && !e.g ? e.at : Date.now()).toISOString()
    };
  }
  /**
   * Hear about every answer the visitor gives (also a first "no", which
   * changes what is shown but not what is captured), and about marketing
   * consent coming or going. Returns the undo.
   */
  static onChange(e) {
    return Ze.push(e), () => {
      Ze = Ze.filter((t) => t !== e);
    };
  }
  /** For tests: forget the campaign and what is held in memory. */
  static reset() {
    re = null, F = null, nt = [], _t = !1, Je = null, Ze = [], wt = !1, Se && (clearInterval(Se), Se = void 0);
  }
}
let Ne = null;
const I = class I {
  constructor(e) {
    h(this, "options");
    h(this, "supabaseService");
    h(this, "prefill", new H());
    /** Kept while off the page, so a typed value survives a re-render. */
    h(this, "field");
    h(this, "observer");
    h(this, "filledCheckoutField");
    h(this, "isInitialized", !1);
    this.options = e, this.supabaseService = new Te(
      e.supabaseUrl,
      e.supabaseAnonKey
    );
  }
  async initialize() {
    return this.isInitialized || (this.isInitialized = !0, typeof window > "u" || typeof MutationObserver > "u") || !await this.isEnabled() || !this.isInitialized || (this.field = this.createField(), this.observer = new MutationObserver(() => this.sync()), this.observer.observe(document.body, { childList: !0, subtree: !0 }), this.sync()), !0;
  }
  destroy() {
    var e, t;
    (e = this.observer) == null || e.disconnect(), this.observer = void 0, (t = this.field) == null || t.remove(), this.field = void 0, this.filledCheckoutField = void 0, this.prefill.destroy(), this.isInitialized = !1;
  }
  /** Whether the options ask for the campaign switch to be checked at all. */
  static isRequested(e) {
    var n, s;
    if (!e.checkoutCampaignId)
      return !1;
    const t = (n = e.features) == null ? void 0 : n.searchEmail;
    return t === void 0 ? ((s = e.features) == null ? void 0 : s.abandonedCart) === !0 : t === !0;
  }
  async isEnabled() {
    var t, n;
    if (!I.isRequested(this.options))
      return !1;
    const e = await this.supabaseService.getCheckoutCampaign(
      this.options.checkoutCampaignId
    );
    return (e == null ? void 0 : e.type) === "bookvisit" && ((n = (t = e.config) == null ? void 0 : t.bookvisit) == null ? void 0 : n.search_email) === !0;
  }
  sync() {
    I.storeHeldEmail(), this.placeField(), this.fillCheckout();
  }
  /**
   * The address from the search box: the stored one, or the one this page
   * holds while storing is not allowed yet.
   */
  static currentEmail() {
    var t;
    let e = null;
    try {
      e = sessionStorage.getItem(I.STORAGE_KEY);
    } catch {
    }
    return ((t = H.clean(e ?? Ne, null, null)) == null ? void 0 : t.email) ?? null;
  }
  /** Write the held address to the device, when the visitor allows it. */
  static storeHeldEmail() {
    if (!(!Ne || !w.allowsStorage()))
      try {
        sessionStorage.setItem(I.STORAGE_KEY, Ne), Ne = null;
      } catch (e) {
        console.warn("Failed to persist search email:", e);
      }
  }
  /** Forget the address, on the device and on the page. */
  static forgetEmail() {
    Ne = null;
    try {
      sessionStorage.removeItem(I.STORAGE_KEY);
    } catch {
    }
  }
  /** Right above the row holding the search button. */
  placeField() {
    var r;
    const e = this.field, t = document.getElementById(I.SEARCH_BOX_ID), n = t == null ? void 0 : t.querySelector(I.SEARCH_BUTTON);
    if (!e || !t || !n)
      return;
    let s = n;
    for (; s.parentElement && s.parentElement !== t; )
      s = s.parentElement;
    if (e.parentElement !== t || e.nextElementSibling !== s) {
      const o = e.querySelector("input"), a = this.storedEmail() ?? "";
      o && o.value !== a && ((r = H.clean(o.value, null, null)) != null && r.email) && (o.value = a), t.insertBefore(e, s);
    }
  }
  /** Each checkout email field BookVisit renders is filled once. */
  fillCheckout() {
    if (!I.CHECKOUT_PATH.test(window.location.pathname))
      return;
    const e = document.querySelector(
      H.EMAIL_FIELD
    );
    if (!e || e === this.filledCheckoutField)
      return;
    const t = this.storedEmail();
    t && (this.filledCheckoutField = e, this.prefill.fill({ email: t }));
  }
  /**
   * Not `type="email"`, so neither our checkout prefill nor BookVisit's
   * form code mistakes it for the checkout email field.
   */
  createField() {
    this.ensureStyle();
    const e = ln.get("email"), t = document.createElement("label");
    t.setAttribute(I.FIELD_ATTRIBUTE, ""), t.setAttribute(pt.NO_CAPTURE_ATTRIBUTE, ""), t.className = I.FIELD_CLASS, t.innerHTML = I.ICON;
    const n = document.createElement("input");
    return n.type = "text", n.name = "ei-search-email", n.inputMode = "email", n.autocomplete = "email", n.spellcheck = !1, n.setAttribute("autocapitalize", "off"), n.setAttribute("aria-label", e), n.placeholder = e, n.style.cssText = I.INPUT_STYLE, n.value = this.storedEmail() ?? "", n.addEventListener("input", () => this.storeEmail(n.value)), t.appendChild(n), t;
  }
  storedEmail() {
    return I.currentEmail();
  }
  /**
   * Only a complete address is kept; clearing the field forgets it. Kept
   * on the page, and on the device only when the visitor allows it.
   */
  storeEmail(e) {
    var n;
    const t = (n = H.clean(e, null, null)) == null ? void 0 : n.email;
    if (!t) {
      I.forgetEmail();
      return;
    }
    I.forgetEmail(), Ne = t, I.storeHeldEmail();
  }
  ensureStyle() {
    if (document.getElementById(I.STYLE_ID))
      return;
    const e = document.createElement("style");
    e.id = I.STYLE_ID, e.textContent = I.CSS, document.head.appendChild(e);
  }
};
h(I, "FIELD_ATTRIBUTE", "data-ei-search-email"), h(I, "STORAGE_KEY", "ei_search_email"), h(I, "STYLE_ID", "ei-search-email-style"), h(I, "SEARCH_BOX_ID", "calendarInnerWrapper"), h(I, "SEARCH_BUTTON", '[data-testid="search_button"]'), h(I, "CHECKOUT_PATH", /\/checkout(\/|$)/), /** The guest picker's classes, which BookVisit's stylesheet already has. */
h(I, "FIELD_CLASS", "sm:w-full bv:flex bv:min-h-[40px] bv:w-full bv:grid-cols-[max-content_1fr] bv:content-center bv:items-center bv:whitespace-nowrap bv:rounded-bv_inputRoundedCorners bv:border-bv_inputBorderWidth bv:border-solid bv:border-bv_formBorderColor bv:bg-bv_formBackground bv:px-[10px] bv:py-[5px] bv:text-left bv:font-bv_bodyFontFamily bv:text-bv_bodyFontSize bv:leading-bv_bodyLineHeight bv:text-bv_formColor bv:shadow-bv_inputTextBoxShadow bv:transition-[filter,background] bv:duration-200 bv:bv_small:w-full bv:hover:border-bv_inputBorderWidth! bv:hover:border-bv_inputBorderColor! bv:hover:bg-bv_formBackground! bv:hover:text-bv_formColor! bv:bv_large:mt-[20px]"), h(I, "INPUT_STYLE", [
  "flex:1 1 auto",
  "min-width:0",
  "width:100%",
  "height:auto",
  "margin:0",
  "padding:0 0 0 8px",
  "border:0",
  "border-radius:0",
  "background:transparent",
  "box-shadow:none",
  "outline:none",
  "color:inherit",
  "font:inherit"
].join(";")), h(I, "CSS", `[${I.FIELD_ATTRIBUTE}]{cursor:text}[${I.FIELD_ATTRIBUTE}]:focus-within{outline:2px solid currentColor;outline-offset:-2px}[${I.FIELD_ATTRIBUTE}] input::placeholder{color:inherit;opacity:0.7}`), /** Font Awesome's regular envelope, like the guest picker's user icon. */
h(I, "ICON", '<svg data-prefix="far" data-icon="envelope" class="svg-inline--fa fa-envelope bv:text-[18px] bv:opacity-60" role="img" viewBox="0 0 512 512" aria-hidden="true"><path fill="currentColor" d="M64 112c-8.8 0-16 7.2-16 16l0 22.1L220.5 291.7c20.7 17 50.4 17 71.1 0L464 150.1l0-22.1c0-8.8-7.2-16-16-16L64 112zM48 212.2L48 384c0 8.8 7.2 16 16 16l384 0c8.8 0 16-7.2 16-16l0-171.8L322 328.8c-38.4 31.5-93.7 31.5-132 0L48 212.2zM0 128C0 92.7 28.7 64 64 64l384 0c35.3 0 64 28.7 64 64l0 256c0 35.3-28.7 64-64 64L64 448c-35.3 0-64-28.7-64-64L0 128z"></path></svg>');
let ee = I;
const Ss = {
  en: {
    title: "Want a reminder if you get interrupted?",
    body: "If you don't get to finish, we can send you an email or text message with a link straight back to where you left off, so you don't have to start over. We only use the contact details you enter here for that, and you can say no at any time.",
    accept: "Yes, remind me",
    decline: "No thanks",
    checkbox: "Send me a reminder with a link back here if I don't finish",
    privacy_label: "Privacy policy",
    exit_title: "Leaving already? We can save your cart",
    exit_body: "Enter your email address and we'll send you a reminder with a link straight back to your cart, so you can finish when it suits you. We only use the address for this, and you can unsubscribe in the reminder.",
    exit_email: "Email address",
    exit_accept: "Yes, send me a reminder",
    exit_decline: "No thanks",
    exit_invalid: "Enter a valid email address",
    exit_done: "Thanks! We'll send you a link if you don't finish."
  },
  nb: {
    title: "Vil du ha en påminnelse hvis du blir avbrutt?",
    body: "Hvis du ikke rekker å fullføre, kan vi sende deg en e-post eller SMS med lenke rett tilbake dit du slapp, så du slipper å begynne på nytt. Vi bruker kontaktinformasjonen du oppgir her kun til dette, og du kan når som helst si nei.",
    accept: "Ja takk, send påminnelse",
    decline: "Nei takk",
    checkbox: "Send meg en påminnelse med lenke tilbake hit hvis jeg ikke fullfører",
    privacy_label: "Personvernerklæring",
    exit_title: "På vei ut? Vi kan ta vare på handlekurven din",
    exit_body: "Skriv inn e-postadressen din, så sender vi deg en påminnelse med lenke rett tilbake til handlekurven, slik at du kan fullføre når det passer. Vi bruker adressen kun til dette, og du kan melde deg av i påminnelsen.",
    exit_email: "E-postadresse",
    exit_accept: "Ja takk, send påminnelse",
    exit_decline: "Nei takk",
    exit_invalid: "Skriv inn en gyldig e-postadresse",
    exit_done: "Takk! Vi sender deg en lenke hvis du ikke fullfører."
  },
  sv: {
    title: "Vill du ha en påminnelse om du blir avbruten?",
    body: "Om du inte hinner slutföra kan vi skicka ett mejl eller sms med en länk direkt tillbaka dit du var, så att du slipper börja om. Vi använder kontaktuppgifterna du anger här enbart till detta, och du kan när som helst säga nej.",
    accept: "Ja tack, skicka påminnelse",
    decline: "Nej tack",
    checkbox: "Skicka en påminnelse med en länk tillbaka hit om jag inte slutför",
    privacy_label: "Integritetspolicy",
    exit_title: "På väg härifrån? Vi kan spara din varukorg",
    exit_body: "Ange din e-postadress så skickar vi en påminnelse med en länk direkt tillbaka till varukorgen, så att du kan slutföra när det passar. Vi använder adressen enbart till detta, och du kan avregistrera dig i påminnelsen.",
    exit_email: "E-postadress",
    exit_accept: "Ja tack, skicka påminnelse",
    exit_decline: "Nej tack",
    exit_invalid: "Ange en giltig e-postadress",
    exit_done: "Tack! Vi skickar en länk om du inte slutför."
  },
  da: {
    title: "Vil du have en påmindelse, hvis du bliver afbrudt?",
    body: "Hvis du ikke når at blive færdig, kan vi sende dig en e-mail eller sms med et link direkte tilbage til, hvor du slap, så du ikke skal begynde forfra. Vi bruger kun de kontaktoplysninger, du angiver her, til dette, og du kan til enhver tid sige nej.",
    accept: "Ja tak, send påmindelse",
    decline: "Nej tak",
    checkbox: "Send mig en påmindelse med et link tilbage hertil, hvis jeg ikke bliver færdig",
    privacy_label: "Privatlivspolitik",
    exit_title: "På vej væk? Vi kan gemme din kurv",
    exit_body: "Skriv din e-mailadresse, så sender vi dig en påmindelse med et link direkte tilbage til kurven, så du kan gøre den færdig, når det passer dig. Vi bruger kun adressen til dette, og du kan afmelde dig i påmindelsen.",
    exit_email: "E-mailadresse",
    exit_accept: "Ja tak, send påmindelse",
    exit_decline: "Nej tak",
    exit_invalid: "Skriv en gyldig e-mailadresse",
    exit_done: "Tak! Vi sender dig et link, hvis du ikke bliver færdig."
  },
  de: {
    title: "Möchten Sie eine Erinnerung, falls Sie unterbrochen werden?",
    body: "Wenn Sie nicht fertig werden, können wir Ihnen eine E-Mail oder SMS mit einem Link direkt zurück an die Stelle senden, an der Sie aufgehört haben, damit Sie nicht von vorn beginnen müssen. Wir verwenden die hier angegebenen Kontaktdaten nur dafür, und Sie können jederzeit Nein sagen.",
    accept: "Ja, bitte erinnern",
    decline: "Nein danke",
    checkbox: "Senden Sie mir eine Erinnerung mit einem Link hierher zurück, falls ich nicht fertig werde",
    privacy_label: "Datenschutzerklärung",
    exit_title: "Schon auf dem Sprung? Wir merken uns Ihren Warenkorb",
    exit_body: "Geben Sie Ihre E-Mail-Adresse ein, und wir senden Ihnen eine Erinnerung mit einem Link direkt zurück zu Ihrem Warenkorb, damit Sie abschließen können, wann es Ihnen passt. Wir verwenden die Adresse nur dafür, und Sie können sich in der Erinnerung abmelden.",
    exit_email: "E-Mail-Adresse",
    exit_accept: "Ja, bitte erinnern",
    exit_decline: "Nein danke",
    exit_invalid: "Bitte geben Sie eine gültige E-Mail-Adresse ein",
    exit_done: "Danke! Wir senden Ihnen einen Link, falls Sie nicht abschließen."
  },
  es: {
    title: "¿Quieres un recordatorio si te interrumpen?",
    body: "Si no llegas a terminar, podemos enviarte un correo electrónico o un SMS con un enlace directo al punto donde lo dejaste, para que no tengas que empezar de nuevo. Solo usamos para esto los datos de contacto que indiques aquí, y puedes decir que no en cualquier momento.",
    accept: "Sí, quiero el recordatorio",
    decline: "No, gracias",
    checkbox: "Quiero recibir un recordatorio con un enlace para volver aquí si no termino",
    privacy_label: "Política de privacidad",
    exit_title: "¿Ya te vas? Podemos guardar tu carrito",
    exit_body: "Escribe tu correo electrónico y te enviaremos un recordatorio con un enlace directo a tu carrito, para que termines cuando te venga bien. Solo usamos la dirección para esto, y puedes darte de baja en el recordatorio.",
    exit_email: "Correo electrónico",
    exit_accept: "Sí, quiero el recordatorio",
    exit_decline: "No, gracias",
    exit_invalid: "Escribe un correo electrónico válido",
    exit_done: "¡Gracias! Te enviaremos un enlace si no terminas."
  },
  it: {
    title: "Vuoi un promemoria se vieni interrotto?",
    body: "Se non riesci a completare, possiamo inviarti un'e-mail o un SMS con un link per tornare direttamente al punto in cui eri rimasto, così non devi ricominciare da capo. Usiamo i dati di contatto che inserisci qui solo per questo, e puoi dire di no in qualsiasi momento.",
    accept: "Sì, inviami un promemoria",
    decline: "No, grazie",
    checkbox: "Inviami un promemoria con un link per tornare qui se non completo",
    privacy_label: "Informativa sulla privacy",
    exit_title: "Stai già andando via? Possiamo salvare il tuo carrello",
    exit_body: "Inserisci il tuo indirizzo e-mail e ti invieremo un promemoria con un link per tornare direttamente al carrello, così puoi completare quando ti è comodo. Usiamo l'indirizzo solo per questo, e puoi disiscriverti dal promemoria.",
    exit_email: "Indirizzo e-mail",
    exit_accept: "Sì, inviami un promemoria",
    exit_decline: "No, grazie",
    exit_invalid: "Inserisci un indirizzo e-mail valido",
    exit_done: "Grazie! Ti invieremo un link se non completi."
  }
}, Wa = { no: "nb", nn: "nb" }, ks = [
  "title",
  "body",
  "accept",
  "decline",
  "checkbox",
  "privacy_label",
  "exit_title",
  "exit_body",
  "exit_email",
  "exit_accept",
  "exit_decline",
  "exit_invalid",
  "exit_done"
];
function gn(i) {
  var s;
  const e = ((s = i == null ? void 0 : i.popup) == null ? void 0 : s.texts) ?? {}, t = typeof document < "u" ? (document.documentElement.lang || "").split("-")[0].toLowerCase() : "", n = (r) => {
    const o = e[r], a = {};
    if (!o || typeof o != "object") return a;
    for (const c of ks) {
      const l = o[c];
      typeof l == "string" && l.trim() && (a[c] = l.trim());
    }
    return a;
  };
  for (const r of [t, jt.getUserLocale()]) {
    if (!r) continue;
    const o = Wa[r] ?? r, a = n(o), c = Ss[o];
    if (c) return { locale: o, texts: { ...c, ...a } };
    if (ks.every((l) => a[l]))
      return { locale: o, texts: a };
  }
  return {
    locale: "en",
    texts: { ...Ss.en, ...n("en") }
  };
}
function Ci(i, e = !1) {
  if (typeof i != "string" || !i.trim()) return null;
  try {
    const t = new URL(i.trim());
    if (t.protocol === "https:" || t.protocol === "http:" && !e) return t.href;
  } catch {
  }
  return null;
}
function jn(i, e) {
  var s;
  const t = Ci((s = i == null ? void 0 : i.popup) == null ? void 0 : s.privacy_url);
  if (!t) return null;
  const n = document.createElement("a");
  return n.href = t, n.target = "_blank", n.rel = "noopener noreferrer", n.textContent = e, n.style.cssText = "color:inherit;text-decoration:underline", n;
}
function Va(i) {
  return `${i.title}
${i.body}
[${i.accept}]`;
}
const xt = class xt {
  constructor() {
    h(this, "root");
    h(this, "previousFocus");
    h(this, "onKeyDown");
  }
  isVisible() {
    var e;
    return !!((e = this.root) != null && e.isConnected);
  }
  show(e) {
    var A;
    if (typeof document > "u" || this.isVisible())
      return;
    const { config: t, resolved: n, onAccept: s, onDecline: r } = e, { texts: o } = n, a = ((A = t == null ? void 0 : t.popup) == null ? void 0 : A.style) ?? {}, c = a.position !== "bottom", l = typeof a.radius == "number" && a.radius >= 0 && a.radius <= 40 ? a.radius : 12, u = document.createElement("div");
    u.setAttribute("data-ei-cart-consent-popup", ""), u.setAttribute("lang", n.locale), u.style.cssText = [
      "position:fixed",
      `z-index:${xt.Z_INDEX}`,
      "box-sizing:border-box",
      "display:flex",
      "justify-content:center",
      c ? "inset:0;align-items:center;padding:16px;background:rgba(0,0,0,0.45)" : "left:0;right:0;bottom:0;align-items:flex-end;padding:12px;pointer-events:none"
    ].join(";");
    const d = document.createElement("div");
    d.setAttribute("role", "dialog"), d.setAttribute("aria-modal", c ? "true" : "false"), d.setAttribute("aria-labelledby", "ei-cart-consent-title"), d.setAttribute("aria-describedby", "ei-cart-consent-body"), d.tabIndex = -1, d.style.cssText = [
      "box-sizing:border-box",
      "width:100%",
      "max-width:440px",
      "max-height:calc(100vh - 32px)",
      "overflow:auto",
      "padding:24px",
      `border-radius:${l}px`,
      "background:#ffffff",
      "color:#1a1a1a",
      "box-shadow:0 10px 40px rgba(0,0,0,0.25)",
      "font-family:inherit",
      "font-size:15px",
      "line-height:1.5",
      "text-align:left",
      "pointer-events:auto",
      "outline:none"
    ].join(";"), a.background && (d.style.background = a.background), a.text && (d.style.color = a.text);
    const f = Ci(a.image_url, !0);
    if (f) {
      const b = document.createElement("img");
      b.src = f, b.alt = "", b.style.cssText = "display:block;max-width:100%;max-height:120px;margin:0 0 16px;border-radius:6px", d.appendChild(b);
    }
    const p = document.createElement("h2");
    p.id = "ei-cart-consent-title", p.textContent = o.title, p.style.cssText = "margin:0 0 8px;font-size:19px;line-height:1.3;font-weight:600;color:inherit";
    const g = document.createElement("p");
    g.id = "ei-cart-consent-body", g.textContent = o.body, g.style.cssText = "margin:0;color:inherit", d.append(p, g);
    const v = jn(t, o.privacy_label);
    if (v) {
      const b = document.createElement("p");
      b.style.cssText = "margin:8px 0 0;font-size:14px", b.appendChild(v), d.appendChild(b);
    }
    const m = document.createElement("div");
    m.style.cssText = "display:flex;flex-wrap:wrap;gap:10px;margin-top:20px";
    const S = [
      "flex:1 1 150px",
      "min-height:44px",
      "padding:10px 16px",
      "box-sizing:border-box",
      `border-radius:${Math.min(l, 22)}px`,
      "font:inherit",
      "font-weight:600",
      "cursor:pointer"
    ].join(";"), k = document.createElement("button");
    k.type = "button", k.setAttribute("data-ei-cart-consent-accept", ""), k.textContent = o.accept, k.style.cssText = `${S};border:2px solid #1a1a1a;background:#1a1a1a;color:#ffffff`, a.button_background && (k.style.background = a.button_background, k.style.borderColor = a.button_background), a.button_text && (k.style.color = a.button_text);
    const y = document.createElement("button");
    y.type = "button", y.setAttribute("data-ei-cart-consent-decline", ""), y.textContent = o.decline, y.style.cssText = `${S};border:2px solid currentColor;background:transparent;color:inherit`;
    const _ = (b) => {
      this.hide(), b();
    };
    if (k.addEventListener("click", () => _(s)), y.addEventListener("click", () => _(r)), m.append(y, k), d.appendChild(m), u.appendChild(d), this.onKeyDown = (b) => {
      if (b.key === "Escape") {
        b.stopPropagation(), _(r);
        return;
      }
      if (b.key !== "Tab" || !c) return;
      const x = Array.from(
        d.querySelectorAll("a[href], button")
      );
      if (!x.length) return;
      const E = x[0], U = x[x.length - 1], z = document.activeElement;
      b.shiftKey && (z === E || z === d) ? (b.preventDefault(), U.focus()) : !b.shiftKey && z === U && (b.preventDefault(), E.focus());
    }, u.addEventListener("keydown", this.onKeyDown), this.previousFocus = document.activeElement, document.body.appendChild(u), this.root = u, c)
      try {
        d.focus({ preventScroll: !0 });
      } catch {
      }
  }
  hide() {
    const e = this.root;
    if (!e) return;
    this.root = void 0, this.onKeyDown && e.removeEventListener("keydown", this.onKeyDown);
    const t = e.contains(document.activeElement);
    if (e.remove(), t && this.previousFocus instanceof HTMLElement)
      try {
        this.previousFocus.focus({ preventScroll: !0 });
      } catch {
      }
    this.previousFocus = void 0;
  }
};
h(xt, "Z_INDEX", "2147483645");
let mn = xt;
function Ga(i) {
  const { config: e, resolved: t, checked: n, onChange: s } = i, r = document.createElement("div");
  r.setAttribute("data-ei-cart-consent-checkbox", ""), r.setAttribute("data-ei-no-capture", ""), r.setAttribute("lang", t.locale), r.style.cssText = "display:flex;align-items:flex-start;gap:10px;margin:12px 0 0;font:inherit;font-size:14px;line-height:1.4;color:inherit;text-align:left";
  const o = document.createElement("input");
  o.type = "checkbox", o.id = "ei-cart-consent", o.name = "ei-cart-consent", o.checked = n, o.style.cssText = "flex:0 0 auto;width:18px;height:18px;margin:1px 0 0;cursor:pointer;appearance:auto;-webkit-appearance:checkbox", o.addEventListener("change", () => s(o.checked));
  const a = document.createElement("span"), c = document.createElement("label");
  c.htmlFor = o.id, c.textContent = t.texts.checkbox, c.style.cssText = "cursor:pointer", a.appendChild(c);
  const l = jn(e, t.texts.privacy_label);
  return l && a.append(" ", l), r.append(o, a), r;
}
function Ja(i) {
  return `${i.exit_title}
${i.exit_body}
[${i.exit_accept}]`;
}
const Ya = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, Tt = class Tt {
  constructor() {
    h(this, "root");
    h(this, "previousFocus");
    h(this, "doneTimer");
  }
  isVisible() {
    var e;
    return !!((e = this.root) != null && e.isConnected);
  }
  show(e) {
    var A;
    if (typeof document > "u" || this.isVisible())
      return;
    const { config: t, resolved: n, onSubmit: s, onDecline: r } = e, { texts: o } = n, a = ((A = t == null ? void 0 : t.popup) == null ? void 0 : A.style) ?? {}, c = typeof a.radius == "number" && a.radius >= 0 && a.radius <= 40 ? a.radius : 12, l = document.createElement("div");
    l.setAttribute("data-ei-cart-exit-popup", ""), l.setAttribute("data-ei-no-capture", ""), l.setAttribute("lang", n.locale), l.style.cssText = [
      "position:fixed",
      "inset:0",
      `z-index:${Tt.Z_INDEX}`,
      "box-sizing:border-box",
      "display:flex",
      "align-items:center",
      "justify-content:center",
      "padding:16px",
      "background:rgba(0,0,0,0.45)"
    ].join(";");
    const u = document.createElement("form");
    u.noValidate = !0, u.setAttribute("role", "dialog"), u.setAttribute("aria-modal", "true"), u.setAttribute("aria-labelledby", "ei-cart-exit-title"), u.setAttribute("aria-describedby", "ei-cart-exit-body"), u.style.cssText = [
      "box-sizing:border-box",
      "width:100%",
      "max-width:440px",
      "max-height:calc(100vh - 32px)",
      "overflow:auto",
      "margin:0",
      "padding:24px",
      `border-radius:${c}px`,
      "background:#ffffff",
      "color:#1a1a1a",
      "box-shadow:0 10px 40px rgba(0,0,0,0.25)",
      "font-family:inherit",
      "font-size:15px",
      "line-height:1.5",
      "text-align:left"
    ].join(";"), a.background && (u.style.background = a.background), a.text && (u.style.color = a.text);
    const d = document.createElement("h2");
    d.id = "ei-cart-exit-title", d.textContent = o.exit_title, d.style.cssText = "margin:0 0 8px;font-size:19px;line-height:1.3;font-weight:600;color:inherit";
    const f = document.createElement("p");
    f.id = "ei-cart-exit-body", f.textContent = o.exit_body, f.style.cssText = "margin:0;color:inherit";
    const p = document.createElement("label");
    p.htmlFor = "ei-cart-exit-email", p.textContent = o.exit_email, p.style.cssText = "display:block;margin:16px 0 6px;font-size:14px;font-weight:600";
    const g = document.createElement("input");
    g.id = "ei-cart-exit-email", g.name = "ei-cart-exit-email", g.type = "text", g.inputMode = "email", g.autocomplete = "email", g.spellcheck = !1, g.setAttribute("autocapitalize", "off"), g.setAttribute("aria-describedby", "ei-cart-exit-error"), g.style.cssText = [
      "box-sizing:border-box",
      "display:block",
      "width:100%",
      "min-height:44px",
      "padding:10px 12px",
      "border:1px solid #767676",
      `border-radius:${Math.min(c, 10)}px`,
      "background:#ffffff",
      "color:#1a1a1a",
      "font:inherit",
      "font-size:16px"
    ].join(";");
    const v = document.createElement("p");
    v.id = "ei-cart-exit-error", v.setAttribute("role", "alert"), v.style.cssText = "margin:6px 0 0;min-height:1.4em;font-size:14px;color:#b3261e", u.append(d, f, p, g, v);
    const m = jn(t, o.privacy_label);
    if (m) {
      const b = document.createElement("p");
      b.style.cssText = "margin:4px 0 0;font-size:14px", b.appendChild(m), u.appendChild(b);
    }
    const S = document.createElement("div");
    S.style.cssText = "display:flex;flex-wrap:wrap;gap:10px;margin-top:16px";
    const k = [
      "flex:1 1 150px",
      "min-height:44px",
      "padding:10px 16px",
      "box-sizing:border-box",
      `border-radius:${Math.min(c, 22)}px`,
      "font:inherit",
      "font-weight:600",
      "cursor:pointer"
    ].join(";"), y = document.createElement("button");
    y.type = "button", y.setAttribute("data-ei-cart-exit-decline", ""), y.textContent = o.exit_decline, y.style.cssText = `${k};border:2px solid currentColor;background:transparent;color:inherit`;
    const _ = document.createElement("button");
    _.type = "submit", _.setAttribute("data-ei-cart-exit-accept", ""), _.textContent = o.exit_accept, _.style.cssText = `${k};border:2px solid #1a1a1a;background:#1a1a1a;color:#ffffff`, a.button_background && (_.style.background = a.button_background, _.style.borderColor = a.button_background), a.button_text && (_.style.color = a.button_text), S.append(y, _), u.appendChild(S), l.appendChild(u), y.addEventListener("click", () => {
      this.hide(), r();
    }), u.addEventListener("submit", (b) => {
      b.preventDefault();
      const x = g.value.trim();
      if (!Ya.test(x)) {
        v.textContent = o.exit_invalid, g.setAttribute("aria-invalid", "true"), g.focus();
        return;
      }
      s(x), u.replaceChildren();
      const E = document.createElement("p");
      E.setAttribute("role", "status"), E.textContent = o.exit_done, E.style.cssText = "margin:0;font-size:16px;font-weight:600", u.appendChild(E), this.doneTimer = setTimeout(() => this.hide(), 2500);
    }), l.addEventListener("keydown", (b) => {
      if (b.key === "Escape") {
        b.stopPropagation();
        const Ae = !u.contains(g);
        this.hide(), Ae || r();
        return;
      }
      if (b.key !== "Tab") return;
      const x = Array.from(
        u.querySelectorAll("a[href], button, input")
      );
      if (!x.length) return;
      const E = x[0], U = x[x.length - 1], z = document.activeElement;
      b.shiftKey && z === E ? (b.preventDefault(), U.focus()) : !b.shiftKey && z === U && (b.preventDefault(), E.focus());
    }), this.previousFocus = document.activeElement, document.body.appendChild(l), this.root = l;
    try {
      g.focus({ preventScroll: !0 });
    } catch {
    }
  }
  hide() {
    this.doneTimer && (clearTimeout(this.doneTimer), this.doneTimer = void 0);
    const e = this.root;
    if (!e) return;
    this.root = void 0;
    const t = e.contains(document.activeElement);
    if (e.remove(), t && this.previousFocus instanceof HTMLElement)
      try {
        this.previousFocus.focus({ preventScroll: !0 });
      } catch {
      }
    this.previousFocus = void 0;
  }
};
h(Tt, "Z_INDEX", "2147483645");
let yn = Tt;
const Es = "ei_cart_exit_asked", Cs = "ei_cart_exit_declined", Xa = 180 * 24 * 60 * 60 * 1e3, Qa = 1e4, Za = 1500, ec = 5e3, tc = 400;
class nc {
  constructor(e) {
    h(this, "popup", new yn());
    h(this, "started", !1);
    h(this, "leaveWarning", !1);
    h(this, "knownCart", !1);
    h(this, "lastInteraction", 0);
    h(this, "lastCartCheck", 0);
    h(this, "cartCheckTimer");
    h(this, "stayTimer");
    h(this, "askedHere", !1);
    h(this, "onMouseOut", (e) => {
      e.relatedTarget || e.clientY > 0 || !this.mayAsk() || this.host.hasCart().then((t) => {
        this.knownCart = t, t && this.ask();
      }).catch(() => {
      });
    });
    h(this, "onInteraction", () => {
      this.lastInteraction = Date.now(), !(this.cartCheckTimer || Date.now() - this.lastCartCheck < ec) && (this.cartCheckTimer = setTimeout(() => {
        this.cartCheckTimer = void 0, this.checkCart();
      }, Za));
    });
    h(this, "onKeyDown", (e) => {
      e.key === "Enter" && this.onInteraction();
    });
    h(this, "onBeforeUnload", (e) => {
      !this.knownCart || !this.mayAsk() || Date.now() - this.lastInteraction < Qa || (e.preventDefault(), e.returnValue = "", this.stayTimer && clearTimeout(this.stayTimer), this.stayTimer = setTimeout(() => {
        this.stayTimer = void 0, this.mayAsk() && this.ask();
      }, tc));
    });
    this.host = e;
  }
  start() {
    const e = w.settings().exit_intent;
    this.started || typeof window > "u" || (e == null ? void 0 : e.enabled) !== !0 || w.isExternal() || !w.isPrivacyPolicyConfirmed() || this.hasAsked() || this.hasDeclined() || (this.started = !0, this.leaveWarning = e.leave_warning !== !1, document.addEventListener("mouseout", this.onMouseOut), document.addEventListener("click", this.onInteraction, !0), document.addEventListener("submit", this.onInteraction, !0), document.addEventListener("keydown", this.onKeyDown, !0), this.leaveWarning && window.addEventListener("beforeunload", this.onBeforeUnload), this.checkCart());
  }
  stop() {
    if (!this.started) {
      this.popup.hide();
      return;
    }
    this.started = !1, document.removeEventListener("mouseout", this.onMouseOut), document.removeEventListener("click", this.onInteraction, !0), document.removeEventListener("submit", this.onInteraction, !0), document.removeEventListener("keydown", this.onKeyDown, !0), window.removeEventListener("beforeunload", this.onBeforeUnload), this.cartCheckTimer && clearTimeout(this.cartCheckTimer), this.stayTimer && clearTimeout(this.stayTimer), this.cartCheckTimer = void 0, this.stayTimer = void 0, this.popup.hide();
  }
  /** Whether the visitor may be asked now, cart aside. */
  mayAsk() {
    return this.started && !this.askedHere && !this.popup.isVisible() && // The consent question comes first and is not talked over
    !document.querySelector("[data-ei-cart-consent-popup]") && w.ownAnswer() !== "denied" && !this.host.hasContact() && !this.hasAsked() && !this.hasDeclined();
  }
  checkCart() {
    !this.started || this.askedHere || (this.lastCartCheck = Date.now(), this.host.hasCart().then((e) => {
      this.knownCart = e;
    }).catch(() => {
    }));
  }
  ask() {
    if (!this.mayAsk()) return;
    this.askedHere = !0, this.rememberAsked(), window.removeEventListener("beforeunload", this.onBeforeUnload);
    const e = w.settings(), t = gn(e);
    this.host.track("ei_cart_exit_shown"), this.popup.show({
      config: e,
      resolved: t,
      onSubmit: (n) => {
        this.host.track("ei_cart_exit_granted"), this.host.submit(
          n,
          Ja(t.texts),
          t.locale
        );
      },
      onDecline: () => {
        this.host.track("ei_cart_exit_declined"), this.rememberDeclined();
      }
    });
  }
  hasAsked() {
    try {
      return sessionStorage.getItem(Es) === "1";
    } catch {
      return this.askedHere;
    }
  }
  rememberAsked() {
    try {
      sessionStorage.setItem(Es, "1");
    } catch {
    }
  }
  hasDeclined() {
    try {
      const e = Number(localStorage.getItem(Cs));
      return e > 0 && Date.now() - e <= Xa;
    } catch {
      return !1;
    }
  }
  rememberDeclined() {
    try {
      localStorage.setItem(Cs, String(Date.now()));
    } catch {
    }
  }
}
const St = "ei_stay_params", sc = 7 * 24 * 60 * 60 * 1e3, ic = 12 * 60 * 60 * 1e3, rc = 60, oc = 864e5, ac = [
  ["from", "to", "MDY"],
  // Elina listing pages: US order
  ["start", "end", "DMY"],
  // Elina listing pages: Norwegian order
  ["checkin", "checkout", "DMY"],
  ["check_in", "check_out", "DMY"],
  ["arrival", "departure", "DMY"],
  ["fromDate", "toDate", "DMY"],
  ["startDate", "endDate", "DMY"]
];
let kt = !0, me = null, xs = !1, Ts = !1;
const Is = (i) => i < 10 ? "0" + i : String(i);
function ht(i, e, t) {
  if (i < 2e3 || i > 2100 || e < 1 || e > 12 || t < 1 || t > 31) return null;
  const n = new Date(Date.UTC(i, e - 1, t));
  return n.getUTCMonth() !== e - 1 || n.getUTCDate() !== t ? null : `${i}-${Is(e)}-${Is(t)}`;
}
function As(i, e) {
  const t = i.trim();
  let n = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:T.*)?$/.exec(t);
  if (n) {
    const f = ht(+n[1], +n[2], +n[3]);
    return f ? [f] : [];
  }
  if (n = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(t), !n) return [];
  const s = +n[1], r = +n[2], o = +n[3];
  if (t.charAt(n[1].length) === ".") {
    const f = ht(o, r, s);
    return f ? [f] : [];
  }
  const c = ht(o, r, s), l = ht(o, s, r), u = [], d = e === "DMY" ? [c, l] : [l, c];
  for (const f of d)
    f && u.indexOf(f) === -1 && u.push(f);
  return u;
}
function xi(i, e) {
  const [t, n, s] = i.split("-").map(Number), [r, o, a] = e.split("-").map(Number);
  return Math.round(
    (Date.UTC(r, o - 1, a) - Date.UTC(t, n - 1, s)) / oc
  );
}
const Ti = (i, e) => {
  const t = xi(i, e);
  return t >= 1 && t <= rc;
}, Yt = (i) => {
  if (i == null) return;
  const e = Number(i.trim());
  return Number.isInteger(e) && e >= 0 && e <= 99 ? e : void 0;
};
function cc(i) {
  let e;
  try {
    e = new URL(i);
  } catch {
    return null;
  }
  const t = e.searchParams, n = [];
  for (const [l, u, d] of ac) {
    const f = t.get(l), p = t.get(u);
    if (!f || !p) continue;
    const g = As(f, d), v = As(p, d), m = [];
    for (const S of g)
      for (const k of v)
        Ti(S, k) && m.push({ checkin: S, checkout: k });
    m.length > 0 && n.push(m);
  }
  if (n.length === 0) return null;
  let s = null;
  if (n.length > 1) {
    e: for (const l of n)
      for (const u of l)
        if (n.some(
          (f) => f !== l && f.some(
            (p) => p.checkin === u.checkin && p.checkout === u.checkout
          )
        )) {
          s = u;
          break e;
        }
  }
  s || (s = n[0][0]);
  const r = {
    checkin: s.checkin,
    checkout: s.checkout,
    captured_at: (/* @__PURE__ */ new Date()).toISOString(),
    url: e.origin + e.pathname
  }, o = Yt(t.get("adults")), a = Yt(t.get("children")), c = Yt(t.get("guests"));
  return o !== void 0 ? r.adults = o : c !== void 0 && (r.adults = c), a !== void 0 && (r.children = a), r;
}
const Ii = (i, e = Date.now()) => {
  const t = Date.parse(i.captured_at);
  return Number.isFinite(t) && e - t >= 0 && e - t <= sc;
};
function lc() {
  try {
    if (typeof window > "u" || !window.localStorage) return null;
    const i = window.localStorage.getItem(St);
    if (!i) return null;
    const e = JSON.parse(i);
    if (!e || typeof e != "object" || typeof e.checkin != "string" || typeof e.checkout != "string" || typeof e.captured_at != "string")
      return null;
    const t = e;
    return !Ii(t) || !Ti(t.checkin, t.checkout) ? (window.localStorage.removeItem(St), null) : t;
  } catch {
    return null;
  }
}
function Ai() {
  var i;
  if (!(typeof window > "u" || !me) && We())
    try {
      (i = window.localStorage) == null || i.setItem(
        St,
        JSON.stringify(me)
      );
    } catch {
    }
}
function Pi() {
  try {
    typeof window < "u" && window.localStorage && window.localStorage.removeItem(St);
  } catch {
  }
}
function vn() {
  if (!kt || typeof window > "u") return null;
  try {
    const i = cc(window.location.href);
    return i && (me = i, Ai()), i;
  } catch {
    return null;
  }
}
function uc(i) {
  if (kt = (i == null ? void 0 : i.enabled) !== !1, !(!kt || typeof window > "u")) {
    if (vn(), !Ts) {
      Ts = !0;
      try {
        window.addEventListener("popstate", () => {
          vn();
        });
      } catch {
      }
    }
    xs || (xs = !0, Ln((e) => {
      e ? Ai() : Pi();
    }));
  }
}
function dc() {
  if (!kt) return null;
  const i = vn();
  if (i) return i;
  if (me && Ii(me)) return me;
  const e = lc();
  return e && (me = e), e;
}
function Ps() {
  me = null, Pi();
}
function hc(i, e, t = ic) {
  if (!e || !Array.isArray(i) || i.length === 0)
    return i;
  const n = Date.parse(e.captured_at);
  if (!Number.isFinite(n) || Date.now() - n > t)
    return i;
  let s = !1;
  const r = xi(e.checkin, e.checkout), o = i.map((a) => !a || typeof a != "object" || a.startDate || a.endDate || String(a.type ?? "").toLowerCase() === "addon" ? a : (s = !0, {
    ...a,
    startDate: e.checkin,
    endDate: e.checkout,
    nights: r,
    ei_stay_source: "url"
  }));
  return s ? o : i;
}
let Xt = !1;
const Et = "ei_session_id", Ft = "ei_session_id_at", fc = 30 * 24 * 60 * 60 * 1e3, bn = {
  c: "consent",
  s: "contact",
  r: "restore",
  a: "always",
  u: "unknown"
}, pc = (i) => Object.keys(bn).find(
  (e) => bn[e] === i
) ?? "u";
function $n(i) {
  const e = localStorage.getItem(Ft);
  if (!e) return null;
  const t = e.indexOf(":");
  if (t < 1) return null;
  const n = Number(e.slice(0, t));
  if (!Number.isFinite(n) || n <= 0) return null;
  const s = e.slice(t + 1);
  if (s === i) return { storedAt: n, basis: "unknown" };
  const r = bn[s.charAt(0)];
  return r && s.charAt(1) === ":" && s.slice(2) === i ? { storedAt: n, basis: r } : null;
}
function gc(i) {
  var e;
  return ((e = $n(i)) == null ? void 0 : e.storedAt) ?? null;
}
function Oi(i, e = "unknown", t = Date.now()) {
  localStorage.setItem(
    Ft,
    `${t}:${pc(e)}:${i}`
  );
}
let Nn = "always", oe, Ri = !1, Os = !1;
function Ct() {
  try {
    if (typeof window > "u" || !window.localStorage)
      return null;
    const i = localStorage.getItem(Et);
    if (!i)
      return null;
    const e = gc(i);
    return e === null ? (Oi(i, "unknown"), i) : Date.now() - e > fc ? (localStorage.removeItem(Et), localStorage.removeItem(Ft), null) : i;
  } catch {
    return null;
  }
}
function wn() {
  try {
    typeof window < "u" && window.localStorage && (localStorage.removeItem(Et), localStorage.removeItem(Ft));
  } catch (i) {
    console.warn("Failed to clear session ID from localStorage:", i);
  }
}
function Li() {
  var i;
  try {
    const e = Ct();
    return e ? ((i = $n(e)) == null ? void 0 : i.basis) ?? "unknown" : null;
  } catch {
    return null;
  }
}
function mc() {
  const i = Li();
  return i === "contact" || i === "restore";
}
function Di(i, e = !0) {
  const t = Ct(), n = t ? Li() ?? "unknown" : null;
  return n === "contact" || n === "restore" ? n : Nn !== "consent" ? "always" : e && Ri ? "contact" : We() ? "consent" : !t || !n ? null : t === i && !Ve() ? n : null;
}
function ji() {
  Nn === "consent" && !mc() && wn();
}
function yc() {
  Os || (Os = !0, Ln((i) => {
    i ? oe && qe.saveSessionIdToStorage(
      oe,
      Di(oe, !1) ?? "consent"
    ) : ji();
  }));
}
const vc = "/gw/itinerary/v1/createReservation", Rs = "ei_synxis_resv_", Ye = /* @__PURE__ */ new Map(), Xe = /* @__PURE__ */ new Set();
let Ls = !1;
const j = class j {
  constructor(e) {
    h(this, "options");
    h(this, "supabaseService");
    h(this, "inputDetector");
    h(this, "productDetector");
    h(this, "totalExtractor");
    h(this, "campaign");
    h(this, "totalAverage", 0);
    h(this, "_sessionId");
    h(this, "isInitialized", !1);
    h(this, "previousContent", {});
    h(this, "previousProducts", []);
    h(this, "previousTotal", 0);
    h(this, "debounceTimer");
    h(this, "pendingContentUpdate");
    h(this, "isSubmitting", !1);
    // Lock to prevent concurrent submissions
    // Our contact section on BookVisit's checkout. Kept in memory while off
    // the page so typed values survive being re-added.
    h(this, "autofieldSection");
    h(this, "autofieldObserver");
    h(this, "listenerRefreshTimer");
    h(this, "contactPrefill", new H());
    // The GA4 dataLayer event goes out at most once per page load, so the
    // section being re-added does not inflate the counts
    h(this, "hasTrackedAutofieldsShown", !1);
    // Our own question about cart reminders (see CartConsent): the popup,
    // and the checkbox that stays by the contact fields afterwards.
    h(this, "consentPopup", new mn());
    h(this, "consentCheckbox");
    h(this, "stopFollowingCartConsent");
    h(this, "consentGranted", !1);
    h(this, "hasTrackedConsentShown", !1);
    // Checkouts without our contact section: the page is watched for its
    // own contact fields, which is where the visitor is asked.
    h(this, "asksByPageFields", !1);
    h(this, "consentObserver");
    h(this, "consentSyncTimer");
    // The contact field the visitor last went into, for campaigns that do
    // not say which form they read (see syncPageConsent).
    h(this, "engagedContactInput");
    h(this, "isWithdrawing", !1);
    // The separate question on leaving (config.consent.exit_intent)
    h(this, "exitIntent");
    h(this, "boundSaveContactToStorage", (e) => this.saveContactToStorage(e.target));
    h(this, "boundHandleContactBlur", (e) => this.handleContactBlur(e));
    h(this, "boundNoteContactFocus", (e) => {
      var n, s;
      const t = e.target;
      t instanceof HTMLInputElement && t !== this.engagedContactInput && ((s = (n = this.inputDetector) == null ? void 0 : n.isReadContactInput) != null && s.call(n, t)) && (this.engagedContactInput = t, this.syncPageConsent());
    });
    this.options = e, this.supabaseService = new Te(
      e.supabaseUrl,
      e.supabaseAnonKey
    );
  }
  async initialize() {
    var e, t, n, s, r, o;
    if (this.isInitialized)
      return !0;
    try {
      if (Nn = this.options.sessionIdStorage === "consent" ? "consent" : "always", this.loadSessionIdFromStorage(), yc(), Ve() && ji(), (e = this.options.config) != null && e.completedCheckout && this._sessionId)
        return await this.handleCompletedCheckout(), !0;
      const a = await this.supabaseService.getCheckoutCampaign(
        this.options.checkoutCampaignId
      );
      if (this.totalAverage = a != null && a.average_checkout_value ? a.average_checkout_value : 0, !a)
        return console.error("Failed to fetch checkout campaign data"), !1;
      if (this.campaign = a, (t = this.options.config) != null && t.completedCheckout && await this.reportCompletedByEngineIds(), w.configure(
        this.options.checkoutCampaignId,
        (n = a.config) == null ? void 0 : n.consent
      ), !w.isPrivacyPolicyConfirmed())
        return this.isInitialized = !0, !0;
      a.type === "synxis" && this.installSynxisReservationCapture(), this.inputDetector = new pt(a.input_mapping), a.type !== "bookvisit" && a.type !== "synxis" && a.type !== "elinapms" && (this.productDetector = new Fi(
        a.product_mapping
      ), this.totalExtractor = new Mi(
        a.total_selector
      )), this.inputDetector.setOnContentUpdate(
        this.debouncedHandleContentUpdate.bind(this)
      ), this._sessionId && this.inputDetector.setSessionId(this._sessionId), this.consentGranted = w.isGranted(), this.stopFollowingCartConsent = w.onChange(
        () => this.handleCartConsentChange()
      ), this.withdrawRefusedCart();
      const c = a.type === "bookvisit" && ((r = (s = a.config) == null ? void 0 : s.bookvisit) == null ? void 0 : r.autofields) !== !1;
      if (c && this.inputDetector.setContactSource("[data-ei-autofields]"), c && !Xt) {
        Xt = !0;
        try {
          this.injectBookVisitAutofields(a.input_mapping);
        } catch (l) {
          console.error("Failed to inject BookVisit autofields:", l);
        }
      }
      if (!c) {
        this.asksByPageFields = !0;
        try {
          this.watchPageForContactFields();
        } catch (l) {
          console.error("Failed to set up the consent question:", l);
        }
      }
      if (!((o = this.options.config) != null && o.completedCheckout))
        try {
          this.exitIntent = new nc({
            hasCart: () => this.cartHasProducts(),
            hasContact: () => {
              var l;
              return ((l = this.inputDetector) == null ? void 0 : l.hasEmailOrPhoneNumber()) ?? !1;
            },
            submit: (l, u, d) => this.captureExitEmail(l, u, d),
            track: (l) => this.pushExitEvent(l)
          }), this.exitIntent.start();
        } catch (l) {
          console.error("Failed to set up the exit question:", l);
        }
      return this.checkAndFillPaymentPageFields(), this.inputDetector.startListening(), this.setupUrlChangeListener(), this.isInitialized = !0, !0;
    } catch (a) {
      return console.error("Failed to initialize abandoned cart tool:", a), !1;
    }
  }
  /**
   * Debounced version of handleContentUpdate to prevent multiple rapid calls
   * from auto-fill operations from creating multiple session IDs
   */
  debouncedHandleContentUpdate(e, t) {
    this.pendingContentUpdate = { content: e, sessionId: t }, this.debounceTimer && clearTimeout(this.debounceTimer), this.debounceTimer = setTimeout(() => {
      if (this.pendingContentUpdate) {
        const n = this.pendingContentUpdate;
        this.pendingContentUpdate = void 0, this.handleContentUpdate(n.content, n.sessionId);
      }
    }, 300);
  }
  async handleContentUpdate(e, t) {
    var n, s, r, o, a, c, l, u, d, f;
    if (w.isGranted()) {
      if (this.isSubmitting) {
        this.pendingContentUpdate = { content: e, sessionId: t }, this.debounceTimer && clearTimeout(this.debounceTimer), this.debounceTimer = setTimeout(() => {
          if (this.pendingContentUpdate) {
            const p = this.pendingContentUpdate;
            this.pendingContentUpdate = void 0, this.handleContentUpdate(
              p.content,
              p.sessionId
            );
          }
        }, 100);
        return;
      }
      this.isSubmitting = !0;
      try {
        if (this.hasNothingToStartWith(e, t))
          return;
        let p = [], g = this.totalAverage;
        if (((n = this.campaign) == null ? void 0 : n.type) === "bookvisit") {
          const E = await this.withBasketTimeout(
            this.fetchBookVisitBasket()
          );
          E && (p = E.products, g = E.total);
        } else if (((s = this.campaign) == null ? void 0 : s.type) === "synxis") {
          const E = await this.withBasketTimeout(
            this.fetchSynxisBasket()
          );
          E && (p = E.products, g = E.total);
        } else if (((r = this.campaign) == null ? void 0 : r.type) === "elinapms") {
          const E = await this.fetchElinapmsBasket();
          E && (p = E.products, g = E.total);
        } else
          p = ((o = this.productDetector) == null ? void 0 : o.detectProducts()) || [], g = ((a = this.totalExtractor) == null ? void 0 : a.extractTotal()) || this.totalAverage;
        const v = ((c = this.options.features) == null ? void 0 : c.stayCapture) === !1 ? null : dc();
        if (p = hc(p, v), this.hasNothingToStartWith(e, t))
          return;
        const m = w.current();
        if (!m || !this.hasContentChanged(
          e,
          p,
          g
        ))
          return;
        const k = typeof window < "u" ? window.location.href : "", y = this._sessionId || t, _ = this.withStay(Ba(), v), A = { ...e }, b = {
          organization_id: this.options.organizationId,
          checkout_campaign_id: this.options.checkoutCampaignId,
          content: A,
          products: p,
          url: k,
          total: g,
          id: y,
          consent: m,
          ..._ ? { analytics: _ } : {},
          ...((l = this.campaign) == null ? void 0 : l.type) === "synxis" && this._synxisSessionIds ? { metadata: this._synxisSessionIds } : {},
          ...((u = this.campaign) == null ? void 0 : u.type) === "elinapms" && this._elinapmsSessionIds ? { metadata: this._elinapmsSessionIds } : {},
          ...((d = this.campaign) == null ? void 0 : d.type) === "bookvisit" && this._bookvisitSessionIds ? { metadata: this._bookvisitSessionIds } : {}
        }, x = await this.supabaseService.submitCartSession(b);
        if (x && x.id) {
          this._sessionId = x.id, oe = x.id, (f = this.inputDetector) == null || f.setSessionId(x.id);
          const E = Di(x.id);
          if (E)
            j.saveSessionIdToStorage(
              x.id,
              E
            );
          else {
            const U = Ct();
            U && U !== x.id && wn();
          }
          this.previousContent = A, this.previousProducts = [...p], this.previousTotal = g;
        } else
          console.error("Failed to submit cart session");
      } catch (p) {
        console.error("Error handling content update:", p);
      } finally {
        this.isSubmitting = !1;
      }
    }
  }
  /**
   * No session yet and no e-mail address or phone number to start one
   * with: the visitor took their contact details back before anything was
   * uploaded.
   */
  hasNothingToStartWith(e, t) {
    return !(this._sessionId || t) && !!this.inputDetector && !this.inputDetector.containsEmailOrPhone(e);
  }
  /**
   * Add the captured stay to the analytics JSON as `ei_stay`, next to
   * `enhanced_insights`. Only when analytics is being sent at all (consent),
   * so the stay never travels on its own.
   */
  withStay(e, t) {
    if (!e || !t) return e;
    try {
      const n = JSON.parse(e);
      return !n || typeof n != "object" ? e : (n.ei_stay = t, JSON.stringify(n));
    } catch {
      return e;
    }
  }
  /**
   * The submission lock is held while the basket is fetched, so a basket
   * request that hangs must not hold it indefinitely. On timeout the update
   * goes out without basket data — the same path as a failed basket fetch.
   */
  async withBasketTimeout(e) {
    let t;
    const n = new Promise((s) => {
      t = setTimeout(() => {
        console.warn("Basket fetch timed out, continuing without it"), s(null);
      }, j.BASKET_FETCH_TIMEOUT_MS);
    });
    try {
      return await Promise.race([e, n]);
    } finally {
      t && clearTimeout(t);
    }
  }
  hasContentChanged(e, t, n) {
    if (Object.keys(this.previousContent).length === 0 && this.previousProducts.length === 0 && this.previousTotal === 0)
      return !0;
    const s = JSON.stringify(e) !== JSON.stringify(this.previousContent), r = JSON.stringify(t) !== JSON.stringify(this.previousProducts), o = n !== this.previousTotal;
    return s || r || o;
  }
  destroy() {
    var e, t, n, s;
    this.debounceTimer && (clearTimeout(this.debounceTimer), this.debounceTimer = void 0), this._urlCheckInterval && (clearInterval(this._urlCheckInterval), this._urlCheckInterval = void 0), this.contactPrefill.destroy(), (e = this.exitIntent) == null || e.stop(), this.exitIntent = void 0, (t = this.stopFollowingCartConsent) == null || t.call(this), this.stopFollowingCartConsent = void 0, this.consentPopup.hide(), (n = this.consentObserver) == null || n.disconnect(), this.consentObserver = void 0, this.consentSyncTimer && (clearTimeout(this.consentSyncTimer), this.consentSyncTimer = void 0), (s = this.consentCheckbox) == null || s.remove(), this.consentCheckbox = void 0, this.asksByPageFields = !1, this.engagedContactInput = void 0, typeof document < "u" && document.removeEventListener(
      "focusin",
      this.boundNoteContactFocus,
      !0
    ), this.stopSyncingAutofields(), this.autofieldSection && (this.autofieldSection.remove(), this.autofieldSection = void 0, Xt = !1), this._iframeObserver && (this._iframeObserver.disconnect(), this._iframeObserver = void 0), this.pendingContentUpdate && (this.handleContentUpdate(
      this.pendingContentUpdate.content,
      this.pendingContentUpdate.sessionId
    ), this.pendingContentUpdate = void 0), this.inputDetector && this.inputDetector.stopListening(), this.isInitialized = !1, this._sessionId = void 0, oe = void 0, this.isSubmitting = !1, this.clearSessionIdFromStorage();
  }
  getContent() {
    var e;
    return ((e = this.inputDetector) == null ? void 0 : e.getContent()) || {};
  }
  hasEmailOrPhone() {
    var e;
    return ((e = this.inputDetector) == null ? void 0 : e.hasEmailOrPhoneNumber()) || !1;
  }
  getSessionId() {
    return this._sessionId;
  }
  /**
   * Reset the change tracking to force the next update to be uploaded
   * Useful for testing or when you want to ensure the latest data is uploaded
   */
  resetChangeTracking() {
    this.previousContent = {}, this.previousProducts = [], this.previousTotal = 0;
  }
  /**
   * The session id from this page load, or else the one kept on the device
   */
  loadSessionIdFromStorage() {
    const e = oe ?? Ct();
    e && (this._sessionId = e, oe = e);
  }
  /**
   * Save session ID to localStorage. Public so a restored cart can adopt
   * its original session before this tool initializes: the visitor asked
   * for that cart back by opening its link, and the restore moves on to
   * checkout with a page load.
   */
  static saveSessionIdToStorage(e, t = "unknown") {
    if (oe = e, typeof window < "u" && window.localStorage)
      try {
        const n = $n(e), s = !!n && (t === "unknown" || (n.basis === "contact" || n.basis === "restore") && t !== "contact" && t !== "restore");
        Oi(
          e,
          s ? n.basis : t,
          n == null ? void 0 : n.storedAt
        ), localStorage.setItem(Et, e);
      } catch (n) {
        console.warn(
          "Failed to save session ID to localStorage:",
          n
        );
      }
  }
  /**
   * Clear session ID from localStorage
   */
  clearSessionIdFromStorage() {
    wn();
  }
  /**
   * Tell the backend which cart was completed by the booking engine's own
   * ids for it, when there is no session id to say it with. Best-effort:
   * an engine that no longer exposes the cart on its confirmation page
   * leaves nothing to send.
   */
  async reportCompletedByEngineIds() {
    if (!(this._sessionId || !this.campaign))
      try {
        let e = null;
        if (this.campaign.type === "synxis" ? e = this.getSynxisSessionIds() : this.campaign.type === "elinapms" ? e = this.getElinapmsSessionIds() : this.campaign.type === "bookvisit" && (await this.withBasketTimeout(this.fetchBookVisitBasket()), e = this._bookvisitSessionIds ?? null), !e)
          return;
        await this.supabaseService.completeCartSessionByEngineIds({
          organization_id: this.options.organizationId,
          checkout_campaign_id: this.options.checkoutCampaignId,
          metadata: e
        }), Ps();
      } catch (e) {
        console.error("Error reporting completed checkout:", e);
      }
  }
  /**
   * Handle completed checkout by deleting the session from database and clearing localStorage
   */
  async handleCompletedCheckout() {
    if (this._sessionId)
      try {
        await this.supabaseService.deleteCartSession(
          this._sessionId
        ) || console.warn(
          "Failed to delete completed checkout session from database"
        );
      } catch (e) {
        console.error("Error deleting completed checkout session:", e);
      } finally {
        this.clearSessionIdFromStorage(), this._sessionId = void 0, oe = void 0, Ps();
      }
  }
  /**
   * Fetch basket data from BookVisit API
   */
  async fetchBookVisitBasket() {
    var t, n;
    if (!this.campaign || this.campaign.type !== "bookvisit")
      return null;
    const e = (n = (t = this.campaign.config) == null ? void 0 : t.bookvisit) == null ? void 0 : n.channel_id;
    if (!e)
      return console.error("BookVisit channel_id not found in campaign config"), null;
    try {
      const s = await new it(e).getBasket();
      if (!s)
        return null;
      const r = this.getBookVisitSessionIds(s);
      return r && (this._bookvisitSessionIds = r), this.extractBookVisitProductsAndTotal(s);
    } catch (s) {
      return console.error("Error fetching BookVisit basket:", s), null;
    }
  }
  /**
   * Identifiers of a BookVisit basket: the basket/booking id from the API
   * response (field names differ between API versions, so several are
   * tried), plus `sbe_rc`/`basketId` from the page URL when present.
   * Never throws; null when nothing was found.
   */
  getBookVisitSessionIds(e) {
    var t, n, s, r;
    try {
      const o = (g) => typeof g == "string" && g.trim() ? g.trim() : typeof g == "number" && isFinite(g) ? String(g) : null, a = (e == null ? void 0 : e.booking) ?? {}, c = (a == null ? void 0 : a.bookingData) ?? {}, l = o(a == null ? void 0 : a.basketId) ?? o(a == null ? void 0 : a.id) ?? o(c == null ? void 0 : c.basketId) ?? o(e == null ? void 0 : e.basketId) ?? o(e == null ? void 0 : e.id), u = o(c == null ? void 0 : c.bookingNumber) ?? o(c == null ? void 0 : c.bookingCode) ?? o(c == null ? void 0 : c.reservationNumber) ?? o(a == null ? void 0 : a.bookingNumber) ?? o(a == null ? void 0 : a.bookingCode), d = o((t = c == null ? void 0 : c.customer) == null ? void 0 : t.countryCode) ?? o((n = c == null ? void 0 : c.customer) == null ? void 0 : n.country) ?? o((s = c == null ? void 0 : c.guest) == null ? void 0 : s.countryCode) ?? o((r = a == null ? void 0 : a.customer) == null ? void 0 : r.countryCode);
      let f = null, p = null;
      if (typeof window < "u") {
        const g = new URLSearchParams(window.location.search);
        if (f = g.get("sbe_rc") ?? g.get("sbeRc"), f)
          try {
            p = atob(f);
          } catch {
            p = null;
          }
      }
      return !l && !u && !f ? null : {
        shoppingCartId: l,
        sbeRc: f,
        sbeRcDecoded: p,
        bookingReference: u,
        guestCountry: d
      };
    } catch {
      return null;
    }
  }
  /**
   * Extract products and total from BookVisit API response
   */
  extractBookVisitProductsAndTotal(e) {
    var s, r, o;
    const t = [];
    let n = 0;
    try {
      const a = (s = e == null ? void 0 : e.booking) == null ? void 0 : s.bookingData;
      if (!a)
        return { products: t, total: n };
      n = a.totalPrice || 0;
      const c = typeof ((r = a.customer) == null ? void 0 : r.countryCode) == "string" ? a.customer.countryCode : typeof ((o = a.customer) == null ? void 0 : o.country) == "string" ? a.customer.country : void 0, l = a.rooms || [], u = a.roomDescriptions || [], d = a.addOnDescriptions || [];
      l.forEach((p) => {
        var _, A, b, x;
        const g = u.find(
          (E) => E.id === p.roomId
        ), v = p.totalPrice || 0, m = (A = (_ = g == null ? void 0 : g.images) == null ? void 0 : _[0]) == null ? void 0 : A.uri, S = (b = g == null ? void 0 : g.images) == null ? void 0 : b.map(
          (E) => E.uri
        ), k = {
          id: p.roomId,
          name: (g == null ? void 0 : g.name) || "Room",
          price: v,
          quantity: 1,
          type: "room",
          startDate: p.startDate,
          endDate: p.endDate,
          roomConfig: p.roomConfig,
          image: m,
          images: S,
          ...c ? { guestCountry: c } : {}
        };
        if (p.priceInfo && p.priceInfo.length > 0) {
          const E = p.priceInfo[0].ratePlanId;
          E && (k.ratePlanId = E);
          const U = (x = a.ratePlanDescriptions) == null ? void 0 : x.find(
            (z) => z.id === E
          );
          U && (k.ratePlan = U.name);
        }
        t.push(k), (p.mandatoryAddOns || []).forEach((E) => {
          const U = E.totalPrice || 0;
          if (U > 0) {
            const z = d.find(
              (Ae) => Ae.id === E.addOnId
            );
            t.push({
              id: E.addOnId,
              name: (z == null ? void 0 : z.name) || "Add-on",
              price: U,
              quantity: E.numberOfUnits || 1,
              type: "addon",
              roomId: p.roomId,
              date: E.date
            });
          }
        });
      }), (a.optionalAddOns || []).forEach((p) => {
        const g = p.totalPrice || 0;
        if (g > 0) {
          const v = d.find(
            (m) => m.id === p.addOnId
          );
          t.push({
            id: p.addOnId,
            name: (v == null ? void 0 : v.name) || "Add-on",
            price: g,
            quantity: p.numberOfUnits || 1,
            type: "addon",
            roomId: p.roomId,
            date: p.date
          });
        }
      });
    } catch (a) {
      console.error(
        "Error extracting BookVisit products and total:",
        a
      );
    }
    return { products: t, total: n };
  }
  /**
   * Put our contact section ("Kontaktinfo i tilfelle avbrudd") on
   * BookVisit's checkout. On unless the campaign sets
   * `config.bookvisit.autofields: false`.
   *
   * The section sits above BookVisit's own form and is where the e-mail
   * address and phone number of a cart session come from: BookVisit's own
   * contact fields are not read while it is on the page (see
   * InputDetector.setContactSource). What the visitor gives here is copied
   * to BookVisit's fields, and emptying a field here takes it off the
   * session again.
   */
  injectBookVisitAutofields(e) {
    if (typeof document > "u")
      return;
    const t = document.createElement("template");
    t.innerHTML = this.createBookVisitFormSection(
      this.getContactFields(e)
    ), this.autofieldSection = t.content.querySelector(
      "[data-ei-autofields]"
    ), this.attachContactListeners(), typeof MutationObserver < "u" && (this.autofieldObserver = new MutationObserver(
      () => this.syncAutofields()
    ), this.autofieldObserver.observe(document.body, {
      childList: !0,
      subtree: !0
    })), this.syncAutofields();
  }
  /**
   * Stop keeping our contact section in sync with the page
   */
  stopSyncingAutofields() {
    var e;
    (e = this.autofieldObserver) == null || e.disconnect(), this.autofieldObserver = void 0, this.listenerRefreshTimer && (clearTimeout(this.listenerRefreshTimer), this.listenerRefreshTimer = void 0);
  }
  /**
   * Keep our contact section at the top of BookVisit's checkout, and off
   * every other page
   */
  syncAutofields() {
    const e = this.autofieldSection;
    if (!e)
      return;
    if (!this.isBookVisitCheckoutPage()) {
      e.parentElement && e.remove(), this.consentPopup.hide();
      return;
    }
    this.scheduleListenerRefresh();
    const t = document.getElementById("main_content_container");
    if (w.needsAnswer()) {
      e.parentElement && e.remove(), t && this.askForCartConsent();
      return;
    }
    if (this.consentPopup.hide(), !w.isGranted() && !w.showsCheckbox()) {
      e.parentElement && e.remove();
      return;
    }
    this.syncSectionConsentCheckbox(), !(!t || e.parentElement === t) && (this.seedContactInputs(), t.insertAdjacentElement("afterbegin", e), Ri = !0, this.hasTrackedAutofieldsShown || (this.hasTrackedAutofieldsShown = !0, this.pushAutofieldsEvent("ei_autofields_shown")), this.copyContactToCheckout());
  }
  /**
   * Listen on the inputs BookVisit has rendered since the last time, at
   * most a few times a second. Listening twice on one input is a no-op.
   */
  scheduleListenerRefresh() {
    this.listenerRefreshTimer || !this.inputDetector || (this.listenerRefreshTimer = setTimeout(() => {
      var e;
      this.listenerRefreshTimer = void 0, (e = this.inputDetector) == null || e.startListening();
    }, j.LISTENER_REFRESH_MS));
  }
  /**
   * Push a GA4 custom event to the dataLayer when our contact section is
   * shown. ei_autofields lists its fields.
   */
  pushAutofieldsEvent(e) {
    var t;
    try {
      const n = Array.from(
        ((t = this.autofieldSection) == null ? void 0 : t.querySelectorAll(
          "[data-ei-autofield]"
        )) ?? []
      ).map((r) => r.dataset.eiAutofield).join(","), s = window;
      s.dataLayer = s.dataLayer || [], s.dataLayer.push({
        event: e,
        ...n ? { ei_autofields: n } : {}
      });
    } catch (n) {
      console.warn("Failed to push autofields event to dataLayer:", n);
    }
  }
  /**
   * Check whether the current page is BookVisit's checkout page
   */
  isBookVisitCheckoutPage() {
    return /\/checkout\/?$/.test(window.location.pathname);
  }
  /**
   * The contact fields of our section: always the e-mail address, and the
   * phone number unless the campaign's input mapping names contact fields
   * without it.
   */
  getContactFields(e) {
    return this.getFieldsToInclude(e).includes("phoneNumber") ? ["email", "phoneNumber"] : ["email"];
  }
  /**
   * Determine which fields to include based on input_mapping
   */
  getFieldsToInclude(e) {
    const t = [], n = (e == null ? void 0 : e.field_mappings) || {}, s = (e == null ? void 0 : e.inputs) || [];
    return (this.hasFieldMapping(n, ["first_name"]) || this.hasInputSelector(s, [
      "firstName",
      "firstname",
      "first_name",
      "given-name"
    ])) && t.push("firstName"), (this.hasFieldMapping(n, ["last_name"]) || this.hasInputSelector(s, [
      "lastName",
      "lastname",
      "last_name",
      "family-name"
    ])) && t.push("lastName"), (this.hasFieldMapping(n, ["email"]) || this.hasInputSelector(s, [
      "email",
      "emailAddress",
      "email_address",
      "e-mail"
    ])) && t.push("email"), (this.hasFieldMapping(n, ["phone_number"]) || this.hasInputSelector(s, [
      "phoneNumber",
      "phonenumber",
      "phone_number",
      "phone",
      "tel",
      "telephone"
    ])) && t.push("phoneNumber"), t.length === 0 ? ["firstName", "lastName", "email", "phoneNumber"] : t;
  }
  /**
   * Check if any of the target field names exist in the field mappings
   * The values (not keys) represent the system mappings (first_name, last_name, phone_number, email)
   */
  hasFieldMapping(e, t) {
    for (const n of Object.values(e)) {
      const s = n.toLowerCase();
      for (const r of t) {
        const o = r.toLowerCase();
        if (s === o)
          return !0;
      }
    }
    return !1;
  }
  /**
   * Check if any of the target field names exist in the input selectors
   */
  hasInputSelector(e, t) {
    for (const n of e) {
      const s = n.toLowerCase();
      for (const r of t) {
        const o = r.toLowerCase();
        if (s.includes(o))
          return !0;
      }
    }
    return !1;
  }
  /**
   * Get localized text for the contact section
   */
  getLocalizedText(e) {
    const t = jt.getUserLocale(), n = {
      heading: {
        en: "Contact details in case of interruption",
        nb: "Kontaktinfo i tilfelle avbrudd",
        // Norwegian Bokmål
        nn: "Kontaktinfo i tilfelle avbrudd",
        // Nynorsk browsers get Bokmål, like the sites themselves
        no: "Kontaktinfo i tilfelle avbrudd"
        // Norwegian (generic)
      },
      email: {
        en: "Email",
        nb: "E-post",
        // Norwegian Bokmål
        nn: "E-post",
        // Norwegian Nynorsk
        no: "E-post",
        // Norwegian (generic)
        sv: "E-post",
        // Swedish
        da: "E-mail",
        // Danish
        de: "E-Mail",
        // German
        fr: "E-mail",
        // French
        es: "Correo electrónico",
        // Spanish
        it: "E-mail",
        // Italian
        nl: "E-mail",
        // Dutch
        pl: "E-mail"
        // Polish
      },
      phoneNumber: {
        en: "Phone number",
        nb: "Telefonnummer",
        // Norwegian Bokmål
        nn: "Telefonnummer",
        // Norwegian Nynorsk
        no: "Telefonnummer",
        // Norwegian (generic)
        sv: "Telefonnummer",
        // Swedish
        da: "Telefonnummer",
        // Danish
        de: "Telefonnummer",
        // German
        fr: "Numéro de téléphone",
        // French
        es: "Número de teléfono",
        // Spanish
        it: "Numero di telefono",
        // Italian
        nl: "Telefoonnummer",
        // Dutch
        pl: "Numer telefonu"
        // Polish
      }
    }, s = n[e][t];
    return s || n[e].en || e;
  }
  /**
   * Our contact section for BookVisit's checkout. The inputs have their own
   * names and ids, and are not `type="email"` / `type="tel"`, so neither
   * BookVisit's form code nor our checkout prefill takes them for
   * BookVisit's fields. Nothing here is required.
   */
  createBookVisitFormSection(e) {
    const t = e.includes("email"), n = e.includes("phoneNumber"), s = this.getLocalizedText("heading"), r = this.getLocalizedText("email"), o = this.getLocalizedText("phoneNumber"), a = "bv:box-border bv:flex bv:h-[40px] bv:w-full bv:pl-[14px] bv:rounded-bv_inputRoundedCorners bv:border-solid bv:bv_inputBorder bv:disabled:cursor-not-allowed bv:disabled:opacity-50 bv:font-bv_bodyFontFamily bv:text-bv_bodyFontSize bv:placeholder:text-bv_inputColor/70 bv:focus:outline-hidden! bv:focus:ring-2 bv:bg-bv_inputBackground bv:text-bv_inputColor";
    let c = '<div data-ei-autofield-grid class="bv:m-0 bv:grid bv:gap-[10px] bv:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] bv:mt-[20px] bv:bv_small:grid-cols-1">';
    return t && (c += `
                <div data-ei-autofield="email" style="display: contents;">
                <label for="ei-contact-email" class="bv:sr-only">${r}</label>
                <div class="bv:relative bv:w-full">
                    <input id="ei-contact-email" data-ei-contact="emailAddress" autocomplete="email" inputmode="email" autocapitalize="off" spellcheck="false" class="${a}" placeholder="${r}" type="text" name="ei-contact-email">
                </div>
                </div>
            `), n && (c += `
                <div data-ei-autofield="phoneNumber" style="display: contents;">
                <div class="bv:relative">
                    <div class="bv:flex bv:flex-col bv:justify-start">
                        <div class="bv:flex bv:flex-row bv:flex-nowrap bv:items-center bv:justify-start bv:gap-[8px]">
                            <div class="bv:relative bv:m-0 bv:min-w-[80px] bv:max-w-[80px] bv:p-0">
                                <label for="ei-contact-phone-country-code" class="bv:sr-only">${o}</label>
                                <span class="bv:absolute bv:left-[6px] bv:top-1/2 bv:z-2 bv:block bv:w-auto bv:-translate-y-1/2 bv:border-2 bv:border-solid bv:border-transparent bv:text-bv_inputColor bv:opacity-70 bv:shadow-none">
                                    <svg data-prefix="far" data-icon="plus" class="svg-inline--fa fa-plus " role="img" viewBox="0 0 448 512" aria-hidden="true">
                                        <path fill="currentColor" d="M248 56c0-13.3-10.7-24-24-24s-24 10.7-24 24l0 176-176 0c-13.3 0-24 10.7-24 24s10.7 24 24 24l176 0 0 176c0 13.3 10.7 24 24 24s24-10.7 24-24l0-176 176 0c13.3 0 24-10.7 24-24s-10.7-24-24-24l-176 0 0-176z"></path>
                                    </svg>
                                </span>
                                <div class="bv:relative bv:w-full">
                                    <input id="ei-contact-phone-country-code" data-ei-contact="phoneCountryCode" inputmode="numeric" aria-label="${o} - country code" pattern="[0-9]*" autocomplete="tel-country-code" class="bv:box-border bv:flex bv:h-[40px] bv:w-full bv:rounded-bv_inputRoundedCorners bv:border-solid bv:bv_inputBorder bv:disabled:cursor-not-allowed bv:disabled:opacity-50 bv:font-bv_bodyFontFamily bv:text-bv_bodyFontSize bv:placeholder:text-bv_inputColor/70 bv:focus:outline-hidden! bv:focus:ring-2 bv:bg-bv_inputBackground bv:text-bv_inputColor bv:min-w-[80px] bv:max-w-[80px] bv:pl-[26px]" placeholder="" type="text" name="ei-contact-phone-country-code">
                                </div>
                            </div>
                            <label for="ei-contact-phone" class="bv:sr-only">${o}</label>
                            <div class="bv:relative bv:w-full">
                                <input id="ei-contact-phone" data-ei-contact="phoneNumber" inputmode="tel" pattern="[0-9]*" autocomplete="tel-national" class="${a}" placeholder="${o}" type="text" name="ei-contact-phone">
                            </div>
                        </div>
                    </div>
                </div>
                </div>
            `), c += "</div>", `
            <div data-ei-autofields class="bv:mx-0 bv:px-0 bv:pt-0 bv:pb-[40px] bv:w-full" aria-label="${s}" role="group" style="scroll-margin-top: 20px;">
                <div class="bv:mb-[15px] bv:flex bv:items-center bv:justify-between bv:gap-[15px]">
                    <div data-orientation="horizontal" role="none" class="bv:bg-bv_dividerBorderColor bv:h-bv_dividerBorderWidth bv:w-full bv:flex-1"></div>
                    <p data-ei-autofields-heading class="bv:bv_text bv:font-bv_bodyBoldFontWeight bv:opacity-bv_bodyMutedOpacity bv:text-bv_bodyFontSize bv:font-bv_bodyFontFamily" role="group" tabindex="-1">${s}</p>
                    <div data-orientation="horizontal" role="none" class="bv:bg-bv_dividerBorderColor bv:h-bv_dividerBorderWidth bv:w-full bv:flex-1"></div>
                </div>
                <div data-ei-autofields-card class="bv:rounded-bv_cardBorderRadius bv:border-bv_cardBorderWidth bv:border-bv_cardBorderColor bv:bg-bv_cardBackground bv:text-bv_cardColor bv:shadow-bv_cardBoxShadow bv_card bv:relative bv:border-solid bv:select-none [&_.bv_card]:bv:shadow-none [&_.bv_card]:bv:bg-bv_cardInnerBackground bv:p-[25px] bv:bv_small:p-[20px]">
                    ${c}
                </div>
            </div>
        `;
  }
  /**
   * Fetch basket data from SynXis cart API with dataLayer fallback
   */
  async fetchSynxisBasket() {
    if (!this.campaign || this.campaign.type !== "synxis")
      return null;
    const e = this.getSynxisSessionIds();
    e && (this._synxisSessionIds = e);
    const t = await this.fetchSynxisCartApi();
    if (t)
      return t;
    try {
      const n = this.getSynxisDataLayer();
      if (n && n.length > 0)
        return this.extractSynxisProductsFromDataLayer(n);
    } catch (n) {
      console.error("SynXis: dataLayer fallback failed:", n);
    }
    return null;
  }
  /**
   * Fetch basket data from SynXis cart REST API
   */
  async fetchSynxisCartApi() {
    const e = this.getCookie("shoppingCartId");
    if (!e)
      return console.warn("SynXis: No shoppingCartId cookie found"), null;
    try {
      const t = await fetch(
        `/gw/v1/cart/${e}?businesscontext=BE`,
        {
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json"
          }
        }
      );
      if (!t.ok)
        return console.error(
          `SynXis cart API error: ${t.status} ${t.statusText}`
        ), null;
      const n = await t.json();
      return this.extractSynxisCartApiData(n);
    } catch (t) {
      return console.error("SynXis: Error fetching cart API:", t), null;
    }
  }
  /**
   * Extract products and total from SynXis cart API response
   *
   * The /gw/v1/cart/ endpoint can return multiple pending reservations under
   * the same shoppingCartId cookie (accumulated from prior incomplete bookings).
   * We filter down to the reservation the user is actually checking out, matched
   * via the sbe_rc URL param (base64 UUID = reservation.id). Fallback: the
   * reservation with the highest itineraryNumber (most recently created).
   *
   * The API's Total.Amount is the list price, which doesn't reflect promo
   * discounts that the SBE applies client-side at reservation time. The root
   * `total` is picked in this order:
   *   1. the reservation captured from the SBE's own createReservation
   *      response (post-discount, see installSynxisReservationCapture)
   *   2. selectSynxisTotal(): the API total, or the DOM-visible price when it
   *      looks like a plausible promo on it
   * The DOM price is also exposed per-product as `actualTotal` for reference.
   *
   * Possible future fallback: the SBE's Redux store holds the same figure at
   * reservation.byId[<id>].Prices.Total.Total, but reaching it goes through
   * React internals, so it is deliberately not read here.
   */
  extractSynxisCartApiData(e) {
    var c, l, u, d, f, p, g, v, m, S, k, y, _, A, b, x, E, U, z, Ae;
    const t = [];
    let n = 0;
    const s = [], r = this.getSynxisActualTotal(), o = this._synxisSessionIds;
    try {
      const Z = (e == null ? void 0 : e.ShoppingCart) || [], G = [];
      for (const L of Z) {
        const D = ((l = (c = L == null ? void 0 : L.UpdatedData) == null ? void 0 : c.itinerary) == null ? void 0 : l.reservations) || [];
        for (const Pe of D)
          G.push({
            resv: Pe,
            itineraryNumber: (L == null ? void 0 : L.Itemid) || ""
          });
      }
      let ct = G;
      if (o != null && o.sbeRcDecoded) {
        const L = G.filter(
          ({ resv: D }) => D.id === o.sbeRcDecoded
        );
        L.length > 0 && (ct = L);
      }
      ct === G && G.length > 1 && (ct = [...G].sort(
        (L, D) => D.itineraryNumber.localeCompare(L.itineraryNumber)
      ).slice(0, 1));
      for (const { resv: L } of ct) {
        const D = L.extrasFromShopping || {}, Pe = L.stayCriteria || {}, Un = L.guestCriteria || {}, $ = D.prices || {}, Oe = this.getCapturedSynxisReservation(L.id);
        L.id && s.push(String(L.id));
        const Fn = ((f = (d = (u = $ == null ? void 0 : $.Total) == null ? void 0 : u.Price) == null ? void 0 : d.Total) == null ? void 0 : f.AmountWithTaxesFees) || ((v = (g = (p = $ == null ? void 0 : $.Total) == null ? void 0 : p.Price) == null ? void 0 : g.Total) == null ? void 0 : v.Amount) || ((S = (m = $ == null ? void 0 : $.Total) == null ? void 0 : m.Price) == null ? void 0 : S.Amount) || 0, Mn = (($ == null ? void 0 : $.Daily) || []).map((ae) => {
          var Bn, zn, qn, Kn, Hn, Wn, Vn, Gn, Jn, Yn;
          return {
            date: ae.Date,
            amount: ((zn = (Bn = ae.Price) == null ? void 0 : Bn.Total) == null ? void 0 : zn.Amount) || ((qn = ae.Price) == null ? void 0 : qn.Amount) || 0,
            amountWithTax: ((Hn = (Kn = ae.Price) == null ? void 0 : Kn.Total) == null ? void 0 : Hn.AmountWithTaxesFees) || 0,
            tax: ((Vn = (Wn = ae.Price) == null ? void 0 : Wn.Tax) == null ? void 0 : Vn.Amount) || 0,
            fees: ((Jn = (Gn = ae.Price) == null ? void 0 : Gn.Fees) == null ? void 0 : Jn.Amount) || 0,
            currency: (Yn = ae.Price) == null ? void 0 : Yn.CurrencyCode,
            inventory: ae.AvailableInventory
          };
        }), $i = {
          id: L.id,
          confirmationNumber: L.confirmationNumber,
          itineraryNumber: L.itineraryNumber,
          name: D.displayname || "Room",
          roomCode: Pe.roomCode,
          rateCode: Pe.rateCode,
          price: Fn,
          actualTotal: r,
          discountedTotal: (Oe == null ? void 0 : Oe.total) ?? null,
          originalTotal: (Oe == null ? void 0 : Oe.originalTotal) ?? null,
          dailyRate: D.amount || D.amountWithTaxesFees,
          currency: D.currencyCode,
          dailyPrices: Mn,
          taxes: ((_ = (y = (k = $ == null ? void 0 : $.Total) == null ? void 0 : k.Price) == null ? void 0 : y.Tax) == null ? void 0 : _.Amount) || 0,
          fees: ((x = (b = (A = $ == null ? void 0 : $.Total) == null ? void 0 : A.Price) == null ? void 0 : b.Fees) == null ? void 0 : x.Amount) || 0,
          startDate: (E = Pe.startDate) == null ? void 0 : E.split("T")[0],
          endDate: (U = Pe.endDate) == null ? void 0 : U.split("T")[0],
          nights: Mn.length || null,
          adults: Un.numAdults || 1,
          children: Un.numChildren || 0,
          hotelId: String(L.hotelId),
          chainId: String(L.chainId),
          bedDescription: D.bedDescription,
          bedType: D.bedType,
          bedQuantity: D.bedQuantity,
          maxRoomSize: D.maxRoomSize,
          minRoomSize: D.minRoomSize,
          guestLimit: D.guestLimit,
          inventory: D.inventory,
          bookingPolicyCode: D.bookingPolicyCode,
          cancelPolicyCode: D.cancelPolicyCode,
          status: L.status,
          type: "room",
          quantity: 1,
          addons: L.addOns || [],
          image: D.coverImage || ((Ae = (z = D.imageUrls) == null ? void 0 : z[0]) == null ? void 0 : Ae.Path) || null
        };
        t.push($i), n += Fn;
      }
    } catch (Z) {
      console.error("SynXis: Error extracting cart API data:", Z);
    }
    const a = s.map(
      (Z) => {
        var G;
        return ((G = this.getCapturedSynxisReservation(Z)) == null ? void 0 : G.total) ?? null;
      }
    );
    return a.length > 0 && a.every((Z) => Z !== null && Z > 0) ? n = a.reduce(
      (Z, G) => Z + G,
      0
    ) : n = this.selectSynxisTotal(n, r), { products: t, total: n };
  }
  /**
   * Pick the root total from the cart API sum and the DOM-visible price.
   *
   * The API total is the list price and the default. The DOM price is
   * post-discount but parsed from locale-formatted text, so it only wins
   * when it looks like a plausible promo on the API total: above zero, no
   * higher than the API total (a promo never raises the price) and not cut
   * by half or more. Anything else is logged and ignored. With no API total
   * we take the DOM price, then the campaign average.
   */
  selectSynxisTotal(e, t) {
    const n = t !== null && t > 0 ? t : null;
    if (e > 0) {
      if (n !== null) {
        if (n <= e && n > e * 0.5)
          return n;
        console.warn(
          `SynXis: Ignoring DOM total ${n}, API total is ${e}`
        );
      }
      return e;
    }
    return n !== null ? n : this.totalAverage || 0;
  }
  /**
   * Wrap window.fetch and XMLHttpRequest so the SBE's createReservation
   * response can be read as it goes past. The fetch Response is cloned and
   * the XHR body is read after loadend; the page's own handling is never
   * touched and nothing in here may throw. Installed once per page and only
   * useful when the script also runs on the room-selection page. With
   * nothing captured, extractSynxisCartApiData() silently falls back.
   */
  installSynxisReservationCapture() {
    if (!(Ls || typeof window > "u")) {
      Ls = !0;
      try {
        if (typeof window.fetch == "function") {
          const e = window.fetch;
          window.fetch = (t, n) => {
            const s = e.call(window, t, n);
            try {
              const r = typeof t == "string" ? t : t instanceof URL ? t.href : t == null ? void 0 : t.url;
              this.isSynxisCreateReservationUrl(r) && s.then(
                (o) => this.readSynxisReservationResponse(o),
                () => {
                }
              );
            } catch {
            }
            return s;
          };
        }
      } catch (e) {
        console.warn("SynXis: Could not wrap fetch:", e);
      }
      try {
        const e = typeof XMLHttpRequest < "u" ? XMLHttpRequest.prototype : null;
        if (e) {
          const t = e.open, n = e.send, s = this;
          e.open = function(...r) {
            try {
              this.__eiSynxisUrl = String(r[1] ?? "");
            } catch {
            }
            return t.apply(this, r);
          }, e.send = function(...r) {
            try {
              s.isSynxisCreateReservationUrl(
                this.__eiSynxisUrl
              ) && this.addEventListener("loadend", () => {
                try {
                  const o = this.responseType === "" || this.responseType === "text" ? JSON.parse(this.responseText) : this.response;
                  s.captureSynxisReservationResponse(o);
                } catch {
                }
              });
            } catch {
            }
            return n.apply(this, r);
          };
        }
      } catch (e) {
        console.warn("SynXis: Could not wrap XMLHttpRequest:", e);
      }
    }
  }
  isSynxisCreateReservationUrl(e) {
    return typeof e == "string" && e.toLowerCase().includes(
      vc.toLowerCase()
    );
  }
  readSynxisReservationResponse(e) {
    try {
      if (!e || !e.ok)
        return;
      e.clone().json().then(
        (t) => this.captureSynxisReservationResponse(t),
        () => {
        }
      );
    } catch {
    }
  }
  /**
   * Pull { id, total, originalTotal, currency } out of a createReservation
   * response and keep it in memory + sessionStorage. The reservation may sit
   * at the root or inside a wrapper (e.g. Reservations[0]), so the node is
   * searched for rather than addressed. The first response's shape is logged
   * once so the real layout can be confirmed on a live checkout.
   */
  captureSynxisReservationResponse(e) {
    var t, n, s, r, o, a;
    try {
      const c = this.findSynxisReservationNode(e);
      if (!c)
        return null;
      const l = c.node, u = ((n = (t = l.Prices) == null ? void 0 : t.Total) == null ? void 0 : n.Total) ?? ((r = (s = l.prices) == null ? void 0 : s.Total) == null ? void 0 : r.Total) ?? {}, d = l.Id ?? l.id, f = Number(u.AmountWithTaxesFees ?? u.Amount);
      if (!d || !Number.isFinite(f) || f <= 0)
        return null;
      const p = Number(u.OriginalAmount), g = {
        id: String(d),
        total: f,
        originalTotal: u.OriginalAmount != null && Number.isFinite(p) ? p : null,
        currency: l.CurrencyCode ?? l.currencyCode ?? ((a = (o = l.Prices) == null ? void 0 : o.Total) == null ? void 0 : a.CurrencyCode) ?? u.CurrencyCode ?? null,
        hasDiscount: l.hasDiscount ?? l.HasDiscount,
        promotionDiscount: l.promotionDiscount ?? l.PromotionDiscount ?? null
      };
      return Ye.set(g.id, g), Xe.delete(g.id), this.storeCapturedSynxisReservations(), g;
    } catch (c) {
      return console.warn(
        "SynXis: Could not read createReservation response:",
        c
      ), null;
    }
  }
  /**
   * Find the first object that looks like a reservation (has an Id and
   * Prices.Total.Total), searching a few levels into wrappers and arrays.
   */
  findSynxisReservationNode(e, t = "", n = 0) {
    var o, a, c, l;
    if (!e || typeof e != "object" || n > 4)
      return null;
    const s = ((a = (o = e.Prices) == null ? void 0 : o.Total) == null ? void 0 : a.Total) ?? ((l = (c = e.prices) == null ? void 0 : c.Total) == null ? void 0 : l.Total);
    if (s && typeof s == "object" && (e.Id ?? e.id))
      return { node: e, path: t };
    const r = Array.isArray(e) ? e.map((u, d) => [String(d), u]) : Object.entries(e);
    for (const [u, d] of r) {
      if (!d || typeof d != "object")
        continue;
      const f = this.findSynxisReservationNode(
        d,
        t ? `${t}.${u}` : u,
        n + 1
      );
      if (f)
        return f;
    }
    return null;
  }
  /**
   * Captured reservation by id: memory first, then the sessionStorage copy
   * written on the room-selection page.
   */
  /**
   * Captured reservations go into sessionStorage (for the checkout page,
   * when that is a page load away) only once the visitor has agreed to
   * cart reminders or accepted marketing storage. Until then they are
   * held on the page.
   */
  storeCapturedSynxisReservations() {
    Xe.size === Ye.size || !w.allowsStorage() || Ye.forEach((e, t) => {
      Xe.has(t) || (this.saveToSessionStorage(
        Rs + t,
        JSON.stringify(e)
      ), Xe.add(t));
    });
  }
  getCapturedSynxisReservation(e) {
    if (!e)
      return null;
    const t = String(e);
    this.storeCapturedSynxisReservations();
    const n = Ye.get(t);
    if (n)
      return n;
    const s = this.getFromSessionStorage(Rs + t);
    if (!s)
      return null;
    try {
      const r = JSON.parse(s);
      if (r && typeof r.total == "number")
        return Ye.set(t, r), Xe.add(t), r;
    } catch {
    }
    return null;
  }
  /**
   * Read the cart total as rendered on the SynXis checkout page.
   * Accounts for promo/discount adjustments applied client-side that
   * aren't reflected in the /gw/v1/cart/ API response.
   */
  getSynxisActualTotal() {
    if (typeof document > "u")
      return null;
    const e = document.querySelector(".price-summary_price span");
    return e != null && e.textContent ? this.parseSynxisPrice(e.textContent) : null;
  }
  /**
   * Parse a locale-formatted price string like "12 980,50 kr", "NOK 3,310"
   * or "12,980.50 kr". See parseLocalizedNumber for the separator rules.
   */
  parseSynxisPrice(e) {
    return this.parseLocalizedNumber(e);
  }
  /**
   * Parse a locale-formatted number. Everything but digits, ".", "," and
   * "-" is dropped first (currency codes, nbsp, narrow nbsp). With both "."
   * and "," present the rightmost one is the decimal mark. With only one
   * kind present it is a thousands separator when it occurs more than once
   * or when exactly three digits follow it ("3,310" is 3310, not 3.31);
   * otherwise it is the decimal mark ("980,5", "980.50").
   */
  parseLocalizedNumber(e) {
    if (e == null)
      return null;
    const t = String(e).replace(/[^\d,.-]/g, "");
    if (!t)
      return null;
    const n = t.lastIndexOf("."), s = t.lastIndexOf(",");
    let r;
    if (n !== -1 && s !== -1)
      r = n > s ? t.replace(/,/g, "") : t.replace(/\./g, "").replace(",", ".");
    else if (n === -1 && s === -1)
      r = t;
    else {
      const a = n !== -1 ? "." : ",", c = Math.max(n, s), l = t.split(a).length - 1, u = t.length - c - 1;
      r = l > 1 || u === 3 ? t.split(a).join("") : t.replace(a, ".");
    }
    const o = parseFloat(r);
    return isNaN(o) ? null : o;
  }
  /**
   * Get SynXis session identifiers from cookies and URL parameters
   */
  getSynxisSessionIds() {
    const e = this.getCookie("sbeSessionID"), t = this.getCookie("shoppingCartId");
    let n = null, s = null;
    if (typeof window < "u" && (n = new URLSearchParams(window.location.search).get("sbe_rc"), n))
      try {
        s = atob(n);
      } catch {
      }
    return !e && !t && !n ? null : { sbeSessionId: e, shoppingCartId: t, sbeRc: n, sbeRcDecoded: s };
  }
  /**
   * Get SynXis-related entries from window.dataLayer (fallback)
   */
  getSynxisDataLayer() {
    if (typeof window > "u")
      return null;
    const e = window.dataLayer;
    return Array.isArray(e) ? e.filter((t) => {
      var n, s;
      return t.Cart || ((n = t.ecommerce) == null ? void 0 : n.checkout) || ((s = t.ecommerce) == null ? void 0 : s.items) || t.HName || t.HOTEL_ID || t.event === "checkout" || t.event === "checkoutLoad" || t.event === "app" || t.event === "purchase" || t.event === "confirmation" || t.event === "rooms.add" || t.TotalCost != null;
    }) : null;
  }
  /**
   * Extract products and total from SynXis dataLayer entries (fallback)
   */
  extractSynxisProductsFromDataLayer(e) {
    const t = [];
    let n = 0;
    try {
      const s = e.find((o) => o.event === "checkout") || e.find((o) => o.event === "purchase") || e.find((o) => o.event === "app" && o.Cart) || e.find((o) => o.Cart) || e.find((o) => o.event === "app") || {};
      n = s.TotalCostWithTax || s.TotalCost || s.ItineraryPrice || this.totalAverage || 0;
      const r = s.Cart || [];
      r.length > 0 ? r.forEach((o) => {
        t.push({
          id: o.RoomCode || o.HOTEL_ID,
          name: o.RoomName || "Room",
          price: o.TotalCostWithTax || o.TotalCost || 0,
          quantity: 1,
          type: "room",
          startDate: o.ArrivalDt,
          endDate: o.DepartDt,
          roomCode: o.RoomCode,
          rateCode: o.RateCode,
          rateName: o.RateName,
          hotelName: o.HName,
          hotelId: o.HOTEL_ID,
          chainName: o.ChainNm,
          chainId: o.CHAIN_ID,
          nights: o.NightsQty,
          adults: o.AdultQty,
          children: o.ChildQty,
          dailyRate: o.DailyRateWithTax || o.DailyRate,
          currency: o.CurrCode,
          taxes: o.Taxes || 0,
          status: o.DetailedResvStatus || o.ResvStatus
        });
      }) : (s.RoomCode || s.RoomName) && t.push({
        id: s.RoomCode || s.HOTEL_ID,
        name: s.RoomName || "Room",
        price: n,
        quantity: 1,
        type: "room",
        startDate: s.ArrivalDt,
        endDate: s.DepartDt,
        roomCode: s.RoomCode,
        rateCode: s.RateCode,
        rateName: s.RateName,
        hotelName: s.HName,
        hotelId: s.HOTEL_ID,
        nights: s.NightsQty,
        adults: s.AdultQty,
        children: s.ChildQty,
        dailyRate: s.ItineraryDailyRate,
        currency: s.CurrCode,
        taxes: s.Taxes || 0
      });
    } catch (s) {
      console.error("SynXis: Error extracting dataLayer data:", s);
    }
    return { products: t, total: n };
  }
  /**
   * Read basket data from an Elina PMS booking page (e.g. /Confirm/SignUpOnBooking).
   * Elina exposes everything we need directly in the DOM — no API call required.
   * Returns null if cart elements aren't on the page, so totalAverage is used instead.
   */
  async fetchElinapmsBasket() {
    if (!this.campaign || this.campaign.type !== "elinapms" || typeof document > "u")
      return null;
    try {
      const e = document.querySelectorAll(
        ".shoppingCartItem.align-centre"
      );
      if (e.length === 0)
        return null;
      const t = this.getElinapmsSessionIds();
      t && (this._elinapmsSessionIds = t);
      const n = this.readElinapmsStay(document), s = Array.from(e).map((o) => {
        const a = o, c = this.readElinapmsStay(a) ?? n;
        return {
          id: a.dataset.id,
          name: a.dataset.tagname,
          price: this.parseElinapmsNumber(a.dataset.tagprice),
          quantity: 1,
          type: "accommodation",
          category: a.dataset.tagcategory,
          locationId: a.dataset.accid,
          ratePlanId: a.dataset.rateruleId,
          ...c ?? {}
        };
      }), r = this.extractElinapmsTotal();
      return { products: s, total: r };
    } catch (e) {
      return console.error("Error extracting Elina PMS basket:", e), null;
    }
  }
  /**
   * Stay dates from an Elina element (or the document): the element's own
   * data-startdate/enddate, else the first descendant that carries them.
   * Only ISO dates are accepted; nights is computed when absent.
   */
  readElinapmsStay(e) {
    try {
      const t = e.dataset, n = t && t.startdate && t.enddate ? e : e.querySelector("[data-startdate][data-enddate]");
      if (!n) return null;
      const s = /^(\d{4})-(\d{2})-(\d{2})/, r = s.exec(n.dataset.startdate ?? ""), o = s.exec(n.dataset.enddate ?? "");
      if (!r || !o) return null;
      const a = r[0], c = o[0], l = Math.round(
        (Date.UTC(+o[1], +o[2] - 1, +o[3]) - Date.UTC(+r[1], +r[2] - 1, +r[3])) / 864e5
      );
      if (l < 1 || l > 60) return null;
      const u = Number(n.dataset.nights), d = Number.isInteger(u) && u > 0 ? u : l;
      return { startDate: a, endDate: c, nights: d };
    } catch {
      return null;
    }
  }
  /**
   * Resolve the booking total from the Elina PMS booking page.
   * Prefers the hidden #Total form input (the value posted on submit).
   * Falls back to summing accommodation base + fees + addons, mirroring the
   * Elina dataLayer script used for begin_checkout tracking.
   */
  extractElinapmsTotal() {
    const e = document.getElementById(
      "Total"
    );
    if (e && e.value) {
      const l = this.parseElinapmsNumber(e.value);
      if (l > 0) return l;
    }
    const t = document.getElementById("accommodationTotal");
    if (!t)
      return this.totalAverage;
    const n = t.querySelector(".formattedCurrency"), s = n ? this.parseElinapmsNumber(n.textContent) : 0, r = t.querySelector(".plusFees"), o = r ? this.parseElinapmsNumber(r.dataset.att) : 0;
    let a = 0;
    const c = document.getElementById("addonsTotal");
    if (c) {
      const l = c.querySelector(".formattedCurrency");
      a = l ? this.parseElinapmsNumber(l.textContent) : 0;
    }
    return s + o + a;
  }
  /**
   * Read Elina PMS / Norgesbooking session identifiers from cookies.
   * bookingShoppingCart_0 is a server-side cart GUID; the browser sending
   * this cookie to /Confirm/SignUpOnBooking re-renders the original cart.
   */
  getElinapmsSessionIds() {
    const e = this.getCookie("bookingShoppingCart_0");
    return e ? { bookingShoppingCart: e } : null;
  }
  /**
   * Parse a number string from the Elina PMS DOM. Handles both European
   * ("2 840,00" or "2&nbsp;840,00") and US ("2,840.00" and "2,840") formats,
   * see parseLocalizedNumber for the separator rules. Unparseable input is 0.
   */
  parseElinapmsNumber(e) {
    return this.parseLocalizedNumber(e) ?? 0;
  }
  /**
   * Get cookie value by name
   */
  getCookie(e) {
    var s;
    if (typeof document > "u")
      return null;
    const n = `; ${document.cookie}`.split(`; ${e}=`);
    return n.length === 2 && ((s = n.pop()) == null ? void 0 : s.split(";").shift()) || null;
  }
  contactInput(e) {
    var t;
    return ((t = this.autofieldSection) == null ? void 0 : t.querySelector(
      `input[data-ei-contact="${e}"]`
    )) ?? null;
  }
  contactInputs() {
    var e;
    return Array.from(
      ((e = this.autofieldSection) == null ? void 0 : e.querySelectorAll(
        "input[data-ei-contact]"
      )) ?? []
    );
  }
  /**
   * The session content key a contact input is stored under: the campaign's
   * field mapping for the BookVisit field it stands in for, so sessions
   * keep the keys they had when the address came from BookVisit's own form.
   */
  contactFieldName(e) {
    var t, n, s;
    return ((s = (n = (t = this.campaign) == null ? void 0 : t.input_mapping) == null ? void 0 : n.field_mappings) == null ? void 0 : s[e]) ?? j.CONTACT_DEFAULT_FIELDS[e] ?? e;
  }
  /**
   * Keep contact details for our contact section that were not typed into
   * it: the ones a restored cart was saved with. Never over a value the
   * visitor has given since.
   */
  static rememberContact(e) {
    const { countryCode: t, number: n } = e.phone ? H.splitPhone(e) : { countryCode: null, number: "" }, s = {
      emailAddress: e.email,
      phoneCountryCode: t,
      phoneNumber: n
    };
    try {
      for (const r of Object.keys(s)) {
        const o = j.CONTACT_STORAGE_KEYS[r];
        s[r] && !sessionStorage.getItem(o) && sessionStorage.setItem(o, s[r]);
      }
    } catch {
    }
  }
  /**
   * Listen on our contact inputs. They are created once and kept while off
   * the page, so this runs once.
   */
  attachContactListeners() {
    for (const e of this.contactInputs())
      e.addEventListener("input", this.boundSaveContactToStorage), e.addEventListener("blur", this.boundHandleContactBlur);
  }
  /**
   * Put what the visitor already gave in this browser session into the
   * empty inputs of our section: typed here before a reload, typed into the
   * search box's e-mail field, or saved with a cart they restored. It shows
   * in the section, where they can take it back, and counts as given. It is
   * not uploaded by itself, only with the next thing the visitor fills in.
   */
  seedContactInputs() {
    var e;
    for (const t of this.contactInputs()) {
      if (t.value)
        continue;
      const n = t.dataset.eiContact ?? "", s = j.CONTACT_STORAGE_KEYS[n], r = (s ? this.getFromSessionStorage(s) : null) || (n === "emailAddress" ? ee.currentEmail() : null);
      r && (t.value = r, this.saveContactToStorage(t), (e = this.inputDetector) == null || e.setField(this.contactFieldName(n), r, {
        silent: !0
      }));
    }
  }
  /** An emptied input forgets its stored value too. */
  saveContactToStorage(e) {
    var s;
    const t = j.CONTACT_STORAGE_KEYS[e.dataset.eiContact ?? ""];
    if (!t)
      return;
    const n = e.value.trim();
    if (n) {
      if (!w.isGranted())
        return;
      this.saveToSessionStorage(t, n), e.dataset.eiContact === "emailAddress" && ee.currentEmail() && ((s = H.clean(n, null, null)) != null && s.email) && (ee.forgetEmail(), this.saveToSessionStorage(ee.STORAGE_KEY, n));
      return;
    }
    this.removeFromSessionStorage(t), e.dataset.eiContact === "emailAddress" && ee.forgetEmail();
  }
  /**
   * A contact input the visitor filled in is stored on the cart session and
   * copied to BookVisit's own field. One they emptied is taken off the
   * session again: removing the address is how a visitor says they do not
   * want to be contacted about this cart.
   */
  handleContactBlur(e) {
    var r;
    const t = e.target;
    if (this.saveContactToStorage(t), !this.inputDetector)
      return;
    const n = t.dataset.eiContact ?? "", s = t.value.trim();
    if (s) {
      const o = n === "phoneNumber" ? (r = this.contactInput("phoneCountryCode")) == null ? void 0 : r.value.trim() : "";
      o && this.inputDetector.setField(
        this.contactFieldName("phoneCountryCode"),
        o,
        { silent: !0 }
      ), this.inputDetector.setField(this.contactFieldName(n), s), this.copyContactToCheckout();
      return;
    }
    this.inputDetector.removeField(this.contactFieldName(n)), n === "phoneNumber" && this.inputDetector.removeField(
      this.contactFieldName("phoneCountryCode")
    );
  }
  /**
   * Fill what the visitor gave us into BookVisit's own checkout fields, so
   * they do not type it twice. Fields they already filled are left alone.
   */
  copyContactToCheckout() {
    var t, n, s, r;
    if (!((t = this.autofieldSection) != null && t.isConnected))
      return;
    const e = H.clean(
      (n = this.contactInput("emailAddress")) == null ? void 0 : n.value,
      (s = this.contactInput("phoneNumber")) == null ? void 0 : s.value,
      (r = this.contactInput("phoneCountryCode")) == null ? void 0 : r.value
    );
    e && this.contactPrefill.fill(e);
  }
  // -----------------------------------------------------------------
  // Consent to cart reminders (see CartConsent)
  // -----------------------------------------------------------------
  /**
   * The visitor answered our question, the site reported an answer, or
   * marketing consent came or went.
   */
  handleCartConsentChange() {
    const e = w.isGranted(), t = e !== this.consentGranted;
    this.consentGranted = e, e ? (this.storeCapturedSynxisReservations(), ee.storeHeldEmail(), t && this.captureAfterConsent()) : t ? this.withdrawCartConsent() : this.withdrawRefusedCart(), this.syncAutofields(), this.syncPageConsent();
  }
  /**
   * The visitor agreed after they had started typing: what they gave is
   * now kept and uploaded, as it would have been had they agreed first.
   */
  captureAfterConsent() {
    var e;
    this.setWithdrawnSessionId(null);
    for (const t of this.contactInputs())
      t.value.trim() && this.saveContactToStorage(t);
    (e = this.inputDetector) != null && e.hasEmailOrPhoneNumber() && this.debouncedHandleContentUpdate(
      this.inputDetector.getContent(),
      this._sessionId
    );
  }
  /**
   * The visitor took their yes back. Nothing more is uploaded (the gate in
   * handleContentUpdate), the contact details kept in this browser session
   * go, and a cart already captured is withdrawn on the backend so that no
   * reminder is sent for it.
   */
  async withdrawCartConsent() {
    if (!this.isWithdrawing) {
      this.isWithdrawing = !0;
      try {
        await this.sendCartWithdrawal();
      } finally {
        this.isWithdrawing = !1;
      }
    }
  }
  /**
   * Withdraw a stored cart the visitor has said no to, when that has not
   * been done yet: the "no" came on another page, before this tool
   * started, as a first answer, or the request for it failed.
   */
  withdrawRefusedCart() {
    this._sessionId && !w.isGranted() && w.isRefused() && this.withdrawnSessionId() !== this._sessionId && this.withdrawCartConsent();
  }
  withdrawnSessionId() {
    try {
      return localStorage.getItem(j.WITHDRAWN_KEY);
    } catch {
      return null;
    }
  }
  setWithdrawnSessionId(e) {
    try {
      e ? localStorage.setItem(j.WITHDRAWN_KEY, e) : localStorage.removeItem(j.WITHDRAWN_KEY);
    } catch {
    }
  }
  async sendCartWithdrawal() {
    this.debounceTimer && (clearTimeout(this.debounceTimer), this.debounceTimer = void 0), this.pendingContentUpdate = void 0;
    for (const t of Object.values(j.CONTACT_STORAGE_KEYS))
      this.removeFromSessionStorage(t);
    for (let t = 0; t < 250 && this.isSubmitting; t++)
      await new Promise((n) => setTimeout(n, 100));
    this.resetChangeTracking();
    const e = this._sessionId;
    if (!(!e || w.isGranted()))
      try {
        const t = await this.supabaseService.submitCartSession({
          organization_id: this.options.organizationId,
          checkout_campaign_id: this.options.checkoutCampaignId,
          id: e,
          content: {},
          consent: w.withdrawal()
        });
        t != null && t.success && !w.isGranted() && this.setWithdrawnSessionId(e);
      } catch (t) {
        console.error("Error withdrawing cart consent:", t);
      }
  }
  /** Ask our own question, once at a time. */
  askForCartConsent() {
    if (this.consentPopup.isVisible())
      return;
    const e = w.settings(), t = gn(e);
    this.consentPopup.show({
      config: e,
      resolved: t,
      onAccept: () => {
        this.pushConsentEvent("ei_cart_consent_granted", "popup"), w.grant(
          "popup",
          Va(t.texts),
          t.locale
        );
      },
      onDecline: () => {
        this.pushConsentEvent("ei_cart_consent_declined", "popup"), w.deny("popup");
      }
    }), this.hasTrackedConsentShown || (this.hasTrackedConsentShown = !0, this.pushConsentEvent("ei_cart_consent_shown", "popup"));
  }
  /** Our checkbox, showing the answer the visitor has given. */
  cartConsentCheckbox() {
    if (!this.consentCheckbox) {
      const n = w.settings(), s = gn(n);
      this.consentCheckbox = Ga({
        config: n,
        resolved: s,
        checked: w.ownAnswer() === "granted",
        onChange: (r) => {
          r ? (this.pushConsentEvent(
            "ei_cart_consent_granted",
            "checkbox"
          ), w.grant(
            "checkbox",
            s.texts.checkbox,
            s.locale
          )) : (this.pushConsentEvent(
            "ei_cart_consent_declined",
            "checkbox"
          ), w.deny("checkbox"));
        }
      });
    }
    const e = this.consentCheckbox.querySelector("input"), t = w.ownAnswer() === "granted";
    return e && e.checked !== t && (e.checked = t), this.consentCheckbox;
  }
  /**
   * BookVisit: our checkbox inside the contact section, for visitors who
   * have answered our own question. Not for those whose yes came from the
   * site's consent tool: they change it there.
   */
  syncSectionConsentCheckbox() {
    var n, s;
    const e = (n = this.autofieldSection) == null ? void 0 : n.querySelector(
      "[data-ei-autofields-card]"
    );
    if (!e)
      return;
    if (!w.showsCheckbox()) {
      ((s = this.consentCheckbox) == null ? void 0 : s.parentElement) === e && this.consentCheckbox.remove();
      return;
    }
    const t = this.cartConsentCheckbox();
    t.parentElement !== e && e.appendChild(t);
  }
  /**
   * Checkouts without our contact section: watch the page for its own
   * e-mail or phone field. Booking engines render their forms late and
   * without a page load.
   */
  watchPageForContactFields() {
    typeof document > "u" || (typeof MutationObserver < "u" && (this.consentObserver = new MutationObserver(() => {
      this.consentSyncTimer || (this.consentSyncTimer = setTimeout(() => {
        this.consentSyncTimer = void 0, this.syncPageConsent();
      }, j.LISTENER_REFRESH_MS));
    }), this.consentObserver.observe(document.body, {
      childList: !0,
      subtree: !0
    })), document.addEventListener("focusin", this.boundNoteContactFocus, !0), this.syncPageConsent());
  }
  /**
   * Ask the visitor when the page has a contact field, and keep our
   * checkbox next to that field once they have answered.
   */
  syncPageConsent() {
    var n, s, r;
    if (!this.asksByPageFields || typeof document > "u")
      return;
    const e = this.pageConsentAnchor();
    if (!e) {
      this.consentPopup.hide(), (n = this.consentCheckbox) == null || n.remove();
      return;
    }
    if (w.needsAnswer()) {
      (s = this.consentCheckbox) == null || s.remove(), this.askForCartConsent();
      return;
    }
    if (this.consentPopup.hide(), !w.showsCheckbox()) {
      (r = this.consentCheckbox) == null || r.remove();
      return;
    }
    const t = this.cartConsentCheckbox();
    e.nextElementSibling !== t && e.insertAdjacentElement("afterend", t);
  }
  /**
   * The element our checkbox goes after: the one the campaign names
   * (`config.consent.checkbox_selector`), or else the page's e-mail or
   * phone field together with the label and wrapper that hold only it.
   */
  pageConsentAnchor() {
    var r, o, a, c, l;
    const e = w.settings().checkbox_selector;
    if (typeof e == "string" && e.trim())
      try {
        const u = document.querySelector(e);
        if (u)
          return u;
      } catch {
      }
    const t = (o = (r = this.inputDetector) == null ? void 0 : r.hasMapping) != null && o.call(r) ? (c = (a = this.inputDetector).findContactInput) == null ? void 0 : c.call(a) : (l = this.engagedContactInput) != null && l.isConnected ? this.engagedContactInput : null;
    if (!t)
      return null;
    const n = (u) => Array.from(
      u.querySelectorAll("input, select, textarea")
    ).filter(
      (d) => !d.closest("[data-ei-cart-consent-checkbox]")
    ).length;
    let s = t;
    for (let u = 0; u < 2; u++) {
      const d = s.parentElement;
      if (!d || d === document.body || d.parentElement === document.body || !/^(DIV|LABEL|SPAN|P)$/.test(d.tagName) || n(d) !== 1)
        break;
      s = d;
    }
    return s;
  }
  /** Whether the cart has anything in it, by the campaign's own source. */
  async cartHasProducts() {
    var e, t, n, s;
    try {
      if (((e = this.campaign) == null ? void 0 : e.type) === "bookvisit") {
        const r = await this.withBasketTimeout(
          this.fetchBookVisitBasket()
        );
        return ((r == null ? void 0 : r.products.length) ?? 0) > 0;
      }
      if (((t = this.campaign) == null ? void 0 : t.type) === "synxis") {
        const r = await this.withBasketTimeout(
          this.fetchSynxisBasket()
        );
        return ((r == null ? void 0 : r.products.length) ?? 0) > 0;
      }
      if (((n = this.campaign) == null ? void 0 : n.type) === "elinapms") {
        const r = await this.fetchElinapmsBasket();
        return ((r == null ? void 0 : r.products.length) ?? 0) > 0;
      }
      return (((s = this.productDetector) == null ? void 0 : s.detectProducts()) ?? []).length > 0;
    } catch {
      return !1;
    }
  }
  /**
   * The visitor asked for a reminder in the popup shown on leaving: that
   * is their agreement, and the address goes on the cart like one typed
   * into the contact fields.
   */
  captureExitEmail(e, t, n) {
    var r;
    w.grant("exit_popup", t, n);
    const s = this.contactInput("emailAddress");
    s && !s.value.trim() && (s.value = e, this.saveContactToStorage(s)), (r = this.inputDetector) == null || r.setField(
      this.contactFieldName("emailAddress"),
      e
    );
  }
  pushExitEvent(e) {
    try {
      const t = window;
      t.dataLayer = t.dataLayer || [], t.dataLayer.push({ event: e });
    } catch (t) {
      console.warn("Failed to push exit event to dataLayer:", t);
    }
  }
  /** GA4 custom events for the consent question, like ei_autofields_shown. */
  pushConsentEvent(e, t) {
    try {
      const n = window;
      n.dataLayer = n.dataLayer || [], n.dataLayer.push({ event: e, ei_cart_consent_via: t });
    } catch (n) {
      console.warn("Failed to push consent event to dataLayer:", n);
    }
  }
  /**
   * Check if we're on the payment page and fill in fields from sessionStorage
   */
  checkAndFillPaymentPageFields() {
    typeof window > "u" || !window.location.pathname.includes("payment/netseasy") || this.fillPaymentPageFields();
  }
  /**
   * Fill in payment page fields from sessionStorage
   * Handles both main document and iframe scenarios
   */
  fillPaymentPageFields() {
    if (typeof document > "u")
      return;
    let e = 0;
    const t = 30, n = 300, s = (o) => {
      let a = !0;
      const c = this.getFromSessionStorage("autofield_email");
      if (c) {
        const d = o.getElementById(
          "registrationManualEmail"
        );
        d && !d.value ? (d.value = c, d.dispatchEvent(
          new Event("input", { bubbles: !0 })
        ), d.dispatchEvent(
          new Event("change", { bubbles: !0 })
        )) : d || (a = !1);
      }
      const l = this.getFromSessionStorage(
        "autofield_phoneCountryCode"
      ), u = this.getFromSessionStorage(
        "autofield_phoneNumber"
      );
      if (l || u) {
        const d = o.querySelector(
          'input[name="country-code"]'
        );
        if (d && l) {
          d.value = l, d.dispatchEvent(
            new Event("change", { bubbles: !0 })
          );
          const p = o.querySelector(
            '#registrationManualPhonePrefix input[type="text"]'
          );
          p && (p.value = l, p.dispatchEvent(
            new Event("input", { bubbles: !0 })
          ), p.dispatchEvent(
            new Event("change", { bubbles: !0 })
          ));
          const g = o.getElementById(
            "registrationManualPhonePrefix"
          );
          if (g) {
            const v = g.querySelector(
              ".css-1yh68ch-singleValue"
            );
            v && (v.textContent = l);
          }
        } else l && !d && (a = !1);
        const f = o.getElementById(
          "registrationManualPhoneNumber"
        );
        f && u && !f.value ? (f.value = u, f.dispatchEvent(
          new Event("input", { bubbles: !0 })
        ), f.dispatchEvent(
          new Event("change", { bubbles: !0 })
        )) : u && !f && (a = !1);
      }
      return a;
    }, r = () => {
      let o = !0;
      const a = s(document);
      a || (o = !1);
      const c = document.querySelectorAll("iframe");
      let l = !1;
      c.forEach((u) => {
        var d;
        try {
          const f = u.contentDocument || ((d = u.contentWindow) == null ? void 0 : d.document);
          f && (s(f) ? l = !0 : o = !1);
        } catch {
          this.tryPostMessageToIframe(u);
        }
      }), (a || l) && (o = !0), !o && e < t ? (e++, setTimeout(r, n)) : e >= t && !o && console.warn(
        "Payment page fields not found after maximum retries. Fields may be in a cross-origin iframe or not yet loaded."
      );
    };
    r(), this.setupIframeWatcher();
  }
  /**
   * Try to send data to cross-origin iframe using postMessage
   * Attempts multiple message formats in case the iframe uses different conventions
   */
  tryPostMessageToIframe(e) {
    var t, n, s, r, o, a, c, l, u;
    try {
      const d = this.getFromSessionStorage("autofield_email"), f = this.getFromSessionStorage(
        "autofield_phoneCountryCode"
      ), p = this.getFromSessionStorage(
        "autofield_phoneNumber"
      );
      if (!d && !f && !p)
        return;
      let g = "*";
      if (e.src)
        try {
          g = new URL(e.src).origin;
        } catch {
        }
      const v = ((t = e.src) == null ? void 0 : t.includes("dibspayment.eu")) || ((n = e.src) == null ? void 0 : n.includes("dibs.")) || ((s = e.name) == null ? void 0 : s.toLowerCase().includes("dibs")), m = ((r = e.src) == null ? void 0 : r.includes("netseasy")) || ((o = e.src) == null ? void 0 : o.includes("nets.eu")) || ((a = e.src) == null ? void 0 : a.includes("nexigroup.com")) || ((c = e.src) == null ? void 0 : c.includes("dibspayment.eu")) || // Dibs is part of Nexi Group
      ((l = e.name) == null ? void 0 : l.toLowerCase().includes("nets")) || ((u = e.name) == null ? void 0 : u.toLowerCase().includes("easy"));
      if (!e.contentWindow)
        return;
      [
        // Format 1: Our standard format
        {
          type: "ekteintelligens-autofill",
          email: d || null,
          phoneCountryCode: f || null,
          phoneNumber: p || null
        },
        // Format 2: Dibs/Nets Easy-specific formats
        ...v || m ? [
          {
            type: "dibs-autofill",
            email: d || null,
            phoneCountryCode: f || null,
            phoneNumber: p || null
          },
          {
            type: "nets-easy-autofill",
            email: d || null,
            phoneCountryCode: f || null,
            phoneNumber: p || null
          },
          {
            action: "autofill",
            data: {
              email: d || null,
              phoneCountryCode: f || null,
              phoneNumber: p || null
            }
          },
          {
            event: "customer-data",
            customer: {
              email: d || null,
              phone: p ? `${f || ""}${p}` : null,
              phoneCountryCode: f || null
            }
          }
        ] : [],
        // Format 3: Generic autofill format
        {
          action: "autofill-fields",
          email: d || null,
          phoneCountryCode: f || null,
          phoneNumber: p || null
        }
      ].forEach((k) => {
        try {
          e.contentWindow.postMessage(k, g);
        } catch {
        }
      });
    } catch (d) {
      console.warn("Failed to send postMessage to iframe:", d);
    }
  }
  /**
   * Set up a MutationObserver to watch for dynamically added iframes
   */
  setupIframeWatcher() {
    if (typeof document > "u" || this._iframeObserver)
      return;
    const e = new MutationObserver((t) => {
      t.forEach((n) => {
        n.addedNodes.forEach((s) => {
          if (s.nodeType === Node.ELEMENT_NODE) {
            const r = s;
            r.tagName === "IFRAME" && r.addEventListener("load", () => {
              setTimeout(() => {
                this.fillPaymentPageFields();
              }, 500);
            }), r.querySelectorAll("iframe").forEach((a) => {
              a.addEventListener("load", () => {
                setTimeout(() => {
                  this.fillPaymentPageFields();
                }, 500);
              });
            });
          }
        });
      });
    });
    document.body ? e.observe(document.body, {
      childList: !0,
      subtree: !0
    }) : document.addEventListener("DOMContentLoaded", () => {
      document.body && e.observe(document.body, {
        childList: !0,
        subtree: !0
      });
    }), this._iframeObserver = e;
  }
  /**
   * Save value to sessionStorage
   */
  saveToSessionStorage(e, t) {
    if (typeof window < "u" && window.sessionStorage)
      try {
        sessionStorage.setItem(e, t);
      } catch (n) {
        console.warn(
          `Failed to save to sessionStorage (${e}):`,
          n
        );
      }
  }
  removeFromSessionStorage(e) {
    if (typeof window < "u" && window.sessionStorage)
      try {
        sessionStorage.removeItem(e);
      } catch (t) {
        console.warn(
          `Failed to remove from sessionStorage (${e}):`,
          t
        );
      }
  }
  /**
   * Get value from sessionStorage
   */
  getFromSessionStorage(e) {
    if (typeof window < "u" && window.sessionStorage)
      try {
        return sessionStorage.getItem(e);
      } catch (t) {
        return console.warn(
          `Failed to get from sessionStorage (${e}):`,
          t
        ), null;
      }
    return null;
  }
  /**
   * Set up listener for URL changes (for SPA navigation)
   */
  setupUrlChangeListener() {
    if (typeof window > "u")
      return;
    this.checkAndFillPaymentPageFields(), window.addEventListener("popstate", () => {
      setTimeout(() => {
        this.checkAndFillPaymentPageFields();
      }, 100);
    });
    let e = window.location.href;
    const t = setInterval(() => {
      const n = window.location.href;
      n !== e && (e = n, this.checkAndFillPaymentPageFields(), this.syncAutofields());
    }, 500);
    this._urlCheckInterval = t;
  }
};
h(j, "BASKET_FETCH_TIMEOUT_MS", 8e3), h(j, "LISTENER_REFRESH_MS", 250), /**
 * sessionStorage key for each contact input, by the BookVisit field it
 * stands in for. Read again on the payment page.
 */
h(j, "CONTACT_STORAGE_KEYS", {
  emailAddress: "autofield_email",
  phoneCountryCode: "autofield_phoneCountryCode",
  phoneNumber: "autofield_phoneNumber"
}), /** Session content key for each contact input without a field mapping. */
h(j, "CONTACT_DEFAULT_FIELDS", {
  emailAddress: "email",
  phoneCountryCode: "phoneCountryCode",
  phoneNumber: "phone_number"
}), // The session the backend has confirmed as withdrawn, so that it is not
// asked again on every page. Not personal: the id of an emptied session.
h(j, "WITHDRAWN_KEY", "ei_cart_withdrawn");
let qe = j;
class bc {
  constructor(e) {
    h(this, "options");
    h(this, "supabaseService");
    h(this, "campaign");
    h(this, "formData", {});
    h(this, "inputListeners", []);
    h(this, "buttonListeners", []);
    h(this, "submitListener");
    h(this, "isInitialized", !1);
    this.options = e, this.supabaseService = new Te(
      e.supabaseUrl,
      e.supabaseAnonKey
    );
  }
  async initialize() {
    if (this.isInitialized)
      return !0;
    if (!this.options.pipelineCampaignId)
      return console.error(
        "pipelineCampaignId is required for organization pipeline"
      ), !1;
    try {
      const e = await this.supabaseService.getPipelineCampaign(
        this.options.pipelineCampaignId
      );
      return e ? (this.campaign = e, this.initializeFormData(), this.setupInputListeners(), this.setupButtonListeners(), this.setupSubmitListener(), this.isInitialized = !0, !0) : (console.error("Failed to fetch pipeline campaign data"), !1);
    } catch (e) {
      return console.error(
        "Failed to initialize organization pipeline tool:",
        e
      ), !1;
    }
  }
  initializeFormData() {
    if (!this.campaign) return;
    const { input_mapping: e } = this.campaign;
    Object.keys(e).forEach((t) => {
      const n = e[t];
      if (n.type === "checkbox") {
        const s = this.getElementBySelector(
          n.selector_type,
          n.selector_value
        );
        if (s) {
          const r = n.true_value || "on", o = this.isCheckboxChecked(s), a = this.getCheckboxValue(s);
          o && a === r ? this.formData[t] = !0 : this.formData[t] = !1;
        } else
          this.formData[t] = n.default_value !== void 0 ? n.default_value : !1;
      } else n.default_value !== void 0 && (this.formData[t] = n.default_value);
    });
  }
  setupInputListeners() {
    if (!this.campaign) return;
    const { input_mapping: e } = this.campaign;
    Object.keys(e).forEach((t) => {
      const n = e[t];
      if (n.type !== "input" && n.type !== "checkbox") return;
      const s = this.getElementBySelector(
        n.selector_type,
        n.selector_value
      );
      if (!s) {
        console.warn(
          `Could not find element for field "${t}" with selector type "${n.selector_type}" and value "${n.selector_value}"`
        );
        return;
      }
      const r = (o) => {
        this.handleInputChange(
          t,
          o.target,
          n
        );
      };
      if (n.type === "checkbox") {
        if (s instanceof HTMLButtonElement || s.getAttribute("role") === "checkbox") {
          s.addEventListener("click", () => {
            setTimeout(() => {
              this.handleInputChange(t, s, n);
            }, 0);
          });
          const o = new MutationObserver(() => {
            this.handleInputChange(t, s, n);
          });
          o.observe(s, {
            attributes: !0,
            attributeFilter: ["aria-checked", "data-state"]
          }), s._eiObserver = o;
        } else
          s.addEventListener("change", r);
        this.handleInputChange(t, s, n);
      } else
        s.addEventListener("blur", r), s.addEventListener("change", r);
      this.inputListeners.push({ element: s, fieldName: t, handler: r });
    });
  }
  setupButtonListeners() {
    if (!this.campaign) return;
    const { input_mapping: e } = this.campaign;
    Object.keys(e).forEach((t) => {
      const n = e[t];
      if (n.type !== "button" || n.mode !== "toggle") return;
      const s = this.getElementBySelector(
        n.selector_type,
        n.selector_value
      );
      if (!s) {
        console.warn(
          `Could not find button element for field "${t}" with selector type "${n.selector_type}" and value "${n.selector_value}"`
        );
        return;
      }
      const r = (o) => {
        o.preventDefault(), this.handleButtonToggle(t, n.default_value);
      };
      s.addEventListener("click", r), this.buttonListeners.push({ element: s, fieldName: t, handler: r });
    });
  }
  setupSubmitListener() {
    if (!this.campaign) return;
    const { button_mapping: e } = this.campaign, t = this.getElementBySelector(
      e.selector_type,
      e.selector_value
    );
    if (!t) {
      console.warn(
        `Could not find submit button with selector type "${e.selector_type}" and value "${e.selector_value}"`
      );
      return;
    }
    const n = (s) => {
      this.handleSubmit(s);
    };
    t.addEventListener("click", n), this.submitListener = { element: t, handler: n };
  }
  getElementBySelector(e, t) {
    const n = t.replace(/\\\\/g, "\\");
    switch (e) {
      case "name":
        return document.querySelector(
          `[name="${n}"]`
        );
      case "id":
        return document.getElementById(n);
      case "querySelector":
        try {
          return document.querySelector(n);
        } catch (s) {
          return console.warn(
            `Invalid querySelector: ${n}`,
            s
          ), null;
        }
      case "class":
        return document.querySelector(
          `.${n}`
        );
      default:
        return e.startsWith("data-") ? document.querySelector(
          `[${e}="${n}"]`
        ) : document.querySelector(
          `[${e}="${n}"]`
        );
    }
  }
  isCheckboxChecked(e) {
    if (e instanceof HTMLInputElement && e.type === "checkbox")
      return e.checked;
    if (e.getAttribute("role") === "checkbox") {
      const t = e.getAttribute("aria-checked"), n = e.getAttribute("data-state");
      if (t === "true")
        return !0;
      if (t === "false")
        return !1;
      if (n === "checked")
        return !0;
      if (n === "unchecked")
        return !1;
    }
    return !1;
  }
  getCheckboxValue(e) {
    return e instanceof HTMLInputElement && e.type === "checkbox" ? e.value || "on" : e.getAttribute("value") || "on";
  }
  handleInputChange(e, t, n) {
    var s;
    if ((n == null ? void 0 : n.type) === "checkbox") {
      const r = n.true_value || "on", o = this.isCheckboxChecked(t), a = this.getCheckboxValue(t);
      o && a === r ? this.formData[e] = !0 : this.formData[e] = !1;
      return;
    }
    t instanceof HTMLInputElement ? this.formData[e] = t.value : t instanceof HTMLSelectElement ? this.formData[e] = t.value : t instanceof HTMLTextAreaElement ? this.formData[e] = t.value : this.formData[e] = t.getAttribute("value") || ((s = t.textContent) == null ? void 0 : s.trim()) || "";
  }
  handleButtonToggle(e, t) {
    const n = this.formData[e] ?? t ?? !1;
    this.formData[e] = !n;
  }
  collectFormData() {
    var t;
    const e = {
      ...((t = this.campaign) == null ? void 0 : t.additional_properties) || {}
    };
    return Object.assign(e, this.formData), this.campaign && (e.ainternal_pipeline_campaign_id = this.campaign.id), e;
  }
  async handleSubmit(e) {
    e.cancelable && e.preventDefault();
    try {
      const t = this.collectFormData();
      t.ainternal_run_pipeline === !0 && (await this.supabaseService.runOrganizationPipeline(
        t
      ) || console.error("Failed to execute organization pipeline"));
    } catch (t) {
      console.error("Error handling submit:", t);
    }
  }
  destroy() {
    this.inputListeners.forEach(({ element: e, handler: t }) => {
      e.removeEventListener("blur", t), e.removeEventListener("change", t), e.removeEventListener("click", t), e._eiObserver && (e._eiObserver.disconnect(), delete e._eiObserver);
    }), this.inputListeners = [], this.buttonListeners.forEach(({ element: e, handler: t }) => {
      e.removeEventListener("click", t);
    }), this.buttonListeners = [], this.submitListener && (this.submitListener.element.removeEventListener(
      "click",
      this.submitListener.handler
    ), this.submitListener = void 0), this.isInitialized = !1, this.formData = {}, this.campaign = void 0;
  }
  getFormData() {
    return { ...this.formData };
  }
}
class wc {
  constructor(e) {
    // @ts-ignore
    h(this, "options");
    h(this, "isInitialized", !1);
    h(this, "currentPage", "");
    h(this, "currentVisitStartTime", 0);
    /** Start of the current foreground segment; 0 while paused. */
    h(this, "segmentStart", 0);
    h(this, "data", { visits: [] });
    h(this, "storageKey", "ei_enhanced_insights");
    h(this, "popstateHandler");
    // private pushstateHandler?: () => void;
    // private replacestateHandler?: () => void;
    h(this, "beforeunloadHandler");
    h(this, "visibilityChangeHandler");
    h(this, "originalPushState");
    h(this, "originalReplaceState");
    this.options = e;
  }
  async initialize() {
    if (this.isInitialized)
      return !0;
    try {
      return this.loadDataFromStorage(), this.trackPageEntry(), this.setupNavigationListeners(), this.setupExitTracking(), this.isInitialized = !0, !0;
    } catch (e) {
      return console.error(
        "Failed to initialize enhanced insights tool:",
        e
      ), !1;
    }
  }
  /**
   * The visit currently being recorded. Looked up by identity rather than
   * held as a reference because getData()/getVisits() reload `this.data`
   * from storage and would orphan a stored reference. Deliberately does NOT
   * filter on `!leftAt`: a paused visit has one, and skipping it was what
   * dropped every second after the first tab switch.
   */
  currentVisitRef() {
    if (!(!this.currentPage || this.currentVisitStartTime === 0))
      return this.data.visits.find(
        (e) => e.page === this.currentPage && e.enteredAt === this.currentVisitStartTime
      );
  }
  trackPageEntry() {
    if (typeof window > "u")
      return;
    const e = window.location.pathname;
    this.currentPage && this.currentVisitStartTime > 0 && this.trackPageExit(), this.currentPage = e, this.currentVisitStartTime = Date.now(), this.segmentStart = this.currentVisitStartTime;
    const t = {
      page: e,
      enteredAt: this.currentVisitStartTime,
      activeMs: 0
    };
    this.data.visits.push(t), this.saveDataToStorage();
  }
  /** Bank the foreground segment so far; the visit can still be resumed. */
  pauseCurrentVisit() {
    if (this.segmentStart === 0) return;
    const e = this.currentVisitRef(), t = Date.now();
    e && (e.activeMs = (e.activeMs ?? 0) + Math.max(0, t - this.segmentStart), e.leftAt = t, this.saveDataToStorage()), this.segmentStart = 0;
  }
  /** Start a new foreground segment after the tab became visible again. */
  resumeCurrentVisit() {
    this.segmentStart !== 0 || this.currentVisitStartTime === 0 || (this.segmentStart = Date.now());
  }
  trackPageExit() {
    this.pauseCurrentVisit(), this.currentPage = "", this.currentVisitStartTime = 0;
  }
  setupNavigationListeners() {
    if (typeof window > "u")
      return;
    this.popstateHandler = () => {
      this.trackPageEntry();
    }, window.addEventListener("popstate", this.popstateHandler), this.originalPushState = history.pushState, this.originalReplaceState = history.replaceState;
    const e = this;
    history.pushState = function(...t) {
      e.trackPageExit();
      const n = e.originalPushState.apply(history, t);
      return setTimeout(() => {
        e.trackPageEntry();
      }, 0), n;
    }, history.replaceState = function(...t) {
      e.trackPageExit();
      const n = e.originalReplaceState.apply(history, t);
      return setTimeout(() => {
        e.trackPageEntry();
      }, 0), n;
    };
  }
  setupExitTracking() {
    typeof window > "u" || (this.beforeunloadHandler = () => {
      this.trackPageExit();
    }, window.addEventListener("beforeunload", this.beforeunloadHandler), this.visibilityChangeHandler = () => {
      document.visibilityState === "hidden" ? this.pauseCurrentVisit() : document.visibilityState === "visible" && (window.location.pathname !== this.currentPage ? this.trackPageEntry() : this.resumeCurrentVisit());
    }, document.addEventListener(
      "visibilitychange",
      this.visibilityChangeHandler
    ));
  }
  loadDataFromStorage() {
    if (!(typeof window > "u" || !window.localStorage))
      try {
        const e = localStorage.getItem(this.storageKey);
        e ? (this.data = JSON.parse(e), Array.isArray(this.data.visits) || (this.data.visits = [])) : this.data = { visits: [] };
      } catch (e) {
        console.warn(
          "Failed to load enhanced insights data from localStorage:",
          e
        ), this.data = { visits: [] };
      }
  }
  saveDataToStorage() {
    if (!(typeof window > "u" || !window.localStorage)) {
      try {
        localStorage.setItem(this.storageKey, JSON.stringify(this.data));
      } catch (e) {
        console.warn(
          "Failed to save enhanced insights data to localStorage:",
          e
        );
      }
      ba();
    }
  }
  getData() {
    return this.loadDataFromStorage(), { ...this.data };
  }
  getVisits() {
    return this.loadDataFromStorage(), [...this.data.visits];
  }
  clearData() {
    this.data = { visits: [] };
    try {
      typeof window < "u" && window.localStorage && localStorage.removeItem(this.storageKey);
    } catch {
    }
  }
  destroy() {
    this.trackPageExit(), typeof window < "u" && (this.popstateHandler && window.removeEventListener("popstate", this.popstateHandler), this.beforeunloadHandler && window.removeEventListener(
      "beforeunload",
      this.beforeunloadHandler
    ), this.visibilityChangeHandler && document.removeEventListener(
      "visibilitychange",
      this.visibilityChangeHandler
    ), this.originalPushState && (history.pushState = this.originalPushState), this.originalReplaceState && (history.replaceState = this.originalReplaceState)), this.isInitialized = !1, this.currentPage = "", this.currentVisitStartTime = 0;
  }
}
const Ce = class Ce {
  constructor(e) {
    h(this, "supabaseService");
    h(this, "isInitialized", !1);
    this.supabaseService = new Te(
      e.supabaseUrl,
      e.supabaseAnonKey
    );
  }
  async initialize() {
    return this.isInitialized || (this.isInitialized = !0, this.trackShortlinkOpen()), !0;
  }
  /**
   * Read the `?s=` parameter and, if it is present and not already tracked
   * in this browser session, record an `opened_link` event for it.
   */
  async trackShortlinkOpen() {
    if (typeof window > "u")
      return;
    const e = this.getSubscriberShortId();
    if (e && !this.getTrackedShortIds().includes(e))
      try {
        await this.supabaseService.createAssistantEvent({
          id_short_encoded: e,
          type: "funnel_subscriber"
        }) && this.markShortIdTracked(e);
      } catch (t) {
        console.error("Failed to track shortlink open:", t);
      }
  }
  /** Get the encoded funnel-subscriber id from the current URL, if any. */
  getSubscriberShortId() {
    try {
      const e = new URLSearchParams(window.location.search).get(
        Ce.URL_PARAM
      );
      return e && e.trim() ? e.trim() : null;
    } catch {
      return null;
    }
  }
  /** Read the list of short ids already tracked this session. */
  getTrackedShortIds() {
    if (typeof window > "u" || !window.sessionStorage)
      return [];
    try {
      const e = sessionStorage.getItem(
        Ce.STORAGE_KEY
      );
      if (!e)
        return [];
      const t = JSON.parse(e);
      return Array.isArray(t) ? t : [];
    } catch {
      return [];
    }
  }
  /** Append a short id to the set of ids tracked this session. */
  markShortIdTracked(e) {
    if (!(typeof window > "u" || !window.sessionStorage))
      try {
        const t = this.getTrackedShortIds();
        if (t.includes(e))
          return;
        sessionStorage.setItem(
          Ce.STORAGE_KEY,
          JSON.stringify([...t, e])
        );
      } catch (t) {
        console.warn("Failed to persist tracked shortlink id:", t);
      }
  }
  destroy() {
    this.isInitialized = !1;
  }
};
/** URL query parameter carrying the encoded funnel-subscriber id. */
h(Ce, "URL_PARAM", "s"), /** sessionStorage key holding the short ids already tracked this session. */
h(Ce, "STORAGE_KEY", "ei_tracked_subscriber_ids");
let _n = Ce;
const pe = class pe {
  constructor() {
    h(this, "overlay");
    h(this, "banners", []);
  }
  showLoading(e, t, n) {
    if (typeof document > "u" || this.overlay)
      return;
    this.ensureStyle();
    const s = document.createElement("div");
    s.setAttribute("data-ei-restore-overlay", ""), s.setAttribute("role", "dialog"), s.setAttribute("aria-modal", "true"), s.setAttribute("aria-busy", "true"), s.style.cssText = [
      "position:fixed",
      "inset:0",
      `z-index:${pe.Z_INDEX}`,
      "display:flex",
      "flex-direction:column",
      "align-items:center",
      "justify-content:center",
      "gap:16px",
      "padding:24px",
      "box-sizing:border-box",
      "background:rgba(255,255,255,0.94)",
      "font-family:inherit",
      "color:#1a1a1a",
      "text-align:center"
    ].join(";");
    const r = document.createElement("div");
    r.setAttribute("aria-hidden", "true"), r.style.cssText = "width:40px;height:40px;border-radius:50%;border:4px solid rgba(0,0,0,0.12);border-top-color:currentColor;animation:ei-restore-spin 0.9s linear infinite";
    const o = document.createElement("p");
    o.setAttribute("data-ei-restore-text", ""), o.setAttribute("role", "status"), o.style.cssText = "margin:0;font-size:16px;line-height:1.4;max-width:420px", o.textContent = e;
    const a = this.closeButton(t, n);
    a.style.position = "absolute", a.style.top = "8px", a.style.right = "8px", s.append(r, o, a), document.body.appendChild(s), this.overlay = s;
  }
  hideLoading() {
    var e;
    (e = this.overlay) == null || e.remove(), this.overlay = void 0;
  }
  isLoadingVisible() {
    var e;
    return !!((e = this.overlay) != null && e.isConnected);
  }
  showBanner(e, t) {
    if (typeof document > "u")
      return;
    const n = document.createElement("div");
    n.setAttribute("data-ei-restore-banner", ""), n.setAttribute("role", "alert"), n.style.cssText = [
      "position:fixed",
      `top:${12 + this.banners.length * 8}px`,
      "left:50%",
      "transform:translateX(-50%)",
      `z-index:${pe.Z_INDEX}`,
      "width:calc(100% - 24px)",
      "max-width:560px",
      "box-sizing:border-box",
      "display:flex",
      "align-items:flex-start",
      "gap:12px",
      "padding:14px 16px",
      "border-radius:8px",
      "background:#ffffff",
      "color:#1a1a1a",
      "box-shadow:0 4px 18px rgba(0,0,0,0.18)",
      "font-family:inherit",
      "font-size:15px",
      "line-height:1.4"
    ].join(";");
    const s = document.createElement("p");
    s.style.cssText = "margin:0;flex:1", s.textContent = e;
    const r = this.closeButton(t, () => {
      n.remove(), this.banners = this.banners.filter((o) => o !== n);
    });
    n.append(s, r), document.body.appendChild(n), this.banners.push(n);
  }
  destroy() {
    this.hideLoading(), this.banners.forEach((e) => e.remove()), this.banners = [];
  }
  closeButton(e, t) {
    const n = document.createElement("button");
    return n.type = "button", n.setAttribute("data-ei-restore-close", ""), n.setAttribute("aria-label", e), n.textContent = "×", n.style.cssText = "min-width:44px;min-height:44px;border:0;background:transparent;color:inherit;font-size:24px;line-height:1;cursor:pointer", n.addEventListener("click", t), n;
  }
  ensureStyle() {
    if (document.getElementById(pe.STYLE_ID))
      return;
    const e = document.createElement("style");
    e.id = pe.STYLE_ID, e.textContent = "@keyframes ei-restore-spin{to{transform:rotate(360deg)}}", document.head.appendChild(e);
  }
};
h(pe, "STYLE_ID", "ei-restore-style"), h(pe, "Z_INDEX", "2147483646");
let Sn = pe;
const Y = class Y {
  static get(e) {
    const t = Y.locale();
    return Y.TEXT[t][e];
  }
  static forNotice(e) {
    const t = (s) => Y.formatMoney(s ?? 0, e.currency), n = {
      oldPrice: t(e.oldPrice),
      newPrice: t(e.newPrice),
      savings: t(e.savings),
      promoCode: e.promoCode ?? ""
    };
    return Y.get(e.kind).replace(
      /\{(\w+)\}/g,
      (s, r) => n[r] ?? s
    );
  }
  static locale() {
    const e = jt.getUserLocale(), t = Y.LOCALE_ALIASES[e] ?? e;
    return Y.TEXT[t] ? t : "en";
  }
  static formatMoney(e, t) {
    const n = Y.locale();
    if (t)
      try {
        return new Intl.NumberFormat(n, {
          style: "currency",
          currency: t,
          maximumFractionDigits: 0
        }).format(e);
      } catch {
      }
    const s = new Intl.NumberFormat(n, {
      maximumFractionDigits: 0
    }).format(e);
    return t ? `${s} ${t}` : s;
  }
};
h(Y, "TEXT", {
  en: {
    restoring: "Restoring your booking…",
    close: "Close",
    priceChanged: "We restored your booking. The price has changed from {oldPrice} to {newPrice} since you last visited.",
    promoApplied: "Your code {promoCode} has been applied. You save {savings}.",
    unavailable: "Unfortunately, the room you selected is no longer available for your dates. Please choose another room or other dates.",
    failed: "We could not restore your booking. Please search again to continue."
  },
  nb: {
    restoring: "Gjenoppretter bestillingen din…",
    close: "Lukk",
    priceChanged: "Vi har gjenopprettet bestillingen din. Prisen er endret fra {oldPrice} til {newPrice} siden sist.",
    promoApplied: "Koden {promoCode} er lagt til. Du sparer {savings}.",
    unavailable: "Dessverre er rommet du valgte ikke lenger tilgjengelig for datoene dine. Velg et annet rom eller andre datoer.",
    failed: "Vi klarte ikke å gjenopprette bestillingen din. Søk på nytt for å fortsette."
  },
  sv: {
    restoring: "Återställer din bokning…",
    close: "Stäng",
    priceChanged: "Vi har återställt din bokning. Priset har ändrats från {oldPrice} till {newPrice} sedan sist.",
    promoApplied: "Koden {promoCode} har lagts till. Du sparar {savings}.",
    unavailable: "Tyvärr är rummet du valde inte längre tillgängligt för dina datum. Välj ett annat rum eller andra datum.",
    failed: "Vi kunde inte återställa din bokning. Sök igen för att fortsätta."
  },
  da: {
    restoring: "Gendanner din booking…",
    close: "Luk",
    priceChanged: "Vi har gendannet din booking. Prisen er ændret fra {oldPrice} til {newPrice} siden sidst.",
    promoApplied: "Koden {promoCode} er tilføjet. Du sparer {savings}.",
    unavailable: "Desværre er det valgte værelse ikke længere ledigt på dine datoer. Vælg et andet værelse eller andre datoer.",
    failed: "Vi kunne ikke gendanne din booking. Søg igen for at fortsætte."
  },
  de: {
    restoring: "Ihre Buchung wird wiederhergestellt…",
    close: "Schließen",
    priceChanged: "Wir haben Ihre Buchung wiederhergestellt. Der Preis hat sich seit Ihrem letzten Besuch von {oldPrice} auf {newPrice} geändert.",
    promoApplied: "Ihr Code {promoCode} wurde angewendet. Sie sparen {savings}.",
    unavailable: "Leider ist das gewählte Zimmer für Ihre Daten nicht mehr verfügbar. Bitte wählen Sie ein anderes Zimmer oder andere Daten.",
    failed: "Ihre Buchung konnte nicht wiederhergestellt werden. Bitte suchen Sie erneut."
  }
}), h(Y, "LOCALE_ALIASES", {
  no: "nb",
  nn: "nb"
});
let de = Y;
const P = class P {
  constructor(e) {
    h(this, "options");
    h(this, "supabaseService");
    h(this, "overlay", new Sn());
    h(this, "controller");
    h(this, "isInitialized", !1);
    h(this, "lastOutcome");
    h(this, "prefill", new H());
    this.options = e, this.supabaseService = new Te(
      e.supabaseUrl,
      e.supabaseAnonKey
    );
  }
  async initialize() {
    if (this.isInitialized || (this.isInitialized = !0, typeof window > "u"))
      return !0;
    this.showPendingNotices(), this.fillPendingContact();
    const e = this.getShortId();
    if (!e || this.getAttemptedIds().includes(e))
      return !0;
    const t = await this.getRestoreChannelId();
    if (!t)
      return !0;
    this.markAttempted(e);
    const n = await this.run(e, t);
    return this.lastOutcome = n, this.supabaseService.createAssistantEvent({
      id_short_encoded: e,
      type: "cart_restore",
      outcome: n
    }), !0;
  }
  getLastOutcome() {
    return this.lastOutcome;
  }
  destroy() {
    var e;
    (e = this.controller) == null || e.abort(), this.controller = void 0, this.prefill.destroy(), this.overlay.destroy(), this.isInitialized = !1;
  }
  /** Full navigation, so BookVisit's app boots with the new basket. */
  navigate(e) {
    window.location.assign(e);
  }
  async getRestoreChannelId() {
    var n, s;
    if (((n = this.options.features) == null ? void 0 : n.cartRestore) !== !0)
      return null;
    const e = await this.supabaseService.getCheckoutCampaign(
      this.options.checkoutCampaignId
    ), t = (s = e == null ? void 0 : e.config) == null ? void 0 : s.bookvisit;
    return (e == null ? void 0 : e.type) !== "bookvisit" || (t == null ? void 0 : t.restore) !== !0 ? null : t.channel_id || null;
  }
  /**
   * Run the restore under one master timer. On expiry, or when the visitor
   * closes the overlay, every request is aborted and the overlay removed.
   */
  async run(e, t) {
    const n = new AbortController();
    this.controller = n;
    const s = { current: "spec" };
    let r = !1, o = !1;
    const a = () => this.overlay.showLoading(
      de.get("restoring"),
      de.get("close"),
      () => n.abort()
    ), c = setTimeout(() => {
      r = !0, n.abort(), this.overlay.hideLoading();
    }, P.TIMEOUT_MS);
    let l = [];
    try {
      const u = await this.restore(
        e,
        t,
        n.signal,
        s,
        a
      );
      return l = u.notices, u.continueTo && (this.storePendingNotices(l), this.storePendingContact(u.contact), l = [], o = !0, this.navigate(u.continueTo)), u.outcome;
    } catch (u) {
      const d = s.current === "spec" ? [] : [{ kind: "failed" }];
      return n.signal.aborted ? r ? (l = d, s.current === "token" ? "no_token" : "timeout") : "cancelled" : (console.error("Cart restore failed:", u), l = d, "failed");
    } finally {
      o || (clearTimeout(c), this.overlay.hideLoading()), l.forEach(
        (u) => this.overlay.showBanner(
          de.forNotice(u),
          de.get("close")
        )
      ), this.controller === n && (this.controller = void 0);
    }
  }
  async restore(e, t, n, s, r) {
    var v;
    const o = {
      outcome: "failed",
      notices: [{ kind: "failed" }]
    };
    s.current = "spec";
    const a = await this.abortable(
      this.supabaseService.getCartRestore(
        e,
        this.getRestoreToken(),
        this.options.organizationId,
        this.options.checkoutCampaignId
      ),
      n
    ), c = a ? this.getRestorableRooms(a) : null;
    if (!a || !c)
      return { outcome: "invalid_link", notices: [] };
    if (r(), c.some((m) => m.startDate < this.today()))
      return { outcome: "unavailable", notices: [{ kind: "unavailable" }] };
    const l = new it(t);
    if (s.current = "token", !await this.abortable(l.waitForToken(n), n))
      return { ...o, outcome: "no_token" };
    s.current = "basket";
    const d = await this.abortable(l.getBasket(n), n);
    if (!d)
      return o;
    if (it.basketHasRooms(d))
      return { outcome: "basket_exists", notices: [] };
    a.session_id && qe.saveSessionIdToStorage(
      a.session_id,
      "restore"
    ), s.current = "search";
    const f = ((v = a.promo_code) == null ? void 0 : v.trim()) || void 0, p = [];
    for (const m of this.groupByStay(c)) {
      const S = {
        startDate: m[0].startDate,
        endDate: m[0].endDate,
        roomConfigs: m.map((A) => this.toRoomConfig(A))
      }, [k, y] = await this.abortable(
        Promise.all([
          l.search(S, n),
          f ? l.search({ ...S, promoCode: f }, n) : Promise.resolve(null)
        ]),
        n
      );
      if (!k)
        return o;
      const _ = this.matchRooms(m, k, y);
      if (!_)
        return { outcome: "unavailable", notices: [{ kind: "unavailable" }] };
      p.push(..._);
    }
    s.current = "add";
    for (const [m, S] of p.entries())
      if (!await this.abortable(
        l.addRoom(S.hitKey, S.resultId, m > 0, n),
        n
      ))
        return o;
    const g = this.buildNotices(p, f);
    return {
      outcome: g.some((m) => m.kind === "priceChanged") ? "restored_price_changed" : "restored",
      notices: g,
      continueTo: this.continueUrl(),
      contact: H.clean(a.email, a.phone, a.phone_country_code) ?? void 0
    };
  }
  /**
   * The rooms of a stored cart, or null when any of them cannot be
   * searched again. Add-ons are not restored.
   */
  getRestorableRooms(e) {
    const t = e.products.filter((s) => (s == null ? void 0 : s.type) === "room");
    return t.length === 0 ? null : t.every(
      (s) => {
        var r;
        return typeof s.id == "string" && s.id.length > 0 && P.DATE_PATTERN.test(s.startDate ?? "") && P.DATE_PATTERN.test(s.endDate ?? "") && s.endDate > s.startDate && Number.isInteger((r = s.roomConfig) == null ? void 0 : r.adults) && s.roomConfig.adults > 0;
      }
    ) ? t : null;
  }
  groupByStay(e) {
    const t = /* @__PURE__ */ new Map();
    for (const n of e) {
      const s = `${n.startDate}|${n.endDate}`;
      t.set(s, [...t.get(s) ?? [], n]);
    }
    return Array.from(t.values());
  }
  /** search-v1 takes `childAges: []`, never null, and no other fields. */
  toRoomConfig(e) {
    var n, s;
    const t = (n = e.roomConfig) == null ? void 0 : n.childAges;
    return {
      adults: ((s = e.roomConfig) == null ? void 0 : s.adults) ?? 1,
      childAges: Array.isArray(t) ? t.filter((r) => Number.isInteger(r)) : []
    };
  }
  /**
   * Find each room's rate in the search results: same room and rate plan
   * (by id, or by name for carts saved before rate plan ids were stored).
   * Null when any room has no match; a different rate is never picked.
   */
  matchRooms(e, t, n) {
    const s = /* @__PURE__ */ new Set(), r = /* @__PURE__ */ new Set(), o = [];
    for (const a of e) {
      const c = this.findHit(t.hits, a, s);
      if (!c)
        return null;
      s.add(c.hitKey);
      const l = n ? this.findHit(n.hits, a, r) : null;
      l && r.add(l.hitKey), o.push({
        room: a,
        hitKey: (l == null ? void 0 : l.hitKey) ?? c.hitKey,
        resultId: l && n ? n.resultId : t.resultId,
        plainPrice: c.price,
        promoPrice: (l == null ? void 0 : l.price) ?? null,
        currency: c.currency ?? (l == null ? void 0 : l.currency) ?? null
      });
    }
    return o;
  }
  /**
   * Each searched room config gets its own hitKey per rate, in no
   * particular order, so hits are matched to rooms on their guests.
   */
  findHit(e, t, n) {
    var o;
    const s = (o = t.ratePlan) == null ? void 0 : o.trim().toLowerCase(), r = this.toRoomConfig(t);
    return e.find((a) => {
      var c;
      return n.has(a.hitKey) || a.roomId !== t.id || a.roomConfig && !this.sameGuests(a.roomConfig, r) ? !1 : t.ratePlanId ? a.ratePlanId === t.ratePlanId : !!s && ((c = a.ratePlanName) == null ? void 0 : c.trim().toLowerCase()) === s;
    }) ?? null;
  }
  sameGuests(e, t) {
    const n = (s) => [...s.childAges].sort((r, o) => r - o).join(",");
    return e.adults === t.adults && n(e) === n(t);
  }
  buildNotices(e, t) {
    var r;
    const n = [], s = ((r = e.find((o) => o.currency)) == null ? void 0 : r.currency) ?? null;
    if (e.every((o) => o.plainPrice !== null)) {
      const o = e.reduce(
        (c, l) => c + Math.round(l.room.price),
        0
      ), a = e.reduce(
        (c, l) => c + l.plainPrice,
        0
      );
      o !== a && n.push({ kind: "priceChanged", oldPrice: o, newPrice: a, currency: s });
    }
    if (t) {
      const o = e.reduce(
        (a, c) => c.plainPrice !== null && c.promoPrice !== null && c.promoPrice < c.plainPrice ? a + (c.plainPrice - c.promoPrice) : a,
        0
      );
      o > 0 && n.push({ kind: "promoApplied", promoCode: t, savings: o, currency: s });
    }
    return n;
  }
  /**
   * Checkout page on this site, keeping the language prefix (`/no/…`) and
   * every query param except `s` and `rt`.
   */
  continueUrl() {
    var s;
    const e = new URLSearchParams(window.location.search);
    e.delete(P.URL_PARAM), e.delete(P.TOKEN_PARAM);
    const t = e.toString();
    return `${((s = P.LANGUAGE_PREFIX.exec(window.location.pathname)) == null ? void 0 : s[0]) ?? ""}${P.CONTINUE_PATH}${t ? `?${t}` : ""}`;
  }
  abortable(e, t) {
    return new Promise((n, s) => {
      if (t.aborted) {
        s(new Error("Cart restore aborted"));
        return;
      }
      const r = () => s(new Error("Cart restore aborted"));
      t.addEventListener("abort", r, { once: !0 }), e.then(n, s).finally(
        () => t.removeEventListener("abort", r)
      );
    });
  }
  today() {
    const e = /* @__PURE__ */ new Date(), t = (n) => String(n).padStart(2, "0");
    return `${e.getFullYear()}-${t(e.getMonth() + 1)}-${t(e.getDate())}`;
  }
  getShortId() {
    try {
      const e = new URLSearchParams(window.location.search).get(
        P.URL_PARAM
      );
      return e && e.trim() ? e.trim() : null;
    } catch {
      return null;
    }
  }
  getRestoreToken() {
    var e;
    try {
      const t = (e = new URLSearchParams(window.location.search).get(P.TOKEN_PARAM)) == null ? void 0 : e.trim();
      return t && P.TOKEN_PATTERN.test(t) ? t : null;
    } catch {
      return null;
    }
  }
  getAttemptedIds() {
    try {
      const e = JSON.parse(
        sessionStorage.getItem(P.ATTEMPTED_KEY) ?? "[]"
      );
      return Array.isArray(e) ? e : [];
    } catch {
      return [];
    }
  }
  markAttempted(e) {
    try {
      sessionStorage.setItem(
        P.ATTEMPTED_KEY,
        JSON.stringify([...this.getAttemptedIds(), e])
      );
    } catch (t) {
      console.warn("Failed to persist cart restore attempt:", t);
    }
  }
  /** Notices for the page we navigate to, shown once it loads. */
  storePendingNotices(e) {
    if (e.length !== 0)
      try {
        sessionStorage.setItem(
          P.NOTICES_KEY,
          JSON.stringify(e)
        );
      } catch (t) {
        console.warn("Failed to persist cart restore notices:", t);
      }
  }
  storePendingContact(e) {
    if (e)
      try {
        sessionStorage.setItem(P.CONTACT_KEY, JSON.stringify(e));
      } catch (t) {
        console.warn("Failed to persist cart restore contact:", t);
      }
  }
  /** Fill the contact saved by a restore into the checkout form. */
  fillPendingContact() {
    let e = null;
    try {
      e = sessionStorage.getItem(P.CONTACT_KEY), sessionStorage.removeItem(P.CONTACT_KEY);
    } catch {
      return;
    }
    let t = null;
    try {
      t = e ? JSON.parse(e) : null;
    } catch {
      return;
    }
    const n = t ? H.clean(t.email, t.phone, t.phoneCountryCode) : null;
    n && (qe.rememberContact(n), this.prefill.fill(n));
  }
  showPendingNotices() {
    let e = [];
    try {
      const t = sessionStorage.getItem(P.NOTICES_KEY);
      sessionStorage.removeItem(P.NOTICES_KEY);
      const n = t ? JSON.parse(t) : [];
      e = Array.isArray(n) ? n : [];
    } catch {
      return;
    }
    e.forEach(
      (t) => this.overlay.showBanner(
        de.forNotice(t),
        de.get("close")
      )
    );
  }
};
h(P, "URL_PARAM", "s"), /** Secret per-link token; without it only the rooms come back. */
h(P, "TOKEN_PARAM", "rt"), h(P, "TOKEN_PATTERN", /^[0-9a-f-]{36}$/i), h(P, "ATTEMPTED_KEY", "ei_cart_restore_attempted_ids"), h(P, "NOTICES_KEY", "ei_cart_restore_notices"), h(P, "CONTACT_KEY", "ei_cart_restore_contact"), h(P, "TIMEOUT_MS", 8e3), h(P, "CONTINUE_PATH", "/checkout"), h(P, "DATE_PATTERN", /^\d{4}-\d{2}-\d{2}$/), h(P, "LANGUAGE_PREFIX", /^\/[a-z]{2}(?=\/)/);
let kn = P;
class _c {
  constructor(e) {
    h(this, "options");
    h(this, "tools", /* @__PURE__ */ new Map());
    h(this, "_isInitialized", !1);
    this.options = e;
  }
  async initialize() {
    var e, t, n, s, r, o;
    if (this._isInitialized)
      return !0;
    try {
      Fa({
        cookieDomain: this.options.cookieDomain,
        requireConsent: this.options.requireConsent,
        shareInsightsAcrossSubdomains: this.options.shareInsightsAcrossSubdomains
      }), uc({
        enabled: !!((e = this.options.features) != null && e.abandonedCart) && ((t = this.options.features) == null ? void 0 : t.stayCapture) !== !1
      });
      const a = new _n(this.options);
      if (await a.initialize(), this.tools.set("linkTracking", a), (n = this.options.features) != null && n.cartRestore) {
        const c = new kn(this.options);
        await c.initialize(), this.tools.set("cartRestore", c);
      }
      if ((s = this.options.features) != null && s.abandonedCart) {
        const c = new qe(this.options);
        await c.initialize(), this.tools.set("abandonedCart", c);
      }
      if (ee.isRequested(this.options)) {
        const c = new ee(this.options);
        await c.initialize(), this.tools.set("searchEmail", c);
      }
      if ((r = this.options.features) != null && r.organizationPipeline) {
        const c = new bc(
          this.options
        );
        await c.initialize(), this.tools.set(
          "organizationPipeline",
          c
        );
      }
      if ((o = this.options.features) != null && o.enhancedInsights) {
        const c = async () => {
          if (this.tools.has("enhancedInsights")) return;
          const l = new wc(
            this.options
          );
          await l.initialize(), this.tools.set("enhancedInsights", l);
        };
        We() && await c(), this.options.requireConsent !== !1 && Ln((l) => {
          if (l)
            c();
          else {
            const u = this.tools.get("enhancedInsights");
            u && (u.destroy(), u.clearData(), this.tools.delete("enhancedInsights"));
          }
        });
      }
      return this._isInitialized = !0, !0;
    } catch {
      return !1;
    }
  }
  // Public API methods
  getAbandonedCartTool() {
    return this.tools.get("abandonedCart");
  }
  getOrganizationPipelineTool() {
    return this.tools.get("organizationPipeline");
  }
  getEnhancedInsightsTool() {
    return this.tools.get("enhancedInsights");
  }
  getLinkTrackingTool() {
    return this.tools.get("linkTracking");
  }
  getCartRestoreTool() {
    return this.tools.get("cartRestore");
  }
  getSearchEmailTool() {
    return this.tools.get("searchEmail");
  }
  /**
   * Grant or revoke analytics-persistence consent. Wire this to the CMP's
   * consent callback (Cookiebot, OneTrust and TCF-compliant CMPs are also
   * auto-detected). Not needed with `requireConsent: false`.
   * Revoking clears the persisted payload and cookie.
   */
  setConsent(e) {
    Dn(e);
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
  setAbandonedCartConsent(e) {
    w.setExternal(e === !0, this.options.checkoutCampaignId);
  }
  destroy() {
    this.tools.forEach((e) => {
      e.destroy && e.destroy();
    }), this.tools.clear(), this._isInitialized = !1;
  }
  isInitialized() {
    return this._isInitialized;
  }
}
typeof window < "u" && (window.EkteIntelligensSDK = _c);
export {
  _c as EkteIntelligensSDK
};
