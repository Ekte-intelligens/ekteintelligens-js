var or = Object.defineProperty;
var ar = (i, e, t) => e in i ? or(i, e, { enumerable: !0, configurable: !0, writable: !0, value: t }) : i[e] = t;
var p = (i, e, t) => ar(i, typeof e != "symbol" ? e + "" : e, t);
const q = class q {
  constructor(e) {
    p(this, "inputMapping");
    p(this, "content", {});
    p(this, "sessionId");
    p(this, "hasEmailOrPhone", !1);
    p(this, "onContentUpdate");
    p(this, "contactSource", null);
    // One stable reference: `.bind(this)` returns a new function on every
    // call, so removeEventListener(this.handleInputBlur.bind(this)) never
    // removed anything and a stop/start cycle stacked duplicate listeners.
    // Adding the same reference twice is a no-op, so restarts are safe too.
    p(this, "boundHandleInputBlur", (e) => this.handleInputBlur(e));
    this.inputMapping = this.cleanInputMapping(e);
  }
  cleanInputMapping(e) {
    if (!e) return e;
    const t = { ...e };
    return t.form_selector && (t.form_selector = this.cleanSelector(
      t.form_selector
    )), t.inputs && t.inputs.length > 0 && (t.inputs = t.inputs.map(
      (s) => this.cleanSelector(s)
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
  setField(e, t, s) {
    this.content[e] = t, this.isEmailOrPhone(e, t) && (this.hasEmailOrPhone = !0), !(s != null && s.silent) && this.hasEmailOrPhone && this.onContentUpdate && this.onContentUpdate(this.content, this.sessionId);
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
    const s = (e.getAttribute("autocomplete") || "").toLowerCase();
    return /(^|\s)(email|tel(-[a-z-]+)?)(\s|$)/.test(s) ? !0 : q.CONTACT_NAME.test(e.name || "") || q.CONTACT_NAME.test(e.id || "");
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
    if (q.IGNORED_INPUT_TYPES.has(t)) return !0;
    const s = (e.getAttribute("autocomplete") || "").toLowerCase();
    return /(^|\s)(cc-[a-z-]+|current-password|new-password|one-time-code)(\s|$)/.test(
      s
    ) ? !0 : q.SENSITIVE_NAME.test(e.name || "") || q.SENSITIVE_NAME.test(e.id || "");
  }
  getTargetInputs() {
    const e = (t) => t.filter(
      (s) => !this.isInputExcluded(s) && !this.isSensitiveInput(s) && !s.closest(`[${q.NO_CAPTURE_ATTRIBUTE}]`)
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
    const s = (e.name || "").toLowerCase(), n = (e.id || "").toLowerCase();
    return t.some((o) => {
      const a = o.toLowerCase();
      return s !== "" && a === s || n !== "" && a === n;
    });
  }
  handleInputBlur(e) {
    const t = e.target;
    if (this.isInputExcluded(t) || this.isSensitiveInput(t) || this.isLeftToContactSource(t)) return;
    const s = this.getFieldName(t);
    if ((t.type === "checkbox" || t.type === "radio") && !t.checked) {
      t.type === "checkbox" && s in this.content && (delete this.content[s], this.hasEmailOrPhone && this.onContentUpdate && this.onContentUpdate(this.content, this.sessionId));
      return;
    }
    const n = t.value.trim();
    n && (this.content[s] = n, this.isEmailOrPhone(s, n) && (this.hasEmailOrPhone = !0), this.hasEmailOrPhone && this.onContentUpdate && this.onContentUpdate(this.content, this.sessionId));
  }
  getFieldName(e) {
    var s, n;
    let t = e.name || e.id || e.getAttribute("data-field") || e.type || "unknown";
    if ((s = this.inputMapping) != null && s.field_mappings && this.inputMapping.field_mappings[t])
      t = this.inputMapping.field_mappings[t];
    else if ((n = this.inputMapping) != null && n.field_mappings) {
      const r = e.getAttribute("autocomplete-data");
      r && this.inputMapping.field_mappings[r] && (t = this.inputMapping.field_mappings[r]);
    }
    return t;
  }
  isEmailOrPhone(e, t) {
    const s = e.toLowerCase();
    return s.includes("email") || s.includes("mail") ? this.isValidEmail(t) : s.includes("phone") || s.includes("tel") ? this.isValidPhone(t) : this.isValidEmail(t) || this.isValidPhone(t);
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
p(q, "NO_CAPTURE_ATTRIBUTE", "data-ei-no-capture"), // name/id fragments of e-mail and phone fields.
p(q, "CONTACT_NAME", /e-?mail|epost|phone|telefon|mobil|(^|[^a-z])tel([^a-z]|$)/i), // Input types that never hold contact details worth recovering a cart
// with. `password` is the one that matters: checkouts with a login or
// create-account form had the password uploaded as session content.
p(q, "IGNORED_INPUT_TYPES", /* @__PURE__ */ new Set([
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
p(q, "SENSITIVE_NAME", /passw|passord|pwd|cvc|cvv|card[-_ ]?(number|(num|no)([^a-z]|$))|security[-_ ]?code|kontonummer|account[-_ ]?number|personnummer|f[oø]dselsnummer|(^|[^a-z])(ssn|iban)([^a-z]|$)|(^|[^a-z])cc[-_]?(number|num|csc|exp)/i);
let it = q;
class cr {
  constructor(e) {
    p(this, "productMapping");
    this.productMapping = this.cleanProductMapping(e);
  }
  cleanProductMapping(e) {
    if (!e) return e;
    if (e.fields) {
      const t = { ...e }, s = {};
      for (const [n, r] of Object.entries(
        e.fields
      ))
        s[n] = this.cleanSelector(
          r
        );
      return t.fields = s, t;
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
    const s = Object.values(t), n = this.findCommonParentSelector(s);
    if (n && document.querySelectorAll(n).forEach((o) => {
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
    return e.length === 0 && this.findElementsWithAnySelector(s).forEach((o) => {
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
    const s = t.split(" > ");
    if (s.length > 1) {
      const r = s[0];
      if (e.every(
        (a) => a.startsWith(r)
      ))
        return r;
    }
    const n = [
      "body",
      "main",
      "#content",
      "#main",
      ".main",
      ".content"
    ];
    for (const r of n)
      if (document.querySelectorAll(r).length > 0)
        return r;
    return null;
  }
  extractProductFromFieldsMapping(e, t) {
    try {
      const s = {};
      for (const [n, r] of Object.entries(t)) {
        let o = this.extractValue(e, r);
        if (o === null && r.startsWith("data-")) {
          const a = document.querySelectorAll(
            `[${r}]`
          );
          a.length > 0 && (o = a[0].getAttribute(
            r
          ));
        }
        o !== null && (n.toLowerCase().includes("price") ? s[n] = this.extractPrice(
          e,
          r
        ) : n.toLowerCase().includes("quantity") ? s[n] = this.extractQuantity(
          e,
          r
        ) : s[n] = o);
      }
      return Object.keys(s).length > 0 ? s : null;
    } catch (s) {
      return console.warn(
        "Error extracting product from fields mapping:",
        s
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
    for (const s of t)
      document.querySelectorAll(s).forEach((r) => {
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
    var s, n, r;
    try {
      if (t.startsWith("data-"))
        return e.getAttribute(t) || null;
      if (t.startsWith(">"))
        try {
          const a = e.querySelector(t);
          return a && ((s = a.textContent) == null ? void 0 : s.trim()) || null;
        } catch (a) {
          return console.warn(`Invalid selector: ${t}`, a), null;
        }
      if (t.includes(",")) {
        const a = t.split(",").map((c) => c.trim());
        for (const c of a)
          try {
            const l = e.querySelector(c);
            if (l)
              return ((n = l.textContent) == null ? void 0 : n.trim()) || null;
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
    var n;
    const s = e.querySelector(t);
    return s && ((n = s.textContent) == null ? void 0 : n.trim()) || null;
  }
  extractPrice(e, t) {
    const s = this.extractValue(e, t);
    if (!s) return 0;
    let n = s.replace(/^[A-Z]{3}\s*/i, "");
    if (n = n.replace(/^[€$£¥]\s*/i, ""), n = n.replace(/[^\d.,]/g, ""), n.includes(",")) {
      const o = n.split(",");
      o.length === 2 && o[1].length === 3 ? n = o[0] + o[1] : n = n.replace(",", ".");
    }
    const r = parseFloat(n);
    return isNaN(r) ? 0 : r;
  }
  extractQuantity(e, t) {
    const s = this.extractValue(e, t);
    if (!s) return 1;
    const n = parseInt(s);
    return isNaN(n) ? 1 : n;
  }
  findElementsWithAnySelector(e) {
    const t = /* @__PURE__ */ new Set();
    for (const s of e)
      try {
        document.querySelectorAll(s).forEach((r) => t.add(r));
      } catch (n) {
        console.warn(`Invalid selector: ${s}`, n);
      }
    return Array.from(t);
  }
}
class lr {
  constructor(e) {
    p(this, "totalSelector");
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
      const s = ((e = t.textContent) == null ? void 0 : e.trim()) || "";
      if (!s)
        return console.warn(
          `No text content found for total selector: ${this.totalSelector}`
        ), 0;
      let n = s.replace(/[^\d.,]/g, "");
      const r = n.includes(","), o = n.includes(".");
      if (r && o) {
        const c = n.lastIndexOf(","), l = n.lastIndexOf(".");
        c > l ? n.substring(c + 1).length === 2 ? (n = n.replace(/\./g, ""), n = n.replace(",", ".")) : n = n.replace(/,/g, "") : n = n.replace(/,/g, "");
      } else if (r && !o) {
        const c = n.match(/,/g);
        if ((c ? c.length : 0) > 1)
          n = n.replace(/,/g, "");
        else {
          const u = n.match(/,(\d+)$/);
          u && u[1].length === 3 ? n = n.replace(",", "") : n = n.replace(",", ".");
        }
      } else if (!r && o) {
        const c = n.match(/\./g);
        if ((c ? c.length : 0) > 1)
          n = n.replace(/\./g, "");
        else {
          const u = n.match(/\.(\d+)$/);
          u && u[1].length === 3 && (n = n.replace(".", ""));
        }
      }
      const a = parseFloat(n);
      return isNaN(a) ? (console.warn(`Could not parse total value: ${s}`), 0) : Math.round(a);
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
const ur = (i) => {
  let e;
  return i ? e = i : typeof fetch > "u" ? e = (...t) => Promise.resolve().then(() => Ue).then(({ default: s }) => s(...t)) : e = fetch, (...t) => e(...t);
};
class is extends Error {
  constructor(e, t = "FunctionsError", s) {
    super(e), this.name = t, this.context = s;
  }
}
class dr extends is {
  constructor(e) {
    super("Failed to send a request to the Edge Function", "FunctionsFetchError", e);
  }
}
class xs extends is {
  constructor(e) {
    super("Relay Error invoking the Edge Function", "FunctionsRelayError", e);
  }
}
class Os extends is {
  constructor(e) {
    super("Edge Function returned a non-2xx status code", "FunctionsHttpError", e);
  }
}
var Ut;
(function(i) {
  i.Any = "any", i.ApNortheast1 = "ap-northeast-1", i.ApNortheast2 = "ap-northeast-2", i.ApSouth1 = "ap-south-1", i.ApSoutheast1 = "ap-southeast-1", i.ApSoutheast2 = "ap-southeast-2", i.CaCentral1 = "ca-central-1", i.EuCentral1 = "eu-central-1", i.EuWest1 = "eu-west-1", i.EuWest2 = "eu-west-2", i.EuWest3 = "eu-west-3", i.SaEast1 = "sa-east-1", i.UsEast1 = "us-east-1", i.UsWest1 = "us-west-1", i.UsWest2 = "us-west-2";
})(Ut || (Ut = {}));
var hr = function(i, e, t, s) {
  function n(r) {
    return r instanceof t ? r : new t(function(o) {
      o(r);
    });
  }
  return new (t || (t = Promise))(function(r, o) {
    function a(u) {
      try {
        l(s.next(u));
      } catch (d) {
        o(d);
      }
    }
    function c(u) {
      try {
        l(s.throw(u));
      } catch (d) {
        o(d);
      }
    }
    function l(u) {
      u.done ? r(u.value) : n(u.value).then(a, c);
    }
    l((s = s.apply(i, e || [])).next());
  });
};
class fr {
  constructor(e, { headers: t = {}, customFetch: s, region: n = Ut.Any } = {}) {
    this.url = e, this.headers = t, this.region = n, this.fetch = ur(s);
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
    var s;
    return hr(this, void 0, void 0, function* () {
      try {
        const { headers: n, method: r, body: o } = t;
        let a = {}, { region: c } = t;
        c || (c = this.region);
        const l = new URL(`${this.url}/${e}`);
        c && c !== "any" && (a["x-region"] = c, l.searchParams.set("forceFunctionRegion", c));
        let u;
        o && (n && !Object.prototype.hasOwnProperty.call(n, "Content-Type") || !n) && (typeof Blob < "u" && o instanceof Blob || o instanceof ArrayBuffer ? (a["Content-Type"] = "application/octet-stream", u = o) : typeof o == "string" ? (a["Content-Type"] = "text/plain", u = o) : typeof FormData < "u" && o instanceof FormData ? u = o : (a["Content-Type"] = "application/json", u = JSON.stringify(o)));
        const d = yield this.fetch(l.toString(), {
          method: r || "POST",
          // headers priority is (high to low):
          // 1. invoke-level headers
          // 2. client-level headers
          // 3. default Content-Type header
          headers: Object.assign(Object.assign(Object.assign({}, a), this.headers), n),
          body: u
        }).catch((y) => {
          throw new dr(y);
        }), h = d.headers.get("x-relay-error");
        if (h && h === "true")
          throw new xs(d);
        if (!d.ok)
          throw new Os(d);
        let f = ((s = d.headers.get("Content-Type")) !== null && s !== void 0 ? s : "text/plain").split(";")[0].trim(), g;
        return f === "application/json" ? g = yield d.json() : f === "application/octet-stream" ? g = yield d.blob() : f === "text/event-stream" ? g = d : f === "multipart/form-data" ? g = yield d.formData() : g = yield d.text(), { data: g, error: null, response: d };
      } catch (n) {
        return {
          data: null,
          error: n,
          response: n instanceof Os || n instanceof xs ? n.context : void 0
        };
      }
    });
  }
}
var z = typeof globalThis < "u" ? globalThis : typeof window < "u" ? window : typeof global < "u" ? global : typeof self < "u" ? self : {};
function pr(i) {
  if (i.__esModule) return i;
  var e = i.default;
  if (typeof e == "function") {
    var t = function s() {
      return this instanceof s ? Reflect.construct(e, arguments, this.constructor) : e.apply(this, arguments);
    };
    t.prototype = e.prototype;
  } else t = {};
  return Object.defineProperty(t, "__esModule", { value: !0 }), Object.keys(i).forEach(function(s) {
    var n = Object.getOwnPropertyDescriptor(i, s);
    Object.defineProperty(t, s, n.get ? n : {
      enumerable: !0,
      get: function() {
        return i[s];
      }
    });
  }), t;
}
var M = {}, os = {}, mt = {}, Ye = {}, yt = {}, vt = {}, gr = function() {
  if (typeof self < "u")
    return self;
  if (typeof window < "u")
    return window;
  if (typeof global < "u")
    return global;
  throw new Error("unable to locate global object");
}, $e = gr();
const mr = $e.fetch, ln = $e.fetch.bind($e), un = $e.Headers, yr = $e.Request, vr = $e.Response, Ue = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  Headers: un,
  Request: yr,
  Response: vr,
  default: ln,
  fetch: mr
}, Symbol.toStringTag, { value: "Module" })), br = /* @__PURE__ */ pr(Ue);
var bt = {};
Object.defineProperty(bt, "__esModule", { value: !0 });
let wr = class extends Error {
  constructor(e) {
    super(e.message), this.name = "PostgrestError", this.details = e.details, this.hint = e.hint, this.code = e.code;
  }
};
bt.default = wr;
var dn = z && z.__importDefault || function(i) {
  return i && i.__esModule ? i : { default: i };
};
Object.defineProperty(vt, "__esModule", { value: !0 });
const _r = dn(br), Sr = dn(bt);
let kr = class {
  constructor(e) {
    this.shouldThrowOnError = !1, this.method = e.method, this.url = e.url, this.headers = e.headers, this.schema = e.schema, this.body = e.body, this.shouldThrowOnError = e.shouldThrowOnError, this.signal = e.signal, this.isMaybeSingle = e.isMaybeSingle, e.fetch ? this.fetch = e.fetch : typeof fetch > "u" ? this.fetch = _r.default : this.fetch = fetch;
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
    const s = this.fetch;
    let n = s(this.url.toString(), {
      method: this.method,
      headers: this.headers,
      body: JSON.stringify(this.body),
      signal: this.signal
    }).then(async (r) => {
      var o, a, c;
      let l = null, u = null, d = null, h = r.status, f = r.statusText;
      if (r.ok) {
        if (this.method !== "HEAD") {
          const b = await r.text();
          b === "" || (this.headers.Accept === "text/csv" || this.headers.Accept && this.headers.Accept.includes("application/vnd.pgrst.plan+text") ? u = b : u = JSON.parse(b));
        }
        const y = (o = this.headers.Prefer) === null || o === void 0 ? void 0 : o.match(/count=(exact|planned|estimated)/), m = (a = r.headers.get("content-range")) === null || a === void 0 ? void 0 : a.split("/");
        y && m && m.length > 1 && (d = parseInt(m[1])), this.isMaybeSingle && this.method === "GET" && Array.isArray(u) && (u.length > 1 ? (l = {
          // https://github.com/PostgREST/postgrest/blob/a867d79c42419af16c18c3fb019eba8df992626f/src/PostgREST/Error.hs#L553
          code: "PGRST116",
          details: `Results contain ${u.length} rows, application/vnd.pgrst.object+json requires 1 row`,
          hint: null,
          message: "JSON object requested, multiple (or no) rows returned"
        }, u = null, d = null, h = 406, f = "Not Acceptable") : u.length === 1 ? u = u[0] : u = null);
      } else {
        const y = await r.text();
        try {
          l = JSON.parse(y), Array.isArray(l) && r.status === 404 && (u = [], l = null, h = 200, f = "OK");
        } catch {
          r.status === 404 && y === "" ? (h = 204, f = "No Content") : l = {
            message: y
          };
        }
        if (l && this.isMaybeSingle && (!((c = l == null ? void 0 : l.details) === null || c === void 0) && c.includes("0 rows")) && (l = null, h = 200, f = "OK"), l && this.shouldThrowOnError)
          throw new Sr.default(l);
      }
      return {
        error: l,
        data: u,
        count: d,
        status: h,
        statusText: f
      };
    });
    return this.shouldThrowOnError || (n = n.catch((r) => {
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
    })), n.then(e, t);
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
vt.default = kr;
var Er = z && z.__importDefault || function(i) {
  return i && i.__esModule ? i : { default: i };
};
Object.defineProperty(yt, "__esModule", { value: !0 });
const Cr = Er(vt);
let Tr = class extends Cr.default {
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
    const s = (e ?? "*").split("").map((n) => /\s/.test(n) && !t ? "" : (n === '"' && (t = !t), n)).join("");
    return this.url.searchParams.set("select", s), this.headers.Prefer && (this.headers.Prefer += ","), this.headers.Prefer += "return=representation", this;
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
  order(e, { ascending: t = !0, nullsFirst: s, foreignTable: n, referencedTable: r = n } = {}) {
    const o = r ? `${r}.order` : "order", a = this.url.searchParams.get(o);
    return this.url.searchParams.set(o, `${a ? `${a},` : ""}${e}.${t ? "asc" : "desc"}${s === void 0 ? "" : s ? ".nullsfirst" : ".nullslast"}`), this;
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
  limit(e, { foreignTable: t, referencedTable: s = t } = {}) {
    const n = typeof s > "u" ? "limit" : `${s}.limit`;
    return this.url.searchParams.set(n, `${e}`), this;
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
  range(e, t, { foreignTable: s, referencedTable: n = s } = {}) {
    const r = typeof n > "u" ? "offset" : `${n}.offset`, o = typeof n > "u" ? "limit" : `${n}.limit`;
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
  explain({ analyze: e = !1, verbose: t = !1, settings: s = !1, buffers: n = !1, wal: r = !1, format: o = "text" } = {}) {
    var a;
    const c = [
      e ? "analyze" : null,
      t ? "verbose" : null,
      s ? "settings" : null,
      n ? "buffers" : null,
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
yt.default = Tr;
var Ir = z && z.__importDefault || function(i) {
  return i && i.__esModule ? i : { default: i };
};
Object.defineProperty(Ye, "__esModule", { value: !0 });
const Ar = Ir(yt);
let Pr = class extends Ar.default {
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
    const s = Array.from(new Set(t)).map((n) => typeof n == "string" && new RegExp("[,()]").test(n) ? `"${n}"` : `${n}`).join(",");
    return this.url.searchParams.append(e, `in.(${s})`), this;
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
  textSearch(e, t, { config: s, type: n } = {}) {
    let r = "";
    n === "plain" ? r = "pl" : n === "phrase" ? r = "ph" : n === "websearch" && (r = "w");
    const o = s === void 0 ? "" : `(${s})`;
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
    return Object.entries(e).forEach(([t, s]) => {
      this.url.searchParams.append(t, `eq.${s}`);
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
  not(e, t, s) {
    return this.url.searchParams.append(e, `not.${t}.${s}`), this;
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
  or(e, { foreignTable: t, referencedTable: s = t } = {}) {
    const n = s ? `${s}.or` : "or";
    return this.url.searchParams.append(n, `(${e})`), this;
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
  filter(e, t, s) {
    return this.url.searchParams.append(e, `${t}.${s}`), this;
  }
};
Ye.default = Pr;
var xr = z && z.__importDefault || function(i) {
  return i && i.__esModule ? i : { default: i };
};
Object.defineProperty(mt, "__esModule", { value: !0 });
const Be = xr(Ye);
let Or = class {
  constructor(e, { headers: t = {}, schema: s, fetch: n }) {
    this.url = e, this.headers = t, this.schema = s, this.fetch = n;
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
  select(e, { head: t = !1, count: s } = {}) {
    const n = t ? "HEAD" : "GET";
    let r = !1;
    const o = (e ?? "*").split("").map((a) => /\s/.test(a) && !r ? "" : (a === '"' && (r = !r), a)).join("");
    return this.url.searchParams.set("select", o), s && (this.headers.Prefer = `count=${s}`), new Be.default({
      method: n,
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
  insert(e, { count: t, defaultToNull: s = !0 } = {}) {
    const n = "POST", r = [];
    if (this.headers.Prefer && r.push(this.headers.Prefer), t && r.push(`count=${t}`), s || r.push("missing=default"), this.headers.Prefer = r.join(","), Array.isArray(e)) {
      const o = e.reduce((a, c) => a.concat(Object.keys(c)), []);
      if (o.length > 0) {
        const a = [...new Set(o)].map((c) => `"${c}"`);
        this.url.searchParams.set("columns", a.join(","));
      }
    }
    return new Be.default({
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
  upsert(e, { onConflict: t, ignoreDuplicates: s = !1, count: n, defaultToNull: r = !0 } = {}) {
    const o = "POST", a = [`resolution=${s ? "ignore" : "merge"}-duplicates`];
    if (t !== void 0 && this.url.searchParams.set("on_conflict", t), this.headers.Prefer && a.push(this.headers.Prefer), n && a.push(`count=${n}`), r || a.push("missing=default"), this.headers.Prefer = a.join(","), Array.isArray(e)) {
      const c = e.reduce((l, u) => l.concat(Object.keys(u)), []);
      if (c.length > 0) {
        const l = [...new Set(c)].map((u) => `"${u}"`);
        this.url.searchParams.set("columns", l.join(","));
      }
    }
    return new Be.default({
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
    const s = "PATCH", n = [];
    return this.headers.Prefer && n.push(this.headers.Prefer), t && n.push(`count=${t}`), this.headers.Prefer = n.join(","), new Be.default({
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
    const t = "DELETE", s = [];
    return e && s.push(`count=${e}`), this.headers.Prefer && s.unshift(this.headers.Prefer), this.headers.Prefer = s.join(","), new Be.default({
      method: t,
      url: this.url,
      headers: this.headers,
      schema: this.schema,
      fetch: this.fetch,
      allowEmpty: !1
    });
  }
};
mt.default = Or;
var wt = {}, _t = {};
Object.defineProperty(_t, "__esModule", { value: !0 });
_t.version = void 0;
_t.version = "0.0.0-automated";
Object.defineProperty(wt, "__esModule", { value: !0 });
wt.DEFAULT_HEADERS = void 0;
const Rr = _t;
wt.DEFAULT_HEADERS = { "X-Client-Info": `postgrest-js/${Rr.version}` };
var hn = z && z.__importDefault || function(i) {
  return i && i.__esModule ? i : { default: i };
};
Object.defineProperty(os, "__esModule", { value: !0 });
const Lr = hn(mt), $r = hn(Ye), jr = wt;
let Dr = class fn {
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
  constructor(e, { headers: t = {}, schema: s, fetch: n } = {}) {
    this.url = e, this.headers = Object.assign(Object.assign({}, jr.DEFAULT_HEADERS), t), this.schemaName = s, this.fetch = n;
  }
  /**
   * Perform a query on a table or a view.
   *
   * @param relation - The table or view name to query
   */
  from(e) {
    const t = new URL(`${this.url}/${e}`);
    return new Lr.default(t, {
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
    return new fn(this.url, {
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
  rpc(e, t = {}, { head: s = !1, get: n = !1, count: r } = {}) {
    let o;
    const a = new URL(`${this.url}/rpc/${e}`);
    let c;
    s || n ? (o = s ? "HEAD" : "GET", Object.entries(t).filter(([u, d]) => d !== void 0).map(([u, d]) => [u, Array.isArray(d) ? `{${d.join(",")}}` : `${d}`]).forEach(([u, d]) => {
      a.searchParams.append(u, d);
    })) : (o = "POST", c = t);
    const l = Object.assign({}, this.headers);
    return r && (l.Prefer = `count=${r}`), new $r.default({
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
os.default = Dr;
var Fe = z && z.__importDefault || function(i) {
  return i && i.__esModule ? i : { default: i };
};
Object.defineProperty(M, "__esModule", { value: !0 });
M.PostgrestError = M.PostgrestBuilder = M.PostgrestTransformBuilder = M.PostgrestFilterBuilder = M.PostgrestQueryBuilder = M.PostgrestClient = void 0;
const pn = Fe(os);
M.PostgrestClient = pn.default;
const gn = Fe(mt);
M.PostgrestQueryBuilder = gn.default;
const mn = Fe(Ye);
M.PostgrestFilterBuilder = mn.default;
const yn = Fe(yt);
M.PostgrestTransformBuilder = yn.default;
const vn = Fe(vt);
M.PostgrestBuilder = vn.default;
const bn = Fe(bt);
M.PostgrestError = bn.default;
var Nr = M.default = {
  PostgrestClient: pn.default,
  PostgrestQueryBuilder: gn.default,
  PostgrestFilterBuilder: mn.default,
  PostgrestTransformBuilder: yn.default,
  PostgrestBuilder: vn.default,
  PostgrestError: bn.default
};
const {
  PostgrestClient: Ur,
  PostgrestQueryBuilder: La,
  PostgrestFilterBuilder: $a,
  PostgrestTransformBuilder: ja,
  PostgrestBuilder: Da,
  PostgrestError: Na
} = Nr;
function Fr() {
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
const Mr = Fr(), Br = "2.11.15", qr = `realtime-js/${Br}`, zr = "1.0.0", wn = 1e4, Kr = 1e3;
var He;
(function(i) {
  i[i.connecting = 0] = "connecting", i[i.open = 1] = "open", i[i.closing = 2] = "closing", i[i.closed = 3] = "closed";
})(He || (He = {}));
var D;
(function(i) {
  i.closed = "closed", i.errored = "errored", i.joined = "joined", i.joining = "joining", i.leaving = "leaving";
})(D || (D = {}));
var W;
(function(i) {
  i.close = "phx_close", i.error = "phx_error", i.join = "phx_join", i.reply = "phx_reply", i.leave = "phx_leave", i.access_token = "access_token";
})(W || (W = {}));
var Ft;
(function(i) {
  i.websocket = "websocket";
})(Ft || (Ft = {}));
var be;
(function(i) {
  i.Connecting = "connecting", i.Open = "open", i.Closing = "closing", i.Closed = "closed";
})(be || (be = {}));
class Hr {
  constructor() {
    this.HEADER_LENGTH = 1;
  }
  decode(e, t) {
    return e.constructor === ArrayBuffer ? t(this._binaryDecode(e)) : t(typeof e == "string" ? JSON.parse(e) : {});
  }
  _binaryDecode(e) {
    const t = new DataView(e), s = new TextDecoder();
    return this._decodeBroadcast(e, t, s);
  }
  _decodeBroadcast(e, t, s) {
    const n = t.getUint8(1), r = t.getUint8(2);
    let o = this.HEADER_LENGTH + 2;
    const a = s.decode(e.slice(o, o + n));
    o = o + n;
    const c = s.decode(e.slice(o, o + r));
    o = o + r;
    const l = JSON.parse(s.decode(e.slice(o, e.byteLength)));
    return { ref: null, topic: a, event: c, payload: l };
  }
}
class _n {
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
var x;
(function(i) {
  i.abstime = "abstime", i.bool = "bool", i.date = "date", i.daterange = "daterange", i.float4 = "float4", i.float8 = "float8", i.int2 = "int2", i.int4 = "int4", i.int4range = "int4range", i.int8 = "int8", i.int8range = "int8range", i.json = "json", i.jsonb = "jsonb", i.money = "money", i.numeric = "numeric", i.oid = "oid", i.reltime = "reltime", i.text = "text", i.time = "time", i.timestamp = "timestamp", i.timestamptz = "timestamptz", i.timetz = "timetz", i.tsrange = "tsrange", i.tstzrange = "tstzrange";
})(x || (x = {}));
const Rs = (i, e, t = {}) => {
  var s;
  const n = (s = t.skipTypes) !== null && s !== void 0 ? s : [];
  return Object.keys(e).reduce((r, o) => (r[o] = Vr(o, i, e, n), r), {});
}, Vr = (i, e, t, s) => {
  const n = e.find((a) => a.name === i), r = n == null ? void 0 : n.type, o = t[i];
  return r && !s.includes(r) ? Sn(r, o) : Mt(o);
}, Sn = (i, e) => {
  if (i.charAt(0) === "_") {
    const t = i.slice(1, i.length);
    return Yr(e, t);
  }
  switch (i) {
    case x.bool:
      return Wr(e);
    case x.float4:
    case x.float8:
    case x.int2:
    case x.int4:
    case x.int8:
    case x.numeric:
    case x.oid:
      return Gr(e);
    case x.json:
    case x.jsonb:
      return Jr(e);
    case x.timestamp:
      return Xr(e);
    case x.abstime:
    case x.date:
    case x.daterange:
    case x.int4range:
    case x.int8range:
    case x.money:
    case x.reltime:
    case x.text:
    case x.time:
    case x.timestamptz:
    case x.timetz:
    case x.tsrange:
    case x.tstzrange:
      return Mt(e);
    default:
      return Mt(e);
  }
}, Mt = (i) => i, Wr = (i) => {
  switch (i) {
    case "t":
      return !0;
    case "f":
      return !1;
    default:
      return i;
  }
}, Gr = (i) => {
  if (typeof i == "string") {
    const e = parseFloat(i);
    if (!Number.isNaN(e))
      return e;
  }
  return i;
}, Jr = (i) => {
  if (typeof i == "string")
    try {
      return JSON.parse(i);
    } catch (e) {
      return console.log(`JSON parse error: ${e}`), i;
    }
  return i;
}, Yr = (i, e) => {
  if (typeof i != "string")
    return i;
  const t = i.length - 1, s = i[t];
  if (i[0] === "{" && s === "}") {
    let r;
    const o = i.slice(1, t);
    try {
      r = JSON.parse("[" + o + "]");
    } catch {
      r = o ? o.split(",") : [];
    }
    return r.map((a) => Sn(e, a));
  }
  return i;
}, Xr = (i) => typeof i == "string" ? i.replace(" ", "T") : i, kn = (i) => {
  let e = i;
  return e = e.replace(/^ws/i, "http"), e = e.replace(/(\/socket\/websocket|\/socket|\/websocket)\/?$/i, ""), e.replace(/\/+$/, "");
};
class It {
  /**
   * Initializes the Push
   *
   * @param channel The Channel
   * @param event The event, for example `"phx_join"`
   * @param payload The payload, for example `{user_id: 123}`
   * @param timeout The push timeout in milliseconds
   */
  constructor(e, t, s = {}, n = wn) {
    this.channel = e, this.event = t, this.payload = s, this.timeout = n, this.sent = !1, this.timeoutTimer = void 0, this.ref = "", this.receivedResp = null, this.recHooks = [], this.refEvent = null;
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
    var s;
    return this._hasReceived(e) && t((s = this.receivedResp) === null || s === void 0 ? void 0 : s.response), this.recHooks.push({ status: e, callback: t }), this;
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
    this.recHooks.filter((s) => s.status === e).forEach((s) => s.callback(t));
  }
  _hasReceived(e) {
    return this.receivedResp && this.receivedResp.status === e;
  }
}
var Ls;
(function(i) {
  i.SYNC = "sync", i.JOIN = "join", i.LEAVE = "leave";
})(Ls || (Ls = {}));
class Ve {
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
    const s = (t == null ? void 0 : t.events) || {
      state: "presence_state",
      diff: "presence_diff"
    };
    this.channel._on(s.state, {}, (n) => {
      const { onJoin: r, onLeave: o, onSync: a } = this.caller;
      this.joinRef = this.channel._joinRef(), this.state = Ve.syncState(this.state, n, r, o), this.pendingDiffs.forEach((c) => {
        this.state = Ve.syncDiff(this.state, c, r, o);
      }), this.pendingDiffs = [], a();
    }), this.channel._on(s.diff, {}, (n) => {
      const { onJoin: r, onLeave: o, onSync: a } = this.caller;
      this.inPendingSyncState() ? this.pendingDiffs.push(n) : (this.state = Ve.syncDiff(this.state, n, r, o), a());
    }), this.onJoin((n, r, o) => {
      this.channel._trigger("presence", {
        event: "join",
        key: n,
        currentPresences: r,
        newPresences: o
      });
    }), this.onLeave((n, r, o) => {
      this.channel._trigger("presence", {
        event: "leave",
        key: n,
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
  static syncState(e, t, s, n) {
    const r = this.cloneDeep(e), o = this.transformState(t), a = {}, c = {};
    return this.map(r, (l, u) => {
      o[l] || (c[l] = u);
    }), this.map(o, (l, u) => {
      const d = r[l];
      if (d) {
        const h = u.map((m) => m.presence_ref), f = d.map((m) => m.presence_ref), g = u.filter((m) => f.indexOf(m.presence_ref) < 0), y = d.filter((m) => h.indexOf(m.presence_ref) < 0);
        g.length > 0 && (a[l] = g), y.length > 0 && (c[l] = y);
      } else
        a[l] = u;
    }), this.syncDiff(r, { joins: a, leaves: c }, s, n);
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
  static syncDiff(e, t, s, n) {
    const { joins: r, leaves: o } = {
      joins: this.transformState(t.joins),
      leaves: this.transformState(t.leaves)
    };
    return s || (s = () => {
    }), n || (n = () => {
    }), this.map(r, (a, c) => {
      var l;
      const u = (l = e[a]) !== null && l !== void 0 ? l : [];
      if (e[a] = this.cloneDeep(c), u.length > 0) {
        const d = e[a].map((f) => f.presence_ref), h = u.filter((f) => d.indexOf(f.presence_ref) < 0);
        e[a].unshift(...h);
      }
      s(a, u, c);
    }), this.map(o, (a, c) => {
      let l = e[a];
      if (!l)
        return;
      const u = c.map((d) => d.presence_ref);
      l = l.filter((d) => u.indexOf(d.presence_ref) < 0), e[a] = l, n(a, l, c), l.length === 0 && delete e[a];
    }), e;
  }
  /** @internal */
  static map(e, t) {
    return Object.getOwnPropertyNames(e).map((s) => t(s, e[s]));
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
    return e = this.cloneDeep(e), Object.getOwnPropertyNames(e).reduce((t, s) => {
      const n = e[s];
      return "metas" in n ? t[s] = n.metas.map((r) => (r.presence_ref = r.phx_ref, delete r.phx_ref, delete r.phx_ref_prev, r)) : t[s] = n, t;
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
var $s;
(function(i) {
  i.ALL = "*", i.INSERT = "INSERT", i.UPDATE = "UPDATE", i.DELETE = "DELETE";
})($s || ($s = {}));
var js;
(function(i) {
  i.BROADCAST = "broadcast", i.PRESENCE = "presence", i.POSTGRES_CHANGES = "postgres_changes", i.SYSTEM = "system";
})(js || (js = {}));
var Q;
(function(i) {
  i.SUBSCRIBED = "SUBSCRIBED", i.TIMED_OUT = "TIMED_OUT", i.CLOSED = "CLOSED", i.CHANNEL_ERROR = "CHANNEL_ERROR";
})(Q || (Q = {}));
class as {
  constructor(e, t = { config: {} }, s) {
    this.topic = e, this.params = t, this.socket = s, this.bindings = {}, this.state = D.closed, this.joinedOnce = !1, this.pushBuffer = [], this.subTopic = e.replace(/^realtime:/i, ""), this.params.config = Object.assign({
      broadcast: { ack: !1, self: !1 },
      presence: { key: "" },
      private: !1
    }, t.config), this.timeout = this.socket.timeout, this.joinPush = new It(this, W.join, this.params, this.timeout), this.rejoinTimer = new _n(() => this._rejoinUntilConnected(), this.socket.reconnectAfterMs), this.joinPush.receive("ok", () => {
      this.state = D.joined, this.rejoinTimer.reset(), this.pushBuffer.forEach((n) => n.send()), this.pushBuffer = [];
    }), this._onClose(() => {
      this.rejoinTimer.reset(), this.socket.log("channel", `close ${this.topic} ${this._joinRef()}`), this.state = D.closed, this.socket._remove(this);
    }), this._onError((n) => {
      this._isLeaving() || this._isClosed() || (this.socket.log("channel", `error ${this.topic}`, n), this.state = D.errored, this.rejoinTimer.scheduleTimeout());
    }), this.joinPush.receive("timeout", () => {
      this._isJoining() && (this.socket.log("channel", `timeout ${this.topic}`, this.joinPush.timeout), this.state = D.errored, this.rejoinTimer.scheduleTimeout());
    }), this._on(W.reply, {}, (n, r) => {
      this._trigger(this._replyEventName(r), n);
    }), this.presence = new Ve(this), this.broadcastEndpointURL = kn(this.socket.endPoint) + "/api/broadcast", this.private = this.params.config.private || !1;
  }
  /** Subscribe registers your client with the server */
  subscribe(e, t = this.timeout) {
    var s, n;
    if (this.socket.isConnected() || this.socket.connect(), this.state == D.closed) {
      const { config: { broadcast: r, presence: o, private: a } } = this.params;
      this._onError((u) => e == null ? void 0 : e(Q.CHANNEL_ERROR, u)), this._onClose(() => e == null ? void 0 : e(Q.CLOSED));
      const c = {}, l = {
        broadcast: r,
        presence: o,
        postgres_changes: (n = (s = this.bindings.postgres_changes) === null || s === void 0 ? void 0 : s.map((u) => u.filter)) !== null && n !== void 0 ? n : [],
        private: a
      };
      this.socket.accessTokenValue && (c.access_token = this.socket.accessTokenValue), this.updateJoinPayload(Object.assign({ config: l }, c)), this.joinedOnce = !0, this._rejoin(t), this.joinPush.receive("ok", async ({ postgres_changes: u }) => {
        var d;
        if (this.socket.setAuth(), u === void 0) {
          e == null || e(Q.SUBSCRIBED);
          return;
        } else {
          const h = this.bindings.postgres_changes, f = (d = h == null ? void 0 : h.length) !== null && d !== void 0 ? d : 0, g = [];
          for (let y = 0; y < f; y++) {
            const m = h[y], { filter: { event: b, schema: C, table: v, filter: _ } } = m, P = u && u[y];
            if (P && P.event === b && P.schema === C && P.table === v && P.filter === _)
              g.push(Object.assign(Object.assign({}, m), { id: P.id }));
            else {
              this.unsubscribe(), this.state = D.errored, e == null || e(Q.CHANNEL_ERROR, new Error("mismatch between server and client bindings for postgres changes"));
              return;
            }
          }
          this.bindings.postgres_changes = g, e && e(Q.SUBSCRIBED);
          return;
        }
      }).receive("error", (u) => {
        this.state = D.errored, e == null || e(Q.CHANNEL_ERROR, new Error(JSON.stringify(Object.values(u).join(", ") || "error")));
      }).receive("timeout", () => {
        e == null || e(Q.TIMED_OUT);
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
  on(e, t, s) {
    return this._on(e, t, s);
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
    var s, n;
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
        const l = await this._fetchWithTimeout(this.broadcastEndpointURL, c, (s = t.timeout) !== null && s !== void 0 ? s : this.timeout);
        return await ((n = l.body) === null || n === void 0 ? void 0 : n.cancel()), l.ok ? "ok" : "error";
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
    this.state = D.leaving;
    const t = () => {
      this.socket.log("channel", `leave ${this.topic}`), this._trigger(W.close, "leave", this._joinRef());
    };
    this.joinPush.destroy();
    let s = null;
    return new Promise((n) => {
      s = new It(this, W.leave, {}, e), s.receive("ok", () => {
        t(), n("ok");
      }).receive("timeout", () => {
        t(), n("timed out");
      }).receive("error", () => {
        n("error");
      }), s.send(), this._canPush() || s.trigger("ok", {});
    }).finally(() => {
      s == null || s.destroy();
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
  async _fetchWithTimeout(e, t, s) {
    const n = new AbortController(), r = setTimeout(() => n.abort(), s), o = await this.socket.fetch(e, Object.assign(Object.assign({}, t), { signal: n.signal }));
    return clearTimeout(r), o;
  }
  /** @internal */
  _push(e, t, s = this.timeout) {
    if (!this.joinedOnce)
      throw `tried to push '${e}' to '${this.topic}' before joining. Use channel.subscribe() before pushing events`;
    let n = new It(this, e, t, s);
    return this._canPush() ? n.send() : (n.startTimeout(), this.pushBuffer.push(n)), n;
  }
  /**
   * Overridable message hook
   *
   * Receives all events for specialized message handling before dispatching to the channel callbacks.
   * Must return the payload, modified or unmodified.
   *
   * @internal
   */
  _onMessage(e, t, s) {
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
  _trigger(e, t, s) {
    var n, r;
    const o = e.toLocaleLowerCase(), { close: a, error: c, leave: l, join: u } = W;
    if (s && [a, c, l, u].indexOf(o) >= 0 && s !== this._joinRef())
      return;
    let h = this._onMessage(o, t, s);
    if (t && !h)
      throw "channel onMessage callbacks must return the payload, modified or unmodified";
    ["insert", "update", "delete"].includes(o) ? (n = this.bindings.postgres_changes) === null || n === void 0 || n.filter((f) => {
      var g, y, m;
      return ((g = f.filter) === null || g === void 0 ? void 0 : g.event) === "*" || ((m = (y = f.filter) === null || y === void 0 ? void 0 : y.event) === null || m === void 0 ? void 0 : m.toLocaleLowerCase()) === o;
    }).map((f) => f.callback(h, s)) : (r = this.bindings[o]) === null || r === void 0 || r.filter((f) => {
      var g, y, m, b, C, v;
      if (["broadcast", "presence", "postgres_changes"].includes(o))
        if ("id" in f) {
          const _ = f.id, P = (g = f.filter) === null || g === void 0 ? void 0 : g.event;
          return _ && ((y = t.ids) === null || y === void 0 ? void 0 : y.includes(_)) && (P === "*" || (P == null ? void 0 : P.toLocaleLowerCase()) === ((m = t.data) === null || m === void 0 ? void 0 : m.type.toLocaleLowerCase()));
        } else {
          const _ = (C = (b = f == null ? void 0 : f.filter) === null || b === void 0 ? void 0 : b.event) === null || C === void 0 ? void 0 : C.toLocaleLowerCase();
          return _ === "*" || _ === ((v = t == null ? void 0 : t.event) === null || v === void 0 ? void 0 : v.toLocaleLowerCase());
        }
      else
        return f.type.toLocaleLowerCase() === o;
    }).map((f) => {
      if (typeof h == "object" && "ids" in h) {
        const g = h.data, { schema: y, table: m, commit_timestamp: b, type: C, errors: v } = g;
        h = Object.assign(Object.assign({}, {
          schema: y,
          table: m,
          commit_timestamp: b,
          eventType: C,
          new: {},
          old: {},
          errors: v
        }), this._getPayloadRecords(g));
      }
      f.callback(h, s);
    });
  }
  /** @internal */
  _isClosed() {
    return this.state === D.closed;
  }
  /** @internal */
  _isJoined() {
    return this.state === D.joined;
  }
  /** @internal */
  _isJoining() {
    return this.state === D.joining;
  }
  /** @internal */
  _isLeaving() {
    return this.state === D.leaving;
  }
  /** @internal */
  _replyEventName(e) {
    return `chan_reply_${e}`;
  }
  /** @internal */
  _on(e, t, s) {
    const n = e.toLocaleLowerCase(), r = {
      type: n,
      filter: t,
      callback: s
    };
    return this.bindings[n] ? this.bindings[n].push(r) : this.bindings[n] = [r], this;
  }
  /** @internal */
  _off(e, t) {
    const s = e.toLocaleLowerCase();
    return this.bindings[s] = this.bindings[s].filter((n) => {
      var r;
      return !(((r = n.type) === null || r === void 0 ? void 0 : r.toLocaleLowerCase()) === s && as.isEqual(n.filter, t));
    }), this;
  }
  /** @internal */
  static isEqual(e, t) {
    if (Object.keys(e).length !== Object.keys(t).length)
      return !1;
    for (const s in e)
      if (e[s] !== t[s])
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
    this._on(W.close, {}, e);
  }
  /**
   * Registers a callback that will be executed when the channel encounteres an error.
   *
   * @internal
   */
  _onError(e) {
    this._on(W.error, {}, (t) => e(t));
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
    this._isLeaving() || (this.socket._leaveOpenTopic(this.topic), this.state = D.joining, this.joinPush.resend(e));
  }
  /** @internal */
  _getPayloadRecords(e) {
    const t = {
      new: {},
      old: {}
    };
    return (e.type === "INSERT" || e.type === "UPDATE") && (t.new = Rs(e.columns, e.record)), (e.type === "UPDATE" || e.type === "DELETE") && (t.old = Rs(e.columns, e.old_record)), t;
  }
}
const Ds = () => {
}, Qr = `
  addEventListener("message", (e) => {
    if (e.data.event === "start") {
      setInterval(() => postMessage({ event: "keepAlive" }), e.data.interval);
    }
  });`;
class Zr {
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
    var s;
    this.accessTokenValue = null, this.apiKey = null, this.channels = new Array(), this.endPoint = "", this.httpEndpoint = "", this.headers = {}, this.params = {}, this.timeout = wn, this.heartbeatIntervalMs = 25e3, this.heartbeatTimer = void 0, this.pendingHeartbeatRef = null, this.heartbeatCallback = Ds, this.ref = 0, this.logger = Ds, this.conn = null, this.sendBuffer = [], this.serializer = new Hr(), this.stateChangeCallbacks = {
      open: [],
      close: [],
      error: [],
      message: []
    }, this.accessToken = null, this._resolveFetch = (r) => {
      let o;
      return r ? o = r : typeof fetch > "u" ? o = (...a) => Promise.resolve().then(() => Ue).then(({ default: c }) => c(...a)) : o = fetch, (...a) => o(...a);
    }, this.endPoint = `${e}/${Ft.websocket}`, this.httpEndpoint = kn(e), t != null && t.transport ? this.transport = t.transport : this.transport = null, t != null && t.params && (this.params = t.params), t != null && t.timeout && (this.timeout = t.timeout), t != null && t.logger && (this.logger = t.logger), (t != null && t.logLevel || t != null && t.log_level) && (this.logLevel = t.logLevel || t.log_level, this.params = Object.assign(Object.assign({}, this.params), { log_level: this.logLevel })), t != null && t.heartbeatIntervalMs && (this.heartbeatIntervalMs = t.heartbeatIntervalMs);
    const n = (s = t == null ? void 0 : t.params) === null || s === void 0 ? void 0 : s.apikey;
    if (n && (this.accessTokenValue = n, this.apiKey = n), this.reconnectAfterMs = t != null && t.reconnectAfterMs ? t.reconnectAfterMs : (r) => [1e3, 2e3, 5e3, 1e4][r - 1] || 1e4, this.encode = t != null && t.encode ? t.encode : (r, o) => o(JSON.stringify(r)), this.decode = t != null && t.decode ? t.decode : this.serializer.decode.bind(this.serializer), this.reconnectTimer = new _n(async () => {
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
      if (this.transport || (this.transport = Mr), !this.transport)
        throw new Error("No transport provided");
      this.conn = new this.transport(this.endpointURL()), this.setupConnection();
    }
  }
  /**
   * Returns the URL of the websocket.
   * @returns string The URL of the websocket.
   */
  endpointURL() {
    return this._appendParams(this.endPoint, Object.assign({}, this.params, { vsn: zr }));
  }
  /**
   * Disconnects the socket.
   *
   * @param code A numeric status code to send on disconnect.
   * @param reason A custom reason for the disconnect.
   */
  disconnect(e, t) {
    this.conn && (this.conn.onclose = function() {
    }, e ? this.conn.close(e, t ?? "") : this.conn.close(), this.conn = null, this.heartbeatTimer && clearInterval(this.heartbeatTimer), this.reconnectTimer.reset(), this.channels.forEach((s) => s.teardown()));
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
  log(e, t, s) {
    this.logger(e, t, s);
  }
  /**
   * Returns the current state of the socket.
   */
  connectionState() {
    switch (this.conn && this.conn.readyState) {
      case He.connecting:
        return be.Connecting;
      case He.open:
        return be.Open;
      case He.closing:
        return be.Closing;
      default:
        return be.Closed;
    }
  }
  /**
   * Returns `true` is the connection is open.
   */
  isConnected() {
    return this.connectionState() === be.Open;
  }
  channel(e, t = { config: {} }) {
    const s = `realtime:${e}`, n = this.getChannels().find((r) => r.topic === s);
    if (n)
      return n;
    {
      const r = new as(`realtime:${e}`, t, this);
      return this.channels.push(r), r;
    }
  }
  /**
   * Push out a message if the socket is connected.
   *
   * If the socket is not connected, the message gets enqueued within a local buffer, and sent out when a connection is next established.
   */
  push(e) {
    const { topic: t, event: s, payload: n, ref: r } = e, o = () => {
      this.encode(e, (a) => {
        var c;
        (c = this.conn) === null || c === void 0 || c.send(a);
      });
    };
    this.log("push", `${t} ${s} (${r})`, n), this.isConnected() ? o() : this.sendBuffer.push(o);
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
    this.accessTokenValue != t && (this.accessTokenValue = t, this.channels.forEach((s) => {
      const n = {
        access_token: t,
        version: qr
      };
      t && s.updateJoinPayload(n), s.joinedOnce && s._isJoined() && s._push(W.access_token, {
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
      this.pendingHeartbeatRef = null, this.log("transport", "heartbeat timeout. Attempting to re-establish connection"), this.heartbeatCallback("timeout"), (e = this.conn) === null || e === void 0 || e.close(Kr, "hearbeat timeout");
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
    let t = this.channels.find((s) => s.topic === e && (s._isJoined() || s._isJoining()));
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
      let { topic: s, event: n, payload: r, ref: o } = t;
      s === "phoenix" && n === "phx_reply" && this.heartbeatCallback(t.payload.status == "ok" ? "ok" : "error"), o && o === this.pendingHeartbeatRef && (this.pendingHeartbeatRef = null), this.log("receive", `${r.status || ""} ${s} ${n} ${o && "(" + o + ")" || ""}`, r), Array.from(this.channels).filter((a) => a._isMember(s)).forEach((a) => a._trigger(n, r, o)), this.stateChangeCallbacks.message.forEach((a) => a(t));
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
    this.channels.forEach((e) => e._trigger(W.error));
  }
  /** @internal */
  _appendParams(e, t) {
    if (Object.keys(t).length === 0)
      return e;
    const s = e.match(/\?/) ? "&" : "?", n = new URLSearchParams(t);
    return `${e}${s}${n}`;
  }
  _workerObjectUrl(e) {
    let t;
    if (e)
      t = e;
    else {
      const s = new Blob([Qr], { type: "application/javascript" });
      t = URL.createObjectURL(s);
    }
    return t;
  }
}
class cs extends Error {
  constructor(e) {
    super(e), this.__isStorageError = !0, this.name = "StorageError";
  }
}
function j(i) {
  return typeof i == "object" && i !== null && "__isStorageError" in i;
}
class ei extends cs {
  constructor(e, t, s) {
    super(e), this.name = "StorageApiError", this.status = t, this.statusCode = s;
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
class Bt extends cs {
  constructor(e, t) {
    super(e), this.name = "StorageUnknownError", this.originalError = t;
  }
}
var ti = function(i, e, t, s) {
  function n(r) {
    return r instanceof t ? r : new t(function(o) {
      o(r);
    });
  }
  return new (t || (t = Promise))(function(r, o) {
    function a(u) {
      try {
        l(s.next(u));
      } catch (d) {
        o(d);
      }
    }
    function c(u) {
      try {
        l(s.throw(u));
      } catch (d) {
        o(d);
      }
    }
    function l(u) {
      u.done ? r(u.value) : n(u.value).then(a, c);
    }
    l((s = s.apply(i, e || [])).next());
  });
};
const En = (i) => {
  let e;
  return i ? e = i : typeof fetch > "u" ? e = (...t) => Promise.resolve().then(() => Ue).then(({ default: s }) => s(...t)) : e = fetch, (...t) => e(...t);
}, si = () => ti(void 0, void 0, void 0, function* () {
  return typeof Response > "u" ? (yield Promise.resolve().then(() => Ue)).Response : Response;
}), qt = (i) => {
  if (Array.isArray(i))
    return i.map((t) => qt(t));
  if (typeof i == "function" || i !== Object(i))
    return i;
  const e = {};
  return Object.entries(i).forEach(([t, s]) => {
    const n = t.replace(/([-_][a-z])/gi, (r) => r.toUpperCase().replace(/[-_]/g, ""));
    e[n] = qt(s);
  }), e;
}, ni = (i) => {
  if (typeof i != "object" || i === null)
    return !1;
  const e = Object.getPrototypeOf(i);
  return (e === null || e === Object.prototype || Object.getPrototypeOf(e) === null) && !(Symbol.toStringTag in i) && !(Symbol.iterator in i);
};
var ke = function(i, e, t, s) {
  function n(r) {
    return r instanceof t ? r : new t(function(o) {
      o(r);
    });
  }
  return new (t || (t = Promise))(function(r, o) {
    function a(u) {
      try {
        l(s.next(u));
      } catch (d) {
        o(d);
      }
    }
    function c(u) {
      try {
        l(s.throw(u));
      } catch (d) {
        o(d);
      }
    }
    function l(u) {
      u.done ? r(u.value) : n(u.value).then(a, c);
    }
    l((s = s.apply(i, e || [])).next());
  });
};
const At = (i) => i.msg || i.message || i.error_description || i.error || JSON.stringify(i), ri = (i, e, t) => ke(void 0, void 0, void 0, function* () {
  const s = yield si();
  i instanceof s && !(t != null && t.noResolveJson) ? i.json().then((n) => {
    const r = i.status || 500, o = (n == null ? void 0 : n.statusCode) || r + "";
    e(new ei(At(n), r, o));
  }).catch((n) => {
    e(new Bt(At(n), n));
  }) : e(new Bt(At(i), i));
}), ii = (i, e, t, s) => {
  const n = { method: i, headers: (e == null ? void 0 : e.headers) || {} };
  return i === "GET" || !s ? n : (ni(s) ? (n.headers = Object.assign({ "Content-Type": "application/json" }, e == null ? void 0 : e.headers), n.body = JSON.stringify(s)) : n.body = s, Object.assign(Object.assign({}, n), t));
};
function Xe(i, e, t, s, n, r) {
  return ke(this, void 0, void 0, function* () {
    return new Promise((o, a) => {
      i(t, ii(e, s, n, r)).then((c) => {
        if (!c.ok)
          throw c;
        return s != null && s.noResolveJson ? c : c.json();
      }).then((c) => o(c)).catch((c) => ri(c, a, s));
    });
  });
}
function ot(i, e, t, s) {
  return ke(this, void 0, void 0, function* () {
    return Xe(i, "GET", e, t, s);
  });
}
function Z(i, e, t, s, n) {
  return ke(this, void 0, void 0, function* () {
    return Xe(i, "POST", e, s, n, t);
  });
}
function zt(i, e, t, s, n) {
  return ke(this, void 0, void 0, function* () {
    return Xe(i, "PUT", e, s, n, t);
  });
}
function oi(i, e, t, s) {
  return ke(this, void 0, void 0, function* () {
    return Xe(i, "HEAD", e, Object.assign(Object.assign({}, t), { noResolveJson: !0 }), s);
  });
}
function Cn(i, e, t, s, n) {
  return ke(this, void 0, void 0, function* () {
    return Xe(i, "DELETE", e, s, n, t);
  });
}
var F = function(i, e, t, s) {
  function n(r) {
    return r instanceof t ? r : new t(function(o) {
      o(r);
    });
  }
  return new (t || (t = Promise))(function(r, o) {
    function a(u) {
      try {
        l(s.next(u));
      } catch (d) {
        o(d);
      }
    }
    function c(u) {
      try {
        l(s.throw(u));
      } catch (d) {
        o(d);
      }
    }
    function l(u) {
      u.done ? r(u.value) : n(u.value).then(a, c);
    }
    l((s = s.apply(i, e || [])).next());
  });
};
const ai = {
  limit: 100,
  offset: 0,
  sortBy: {
    column: "name",
    order: "asc"
  }
}, Ns = {
  cacheControl: "3600",
  contentType: "text/plain;charset=UTF-8",
  upsert: !1
};
class ci {
  constructor(e, t = {}, s, n) {
    this.url = e, this.headers = t, this.bucketId = s, this.fetch = En(n);
  }
  /**
   * Uploads a file to an existing bucket or replaces an existing file at the specified path with a new one.
   *
   * @param method HTTP method.
   * @param path The relative file path. Should be of the format `folder/subfolder/filename.png`. The bucket must already exist before attempting to upload.
   * @param fileBody The body of the file to be stored in the bucket.
   */
  uploadOrUpdate(e, t, s, n) {
    return F(this, void 0, void 0, function* () {
      try {
        let r;
        const o = Object.assign(Object.assign({}, Ns), n);
        let a = Object.assign(Object.assign({}, this.headers), e === "POST" && { "x-upsert": String(o.upsert) });
        const c = o.metadata;
        typeof Blob < "u" && s instanceof Blob ? (r = new FormData(), r.append("cacheControl", o.cacheControl), c && r.append("metadata", this.encodeMetadata(c)), r.append("", s)) : typeof FormData < "u" && s instanceof FormData ? (r = s, r.append("cacheControl", o.cacheControl), c && r.append("metadata", this.encodeMetadata(c))) : (r = s, a["cache-control"] = `max-age=${o.cacheControl}`, a["content-type"] = o.contentType, c && (a["x-metadata"] = this.toBase64(this.encodeMetadata(c)))), n != null && n.headers && (a = Object.assign(Object.assign({}, a), n.headers));
        const l = this._removeEmptyFolders(t), u = this._getFinalPath(l), d = yield (e == "PUT" ? zt : Z)(this.fetch, `${this.url}/object/${u}`, r, Object.assign({ headers: a }, o != null && o.duplex ? { duplex: o.duplex } : {}));
        return {
          data: { path: l, id: d.Id, fullPath: d.Key },
          error: null
        };
      } catch (r) {
        if (j(r))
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
  upload(e, t, s) {
    return F(this, void 0, void 0, function* () {
      return this.uploadOrUpdate("POST", e, t, s);
    });
  }
  /**
   * Upload a file with a token generated from `createSignedUploadUrl`.
   * @param path The file path, including the file name. Should be of the format `folder/subfolder/filename.png`. The bucket must already exist before attempting to upload.
   * @param token The token generated from `createSignedUploadUrl`
   * @param fileBody The body of the file to be stored in the bucket.
   */
  uploadToSignedUrl(e, t, s, n) {
    return F(this, void 0, void 0, function* () {
      const r = this._removeEmptyFolders(e), o = this._getFinalPath(r), a = new URL(this.url + `/object/upload/sign/${o}`);
      a.searchParams.set("token", t);
      try {
        let c;
        const l = Object.assign({ upsert: Ns.upsert }, n), u = Object.assign(Object.assign({}, this.headers), { "x-upsert": String(l.upsert) });
        typeof Blob < "u" && s instanceof Blob ? (c = new FormData(), c.append("cacheControl", l.cacheControl), c.append("", s)) : typeof FormData < "u" && s instanceof FormData ? (c = s, c.append("cacheControl", l.cacheControl)) : (c = s, u["cache-control"] = `max-age=${l.cacheControl}`, u["content-type"] = l.contentType);
        const d = yield zt(this.fetch, a.toString(), c, { headers: u });
        return {
          data: { path: r, fullPath: d.Key },
          error: null
        };
      } catch (c) {
        if (j(c))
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
    return F(this, void 0, void 0, function* () {
      try {
        let s = this._getFinalPath(e);
        const n = Object.assign({}, this.headers);
        t != null && t.upsert && (n["x-upsert"] = "true");
        const r = yield Z(this.fetch, `${this.url}/object/upload/sign/${s}`, {}, { headers: n }), o = new URL(this.url + r.url), a = o.searchParams.get("token");
        if (!a)
          throw new cs("No token returned by API");
        return { data: { signedUrl: o.toString(), path: e, token: a }, error: null };
      } catch (s) {
        if (j(s))
          return { data: null, error: s };
        throw s;
      }
    });
  }
  /**
   * Replaces an existing file at the specified path with a new one.
   *
   * @param path The relative file path. Should be of the format `folder/subfolder/filename.png`. The bucket must already exist before attempting to update.
   * @param fileBody The body of the file to be stored in the bucket.
   */
  update(e, t, s) {
    return F(this, void 0, void 0, function* () {
      return this.uploadOrUpdate("PUT", e, t, s);
    });
  }
  /**
   * Moves an existing file to a new path in the same bucket.
   *
   * @param fromPath The original file path, including the current file name. For example `folder/image.png`.
   * @param toPath The new file path, including the new file name. For example `folder/image-new.png`.
   * @param options The destination options.
   */
  move(e, t, s) {
    return F(this, void 0, void 0, function* () {
      try {
        return { data: yield Z(this.fetch, `${this.url}/object/move`, {
          bucketId: this.bucketId,
          sourceKey: e,
          destinationKey: t,
          destinationBucket: s == null ? void 0 : s.destinationBucket
        }, { headers: this.headers }), error: null };
      } catch (n) {
        if (j(n))
          return { data: null, error: n };
        throw n;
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
  copy(e, t, s) {
    return F(this, void 0, void 0, function* () {
      try {
        return { data: { path: (yield Z(this.fetch, `${this.url}/object/copy`, {
          bucketId: this.bucketId,
          sourceKey: e,
          destinationKey: t,
          destinationBucket: s == null ? void 0 : s.destinationBucket
        }, { headers: this.headers })).Key }, error: null };
      } catch (n) {
        if (j(n))
          return { data: null, error: n };
        throw n;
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
  createSignedUrl(e, t, s) {
    return F(this, void 0, void 0, function* () {
      try {
        let n = this._getFinalPath(e), r = yield Z(this.fetch, `${this.url}/object/sign/${n}`, Object.assign({ expiresIn: t }, s != null && s.transform ? { transform: s.transform } : {}), { headers: this.headers });
        const o = s != null && s.download ? `&download=${s.download === !0 ? "" : s.download}` : "";
        return r = { signedUrl: encodeURI(`${this.url}${r.signedURL}${o}`) }, { data: r, error: null };
      } catch (n) {
        if (j(n))
          return { data: null, error: n };
        throw n;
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
  createSignedUrls(e, t, s) {
    return F(this, void 0, void 0, function* () {
      try {
        const n = yield Z(this.fetch, `${this.url}/object/sign/${this.bucketId}`, { expiresIn: t, paths: e }, { headers: this.headers }), r = s != null && s.download ? `&download=${s.download === !0 ? "" : s.download}` : "";
        return {
          data: n.map((o) => Object.assign(Object.assign({}, o), { signedUrl: o.signedURL ? encodeURI(`${this.url}${o.signedURL}${r}`) : null })),
          error: null
        };
      } catch (n) {
        if (j(n))
          return { data: null, error: n };
        throw n;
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
    return F(this, void 0, void 0, function* () {
      const n = typeof (t == null ? void 0 : t.transform) < "u" ? "render/image/authenticated" : "object", r = this.transformOptsToQueryString((t == null ? void 0 : t.transform) || {}), o = r ? `?${r}` : "";
      try {
        const a = this._getFinalPath(e);
        return { data: yield (yield ot(this.fetch, `${this.url}/${n}/${a}${o}`, {
          headers: this.headers,
          noResolveJson: !0
        })).blob(), error: null };
      } catch (a) {
        if (j(a))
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
    return F(this, void 0, void 0, function* () {
      const t = this._getFinalPath(e);
      try {
        const s = yield ot(this.fetch, `${this.url}/object/info/${t}`, {
          headers: this.headers
        });
        return { data: qt(s), error: null };
      } catch (s) {
        if (j(s))
          return { data: null, error: s };
        throw s;
      }
    });
  }
  /**
   * Checks the existence of a file.
   * @param path
   */
  exists(e) {
    return F(this, void 0, void 0, function* () {
      const t = this._getFinalPath(e);
      try {
        return yield oi(this.fetch, `${this.url}/object/${t}`, {
          headers: this.headers
        }), { data: !0, error: null };
      } catch (s) {
        if (j(s) && s instanceof Bt) {
          const n = s.originalError;
          if ([400, 404].includes(n == null ? void 0 : n.status))
            return { data: !1, error: s };
        }
        throw s;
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
    const s = this._getFinalPath(e), n = [], r = t != null && t.download ? `download=${t.download === !0 ? "" : t.download}` : "";
    r !== "" && n.push(r);
    const a = typeof (t == null ? void 0 : t.transform) < "u" ? "render/image" : "object", c = this.transformOptsToQueryString((t == null ? void 0 : t.transform) || {});
    c !== "" && n.push(c);
    let l = n.join("&");
    return l !== "" && (l = `?${l}`), {
      data: { publicUrl: encodeURI(`${this.url}/${a}/public/${s}${l}`) }
    };
  }
  /**
   * Deletes files within the same bucket
   *
   * @param paths An array of files to delete, including the path and file name. For example [`'folder/image.png'`].
   */
  remove(e) {
    return F(this, void 0, void 0, function* () {
      try {
        return { data: yield Cn(this.fetch, `${this.url}/object/${this.bucketId}`, { prefixes: e }, { headers: this.headers }), error: null };
      } catch (t) {
        if (j(t))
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
  list(e, t, s) {
    return F(this, void 0, void 0, function* () {
      try {
        const n = Object.assign(Object.assign(Object.assign({}, ai), t), { prefix: e || "" });
        return { data: yield Z(this.fetch, `${this.url}/object/list/${this.bucketId}`, n, { headers: this.headers }, s), error: null };
      } catch (n) {
        if (j(n))
          return { data: null, error: n };
        throw n;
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
const li = "2.10.4", ui = { "X-Client-Info": `storage-js/${li}` };
var Te = function(i, e, t, s) {
  function n(r) {
    return r instanceof t ? r : new t(function(o) {
      o(r);
    });
  }
  return new (t || (t = Promise))(function(r, o) {
    function a(u) {
      try {
        l(s.next(u));
      } catch (d) {
        o(d);
      }
    }
    function c(u) {
      try {
        l(s.throw(u));
      } catch (d) {
        o(d);
      }
    }
    function l(u) {
      u.done ? r(u.value) : n(u.value).then(a, c);
    }
    l((s = s.apply(i, e || [])).next());
  });
};
class di {
  constructor(e, t = {}, s, n) {
    const r = new URL(e);
    n != null && n.useNewHostname && /supabase\.(co|in|red)$/.test(r.hostname) && !r.hostname.includes("storage.supabase.") && (r.hostname = r.hostname.replace("supabase.", "storage.supabase.")), this.url = r.href, this.headers = Object.assign(Object.assign({}, ui), t), this.fetch = En(s);
  }
  /**
   * Retrieves the details of all Storage buckets within an existing project.
   */
  listBuckets() {
    return Te(this, void 0, void 0, function* () {
      try {
        return { data: yield ot(this.fetch, `${this.url}/bucket`, { headers: this.headers }), error: null };
      } catch (e) {
        if (j(e))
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
    return Te(this, void 0, void 0, function* () {
      try {
        return { data: yield ot(this.fetch, `${this.url}/bucket/${e}`, { headers: this.headers }), error: null };
      } catch (t) {
        if (j(t))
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
    return Te(this, void 0, void 0, function* () {
      try {
        return { data: yield Z(this.fetch, `${this.url}/bucket`, {
          id: e,
          name: e,
          type: t.type,
          public: t.public,
          file_size_limit: t.fileSizeLimit,
          allowed_mime_types: t.allowedMimeTypes
        }, { headers: this.headers }), error: null };
      } catch (s) {
        if (j(s))
          return { data: null, error: s };
        throw s;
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
    return Te(this, void 0, void 0, function* () {
      try {
        return { data: yield zt(this.fetch, `${this.url}/bucket/${e}`, {
          id: e,
          name: e,
          public: t.public,
          file_size_limit: t.fileSizeLimit,
          allowed_mime_types: t.allowedMimeTypes
        }, { headers: this.headers }), error: null };
      } catch (s) {
        if (j(s))
          return { data: null, error: s };
        throw s;
      }
    });
  }
  /**
   * Removes all objects inside a single bucket.
   *
   * @param id The unique identifier of the bucket you would like to empty.
   */
  emptyBucket(e) {
    return Te(this, void 0, void 0, function* () {
      try {
        return { data: yield Z(this.fetch, `${this.url}/bucket/${e}/empty`, {}, { headers: this.headers }), error: null };
      } catch (t) {
        if (j(t))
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
    return Te(this, void 0, void 0, function* () {
      try {
        return { data: yield Cn(this.fetch, `${this.url}/bucket/${e}`, {}, { headers: this.headers }), error: null };
      } catch (t) {
        if (j(t))
          return { data: null, error: t };
        throw t;
      }
    });
  }
}
class hi extends di {
  constructor(e, t = {}, s, n) {
    super(e, t, s, n);
  }
  /**
   * Perform file operation in a bucket.
   *
   * @param id The bucket id to operate on.
   */
  from(e) {
    return new ci(this.url, this.headers, e, this.fetch);
  }
}
const fi = "2.53.0";
let qe = "";
typeof Deno < "u" ? qe = "deno" : typeof document < "u" ? qe = "web" : typeof navigator < "u" && navigator.product === "ReactNative" ? qe = "react-native" : qe = "node";
const pi = { "X-Client-Info": `supabase-js-${qe}/${fi}` }, gi = {
  headers: pi
}, mi = {
  schema: "public"
}, yi = {
  autoRefreshToken: !0,
  persistSession: !0,
  detectSessionInUrl: !0,
  flowType: "implicit"
}, vi = {};
var bi = function(i, e, t, s) {
  function n(r) {
    return r instanceof t ? r : new t(function(o) {
      o(r);
    });
  }
  return new (t || (t = Promise))(function(r, o) {
    function a(u) {
      try {
        l(s.next(u));
      } catch (d) {
        o(d);
      }
    }
    function c(u) {
      try {
        l(s.throw(u));
      } catch (d) {
        o(d);
      }
    }
    function l(u) {
      u.done ? r(u.value) : n(u.value).then(a, c);
    }
    l((s = s.apply(i, e || [])).next());
  });
};
const wi = (i) => {
  let e;
  return i ? e = i : typeof fetch > "u" ? e = ln : e = fetch, (...t) => e(...t);
}, _i = () => typeof Headers > "u" ? un : Headers, Si = (i, e, t) => {
  const s = wi(t), n = _i();
  return (r, o) => bi(void 0, void 0, void 0, function* () {
    var a;
    const c = (a = yield e()) !== null && a !== void 0 ? a : i;
    let l = new n(o == null ? void 0 : o.headers);
    return l.has("apikey") || l.set("apikey", i), l.has("Authorization") || l.set("Authorization", `Bearer ${c}`), s(r, Object.assign(Object.assign({}, o), { headers: l }));
  });
};
var ki = function(i, e, t, s) {
  function n(r) {
    return r instanceof t ? r : new t(function(o) {
      o(r);
    });
  }
  return new (t || (t = Promise))(function(r, o) {
    function a(u) {
      try {
        l(s.next(u));
      } catch (d) {
        o(d);
      }
    }
    function c(u) {
      try {
        l(s.throw(u));
      } catch (d) {
        o(d);
      }
    }
    function l(u) {
      u.done ? r(u.value) : n(u.value).then(a, c);
    }
    l((s = s.apply(i, e || [])).next());
  });
};
function Ei(i) {
  return i.endsWith("/") ? i : i + "/";
}
function Ci(i, e) {
  var t, s;
  const { db: n, auth: r, realtime: o, global: a } = i, { db: c, auth: l, realtime: u, global: d } = e, h = {
    db: Object.assign(Object.assign({}, c), n),
    auth: Object.assign(Object.assign({}, l), r),
    realtime: Object.assign(Object.assign({}, u), o),
    storage: {},
    global: Object.assign(Object.assign(Object.assign({}, d), a), { headers: Object.assign(Object.assign({}, (t = d == null ? void 0 : d.headers) !== null && t !== void 0 ? t : {}), (s = a == null ? void 0 : a.headers) !== null && s !== void 0 ? s : {}) }),
    accessToken: () => ki(this, void 0, void 0, function* () {
      return "";
    })
  };
  return i.accessToken ? h.accessToken = i.accessToken : delete h.accessToken, h;
}
const Tn = "2.71.1", Oe = 30 * 1e3, Kt = 3, Pt = Kt * Oe, Ti = "http://localhost:9999", Ii = "supabase.auth.token", Ai = { "X-Client-Info": `gotrue-js/${Tn}` }, Ht = "X-Supabase-Api-Version", In = {
  "2024-01-01": {
    timestamp: Date.parse("2024-01-01T00:00:00.0Z"),
    name: "2024-01-01"
  }
}, Pi = /^([a-z0-9_-]{4})*($|[a-z0-9_-]{3}$|[a-z0-9_-]{2}$)$/i, xi = 10 * 60 * 1e3;
class ls extends Error {
  constructor(e, t, s) {
    super(e), this.__isAuthError = !0, this.name = "AuthError", this.status = t, this.code = s;
  }
}
function w(i) {
  return typeof i == "object" && i !== null && "__isAuthError" in i;
}
class Oi extends ls {
  constructor(e, t, s) {
    super(e, t, s), this.name = "AuthApiError", this.status = t, this.code = s;
  }
}
function Ri(i) {
  return w(i) && i.name === "AuthApiError";
}
class An extends ls {
  constructor(e, t) {
    super(e), this.name = "AuthUnknownError", this.originalError = t;
  }
}
class ge extends ls {
  constructor(e, t, s, n) {
    super(e, s, n), this.name = t, this.status = s;
  }
}
class ie extends ge {
  constructor() {
    super("Auth session missing!", "AuthSessionMissingError", 400, void 0);
  }
}
function Li(i) {
  return w(i) && i.name === "AuthSessionMissingError";
}
class tt extends ge {
  constructor() {
    super("Auth session or user missing", "AuthInvalidTokenResponseError", 500, void 0);
  }
}
class st extends ge {
  constructor(e) {
    super(e, "AuthInvalidCredentialsError", 400, void 0);
  }
}
class nt extends ge {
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
function $i(i) {
  return w(i) && i.name === "AuthImplicitGrantRedirectError";
}
class Us extends ge {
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
class Vt extends ge {
  constructor(e, t) {
    super(e, "AuthRetryableFetchError", t, void 0);
  }
}
function xt(i) {
  return w(i) && i.name === "AuthRetryableFetchError";
}
class Fs extends ge {
  constructor(e, t, s) {
    super(e, "AuthWeakPasswordError", t, "weak_password"), this.reasons = s;
  }
}
class Wt extends ge {
  constructor(e) {
    super(e, "AuthInvalidJwtError", 400, "invalid_jwt");
  }
}
const at = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_".split(""), Ms = ` 	
\r=`.split(""), ji = (() => {
  const i = new Array(128);
  for (let e = 0; e < i.length; e += 1)
    i[e] = -1;
  for (let e = 0; e < Ms.length; e += 1)
    i[Ms[e].charCodeAt(0)] = -2;
  for (let e = 0; e < at.length; e += 1)
    i[at[e].charCodeAt(0)] = e;
  return i;
})();
function Bs(i, e, t) {
  if (i !== null)
    for (e.queue = e.queue << 8 | i, e.queuedBits += 8; e.queuedBits >= 6; ) {
      const s = e.queue >> e.queuedBits - 6 & 63;
      t(at[s]), e.queuedBits -= 6;
    }
  else if (e.queuedBits > 0)
    for (e.queue = e.queue << 6 - e.queuedBits, e.queuedBits = 6; e.queuedBits >= 6; ) {
      const s = e.queue >> e.queuedBits - 6 & 63;
      t(at[s]), e.queuedBits -= 6;
    }
}
function Pn(i, e, t) {
  const s = ji[i];
  if (s > -1)
    for (e.queue = e.queue << 6 | s, e.queuedBits += 6; e.queuedBits >= 8; )
      t(e.queue >> e.queuedBits - 8 & 255), e.queuedBits -= 8;
  else {
    if (s === -2)
      return;
    throw new Error(`Invalid Base64-URL character "${String.fromCharCode(i)}"`);
  }
}
function qs(i) {
  const e = [], t = (o) => {
    e.push(String.fromCodePoint(o));
  }, s = {
    utf8seq: 0,
    codepoint: 0
  }, n = { queue: 0, queuedBits: 0 }, r = (o) => {
    Ui(o, s, t);
  };
  for (let o = 0; o < i.length; o += 1)
    Pn(i.charCodeAt(o), n, r);
  return e.join("");
}
function Di(i, e) {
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
function Ni(i, e) {
  for (let t = 0; t < i.length; t += 1) {
    let s = i.charCodeAt(t);
    if (s > 55295 && s <= 56319) {
      const n = (s - 55296) * 1024 & 65535;
      s = (i.charCodeAt(t + 1) - 56320 & 65535 | n) + 65536, t += 1;
    }
    Di(s, e);
  }
}
function Ui(i, e, t) {
  if (e.utf8seq === 0) {
    if (i <= 127) {
      t(i);
      return;
    }
    for (let s = 1; s < 6; s += 1)
      if (!(i >> 7 - s & 1)) {
        e.utf8seq = s;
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
function Fi(i) {
  const e = [], t = { queue: 0, queuedBits: 0 }, s = (n) => {
    e.push(n);
  };
  for (let n = 0; n < i.length; n += 1)
    Pn(i.charCodeAt(n), t, s);
  return new Uint8Array(e);
}
function Mi(i) {
  const e = [];
  return Ni(i, (t) => e.push(t)), new Uint8Array(e);
}
function Bi(i) {
  const e = [], t = { queue: 0, queuedBits: 0 }, s = (n) => {
    e.push(n);
  };
  return i.forEach((n) => Bs(n, t, s)), Bs(null, t, s), e.join("");
}
function qi(i) {
  return Math.round(Date.now() / 1e3) + i;
}
function zi() {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function(i) {
    const e = Math.random() * 16 | 0;
    return (i == "x" ? e : e & 3 | 8).toString(16);
  });
}
const H = () => typeof window < "u" && typeof document < "u", me = {
  tested: !1,
  writable: !1
}, xn = () => {
  if (!H())
    return !1;
  try {
    if (typeof globalThis.localStorage != "object")
      return !1;
  } catch {
    return !1;
  }
  if (me.tested)
    return me.writable;
  const i = `lswt-${Math.random()}${Math.random()}`;
  try {
    globalThis.localStorage.setItem(i, i), globalThis.localStorage.removeItem(i), me.tested = !0, me.writable = !0;
  } catch {
    me.tested = !0, me.writable = !1;
  }
  return me.writable;
};
function Ki(i) {
  const e = {}, t = new URL(i);
  if (t.hash && t.hash[0] === "#")
    try {
      new URLSearchParams(t.hash.substring(1)).forEach((n, r) => {
        e[r] = n;
      });
    } catch {
    }
  return t.searchParams.forEach((s, n) => {
    e[n] = s;
  }), e;
}
const On = (i) => {
  let e;
  return i ? e = i : typeof fetch > "u" ? e = (...t) => Promise.resolve().then(() => Ue).then(({ default: s }) => s(...t)) : e = fetch, (...t) => e(...t);
}, Hi = (i) => typeof i == "object" && i !== null && "status" in i && "ok" in i && "json" in i && typeof i.json == "function", Re = async (i, e, t) => {
  await i.setItem(e, JSON.stringify(t));
}, ye = async (i, e) => {
  const t = await i.getItem(e);
  if (!t)
    return null;
  try {
    return JSON.parse(t);
  } catch {
    return t;
  }
}, re = async (i, e) => {
  await i.removeItem(e);
};
class St {
  constructor() {
    this.promise = new St.promiseConstructor((e, t) => {
      this.resolve = e, this.reject = t;
    });
  }
}
St.promiseConstructor = Promise;
function Ot(i) {
  const e = i.split(".");
  if (e.length !== 3)
    throw new Wt("Invalid JWT structure");
  for (let s = 0; s < e.length; s++)
    if (!Pi.test(e[s]))
      throw new Wt("JWT not in base64url format");
  return {
    // using base64url lib
    header: JSON.parse(qs(e[0])),
    payload: JSON.parse(qs(e[1])),
    signature: Fi(e[2]),
    raw: {
      header: e[0],
      payload: e[1]
    }
  };
}
async function Vi(i) {
  return await new Promise((e) => {
    setTimeout(() => e(null), i);
  });
}
function Wi(i, e) {
  return new Promise((s, n) => {
    (async () => {
      for (let r = 0; r < 1 / 0; r++)
        try {
          const o = await i(r);
          if (!e(r, null, o)) {
            s(o);
            return;
          }
        } catch (o) {
          if (!e(r, o)) {
            n(o);
            return;
          }
        }
    })();
  });
}
function Gi(i) {
  return ("0" + i.toString(16)).substr(-2);
}
function Ji() {
  const e = new Uint32Array(56);
  if (typeof crypto > "u") {
    const t = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~", s = t.length;
    let n = "";
    for (let r = 0; r < 56; r++)
      n += t.charAt(Math.floor(Math.random() * s));
    return n;
  }
  return crypto.getRandomValues(e), Array.from(e, Gi).join("");
}
async function Yi(i) {
  const t = new TextEncoder().encode(i), s = await crypto.subtle.digest("SHA-256", t), n = new Uint8Array(s);
  return Array.from(n).map((r) => String.fromCharCode(r)).join("");
}
async function Xi(i) {
  if (!(typeof crypto < "u" && typeof crypto.subtle < "u" && typeof TextEncoder < "u"))
    return console.warn("WebCrypto API is not supported. Code challenge method will default to use plain instead of sha256."), i;
  const t = await Yi(i);
  return btoa(t).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
async function Ie(i, e, t = !1) {
  const s = Ji();
  let n = s;
  t && (n += "/PASSWORD_RECOVERY"), await Re(i, `${e}-code-verifier`, n);
  const r = await Xi(s);
  return [r, s === r ? "plain" : "s256"];
}
const Qi = /^2[0-9]{3}-(0[1-9]|1[0-2])-(0[1-9]|1[0-9]|2[0-9]|3[0-1])$/i;
function Zi(i) {
  const e = i.headers.get(Ht);
  if (!e || !e.match(Qi))
    return null;
  try {
    return /* @__PURE__ */ new Date(`${e}T00:00:00.0Z`);
  } catch {
    return null;
  }
}
function eo(i) {
  if (!i)
    throw new Error("Missing exp claim");
  const e = Math.floor(Date.now() / 1e3);
  if (i <= e)
    throw new Error("JWT has expired");
}
function to(i) {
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
const so = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
function Ae(i) {
  if (!so.test(i))
    throw new Error("@supabase/auth-js: Expected parameter to be UUID but is not");
}
function Rt() {
  const i = {};
  return new Proxy(i, {
    get: (e, t) => {
      if (t === "__isUserNotAvailableProxy")
        return !0;
      if (typeof t == "symbol") {
        const s = t.toString();
        if (s === "Symbol(Symbol.toPrimitive)" || s === "Symbol(Symbol.toStringTag)" || s === "Symbol(util.inspect.custom)")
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
function zs(i) {
  return JSON.parse(JSON.stringify(i));
}
var no = function(i, e) {
  var t = {};
  for (var s in i) Object.prototype.hasOwnProperty.call(i, s) && e.indexOf(s) < 0 && (t[s] = i[s]);
  if (i != null && typeof Object.getOwnPropertySymbols == "function")
    for (var n = 0, s = Object.getOwnPropertySymbols(i); n < s.length; n++)
      e.indexOf(s[n]) < 0 && Object.prototype.propertyIsEnumerable.call(i, s[n]) && (t[s[n]] = i[s[n]]);
  return t;
};
const ve = (i) => i.msg || i.message || i.error_description || i.error || JSON.stringify(i), ro = [502, 503, 504];
async function Ks(i) {
  var e;
  if (!Hi(i))
    throw new Vt(ve(i), 0);
  if (ro.includes(i.status))
    throw new Vt(ve(i), i.status);
  let t;
  try {
    t = await i.json();
  } catch (r) {
    throw new An(ve(r), r);
  }
  let s;
  const n = Zi(i);
  if (n && n.getTime() >= In["2024-01-01"].timestamp && typeof t == "object" && t && typeof t.code == "string" ? s = t.code : typeof t == "object" && t && typeof t.error_code == "string" && (s = t.error_code), s) {
    if (s === "weak_password")
      throw new Fs(ve(t), i.status, ((e = t.weak_password) === null || e === void 0 ? void 0 : e.reasons) || []);
    if (s === "session_not_found")
      throw new ie();
  } else if (typeof t == "object" && t && typeof t.weak_password == "object" && t.weak_password && Array.isArray(t.weak_password.reasons) && t.weak_password.reasons.length && t.weak_password.reasons.reduce((r, o) => r && typeof o == "string", !0))
    throw new Fs(ve(t), i.status, t.weak_password.reasons);
  throw new Oi(ve(t), i.status || 500, s);
}
const io = (i, e, t, s) => {
  const n = { method: i, headers: (e == null ? void 0 : e.headers) || {} };
  return i === "GET" ? n : (n.headers = Object.assign({ "Content-Type": "application/json;charset=UTF-8" }, e == null ? void 0 : e.headers), n.body = JSON.stringify(s), Object.assign(Object.assign({}, n), t));
};
async function S(i, e, t, s) {
  var n;
  const r = Object.assign({}, s == null ? void 0 : s.headers);
  r[Ht] || (r[Ht] = In["2024-01-01"].name), s != null && s.jwt && (r.Authorization = `Bearer ${s.jwt}`);
  const o = (n = s == null ? void 0 : s.query) !== null && n !== void 0 ? n : {};
  s != null && s.redirectTo && (o.redirect_to = s.redirectTo);
  const a = Object.keys(o).length ? "?" + new URLSearchParams(o).toString() : "", c = await oo(i, e, t + a, {
    headers: r,
    noResolveJson: s == null ? void 0 : s.noResolveJson
  }, {}, s == null ? void 0 : s.body);
  return s != null && s.xform ? s == null ? void 0 : s.xform(c) : { data: Object.assign({}, c), error: null };
}
async function oo(i, e, t, s, n, r) {
  const o = io(e, s, n, r);
  let a;
  try {
    a = await i(t, Object.assign({}, o));
  } catch (c) {
    throw console.error(c), new Vt(ve(c), 0);
  }
  if (a.ok || await Ks(a), s != null && s.noResolveJson)
    return a;
  try {
    return await a.json();
  } catch (c) {
    await Ks(c);
  }
}
function Y(i) {
  var e;
  let t = null;
  uo(i) && (t = Object.assign({}, i), i.expires_at || (t.expires_at = qi(i.expires_in)));
  const s = (e = i.user) !== null && e !== void 0 ? e : i;
  return { data: { session: t, user: s }, error: null };
}
function Hs(i) {
  const e = Y(i);
  return !e.error && i.weak_password && typeof i.weak_password == "object" && Array.isArray(i.weak_password.reasons) && i.weak_password.reasons.length && i.weak_password.message && typeof i.weak_password.message == "string" && i.weak_password.reasons.reduce((t, s) => t && typeof s == "string", !0) && (e.data.weak_password = i.weak_password), e;
}
function ue(i) {
  var e;
  return { data: { user: (e = i.user) !== null && e !== void 0 ? e : i }, error: null };
}
function ao(i) {
  return { data: i, error: null };
}
function co(i) {
  const { action_link: e, email_otp: t, hashed_token: s, redirect_to: n, verification_type: r } = i, o = no(i, ["action_link", "email_otp", "hashed_token", "redirect_to", "verification_type"]), a = {
    action_link: e,
    email_otp: t,
    hashed_token: s,
    redirect_to: n,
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
function lo(i) {
  return i;
}
function uo(i) {
  return i.access_token && i.refresh_token && i.expires_in;
}
const Lt = ["global", "local", "others"];
var ho = function(i, e) {
  var t = {};
  for (var s in i) Object.prototype.hasOwnProperty.call(i, s) && e.indexOf(s) < 0 && (t[s] = i[s]);
  if (i != null && typeof Object.getOwnPropertySymbols == "function")
    for (var n = 0, s = Object.getOwnPropertySymbols(i); n < s.length; n++)
      e.indexOf(s[n]) < 0 && Object.prototype.propertyIsEnumerable.call(i, s[n]) && (t[s[n]] = i[s[n]]);
  return t;
};
class fo {
  constructor({ url: e = "", headers: t = {}, fetch: s }) {
    this.url = e, this.headers = t, this.fetch = On(s), this.mfa = {
      listFactors: this._listFactors.bind(this),
      deleteFactor: this._deleteFactor.bind(this)
    };
  }
  /**
   * Removes a logged-in session.
   * @param jwt A valid, logged-in JWT.
   * @param scope The logout sope.
   */
  async signOut(e, t = Lt[0]) {
    if (Lt.indexOf(t) < 0)
      throw new Error(`@supabase/auth-js: Parameter scope must be one of ${Lt.join(", ")}`);
    try {
      return await S(this.fetch, "POST", `${this.url}/logout?scope=${t}`, {
        headers: this.headers,
        jwt: e,
        noResolveJson: !0
      }), { data: null, error: null };
    } catch (s) {
      if (w(s))
        return { data: null, error: s };
      throw s;
    }
  }
  /**
   * Sends an invite link to an email address.
   * @param email The email address of the user.
   * @param options Additional options to be included when inviting.
   */
  async inviteUserByEmail(e, t = {}) {
    try {
      return await S(this.fetch, "POST", `${this.url}/invite`, {
        body: { email: e, data: t.data },
        headers: this.headers,
        redirectTo: t.redirectTo,
        xform: ue
      });
    } catch (s) {
      if (w(s))
        return { data: { user: null }, error: s };
      throw s;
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
      const { options: t } = e, s = ho(e, ["options"]), n = Object.assign(Object.assign({}, s), t);
      return "newEmail" in s && (n.new_email = s == null ? void 0 : s.newEmail, delete n.newEmail), await S(this.fetch, "POST", `${this.url}/admin/generate_link`, {
        body: n,
        headers: this.headers,
        xform: co,
        redirectTo: t == null ? void 0 : t.redirectTo
      });
    } catch (t) {
      if (w(t))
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
      return await S(this.fetch, "POST", `${this.url}/admin/users`, {
        body: e,
        headers: this.headers,
        xform: ue
      });
    } catch (t) {
      if (w(t))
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
    var t, s, n, r, o, a, c;
    try {
      const l = { nextPage: null, lastPage: 0, total: 0 }, u = await S(this.fetch, "GET", `${this.url}/admin/users`, {
        headers: this.headers,
        noResolveJson: !0,
        query: {
          page: (s = (t = e == null ? void 0 : e.page) === null || t === void 0 ? void 0 : t.toString()) !== null && s !== void 0 ? s : "",
          per_page: (r = (n = e == null ? void 0 : e.perPage) === null || n === void 0 ? void 0 : n.toString()) !== null && r !== void 0 ? r : ""
        },
        xform: lo
      });
      if (u.error)
        throw u.error;
      const d = await u.json(), h = (o = u.headers.get("x-total-count")) !== null && o !== void 0 ? o : 0, f = (c = (a = u.headers.get("link")) === null || a === void 0 ? void 0 : a.split(",")) !== null && c !== void 0 ? c : [];
      return f.length > 0 && (f.forEach((g) => {
        const y = parseInt(g.split(";")[0].split("=")[1].substring(0, 1)), m = JSON.parse(g.split(";")[1].split("=")[1]);
        l[`${m}Page`] = y;
      }), l.total = parseInt(h)), { data: Object.assign(Object.assign({}, d), l), error: null };
    } catch (l) {
      if (w(l))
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
    Ae(e);
    try {
      return await S(this.fetch, "GET", `${this.url}/admin/users/${e}`, {
        headers: this.headers,
        xform: ue
      });
    } catch (t) {
      if (w(t))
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
    Ae(e);
    try {
      return await S(this.fetch, "PUT", `${this.url}/admin/users/${e}`, {
        body: t,
        headers: this.headers,
        xform: ue
      });
    } catch (s) {
      if (w(s))
        return { data: { user: null }, error: s };
      throw s;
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
    Ae(e);
    try {
      return await S(this.fetch, "DELETE", `${this.url}/admin/users/${e}`, {
        headers: this.headers,
        body: {
          should_soft_delete: t
        },
        xform: ue
      });
    } catch (s) {
      if (w(s))
        return { data: { user: null }, error: s };
      throw s;
    }
  }
  async _listFactors(e) {
    Ae(e.userId);
    try {
      const { data: t, error: s } = await S(this.fetch, "GET", `${this.url}/admin/users/${e.userId}/factors`, {
        headers: this.headers,
        xform: (n) => ({ data: { factors: n }, error: null })
      });
      return { data: t, error: s };
    } catch (t) {
      if (w(t))
        return { data: null, error: t };
      throw t;
    }
  }
  async _deleteFactor(e) {
    Ae(e.userId), Ae(e.id);
    try {
      return { data: await S(this.fetch, "DELETE", `${this.url}/admin/users/${e.userId}/factors/${e.id}`, {
        headers: this.headers
      }), error: null };
    } catch (t) {
      if (w(t))
        return { data: null, error: t };
      throw t;
    }
  }
}
function Vs(i = {}) {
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
function po() {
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
const Pe = {
  /**
   * @experimental
   */
  debug: !!(globalThis && xn() && globalThis.localStorage && globalThis.localStorage.getItem("supabase.gotrue-js.locks.debug") === "true")
};
class Rn extends Error {
  constructor(e) {
    super(e), this.isAcquireTimeout = !0;
  }
}
class go extends Rn {
}
async function mo(i, e, t) {
  Pe.debug && console.log("@supabase/gotrue-js: navigatorLock: acquire lock", i, e);
  const s = new globalThis.AbortController();
  return e > 0 && setTimeout(() => {
    s.abort(), Pe.debug && console.log("@supabase/gotrue-js: navigatorLock acquire timed out", i);
  }, e), await Promise.resolve().then(() => globalThis.navigator.locks.request(i, e === 0 ? {
    mode: "exclusive",
    ifAvailable: !0
  } : {
    mode: "exclusive",
    signal: s.signal
  }, async (n) => {
    if (n) {
      Pe.debug && console.log("@supabase/gotrue-js: navigatorLock: acquired", i, n.name);
      try {
        return await t();
      } finally {
        Pe.debug && console.log("@supabase/gotrue-js: navigatorLock: released", i, n.name);
      }
    } else {
      if (e === 0)
        throw Pe.debug && console.log("@supabase/gotrue-js: navigatorLock: not immediately available", i), new go(`Acquiring an exclusive Navigator LockManager lock "${i}" immediately failed`);
      if (Pe.debug)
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
po();
const yo = {
  url: Ti,
  storageKey: Ii,
  autoRefreshToken: !0,
  persistSession: !0,
  detectSessionInUrl: !0,
  headers: Ai,
  flowType: "implicit",
  debug: !1,
  hasCustomAuthorizationHeader: !1
};
async function Ws(i, e, t) {
  return await t();
}
const xe = {};
class Ge {
  /**
   * Create a new client for use in the browser.
   */
  constructor(e) {
    var t, s;
    this.userStorage = null, this.memoryStorage = null, this.stateChangeEmitters = /* @__PURE__ */ new Map(), this.autoRefreshTicker = null, this.visibilityChangedCallback = null, this.refreshingDeferred = null, this.initializePromise = null, this.detectSessionInUrl = !0, this.hasCustomAuthorizationHeader = !1, this.suppressGetSessionWarning = !1, this.lockAcquired = !1, this.pendingInLock = [], this.broadcastChannel = null, this.logger = console.log, this.instanceID = Ge.nextInstanceID, Ge.nextInstanceID += 1, this.instanceID > 0 && H() && console.warn("Multiple GoTrueClient instances detected in the same browser context. It is not an error, but this should be avoided as it may produce undefined behavior when used concurrently under the same storage key.");
    const n = Object.assign(Object.assign({}, yo), e);
    if (this.logDebugMessages = !!n.debug, typeof n.debug == "function" && (this.logger = n.debug), this.persistSession = n.persistSession, this.storageKey = n.storageKey, this.autoRefreshToken = n.autoRefreshToken, this.admin = new fo({
      url: n.url,
      headers: n.headers,
      fetch: n.fetch
    }), this.url = n.url, this.headers = n.headers, this.fetch = On(n.fetch), this.lock = n.lock || Ws, this.detectSessionInUrl = n.detectSessionInUrl, this.flowType = n.flowType, this.hasCustomAuthorizationHeader = n.hasCustomAuthorizationHeader, n.lock ? this.lock = n.lock : H() && (!((t = globalThis == null ? void 0 : globalThis.navigator) === null || t === void 0) && t.locks) ? this.lock = mo : this.lock = Ws, this.jwks || (this.jwks = { keys: [] }, this.jwks_cached_at = Number.MIN_SAFE_INTEGER), this.mfa = {
      verify: this._verify.bind(this),
      enroll: this._enroll.bind(this),
      unenroll: this._unenroll.bind(this),
      challenge: this._challenge.bind(this),
      listFactors: this._listFactors.bind(this),
      challengeAndVerify: this._challengeAndVerify.bind(this),
      getAuthenticatorAssuranceLevel: this._getAuthenticatorAssuranceLevel.bind(this)
    }, this.persistSession ? (n.storage ? this.storage = n.storage : xn() ? this.storage = globalThis.localStorage : (this.memoryStorage = {}, this.storage = Vs(this.memoryStorage)), n.userStorage && (this.userStorage = n.userStorage)) : (this.memoryStorage = {}, this.storage = Vs(this.memoryStorage)), H() && globalThis.BroadcastChannel && this.persistSession && this.storageKey) {
      try {
        this.broadcastChannel = new globalThis.BroadcastChannel(this.storageKey);
      } catch (r) {
        console.error("Failed to create a new BroadcastChannel, multi-tab state changes will not be available", r);
      }
      (s = this.broadcastChannel) === null || s === void 0 || s.addEventListener("message", async (r) => {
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
    return (t = (e = xe[this.storageKey]) === null || e === void 0 ? void 0 : e.jwks) !== null && t !== void 0 ? t : { keys: [] };
  }
  set jwks(e) {
    xe[this.storageKey] = Object.assign(Object.assign({}, xe[this.storageKey]), { jwks: e });
  }
  get jwks_cached_at() {
    var e, t;
    return (t = (e = xe[this.storageKey]) === null || e === void 0 ? void 0 : e.cachedAt) !== null && t !== void 0 ? t : Number.MIN_SAFE_INTEGER;
  }
  set jwks_cached_at(e) {
    xe[this.storageKey] = Object.assign(Object.assign({}, xe[this.storageKey]), { cachedAt: e });
  }
  _debug(...e) {
    return this.logDebugMessages && this.logger(`GoTrueClient@${this.instanceID} (${Tn}) ${(/* @__PURE__ */ new Date()).toISOString()}`, ...e), this;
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
      const t = Ki(window.location.href);
      let s = "none";
      if (this._isImplicitGrantCallback(t) ? s = "implicit" : await this._isPKCECallback(t) && (s = "pkce"), H() && this.detectSessionInUrl && s !== "none") {
        const { data: n, error: r } = await this._getSessionFromURL(t, s);
        if (r) {
          if (this._debug("#_initialize()", "error detecting session from URL", r), $i(r)) {
            const c = (e = r.details) === null || e === void 0 ? void 0 : e.code;
            if (c === "identity_already_exists" || c === "identity_not_found" || c === "single_identity_not_deletable")
              return { error: r };
          }
          return await this._removeSession(), { error: r };
        }
        const { session: o, redirectType: a } = n;
        return this._debug("#_initialize()", "detected session in URL", o, "redirect type", a), await this._saveSession(o), setTimeout(async () => {
          a === "recovery" ? await this._notifyAllSubscribers("PASSWORD_RECOVERY", o) : await this._notifyAllSubscribers("SIGNED_IN", o);
        }, 0), { error: null };
      }
      return await this._recoverAndRefresh(), { error: null };
    } catch (t) {
      return w(t) ? { error: t } : {
        error: new An("Unexpected error during initialization", t)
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
    var t, s, n;
    try {
      const r = await S(this.fetch, "POST", `${this.url}/signup`, {
        headers: this.headers,
        body: {
          data: (s = (t = e == null ? void 0 : e.options) === null || t === void 0 ? void 0 : t.data) !== null && s !== void 0 ? s : {},
          gotrue_meta_security: { captcha_token: (n = e == null ? void 0 : e.options) === null || n === void 0 ? void 0 : n.captchaToken }
        },
        xform: Y
      }), { data: o, error: a } = r;
      if (a || !o)
        return { data: { user: null, session: null }, error: a };
      const c = o.session, l = o.user;
      return o.session && (await this._saveSession(o.session), await this._notifyAllSubscribers("SIGNED_IN", c)), { data: { user: l, session: c }, error: null };
    } catch (r) {
      if (w(r))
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
    var t, s, n;
    try {
      let r;
      if ("email" in e) {
        const { email: u, password: d, options: h } = e;
        let f = null, g = null;
        this.flowType === "pkce" && ([f, g] = await Ie(this.storage, this.storageKey)), r = await S(this.fetch, "POST", `${this.url}/signup`, {
          headers: this.headers,
          redirectTo: h == null ? void 0 : h.emailRedirectTo,
          body: {
            email: u,
            password: d,
            data: (t = h == null ? void 0 : h.data) !== null && t !== void 0 ? t : {},
            gotrue_meta_security: { captcha_token: h == null ? void 0 : h.captchaToken },
            code_challenge: f,
            code_challenge_method: g
          },
          xform: Y
        });
      } else if ("phone" in e) {
        const { phone: u, password: d, options: h } = e;
        r = await S(this.fetch, "POST", `${this.url}/signup`, {
          headers: this.headers,
          body: {
            phone: u,
            password: d,
            data: (s = h == null ? void 0 : h.data) !== null && s !== void 0 ? s : {},
            channel: (n = h == null ? void 0 : h.channel) !== null && n !== void 0 ? n : "sms",
            gotrue_meta_security: { captcha_token: h == null ? void 0 : h.captchaToken }
          },
          xform: Y
        });
      } else
        throw new st("You must provide either an email or phone number and a password");
      const { data: o, error: a } = r;
      if (a || !o)
        return { data: { user: null, session: null }, error: a };
      const c = o.session, l = o.user;
      return o.session && (await this._saveSession(o.session), await this._notifyAllSubscribers("SIGNED_IN", c)), { data: { user: l, session: c }, error: null };
    } catch (r) {
      if (w(r))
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
        t = await S(this.fetch, "POST", `${this.url}/token?grant_type=password`, {
          headers: this.headers,
          body: {
            email: r,
            password: o,
            gotrue_meta_security: { captcha_token: a == null ? void 0 : a.captchaToken }
          },
          xform: Hs
        });
      } else if ("phone" in e) {
        const { phone: r, password: o, options: a } = e;
        t = await S(this.fetch, "POST", `${this.url}/token?grant_type=password`, {
          headers: this.headers,
          body: {
            phone: r,
            password: o,
            gotrue_meta_security: { captcha_token: a == null ? void 0 : a.captchaToken }
          },
          xform: Hs
        });
      } else
        throw new st("You must provide either an email or phone number and a password");
      const { data: s, error: n } = t;
      return n ? { data: { user: null, session: null }, error: n } : !s || !s.session || !s.user ? { data: { user: null, session: null }, error: new tt() } : (s.session && (await this._saveSession(s.session), await this._notifyAllSubscribers("SIGNED_IN", s.session)), {
        data: Object.assign({ user: s.user, session: s.session }, s.weak_password ? { weakPassword: s.weak_password } : null),
        error: n
      });
    } catch (t) {
      if (w(t))
        return { data: { user: null, session: null }, error: t };
      throw t;
    }
  }
  /**
   * Log in an existing user via a third-party provider.
   * This method supports the PKCE flow.
   */
  async signInWithOAuth(e) {
    var t, s, n, r;
    return await this._handleProviderSignIn(e.provider, {
      redirectTo: (t = e.options) === null || t === void 0 ? void 0 : t.redirectTo,
      scopes: (s = e.options) === null || s === void 0 ? void 0 : s.scopes,
      queryParams: (n = e.options) === null || n === void 0 ? void 0 : n.queryParams,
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
    var t, s, n, r, o, a, c, l, u, d, h, f;
    let g, y;
    if ("message" in e)
      g = e.message, y = e.signature;
    else {
      const { chain: m, wallet: b, statement: C, options: v } = e;
      let _;
      if (H())
        if (typeof b == "object")
          _ = b;
        else {
          const k = window;
          if ("solana" in k && typeof k.solana == "object" && ("signIn" in k.solana && typeof k.solana.signIn == "function" || "signMessage" in k.solana && typeof k.solana.signMessage == "function"))
            _ = k.solana;
          else
            throw new Error("@supabase/auth-js: No compatible Solana wallet interface on the window object (window.solana) detected. Make sure the user already has a wallet installed and connected for this app. Prefer passing the wallet interface object directly to signInWithWeb3({ chain: 'solana', wallet: resolvedUserWallet }) instead.");
        }
      else {
        if (typeof b != "object" || !(v != null && v.url))
          throw new Error("@supabase/auth-js: Both wallet and url must be specified in non-browser environments.");
        _ = b;
      }
      const P = new URL((t = v == null ? void 0 : v.url) !== null && t !== void 0 ? t : window.location.href);
      if ("signIn" in _ && _.signIn) {
        const k = await _.signIn(Object.assign(Object.assign(Object.assign({ issuedAt: (/* @__PURE__ */ new Date()).toISOString() }, v == null ? void 0 : v.signInWithSolana), {
          // non-overridable properties
          version: "1",
          domain: P.host,
          uri: P.href
        }), C ? { statement: C } : null));
        let E;
        if (Array.isArray(k) && k[0] && typeof k[0] == "object")
          E = k[0];
        else if (k && typeof k == "object" && "signedMessage" in k && "signature" in k)
          E = k;
        else
          throw new Error("@supabase/auth-js: Wallet method signIn() returned unrecognized value");
        if ("signedMessage" in E && "signature" in E && (typeof E.signedMessage == "string" || E.signedMessage instanceof Uint8Array) && E.signature instanceof Uint8Array)
          g = typeof E.signedMessage == "string" ? E.signedMessage : new TextDecoder().decode(E.signedMessage), y = E.signature;
        else
          throw new Error("@supabase/auth-js: Wallet method signIn() API returned object without signedMessage and signature fields");
      } else {
        if (!("signMessage" in _) || typeof _.signMessage != "function" || !("publicKey" in _) || typeof _ != "object" || !_.publicKey || !("toBase58" in _.publicKey) || typeof _.publicKey.toBase58 != "function")
          throw new Error("@supabase/auth-js: Wallet does not have a compatible signMessage() and publicKey.toBase58() API");
        g = [
          `${P.host} wants you to sign in with your Solana account:`,
          _.publicKey.toBase58(),
          ...C ? ["", C, ""] : [""],
          "Version: 1",
          `URI: ${P.href}`,
          `Issued At: ${(n = (s = v == null ? void 0 : v.signInWithSolana) === null || s === void 0 ? void 0 : s.issuedAt) !== null && n !== void 0 ? n : (/* @__PURE__ */ new Date()).toISOString()}`,
          ...!((r = v == null ? void 0 : v.signInWithSolana) === null || r === void 0) && r.notBefore ? [`Not Before: ${v.signInWithSolana.notBefore}`] : [],
          ...!((o = v == null ? void 0 : v.signInWithSolana) === null || o === void 0) && o.expirationTime ? [`Expiration Time: ${v.signInWithSolana.expirationTime}`] : [],
          ...!((a = v == null ? void 0 : v.signInWithSolana) === null || a === void 0) && a.chainId ? [`Chain ID: ${v.signInWithSolana.chainId}`] : [],
          ...!((c = v == null ? void 0 : v.signInWithSolana) === null || c === void 0) && c.nonce ? [`Nonce: ${v.signInWithSolana.nonce}`] : [],
          ...!((l = v == null ? void 0 : v.signInWithSolana) === null || l === void 0) && l.requestId ? [`Request ID: ${v.signInWithSolana.requestId}`] : [],
          ...!((d = (u = v == null ? void 0 : v.signInWithSolana) === null || u === void 0 ? void 0 : u.resources) === null || d === void 0) && d.length ? [
            "Resources",
            ...v.signInWithSolana.resources.map((E) => `- ${E}`)
          ] : []
        ].join(`
`);
        const k = await _.signMessage(new TextEncoder().encode(g), "utf8");
        if (!k || !(k instanceof Uint8Array))
          throw new Error("@supabase/auth-js: Wallet signMessage() API returned an recognized value");
        y = k;
      }
    }
    try {
      const { data: m, error: b } = await S(this.fetch, "POST", `${this.url}/token?grant_type=web3`, {
        headers: this.headers,
        body: Object.assign({ chain: "solana", message: g, signature: Bi(y) }, !((h = e.options) === null || h === void 0) && h.captchaToken ? { gotrue_meta_security: { captcha_token: (f = e.options) === null || f === void 0 ? void 0 : f.captchaToken } } : null),
        xform: Y
      });
      if (b)
        throw b;
      return !m || !m.session || !m.user ? {
        data: { user: null, session: null },
        error: new tt()
      } : (m.session && (await this._saveSession(m.session), await this._notifyAllSubscribers("SIGNED_IN", m.session)), { data: Object.assign({}, m), error: b });
    } catch (m) {
      if (w(m))
        return { data: { user: null, session: null }, error: m };
      throw m;
    }
  }
  async _exchangeCodeForSession(e) {
    const t = await ye(this.storage, `${this.storageKey}-code-verifier`), [s, n] = (t ?? "").split("/");
    try {
      const { data: r, error: o } = await S(this.fetch, "POST", `${this.url}/token?grant_type=pkce`, {
        headers: this.headers,
        body: {
          auth_code: e,
          code_verifier: s
        },
        xform: Y
      });
      if (await re(this.storage, `${this.storageKey}-code-verifier`), o)
        throw o;
      return !r || !r.session || !r.user ? {
        data: { user: null, session: null, redirectType: null },
        error: new tt()
      } : (r.session && (await this._saveSession(r.session), await this._notifyAllSubscribers("SIGNED_IN", r.session)), { data: Object.assign(Object.assign({}, r), { redirectType: n ?? null }), error: o });
    } catch (r) {
      if (w(r))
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
      const { options: t, provider: s, token: n, access_token: r, nonce: o } = e, a = await S(this.fetch, "POST", `${this.url}/token?grant_type=id_token`, {
        headers: this.headers,
        body: {
          provider: s,
          id_token: n,
          access_token: r,
          nonce: o,
          gotrue_meta_security: { captcha_token: t == null ? void 0 : t.captchaToken }
        },
        xform: Y
      }), { data: c, error: l } = a;
      return l ? { data: { user: null, session: null }, error: l } : !c || !c.session || !c.user ? {
        data: { user: null, session: null },
        error: new tt()
      } : (c.session && (await this._saveSession(c.session), await this._notifyAllSubscribers("SIGNED_IN", c.session)), { data: c, error: l });
    } catch (t) {
      if (w(t))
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
    var t, s, n, r, o;
    try {
      if ("email" in e) {
        const { email: a, options: c } = e;
        let l = null, u = null;
        this.flowType === "pkce" && ([l, u] = await Ie(this.storage, this.storageKey));
        const { error: d } = await S(this.fetch, "POST", `${this.url}/otp`, {
          headers: this.headers,
          body: {
            email: a,
            data: (t = c == null ? void 0 : c.data) !== null && t !== void 0 ? t : {},
            create_user: (s = c == null ? void 0 : c.shouldCreateUser) !== null && s !== void 0 ? s : !0,
            gotrue_meta_security: { captcha_token: c == null ? void 0 : c.captchaToken },
            code_challenge: l,
            code_challenge_method: u
          },
          redirectTo: c == null ? void 0 : c.emailRedirectTo
        });
        return { data: { user: null, session: null }, error: d };
      }
      if ("phone" in e) {
        const { phone: a, options: c } = e, { data: l, error: u } = await S(this.fetch, "POST", `${this.url}/otp`, {
          headers: this.headers,
          body: {
            phone: a,
            data: (n = c == null ? void 0 : c.data) !== null && n !== void 0 ? n : {},
            create_user: (r = c == null ? void 0 : c.shouldCreateUser) !== null && r !== void 0 ? r : !0,
            gotrue_meta_security: { captcha_token: c == null ? void 0 : c.captchaToken },
            channel: (o = c == null ? void 0 : c.channel) !== null && o !== void 0 ? o : "sms"
          }
        });
        return { data: { user: null, session: null, messageId: l == null ? void 0 : l.message_id }, error: u };
      }
      throw new st("You must provide either an email or phone number.");
    } catch (a) {
      if (w(a))
        return { data: { user: null, session: null }, error: a };
      throw a;
    }
  }
  /**
   * Log in a user given a User supplied OTP or TokenHash received through mobile or email.
   */
  async verifyOtp(e) {
    var t, s;
    try {
      let n, r;
      "options" in e && (n = (t = e.options) === null || t === void 0 ? void 0 : t.redirectTo, r = (s = e.options) === null || s === void 0 ? void 0 : s.captchaToken);
      const { data: o, error: a } = await S(this.fetch, "POST", `${this.url}/verify`, {
        headers: this.headers,
        body: Object.assign(Object.assign({}, e), { gotrue_meta_security: { captcha_token: r } }),
        redirectTo: n,
        xform: Y
      });
      if (a)
        throw a;
      if (!o)
        throw new Error("An error occurred on token verification.");
      const c = o.session, l = o.user;
      return c != null && c.access_token && (await this._saveSession(c), await this._notifyAllSubscribers(e.type == "recovery" ? "PASSWORD_RECOVERY" : "SIGNED_IN", c)), { data: { user: l, session: c }, error: null };
    } catch (n) {
      if (w(n))
        return { data: { user: null, session: null }, error: n };
      throw n;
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
    var t, s, n;
    try {
      let r = null, o = null;
      return this.flowType === "pkce" && ([r, o] = await Ie(this.storage, this.storageKey)), await S(this.fetch, "POST", `${this.url}/sso`, {
        body: Object.assign(Object.assign(Object.assign(Object.assign(Object.assign({}, "providerId" in e ? { provider_id: e.providerId } : null), "domain" in e ? { domain: e.domain } : null), { redirect_to: (s = (t = e.options) === null || t === void 0 ? void 0 : t.redirectTo) !== null && s !== void 0 ? s : void 0 }), !((n = e == null ? void 0 : e.options) === null || n === void 0) && n.captchaToken ? { gotrue_meta_security: { captcha_token: e.options.captchaToken } } : null), { skip_http_redirect: !0, code_challenge: r, code_challenge_method: o }),
        headers: this.headers,
        xform: ao
      });
    } catch (r) {
      if (w(r))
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
        const { data: { session: t }, error: s } = e;
        if (s)
          throw s;
        if (!t)
          throw new ie();
        const { error: n } = await S(this.fetch, "GET", `${this.url}/reauthenticate`, {
          headers: this.headers,
          jwt: t.access_token
        });
        return { data: { user: null, session: null }, error: n };
      });
    } catch (e) {
      if (w(e))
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
        const { email: s, type: n, options: r } = e, { error: o } = await S(this.fetch, "POST", t, {
          headers: this.headers,
          body: {
            email: s,
            type: n,
            gotrue_meta_security: { captcha_token: r == null ? void 0 : r.captchaToken }
          },
          redirectTo: r == null ? void 0 : r.emailRedirectTo
        });
        return { data: { user: null, session: null }, error: o };
      } else if ("phone" in e) {
        const { phone: s, type: n, options: r } = e, { data: o, error: a } = await S(this.fetch, "POST", t, {
          headers: this.headers,
          body: {
            phone: s,
            type: n,
            gotrue_meta_security: { captcha_token: r == null ? void 0 : r.captchaToken }
          }
        });
        return { data: { user: null, session: null, messageId: o == null ? void 0 : o.message_id }, error: a };
      }
      throw new st("You must provide either an email or phone number and a type");
    } catch (t) {
      if (w(t))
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
        const s = this.pendingInLock.length ? this.pendingInLock[this.pendingInLock.length - 1] : Promise.resolve(), n = (async () => (await s, await t()))();
        return this.pendingInLock.push((async () => {
          try {
            await n;
          } catch {
          }
        })()), n;
      }
      return await this.lock(`lock:${this.storageKey}`, e, async () => {
        this._debug("#_acquireLock", "lock acquired for storage key", this.storageKey);
        try {
          this.lockAcquired = !0;
          const s = t();
          for (this.pendingInLock.push((async () => {
            try {
              await s;
            } catch {
            }
          })()), await s; this.pendingInLock.length; ) {
            const n = [...this.pendingInLock];
            await Promise.all(n), this.pendingInLock.splice(0, n.length);
          }
          return await s;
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
      const t = await ye(this.storage, this.storageKey);
      if (this._debug("#getSession()", "session from storage", t), t !== null && (this._isValidSession(t) ? e = t : (this._debug("#getSession()", "session from storage is not valid"), await this._removeSession())), !e)
        return { data: { session: null }, error: null };
      const s = e.expires_at ? e.expires_at * 1e3 - Date.now() < Pt : !1;
      if (this._debug("#__loadSession()", `session has${s ? "" : " not"} expired`, "expires_at", e.expires_at), !s) {
        if (this.userStorage) {
          const o = await ye(this.userStorage, this.storageKey + "-user");
          o != null && o.user ? e.user = o.user : e.user = Rt();
        }
        if (this.storage.isServer && e.user) {
          let o = this.suppressGetSessionWarning;
          e = new Proxy(e, {
            get: (c, l, u) => (!o && l === "user" && (console.warn("Using the user object as returned from supabase.auth.getSession() or from some supabase.auth.onAuthStateChange() events could be insecure! This value comes directly from the storage medium (usually cookies on the server) and may not be authentic. Use supabase.auth.getUser() instead which authenticates the data by contacting the Supabase Auth server."), o = !0, this.suppressGetSessionWarning = !0), Reflect.get(c, l, u))
          });
        }
        return { data: { session: e }, error: null };
      }
      const { session: n, error: r } = await this._callRefreshToken(e.refresh_token);
      return r ? { data: { session: null }, error: r } : { data: { session: n }, error: null };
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
      return e ? await S(this.fetch, "GET", `${this.url}/user`, {
        headers: this.headers,
        jwt: e,
        xform: ue
      }) : await this._useSession(async (t) => {
        var s, n, r;
        const { data: o, error: a } = t;
        if (a)
          throw a;
        return !(!((s = o.session) === null || s === void 0) && s.access_token) && !this.hasCustomAuthorizationHeader ? { data: { user: null }, error: new ie() } : await S(this.fetch, "GET", `${this.url}/user`, {
          headers: this.headers,
          jwt: (r = (n = o.session) === null || n === void 0 ? void 0 : n.access_token) !== null && r !== void 0 ? r : void 0,
          xform: ue
        });
      });
    } catch (t) {
      if (w(t))
        return Li(t) && (await this._removeSession(), await re(this.storage, `${this.storageKey}-code-verifier`)), { data: { user: null }, error: t };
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
      return await this._useSession(async (s) => {
        const { data: n, error: r } = s;
        if (r)
          throw r;
        if (!n.session)
          throw new ie();
        const o = n.session;
        let a = null, c = null;
        this.flowType === "pkce" && e.email != null && ([a, c] = await Ie(this.storage, this.storageKey));
        const { data: l, error: u } = await S(this.fetch, "PUT", `${this.url}/user`, {
          headers: this.headers,
          redirectTo: t == null ? void 0 : t.emailRedirectTo,
          body: Object.assign(Object.assign({}, e), { code_challenge: a, code_challenge_method: c }),
          jwt: o.access_token,
          xform: ue
        });
        if (u)
          throw u;
        return o.user = l.user, await this._saveSession(o), await this._notifyAllSubscribers("USER_UPDATED", o), { data: { user: o.user }, error: null };
      });
    } catch (s) {
      if (w(s))
        return { data: { user: null }, error: s };
      throw s;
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
        throw new ie();
      const t = Date.now() / 1e3;
      let s = t, n = !0, r = null;
      const { payload: o } = Ot(e.access_token);
      if (o.exp && (s = o.exp, n = s <= t), n) {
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
          expires_in: s - t,
          expires_at: s
        }, await this._saveSession(r), await this._notifyAllSubscribers("SIGNED_IN", r);
      }
      return { data: { user: r.user, session: r }, error: null };
    } catch (t) {
      if (w(t))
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
        var s;
        if (!e) {
          const { data: o, error: a } = t;
          if (a)
            throw a;
          e = (s = o.session) !== null && s !== void 0 ? s : void 0;
        }
        if (!(e != null && e.refresh_token))
          throw new ie();
        const { session: n, error: r } = await this._callRefreshToken(e.refresh_token);
        return r ? { data: { user: null, session: null }, error: r } : n ? { data: { user: n.user, session: n }, error: null } : { data: { user: null, session: null }, error: null };
      });
    } catch (t) {
      if (w(t))
        return { data: { user: null, session: null }, error: t };
      throw t;
    }
  }
  /**
   * Gets the session data from a URL string
   */
  async _getSessionFromURL(e, t) {
    try {
      if (!H())
        throw new nt("No browser detected.");
      if (e.error || e.error_description || e.error_code)
        throw new nt(e.error_description || "Error in URL with unspecified error_description", {
          error: e.error || "unspecified_error",
          code: e.error_code || "unspecified_code"
        });
      switch (t) {
        case "implicit":
          if (this.flowType === "pkce")
            throw new Us("Not a valid PKCE flow url.");
          break;
        case "pkce":
          if (this.flowType === "implicit")
            throw new nt("Not a valid implicit grant flow url.");
          break;
        default:
      }
      if (t === "pkce") {
        if (this._debug("#_initialize()", "begin", "is PKCE flow", !0), !e.code)
          throw new Us("No code detected.");
        const { data: C, error: v } = await this._exchangeCodeForSession(e.code);
        if (v)
          throw v;
        const _ = new URL(window.location.href);
        return _.searchParams.delete("code"), window.history.replaceState(window.history.state, "", _.toString()), { data: { session: C.session, redirectType: null }, error: null };
      }
      const { provider_token: s, provider_refresh_token: n, access_token: r, refresh_token: o, expires_in: a, expires_at: c, token_type: l } = e;
      if (!r || !a || !o || !l)
        throw new nt("No session defined in URL");
      const u = Math.round(Date.now() / 1e3), d = parseInt(a);
      let h = u + d;
      c && (h = parseInt(c));
      const f = h - u;
      f * 1e3 <= Oe && console.warn(`@supabase/gotrue-js: Session as retrieved from URL expires in ${f}s, should have been closer to ${d}s`);
      const g = h - d;
      u - g >= 120 ? console.warn("@supabase/gotrue-js: Session as retrieved from URL was issued over 120s ago, URL could be stale", g, h, u) : u - g < 0 && console.warn("@supabase/gotrue-js: Session as retrieved from URL was issued in the future? Check the device clock for skew", g, h, u);
      const { data: y, error: m } = await this._getUser(r);
      if (m)
        throw m;
      const b = {
        provider_token: s,
        provider_refresh_token: n,
        access_token: r,
        expires_in: d,
        expires_at: h,
        refresh_token: o,
        token_type: l,
        user: y.user
      };
      return window.location.hash = "", this._debug("#_getSessionFromURL()", "clearing window.location.hash"), { data: { session: b, redirectType: e.type }, error: null };
    } catch (s) {
      if (w(s))
        return { data: { session: null, redirectType: null }, error: s };
      throw s;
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
    const t = await ye(this.storage, `${this.storageKey}-code-verifier`);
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
      var s;
      const { data: n, error: r } = t;
      if (r)
        return { error: r };
      const o = (s = n.session) === null || s === void 0 ? void 0 : s.access_token;
      if (o) {
        const { error: a } = await this.admin.signOut(o, e);
        if (a && !(Ri(a) && (a.status === 404 || a.status === 401 || a.status === 403)))
          return { error: a };
      }
      return e !== "others" && (await this._removeSession(), await re(this.storage, `${this.storageKey}-code-verifier`)), { error: null };
    });
  }
  /**
   * Receive a notification every time an auth event happens.
   * @param callback A callback function to be invoked when an auth event happens.
   */
  onAuthStateChange(e) {
    const t = zi(), s = {
      id: t,
      callback: e,
      unsubscribe: () => {
        this._debug("#unsubscribe()", "state change callback with id removed", t), this.stateChangeEmitters.delete(t);
      }
    };
    return this._debug("#onAuthStateChange()", "registered callback with id", t), this.stateChangeEmitters.set(t, s), (async () => (await this.initializePromise, await this._acquireLock(-1, async () => {
      this._emitInitialSession(t);
    })))(), { data: { subscription: s } };
  }
  async _emitInitialSession(e) {
    return await this._useSession(async (t) => {
      var s, n;
      try {
        const { data: { session: r }, error: o } = t;
        if (o)
          throw o;
        await ((s = this.stateChangeEmitters.get(e)) === null || s === void 0 ? void 0 : s.callback("INITIAL_SESSION", r)), this._debug("INITIAL_SESSION", "callback id", e, "session", r);
      } catch (r) {
        await ((n = this.stateChangeEmitters.get(e)) === null || n === void 0 ? void 0 : n.callback("INITIAL_SESSION", null)), this._debug("INITIAL_SESSION", "callback id", e, "error", r), console.error(r);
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
    let s = null, n = null;
    this.flowType === "pkce" && ([s, n] = await Ie(
      this.storage,
      this.storageKey,
      !0
      // isPasswordRecovery
    ));
    try {
      return await S(this.fetch, "POST", `${this.url}/recover`, {
        body: {
          email: e,
          code_challenge: s,
          code_challenge_method: n,
          gotrue_meta_security: { captcha_token: t.captchaToken }
        },
        headers: this.headers,
        redirectTo: t.redirectTo
      });
    } catch (r) {
      if (w(r))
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
      const { data: t, error: s } = await this.getUser();
      if (s)
        throw s;
      return { data: { identities: (e = t.user.identities) !== null && e !== void 0 ? e : [] }, error: null };
    } catch (t) {
      if (w(t))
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
      const { data: s, error: n } = await this._useSession(async (r) => {
        var o, a, c, l, u;
        const { data: d, error: h } = r;
        if (h)
          throw h;
        const f = await this._getUrlForProvider(`${this.url}/user/identities/authorize`, e.provider, {
          redirectTo: (o = e.options) === null || o === void 0 ? void 0 : o.redirectTo,
          scopes: (a = e.options) === null || a === void 0 ? void 0 : a.scopes,
          queryParams: (c = e.options) === null || c === void 0 ? void 0 : c.queryParams,
          skipBrowserRedirect: !0
        });
        return await S(this.fetch, "GET", f, {
          headers: this.headers,
          jwt: (u = (l = d.session) === null || l === void 0 ? void 0 : l.access_token) !== null && u !== void 0 ? u : void 0
        });
      });
      if (n)
        throw n;
      return H() && !(!((t = e.options) === null || t === void 0) && t.skipBrowserRedirect) && window.location.assign(s == null ? void 0 : s.url), { data: { provider: e.provider, url: s == null ? void 0 : s.url }, error: null };
    } catch (s) {
      if (w(s))
        return { data: { provider: e.provider, url: null }, error: s };
      throw s;
    }
  }
  /**
   * Unlinks an identity from a user by deleting it. The user will no longer be able to sign in with that identity once it's unlinked.
   */
  async unlinkIdentity(e) {
    try {
      return await this._useSession(async (t) => {
        var s, n;
        const { data: r, error: o } = t;
        if (o)
          throw o;
        return await S(this.fetch, "DELETE", `${this.url}/user/identities/${e.identity_id}`, {
          headers: this.headers,
          jwt: (n = (s = r.session) === null || s === void 0 ? void 0 : s.access_token) !== null && n !== void 0 ? n : void 0
        });
      });
    } catch (t) {
      if (w(t))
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
      const s = Date.now();
      return await Wi(async (n) => (n > 0 && await Vi(200 * Math.pow(2, n - 1)), this._debug(t, "refreshing attempt", n), await S(this.fetch, "POST", `${this.url}/token?grant_type=refresh_token`, {
        body: { refresh_token: e },
        headers: this.headers,
        xform: Y
      })), (n, r) => {
        const o = 200 * Math.pow(2, n);
        return r && xt(r) && // retryable only if the request can be sent before the backoff overflows the tick duration
        Date.now() + o - s < Oe;
      });
    } catch (s) {
      if (this._debug(t, "error", s), w(s))
        return { data: { session: null, user: null }, error: s };
      throw s;
    } finally {
      this._debug(t, "end");
    }
  }
  _isValidSession(e) {
    return typeof e == "object" && e !== null && "access_token" in e && "refresh_token" in e && "expires_at" in e;
  }
  async _handleProviderSignIn(e, t) {
    const s = await this._getUrlForProvider(`${this.url}/authorize`, e, {
      redirectTo: t.redirectTo,
      scopes: t.scopes,
      queryParams: t.queryParams
    });
    return this._debug("#_handleProviderSignIn()", "provider", e, "options", t, "url", s), H() && !t.skipBrowserRedirect && window.location.assign(s), { data: { provider: e, url: s }, error: null };
  }
  /**
   * Recovers the session from LocalStorage and refreshes the token
   * Note: this method is async to accommodate for AsyncStorage e.g. in React native.
   */
  async _recoverAndRefresh() {
    var e, t;
    const s = "#_recoverAndRefresh()";
    this._debug(s, "begin");
    try {
      const n = await ye(this.storage, this.storageKey);
      if (n && this.userStorage) {
        let o = await ye(this.userStorage, this.storageKey + "-user");
        !this.storage.isServer && Object.is(this.storage, this.userStorage) && !o && (o = { user: n.user }, await Re(this.userStorage, this.storageKey + "-user", o)), n.user = (e = o == null ? void 0 : o.user) !== null && e !== void 0 ? e : Rt();
      } else if (n && !n.user && !n.user) {
        const o = await ye(this.storage, this.storageKey + "-user");
        o && (o != null && o.user) ? (n.user = o.user, await re(this.storage, this.storageKey + "-user"), await Re(this.storage, this.storageKey, n)) : n.user = Rt();
      }
      if (this._debug(s, "session from storage", n), !this._isValidSession(n)) {
        this._debug(s, "session is not valid"), n !== null && await this._removeSession();
        return;
      }
      const r = ((t = n.expires_at) !== null && t !== void 0 ? t : 1 / 0) * 1e3 - Date.now() < Pt;
      if (this._debug(s, `session has${r ? "" : " not"} expired with margin of ${Pt}s`), r) {
        if (this.autoRefreshToken && n.refresh_token) {
          const { error: o } = await this._callRefreshToken(n.refresh_token);
          o && (console.error(o), xt(o) || (this._debug(s, "refresh failed with a non-retryable error, removing the session", o), await this._removeSession()));
        }
      } else if (n.user && n.user.__isUserNotAvailableProxy === !0)
        try {
          const { data: o, error: a } = await this._getUser(n.access_token);
          !a && (o != null && o.user) ? (n.user = o.user, await this._saveSession(n), await this._notifyAllSubscribers("SIGNED_IN", n)) : this._debug(s, "could not get user data, skipping SIGNED_IN notification");
        } catch (o) {
          console.error("Error getting user data:", o), this._debug(s, "error getting user data, skipping SIGNED_IN notification", o);
        }
      else
        await this._notifyAllSubscribers("SIGNED_IN", n);
    } catch (n) {
      this._debug(s, "error", n), console.error(n);
      return;
    } finally {
      this._debug(s, "end");
    }
  }
  async _callRefreshToken(e) {
    var t, s;
    if (!e)
      throw new ie();
    if (this.refreshingDeferred)
      return this.refreshingDeferred.promise;
    const n = `#_callRefreshToken(${e.substring(0, 5)}...)`;
    this._debug(n, "begin");
    try {
      this.refreshingDeferred = new St();
      const { data: r, error: o } = await this._refreshAccessToken(e);
      if (o)
        throw o;
      if (!r.session)
        throw new ie();
      await this._saveSession(r.session), await this._notifyAllSubscribers("TOKEN_REFRESHED", r.session);
      const a = { session: r.session, error: null };
      return this.refreshingDeferred.resolve(a), a;
    } catch (r) {
      if (this._debug(n, "error", r), w(r)) {
        const o = { session: null, error: r };
        return xt(r) || await this._removeSession(), (t = this.refreshingDeferred) === null || t === void 0 || t.resolve(o), o;
      }
      throw (s = this.refreshingDeferred) === null || s === void 0 || s.reject(r), r;
    } finally {
      this.refreshingDeferred = null, this._debug(n, "end");
    }
  }
  async _notifyAllSubscribers(e, t, s = !0) {
    const n = `#_notifyAllSubscribers(${e})`;
    this._debug(n, "begin", t, `broadcast = ${s}`);
    try {
      this.broadcastChannel && s && this.broadcastChannel.postMessage({ event: e, session: t });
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
      this._debug(n, "end");
    }
  }
  /**
   * set currentSession and currentUser
   * process to _startAutoRefreshToken if possible
   */
  async _saveSession(e) {
    this._debug("#_saveSession()", e), this.suppressGetSessionWarning = !0;
    const t = Object.assign({}, e), s = t.user && t.user.__isUserNotAvailableProxy === !0;
    if (this.userStorage) {
      !s && t.user && await Re(this.userStorage, this.storageKey + "-user", {
        user: t.user
      });
      const n = Object.assign({}, t);
      delete n.user;
      const r = zs(n);
      await Re(this.storage, this.storageKey, r);
    } else {
      const n = zs(t);
      await Re(this.storage, this.storageKey, n);
    }
  }
  async _removeSession() {
    this._debug("#_removeSession()"), await re(this.storage, this.storageKey), await re(this.storage, this.storageKey + "-code-verifier"), await re(this.storage, this.storageKey + "-user"), this.userStorage && await re(this.userStorage, this.storageKey + "-user"), await this._notifyAllSubscribers("SIGNED_OUT", null);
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
      e && H() && (window != null && window.removeEventListener) && window.removeEventListener("visibilitychange", e);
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
    const e = setInterval(() => this._autoRefreshTokenTick(), Oe);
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
              const { data: { session: s } } = t;
              if (!s || !s.refresh_token || !s.expires_at) {
                this._debug("#_autoRefreshTokenTick()", "no session");
                return;
              }
              const n = Math.floor((s.expires_at * 1e3 - e) / Oe);
              this._debug("#_autoRefreshTokenTick()", `access token expires in ${n} ticks, a tick lasts ${Oe}ms, refresh threshold is ${Kt} ticks`), n <= Kt && await this._callRefreshToken(s.refresh_token);
            });
          } catch (t) {
            console.error("Auto refresh tick failed with error. This is likely a transient error.", t);
          }
        } finally {
          this._debug("#_autoRefreshTokenTick()", "end");
        }
      });
    } catch (e) {
      if (e.isAcquireTimeout || e instanceof Rn)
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
    if (this._debug("#_handleVisibilityChange()"), !H() || !(window != null && window.addEventListener))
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
  async _getUrlForProvider(e, t, s) {
    const n = [`provider=${encodeURIComponent(t)}`];
    if (s != null && s.redirectTo && n.push(`redirect_to=${encodeURIComponent(s.redirectTo)}`), s != null && s.scopes && n.push(`scopes=${encodeURIComponent(s.scopes)}`), this.flowType === "pkce") {
      const [r, o] = await Ie(this.storage, this.storageKey), a = new URLSearchParams({
        code_challenge: `${encodeURIComponent(r)}`,
        code_challenge_method: `${encodeURIComponent(o)}`
      });
      n.push(a.toString());
    }
    if (s != null && s.queryParams) {
      const r = new URLSearchParams(s.queryParams);
      n.push(r.toString());
    }
    return s != null && s.skipBrowserRedirect && n.push(`skip_http_redirect=${s.skipBrowserRedirect}`), `${e}?${n.join("&")}`;
  }
  async _unenroll(e) {
    try {
      return await this._useSession(async (t) => {
        var s;
        const { data: n, error: r } = t;
        return r ? { data: null, error: r } : await S(this.fetch, "DELETE", `${this.url}/factors/${e.factorId}`, {
          headers: this.headers,
          jwt: (s = n == null ? void 0 : n.session) === null || s === void 0 ? void 0 : s.access_token
        });
      });
    } catch (t) {
      if (w(t))
        return { data: null, error: t };
      throw t;
    }
  }
  async _enroll(e) {
    try {
      return await this._useSession(async (t) => {
        var s, n;
        const { data: r, error: o } = t;
        if (o)
          return { data: null, error: o };
        const a = Object.assign({ friendly_name: e.friendlyName, factor_type: e.factorType }, e.factorType === "phone" ? { phone: e.phone } : { issuer: e.issuer }), { data: c, error: l } = await S(this.fetch, "POST", `${this.url}/factors`, {
          body: a,
          headers: this.headers,
          jwt: (s = r == null ? void 0 : r.session) === null || s === void 0 ? void 0 : s.access_token
        });
        return l ? { data: null, error: l } : (e.factorType === "totp" && (!((n = c == null ? void 0 : c.totp) === null || n === void 0) && n.qr_code) && (c.totp.qr_code = `data:image/svg+xml;utf-8,${c.totp.qr_code}`), { data: c, error: null });
      });
    } catch (t) {
      if (w(t))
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
          var s;
          const { data: n, error: r } = t;
          if (r)
            return { data: null, error: r };
          const { data: o, error: a } = await S(this.fetch, "POST", `${this.url}/factors/${e.factorId}/verify`, {
            body: { code: e.code, challenge_id: e.challengeId },
            headers: this.headers,
            jwt: (s = n == null ? void 0 : n.session) === null || s === void 0 ? void 0 : s.access_token
          });
          return a ? { data: null, error: a } : (await this._saveSession(Object.assign({ expires_at: Math.round(Date.now() / 1e3) + o.expires_in }, o)), await this._notifyAllSubscribers("MFA_CHALLENGE_VERIFIED", o), { data: o, error: a });
        });
      } catch (t) {
        if (w(t))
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
          var s;
          const { data: n, error: r } = t;
          return r ? { data: null, error: r } : await S(this.fetch, "POST", `${this.url}/factors/${e.factorId}/challenge`, {
            body: { channel: e.channel },
            headers: this.headers,
            jwt: (s = n == null ? void 0 : n.session) === null || s === void 0 ? void 0 : s.access_token
          });
        });
      } catch (t) {
        if (w(t))
          return { data: null, error: t };
        throw t;
      }
    });
  }
  /**
   * {@see GoTrueMFAApi#challengeAndVerify}
   */
  async _challengeAndVerify(e) {
    const { data: t, error: s } = await this._challenge({
      factorId: e.factorId
    });
    return s ? { data: null, error: s } : await this._verify({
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
    const s = (e == null ? void 0 : e.factors) || [], n = s.filter((o) => o.factor_type === "totp" && o.status === "verified"), r = s.filter((o) => o.factor_type === "phone" && o.status === "verified");
    return {
      data: {
        all: s,
        totp: n,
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
      var t, s;
      const { data: { session: n }, error: r } = e;
      if (r)
        return { data: null, error: r };
      if (!n)
        return {
          data: { currentLevel: null, nextLevel: null, currentAuthenticationMethods: [] },
          error: null
        };
      const { payload: o } = Ot(n.access_token);
      let a = null;
      o.aal && (a = o.aal);
      let c = a;
      ((s = (t = n.user.factors) === null || t === void 0 ? void 0 : t.filter((d) => d.status === "verified")) !== null && s !== void 0 ? s : []).length > 0 && (c = "aal2");
      const u = o.amr || [];
      return { data: { currentLevel: a, nextLevel: c, currentAuthenticationMethods: u }, error: null };
    }));
  }
  async fetchJwk(e, t = { keys: [] }) {
    let s = t.keys.find((a) => a.kid === e);
    if (s)
      return s;
    const n = Date.now();
    if (s = this.jwks.keys.find((a) => a.kid === e), s && this.jwks_cached_at + xi > n)
      return s;
    const { data: r, error: o } = await S(this.fetch, "GET", `${this.url}/.well-known/jwks.json`, {
      headers: this.headers
    });
    if (o)
      throw o;
    return !r.keys || r.keys.length === 0 || (this.jwks = r, this.jwks_cached_at = n, s = r.keys.find((a) => a.kid === e), !s) ? null : s;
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
      let s = e;
      if (!s) {
        const { data: f, error: g } = await this.getSession();
        if (g || !f.session)
          return { data: null, error: g };
        s = f.session.access_token;
      }
      const { header: n, payload: r, signature: o, raw: { header: a, payload: c } } = Ot(s);
      t != null && t.allowExpired || eo(r.exp);
      const l = !n.alg || n.alg.startsWith("HS") || !n.kid || !("crypto" in globalThis && "subtle" in globalThis.crypto) ? null : await this.fetchJwk(n.kid, t != null && t.keys ? { keys: t.keys } : t == null ? void 0 : t.jwks);
      if (!l) {
        const { error: f } = await this.getUser(s);
        if (f)
          throw f;
        return {
          data: {
            claims: r,
            header: n,
            signature: o
          },
          error: null
        };
      }
      const u = to(n.alg), d = await crypto.subtle.importKey("jwk", l, u, !0, [
        "verify"
      ]);
      if (!await crypto.subtle.verify(u, d, o, Mi(`${a}.${c}`)))
        throw new Wt("Invalid JWT signature");
      return {
        data: {
          claims: r,
          header: n,
          signature: o
        },
        error: null
      };
    } catch (s) {
      if (w(s))
        return { data: null, error: s };
      throw s;
    }
  }
}
Ge.nextInstanceID = 0;
const vo = Ge;
class bo extends vo {
  constructor(e) {
    super(e);
  }
}
var wo = function(i, e, t, s) {
  function n(r) {
    return r instanceof t ? r : new t(function(o) {
      o(r);
    });
  }
  return new (t || (t = Promise))(function(r, o) {
    function a(u) {
      try {
        l(s.next(u));
      } catch (d) {
        o(d);
      }
    }
    function c(u) {
      try {
        l(s.throw(u));
      } catch (d) {
        o(d);
      }
    }
    function l(u) {
      u.done ? r(u.value) : n(u.value).then(a, c);
    }
    l((s = s.apply(i, e || [])).next());
  });
};
class _o {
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
  constructor(e, t, s) {
    var n, r, o;
    if (this.supabaseUrl = e, this.supabaseKey = t, !e)
      throw new Error("supabaseUrl is required.");
    if (!t)
      throw new Error("supabaseKey is required.");
    const a = Ei(e), c = new URL(a);
    this.realtimeUrl = new URL("realtime/v1", c), this.realtimeUrl.protocol = this.realtimeUrl.protocol.replace("http", "ws"), this.authUrl = new URL("auth/v1", c), this.storageUrl = new URL("storage/v1", c), this.functionsUrl = new URL("functions/v1", c);
    const l = `sb-${c.hostname.split(".")[0]}-auth-token`, u = {
      db: mi,
      realtime: vi,
      auth: Object.assign(Object.assign({}, yi), { storageKey: l }),
      global: gi
    }, d = Ci(s ?? {}, u);
    this.storageKey = (n = d.auth.storageKey) !== null && n !== void 0 ? n : "", this.headers = (r = d.global.headers) !== null && r !== void 0 ? r : {}, d.accessToken ? (this.accessToken = d.accessToken, this.auth = new Proxy({}, {
      get: (h, f) => {
        throw new Error(`@supabase/supabase-js: Supabase Client is configured with the accessToken option, accessing supabase.auth.${String(f)} is not possible`);
      }
    })) : this.auth = this._initSupabaseAuthClient((o = d.auth) !== null && o !== void 0 ? o : {}, this.headers, d.global.fetch), this.fetch = Si(t, this._getAccessToken.bind(this), d.global.fetch), this.realtime = this._initRealtimeClient(Object.assign({ headers: this.headers, accessToken: this._getAccessToken.bind(this) }, d.realtime)), this.rest = new Ur(new URL("rest/v1", c).href, {
      headers: this.headers,
      schema: d.db.schema,
      fetch: this.fetch
    }), this.storage = new hi(this.storageUrl.href, this.headers, this.fetch, s == null ? void 0 : s.storage), d.accessToken || this._listenForAuthEvents();
  }
  /**
   * Supabase Functions allows you to deploy and invoke edge functions.
   */
  get functions() {
    return new fr(this.functionsUrl.href, {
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
  rpc(e, t = {}, s = {}) {
    return this.rest.rpc(e, t, s);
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
    return wo(this, void 0, void 0, function* () {
      if (this.accessToken)
        return yield this.accessToken();
      const { data: s } = yield this.auth.getSession();
      return (t = (e = s.session) === null || e === void 0 ? void 0 : e.access_token) !== null && t !== void 0 ? t : null;
    });
  }
  _initSupabaseAuthClient({ autoRefreshToken: e, persistSession: t, detectSessionInUrl: s, storage: n, storageKey: r, flowType: o, lock: a, debug: c }, l, u) {
    const d = {
      Authorization: `Bearer ${this.supabaseKey}`,
      apikey: `${this.supabaseKey}`
    };
    return new bo({
      url: this.authUrl.href,
      headers: Object.assign(Object.assign({}, d), l),
      storageKey: r,
      autoRefreshToken: e,
      persistSession: t,
      detectSessionInUrl: s,
      storage: n,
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
    return new Zr(this.realtimeUrl.href, Object.assign(Object.assign({}, e), { params: Object.assign({ apikey: this.supabaseKey }, e == null ? void 0 : e.params) }));
  }
  _listenForAuthEvents() {
    return this.auth.onAuthStateChange((t, s) => {
      this._handleTokenChanged(t, "CLIENT", s == null ? void 0 : s.access_token);
    });
  }
  _handleTokenChanged(e, t, s) {
    (e === "TOKEN_REFRESHED" || e === "SIGNED_IN") && this.changedAccessToken !== s ? this.changedAccessToken = s : e === "SIGNED_OUT" && (this.realtime.setAuth(), t == "STORAGE" && this.auth.signOut(), this.changedAccessToken = void 0);
  }
}
const So = (i, e, t) => new _o(i, e, t);
function ko() {
  if (typeof window < "u" || typeof process > "u" || process.version === void 0 || process.version === null)
    return !1;
  const i = process.version.match(/^v(\d+)\./);
  return i ? parseInt(i[1], 10) <= 18 : !1;
}
ko() && console.warn("⚠️  Node.js 18 and below are deprecated and will no longer be supported in future versions of @supabase/supabase-js. Please upgrade to Node.js 20 or later. For more information, visit: https://github.com/orgs/supabase/discussions/37217");
const ae = class ae {
  constructor(e, t) {
    p(this, "client");
    p(this, "url");
    const s = e || "https://yoflhmaayrceswiwvxba.supabase.co", n = t || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlvZmxobWFheXJjZXN3aXd2eGJhIiwicm9sZSI6ImFub24iLCJpYXQiOjE2NzI5MzQ4MzUsImV4cCI6MTk4ODUxMDgzNX0.dq8OdZylVnB1Gwa_nYLALxUHk2NOPmRlhS_YbA7E8pg";
    this.url = s, this.client = So(s, n, {
      global: { fetch: ae.fetchKeepingEventsAlive }
    });
  }
  /**
   * Events are often sent just before the page navigates away (a restored
   * cart continuing to checkout, a tracked link redirecting). `keepalive`
   * lets those requests finish after the page is gone. Only for the small
   * `create-event` calls: browsers cap keepalive bodies at 64 kB.
   */
  static fetchKeepingEventsAlive(e, t) {
    const s = typeof e == "string" ? e : e instanceof URL ? e.href : e.url;
    return fetch(
      e,
      s.includes("/functions/v1/create-event") ? { ...t, keepalive: !0 } : t
    );
  }
  async getCheckoutCampaign(e) {
    const t = `${this.url}|${e}`, s = ae.campaigns.get(t);
    if (s)
      return s;
    const n = this.fetchCheckoutCampaign(e);
    ae.campaigns.set(t, n);
    const r = await n;
    return r || ae.campaigns.delete(t), r;
  }
  /** For tests: forget every campaign read so far. */
  static clearCampaignCache() {
    ae.campaigns.clear();
  }
  async fetchCheckoutCampaign(e) {
    try {
      const { data: t, error: s } = await this.client.from("organizations_checkout_campaigns").select("*").eq("id", e).single();
      return s ? (console.error("Error fetching checkout campaign:", s), null) : t;
    } catch (t) {
      return console.error("Error fetching checkout campaign:", t), null;
    }
  }
  async submitCartSession(e) {
    try {
      const t = localStorage.getItem("ei_test"), s = {};
      t === "true" && (s.is_test = !0);
      const { data: n, error: r } = await this.client.functions.invoke(
        "cart-checkout-session",
        {
          body: { ...e, config: s }
        }
      );
      return r ? (console.error(
        "Error calling cart-checkout-session function:",
        r
      ), null) : n;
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
  async getCartRestore(e, t, s, n) {
    var l;
    const { data: r, error: o } = await this.client.functions.invoke(
      "get-checkout-session-restore",
      {
        body: {
          id_short_encoded: e,
          restore_token: t ?? void 0,
          organization_id: s,
          checkout_campaign_id: n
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
      const { data: t, error: s } = await this.client.from("organizations_pipelines_campaigns").select("*").eq("id", e).single();
      return s ? (console.error("Error fetching pipeline campaign:", s), null) : t;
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
p(ae, "campaigns", /* @__PURE__ */ new Map());
let _e = ae;
const N = class N {
  constructor(e) {
    this.channelId = e;
  }
  getToken() {
    var s;
    if (typeof document > "u")
      return null;
    const t = `; ${document.cookie}`.split(`; ${N.TOKEN_COOKIE}=`);
    return t.length === 2 && ((s = t.pop()) == null ? void 0 : s.split(";").shift()) || null;
  }
  /**
   * BookVisit issues a fresh token shortly after its app boots, so on a
   * restore link the cookie may not exist yet. Resolves null on abort.
   */
  waitForToken(e) {
    return new Promise((t) => {
      const s = () => {
        if (e.aborted) {
          t(null);
          return;
        }
        const n = this.getToken();
        if (n) {
          t(n);
          return;
        }
        setTimeout(s, N.TOKEN_POLL_MS);
      };
      s();
    });
  }
  async getBasket(e) {
    return this.request(
      `${N.BASKET_PATH}?IncludePaymentHistory=false&ChannelId=${encodeURIComponent(this.channelId)}`,
      { method: "GET" },
      e
    );
  }
  static basketHasRooms(e) {
    var s, n;
    const t = (n = (s = e == null ? void 0 : e.booking) == null ? void 0 : s.bookingData) == null ? void 0 : n.rooms;
    return Array.isArray(t) && t.length > 0;
  }
  async search(e, t) {
    const s = await this.request(
      N.SEARCH_PATH,
      {
        method: "POST",
        body: JSON.stringify({
          startDate: e.startDate,
          endDate: e.endDate,
          roomConfigs: e.roomConfigs,
          filter: {
            ...N.SEARCH_FILTER,
            ...e.promoCode ? { promoCode: e.promoCode } : {}
          },
          channelId: this.channelId
        })
      },
      t
    ), n = this.text(s == null ? void 0 : s.resultId);
    return !s || !n ? null : { resultId: n, hits: this.parseSearchHits(s) };
  }
  /**
   * Add one searched room to the basket. The first room of a basket is
   * added with `useExistingBasket: false`, which creates the basket.
   */
  async addRoom(e, t, s, n) {
    const r = await this.request(
      N.ADD_ROOM_PATH,
      {
        method: "PATCH",
        body: JSON.stringify({
          hitkey: e,
          nrOfUnits: 1,
          resultId: t,
          useExistingBasket: s,
          channelId: this.channelId
        })
      },
      n
    );
    return (r == null ? void 0 : r.success) !== !0 ? (r && console.error("BookVisit could not add room:", r.errorString), !1) : !0;
  }
  async request(e, t, s) {
    const n = this.getToken();
    if (!n)
      return console.warn("BookVisit JWT token not found in cookies"), null;
    try {
      const r = await fetch(`${N.API_BASE}${e}`, {
        ...t,
        credentials: "include",
        signal: s,
        headers: {
          authorization: `Bearer ${n}`,
          ...t.body ? { "content-type": "application/json" } : {}
        }
      });
      return r.ok ? await r.json() : (console.error(
        `BookVisit API error: ${r.status} ${r.statusText}`
      ), null);
    } catch (r) {
      return s != null && s.aborted || console.error(`BookVisit request to ${e} failed:`, r), null;
    }
  }
  /**
   * One entry per bookable `hitKey`: `roomsResult[].rateAlternatives[]
   * .ratesPerRoomConfig[]`. Member-only rates (`isLocked`) and packages
   * are left out, since the visitor cannot book them as a plain room.
   */
  parseSearchHits(e) {
    const t = /* @__PURE__ */ new Map();
    for (const n of Array.isArray(e == null ? void 0 : e.ratePlanContent) ? e.ratePlanContent : []) {
      const r = this.text((n == null ? void 0 : n.ratePlanId) ?? (n == null ? void 0 : n.id)), o = this.text(n == null ? void 0 : n.name);
      r && o && t.set(r, o);
    }
    const s = [];
    for (const n of Array.isArray(e == null ? void 0 : e.roomsResult) ? e.roomsResult : []) {
      const r = this.text(n == null ? void 0 : n.roomId);
      if (!(!r || n != null && n.isPackage))
        for (const o of Array.isArray(n.rateAlternatives) ? n.rateAlternatives : []) {
          if (o != null && o.packageId) continue;
          const a = this.text((o == null ? void 0 : o.rateplanId) ?? (o == null ? void 0 : o.ratePlanId)), c = (a ? t.get(a) : void 0) ?? this.text(o == null ? void 0 : o.displayName), l = this.text(o == null ? void 0 : o.currency) ?? this.text(e == null ? void 0 : e.currencyCode);
          for (const u of Array.isArray(o.ratesPerRoomConfig) ? o.ratesPerRoomConfig : []) {
            const d = this.text(u == null ? void 0 : u.hitKey);
            !d || (u == null ? void 0 : u.isLocked) === !0 || s.push({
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
    return s;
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
p(N, "API_BASE", "https://restapi.bookvisit.com"), p(N, "BASKET_PATH", "/baskets/basket-v1"), p(N, "SEARCH_PATH", "/accommodation/search-v1"), p(N, "ADD_ROOM_PATH", "/baskets/rooms/add-v1"), p(N, "TOKEN_COOKIE", "bv_jwt"), p(N, "TOKEN_POLL_MS", 200), p(N, "SEARCH_FILTER", {
  roomContent: "Full",
  packageContent: "Full",
  addOnContent: "Full",
  includeFullyBooked: !1,
  includeRooms: !0,
  includePackages: !1,
  includeSearchResultAlerts: !0
});
let Je = N;
const A = class A {
  constructor() {
    p(this, "stopWaiting");
  }
  /** The usable parts of a stored contact, or null when there are none. */
  static clean(e, t, s) {
    const n = {}, r = e == null ? void 0 : e.trim();
    r && A.EMAIL_PATTERN.test(r) && (n.email = r);
    const o = t == null ? void 0 : t.replace(/[^\d+]/g, "");
    if (o && o.replace(/\D/g, "").length >= 4) {
      n.phone = o;
      const a = s == null ? void 0 : s.replace(/\D/g, "");
      a && (n.phoneCountryCode = a);
    }
    return n.email || n.phone ? n : null;
  }
  fill(e) {
    A.waiting.forEach((c) => {
      var l;
      return (l = c.stopWaiting) == null ? void 0 : l.call(c);
    });
    const t = this.targets(e), s = (c) => {
      c.target && A.visitorFields.add(c.target);
    };
    document.addEventListener("pointerdown", s, !0), document.addEventListener("keydown", s, !0);
    const n = () => t.forEach((c) => this.fillTarget(c, e));
    n();
    const r = setInterval(n, A.CHECK_EVERY_MS), o = setTimeout(() => a(), A.WAIT_MS), a = () => {
      clearInterval(r), clearTimeout(o), document.removeEventListener("pointerdown", s, !0), document.removeEventListener("keydown", s, !0), this.stopWaiting = void 0, A.waiting.delete(this);
    };
    this.stopWaiting = a, A.waiting.add(this);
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
      const a = this.find(A.EMAIL_FIELD);
      a && this.setIfEmpty(a, t.email);
      return;
    }
    const { countryCode: s, number: n } = A.splitPhone(t), r = this.find(A.NATIONAL_FIELD);
    if (r) {
      const a = this.find(A.COUNTRY_CODE_FIELD);
      a && s && this.setIfEmpty(a, s), this.setIfEmpty(r, n);
      return;
    }
    const o = this.find(A.PHONE_FIELD);
    o && this.setIfEmpty(o, s ? `+${s}${n}` : n);
  }
  /** "+4712345678" with no separate code is kept whole as the number. */
  static splitPhone(e) {
    const t = e.phone;
    if (!e.phoneCountryCode)
      return { countryCode: null, number: t };
    const s = e.phoneCountryCode, n = t.replace(/\D/g, ""), r = t.startsWith("+") && n.startsWith(s) ? n.slice(s.length) : n;
    return { countryCode: s, number: r };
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
    var n;
    if (A.visitorFields.has(e))
      return;
    if (e.value) {
      const r = A.filledFields.get(e);
      if (r === void 0) {
        A.visitorFields.add(e);
        return;
      }
      if (r !== e.value || e.value === t) return;
    }
    A.filledFields.set(e, t);
    const s = (n = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value"
    )) == null ? void 0 : n.set;
    s ? s.call(e, t) : e.value = t, e.dispatchEvent(new Event("input", { bubbles: !0 })), e.dispatchEvent(new Event("change", { bubbles: !0 }));
  }
};
p(A, "WAIT_MS", 2e4), p(A, "CHECK_EVERY_MS", 250), p(A, "EMAIL_PATTERN", /^[^\s@]+@[^\s@]+\.[^\s@]+$/), p(A, "EMAIL_FIELD", 'input[type="email"]'), p(A, "COUNTRY_CODE_FIELD", 'input[autocomplete="tel-country-code"]'), p(A, "NATIONAL_FIELD", 'input[autocomplete="tel-national"]'), p(A, "PHONE_FIELD", 'input[type="tel"]'), // Shared by every prefill on the page (search e-mail, cart restore, our
// contact section): a value one of them filled must not look like the
// visitor's own to the next.
/** Fields the visitor interacted with, or that held a value of theirs. */
p(A, "visitorFields", /* @__PURE__ */ new WeakSet()), /** The value we last put in each field we filled. */
p(A, "filledFields", /* @__PURE__ */ new WeakMap()), /** Prefills still filling. The latest one wins, so two never take turns. */
p(A, "waiting", /* @__PURE__ */ new Set());
let U = A;
class us {
  /**
   * The visitor's language code from browser settings ("en-US" -> "en",
   * "nb-NO" -> "nb"). Defaults to "en".
   */
  static getUserLocale() {
    return typeof navigator > "u" ? "en" : navigator.languages && navigator.languages.length > 0 ? navigator.languages[0].split("-")[0].toLowerCase() : navigator.language ? navigator.language.split("-")[0].toLowerCase() : "en";
  }
}
const ce = class ce {
  static get(e) {
    return ce.TEXT[ce.locale()][e];
  }
  static locale() {
    const e = typeof document < "u" ? document.documentElement.lang.split("-")[0].toLowerCase() : "";
    for (const t of [e, us.getUserLocale()]) {
      const s = ce.LOCALE_ALIASES[t] ?? t;
      if (ce.TEXT[s])
        return s;
    }
    return "en";
  }
};
p(ce, "TEXT", {
  en: { email: "Email" },
  nb: { email: "E-post" },
  sv: { email: "E-post" },
  da: { email: "E-mail" },
  de: { email: "E-Mail" }
}), p(ce, "LOCALE_ALIASES", {
  no: "nb",
  nn: "nb"
});
let Gt = ce;
const I = class I {
  constructor(e) {
    p(this, "options");
    p(this, "supabaseService");
    p(this, "prefill", new U());
    /** Kept while off the page, so a typed value survives a re-render. */
    p(this, "field");
    p(this, "observer");
    p(this, "filledCheckoutField");
    p(this, "isInitialized", !1);
    this.options = e, this.supabaseService = new _e(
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
    var s, n;
    if (!e.checkoutCampaignId)
      return !1;
    const t = (s = e.features) == null ? void 0 : s.searchEmail;
    return t === void 0 ? ((n = e.features) == null ? void 0 : n.abandonedCart) === !0 : t === !0;
  }
  async isEnabled() {
    var t, s;
    if (!I.isRequested(this.options))
      return !1;
    const e = await this.supabaseService.getCheckoutCampaign(
      this.options.checkoutCampaignId
    );
    return (e == null ? void 0 : e.type) === "bookvisit" && ((s = (t = e.config) == null ? void 0 : t.bookvisit) == null ? void 0 : s.search_email) === !0;
  }
  sync() {
    this.placeField(), this.fillCheckout();
  }
  /** Right above the row holding the search button. */
  placeField() {
    var r;
    const e = this.field, t = document.getElementById(I.SEARCH_BOX_ID), s = t == null ? void 0 : t.querySelector(I.SEARCH_BUTTON);
    if (!e || !t || !s)
      return;
    let n = s;
    for (; n.parentElement && n.parentElement !== t; )
      n = n.parentElement;
    if (e.parentElement !== t || e.nextElementSibling !== n) {
      const o = e.querySelector("input"), a = this.storedEmail() ?? "";
      o && o.value !== a && ((r = U.clean(o.value, null, null)) != null && r.email) && (o.value = a), t.insertBefore(e, n);
    }
  }
  /** Each checkout email field BookVisit renders is filled once. */
  fillCheckout() {
    if (!I.CHECKOUT_PATH.test(window.location.pathname))
      return;
    const e = document.querySelector(
      U.EMAIL_FIELD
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
    const e = Gt.get("email"), t = document.createElement("label");
    t.setAttribute(I.FIELD_ATTRIBUTE, ""), t.setAttribute(it.NO_CAPTURE_ATTRIBUTE, ""), t.className = I.FIELD_CLASS, t.innerHTML = I.ICON;
    const s = document.createElement("input");
    return s.type = "text", s.name = "ei-search-email", s.inputMode = "email", s.autocomplete = "email", s.spellcheck = !1, s.setAttribute("autocapitalize", "off"), s.setAttribute("aria-label", e), s.placeholder = e, s.style.cssText = I.INPUT_STYLE, s.value = this.storedEmail() ?? "", s.addEventListener("input", () => this.storeEmail(s.value)), t.appendChild(s), t;
  }
  storedEmail() {
    var e;
    try {
      const t = sessionStorage.getItem(I.STORAGE_KEY);
      return ((e = U.clean(t, null, null)) == null ? void 0 : e.email) ?? null;
    } catch {
      return null;
    }
  }
  /** Only a complete address is kept; clearing the field forgets it. */
  storeEmail(e) {
    var s;
    const t = (s = U.clean(e, null, null)) == null ? void 0 : s.email;
    try {
      t ? sessionStorage.setItem(I.STORAGE_KEY, t) : sessionStorage.removeItem(I.STORAGE_KEY);
    } catch (n) {
      console.warn("Failed to persist search email:", n);
    }
  }
  ensureStyle() {
    if (document.getElementById(I.STYLE_ID))
      return;
    const e = document.createElement("style");
    e.id = I.STYLE_ID, e.textContent = I.CSS, document.head.appendChild(e);
  }
};
p(I, "FIELD_ATTRIBUTE", "data-ei-search-email"), p(I, "STORAGE_KEY", "ei_search_email"), p(I, "STYLE_ID", "ei-search-email-style"), p(I, "SEARCH_BOX_ID", "calendarInnerWrapper"), p(I, "SEARCH_BUTTON", '[data-testid="search_button"]'), p(I, "CHECKOUT_PATH", /\/checkout(\/|$)/), /** The guest picker's classes, which BookVisit's stylesheet already has. */
p(I, "FIELD_CLASS", "sm:w-full bv:flex bv:min-h-[40px] bv:w-full bv:grid-cols-[max-content_1fr] bv:content-center bv:items-center bv:whitespace-nowrap bv:rounded-bv_inputRoundedCorners bv:border-bv_inputBorderWidth bv:border-solid bv:border-bv_formBorderColor bv:bg-bv_formBackground bv:px-[10px] bv:py-[5px] bv:text-left bv:font-bv_bodyFontFamily bv:text-bv_bodyFontSize bv:leading-bv_bodyLineHeight bv:text-bv_formColor bv:shadow-bv_inputTextBoxShadow bv:transition-[filter,background] bv:duration-200 bv:bv_small:w-full bv:hover:border-bv_inputBorderWidth! bv:hover:border-bv_inputBorderColor! bv:hover:bg-bv_formBackground! bv:hover:text-bv_formColor! bv:bv_large:mt-[20px]"), p(I, "INPUT_STYLE", [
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
].join(";")), p(I, "CSS", `[${I.FIELD_ATTRIBUTE}]{cursor:text}[${I.FIELD_ATTRIBUTE}]:focus-within{outline:2px solid currentColor;outline-offset:-2px}[${I.FIELD_ATTRIBUTE}] input::placeholder{color:inherit;opacity:0.7}`), /** Font Awesome's regular envelope, like the guest picker's user icon. */
p(I, "ICON", '<svg data-prefix="far" data-icon="envelope" class="svg-inline--fa fa-envelope bv:text-[18px] bv:opacity-60" role="img" viewBox="0 0 512 512" aria-hidden="true"><path fill="currentColor" d="M64 112c-8.8 0-16 7.2-16 16l0 22.1L220.5 291.7c20.7 17 50.4 17 71.1 0L464 150.1l0-22.1c0-8.8-7.2-16-16-16L64 112zM48 212.2L48 384c0 8.8 7.2 16 16 16l384 0c8.8 0 16-7.2 16-16l0-171.8L322 328.8c-38.4 31.5-93.7 31.5-132 0L48 212.2zM0 128C0 92.7 28.7 64 64 64l384 0c35.3 0 64 28.7 64 64l0 256c0 35.3-28.7 64-64 64L64 448c-35.3 0-64-28.7-64-64L0 128z"></path></svg>');
let de = I;
const kt = "assistantAnalyticsPayload", Eo = "ei_enhanced_insights", ds = "ei_analytics", hs = "ei_insights", fe = "ei_analytics_consent", Co = 3500, To = 10, Io = 3, Ao = 50, Po = 100, xo = 8, Oo = 30, Ln = Oo * 24 * 60 * 60 * 1e3, $n = 180 * 24 * 60 * 60, jn = [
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
], Ro = [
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
], Dn = 30 * 60 * 1e3;
function Lo(i) {
  let e = 0, t = -1 / 0;
  const s = i.filter((n) => typeof n.enteredAt == "number").sort((n, r) => n.enteredAt - r.enteredAt);
  for (const n of s)
    n.enteredAt - t > Dn && (e += 1), t = Math.max(n.enteredAt, n.enteredAt + Jt(n));
  return e;
}
function $o() {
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
function Jt(i) {
  return typeof i.activeMs == "number" && i.activeMs > 0 ? i.activeMs : typeof i.leftAt == "number" && i.leftAt > i.enteredAt ? i.leftAt - i.enteredAt : 0;
}
let G = {}, Le = null, je = !0, Gs = !1, Js = !1, $t, De = null, Ys = !1, X;
const Nn = [];
let Yt = null;
function Qe(i) {
  if (typeof document > "u") return [];
  const e = i + "=", t = [];
  for (const s of ("; " + document.cookie).split("; ")) {
    if (s.slice(0, e.length) !== e) continue;
    const n = s.slice(e.length).split(";")[0];
    if (n)
      try {
        t.push(decodeURIComponent(n));
      } catch {
      }
  }
  return t;
}
function Un() {
  if (X !== void 0) return X;
  X = null;
  try {
    if (G.cookieDomain)
      return X = G.cookieDomain.replace(/^\./, ""), X;
    const i = window.location.hostname;
    if (!i || /^[\d.]+$/.test(i) || i === "localhost")
      return null;
    const e = i.split("."), t = "ei_domain_probe";
    for (let s = e.length - 2; s >= 0; s--) {
      const n = e.slice(s).join(".");
      if (document.cookie = `${t}=1; domain=.${n}; path=/; SameSite=Lax`, document.cookie.indexOf(`${t}=1`) !== -1)
        return document.cookie = `${t}=; domain=.${n}; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT`, X = n, X;
    }
  } catch {
  }
  return X;
}
function Et(i, e, t) {
  try {
    const s = encodeURIComponent(JSON.stringify(e));
    if (s.length > Co) return !1;
    const n = Un(), r = window.location.protocol === "https:" ? "; Secure" : "";
    return document.cookie = `${i}=${s}` + (n ? `; domain=.${n}` : "") + (t ? `; max-age=${t}` : "") + `; path=/; SameSite=Lax${r}`, !0;
  } catch {
    return !1;
  }
}
function Ct(i) {
  try {
    const e = Un(), t = "; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    document.cookie = `${i}=${t}`, e && (document.cookie = `${i}=; domain=.${e}${t}`);
  } catch {
  }
}
function Fn(i) {
  const e = [];
  for (const t of Qe(i))
    try {
      const s = JSON.parse(t);
      s && typeof s == "object" && !Array.isArray(s) && e.push(s);
    } catch {
    }
  return e;
}
function Mn() {
  const i = {};
  for (const e of Fn(hs))
    for (const [t, s] of Object.entries(e)) {
      if (!s || typeof s != "object" || Array.isArray(s))
        continue;
      const n = i[t];
      n && String(s.last_visit_at ?? "") <= String(n.last_visit_at ?? "") || (i[t] = s);
    }
  return i;
}
const jo = ["landing_page", "referrer"], Do = 150;
function No(i) {
  const e = {};
  for (const t of jn.concat(["s", "platform", "date_visited"]))
    i[t] !== void 0 && (e[t] = i[t]);
  for (const t of jo) {
    const s = i[t];
    s !== void 0 && (e[t] = typeof s == "string" ? s.slice(0, Do) : s);
  }
  return e;
}
function Uo(i) {
  const e = Vo() ? Ln / 1e3 : void 0, t = (r) => Et(ds, r, e);
  if (t(i)) return;
  const s = Vn(i), n = ut(i).map(No);
  if (!t(Qt(n, s)))
    for (let r = n.length - 1; r >= 2; r--) {
      const o = [n[0], ...n.slice(-(r - 1))];
      if (t(Qt(o, s))) return;
    }
}
function Fo() {
  Ct(ds);
}
function Mo() {
  const i = Fn(ds);
  if (i.length === 0) return null;
  const e = (n) => {
    const r = ut(n), o = r[0], a = o && typeof o.date_visited == "string" ? o.date_visited : "";
    return { touches: r.length, at: a };
  };
  let t = i[0], s = e(t);
  for (const n of i.slice(1)) {
    const r = e(n);
    (r.touches > s.touches || r.touches === s.touches && !!r.at && (!s.at || r.at < s.at)) && (t = n, s = r);
  }
  return t;
}
function Bo() {
  const i = Jn();
  if (!i) return null;
  const { visits: e, time_per_page: t, ...s } = i, n = {};
  return Object.entries(t ?? {}).sort((r, o) => o[1] - r[1]).slice(0, To).forEach(([r, o]) => {
    n[r] = o;
  }), { ...s, time_per_page: n };
}
function qo() {
  try {
    if (typeof window > "u" || G.shareInsightsAcrossSubdomains === !1 || !Me())
      return;
    const i = Bo();
    if (!i) return;
    const e = window.location.hostname, t = Mn();
    let s = Object.entries(t).filter(([r, o]) => r !== e && o && typeof o == "object").sort(
      (r, o) => {
        var a, c;
        return String(((a = r[1]) == null ? void 0 : a.last_visit_at) ?? "").localeCompare(
          String(((c = o[1]) == null ? void 0 : c.last_visit_at) ?? "")
        );
      }
    );
    s = s.slice(
      Math.max(0, s.length - (Io - 1))
    );
    let n = i;
    for (; ; ) {
      const r = {};
      for (const [a, c] of s) r[a] = c;
      if (r[e] = n, Et(hs, r)) return;
      if (s.length > 0) {
        s = s.slice(1);
        continue;
      }
      if (n.time_per_page) {
        const { time_per_page: a, ...c } = n;
        n = c;
        continue;
      }
      const o = typeof n.pages == "string" ? n.pages : "";
      if (o) {
        const a = o.split(",");
        n = {
          ...n,
          pages: a.slice(Math.ceil(a.length / 2)).join(",")
        };
        continue;
      }
      return;
    }
  } catch {
  }
}
function zo() {
  if (typeof window > "u") return [];
  const i = Mn(), e = window.location.hostname;
  return Object.entries(i).filter(
    ([t, s]) => t !== e && s && typeof s == "object" && !Array.isArray(s)
  ).map(([, t]) => t);
}
function Ko(i, e) {
  if (e.length === 0) return i;
  const t = i ? [i, ...e] : e, s = (h) => typeof h == "number" && isFinite(h) ? h : 0;
  let n = 0, r = 0, o = 0;
  const a = [], c = {};
  let l = null, u = null;
  for (const h of t) {
    n += s(h.visit_count), r += s(h.session_count), o += s(h.total_time_seconds), typeof h.pages == "string" && h.pages.split(",").forEach((m) => {
      m && a.indexOf(m) === -1 && a.push(m);
    });
    const f = h.time_per_page;
    if (f && typeof f == "object" && !Array.isArray(f))
      for (const [m, b] of Object.entries(
        f
      ))
        c[m] = (c[m] ?? 0) + s(b);
    const g = typeof h.first_visit_at == "string" ? h.first_visit_at : null, y = typeof h.last_visit_at == "string" ? h.last_visit_at : null;
    g && (!l || g < l) && (l = g), y && (!u || y > u) && (u = y);
  }
  const d = {
    time_per_page: c,
    visit_count: n,
    unique_pages: a.length,
    total_time_seconds: o,
    pages: a.join(",")
  };
  return t.every((h) => typeof h.session_count == "number") && (d.session_count = r), l && (d.first_visit_at = l), u && (d.last_visit_at = u), i && Array.isArray(i.visits) && (d.visits = i.visits), d;
}
function Bn() {
  try {
    const i = window, e = i.Cookiebot;
    if (e && e.consent && typeof e.consent.statistics == "boolean" && e.hasResponse)
      return !!(e.consent.statistics || e.consent.marketing);
    if (typeof i.OnetrustActiveGroups == "string" && i.OnetrustActiveGroups)
      return /C0002|C0004/.test(i.OnetrustActiveGroups);
  } catch {
  }
  return null;
}
function Ho() {
  try {
    const i = window.dataLayer;
    if (!i || typeof i.length != "number")
      return Xs();
    let e, t, s = !1;
    for (let n = 0; n < i.length; n++) {
      const r = i[n];
      if (!r || r[0] !== "consent" || r[1] !== "update")
        continue;
      const o = r[2];
      !o || typeof o != "object" || (o.analytics_storage !== void 0 && (e = o.analytics_storage, s = !0), o.ad_storage !== void 0 && (t = o.ad_storage, s = !0));
    }
    return s ? e === "granted" || t === "granted" : Xs();
  } catch {
    return null;
  }
}
function Xs() {
  var i, e;
  try {
    const t = (e = (i = window.google_tag_data) == null ? void 0 : i.ics) == null ? void 0 : e.entries;
    if (!t || typeof t != "object") return null;
    const s = (o) => {
      var c;
      const a = (c = t[o]) == null ? void 0 : c.update;
      return a === !0 || a === "granted" ? !0 : a === !1 || a === "denied" ? !1 : null;
    }, n = s("analytics_storage"), r = s("ad_storage");
    return n === null && r === null ? null : n === !0 || r === !0;
  } catch {
    return null;
  }
}
function pe() {
  const i = Bn();
  return i !== null ? i : Ho();
}
function Vo() {
  if (Se()) return !1;
  const i = pe();
  return i !== null ? i : Qe(fe).indexOf("1") !== -1;
}
function qn() {
  Ct(fe), Et(fe, 1, $n);
}
function ct() {
  try {
    if (Se()) return;
    const i = pe(), e = Qe(fe).indexOf("1") !== -1;
    i === !0 && !e ? qn() : i === !1 && e && Ct(fe), Me() && Wn();
  } catch {
  }
}
function Wo() {
  if (!(Ys || typeof window > "u")) {
    Ys = !0;
    try {
      for (const i of [
        "CookiebotOnConsentReady",
        "CookiebotOnAccept",
        "CookiebotOnDecline",
        "OneTrustGroupsUpdated",
        "CookieInformationConsentGiven",
        "load"
      ])
        window.addEventListener(i, ct);
      setTimeout(ct, 2e3);
    } catch {
    }
  }
}
function fs() {
  const i = De, e = pe();
  if (De = e, e !== null) {
    if (e === !1 && Bn() === null && !(i === !0 || Qe(fe).indexOf("1") !== -1)) {
      je = !1;
      return;
    }
    gs(e);
  }
}
function zn() {
  if (Js) return;
  const i = window.__tcfapi;
  typeof i == "function" && (Js = !0, i("addEventListener", 2, (e, t) => {
    var s, n;
    !t || !e || !G.requireConsent || (e.eventStatus === "tcloaded" || e.eventStatus === "useractioncomplete") && gs(
      !!((n = (s = e.purpose) == null ? void 0 : s.consents) != null && n[1]) && pe() !== !1
    );
  }));
}
function Go() {
  if (Gs || typeof window > "u") return;
  Gs = !0;
  const i = () => {
    G.requireConsent && fs();
  };
  try {
    window.addEventListener("CookiebotOnConsentReady", i), window.addEventListener("CookiebotOnAccept", i), window.addEventListener("CookiebotOnDecline", i), window.addEventListener("OneTrustGroupsUpdated", i), window.addEventListener("CookieInformationConsentGiven", i), zn();
  } catch {
  }
}
const Jo = 1e3;
function Yo() {
  if (!(typeof window > "u"))
    try {
      $t && clearInterval($t), $t = setInterval(() => {
        try {
          if (G.requireConsent && zn(), pe() === De) return;
          G.requireConsent ? fs() : (De = pe(), ct());
        } catch {
        }
      }, Jo);
    } catch {
    }
}
function Me() {
  return Se() ? !1 : !G.requireConsent || je;
}
function Se() {
  return Qe(fe).indexOf("0") !== -1;
}
function ps(i) {
  Nn.push(i);
}
function gs(i) {
  const e = i !== je, t = !i && Yt !== !1;
  if (Yt = i, je = i, i)
    qn(), Wn();
  else {
    Et(fe, 0, $n), Fo(), Ct(hs);
    try {
      sessionStorage.removeItem(kt);
    } catch {
    }
  }
  if (e || t)
    for (const s of Nn)
      try {
        s(i);
      } catch {
      }
}
const Xo = /^[A-Za-z0-9]{4,8}$/;
function lt(i) {
  const e = i.toLowerCase().split("."), t = e[e.length - 2] ?? "", s = e[e.length - 1] ?? "", n = e.length >= 3 && t.length <= 3 && s.length === 2 ? 3 : 2;
  return e.slice(-n).join(".");
}
function Qo(i = typeof document > "u" ? "" : document.referrer, e = typeof window > "u" ? "" : window.location.hostname) {
  try {
    if (!i) return {};
    const t = new URL(i);
    if (lt(t.hostname) !== lt(e)) return {};
    const s = t.searchParams.get("s");
    return s && Xo.test(s) ? { s } : {};
  } catch {
    return {};
  }
}
function Zo() {
  const i = {};
  for (const [e, t] of new URL(
    window.location.href
  ).searchParams.entries())
    i[e] = t;
  return {
    ...Qo(),
    ...i,
    landing_page: window.location.origin + window.location.pathname,
    date_visited: (/* @__PURE__ */ new Date()).toISOString(),
    referrer: document.referrer
  };
}
function Xt(i) {
  return jn.filter((e) => i[e] !== void 0).map((e) => e + "=" + String(i[e])).join("&");
}
function ut(i) {
  if (!i) return [];
  const e = i.attribution_history;
  if (Array.isArray(e))
    return e.filter(
      (s) => !!s && typeof s == "object" && !Array.isArray(s)
    );
  const t = {};
  for (const [s, n] of Object.entries(i))
    Ro.indexOf(s) === -1 && (t[s] = n);
  return Object.keys(t).length > 0 ? [t] : [];
}
function ea(...i) {
  const e = /* @__PURE__ */ new Set(), t = [];
  for (const s of i)
    for (const n of s) {
      const r = String(n.date_visited ?? "") + "|" + Xt(n);
      e.has(r) || (e.add(r), t.push(n));
    }
  return t.sort(
    (s, n) => String(s.date_visited ?? "").localeCompare(String(n.date_visited ?? ""))
  );
}
function Qs(i) {
  return i.length <= xo ? i : [i[0], ...i.slice(-7)];
}
function Kn(i) {
  return typeof i == "string" ? Date.parse(i) : NaN;
}
function ta(i, e) {
  return i.filter((t) => !(Kn(t.date_visited) < e - Ln));
}
const sa = [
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
], na = /^(mail|accounts|login|pay|payments|tagassistant)\.|\.android\.gm$/;
function Hn(i) {
  const e = typeof i.referrer == "string" ? /^[a-z-]+:\/\/(?:www\.)?([^/:?#]+)/i.exec(i.referrer) : null;
  return e ? e[1].toLowerCase() : "";
}
function Zs(i) {
  const e = Hn(i);
  if (!e || na.test(e)) return "";
  const t = sa.filter(([, s]) => s.test(e))[0];
  return t ? t[0] : "";
}
function ra(i) {
  if (typeof i.s != "string" || !i.s) return !1;
  const e = Hn(i);
  return !e || lt(e) !== lt(window.location.hostname);
}
function Vn(...i) {
  let e = null;
  for (const t of i) {
    const s = t == null ? void 0 : t.last_seen_at;
    typeof s == "string" && (!e || s > e) && (e = s);
  }
  return e;
}
function ia(i, e, t) {
  if (i.length === 0) return [e];
  const s = i[i.length - 1], n = Xt(e), r = Xt(s);
  if (n && n !== r || ra(e) && e.s !== s.s)
    return Qs([...i, e]);
  if (n || !t) return i;
  const o = Zs(e);
  return !o || !r && !s.s && o === Zs(s) ? i : Qs([...i, e]);
}
function Qt(i, e) {
  if (i.length === 0) return {};
  const t = i[0], n = { ...i[i.length - 1] }, r = (o, a) => {
    t[a] !== void 0 && (n[o] = t[a]);
  };
  return r("first_utm_source", "utm_source"), r("first_utm_medium", "utm_medium"), r("first_utm_campaign", "utm_campaign"), r("first_landing_page", "landing_page"), r("first_referrer", "referrer"), r("first_date_visited", "date_visited"), n.touch_count = i.length, n.attribution_history = i, e && (n.last_seen_at = e), n;
}
function Wn() {
  if (!(typeof window > "u" || !Le) && !Se())
    try {
      window.sessionStorage && sessionStorage.setItem(
        kt,
        JSON.stringify(Le)
      ), Uo(Le);
    } catch {
    }
}
function oa(i) {
  if (!(typeof window > "u")) {
    G = { ...i, requireConsent: (i == null ? void 0 : i.requireConsent) !== !1 }, X = void 0;
    try {
      const e = window.sessionStorage ? sessionStorage.getItem(kt) : null;
      let t = null;
      if (e) {
        const l = JSON.parse(e);
        l && typeof l == "object" && !Array.isArray(l) && (t = l);
      }
      const s = Mo(), n = Zo(), r = Date.now(), o = Kn(Vn(t, s)), a = !isNaN(o) && r - o > Dn, c = ia(
        ta(
          ea(ut(t), ut(s)),
          r
        ),
        n,
        a
      );
      Le = Qt(c, n.date_visited), Yt = null, G.requireConsent ? (Go(), De = null, pe() === null ? je = !1 : fs()) : (je = !0, De = pe(), ct()), Wo(), Yo();
    } catch {
    }
  }
}
function Gn(i) {
  let e = i.trim();
  if (!e) return "";
  const t = e.search(/[?#]/);
  return t >= 0 && (e = e.slice(0, t)), e.startsWith("/") || (e = "/" + e), e.length > 1 && e.endsWith("/") && (e = e.slice(0, -1)), e;
}
function aa(i) {
  return Gn(i).replace(/\./g, "_");
}
function Jn() {
  try {
    if (typeof window > "u" || !window.localStorage) return null;
    const i = window.localStorage.getItem(Eo);
    if (!i) return null;
    const e = JSON.parse(i), t = Array.isArray(e == null ? void 0 : e.visits) ? e.visits.filter(
      (l) => l && typeof l.page == "string" && typeof l.enteredAt == "number"
    ) : [], s = t[0], n = t[t.length - 1];
    if (!s || !n) return null;
    const r = [];
    for (const l of t) {
      const u = Gn(l.page);
      u && r.indexOf(u) === -1 && r.push(u);
    }
    const o = t.reduce((l, u) => l + Jt(u), 0), a = {};
    for (const l of t) {
      const u = aa(l.page);
      u && (a[u] = (a[u] ?? 0) + Jt(l));
    }
    const c = {};
    return Object.entries(a).slice(0, Po).forEach(([l, u]) => {
      c[l] = Math.round(u / 1e3);
    }), {
      time_per_page: c,
      visits: t.slice(-Ao),
      visit_count: t.length,
      session_count: Lo(t),
      unique_pages: r.length,
      total_time_seconds: Math.round(o / 1e3),
      pages: r.join(","),
      first_visit_at: new Date(s.enteredAt).toISOString(),
      last_visit_at: new Date(n.enteredAt).toISOString()
    };
  } catch {
    return null;
  }
}
function ca() {
  try {
    if (!Me()) return null;
    let i = {};
    if (typeof window < "u" && window.sessionStorage) {
      const s = sessionStorage.getItem(kt);
      if (s) {
        const n = JSON.parse(s);
        n && typeof n == "object" && (i = n);
      }
    }
    Object.keys(i).length === 0 && Le && (i = { ...Le });
    let e = Jn();
    G.shareInsightsAcrossSubdomains !== !1 && (e = Ko(
      e,
      zo()
    )), e && (i.enhanced_insights = e);
    const t = $o();
    return t && (i.device = t), Object.keys(i).length > 0 ? JSON.stringify(i) : null;
  } catch {
    return null;
  }
}
const dt = "ei_stay_params", la = 7 * 24 * 60 * 60 * 1e3, ua = 12 * 60 * 60 * 1e3, da = 60, ha = 864e5, fa = [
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
let ht = !0, he = null, en = !1, tn = !1;
const sn = (i) => i < 10 ? "0" + i : String(i);
function rt(i, e, t) {
  if (i < 2e3 || i > 2100 || e < 1 || e > 12 || t < 1 || t > 31) return null;
  const s = new Date(Date.UTC(i, e - 1, t));
  return s.getUTCMonth() !== e - 1 || s.getUTCDate() !== t ? null : `${i}-${sn(e)}-${sn(t)}`;
}
function nn(i, e) {
  const t = i.trim();
  let s = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:T.*)?$/.exec(t);
  if (s) {
    const h = rt(+s[1], +s[2], +s[3]);
    return h ? [h] : [];
  }
  if (s = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(t), !s) return [];
  const n = +s[1], r = +s[2], o = +s[3];
  if (t.charAt(s[1].length) === ".") {
    const h = rt(o, r, n);
    return h ? [h] : [];
  }
  const c = rt(o, r, n), l = rt(o, n, r), u = [], d = e === "DMY" ? [c, l] : [l, c];
  for (const h of d)
    h && u.indexOf(h) === -1 && u.push(h);
  return u;
}
function Yn(i, e) {
  const [t, s, n] = i.split("-").map(Number), [r, o, a] = e.split("-").map(Number);
  return Math.round(
    (Date.UTC(r, o - 1, a) - Date.UTC(t, s - 1, n)) / ha
  );
}
const Xn = (i, e) => {
  const t = Yn(i, e);
  return t >= 1 && t <= da;
}, jt = (i) => {
  if (i == null) return;
  const e = Number(i.trim());
  return Number.isInteger(e) && e >= 0 && e <= 99 ? e : void 0;
};
function pa(i) {
  let e;
  try {
    e = new URL(i);
  } catch {
    return null;
  }
  const t = e.searchParams, s = [];
  for (const [l, u, d] of fa) {
    const h = t.get(l), f = t.get(u);
    if (!h || !f) continue;
    const g = nn(h, d), y = nn(f, d), m = [];
    for (const b of g)
      for (const C of y)
        Xn(b, C) && m.push({ checkin: b, checkout: C });
    m.length > 0 && s.push(m);
  }
  if (s.length === 0) return null;
  let n = null;
  if (s.length > 1) {
    e: for (const l of s)
      for (const u of l)
        if (s.some(
          (h) => h !== l && h.some(
            (f) => f.checkin === u.checkin && f.checkout === u.checkout
          )
        )) {
          n = u;
          break e;
        }
  }
  n || (n = s[0][0]);
  const r = {
    checkin: n.checkin,
    checkout: n.checkout,
    captured_at: (/* @__PURE__ */ new Date()).toISOString(),
    url: e.origin + e.pathname
  }, o = jt(t.get("adults")), a = jt(t.get("children")), c = jt(t.get("guests"));
  return o !== void 0 ? r.adults = o : c !== void 0 && (r.adults = c), a !== void 0 && (r.children = a), r;
}
const Qn = (i, e = Date.now()) => {
  const t = Date.parse(i.captured_at);
  return Number.isFinite(t) && e - t >= 0 && e - t <= la;
};
function ga() {
  try {
    if (typeof window > "u" || !window.localStorage) return null;
    const i = window.localStorage.getItem(dt);
    if (!i) return null;
    const e = JSON.parse(i);
    if (!e || typeof e != "object" || typeof e.checkin != "string" || typeof e.checkout != "string" || typeof e.captured_at != "string")
      return null;
    const t = e;
    return !Qn(t) || !Xn(t.checkin, t.checkout) ? (window.localStorage.removeItem(dt), null) : t;
  } catch {
    return null;
  }
}
function Zn() {
  var i;
  if (!(typeof window > "u" || !he) && Me())
    try {
      (i = window.localStorage) == null || i.setItem(
        dt,
        JSON.stringify(he)
      );
    } catch {
    }
}
function er() {
  try {
    typeof window < "u" && window.localStorage && window.localStorage.removeItem(dt);
  } catch {
  }
}
function Zt() {
  if (!ht || typeof window > "u") return null;
  try {
    const i = pa(window.location.href);
    return i && (he = i, Zn()), i;
  } catch {
    return null;
  }
}
function ma(i) {
  if (ht = (i == null ? void 0 : i.enabled) !== !1, !(!ht || typeof window > "u")) {
    if (Zt(), !tn) {
      tn = !0;
      try {
        window.addEventListener("popstate", () => {
          Zt();
        });
      } catch {
      }
    }
    en || (en = !0, ps((e) => {
      e ? Zn() : er();
    }));
  }
}
function ya() {
  if (!ht) return null;
  const i = Zt();
  if (i) return i;
  if (he && Qn(he)) return he;
  const e = ga();
  return e && (he = e), e;
}
function rn() {
  he = null, er();
}
function va(i, e, t = ua) {
  if (!e || !Array.isArray(i) || i.length === 0)
    return i;
  const s = Date.parse(e.captured_at);
  if (!Number.isFinite(s) || Date.now() - s > t)
    return i;
  let n = !1;
  const r = Yn(e.checkin, e.checkout), o = i.map((a) => !a || typeof a != "object" || a.startDate || a.endDate || String(a.type ?? "").toLowerCase() === "addon" ? a : (n = !0, {
    ...a,
    startDate: e.checkin,
    endDate: e.checkout,
    nights: r,
    ei_stay_source: "url"
  }));
  return n ? o : i;
}
let Dt = !1;
const ft = "ei_session_id", Tt = "ei_session_id_at", ba = 30 * 24 * 60 * 60 * 1e3, es = {
  c: "consent",
  s: "contact",
  r: "restore",
  a: "always",
  u: "unknown"
}, wa = (i) => Object.keys(es).find(
  (e) => es[e] === i
) ?? "u";
function ms(i) {
  const e = localStorage.getItem(Tt);
  if (!e) return null;
  const t = e.indexOf(":");
  if (t < 1) return null;
  const s = Number(e.slice(0, t));
  if (!Number.isFinite(s) || s <= 0) return null;
  const n = e.slice(t + 1);
  if (n === i) return { storedAt: s, basis: "unknown" };
  const r = es[n.charAt(0)];
  return r && n.charAt(1) === ":" && n.slice(2) === i ? { storedAt: s, basis: r } : null;
}
function _a(i) {
  var e;
  return ((e = ms(i)) == null ? void 0 : e.storedAt) ?? null;
}
function tr(i, e = "unknown", t = Date.now()) {
  localStorage.setItem(
    Tt,
    `${t}:${wa(e)}:${i}`
  );
}
let We = "consent", ee, pt = !1, sr = !1, ze = !1, on = !1;
function gt() {
  try {
    if (typeof window > "u" || !window.localStorage)
      return null;
    const i = localStorage.getItem(ft);
    if (!i)
      return null;
    const e = _a(i);
    return e === null ? (tr(i, "unknown"), i) : Date.now() - e > ba ? (localStorage.removeItem(ft), localStorage.removeItem(Tt), null) : i;
  } catch {
    return null;
  }
}
function Ke() {
  try {
    typeof window < "u" && window.localStorage && (localStorage.removeItem(ft), localStorage.removeItem(Tt));
  } catch (i) {
    console.warn("Failed to clear session ID from localStorage:", i);
  }
}
function nr() {
  var i;
  try {
    const e = gt();
    return e ? ((i = ms(e)) == null ? void 0 : i.basis) ?? "unknown" : null;
  } catch {
    return null;
  }
}
function ts() {
  const i = nr();
  return i === "contact" || i === "restore";
}
function rr(i) {
  const e = gt(), t = e ? nr() ?? "unknown" : null;
  return t === "contact" || t === "restore" ? t : We !== "consent" ? "always" : pt ? "contact" : Me() ? "consent" : !e || !t ? null : e === i && !Se() ? t : null;
}
function Sa() {
  on || (on = !0, ps((i) => {
    i ? ee && Ne.saveSessionIdToStorage(
      ee,
      rr(ee) ?? "consent"
    ) : (
      // Until the campaign is known it is not known whether the site
      // uses the contact section; initialize() settles a refusal that
      // comes before that, once it knows.
      ze && We === "consent" && !pt && !sr && !ts() && Ke()
    );
  }));
}
const ka = "/gw/itinerary/v1/createReservation", an = "ei_synxis_resv_", Nt = /* @__PURE__ */ new Map();
let cn = !1;
const B = class B {
  constructor(e) {
    p(this, "options");
    p(this, "supabaseService");
    p(this, "inputDetector");
    p(this, "productDetector");
    p(this, "totalExtractor");
    p(this, "campaign");
    p(this, "totalAverage", 0);
    p(this, "_sessionId");
    p(this, "isInitialized", !1);
    p(this, "previousContent", {});
    p(this, "previousProducts", []);
    p(this, "previousTotal", 0);
    p(this, "debounceTimer");
    p(this, "pendingContentUpdate");
    p(this, "isSubmitting", !1);
    // Lock to prevent concurrent submissions
    // Our contact section on BookVisit's checkout. Kept in memory while off
    // the page so typed values survive being re-added.
    p(this, "autofieldSection");
    p(this, "autofieldObserver");
    p(this, "listenerRefreshTimer");
    p(this, "contactPrefill", new U());
    // The GA4 dataLayer event goes out at most once per page load, so the
    // section being re-added does not inflate the counts
    p(this, "hasTrackedAutofieldsShown", !1);
    p(this, "boundSaveContactToStorage", (e) => this.saveContactToStorage(e.target));
    p(this, "boundHandleContactBlur", (e) => this.handleContactBlur(e));
    this.options = e, this.supabaseService = new _e(
      e.supabaseUrl,
      e.supabaseAnonKey
    );
  }
  async initialize() {
    var e, t, s, n;
    if (this.isInitialized)
      return !0;
    try {
      if (We = this.options.sessionIdStorage === "always" ? "always" : "consent", this.loadSessionIdFromStorage(), ze = !1, Sa(), (e = this.options.config) != null && e.completedCheckout && this._sessionId)
        return await this.handleCompletedCheckout(), !0;
      const r = await this.supabaseService.getCheckoutCampaign(
        this.options.checkoutCampaignId
      );
      if (this.totalAverage = r != null && r.average_checkout_value ? r.average_checkout_value : 0, !r)
        return console.error("Failed to fetch checkout campaign data"), !1;
      this.campaign = r, (t = this.options.config) != null && t.completedCheckout && await this.reportCompletedByEngineIds(), r.type === "synxis" && this.installSynxisReservationCapture(), this.inputDetector = new it(r.input_mapping), r.type !== "bookvisit" && r.type !== "synxis" && r.type !== "elinapms" && (this.productDetector = new cr(
        r.product_mapping
      ), this.totalExtractor = new lr(
        r.total_selector
      )), this.inputDetector.setOnContentUpdate(
        this.debouncedHandleContentUpdate.bind(this)
      ), this._sessionId && this.inputDetector.setSessionId(this._sessionId);
      const o = r.type === "bookvisit" && ((n = (s = r.config) == null ? void 0 : s.bookvisit) == null ? void 0 : n.autofields) !== !1;
      if (sr = o, ze = !0, We === "consent" && !o && Se() && !ts() && Ke(), o && this.inputDetector.setContactSource("[data-ei-autofields]"), o && !Dt) {
        Dt = !0;
        try {
          this.injectBookVisitAutofields(r.input_mapping);
        } catch (a) {
          console.error("Failed to inject BookVisit autofields:", a);
        }
      }
      return this.checkAndFillPaymentPageFields(), this.inputDetector.startListening(), this.setupUrlChangeListener(), this.isInitialized = !0, !0;
    } catch (r) {
      return console.error("Failed to initialize abandoned cart tool:", r), !1;
    } finally {
      ze || (ze = !0, We === "consent" && !pt && Se() && !ts() && Ke());
    }
  }
  /**
   * Debounced version of handleContentUpdate to prevent multiple rapid calls
   * from auto-fill operations from creating multiple session IDs
   */
  debouncedHandleContentUpdate(e, t) {
    this.pendingContentUpdate = { content: e, sessionId: t }, this.debounceTimer && clearTimeout(this.debounceTimer), this.debounceTimer = setTimeout(() => {
      if (this.pendingContentUpdate) {
        const s = this.pendingContentUpdate;
        this.pendingContentUpdate = void 0, this.handleContentUpdate(s.content, s.sessionId);
      }
    }, 300);
  }
  async handleContentUpdate(e, t) {
    var s, n, r, o, a, c, l, u, d, h;
    if (this.isSubmitting) {
      this.pendingContentUpdate = { content: e, sessionId: t }, this.debounceTimer && clearTimeout(this.debounceTimer), this.debounceTimer = setTimeout(() => {
        if (this.pendingContentUpdate) {
          const f = this.pendingContentUpdate;
          this.pendingContentUpdate = void 0, this.handleContentUpdate(
            f.content,
            f.sessionId
          );
        }
      }, 100);
      return;
    }
    this.isSubmitting = !0;
    try {
      if (this.hasNothingToStartWith(e, t))
        return;
      let f = [], g = this.totalAverage;
      if (((s = this.campaign) == null ? void 0 : s.type) === "bookvisit") {
        const E = await this.withBasketTimeout(
          this.fetchBookVisitBasket()
        );
        E && (f = E.products, g = E.total);
      } else if (((n = this.campaign) == null ? void 0 : n.type) === "synxis") {
        const E = await this.withBasketTimeout(
          this.fetchSynxisBasket()
        );
        E && (f = E.products, g = E.total);
      } else if (((r = this.campaign) == null ? void 0 : r.type) === "elinapms") {
        const E = await this.fetchElinapmsBasket();
        E && (f = E.products, g = E.total);
      } else
        f = ((o = this.productDetector) == null ? void 0 : o.detectProducts()) || [], g = ((a = this.totalExtractor) == null ? void 0 : a.extractTotal()) || this.totalAverage;
      const y = ((c = this.options.features) == null ? void 0 : c.stayCapture) === !1 ? null : ya();
      if (f = va(f, y), this.hasNothingToStartWith(e, t) || !this.hasContentChanged(
        e,
        f,
        g
      ))
        return;
      const b = typeof window < "u" ? window.location.href : "", C = this._sessionId || t, v = this.withStay(ca(), y), _ = { ...e }, P = {
        organization_id: this.options.organizationId,
        checkout_campaign_id: this.options.checkoutCampaignId,
        content: _,
        products: f,
        url: b,
        total: g,
        id: C,
        ...v ? { analytics: v } : {},
        ...((l = this.campaign) == null ? void 0 : l.type) === "synxis" && this._synxisSessionIds ? { metadata: this._synxisSessionIds } : {},
        ...((u = this.campaign) == null ? void 0 : u.type) === "elinapms" && this._elinapmsSessionIds ? { metadata: this._elinapmsSessionIds } : {},
        ...((d = this.campaign) == null ? void 0 : d.type) === "bookvisit" && this._bookvisitSessionIds ? { metadata: this._bookvisitSessionIds } : {}
      }, k = await this.supabaseService.submitCartSession(P);
      if (k && k.id) {
        this._sessionId = k.id, ee = k.id, (h = this.inputDetector) == null || h.setSessionId(k.id);
        const E = rr(k.id);
        if (E)
          B.saveSessionIdToStorage(
            k.id,
            E
          );
        else {
          const L = gt();
          L && L !== k.id && Ke();
        }
        this.previousContent = _, this.previousProducts = [...f], this.previousTotal = g;
      } else
        console.error("Failed to submit cart session");
    } catch (f) {
      console.error("Error handling content update:", f);
    } finally {
      this.isSubmitting = !1;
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
      const s = JSON.parse(e);
      return !s || typeof s != "object" ? e : (s.ei_stay = t, JSON.stringify(s));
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
    const s = new Promise((n) => {
      t = setTimeout(() => {
        console.warn("Basket fetch timed out, continuing without it"), n(null);
      }, B.BASKET_FETCH_TIMEOUT_MS);
    });
    try {
      return await Promise.race([e, s]);
    } finally {
      t && clearTimeout(t);
    }
  }
  hasContentChanged(e, t, s) {
    if (Object.keys(this.previousContent).length === 0 && this.previousProducts.length === 0 && this.previousTotal === 0)
      return !0;
    const n = JSON.stringify(e) !== JSON.stringify(this.previousContent), r = JSON.stringify(t) !== JSON.stringify(this.previousProducts), o = s !== this.previousTotal;
    return n || r || o;
  }
  destroy() {
    this.debounceTimer && (clearTimeout(this.debounceTimer), this.debounceTimer = void 0), this._urlCheckInterval && (clearInterval(this._urlCheckInterval), this._urlCheckInterval = void 0), this.contactPrefill.destroy(), this.stopSyncingAutofields(), this.autofieldSection && (this.autofieldSection.remove(), this.autofieldSection = void 0, Dt = !1), this._iframeObserver && (this._iframeObserver.disconnect(), this._iframeObserver = void 0), this.pendingContentUpdate && (this.handleContentUpdate(
      this.pendingContentUpdate.content,
      this.pendingContentUpdate.sessionId
    ), this.pendingContentUpdate = void 0), this.inputDetector && this.inputDetector.stopListening(), this.isInitialized = !1, this._sessionId = void 0, ee = void 0, this.isSubmitting = !1, this.clearSessionIdFromStorage();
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
    const e = ee ?? gt();
    e && (this._sessionId = e, ee = e);
  }
  /**
   * Save session ID to localStorage. Public so a restored cart can adopt
   * its original session before this tool initializes: the visitor asked
   * for that cart back by opening its link, and the restore moves on to
   * checkout with a page load.
   */
  static saveSessionIdToStorage(e, t = "unknown") {
    if (ee = e, typeof window < "u" && window.localStorage)
      try {
        const s = ms(e), n = !!s && (t === "unknown" || (s.basis === "contact" || s.basis === "restore") && t !== "contact" && t !== "restore");
        tr(
          e,
          n ? s.basis : t,
          s == null ? void 0 : s.storedAt
        ), localStorage.setItem(ft, e);
      } catch (s) {
        console.warn(
          "Failed to save session ID to localStorage:",
          s
        );
      }
  }
  /**
   * Clear session ID from localStorage
   */
  clearSessionIdFromStorage() {
    Ke();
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
        }), rn();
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
        this.clearSessionIdFromStorage(), this._sessionId = void 0, ee = void 0, rn();
      }
  }
  /**
   * Fetch basket data from BookVisit API
   */
  async fetchBookVisitBasket() {
    var t, s;
    if (!this.campaign || this.campaign.type !== "bookvisit")
      return null;
    const e = (s = (t = this.campaign.config) == null ? void 0 : t.bookvisit) == null ? void 0 : s.channel_id;
    if (!e)
      return console.error("BookVisit channel_id not found in campaign config"), null;
    try {
      const n = await new Je(e).getBasket();
      if (!n)
        return null;
      const r = this.getBookVisitSessionIds(n);
      return r && (this._bookvisitSessionIds = r), this.extractBookVisitProductsAndTotal(n);
    } catch (n) {
      return console.error("Error fetching BookVisit basket:", n), null;
    }
  }
  /**
   * Identifiers of a BookVisit basket: the basket/booking id from the API
   * response (field names differ between API versions, so several are
   * tried), plus `sbe_rc`/`basketId` from the page URL when present.
   * Never throws; null when nothing was found.
   */
  getBookVisitSessionIds(e) {
    var t, s, n, r;
    try {
      const o = (g) => typeof g == "string" && g.trim() ? g.trim() : typeof g == "number" && isFinite(g) ? String(g) : null, a = (e == null ? void 0 : e.booking) ?? {}, c = (a == null ? void 0 : a.bookingData) ?? {}, l = o(a == null ? void 0 : a.basketId) ?? o(a == null ? void 0 : a.id) ?? o(c == null ? void 0 : c.basketId) ?? o(e == null ? void 0 : e.basketId) ?? o(e == null ? void 0 : e.id), u = o(c == null ? void 0 : c.bookingNumber) ?? o(c == null ? void 0 : c.bookingCode) ?? o(c == null ? void 0 : c.reservationNumber) ?? o(a == null ? void 0 : a.bookingNumber) ?? o(a == null ? void 0 : a.bookingCode), d = o((t = c == null ? void 0 : c.customer) == null ? void 0 : t.countryCode) ?? o((s = c == null ? void 0 : c.customer) == null ? void 0 : s.country) ?? o((n = c == null ? void 0 : c.guest) == null ? void 0 : n.countryCode) ?? o((r = a == null ? void 0 : a.customer) == null ? void 0 : r.countryCode);
      let h = null, f = null;
      if (typeof window < "u") {
        const g = new URLSearchParams(window.location.search);
        if (h = g.get("sbe_rc") ?? g.get("sbeRc"), h)
          try {
            f = atob(h);
          } catch {
            f = null;
          }
      }
      return !l && !u && !h ? null : {
        shoppingCartId: l,
        sbeRc: h,
        sbeRcDecoded: f,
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
    var n, r, o;
    const t = [];
    let s = 0;
    try {
      const a = (n = e == null ? void 0 : e.booking) == null ? void 0 : n.bookingData;
      if (!a)
        return { products: t, total: s };
      s = a.totalPrice || 0;
      const c = typeof ((r = a.customer) == null ? void 0 : r.countryCode) == "string" ? a.customer.countryCode : typeof ((o = a.customer) == null ? void 0 : o.country) == "string" ? a.customer.country : void 0, l = a.rooms || [], u = a.roomDescriptions || [], d = a.addOnDescriptions || [];
      l.forEach((f) => {
        var _, P, k, E;
        const g = u.find(
          (L) => L.id === f.roomId
        ), y = f.totalPrice || 0, m = (P = (_ = g == null ? void 0 : g.images) == null ? void 0 : _[0]) == null ? void 0 : P.uri, b = (k = g == null ? void 0 : g.images) == null ? void 0 : k.map(
          (L) => L.uri
        ), C = {
          id: f.roomId,
          name: (g == null ? void 0 : g.name) || "Room",
          price: y,
          quantity: 1,
          type: "room",
          startDate: f.startDate,
          endDate: f.endDate,
          roomConfig: f.roomConfig,
          image: m,
          images: b,
          ...c ? { guestCountry: c } : {}
        };
        if (f.priceInfo && f.priceInfo.length > 0) {
          const L = f.priceInfo[0].ratePlanId;
          L && (C.ratePlanId = L);
          const te = (E = a.ratePlanDescriptions) == null ? void 0 : E.find(
            (se) => se.id === L
          );
          te && (C.ratePlan = te.name);
        }
        t.push(C), (f.mandatoryAddOns || []).forEach((L) => {
          const te = L.totalPrice || 0;
          if (te > 0) {
            const se = d.find(
              (Ze) => Ze.id === L.addOnId
            );
            t.push({
              id: L.addOnId,
              name: (se == null ? void 0 : se.name) || "Add-on",
              price: te,
              quantity: L.numberOfUnits || 1,
              type: "addon",
              roomId: f.roomId,
              date: L.date
            });
          }
        });
      }), (a.optionalAddOns || []).forEach((f) => {
        const g = f.totalPrice || 0;
        if (g > 0) {
          const y = d.find(
            (m) => m.id === f.addOnId
          );
          t.push({
            id: f.addOnId,
            name: (y == null ? void 0 : y.name) || "Add-on",
            price: g,
            quantity: f.numberOfUnits || 1,
            type: "addon",
            roomId: f.roomId,
            date: f.date
          });
        }
      });
    } catch (a) {
      console.error(
        "Error extracting BookVisit products and total:",
        a
      );
    }
    return { products: t, total: s };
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
      e.parentElement && e.remove();
      return;
    }
    this.scheduleListenerRefresh();
    const t = document.getElementById("main_content_container");
    !t || e.parentElement === t || (this.seedContactInputs(), t.insertAdjacentElement("afterbegin", e), pt = !0, this.hasTrackedAutofieldsShown || (this.hasTrackedAutofieldsShown = !0, this.pushAutofieldsEvent("ei_autofields_shown")), this.copyContactToCheckout());
  }
  /**
   * Listen on the inputs BookVisit has rendered since the last time, at
   * most a few times a second. Listening twice on one input is a no-op.
   */
  scheduleListenerRefresh() {
    this.listenerRefreshTimer || !this.inputDetector || (this.listenerRefreshTimer = setTimeout(() => {
      var e;
      this.listenerRefreshTimer = void 0, (e = this.inputDetector) == null || e.startListening();
    }, B.LISTENER_REFRESH_MS));
  }
  /**
   * Push a GA4 custom event to the dataLayer when our contact section is
   * shown. ei_autofields lists its fields.
   */
  pushAutofieldsEvent(e) {
    var t;
    try {
      const s = Array.from(
        ((t = this.autofieldSection) == null ? void 0 : t.querySelectorAll(
          "[data-ei-autofield]"
        )) ?? []
      ).map((r) => r.dataset.eiAutofield).join(","), n = window;
      n.dataLayer = n.dataLayer || [], n.dataLayer.push({
        event: e,
        ...s ? { ei_autofields: s } : {}
      });
    } catch (s) {
      console.warn("Failed to push autofields event to dataLayer:", s);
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
    const t = [], s = (e == null ? void 0 : e.field_mappings) || {}, n = (e == null ? void 0 : e.inputs) || [];
    return (this.hasFieldMapping(s, ["first_name"]) || this.hasInputSelector(n, [
      "firstName",
      "firstname",
      "first_name",
      "given-name"
    ])) && t.push("firstName"), (this.hasFieldMapping(s, ["last_name"]) || this.hasInputSelector(n, [
      "lastName",
      "lastname",
      "last_name",
      "family-name"
    ])) && t.push("lastName"), (this.hasFieldMapping(s, ["email"]) || this.hasInputSelector(n, [
      "email",
      "emailAddress",
      "email_address",
      "e-mail"
    ])) && t.push("email"), (this.hasFieldMapping(s, ["phone_number"]) || this.hasInputSelector(n, [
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
    for (const s of Object.values(e)) {
      const n = s.toLowerCase();
      for (const r of t) {
        const o = r.toLowerCase();
        if (n === o)
          return !0;
      }
    }
    return !1;
  }
  /**
   * Check if any of the target field names exist in the input selectors
   */
  hasInputSelector(e, t) {
    for (const s of e) {
      const n = s.toLowerCase();
      for (const r of t) {
        const o = r.toLowerCase();
        if (n.includes(o))
          return !0;
      }
    }
    return !1;
  }
  /**
   * Get localized text for the contact section
   */
  getLocalizedText(e) {
    const t = us.getUserLocale(), s = {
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
    }, n = s[e][t];
    return n || s[e].en || e;
  }
  /**
   * Our contact section for BookVisit's checkout. The inputs have their own
   * names and ids, and are not `type="email"` / `type="tel"`, so neither
   * BookVisit's form code nor our checkout prefill takes them for
   * BookVisit's fields. Nothing here is required.
   */
  createBookVisitFormSection(e) {
    const t = e.includes("email"), s = e.includes("phoneNumber"), n = this.getLocalizedText("heading"), r = this.getLocalizedText("email"), o = this.getLocalizedText("phoneNumber"), a = "bv:box-border bv:flex bv:h-[40px] bv:w-full bv:pl-[14px] bv:rounded-bv_inputRoundedCorners bv:border-solid bv:bv_inputBorder bv:disabled:cursor-not-allowed bv:disabled:opacity-50 bv:font-bv_bodyFontFamily bv:text-bv_bodyFontSize bv:placeholder:text-bv_inputColor/70 bv:focus:outline-hidden! bv:focus:ring-2 bv:bg-bv_inputBackground bv:text-bv_inputColor";
    let c = '<div data-ei-autofield-grid class="bv:m-0 bv:grid bv:gap-[10px] bv:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] bv:mt-[20px] bv:bv_small:grid-cols-1">';
    return t && (c += `
                <div data-ei-autofield="email" style="display: contents;">
                <label for="ei-contact-email" class="bv:sr-only">${r}</label>
                <div class="bv:relative bv:w-full">
                    <input id="ei-contact-email" data-ei-contact="emailAddress" autocomplete="email" inputmode="email" autocapitalize="off" spellcheck="false" class="${a}" placeholder="${r}" type="text" name="ei-contact-email">
                </div>
                </div>
            `), s && (c += `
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
            <div data-ei-autofields class="bv:mx-0 bv:px-0 bv:pt-0 bv:pb-[40px] bv:w-full" aria-label="${n}" role="group" style="scroll-margin-top: 20px;">
                <div class="bv:mb-[15px] bv:flex bv:items-center bv:justify-between bv:gap-[15px]">
                    <div data-orientation="horizontal" role="none" class="bv:bg-bv_dividerBorderColor bv:h-bv_dividerBorderWidth bv:w-full bv:flex-1"></div>
                    <p data-ei-autofields-heading class="bv:bv_text bv:font-bv_bodyBoldFontWeight bv:opacity-bv_bodyMutedOpacity bv:text-bv_bodyFontSize bv:font-bv_bodyFontFamily" role="group" tabindex="-1">${n}</p>
                    <div data-orientation="horizontal" role="none" class="bv:bg-bv_dividerBorderColor bv:h-bv_dividerBorderWidth bv:w-full bv:flex-1"></div>
                </div>
                <div class="bv:rounded-bv_cardBorderRadius bv:border-bv_cardBorderWidth bv:border-bv_cardBorderColor bv:bg-bv_cardBackground bv:text-bv_cardColor bv:shadow-bv_cardBoxShadow bv_card bv:relative bv:border-solid bv:select-none [&_.bv_card]:bv:shadow-none [&_.bv_card]:bv:bg-bv_cardInnerBackground bv:p-[25px] bv:bv_small:p-[20px]">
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
      const s = this.getSynxisDataLayer();
      if (s && s.length > 0)
        return this.extractSynxisProductsFromDataLayer(s);
    } catch (s) {
      console.error("SynXis: dataLayer fallback failed:", s);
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
      const s = await t.json();
      return this.extractSynxisCartApiData(s);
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
    var c, l, u, d, h, f, g, y, m, b, C, v, _, P, k, E, L, te, se, Ze;
    const t = [];
    let s = 0;
    const n = [], r = this.getSynxisActualTotal(), o = this._synxisSessionIds;
    try {
      const J = (e == null ? void 0 : e.ShoppingCart) || [], K = [];
      for (const O of J) {
        const R = ((l = (c = O == null ? void 0 : O.UpdatedData) == null ? void 0 : c.itinerary) == null ? void 0 : l.reservations) || [];
        for (const Ee of R)
          K.push({
            resv: Ee,
            itineraryNumber: (O == null ? void 0 : O.Itemid) || ""
          });
      }
      let et = K;
      if (o != null && o.sbeRcDecoded) {
        const O = K.filter(
          ({ resv: R }) => R.id === o.sbeRcDecoded
        );
        O.length > 0 && (et = O);
      }
      et === K && K.length > 1 && (et = [...K].sort(
        (O, R) => R.itineraryNumber.localeCompare(O.itineraryNumber)
      ).slice(0, 1));
      for (const { resv: O } of et) {
        const R = O.extrasFromShopping || {}, Ee = O.stayCriteria || {}, ys = O.guestCriteria || {}, $ = R.prices || {}, Ce = this.getCapturedSynxisReservation(O.id);
        O.id && n.push(String(O.id));
        const vs = ((h = (d = (u = $ == null ? void 0 : $.Total) == null ? void 0 : u.Price) == null ? void 0 : d.Total) == null ? void 0 : h.AmountWithTaxesFees) || ((y = (g = (f = $ == null ? void 0 : $.Total) == null ? void 0 : f.Price) == null ? void 0 : g.Total) == null ? void 0 : y.Amount) || ((b = (m = $ == null ? void 0 : $.Total) == null ? void 0 : m.Price) == null ? void 0 : b.Amount) || 0, bs = (($ == null ? void 0 : $.Daily) || []).map((ne) => {
          var ws, _s, Ss, ks, Es, Cs, Ts, Is, As, Ps;
          return {
            date: ne.Date,
            amount: ((_s = (ws = ne.Price) == null ? void 0 : ws.Total) == null ? void 0 : _s.Amount) || ((Ss = ne.Price) == null ? void 0 : Ss.Amount) || 0,
            amountWithTax: ((Es = (ks = ne.Price) == null ? void 0 : ks.Total) == null ? void 0 : Es.AmountWithTaxesFees) || 0,
            tax: ((Ts = (Cs = ne.Price) == null ? void 0 : Cs.Tax) == null ? void 0 : Ts.Amount) || 0,
            fees: ((As = (Is = ne.Price) == null ? void 0 : Is.Fees) == null ? void 0 : As.Amount) || 0,
            currency: (Ps = ne.Price) == null ? void 0 : Ps.CurrencyCode,
            inventory: ne.AvailableInventory
          };
        }), ir = {
          id: O.id,
          confirmationNumber: O.confirmationNumber,
          itineraryNumber: O.itineraryNumber,
          name: R.displayname || "Room",
          roomCode: Ee.roomCode,
          rateCode: Ee.rateCode,
          price: vs,
          actualTotal: r,
          discountedTotal: (Ce == null ? void 0 : Ce.total) ?? null,
          originalTotal: (Ce == null ? void 0 : Ce.originalTotal) ?? null,
          dailyRate: R.amount || R.amountWithTaxesFees,
          currency: R.currencyCode,
          dailyPrices: bs,
          taxes: ((_ = (v = (C = $ == null ? void 0 : $.Total) == null ? void 0 : C.Price) == null ? void 0 : v.Tax) == null ? void 0 : _.Amount) || 0,
          fees: ((E = (k = (P = $ == null ? void 0 : $.Total) == null ? void 0 : P.Price) == null ? void 0 : k.Fees) == null ? void 0 : E.Amount) || 0,
          startDate: (L = Ee.startDate) == null ? void 0 : L.split("T")[0],
          endDate: (te = Ee.endDate) == null ? void 0 : te.split("T")[0],
          nights: bs.length || null,
          adults: ys.numAdults || 1,
          children: ys.numChildren || 0,
          hotelId: String(O.hotelId),
          chainId: String(O.chainId),
          bedDescription: R.bedDescription,
          bedType: R.bedType,
          bedQuantity: R.bedQuantity,
          maxRoomSize: R.maxRoomSize,
          minRoomSize: R.minRoomSize,
          guestLimit: R.guestLimit,
          inventory: R.inventory,
          bookingPolicyCode: R.bookingPolicyCode,
          cancelPolicyCode: R.cancelPolicyCode,
          status: O.status,
          type: "room",
          quantity: 1,
          addons: O.addOns || [],
          image: R.coverImage || ((Ze = (se = R.imageUrls) == null ? void 0 : se[0]) == null ? void 0 : Ze.Path) || null
        };
        t.push(ir), s += vs;
      }
    } catch (J) {
      console.error("SynXis: Error extracting cart API data:", J);
    }
    const a = n.map(
      (J) => {
        var K;
        return ((K = this.getCapturedSynxisReservation(J)) == null ? void 0 : K.total) ?? null;
      }
    );
    return a.length > 0 && a.every((J) => J !== null && J > 0) ? s = a.reduce(
      (J, K) => J + K,
      0
    ) : s = this.selectSynxisTotal(s, r), { products: t, total: s };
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
    const s = t !== null && t > 0 ? t : null;
    if (e > 0) {
      if (s !== null) {
        if (s <= e && s > e * 0.5)
          return s;
        console.warn(
          `SynXis: Ignoring DOM total ${s}, API total is ${e}`
        );
      }
      return e;
    }
    return s !== null ? s : this.totalAverage || 0;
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
    if (!(cn || typeof window > "u")) {
      cn = !0;
      try {
        if (typeof window.fetch == "function") {
          const e = window.fetch;
          window.fetch = (t, s) => {
            const n = e.call(window, t, s);
            try {
              const r = typeof t == "string" ? t : t instanceof URL ? t.href : t == null ? void 0 : t.url;
              this.isSynxisCreateReservationUrl(r) && n.then(
                (o) => this.readSynxisReservationResponse(o),
                () => {
                }
              );
            } catch {
            }
            return n;
          };
        }
      } catch (e) {
        console.warn("SynXis: Could not wrap fetch:", e);
      }
      try {
        const e = typeof XMLHttpRequest < "u" ? XMLHttpRequest.prototype : null;
        if (e) {
          const t = e.open, s = e.send, n = this;
          e.open = function(...r) {
            try {
              this.__eiSynxisUrl = String(r[1] ?? "");
            } catch {
            }
            return t.apply(this, r);
          }, e.send = function(...r) {
            try {
              n.isSynxisCreateReservationUrl(
                this.__eiSynxisUrl
              ) && this.addEventListener("loadend", () => {
                try {
                  const o = this.responseType === "" || this.responseType === "text" ? JSON.parse(this.responseText) : this.response;
                  n.captureSynxisReservationResponse(o);
                } catch {
                }
              });
            } catch {
            }
            return s.apply(this, r);
          };
        }
      } catch (e) {
        console.warn("SynXis: Could not wrap XMLHttpRequest:", e);
      }
    }
  }
  isSynxisCreateReservationUrl(e) {
    return typeof e == "string" && e.toLowerCase().includes(
      ka.toLowerCase()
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
    var t, s, n, r, o, a;
    try {
      const c = this.findSynxisReservationNode(e);
      if (!c)
        return null;
      const l = c.node, u = ((s = (t = l.Prices) == null ? void 0 : t.Total) == null ? void 0 : s.Total) ?? ((r = (n = l.prices) == null ? void 0 : n.Total) == null ? void 0 : r.Total) ?? {}, d = l.Id ?? l.id, h = Number(u.AmountWithTaxesFees ?? u.Amount);
      if (!d || !Number.isFinite(h) || h <= 0)
        return null;
      const f = Number(u.OriginalAmount), g = {
        id: String(d),
        total: h,
        originalTotal: u.OriginalAmount != null && Number.isFinite(f) ? f : null,
        currency: l.CurrencyCode ?? l.currencyCode ?? ((a = (o = l.Prices) == null ? void 0 : o.Total) == null ? void 0 : a.CurrencyCode) ?? u.CurrencyCode ?? null,
        hasDiscount: l.hasDiscount ?? l.HasDiscount,
        promotionDiscount: l.promotionDiscount ?? l.PromotionDiscount ?? null
      };
      return Nt.set(g.id, g), this.saveToSessionStorage(
        an + g.id,
        JSON.stringify(g)
      ), g;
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
  findSynxisReservationNode(e, t = "", s = 0) {
    var o, a, c, l;
    if (!e || typeof e != "object" || s > 4)
      return null;
    const n = ((a = (o = e.Prices) == null ? void 0 : o.Total) == null ? void 0 : a.Total) ?? ((l = (c = e.prices) == null ? void 0 : c.Total) == null ? void 0 : l.Total);
    if (n && typeof n == "object" && (e.Id ?? e.id))
      return { node: e, path: t };
    const r = Array.isArray(e) ? e.map((u, d) => [String(d), u]) : Object.entries(e);
    for (const [u, d] of r) {
      if (!d || typeof d != "object")
        continue;
      const h = this.findSynxisReservationNode(
        d,
        t ? `${t}.${u}` : u,
        s + 1
      );
      if (h)
        return h;
    }
    return null;
  }
  /**
   * Captured reservation by id: memory first, then the sessionStorage copy
   * written on the room-selection page.
   */
  getCapturedSynxisReservation(e) {
    if (!e)
      return null;
    const t = String(e), s = Nt.get(t);
    if (s)
      return s;
    const n = this.getFromSessionStorage(an + t);
    if (!n)
      return null;
    try {
      const r = JSON.parse(n);
      if (r && typeof r.total == "number")
        return Nt.set(t, r), r;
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
    const s = t.lastIndexOf("."), n = t.lastIndexOf(",");
    let r;
    if (s !== -1 && n !== -1)
      r = s > n ? t.replace(/,/g, "") : t.replace(/\./g, "").replace(",", ".");
    else if (s === -1 && n === -1)
      r = t;
    else {
      const a = s !== -1 ? "." : ",", c = Math.max(s, n), l = t.split(a).length - 1, u = t.length - c - 1;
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
    let s = null, n = null;
    if (typeof window < "u" && (s = new URLSearchParams(window.location.search).get("sbe_rc"), s))
      try {
        n = atob(s);
      } catch {
      }
    return !e && !t && !s ? null : { sbeSessionId: e, shoppingCartId: t, sbeRc: s, sbeRcDecoded: n };
  }
  /**
   * Get SynXis-related entries from window.dataLayer (fallback)
   */
  getSynxisDataLayer() {
    if (typeof window > "u")
      return null;
    const e = window.dataLayer;
    return Array.isArray(e) ? e.filter((t) => {
      var s, n;
      return t.Cart || ((s = t.ecommerce) == null ? void 0 : s.checkout) || ((n = t.ecommerce) == null ? void 0 : n.items) || t.HName || t.HOTEL_ID || t.event === "checkout" || t.event === "checkoutLoad" || t.event === "app" || t.event === "purchase" || t.event === "confirmation" || t.event === "rooms.add" || t.TotalCost != null;
    }) : null;
  }
  /**
   * Extract products and total from SynXis dataLayer entries (fallback)
   */
  extractSynxisProductsFromDataLayer(e) {
    const t = [];
    let s = 0;
    try {
      const n = e.find((o) => o.event === "checkout") || e.find((o) => o.event === "purchase") || e.find((o) => o.event === "app" && o.Cart) || e.find((o) => o.Cart) || e.find((o) => o.event === "app") || {};
      s = n.TotalCostWithTax || n.TotalCost || n.ItineraryPrice || this.totalAverage || 0;
      const r = n.Cart || [];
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
      }) : (n.RoomCode || n.RoomName) && t.push({
        id: n.RoomCode || n.HOTEL_ID,
        name: n.RoomName || "Room",
        price: s,
        quantity: 1,
        type: "room",
        startDate: n.ArrivalDt,
        endDate: n.DepartDt,
        roomCode: n.RoomCode,
        rateCode: n.RateCode,
        rateName: n.RateName,
        hotelName: n.HName,
        hotelId: n.HOTEL_ID,
        nights: n.NightsQty,
        adults: n.AdultQty,
        children: n.ChildQty,
        dailyRate: n.ItineraryDailyRate,
        currency: n.CurrCode,
        taxes: n.Taxes || 0
      });
    } catch (n) {
      console.error("SynXis: Error extracting dataLayer data:", n);
    }
    return { products: t, total: s };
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
      const s = this.readElinapmsStay(document), n = Array.from(e).map((o) => {
        const a = o, c = this.readElinapmsStay(a) ?? s;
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
      return { products: n, total: r };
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
      const t = e.dataset, s = t && t.startdate && t.enddate ? e : e.querySelector("[data-startdate][data-enddate]");
      if (!s) return null;
      const n = /^(\d{4})-(\d{2})-(\d{2})/, r = n.exec(s.dataset.startdate ?? ""), o = n.exec(s.dataset.enddate ?? "");
      if (!r || !o) return null;
      const a = r[0], c = o[0], l = Math.round(
        (Date.UTC(+o[1], +o[2] - 1, +o[3]) - Date.UTC(+r[1], +r[2] - 1, +r[3])) / 864e5
      );
      if (l < 1 || l > 60) return null;
      const u = Number(s.dataset.nights), d = Number.isInteger(u) && u > 0 ? u : l;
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
    const s = t.querySelector(".formattedCurrency"), n = s ? this.parseElinapmsNumber(s.textContent) : 0, r = t.querySelector(".plusFees"), o = r ? this.parseElinapmsNumber(r.dataset.att) : 0;
    let a = 0;
    const c = document.getElementById("addonsTotal");
    if (c) {
      const l = c.querySelector(".formattedCurrency");
      a = l ? this.parseElinapmsNumber(l.textContent) : 0;
    }
    return n + o + a;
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
    var n;
    if (typeof document > "u")
      return null;
    const s = `; ${document.cookie}`.split(`; ${e}=`);
    return s.length === 2 && ((n = s.pop()) == null ? void 0 : n.split(";").shift()) || null;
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
    var t, s, n;
    return ((n = (s = (t = this.campaign) == null ? void 0 : t.input_mapping) == null ? void 0 : s.field_mappings) == null ? void 0 : n[e]) ?? B.CONTACT_DEFAULT_FIELDS[e] ?? e;
  }
  /**
   * Keep contact details for our contact section that were not typed into
   * it: the ones a restored cart was saved with. Never over a value the
   * visitor has given since.
   */
  static rememberContact(e) {
    const { countryCode: t, number: s } = e.phone ? U.splitPhone(e) : { countryCode: null, number: "" }, n = {
      emailAddress: e.email,
      phoneCountryCode: t,
      phoneNumber: s
    };
    try {
      for (const r of Object.keys(n)) {
        const o = B.CONTACT_STORAGE_KEYS[r];
        n[r] && !sessionStorage.getItem(o) && sessionStorage.setItem(o, n[r]);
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
    var e, t;
    for (const s of this.contactInputs()) {
      if (s.value)
        continue;
      const n = s.dataset.eiContact ?? "", r = B.CONTACT_STORAGE_KEYS[n], o = (r ? this.getFromSessionStorage(r) : null) || (n === "emailAddress" ? (e = U.clean(
        this.getFromSessionStorage(de.STORAGE_KEY),
        null,
        null
      )) == null ? void 0 : e.email : null);
      o && (s.value = o, this.saveContactToStorage(s), (t = this.inputDetector) == null || t.setField(this.contactFieldName(n), o, {
        silent: !0
      }));
    }
  }
  /** An emptied input forgets its stored value too. */
  saveContactToStorage(e) {
    var n;
    const t = B.CONTACT_STORAGE_KEYS[e.dataset.eiContact ?? ""];
    if (!t)
      return;
    const s = e.value.trim();
    if (s) {
      this.saveToSessionStorage(t, s), e.dataset.eiContact === "emailAddress" && this.getFromSessionStorage(de.STORAGE_KEY) && ((n = U.clean(s, null, null)) != null && n.email) && this.saveToSessionStorage(de.STORAGE_KEY, s);
      return;
    }
    this.removeFromSessionStorage(t), e.dataset.eiContact === "emailAddress" && this.removeFromSessionStorage(de.STORAGE_KEY);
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
    const s = t.dataset.eiContact ?? "", n = t.value.trim();
    if (n) {
      const o = s === "phoneNumber" ? (r = this.contactInput("phoneCountryCode")) == null ? void 0 : r.value.trim() : "";
      o && this.inputDetector.setField(
        this.contactFieldName("phoneCountryCode"),
        o,
        { silent: !0 }
      ), this.inputDetector.setField(this.contactFieldName(s), n), this.copyContactToCheckout();
      return;
    }
    this.inputDetector.removeField(this.contactFieldName(s)), s === "phoneNumber" && this.inputDetector.removeField(
      this.contactFieldName("phoneCountryCode")
    );
  }
  /**
   * Fill what the visitor gave us into BookVisit's own checkout fields, so
   * they do not type it twice. Fields they already filled are left alone.
   */
  copyContactToCheckout() {
    var t, s, n, r;
    if (!((t = this.autofieldSection) != null && t.isConnected))
      return;
    const e = U.clean(
      (s = this.contactInput("emailAddress")) == null ? void 0 : s.value,
      (n = this.contactInput("phoneNumber")) == null ? void 0 : n.value,
      (r = this.contactInput("phoneCountryCode")) == null ? void 0 : r.value
    );
    e && this.contactPrefill.fill(e);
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
    const t = 30, s = 300, n = (o) => {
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
          const f = o.querySelector(
            '#registrationManualPhonePrefix input[type="text"]'
          );
          f && (f.value = l, f.dispatchEvent(
            new Event("input", { bubbles: !0 })
          ), f.dispatchEvent(
            new Event("change", { bubbles: !0 })
          ));
          const g = o.getElementById(
            "registrationManualPhonePrefix"
          );
          if (g) {
            const y = g.querySelector(
              ".css-1yh68ch-singleValue"
            );
            y && (y.textContent = l);
          }
        } else l && !d && (a = !1);
        const h = o.getElementById(
          "registrationManualPhoneNumber"
        );
        h && u && !h.value ? (h.value = u, h.dispatchEvent(
          new Event("input", { bubbles: !0 })
        ), h.dispatchEvent(
          new Event("change", { bubbles: !0 })
        )) : u && !h && (a = !1);
      }
      return a;
    }, r = () => {
      let o = !0;
      const a = n(document);
      a || (o = !1);
      const c = document.querySelectorAll("iframe");
      let l = !1;
      c.forEach((u) => {
        var d;
        try {
          const h = u.contentDocument || ((d = u.contentWindow) == null ? void 0 : d.document);
          h && (n(h) ? l = !0 : o = !1);
        } catch {
          this.tryPostMessageToIframe(u);
        }
      }), (a || l) && (o = !0), !o && e < t ? (e++, setTimeout(r, s)) : e >= t && !o && console.warn(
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
    var t, s, n, r, o, a, c, l, u;
    try {
      const d = this.getFromSessionStorage("autofield_email"), h = this.getFromSessionStorage(
        "autofield_phoneCountryCode"
      ), f = this.getFromSessionStorage(
        "autofield_phoneNumber"
      );
      if (!d && !h && !f)
        return;
      let g = "*";
      if (e.src)
        try {
          g = new URL(e.src).origin;
        } catch {
        }
      const y = ((t = e.src) == null ? void 0 : t.includes("dibspayment.eu")) || ((s = e.src) == null ? void 0 : s.includes("dibs.")) || ((n = e.name) == null ? void 0 : n.toLowerCase().includes("dibs")), m = ((r = e.src) == null ? void 0 : r.includes("netseasy")) || ((o = e.src) == null ? void 0 : o.includes("nets.eu")) || ((a = e.src) == null ? void 0 : a.includes("nexigroup.com")) || ((c = e.src) == null ? void 0 : c.includes("dibspayment.eu")) || // Dibs is part of Nexi Group
      ((l = e.name) == null ? void 0 : l.toLowerCase().includes("nets")) || ((u = e.name) == null ? void 0 : u.toLowerCase().includes("easy"));
      if (!e.contentWindow)
        return;
      [
        // Format 1: Our standard format
        {
          type: "ekteintelligens-autofill",
          email: d || null,
          phoneCountryCode: h || null,
          phoneNumber: f || null
        },
        // Format 2: Dibs/Nets Easy-specific formats
        ...y || m ? [
          {
            type: "dibs-autofill",
            email: d || null,
            phoneCountryCode: h || null,
            phoneNumber: f || null
          },
          {
            type: "nets-easy-autofill",
            email: d || null,
            phoneCountryCode: h || null,
            phoneNumber: f || null
          },
          {
            action: "autofill",
            data: {
              email: d || null,
              phoneCountryCode: h || null,
              phoneNumber: f || null
            }
          },
          {
            event: "customer-data",
            customer: {
              email: d || null,
              phone: f ? `${h || ""}${f}` : null,
              phoneCountryCode: h || null
            }
          }
        ] : [],
        // Format 3: Generic autofill format
        {
          action: "autofill-fields",
          email: d || null,
          phoneCountryCode: h || null,
          phoneNumber: f || null
        }
      ].forEach((C) => {
        try {
          e.contentWindow.postMessage(C, g);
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
      t.forEach((s) => {
        s.addedNodes.forEach((n) => {
          if (n.nodeType === Node.ELEMENT_NODE) {
            const r = n;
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
      } catch (s) {
        console.warn(
          `Failed to save to sessionStorage (${e}):`,
          s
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
      const s = window.location.href;
      s !== e && (e = s, this.checkAndFillPaymentPageFields(), this.syncAutofields());
    }, 500);
    this._urlCheckInterval = t;
  }
};
p(B, "BASKET_FETCH_TIMEOUT_MS", 8e3), p(B, "LISTENER_REFRESH_MS", 250), /**
 * sessionStorage key for each contact input, by the BookVisit field it
 * stands in for. Read again on the payment page.
 */
p(B, "CONTACT_STORAGE_KEYS", {
  emailAddress: "autofield_email",
  phoneCountryCode: "autofield_phoneCountryCode",
  phoneNumber: "autofield_phoneNumber"
}), /** Session content key for each contact input without a field mapping. */
p(B, "CONTACT_DEFAULT_FIELDS", {
  emailAddress: "email",
  phoneCountryCode: "phoneCountryCode",
  phoneNumber: "phone_number"
});
let Ne = B;
class Ea {
  constructor(e) {
    p(this, "options");
    p(this, "supabaseService");
    p(this, "campaign");
    p(this, "formData", {});
    p(this, "inputListeners", []);
    p(this, "buttonListeners", []);
    p(this, "submitListener");
    p(this, "isInitialized", !1);
    this.options = e, this.supabaseService = new _e(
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
      const s = e[t];
      if (s.type === "checkbox") {
        const n = this.getElementBySelector(
          s.selector_type,
          s.selector_value
        );
        if (n) {
          const r = s.true_value || "on", o = this.isCheckboxChecked(n), a = this.getCheckboxValue(n);
          o && a === r ? this.formData[t] = !0 : this.formData[t] = !1;
        } else
          this.formData[t] = s.default_value !== void 0 ? s.default_value : !1;
      } else s.default_value !== void 0 && (this.formData[t] = s.default_value);
    });
  }
  setupInputListeners() {
    if (!this.campaign) return;
    const { input_mapping: e } = this.campaign;
    Object.keys(e).forEach((t) => {
      const s = e[t];
      if (s.type !== "input" && s.type !== "checkbox") return;
      const n = this.getElementBySelector(
        s.selector_type,
        s.selector_value
      );
      if (!n) {
        console.warn(
          `Could not find element for field "${t}" with selector type "${s.selector_type}" and value "${s.selector_value}"`
        );
        return;
      }
      const r = (o) => {
        this.handleInputChange(
          t,
          o.target,
          s
        );
      };
      if (s.type === "checkbox") {
        if (n instanceof HTMLButtonElement || n.getAttribute("role") === "checkbox") {
          n.addEventListener("click", () => {
            setTimeout(() => {
              this.handleInputChange(t, n, s);
            }, 0);
          });
          const o = new MutationObserver(() => {
            this.handleInputChange(t, n, s);
          });
          o.observe(n, {
            attributes: !0,
            attributeFilter: ["aria-checked", "data-state"]
          }), n._eiObserver = o;
        } else
          n.addEventListener("change", r);
        this.handleInputChange(t, n, s);
      } else
        n.addEventListener("blur", r), n.addEventListener("change", r);
      this.inputListeners.push({ element: n, fieldName: t, handler: r });
    });
  }
  setupButtonListeners() {
    if (!this.campaign) return;
    const { input_mapping: e } = this.campaign;
    Object.keys(e).forEach((t) => {
      const s = e[t];
      if (s.type !== "button" || s.mode !== "toggle") return;
      const n = this.getElementBySelector(
        s.selector_type,
        s.selector_value
      );
      if (!n) {
        console.warn(
          `Could not find button element for field "${t}" with selector type "${s.selector_type}" and value "${s.selector_value}"`
        );
        return;
      }
      const r = (o) => {
        o.preventDefault(), this.handleButtonToggle(t, s.default_value);
      };
      n.addEventListener("click", r), this.buttonListeners.push({ element: n, fieldName: t, handler: r });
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
    const s = (n) => {
      this.handleSubmit(n);
    };
    t.addEventListener("click", s), this.submitListener = { element: t, handler: s };
  }
  getElementBySelector(e, t) {
    const s = t.replace(/\\\\/g, "\\");
    switch (e) {
      case "name":
        return document.querySelector(
          `[name="${s}"]`
        );
      case "id":
        return document.getElementById(s);
      case "querySelector":
        try {
          return document.querySelector(s);
        } catch (n) {
          return console.warn(
            `Invalid querySelector: ${s}`,
            n
          ), null;
        }
      case "class":
        return document.querySelector(
          `.${s}`
        );
      default:
        return e.startsWith("data-") ? document.querySelector(
          `[${e}="${s}"]`
        ) : document.querySelector(
          `[${e}="${s}"]`
        );
    }
  }
  isCheckboxChecked(e) {
    if (e instanceof HTMLInputElement && e.type === "checkbox")
      return e.checked;
    if (e.getAttribute("role") === "checkbox") {
      const t = e.getAttribute("aria-checked"), s = e.getAttribute("data-state");
      if (t === "true")
        return !0;
      if (t === "false")
        return !1;
      if (s === "checked")
        return !0;
      if (s === "unchecked")
        return !1;
    }
    return !1;
  }
  getCheckboxValue(e) {
    return e instanceof HTMLInputElement && e.type === "checkbox" ? e.value || "on" : e.getAttribute("value") || "on";
  }
  handleInputChange(e, t, s) {
    var n;
    if ((s == null ? void 0 : s.type) === "checkbox") {
      const r = s.true_value || "on", o = this.isCheckboxChecked(t), a = this.getCheckboxValue(t);
      o && a === r ? this.formData[e] = !0 : this.formData[e] = !1;
      return;
    }
    t instanceof HTMLInputElement ? this.formData[e] = t.value : t instanceof HTMLSelectElement ? this.formData[e] = t.value : t instanceof HTMLTextAreaElement ? this.formData[e] = t.value : this.formData[e] = t.getAttribute("value") || ((n = t.textContent) == null ? void 0 : n.trim()) || "";
  }
  handleButtonToggle(e, t) {
    const s = this.formData[e] ?? t ?? !1;
    this.formData[e] = !s;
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
class Ca {
  constructor(e) {
    // @ts-ignore
    p(this, "options");
    p(this, "isInitialized", !1);
    p(this, "currentPage", "");
    p(this, "currentVisitStartTime", 0);
    /** Start of the current foreground segment; 0 while paused. */
    p(this, "segmentStart", 0);
    p(this, "data", { visits: [] });
    p(this, "storageKey", "ei_enhanced_insights");
    p(this, "popstateHandler");
    // private pushstateHandler?: () => void;
    // private replacestateHandler?: () => void;
    p(this, "beforeunloadHandler");
    p(this, "visibilityChangeHandler");
    p(this, "originalPushState");
    p(this, "originalReplaceState");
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
      const s = e.originalPushState.apply(history, t);
      return setTimeout(() => {
        e.trackPageEntry();
      }, 0), s;
    }, history.replaceState = function(...t) {
      e.trackPageExit();
      const s = e.originalReplaceState.apply(history, t);
      return setTimeout(() => {
        e.trackPageEntry();
      }, 0), s;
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
      qo();
    }
  }
  getData() {
    return this.loadDataFromStorage(), { ...this.data };
  }
  getVisits() {
    return this.loadDataFromStorage(), [...this.data.visits];
  }
  clearData() {
    this.data = { visits: [] }, this.saveDataToStorage();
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
const we = class we {
  constructor(e) {
    p(this, "supabaseService");
    p(this, "isInitialized", !1);
    this.supabaseService = new _e(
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
        we.URL_PARAM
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
        we.STORAGE_KEY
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
          we.STORAGE_KEY,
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
p(we, "URL_PARAM", "s"), /** sessionStorage key holding the short ids already tracked this session. */
p(we, "STORAGE_KEY", "ei_tracked_subscriber_ids");
let ss = we;
const le = class le {
  constructor() {
    p(this, "overlay");
    p(this, "banners", []);
  }
  showLoading(e, t, s) {
    if (typeof document > "u" || this.overlay)
      return;
    this.ensureStyle();
    const n = document.createElement("div");
    n.setAttribute("data-ei-restore-overlay", ""), n.setAttribute("role", "dialog"), n.setAttribute("aria-modal", "true"), n.setAttribute("aria-busy", "true"), n.style.cssText = [
      "position:fixed",
      "inset:0",
      `z-index:${le.Z_INDEX}`,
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
    const a = this.closeButton(t, s);
    a.style.position = "absolute", a.style.top = "8px", a.style.right = "8px", n.append(r, o, a), document.body.appendChild(n), this.overlay = n;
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
    const s = document.createElement("div");
    s.setAttribute("data-ei-restore-banner", ""), s.setAttribute("role", "alert"), s.style.cssText = [
      "position:fixed",
      `top:${12 + this.banners.length * 8}px`,
      "left:50%",
      "transform:translateX(-50%)",
      `z-index:${le.Z_INDEX}`,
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
    const n = document.createElement("p");
    n.style.cssText = "margin:0;flex:1", n.textContent = e;
    const r = this.closeButton(t, () => {
      s.remove(), this.banners = this.banners.filter((o) => o !== s);
    });
    s.append(n, r), document.body.appendChild(s), this.banners.push(s);
  }
  destroy() {
    this.hideLoading(), this.banners.forEach((e) => e.remove()), this.banners = [];
  }
  closeButton(e, t) {
    const s = document.createElement("button");
    return s.type = "button", s.setAttribute("data-ei-restore-close", ""), s.setAttribute("aria-label", e), s.textContent = "×", s.style.cssText = "min-width:44px;min-height:44px;border:0;background:transparent;color:inherit;font-size:24px;line-height:1;cursor:pointer", s.addEventListener("click", t), s;
  }
  ensureStyle() {
    if (document.getElementById(le.STYLE_ID))
      return;
    const e = document.createElement("style");
    e.id = le.STYLE_ID, e.textContent = "@keyframes ei-restore-spin{to{transform:rotate(360deg)}}", document.head.appendChild(e);
  }
};
p(le, "STYLE_ID", "ei-restore-style"), p(le, "Z_INDEX", "2147483646");
let ns = le;
const V = class V {
  static get(e) {
    const t = V.locale();
    return V.TEXT[t][e];
  }
  static forNotice(e) {
    const t = (n) => V.formatMoney(n ?? 0, e.currency), s = {
      oldPrice: t(e.oldPrice),
      newPrice: t(e.newPrice),
      savings: t(e.savings),
      promoCode: e.promoCode ?? ""
    };
    return V.get(e.kind).replace(
      /\{(\w+)\}/g,
      (n, r) => s[r] ?? n
    );
  }
  static locale() {
    const e = us.getUserLocale(), t = V.LOCALE_ALIASES[e] ?? e;
    return V.TEXT[t] ? t : "en";
  }
  static formatMoney(e, t) {
    const s = V.locale();
    if (t)
      try {
        return new Intl.NumberFormat(s, {
          style: "currency",
          currency: t,
          maximumFractionDigits: 0
        }).format(e);
      } catch {
      }
    const n = new Intl.NumberFormat(s, {
      maximumFractionDigits: 0
    }).format(e);
    return t ? `${n} ${t}` : n;
  }
};
p(V, "TEXT", {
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
}), p(V, "LOCALE_ALIASES", {
  no: "nb",
  nn: "nb"
});
let oe = V;
const T = class T {
  constructor(e) {
    p(this, "options");
    p(this, "supabaseService");
    p(this, "overlay", new ns());
    p(this, "controller");
    p(this, "isInitialized", !1);
    p(this, "lastOutcome");
    p(this, "prefill", new U());
    this.options = e, this.supabaseService = new _e(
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
    const s = await this.run(e, t);
    return this.lastOutcome = s, this.supabaseService.createAssistantEvent({
      id_short_encoded: e,
      type: "cart_restore",
      outcome: s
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
    var s, n;
    if (((s = this.options.features) == null ? void 0 : s.cartRestore) !== !0)
      return null;
    const e = await this.supabaseService.getCheckoutCampaign(
      this.options.checkoutCampaignId
    ), t = (n = e == null ? void 0 : e.config) == null ? void 0 : n.bookvisit;
    return (e == null ? void 0 : e.type) !== "bookvisit" || (t == null ? void 0 : t.restore) !== !0 ? null : t.channel_id || null;
  }
  /**
   * Run the restore under one master timer. On expiry, or when the visitor
   * closes the overlay, every request is aborted and the overlay removed.
   */
  async run(e, t) {
    const s = new AbortController();
    this.controller = s;
    const n = { current: "spec" };
    let r = !1, o = !1;
    const a = () => this.overlay.showLoading(
      oe.get("restoring"),
      oe.get("close"),
      () => s.abort()
    ), c = setTimeout(() => {
      r = !0, s.abort(), this.overlay.hideLoading();
    }, T.TIMEOUT_MS);
    let l = [];
    try {
      const u = await this.restore(
        e,
        t,
        s.signal,
        n,
        a
      );
      return l = u.notices, u.continueTo && (this.storePendingNotices(l), this.storePendingContact(u.contact), l = [], o = !0, this.navigate(u.continueTo)), u.outcome;
    } catch (u) {
      const d = n.current === "spec" ? [] : [{ kind: "failed" }];
      return s.signal.aborted ? r ? (l = d, n.current === "token" ? "no_token" : "timeout") : "cancelled" : (console.error("Cart restore failed:", u), l = d, "failed");
    } finally {
      o || (clearTimeout(c), this.overlay.hideLoading()), l.forEach(
        (u) => this.overlay.showBanner(
          oe.forNotice(u),
          oe.get("close")
        )
      ), this.controller === s && (this.controller = void 0);
    }
  }
  async restore(e, t, s, n, r) {
    var y;
    const o = {
      outcome: "failed",
      notices: [{ kind: "failed" }]
    };
    n.current = "spec";
    const a = await this.abortable(
      this.supabaseService.getCartRestore(
        e,
        this.getRestoreToken(),
        this.options.organizationId,
        this.options.checkoutCampaignId
      ),
      s
    ), c = a ? this.getRestorableRooms(a) : null;
    if (!a || !c)
      return { outcome: "invalid_link", notices: [] };
    if (r(), c.some((m) => m.startDate < this.today()))
      return { outcome: "unavailable", notices: [{ kind: "unavailable" }] };
    const l = new Je(t);
    if (n.current = "token", !await this.abortable(l.waitForToken(s), s))
      return { ...o, outcome: "no_token" };
    n.current = "basket";
    const d = await this.abortable(l.getBasket(s), s);
    if (!d)
      return o;
    if (Je.basketHasRooms(d))
      return { outcome: "basket_exists", notices: [] };
    a.session_id && Ne.saveSessionIdToStorage(
      a.session_id,
      "restore"
    ), n.current = "search";
    const h = ((y = a.promo_code) == null ? void 0 : y.trim()) || void 0, f = [];
    for (const m of this.groupByStay(c)) {
      const b = {
        startDate: m[0].startDate,
        endDate: m[0].endDate,
        roomConfigs: m.map((P) => this.toRoomConfig(P))
      }, [C, v] = await this.abortable(
        Promise.all([
          l.search(b, s),
          h ? l.search({ ...b, promoCode: h }, s) : Promise.resolve(null)
        ]),
        s
      );
      if (!C)
        return o;
      const _ = this.matchRooms(m, C, v);
      if (!_)
        return { outcome: "unavailable", notices: [{ kind: "unavailable" }] };
      f.push(..._);
    }
    n.current = "add";
    for (const [m, b] of f.entries())
      if (!await this.abortable(
        l.addRoom(b.hitKey, b.resultId, m > 0, s),
        s
      ))
        return o;
    const g = this.buildNotices(f, h);
    return {
      outcome: g.some((m) => m.kind === "priceChanged") ? "restored_price_changed" : "restored",
      notices: g,
      continueTo: this.continueUrl(),
      contact: U.clean(a.email, a.phone, a.phone_country_code) ?? void 0
    };
  }
  /**
   * The rooms of a stored cart, or null when any of them cannot be
   * searched again. Add-ons are not restored.
   */
  getRestorableRooms(e) {
    const t = e.products.filter((n) => (n == null ? void 0 : n.type) === "room");
    return t.length === 0 ? null : t.every(
      (n) => {
        var r;
        return typeof n.id == "string" && n.id.length > 0 && T.DATE_PATTERN.test(n.startDate ?? "") && T.DATE_PATTERN.test(n.endDate ?? "") && n.endDate > n.startDate && Number.isInteger((r = n.roomConfig) == null ? void 0 : r.adults) && n.roomConfig.adults > 0;
      }
    ) ? t : null;
  }
  groupByStay(e) {
    const t = /* @__PURE__ */ new Map();
    for (const s of e) {
      const n = `${s.startDate}|${s.endDate}`;
      t.set(n, [...t.get(n) ?? [], s]);
    }
    return Array.from(t.values());
  }
  /** search-v1 takes `childAges: []`, never null, and no other fields. */
  toRoomConfig(e) {
    var s, n;
    const t = (s = e.roomConfig) == null ? void 0 : s.childAges;
    return {
      adults: ((n = e.roomConfig) == null ? void 0 : n.adults) ?? 1,
      childAges: Array.isArray(t) ? t.filter((r) => Number.isInteger(r)) : []
    };
  }
  /**
   * Find each room's rate in the search results: same room and rate plan
   * (by id, or by name for carts saved before rate plan ids were stored).
   * Null when any room has no match; a different rate is never picked.
   */
  matchRooms(e, t, s) {
    const n = /* @__PURE__ */ new Set(), r = /* @__PURE__ */ new Set(), o = [];
    for (const a of e) {
      const c = this.findHit(t.hits, a, n);
      if (!c)
        return null;
      n.add(c.hitKey);
      const l = s ? this.findHit(s.hits, a, r) : null;
      l && r.add(l.hitKey), o.push({
        room: a,
        hitKey: (l == null ? void 0 : l.hitKey) ?? c.hitKey,
        resultId: l && s ? s.resultId : t.resultId,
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
  findHit(e, t, s) {
    var o;
    const n = (o = t.ratePlan) == null ? void 0 : o.trim().toLowerCase(), r = this.toRoomConfig(t);
    return e.find((a) => {
      var c;
      return s.has(a.hitKey) || a.roomId !== t.id || a.roomConfig && !this.sameGuests(a.roomConfig, r) ? !1 : t.ratePlanId ? a.ratePlanId === t.ratePlanId : !!n && ((c = a.ratePlanName) == null ? void 0 : c.trim().toLowerCase()) === n;
    }) ?? null;
  }
  sameGuests(e, t) {
    const s = (n) => [...n.childAges].sort((r, o) => r - o).join(",");
    return e.adults === t.adults && s(e) === s(t);
  }
  buildNotices(e, t) {
    var r;
    const s = [], n = ((r = e.find((o) => o.currency)) == null ? void 0 : r.currency) ?? null;
    if (e.every((o) => o.plainPrice !== null)) {
      const o = e.reduce(
        (c, l) => c + Math.round(l.room.price),
        0
      ), a = e.reduce(
        (c, l) => c + l.plainPrice,
        0
      );
      o !== a && s.push({ kind: "priceChanged", oldPrice: o, newPrice: a, currency: n });
    }
    if (t) {
      const o = e.reduce(
        (a, c) => c.plainPrice !== null && c.promoPrice !== null && c.promoPrice < c.plainPrice ? a + (c.plainPrice - c.promoPrice) : a,
        0
      );
      o > 0 && s.push({ kind: "promoApplied", promoCode: t, savings: o, currency: n });
    }
    return s;
  }
  /**
   * Checkout page on this site, keeping the language prefix (`/no/…`) and
   * every query param except `s` and `rt`.
   */
  continueUrl() {
    var n;
    const e = new URLSearchParams(window.location.search);
    e.delete(T.URL_PARAM), e.delete(T.TOKEN_PARAM);
    const t = e.toString();
    return `${((n = T.LANGUAGE_PREFIX.exec(window.location.pathname)) == null ? void 0 : n[0]) ?? ""}${T.CONTINUE_PATH}${t ? `?${t}` : ""}`;
  }
  abortable(e, t) {
    return new Promise((s, n) => {
      if (t.aborted) {
        n(new Error("Cart restore aborted"));
        return;
      }
      const r = () => n(new Error("Cart restore aborted"));
      t.addEventListener("abort", r, { once: !0 }), e.then(s, n).finally(
        () => t.removeEventListener("abort", r)
      );
    });
  }
  today() {
    const e = /* @__PURE__ */ new Date(), t = (s) => String(s).padStart(2, "0");
    return `${e.getFullYear()}-${t(e.getMonth() + 1)}-${t(e.getDate())}`;
  }
  getShortId() {
    try {
      const e = new URLSearchParams(window.location.search).get(
        T.URL_PARAM
      );
      return e && e.trim() ? e.trim() : null;
    } catch {
      return null;
    }
  }
  getRestoreToken() {
    var e;
    try {
      const t = (e = new URLSearchParams(window.location.search).get(T.TOKEN_PARAM)) == null ? void 0 : e.trim();
      return t && T.TOKEN_PATTERN.test(t) ? t : null;
    } catch {
      return null;
    }
  }
  getAttemptedIds() {
    try {
      const e = JSON.parse(
        sessionStorage.getItem(T.ATTEMPTED_KEY) ?? "[]"
      );
      return Array.isArray(e) ? e : [];
    } catch {
      return [];
    }
  }
  markAttempted(e) {
    try {
      sessionStorage.setItem(
        T.ATTEMPTED_KEY,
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
          T.NOTICES_KEY,
          JSON.stringify(e)
        );
      } catch (t) {
        console.warn("Failed to persist cart restore notices:", t);
      }
  }
  storePendingContact(e) {
    if (e)
      try {
        sessionStorage.setItem(T.CONTACT_KEY, JSON.stringify(e));
      } catch (t) {
        console.warn("Failed to persist cart restore contact:", t);
      }
  }
  /** Fill the contact saved by a restore into the checkout form. */
  fillPendingContact() {
    let e = null;
    try {
      e = sessionStorage.getItem(T.CONTACT_KEY), sessionStorage.removeItem(T.CONTACT_KEY);
    } catch {
      return;
    }
    let t = null;
    try {
      t = e ? JSON.parse(e) : null;
    } catch {
      return;
    }
    const s = t ? U.clean(t.email, t.phone, t.phoneCountryCode) : null;
    s && (Ne.rememberContact(s), this.prefill.fill(s));
  }
  showPendingNotices() {
    let e = [];
    try {
      const t = sessionStorage.getItem(T.NOTICES_KEY);
      sessionStorage.removeItem(T.NOTICES_KEY);
      const s = t ? JSON.parse(t) : [];
      e = Array.isArray(s) ? s : [];
    } catch {
      return;
    }
    e.forEach(
      (t) => this.overlay.showBanner(
        oe.forNotice(t),
        oe.get("close")
      )
    );
  }
};
p(T, "URL_PARAM", "s"), /** Secret per-link token; without it only the rooms come back. */
p(T, "TOKEN_PARAM", "rt"), p(T, "TOKEN_PATTERN", /^[0-9a-f-]{36}$/i), p(T, "ATTEMPTED_KEY", "ei_cart_restore_attempted_ids"), p(T, "NOTICES_KEY", "ei_cart_restore_notices"), p(T, "CONTACT_KEY", "ei_cart_restore_contact"), p(T, "TIMEOUT_MS", 8e3), p(T, "CONTINUE_PATH", "/checkout"), p(T, "DATE_PATTERN", /^\d{4}-\d{2}-\d{2}$/), p(T, "LANGUAGE_PREFIX", /^\/[a-z]{2}(?=\/)/);
let rs = T;
class Ta {
  constructor(e) {
    p(this, "options");
    p(this, "tools", /* @__PURE__ */ new Map());
    p(this, "_isInitialized", !1);
    this.options = e;
  }
  async initialize() {
    var e, t, s, n, r, o;
    if (this._isInitialized)
      return !0;
    try {
      oa({
        cookieDomain: this.options.cookieDomain,
        requireConsent: this.options.requireConsent,
        shareInsightsAcrossSubdomains: this.options.shareInsightsAcrossSubdomains
      }), ma({
        enabled: !!((e = this.options.features) != null && e.abandonedCart) && ((t = this.options.features) == null ? void 0 : t.stayCapture) !== !1
      });
      const a = new ss(this.options);
      if (await a.initialize(), this.tools.set("linkTracking", a), (s = this.options.features) != null && s.cartRestore) {
        const c = new rs(this.options);
        await c.initialize(), this.tools.set("cartRestore", c);
      }
      if ((n = this.options.features) != null && n.abandonedCart) {
        const c = new Ne(this.options);
        await c.initialize(), this.tools.set("abandonedCart", c);
      }
      if (de.isRequested(this.options)) {
        const c = new de(this.options);
        await c.initialize(), this.tools.set("searchEmail", c);
      }
      if ((r = this.options.features) != null && r.organizationPipeline) {
        const c = new Ea(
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
          const l = new Ca(
            this.options
          );
          await l.initialize(), this.tools.set("enhancedInsights", l);
        };
        Me() && await c(), this.options.requireConsent !== !1 && ps((l) => {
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
    gs(e);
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
typeof window < "u" && (window.EkteIntelligensSDK = Ta);
export {
  Ta as EkteIntelligensSDK
};
