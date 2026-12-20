// \0rolldown/runtime.js
var e = Object.create, t = Object.defineProperty, n = Object.getOwnPropertyDescriptor, r = Object.getOwnPropertyNames, i = Object.getPrototypeOf, a = Object.prototype.hasOwnProperty, o = (e, t, n) => () => {
	if (n) throw n[0];
	try {
		return e && (t = e(e = 0)), t;
	} catch (e) {
		throw n = [e], e;
	}
}, s = (e, t) => () => (t || (e((t = { exports: {} }).exports, t, t.exports), e = null), t.exports), c = (e, n) => {
	let r = Object.setPrototypeOf({}, null);
	for (var i in e) t(r, i, {
		get: e[i],
		enumerable: !0
	});
	return n & 1 || t(r, Symbol.toStringTag, { value: "Module" }), n & 2 ? r : Object.preventExtensions(r);
}, l = (e, i, o, s) => {
	if (i && typeof i == "object" || typeof i == "function") for (let c of r(i)) !a.call(e, c) && c !== o && (s = n(i, c), t(e, c, {
		get: s && s.get && !s.configurable ? s.get : () => i[c],
		enumerable: !s || s.enumerable
	}));
	return e;
}, u = (n, r, o) => (o = n == null ? {} : e(i(n)), l(r || !n || !n.__esModule || !a.call(n, "default") ? t(o, "default", {
	value: n,
	enumerable: !0
}) : o, n)), d = (e) => a.call(e, "module.exports") ? e["module.exports"] : l(t({}, "__esModule", { value: !0 }), e), f = /* @__PURE__ */ (() => {
	var e = /* @__PURE__ */ new WeakMap();
	return (t) => {
		var n = e.get(t);
		return n || (n = d(t), e.set(t, n), n);
	};
})(), p = class e {
	static NO_CAPTURE_ATTRIBUTE = "data-ei-no-capture";
	inputMapping;
	content = {};
	sessionId;
	hasEmailOrPhone = !1;
	onContentUpdate;
	constructor(e) {
		this.inputMapping = this.cleanInputMapping(e);
	}
	cleanInputMapping(e) {
		if (!e) return e;
		let t = { ...e };
		return t.form_selector &&= this.cleanSelector(t.form_selector), t.inputs && t.inputs.length > 0 && (t.inputs = t.inputs.map((e) => this.cleanSelector(e))), t;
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
	boundHandleInputBlur = (e) => this.handleInputBlur(e);
	startListening() {
		this.getTargetInputs().forEach((e) => {
			e.addEventListener("blur", this.boundHandleInputBlur);
		});
	}
	stopListening() {
		this.getTargetInputs().forEach((e) => {
			e.removeEventListener("blur", this.boundHandleInputBlur);
		});
	}
	static IGNORED_INPUT_TYPES = /* @__PURE__ */ new Set([
		"password",
		"hidden",
		"file",
		"submit",
		"button",
		"reset",
		"image"
	]);
	static SENSITIVE_NAME = /passw|passord|pwd|cvc|cvv|card[-_ ]?(number|(num|no)([^a-z]|$))|security[-_ ]?code|kontonummer|account[-_ ]?number|personnummer|f[oø]dselsnummer|(^|[^a-z])(ssn|iban)([^a-z]|$)|(^|[^a-z])cc[-_]?(number|num|csc|exp)/i;
	isSensitiveInput(t) {
		let n = (t.getAttribute("type") || t.type || "").toLowerCase();
		if (e.IGNORED_INPUT_TYPES.has(n)) return !0;
		let r = (t.getAttribute("autocomplete") || "").toLowerCase();
		return /(^|\s)(cc-[a-z-]+|current-password|new-password|one-time-code)(\s|$)/.test(r) ? !0 : e.SENSITIVE_NAME.test(t.name || "") || e.SENSITIVE_NAME.test(t.id || "");
	}
	getTargetInputs() {
		let t = (t) => t.filter((t) => !this.isInputExcluded(t) && !this.isSensitiveInput(t) && !t.closest(`[${e.NO_CAPTURE_ATTRIBUTE}]`));
		if (!this.inputMapping) return t(Array.from(document.querySelectorAll("input")));
		if (this.inputMapping.form_selector) {
			let e = document.querySelector(this.inputMapping.form_selector);
			if (e) return t(Array.from(e.querySelectorAll("input")));
		}
		return this.inputMapping.inputs && this.inputMapping.inputs.length > 0 ? t(this.inputMapping.inputs.map((e) => document.querySelector(e)).filter((e) => e !== null)) : t(Array.from(document.querySelectorAll("input")));
	}
	isInputExcluded(e) {
		let t = this.inputMapping?.excluded_inputs;
		if (!t || t.length === 0) return !1;
		let n = (e.name || "").toLowerCase(), r = (e.id || "").toLowerCase();
		return t.some((e) => {
			let t = e.toLowerCase();
			return n !== "" && t === n || r !== "" && t === r;
		});
	}
	handleInputBlur(e) {
		let t = e.target;
		if (this.isInputExcluded(t) || this.isSensitiveInput(t)) return;
		let n = this.getFieldName(t);
		if ((t.type === "checkbox" || t.type === "radio") && !t.checked) {
			t.type === "checkbox" && n in this.content && (delete this.content[n], this.hasEmailOrPhone && this.onContentUpdate && this.onContentUpdate(this.content, this.sessionId));
			return;
		}
		let r = t.value.trim();
		r && (this.content[n] = r, this.isEmailOrPhone(n, r) && (this.hasEmailOrPhone = !0), this.hasEmailOrPhone && this.onContentUpdate && this.onContentUpdate(this.content, this.sessionId));
	}
	getFieldName(e) {
		let t = e.name || e.id || e.getAttribute("data-field") || e.type || "unknown";
		if (this.inputMapping?.field_mappings && this.inputMapping.field_mappings[t]) t = this.inputMapping.field_mappings[t];
		else if (this.inputMapping?.field_mappings) {
			let n = e.getAttribute("autocomplete-data");
			n && this.inputMapping.field_mappings[n] && (t = this.inputMapping.field_mappings[n]);
		}
		return t;
	}
	isEmailOrPhone(e, t) {
		let n = e.toLowerCase();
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
}, ee = class {
	productMapping;
	constructor(e) {
		this.productMapping = this.cleanProductMapping(e);
	}
	cleanProductMapping(e) {
		if (!e) return e;
		if (e.fields) {
			let t = { ...e }, n = {};
			for (let [t, r] of Object.entries(e.fields)) n[t] = this.cleanSelector(r);
			return t.fields = n, t;
		}
		return e;
	}
	cleanSelector(e) {
		return e.replace(/\\\\/g, "\\");
	}
	detectProducts() {
		return !this.productMapping || Object.keys(this.productMapping).length === 0 ? this.detectCommonProducts() : this.productMapping.fields ? this.detectProductsWithFieldsMapping() : [];
	}
	detectProductsWithFieldsMapping() {
		let e = [], t = this.productMapping.fields;
		if (!t) return e;
		let n = Object.values(t), r = this.findCommonParentSelector(n);
		if (r && document.querySelectorAll(r).forEach((n) => {
			let r = this.extractProductFromFieldsMapping(n, t);
			r && Object.keys(r).length > 0 && e.push(r);
		}), e.length === 0) {
			let n = this.extractProductFromFieldsMapping(document.body, t);
			n && Object.keys(n).length > 0 && e.push(n);
		}
		return e.length === 0 && this.findElementsWithAnySelector(n).forEach((n) => {
			let r = this.extractProductFromFieldsMapping(n, t);
			r && Object.keys(r).length > 0 && e.push(r);
		}), e;
	}
	findCommonParentSelector(e) {
		let t = e[0];
		if (!t) return null;
		let n = t.split(" > ");
		if (n.length > 1) {
			let t = n[0];
			if (e.every((e) => e.startsWith(t))) return t;
		}
		for (let e of [
			"body",
			"main",
			"#content",
			"#main",
			".main",
			".content"
		]) if (document.querySelectorAll(e).length > 0) return e;
		return null;
	}
	extractProductFromFieldsMapping(e, t) {
		try {
			let n = {};
			for (let [r, i] of Object.entries(t)) {
				let t = this.extractValue(e, i);
				if (t === null && i.startsWith("data-")) {
					let e = document.querySelectorAll(`[${i}]`);
					e.length > 0 && (t = e[0].getAttribute(i));
				}
				t !== null && (n[r] = r.toLowerCase().includes("price") ? this.extractPrice(e, i) : r.toLowerCase().includes("quantity") ? this.extractQuantity(e, i) : t);
			}
			return Object.keys(n).length > 0 ? n : null;
		} catch (e) {
			return console.warn("Error extracting product from fields mapping:", e), null;
		}
	}
	detectCommonProducts() {
		let e = [];
		for (let t of [
			"[data-product-id]",
			".product-item",
			".cart-item",
			"[data-sku]",
			".product",
			".item"
		]) document.querySelectorAll(t).forEach((t) => {
			let n = this.extractProductFromCommonElement(t);
			n && e.push(n);
		});
		return e;
	}
	extractProductFromCommonElement(e) {
		try {
			let t = {
				id: this.extractValue(e, "data-product-id") || this.extractValue(e, "data-sku") || this.extractValue(e, "id") || "",
				name: this.extractValue(e, "data-product-name") || this.extractValue(e, "title") || this.extractTextContent(e, ".product-name, .item-name, .title") || "",
				price: this.extractPrice(e, "data-price") || this.extractPrice(e, "data-price-amount") || 0,
				quantity: this.extractQuantity(e, "data-quantity") || this.extractQuantity(e, "quantity") || 1
			};
			return t.id || t.name ? t : null;
		} catch (e) {
			return console.warn("Error extracting product from common element:", e), null;
		}
	}
	extractValue(e, t) {
		try {
			if (t.startsWith("data-")) return e.getAttribute(t) || null;
			if (t.startsWith(">")) try {
				let n = e.querySelector(t);
				return n && n.textContent?.trim() || null;
			} catch (e) {
				return console.warn(`Invalid selector: ${t}`, e), null;
			}
			if (t.includes(",")) {
				let n = t.split(",").map((e) => e.trim());
				for (let t of n) try {
					let n = e.querySelector(t);
					if (n) return n.textContent?.trim() || null;
				} catch (e) {
					console.warn(`Invalid selector in comma list: ${t}`, e);
				}
				return null;
			}
			let n = e.querySelector(t);
			return n && n.textContent?.trim() || null;
		} catch (e) {
			return console.warn(`Error extracting value with selector: ${t}`, e), null;
		}
	}
	extractTextContent(e, t) {
		let n = e.querySelector(t);
		return n && n.textContent?.trim() || null;
	}
	extractPrice(e, t) {
		let n = this.extractValue(e, t);
		if (!n) return 0;
		let r = n.replace(/^[A-Z]{3}\s*/i, "");
		if (r = r.replace(/^[€$£¥]\s*/i, ""), (r = r.replace(/[^\d.,]/g, "")).includes(",")) {
			let e = r.split(",");
			r = e.length === 2 && e[1].length === 3 ? e[0] + e[1] : r.replace(",", ".");
		}
		let i = parseFloat(r);
		return isNaN(i) ? 0 : i;
	}
	extractQuantity(e, t) {
		let n = this.extractValue(e, t);
		if (!n) return 1;
		let r = parseInt(n);
		return isNaN(r) ? 1 : r;
	}
	findElementsWithAnySelector(e) {
		let t = /* @__PURE__ */ new Set();
		for (let n of e) try {
			document.querySelectorAll(n).forEach((e) => t.add(e));
		} catch (e) {
			console.warn(`Invalid selector: ${n}`, e);
		}
		return Array.from(t);
	}
}, te = class {
	totalSelector;
	constructor(e) {
		this.totalSelector = e ? this.cleanSelector(e) : void 0;
	}
	cleanSelector(e) {
		return e.replace(/\\\\/g, "\\");
	}
	extractTotal() {
		if (!this.totalSelector) return 0;
		try {
			let e = document.querySelector(this.totalSelector);
			if (!e) return console.warn(`Total selector not found: ${this.totalSelector}`), 0;
			let t = e.textContent?.trim() || "";
			if (!t) return console.warn(`No text content found for total selector: ${this.totalSelector}`), 0;
			let n = t.replace(/[^\d.,]/g, ""), r = n.includes(","), i = n.includes(".");
			if (r && i) {
				let e = n.lastIndexOf(",");
				e > n.lastIndexOf(".") && n.substring(e + 1).length === 2 ? (n = n.replace(/\./g, ""), n = n.replace(",", ".")) : n = n.replace(/,/g, "");
			} else if (r && !i) {
				let e = n.match(/,/g);
				if ((e ? e.length : 0) > 1) n = n.replace(/,/g, "");
				else {
					let e = n.match(/,(\d+)$/);
					n = e && e[1].length === 3 ? n.replace(",", "") : n.replace(",", ".");
				}
			} else if (!r && i) {
				let e = n.match(/\./g);
				if ((e ? e.length : 0) > 1) n = n.replace(/\./g, "");
				else {
					let e = n.match(/\.(\d+)$/);
					e && e[1].length === 3 && (n = n.replace(".", ""));
				}
			}
			let a = parseFloat(n);
			return isNaN(a) ? (console.warn(`Could not parse total value: ${t}`), 0) : Math.round(a);
		} catch (e) {
			return console.warn(`Error extracting total with selector: ${this.totalSelector}`, e), 0;
		}
	}
	hasTotalSelector() {
		return !!this.totalSelector;
	}
}, ne = (e) => {
	let t;
	return t = e || (typeof fetch > "u" ? (...e) => Promise.resolve().then(() => (g(), m)).then(({ default: t }) => t(...e)) : fetch), (...e) => t(...e);
}, re = class extends Error {
	constructor(e, t = "FunctionsError", n) {
		super(e), this.name = t, this.context = n;
	}
}, ie = class extends re {
	constructor(e) {
		super("Failed to send a request to the Edge Function", "FunctionsFetchError", e);
	}
}, ae = class extends re {
	constructor(e) {
		super("Relay Error invoking the Edge Function", "FunctionsRelayError", e);
	}
}, oe = class extends re {
	constructor(e) {
		super("Edge Function returned a non-2xx status code", "FunctionsHttpError", e);
	}
}, se;
{
	let e = se ||= {};
	e.Any = "any", e.ApNortheast1 = "ap-northeast-1", e.ApNortheast2 = "ap-northeast-2", e.ApSouth1 = "ap-south-1", e.ApSoutheast1 = "ap-southeast-1", e.ApSoutheast2 = "ap-southeast-2", e.CaCentral1 = "ca-central-1", e.EuCentral1 = "eu-central-1", e.EuWest1 = "eu-west-1", e.EuWest2 = "eu-west-2", e.EuWest3 = "eu-west-3", e.SaEast1 = "sa-east-1", e.UsEast1 = "us-east-1", e.UsWest1 = "us-west-1", e.UsWest2 = "us-west-2";
}
// node_modules/@supabase/functions-js/dist/module/FunctionsClient.js
var ce = function(e, t, n, r) {
	return new (n ||= Promise)(function(i, a) {
		function o(e) {
			try {
				c(r.next(e));
			} catch (e) {
				a(e);
			}
		}
		function s(e) {
			try {
				c(r.throw(e));
			} catch (e) {
				a(e);
			}
		}
		function c(e) {
			e.done ? i(e.value) : function(e) {
				return e instanceof n ? e : new n(function(t) {
					t(e);
				});
			}(e.value).then(o, s);
		}
		c((r = r.apply(e, t || [])).next());
	});
}, le = class {
	constructor(e, { headers: t = {}, customFetch: n, region: r = se.Any } = {}) {
		this.url = e, this.headers = t, this.region = r, this.fetch = ne(n);
	}
	setAuth(e) {
		this.headers.Authorization = `Bearer ${e}`;
	}
	invoke(e, t = {}) {
		return ce(this, void 0, void 0, function* () {
			try {
				let { headers: n, method: r, body: i } = t, a = {}, { region: o } = t;
				o ||= this.region;
				let s = new URL(`${this.url}/${e}`), c;
				o && o !== "any" && (a["x-region"] = o, s.searchParams.set("forceFunctionRegion", o)), i && (n && !Object.prototype.hasOwnProperty.call(n, "Content-Type") || !n) && (typeof Blob < "u" && i instanceof Blob || i instanceof ArrayBuffer ? (a["Content-Type"] = "application/octet-stream", c = i) : typeof i == "string" ? (a["Content-Type"] = "text/plain", c = i) : typeof FormData < "u" && i instanceof FormData ? c = i : (a["Content-Type"] = "application/json", c = JSON.stringify(i)));
				let l = yield this.fetch(s.toString(), {
					method: r || "POST",
					headers: Object.assign(Object.assign(Object.assign({}, a), this.headers), n),
					body: c
				}).catch((e) => {
					throw new ie(e);
				}), u = l.headers.get("x-relay-error");
				if (u && u === "true") throw new ae(l);
				if (!l.ok) throw new oe(l);
				let d = (l.headers.get("Content-Type") ?? "text/plain").split(";")[0].trim(), f;
				return f = d === "application/json" ? yield l.json() : d === "application/octet-stream" ? yield l.blob() : d === "text/event-stream" ? l : d === "multipart/form-data" ? yield l.formData() : yield l.text(), {
					data: f,
					error: null,
					response: l
				};
			} catch (e) {
				return {
					data: null,
					error: e,
					response: e instanceof oe || e instanceof ae ? e.context : void 0
				};
			}
		});
	}
}, m = /* @__PURE__ */ c({
	Headers: () => tt,
	Request: () => nt,
	Response: () => rt,
	default: () => et,
	fetch: () => de
}), ue, h, de, et, tt, nt, rt, g = o((() => {
	ue = function() {
		if (typeof self < "u") return self;
		if (typeof window < "u") return window;
		if (typeof global < "u") return global;
		throw Error("unable to locate global object");
	}, h = ue(), de = h.fetch, et = h.fetch.bind(h), tt = h.Headers, nt = h.Request, rt = h.Response;
})), it = /* @__PURE__ */ s(((e) => {
	Object.defineProperty(e, "__esModule", { value: !0 }), e.default = class extends Error {
		constructor(e) {
			super(e.message), this.name = "PostgrestError", this.details = e.details, this.hint = e.hint, this.code = e.code;
		}
	};
})), at = /* @__PURE__ */ s(((e, t, n) => {
	var r = n && n.__importDefault || function(e) {
		return e && e.__esModule ? e : { default: e };
	};
	Object.defineProperty(e, "__esModule", { value: !0 });
	var i = r((g(), f(m))), a = r(it());
	e.default = class {
		constructor(e) {
			this.shouldThrowOnError = !1, this.method = e.method, this.url = e.url, this.headers = e.headers, this.schema = e.schema, this.body = e.body, this.shouldThrowOnError = e.shouldThrowOnError, this.signal = e.signal, this.isMaybeSingle = e.isMaybeSingle, this.fetch = e.fetch ? e.fetch : typeof fetch > "u" ? i.default : fetch;
		}
		throwOnError() {
			return this.shouldThrowOnError = !0, this;
		}
		setHeader(e, t) {
			return this.headers = Object.assign({}, this.headers), this.headers[e] = t, this;
		}
		then(e, t) {
			this.schema === void 0 || (["GET", "HEAD"].includes(this.method) ? this.headers["Accept-Profile"] = this.schema : this.headers["Content-Profile"] = this.schema), this.method !== "GET" && this.method !== "HEAD" && (this.headers["Content-Type"] = "application/json");
			let n = (0, this.fetch)(this.url.toString(), {
				method: this.method,
				headers: this.headers,
				body: JSON.stringify(this.body),
				signal: this.signal
			}).then(async (e) => {
				let t = null, n = null, r = null, i = e.status, o = e.statusText;
				if (e.ok) {
					if (this.method !== "HEAD") {
						let t = await e.text();
						t === "" || (n = this.headers.Accept === "text/csv" || this.headers.Accept && this.headers.Accept.includes("application/vnd.pgrst.plan+text") ? t : JSON.parse(t));
					}
					let a = this.headers.Prefer?.match(/count=(exact|planned|estimated)/), s = e.headers.get("content-range")?.split("/");
					a && s && s.length > 1 && (r = parseInt(s[1])), this.isMaybeSingle && this.method === "GET" && Array.isArray(n) && (n.length > 1 ? (t = {
						code: "PGRST116",
						details: `Results contain ${n.length} rows, application/vnd.pgrst.object+json requires 1 row`,
						hint: null,
						message: "JSON object requested, multiple (or no) rows returned"
					}, r = n = null, i = 406, o = "Not Acceptable") : n = n.length === 1 ? n[0] : null);
				} else {
					let r = await e.text();
					try {
						t = JSON.parse(r), Array.isArray(t) && e.status === 404 && (n = [], t = null, i = 200, o = "OK");
					} catch {
						e.status === 404 && r === "" ? (i = 204, o = "No Content") : t = { message: r };
					}
					if (t && this.isMaybeSingle && (t?.details)?.includes("0 rows") && (t = null, i = 200, o = "OK"), t && this.shouldThrowOnError) throw new a.default(t);
				}
				return {
					error: t,
					data: n,
					count: r,
					status: i,
					statusText: o
				};
			});
			return this.shouldThrowOnError || (n = n.catch((e) => ({
				error: {
					message: `${e?.name ?? "FetchError"}: ${e?.message}`,
					details: `${e?.stack ?? ""}`,
					hint: "",
					code: `${e?.code ?? ""}`
				},
				data: null,
				count: null,
				status: 0,
				statusText: ""
			}))), n.then(e, t);
		}
		returns() {
			/* istanbul ignore next */
			return this;
		}
		overrideTypes() {
			return this;
		}
	};
})), ot = /* @__PURE__ */ s(((e, t, n) => {
	var r = n && n.__importDefault || function(e) {
		return e && e.__esModule ? e : { default: e };
	};
	Object.defineProperty(e, "__esModule", { value: !0 });
	var i = r(at());
	e.default = class extends i.default {
		select(e) {
			let t = !1, n = (e ?? "*").split("").map((e) => /\s/.test(e) && !t ? "" : (e === "\"" && (t = !t), e)).join("");
			return this.url.searchParams.set("select", n), this.headers.Prefer && (this.headers.Prefer += ","), this.headers.Prefer += "return=representation", this;
		}
		order(e, { ascending: t = !0, nullsFirst: n, foreignTable: r, referencedTable: i = r } = {}) {
			let a = i ? `${i}.order` : "order", o = this.url.searchParams.get(a);
			return this.url.searchParams.set(a, `${o ? `${o},` : ""}${e}.${t ? "asc" : "desc"}${n === void 0 ? "" : n ? ".nullsfirst" : ".nullslast"}`), this;
		}
		limit(e, { foreignTable: t, referencedTable: n = t } = {}) {
			let r = n === void 0 ? "limit" : `${n}.limit`;
			return this.url.searchParams.set(r, `${e}`), this;
		}
		range(e, t, { foreignTable: n, referencedTable: r = n } = {}) {
			let i = r === void 0 ? "offset" : `${r}.offset`, a = r === void 0 ? "limit" : `${r}.limit`;
			return this.url.searchParams.set(i, `${e}`), this.url.searchParams.set(a, `${t - e + 1}`), this;
		}
		abortSignal(e) {
			return this.signal = e, this;
		}
		single() {
			return this.headers.Accept = "application/vnd.pgrst.object+json", this;
		}
		maybeSingle() {
			return this.method === "GET" ? this.headers.Accept = "application/json" : this.headers.Accept = "application/vnd.pgrst.object+json", this.isMaybeSingle = !0, this;
		}
		csv() {
			return this.headers.Accept = "text/csv", this;
		}
		geojson() {
			return this.headers.Accept = "application/geo+json", this;
		}
		explain({ analyze: e = !1, verbose: t = !1, settings: n = !1, buffers: r = !1, wal: i = !1, format: a = "text" } = {}) {
			let o = [
				e ? "analyze" : null,
				t ? "verbose" : null,
				n ? "settings" : null,
				r ? "buffers" : null,
				i ? "wal" : null
			].filter(Boolean).join("|"), s = this.headers.Accept ?? "application/json";
			return this.headers.Accept = `application/vnd.pgrst.plan+${a}; for="${s}"; options=${o};`, this;
		}
		rollback() {
			return (this.headers.Prefer ?? "").trim().length > 0 ? this.headers.Prefer += ",tx=rollback" : this.headers.Prefer = "tx=rollback", this;
		}
		returns() {
			return this;
		}
	};
})), st = /* @__PURE__ */ s(((e, t, n) => {
	var r = n && n.__importDefault || function(e) {
		return e && e.__esModule ? e : { default: e };
	};
	Object.defineProperty(e, "__esModule", { value: !0 });
	var i = r(ot());
	e.default = class extends i.default {
		eq(e, t) {
			return this.url.searchParams.append(e, `eq.${t}`), this;
		}
		neq(e, t) {
			return this.url.searchParams.append(e, `neq.${t}`), this;
		}
		gt(e, t) {
			return this.url.searchParams.append(e, `gt.${t}`), this;
		}
		gte(e, t) {
			return this.url.searchParams.append(e, `gte.${t}`), this;
		}
		lt(e, t) {
			return this.url.searchParams.append(e, `lt.${t}`), this;
		}
		lte(e, t) {
			return this.url.searchParams.append(e, `lte.${t}`), this;
		}
		like(e, t) {
			return this.url.searchParams.append(e, `like.${t}`), this;
		}
		likeAllOf(e, t) {
			return this.url.searchParams.append(e, `like(all).{${t.join(",")}}`), this;
		}
		likeAnyOf(e, t) {
			return this.url.searchParams.append(e, `like(any).{${t.join(",")}}`), this;
		}
		ilike(e, t) {
			return this.url.searchParams.append(e, `ilike.${t}`), this;
		}
		ilikeAllOf(e, t) {
			return this.url.searchParams.append(e, `ilike(all).{${t.join(",")}}`), this;
		}
		ilikeAnyOf(e, t) {
			return this.url.searchParams.append(e, `ilike(any).{${t.join(",")}}`), this;
		}
		is(e, t) {
			return this.url.searchParams.append(e, `is.${t}`), this;
		}
		in(e, t) {
			let n = Array.from(new Set(t)).map((e) => typeof e == "string" && (/* @__PURE__ */ RegExp("[,()]")).test(e) ? `"${e}"` : `${e}`).join(",");
			return this.url.searchParams.append(e, `in.(${n})`), this;
		}
		contains(e, t) {
			return typeof t == "string" ? this.url.searchParams.append(e, `cs.${t}`) : Array.isArray(t) ? this.url.searchParams.append(e, `cs.{${t.join(",")}}`) : this.url.searchParams.append(e, `cs.${JSON.stringify(t)}`), this;
		}
		containedBy(e, t) {
			return typeof t == "string" ? this.url.searchParams.append(e, `cd.${t}`) : Array.isArray(t) ? this.url.searchParams.append(e, `cd.{${t.join(",")}}`) : this.url.searchParams.append(e, `cd.${JSON.stringify(t)}`), this;
		}
		rangeGt(e, t) {
			return this.url.searchParams.append(e, `sr.${t}`), this;
		}
		rangeGte(e, t) {
			return this.url.searchParams.append(e, `nxl.${t}`), this;
		}
		rangeLt(e, t) {
			return this.url.searchParams.append(e, `sl.${t}`), this;
		}
		rangeLte(e, t) {
			return this.url.searchParams.append(e, `nxr.${t}`), this;
		}
		rangeAdjacent(e, t) {
			return this.url.searchParams.append(e, `adj.${t}`), this;
		}
		overlaps(e, t) {
			return typeof t == "string" ? this.url.searchParams.append(e, `ov.${t}`) : this.url.searchParams.append(e, `ov.{${t.join(",")}}`), this;
		}
		textSearch(e, t, { config: n, type: r } = {}) {
			let i = "";
			r === "plain" ? i = "pl" : r === "phrase" ? i = "ph" : r === "websearch" && (i = "w");
			let a = n === void 0 ? "" : `(${n})`;
			return this.url.searchParams.append(e, `${i}fts${a}.${t}`), this;
		}
		match(e) {
			return Object.entries(e).forEach(([e, t]) => {
				this.url.searchParams.append(e, `eq.${t}`);
			}), this;
		}
		not(e, t, n) {
			return this.url.searchParams.append(e, `not.${t}.${n}`), this;
		}
		or(e, { foreignTable: t, referencedTable: n = t } = {}) {
			let r = n ? `${n}.or` : "or";
			return this.url.searchParams.append(r, `(${e})`), this;
		}
		filter(e, t, n) {
			return this.url.searchParams.append(e, `${t}.${n}`), this;
		}
	};
})), ct = /* @__PURE__ */ s(((e, t, n) => {
	var r = n && n.__importDefault || function(e) {
		return e && e.__esModule ? e : { default: e };
	};
	Object.defineProperty(e, "__esModule", { value: !0 });
	var i = r(st());
	e.default = class {
		constructor(e, { headers: t = {}, schema: n, fetch: r }) {
			this.url = e, this.headers = t, this.schema = n, this.fetch = r;
		}
		select(e, { head: t = !1, count: n } = {}) {
			let r = t ? "HEAD" : "GET", a = !1, o = (e ?? "*").split("").map((e) => /\s/.test(e) && !a ? "" : (e === "\"" && (a = !a), e)).join("");
			return this.url.searchParams.set("select", o), n && (this.headers.Prefer = `count=${n}`), new i.default({
				method: r,
				url: this.url,
				headers: this.headers,
				schema: this.schema,
				fetch: this.fetch,
				allowEmpty: !1
			});
		}
		insert(e, { count: t, defaultToNull: n = !0 } = {}) {
			let r = [];
			if (this.headers.Prefer && r.push(this.headers.Prefer), t && r.push(`count=${t}`), n || r.push("missing=default"), this.headers.Prefer = r.join(","), Array.isArray(e)) {
				let t = e.reduce((e, t) => e.concat(Object.keys(t)), []);
				if (t.length > 0) {
					let e = [...new Set(t)].map((e) => `"${e}"`);
					this.url.searchParams.set("columns", e.join(","));
				}
			}
			return new i.default({
				method: "POST",
				url: this.url,
				headers: this.headers,
				schema: this.schema,
				body: e,
				fetch: this.fetch,
				allowEmpty: !1
			});
		}
		upsert(e, { onConflict: t, ignoreDuplicates: n = !1, count: r, defaultToNull: a = !0 } = {}) {
			let o = [`resolution=${n ? "ignore" : "merge"}-duplicates`];
			if (t !== void 0 && this.url.searchParams.set("on_conflict", t), this.headers.Prefer && o.push(this.headers.Prefer), r && o.push(`count=${r}`), a || o.push("missing=default"), this.headers.Prefer = o.join(","), Array.isArray(e)) {
				let t = e.reduce((e, t) => e.concat(Object.keys(t)), []);
				if (t.length > 0) {
					let e = [...new Set(t)].map((e) => `"${e}"`);
					this.url.searchParams.set("columns", e.join(","));
				}
			}
			return new i.default({
				method: "POST",
				url: this.url,
				headers: this.headers,
				schema: this.schema,
				body: e,
				fetch: this.fetch,
				allowEmpty: !1
			});
		}
		update(e, { count: t } = {}) {
			let n = [];
			return this.headers.Prefer && n.push(this.headers.Prefer), t && n.push(`count=${t}`), this.headers.Prefer = n.join(","), new i.default({
				method: "PATCH",
				url: this.url,
				headers: this.headers,
				schema: this.schema,
				body: e,
				fetch: this.fetch,
				allowEmpty: !1
			});
		}
		delete({ count: e } = {}) {
			let t = [];
			return e && t.push(`count=${e}`), this.headers.Prefer && t.unshift(this.headers.Prefer), this.headers.Prefer = t.join(","), new i.default({
				method: "DELETE",
				url: this.url,
				headers: this.headers,
				schema: this.schema,
				fetch: this.fetch,
				allowEmpty: !1
			});
		}
	};
})), lt = /* @__PURE__ */ s(((e) => {
	Object.defineProperty(e, "__esModule", { value: !0 }), e.version = void 0, e.version = "0.0.0-automated";
})), ut = /* @__PURE__ */ s(((e) => {
	Object.defineProperty(e, "__esModule", { value: !0 }), e.DEFAULT_HEADERS = void 0, e.DEFAULT_HEADERS = { "X-Client-Info": `postgrest-js/${lt().version}` };
})), dt = /* @__PURE__ */ s(((e, t, n) => {
	var r = n && n.__importDefault || function(e) {
		return e && e.__esModule ? e : { default: e };
	};
	Object.defineProperty(e, "__esModule", { value: !0 });
	var i = r(ct()), a = r(st()), o = ut();
	e.default = class e {
		constructor(e, { headers: t = {}, schema: n, fetch: r } = {}) {
			this.url = e, this.headers = Object.assign(Object.assign({}, o.DEFAULT_HEADERS), t), this.schemaName = n, this.fetch = r;
		}
		from(e) {
			let t = new URL(`${this.url}/${e}`);
			return new i.default(t, {
				headers: Object.assign({}, this.headers),
				schema: this.schemaName,
				fetch: this.fetch
			});
		}
		schema(t) {
			return new e(this.url, {
				headers: this.headers,
				schema: t,
				fetch: this.fetch
			});
		}
		rpc(e, t = {}, { head: n = !1, get: r = !1, count: i } = {}) {
			let o, s = new URL(`${this.url}/rpc/${e}`), c;
			n || r ? (o = n ? "HEAD" : "GET", Object.entries(t).filter(([e, t]) => t !== void 0).map(([e, t]) => [e, Array.isArray(t) ? `{${t.join(",")}}` : `${t}`]).forEach(([e, t]) => {
				s.searchParams.append(e, t);
			})) : (o = "POST", c = t);
			let l = Object.assign({}, this.headers);
			return i && (l.Prefer = `count=${i}`), new a.default({
				method: o,
				url: s,
				headers: l,
				schema: this.schemaName,
				body: c,
				fetch: this.fetch,
				allowEmpty: !1
			});
		}
	};
})), { PostgrestClient: en, PostgrestQueryBuilder: tn, PostgrestFilterBuilder: nn, PostgrestTransformBuilder: rn, PostgrestBuilder: an, PostgrestError: on } = (/* @__PURE__ */ u((/* @__PURE__ */ s(((e, t, n) => {
	var r = n && n.__importDefault || function(e) {
		return e && e.__esModule ? e : { default: e };
	};
	Object.defineProperty(e, "__esModule", { value: !0 }), e.PostgrestError = e.PostgrestBuilder = e.PostgrestTransformBuilder = e.PostgrestFilterBuilder = e.PostgrestQueryBuilder = e.PostgrestClient = void 0;
	var i = r(dt());
	e.PostgrestClient = i.default;
	var a = r(ct());
	e.PostgrestQueryBuilder = a.default;
	var o = r(st());
	e.PostgrestFilterBuilder = o.default;
	var s = r(ot());
	e.PostgrestTransformBuilder = s.default;
	var c = r(at());
	e.PostgrestBuilder = c.default;
	var l = r(it());
	e.PostgrestError = l.default, e.default = {
		PostgrestClient: i.default,
		PostgrestQueryBuilder: a.default,
		PostgrestFilterBuilder: o.default,
		PostgrestTransformBuilder: s.default,
		PostgrestBuilder: c.default,
		PostgrestError: l.default
	};
})))(), 1)).default, sn = function() {
	if (typeof WebSocket < "u") return WebSocket;
	if (global.WebSocket !== void 0) return global.WebSocket;
	if (window.WebSocket !== void 0) return window.WebSocket;
	if (self.WebSocket !== void 0) return self.WebSocket;
	throw Error("`WebSocket` is not supported in this environment");
}(), cn = "realtime-js/2.11.15", ln = "1.0.0", un = 1e4, dn;
{
	let e = dn ||= {};
	e[e.connecting = 0] = "connecting", e[e.open = 1] = "open", e[e.closing = 2] = "closing", e[e.closed = 3] = "closed";
}
var _;
{
	let e = _ ||= {};
	e.closed = "closed", e.errored = "errored", e.joined = "joined", e.joining = "joining", e.leaving = "leaving";
}
var v;
{
	let e = v ||= {};
	e.close = "phx_close", e.error = "phx_error", e.join = "phx_join", e.reply = "phx_reply", e.leave = "phx_leave", e.access_token = "access_token";
}
var er;
{
	let e = er ||= {};
	e.websocket = "websocket";
}
var y;
{
	let e = y ||= {};
	e.Connecting = "connecting", e.Open = "open", e.Closing = "closing", e.Closed = "closed";
}
// node_modules/@supabase/realtime-js/dist/module/lib/serializer.js
var tr = class {
	constructor() {
		this.HEADER_LENGTH = 1;
	}
	decode(e, t) {
		return e.constructor === ArrayBuffer ? t(this._binaryDecode(e)) : t(typeof e == "string" ? JSON.parse(e) : {});
	}
	_binaryDecode(e) {
		let t = new DataView(e), n = new TextDecoder();
		return this._decodeBroadcast(e, t, n);
	}
	_decodeBroadcast(e, t, n) {
		let r = t.getUint8(1), i = t.getUint8(2), a = this.HEADER_LENGTH + 2, o = n.decode(e.slice(a, a + r));
		a += r;
		let s = n.decode(e.slice(a, a + i));
		return a += i, {
			ref: null,
			topic: o,
			event: s,
			payload: JSON.parse(n.decode(e.slice(a, e.byteLength)))
		};
	}
}, nr = class {
	constructor(e, t) {
		this.callback = e, this.timerCalc = t, this.timer = void 0, this.tries = 0, this.callback = e, this.timerCalc = t;
	}
	reset() {
		this.tries = 0, clearTimeout(this.timer);
	}
	scheduleTimeout() {
		clearTimeout(this.timer), this.timer = setTimeout(() => {
			this.tries += 1, this.callback();
		}, this.timerCalc(this.tries + 1));
	}
}, b;
{
	let e = b ||= {};
	e.abstime = "abstime", e.bool = "bool", e.date = "date", e.daterange = "daterange", e.float4 = "float4", e.float8 = "float8", e.int2 = "int2", e.int4 = "int4", e.int4range = "int4range", e.int8 = "int8", e.int8range = "int8range", e.json = "json", e.jsonb = "jsonb", e.money = "money", e.numeric = "numeric", e.oid = "oid", e.reltime = "reltime", e.text = "text", e.time = "time", e.timestamp = "timestamp", e.timestamptz = "timestamptz", e.timetz = "timetz", e.tsrange = "tsrange", e.tstzrange = "tstzrange";
}
var rr = (e, t, n = {}) => {
	let r = n.skipTypes ?? [];
	return Object.keys(t).reduce((n, i) => (n[i] = ir(i, e, t, r), n), {});
}, ir = (e, t, n, r) => {
	let i = t.find((t) => t.name === e)?.type, a = n[e];
	return i && !r.includes(i) ? ar(i, a) : or(a);
}, ar = (e, t) => {
	if (e.charAt(0) === "_") return ur(t, e.slice(1, e.length));
	switch (e) {
		case b.bool: return sr(t);
		case b.float4:
		case b.float8:
		case b.int2:
		case b.int4:
		case b.int8:
		case b.numeric:
		case b.oid: return cr(t);
		case b.json:
		case b.jsonb: return lr(t);
		case b.timestamp: return dr(t);
		case b.abstime:
		case b.date:
		case b.daterange:
		case b.int4range:
		case b.int8range:
		case b.money:
		case b.reltime:
		case b.text:
		case b.time:
		case b.timestamptz:
		case b.timetz:
		case b.tsrange:
		case b.tstzrange:
		default: return or(t);
	}
}, or = (e) => e, sr = (e) => {
	switch (e) {
		case "t": return !0;
		case "f": return !1;
		default: return e;
	}
}, cr = (e) => {
	if (typeof e == "string") {
		let t = parseFloat(e);
		if (!Number.isNaN(t)) return t;
	}
	return e;
}, lr = (e) => {
	if (typeof e == "string") try {
		return JSON.parse(e);
	} catch (t) {
		return console.log(`JSON parse error: ${t}`), e;
	}
	return e;
}, ur = (e, t) => {
	if (typeof e != "string") return e;
	let n = e.length - 1, r = e[n];
	if (e[0] === "{" && r === "}") {
		let r, i = e.slice(1, n);
		try {
			r = JSON.parse("[" + i + "]");
		} catch {
			r = i ? i.split(",") : [];
		}
		return r.map((e) => ar(t, e));
	}
	return e;
}, dr = (e) => typeof e == "string" ? e.replace(" ", "T") : e, ei = (e) => {
	let t = e;
	return t = t.replace(/^ws/i, "http"), (t = t.replace(/(\/socket\/websocket|\/socket|\/websocket)\/?$/i, "")).replace(/\/+$/, "");
}, ti = class {
	constructor(e, t, n = {}, r = un) {
		this.channel = e, this.event = t, this.payload = n, this.timeout = r, this.sent = !1, this.timeoutTimer = void 0, this.ref = "", this.receivedResp = null, this.recHooks = [], this.refEvent = null;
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
		return this._hasReceived(e) && t(this.receivedResp?.response), this.recHooks.push({
			status: e,
			callback: t
		}), this;
	}
	startTimeout() {
		this.timeoutTimer ||= (this.ref = this.channel.socket._makeRef(), this.refEvent = this.channel._replyEventName(this.ref), this.channel._on(this.refEvent, {}, (e) => {
			this._cancelRefEvent(), this._cancelTimeout(), this.receivedResp = e, this._matchReceive(e);
		}), setTimeout(() => {
			this.trigger("timeout", {});
		}, this.timeout));
	}
	trigger(e, t) {
		this.refEvent && this.channel._trigger(this.refEvent, {
			status: e,
			response: t
		});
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
		this.recHooks.filter((t) => t.status === e).forEach((e) => e.callback(t));
	}
	_hasReceived(e) {
		return this.receivedResp && this.receivedResp.status === e;
	}
}, ni;
{
	let e = ni ||= {};
	e.SYNC = "sync", e.JOIN = "join", e.LEAVE = "leave";
}
var ri = class e {
	constructor(t, n) {
		this.channel = t, this.state = {}, this.pendingDiffs = [], this.joinRef = null, this.caller = {
			onJoin: () => {},
			onLeave: () => {},
			onSync: () => {}
		};
		let r = n?.events || {
			state: "presence_state",
			diff: "presence_diff"
		};
		this.channel._on(r.state, {}, (t) => {
			let { onJoin: n, onLeave: r, onSync: i } = this.caller;
			this.joinRef = this.channel._joinRef(), this.state = e.syncState(this.state, t, n, r), this.pendingDiffs.forEach((t) => {
				this.state = e.syncDiff(this.state, t, n, r);
			}), this.pendingDiffs = [], i();
		}), this.channel._on(r.diff, {}, (t) => {
			let { onJoin: n, onLeave: r, onSync: i } = this.caller;
			this.inPendingSyncState() ? this.pendingDiffs.push(t) : (this.state = e.syncDiff(this.state, t, n, r), i());
		}), this.onJoin((e, t, n) => {
			this.channel._trigger("presence", {
				event: "join",
				key: e,
				currentPresences: t,
				newPresences: n
			});
		}), this.onLeave((e, t, n) => {
			this.channel._trigger("presence", {
				event: "leave",
				key: e,
				currentPresences: t,
				leftPresences: n
			});
		}), this.onSync(() => {
			this.channel._trigger("presence", { event: "sync" });
		});
	}
	static syncState(e, t, n, r) {
		let i = this.cloneDeep(e), a = this.transformState(t), o = {}, s = {};
		return this.map(i, (e, t) => {
			a[e] || (s[e] = t);
		}), this.map(a, (e, t) => {
			let n = i[e];
			if (n) {
				let r = t.map((e) => e.presence_ref), i = n.map((e) => e.presence_ref), a = t.filter((e) => i.indexOf(e.presence_ref) < 0), c = n.filter((e) => r.indexOf(e.presence_ref) < 0);
				a.length > 0 && (o[e] = a), c.length > 0 && (s[e] = c);
			} else o[e] = t;
		}), this.syncDiff(i, {
			joins: o,
			leaves: s
		}, n, r);
	}
	static syncDiff(e, t, n, r) {
		let { joins: i, leaves: a } = {
			joins: this.transformState(t.joins),
			leaves: this.transformState(t.leaves)
		};
		return n ||= () => {}, r ||= () => {}, this.map(i, (t, r) => {
			let i = e[t] ?? [];
			if (e[t] = this.cloneDeep(r), i.length > 0) {
				let n = e[t].map((e) => e.presence_ref), r = i.filter((e) => n.indexOf(e.presence_ref) < 0);
				e[t].unshift(...r);
			}
			n(t, i, r);
		}), this.map(a, (t, n) => {
			let i = e[t];
			if (!i) return;
			let a = n.map((e) => e.presence_ref);
			i = i.filter((e) => a.indexOf(e.presence_ref) < 0), e[t] = i, r(t, i, n), i.length === 0 && delete e[t];
		}), e;
	}
	static map(e, t) {
		return Object.getOwnPropertyNames(e).map((n) => t(n, e[n]));
	}
	static transformState(e) {
		return e = this.cloneDeep(e), Object.getOwnPropertyNames(e).reduce((t, n) => {
			let r = e[n];
			return t[n] = "metas" in r ? r.metas.map((e) => (e.presence_ref = e.phx_ref, delete e.phx_ref, delete e.phx_ref_prev, e)) : r, t;
		}, {});
	}
	static cloneDeep(e) {
		return JSON.parse(JSON.stringify(e));
	}
	onJoin(e) {
		this.caller.onJoin = e;
	}
	onLeave(e) {
		this.caller.onLeave = e;
	}
	onSync(e) {
		this.caller.onSync = e;
	}
	inPendingSyncState() {
		return !this.joinRef || this.joinRef !== this.channel._joinRef();
	}
}, ii;
{
	let e = ii ||= {};
	e.ALL = "*", e.INSERT = "INSERT", e.UPDATE = "UPDATE", e.DELETE = "DELETE";
}
var ai;
{
	let e = ai ||= {};
	e.BROADCAST = "broadcast", e.PRESENCE = "presence", e.POSTGRES_CHANGES = "postgres_changes", e.SYSTEM = "system";
}
var x;
{
	let e = x ||= {};
	e.SUBSCRIBED = "SUBSCRIBED", e.TIMED_OUT = "TIMED_OUT", e.CLOSED = "CLOSED", e.CHANNEL_ERROR = "CHANNEL_ERROR";
}
var oi = class e {
	constructor(e, t = { config: {} }, n) {
		this.topic = e, this.params = t, this.socket = n, this.bindings = {}, this.state = _.closed, this.joinedOnce = !1, this.pushBuffer = [], this.subTopic = e.replace(/^realtime:/i, ""), this.params.config = Object.assign({
			broadcast: {
				ack: !1,
				self: !1
			},
			presence: { key: "" },
			private: !1
		}, t.config), this.timeout = this.socket.timeout, this.joinPush = new ti(this, v.join, this.params, this.timeout), this.rejoinTimer = new nr(() => this._rejoinUntilConnected(), this.socket.reconnectAfterMs), this.joinPush.receive("ok", () => {
			this.state = _.joined, this.rejoinTimer.reset(), this.pushBuffer.forEach((e) => e.send()), this.pushBuffer = [];
		}), this._onClose(() => {
			this.rejoinTimer.reset(), this.socket.log("channel", `close ${this.topic} ${this._joinRef()}`), this.state = _.closed, this.socket._remove(this);
		}), this._onError((e) => {
			this._isLeaving() || this._isClosed() || (this.socket.log("channel", `error ${this.topic}`, e), this.state = _.errored, this.rejoinTimer.scheduleTimeout());
		}), this.joinPush.receive("timeout", () => {
			this._isJoining() && (this.socket.log("channel", `timeout ${this.topic}`, this.joinPush.timeout), this.state = _.errored, this.rejoinTimer.scheduleTimeout());
		}), this._on(v.reply, {}, (e, t) => {
			this._trigger(this._replyEventName(t), e);
		}), this.presence = new ri(this), this.broadcastEndpointURL = ei(this.socket.endPoint) + "/api/broadcast", this.private = this.params.config.private || !1;
	}
	subscribe(e, t = this.timeout) {
		if (this.socket.isConnected() || this.socket.connect(), this.state == _.closed) {
			let { config: { broadcast: n, presence: r, private: i } } = this.params;
			this._onError((t) => e?.(x.CHANNEL_ERROR, t)), this._onClose(() => e?.(x.CLOSED));
			let a = {}, o = {
				broadcast: n,
				presence: r,
				postgres_changes: this.bindings.postgres_changes?.map((e) => e.filter) ?? [],
				private: i
			};
			this.socket.accessTokenValue && (a.access_token = this.socket.accessTokenValue), this.updateJoinPayload(Object.assign({ config: o }, a)), this.joinedOnce = !0, this._rejoin(t), this.joinPush.receive("ok", async ({ postgres_changes: t }) => {
				if (this.socket.setAuth(), t === void 0) e?.(x.SUBSCRIBED);
				else {
					let n = this.bindings.postgres_changes, r = n?.length ?? 0, i = [];
					for (let a = 0; a < r; a++) {
						let r = n[a], { filter: { event: o, schema: s, table: c, filter: l } } = r, u = t && t[a];
						if (u && u.event === o && u.schema === s && u.table === c && u.filter === l) i.push(Object.assign(Object.assign({}, r), { id: u.id }));
						else {
							this.unsubscribe(), this.state = _.errored, e?.(x.CHANNEL_ERROR, /* @__PURE__ */ Error("mismatch between server and client bindings for postgres changes"));
							return;
						}
					}
					this.bindings.postgres_changes = i, e && e(x.SUBSCRIBED);
				}
			}).receive("error", (t) => {
				this.state = _.errored, e?.(x.CHANNEL_ERROR, Error(JSON.stringify(Object.values(t).join(", ") || "error")));
			}).receive("timeout", () => {
				e?.(x.TIMED_OUT);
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
	async send(e, t = {}) {
		if (!this._canPush() && e.type === "broadcast") {
			let { event: n, payload: r } = e, i = {
				method: "POST",
				headers: {
					Authorization: this.socket.accessTokenValue ? `Bearer ${this.socket.accessTokenValue}` : "",
					apikey: this.socket.apiKey ? this.socket.apiKey : "",
					"Content-Type": "application/json"
				},
				body: JSON.stringify({ messages: [{
					topic: this.subTopic,
					event: n,
					payload: r,
					private: this.private
				}] })
			};
			try {
				let e = await this._fetchWithTimeout(this.broadcastEndpointURL, i, t.timeout ?? this.timeout);
				return await e.body?.cancel(), e.ok ? "ok" : "error";
			} catch (e) {
				return e.name === "AbortError" ? "timed out" : "error";
			}
		}
		return new Promise((n) => {
			let r = this._push(e.type, e, t.timeout || this.timeout);
			e.type === "broadcast" && !this.params?.config?.broadcast?.ack && n("ok"), r.receive("ok", () => n("ok")), r.receive("error", () => n("error")), r.receive("timeout", () => n("timed out"));
		});
	}
	updateJoinPayload(e) {
		this.joinPush.updatePayload(e);
	}
	unsubscribe(e = this.timeout) {
		this.state = _.leaving;
		let t = () => {
			this.socket.log("channel", `leave ${this.topic}`), this._trigger(v.close, "leave", this._joinRef());
		};
		this.joinPush.destroy();
		let n = null;
		return new Promise((r) => {
			n = new ti(this, v.leave, {}, e), n.receive("ok", () => {
				t(), r("ok");
			}).receive("timeout", () => {
				t(), r("timed out");
			}).receive("error", () => {
				r("error");
			}), n.send(), this._canPush() || n.trigger("ok", {});
		}).finally(() => {
			n?.destroy();
		});
	}
	teardown() {
		this.pushBuffer.forEach((e) => e.destroy()), this.rejoinTimer && clearTimeout(this.rejoinTimer.timer), this.joinPush.destroy();
	}
	async _fetchWithTimeout(e, t, n) {
		let r = new AbortController(), i = setTimeout(() => r.abort(), n), a = await this.socket.fetch(e, Object.assign(Object.assign({}, t), { signal: r.signal }));
		return clearTimeout(i), a;
	}
	_push(e, t, n = this.timeout) {
		if (!this.joinedOnce) throw `tried to push '${e}' to '${this.topic}' before joining. Use channel.subscribe() before pushing events`;
		let r = new ti(this, e, t, n);
		return this._canPush() ? r.send() : (r.startTimeout(), this.pushBuffer.push(r)), r;
	}
	_onMessage(e, t, n) {
		return t;
	}
	_isMember(e) {
		return this.topic === e;
	}
	_joinRef() {
		return this.joinPush.ref;
	}
	_trigger(e, t, n) {
		var r, i;
		let a = e.toLocaleLowerCase(), { close: o, error: s, leave: c, join: l } = v;
		if (n && [
			o,
			s,
			c,
			l
		].indexOf(a) >= 0 && n !== this._joinRef()) return;
		let u = this._onMessage(a, t, n);
		if (t && !u) throw "channel onMessage callbacks must return the payload, modified or unmodified";
		[
			"insert",
			"update",
			"delete"
		].includes(a) ? (r = this.bindings.postgres_changes) == null || r.filter((e) => e.filter?.event === "*" || (e.filter?.event)?.toLocaleLowerCase() === a).map((e) => e.callback(u, n)) : (i = this.bindings[a]) == null || i.filter((e) => {
			if ([
				"broadcast",
				"presence",
				"postgres_changes"
			].includes(a)) {
				if ("id" in e) {
					let n = e.id, r = e.filter?.event;
					return n && t.ids?.includes(n) && (r === "*" || r?.toLocaleLowerCase() === t.data?.type.toLocaleLowerCase());
				}
				{
					let n = (e?.filter?.event)?.toLocaleLowerCase();
					return n === "*" || n === (t?.event)?.toLocaleLowerCase();
				}
			}
			return e.type.toLocaleLowerCase() === a;
		}).map((e) => {
			if (typeof u == "object" && "ids" in u) {
				let e = u.data, { schema: t, table: n, commit_timestamp: r, type: i, errors: a } = e;
				u = Object.assign(Object.assign({}, {
					schema: t,
					table: n,
					commit_timestamp: r,
					eventType: i,
					new: {},
					old: {},
					errors: a
				}), this._getPayloadRecords(e));
			}
			e.callback(u, n);
		});
	}
	_isClosed() {
		return this.state === _.closed;
	}
	_isJoined() {
		return this.state === _.joined;
	}
	_isJoining() {
		return this.state === _.joining;
	}
	_isLeaving() {
		return this.state === _.leaving;
	}
	_replyEventName(e) {
		return `chan_reply_${e}`;
	}
	_on(e, t, n) {
		let r = e.toLocaleLowerCase(), i = {
			type: r,
			filter: t,
			callback: n
		};
		return this.bindings[r] ? this.bindings[r].push(i) : this.bindings[r] = [i], this;
	}
	_off(t, n) {
		let r = t.toLocaleLowerCase();
		return this.bindings[r] = this.bindings[r].filter((t) => !(t.type?.toLocaleLowerCase() === r && e.isEqual(t.filter, n))), this;
	}
	static isEqual(e, t) {
		if (Object.keys(e).length !== Object.keys(t).length) return !1;
		for (let n in e) if (e[n] !== t[n]) return !1;
		return !0;
	}
	_rejoinUntilConnected() {
		this.rejoinTimer.scheduleTimeout(), this.socket.isConnected() && this._rejoin();
	}
	_onClose(e) {
		this._on(v.close, {}, e);
	}
	_onError(e) {
		this._on(v.error, {}, (t) => e(t));
	}
	_canPush() {
		return this.socket.isConnected() && this._isJoined();
	}
	_rejoin(e = this.timeout) {
		this._isLeaving() || (this.socket._leaveOpenTopic(this.topic), this.state = _.joining, this.joinPush.resend(e));
	}
	_getPayloadRecords(e) {
		let t = {
			new: {},
			old: {}
		};
		return (e.type === "INSERT" || e.type === "UPDATE") && (t.new = rr(e.columns, e.record)), (e.type === "UPDATE" || e.type === "DELETE") && (t.old = rr(e.columns, e.old_record)), t;
	}
}, si = () => {}, ci = "\n  addEventListener(\"message\", (e) => {\n    if (e.data.event === \"start\") {\n      setInterval(() => postMessage({ event: \"keepAlive\" }), e.data.interval);\n    }\n  });", li = class {
	constructor(e, t) {
		this.accessTokenValue = null, this.apiKey = null, this.channels = [], this.endPoint = "", this.httpEndpoint = "", this.headers = {}, this.params = {}, this.timeout = un, this.heartbeatIntervalMs = 25e3, this.heartbeatTimer = void 0, this.pendingHeartbeatRef = null, this.heartbeatCallback = si, this.ref = 0, this.logger = si, this.conn = null, this.sendBuffer = [], this.serializer = new tr(), this.stateChangeCallbacks = {
			open: [],
			close: [],
			error: [],
			message: []
		}, this.accessToken = null, this._resolveFetch = (e) => {
			let t;
			return t = e || (typeof fetch > "u" ? (...e) => Promise.resolve().then(() => (g(), m)).then(({ default: t }) => t(...e)) : fetch), (...e) => t(...e);
		}, this.endPoint = `${e}/${er.websocket}`, this.httpEndpoint = ei(e), this.transport = t?.transport ? t.transport : null, t?.params && (this.params = t.params), t?.timeout && (this.timeout = t.timeout), t?.logger && (this.logger = t.logger), (t?.logLevel || t?.log_level) && (this.logLevel = t.logLevel || t.log_level, this.params = Object.assign(Object.assign({}, this.params), { log_level: this.logLevel })), t?.heartbeatIntervalMs && (this.heartbeatIntervalMs = t.heartbeatIntervalMs);
		let n = t?.params?.apikey;
		if (n && (this.accessTokenValue = n, this.apiKey = n), this.reconnectAfterMs = t?.reconnectAfterMs ? t.reconnectAfterMs : (e) => [
			1e3,
			2e3,
			5e3,
			1e4
		][e - 1] || 1e4, this.encode = t?.encode ? t.encode : (e, t) => t(JSON.stringify(e)), this.decode = t?.decode ? t.decode : this.serializer.decode.bind(this.serializer), this.reconnectTimer = new nr(async () => {
			this.disconnect(), this.connect();
		}, this.reconnectAfterMs), this.fetch = this._resolveFetch(t?.fetch), t?.worker) {
			if (typeof window < "u" && !window.Worker) throw Error("Web Worker is not supported");
			this.worker = t?.worker || !1, this.workerUrl = t?.workerUrl;
		}
		this.accessToken = t?.accessToken || null;
	}
	connect() {
		if (!this.conn) {
			if (this.transport ||= sn, !this.transport) throw Error("No transport provided");
			this.conn = new this.transport(this.endpointURL()), this.setupConnection();
		}
	}
	endpointURL() {
		return this._appendParams(this.endPoint, Object.assign({}, this.params, { vsn: ln }));
	}
	disconnect(e, t) {
		this.conn && (this.conn.onclose = function() {}, e ? this.conn.close(e, t ?? "") : this.conn.close(), this.conn = null, this.heartbeatTimer && clearInterval(this.heartbeatTimer), this.reconnectTimer.reset(), this.channels.forEach((e) => e.teardown()));
	}
	getChannels() {
		return this.channels;
	}
	async removeChannel(e) {
		let t = await e.unsubscribe();
		return this.channels.length === 0 && this.disconnect(), t;
	}
	async removeAllChannels() {
		let e = await Promise.all(this.channels.map((e) => e.unsubscribe()));
		return this.channels = [], this.disconnect(), e;
	}
	log(e, t, n) {
		this.logger(e, t, n);
	}
	connectionState() {
		switch (this.conn && this.conn.readyState) {
			case dn.connecting: return y.Connecting;
			case dn.open: return y.Open;
			case dn.closing: return y.Closing;
			default: return y.Closed;
		}
	}
	isConnected() {
		return this.connectionState() === y.Open;
	}
	channel(e, t = { config: {} }) {
		let n = `realtime:${e}`, r = this.getChannels().find((e) => e.topic === n);
		if (r) return r;
		{
			let n = new oi(`realtime:${e}`, t, this);
			return this.channels.push(n), n;
		}
	}
	push(e) {
		let { topic: t, event: n, payload: r, ref: i } = e, a = () => {
			this.encode(e, (e) => {
				var t;
				(t = this.conn) == null || t.send(e);
			});
		};
		this.log("push", `${t} ${n} (${i})`, r), this.isConnected() ? a() : this.sendBuffer.push(a);
	}
	async setAuth(e = null) {
		let t = e || this.accessToken && await this.accessToken() || this.accessTokenValue;
		this.accessTokenValue != t && (this.accessTokenValue = t, this.channels.forEach((e) => {
			let n = {
				access_token: t,
				version: cn
			};
			t && e.updateJoinPayload(n), e.joinedOnce && e._isJoined() && e._push(v.access_token, { access_token: t });
		}));
	}
	async sendHeartbeat() {
		var e;
		this.isConnected() ? this.pendingHeartbeatRef ? (this.pendingHeartbeatRef = null, this.log("transport", "heartbeat timeout. Attempting to re-establish connection"), this.heartbeatCallback("timeout"), (e = this.conn) == null || e.close(1e3, "hearbeat timeout")) : (this.pendingHeartbeatRef = this._makeRef(), this.push({
			topic: "phoenix",
			event: "heartbeat",
			payload: {},
			ref: this.pendingHeartbeatRef
		}), this.heartbeatCallback("sent"), await this.setAuth()) : this.heartbeatCallback("disconnected");
	}
	onHeartbeat(e) {
		this.heartbeatCallback = e;
	}
	flushSendBuffer() {
		this.isConnected() && this.sendBuffer.length > 0 && (this.sendBuffer.forEach((e) => e()), this.sendBuffer = []);
	}
	_makeRef() {
		let e = this.ref + 1;
		return this.ref = e === this.ref ? 0 : e, this.ref.toString();
	}
	_leaveOpenTopic(e) {
		let t = this.channels.find((t) => t.topic === e && (t._isJoined() || t._isJoining()));
		t && (this.log("transport", `leaving duplicate topic "${e}"`), t.unsubscribe());
	}
	_remove(e) {
		this.channels = this.channels.filter((t) => t.topic !== e.topic);
	}
	setupConnection() {
		this.conn && (this.conn.binaryType = "arraybuffer", this.conn.onopen = () => this._onConnOpen(), this.conn.onerror = (e) => this._onConnError(e), this.conn.onmessage = (e) => this._onConnMessage(e), this.conn.onclose = (e) => this._onConnClose(e));
	}
	_onConnMessage(e) {
		this.decode(e.data, (e) => {
			let { topic: t, event: n, payload: r, ref: i } = e;
			t === "phoenix" && n === "phx_reply" && this.heartbeatCallback(e.payload.status == "ok" ? "ok" : "error"), i && i === this.pendingHeartbeatRef && (this.pendingHeartbeatRef = null), this.log("receive", `${r.status || ""} ${t} ${n} ${i && "(" + i + ")" || ""}`, r), Array.from(this.channels).filter((e) => e._isMember(t)).forEach((e) => e._trigger(n, r, i)), this.stateChangeCallbacks.message.forEach((t) => t(e));
		});
	}
	_onConnOpen() {
		this.log("transport", `connected to ${this.endpointURL()}`), this.flushSendBuffer(), this.reconnectTimer.reset(), this.worker ? this.workerRef || this._startWorkerHeartbeat() : this._startHeartbeat(), this.stateChangeCallbacks.open.forEach((e) => e());
	}
	_startHeartbeat() {
		this.heartbeatTimer && clearInterval(this.heartbeatTimer), this.heartbeatTimer = setInterval(() => this.sendHeartbeat(), this.heartbeatIntervalMs);
	}
	_startWorkerHeartbeat() {
		this.workerUrl ? this.log("worker", `starting worker for from ${this.workerUrl}`) : this.log("worker", "starting default worker");
		let e = this._workerObjectUrl(this.workerUrl);
		this.workerRef = new Worker(e), this.workerRef.onerror = (e) => {
			this.log("worker", "worker error", e.message), this.workerRef.terminate();
		}, this.workerRef.onmessage = (e) => {
			e.data.event === "keepAlive" && this.sendHeartbeat();
		}, this.workerRef.postMessage({
			event: "start",
			interval: this.heartbeatIntervalMs
		});
	}
	_onConnClose(e) {
		this.log("transport", "close", e), this._triggerChanError(), this.heartbeatTimer && clearInterval(this.heartbeatTimer), this.reconnectTimer.scheduleTimeout(), this.stateChangeCallbacks.close.forEach((t) => t(e));
	}
	_onConnError(e) {
		this.log("transport", `${e}`), this._triggerChanError(), this.stateChangeCallbacks.error.forEach((t) => t(e));
	}
	_triggerChanError() {
		this.channels.forEach((e) => e._trigger(v.error));
	}
	_appendParams(e, t) {
		return Object.keys(t).length === 0 ? e : `${e}${e.match(/\?/) ? "&" : "?"}${new URLSearchParams(t)}`;
	}
	_workerObjectUrl(e) {
		let t;
		if (e) t = e;
		else {
			let e = new Blob([ci], { type: "application/javascript" });
			t = URL.createObjectURL(e);
		}
		return t;
	}
}, ui = class extends Error {
	constructor(e) {
		super(e), this.__isStorageError = !0, this.name = "StorageError";
	}
};
function S(e) {
	return typeof e == "object" && !!e && "__isStorageError" in e;
}
var di = class extends ui {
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
}, ea = class extends ui {
	constructor(e, t) {
		super(e), this.name = "StorageUnknownError", this.originalError = t;
	}
}, ta = function(e, t, n, r) {
	return new (n ||= Promise)(function(i, a) {
		function o(e) {
			try {
				c(r.next(e));
			} catch (e) {
				a(e);
			}
		}
		function s(e) {
			try {
				c(r.throw(e));
			} catch (e) {
				a(e);
			}
		}
		function c(e) {
			e.done ? i(e.value) : function(e) {
				return e instanceof n ? e : new n(function(t) {
					t(e);
				});
			}(e.value).then(o, s);
		}
		c((r = r.apply(e, t || [])).next());
	});
}, na = (e) => {
	let t;
	return t = e || (typeof fetch > "u" ? (...e) => Promise.resolve().then(() => (g(), m)).then(({ default: t }) => t(...e)) : fetch), (...e) => t(...e);
}, ra = () => ta(void 0, void 0, void 0, function* () {
	return typeof Response > "u" ? (yield Promise.resolve().then(() => (g(), m))).Response : Response;
}), ia = (e) => {
	if (Array.isArray(e)) return e.map((e) => ia(e));
	if (typeof e == "function" || e !== Object(e)) return e;
	let t = {};
	return Object.entries(e).forEach(([e, n]) => {
		let r = e.replace(/([-_][a-z])/gi, (e) => e.toUpperCase().replace(/[-_]/g, ""));
		t[r] = ia(n);
	}), t;
}, aa = (e) => {
	if (typeof e != "object" || !e) return !1;
	let t = Object.getPrototypeOf(e);
	return (t === null || t === Object.prototype || Object.getPrototypeOf(t) === null) && !(Symbol.toStringTag in e) && !(Symbol.iterator in e);
}, C = function(e, t, n, r) {
	return new (n ||= Promise)(function(i, a) {
		function o(e) {
			try {
				c(r.next(e));
			} catch (e) {
				a(e);
			}
		}
		function s(e) {
			try {
				c(r.throw(e));
			} catch (e) {
				a(e);
			}
		}
		function c(e) {
			e.done ? i(e.value) : function(e) {
				return e instanceof n ? e : new n(function(t) {
					t(e);
				});
			}(e.value).then(o, s);
		}
		c((r = r.apply(e, t || [])).next());
	});
}, oa = (e) => e.msg || e.message || e.error_description || e.error || JSON.stringify(e), sa = (e, t, n) => C(void 0, void 0, void 0, function* () {
	e instanceof (yield ra()) && !n?.noResolveJson ? e.json().then((n) => {
		let r = e.status || 500, i = n?.statusCode || r + "";
		t(new di(oa(n), r, i));
	}).catch((e) => {
		t(new ea(oa(e), e));
	}) : t(new ea(oa(e), e));
}), ca = (e, t, n, r) => {
	let i = {
		method: e,
		headers: t?.headers || {}
	};
	return e === "GET" || !r ? i : (aa(r) ? (i.headers = Object.assign({ "Content-Type": "application/json" }, t?.headers), i.body = JSON.stringify(r)) : i.body = r, Object.assign(Object.assign({}, i), n));
};
function w(e, t, n, r, i, a) {
	return C(this, void 0, void 0, function* () {
		return new Promise((o, s) => {
			e(n, ca(t, r, i, a)).then((e) => {
				if (!e.ok) throw e;
				return r?.noResolveJson ? e : e.json();
			}).then((e) => o(e)).catch((e) => sa(e, s, r));
		});
	});
}
function la(e, t, n, r) {
	return C(this, void 0, void 0, function* () {
		return w(e, "GET", t, n, r);
	});
}
function T(e, t, n, r, i) {
	return C(this, void 0, void 0, function* () {
		return w(e, "POST", t, r, i, n);
	});
}
function ua(e, t, n, r, i) {
	return C(this, void 0, void 0, function* () {
		return w(e, "PUT", t, r, i, n);
	});
}
function da(e, t, n, r) {
	return C(this, void 0, void 0, function* () {
		return w(e, "HEAD", t, Object.assign(Object.assign({}, n), { noResolveJson: !0 }), r);
	});
}
function eo(e, t, n, r, i) {
	return C(this, void 0, void 0, function* () {
		return w(e, "DELETE", t, r, i, n);
	});
}
// node_modules/@supabase/storage-js/dist/module/packages/StorageFileApi.js
var E = function(e, t, n, r) {
	return new (n ||= Promise)(function(i, a) {
		function o(e) {
			try {
				c(r.next(e));
			} catch (e) {
				a(e);
			}
		}
		function s(e) {
			try {
				c(r.throw(e));
			} catch (e) {
				a(e);
			}
		}
		function c(e) {
			e.done ? i(e.value) : function(e) {
				return e instanceof n ? e : new n(function(t) {
					t(e);
				});
			}(e.value).then(o, s);
		}
		c((r = r.apply(e, t || [])).next());
	});
}, to = {
	limit: 100,
	offset: 0,
	sortBy: {
		column: "name",
		order: "asc"
	}
}, no = {
	cacheControl: "3600",
	contentType: "text/plain;charset=UTF-8",
	upsert: !1
}, ro = class {
	constructor(e, t = {}, n, r) {
		this.url = e, this.headers = t, this.bucketId = n, this.fetch = na(r);
	}
	uploadOrUpdate(e, t, n, r) {
		return E(this, void 0, void 0, function* () {
			try {
				let i, a = Object.assign(Object.assign({}, no), r), o = Object.assign(Object.assign({}, this.headers), e === "POST" && { "x-upsert": String(a.upsert) }), s = a.metadata;
				typeof Blob < "u" && n instanceof Blob ? (i = new FormData(), i.append("cacheControl", a.cacheControl), s && i.append("metadata", this.encodeMetadata(s)), i.append("", n)) : typeof FormData < "u" && n instanceof FormData ? (i = n, i.append("cacheControl", a.cacheControl), s && i.append("metadata", this.encodeMetadata(s))) : (i = n, o["cache-control"] = `max-age=${a.cacheControl}`, o["content-type"] = a.contentType, s && (o["x-metadata"] = this.toBase64(this.encodeMetadata(s)))), r?.headers && (o = Object.assign(Object.assign({}, o), r.headers));
				let c = this._removeEmptyFolders(t), l = this._getFinalPath(c), u = yield (e == "PUT" ? ua : T)(this.fetch, `${this.url}/object/${l}`, i, Object.assign({ headers: o }, a?.duplex ? { duplex: a.duplex } : {}));
				return {
					data: {
						path: c,
						id: u.Id,
						fullPath: u.Key
					},
					error: null
				};
			} catch (e) {
				if (S(e)) return {
					data: null,
					error: e
				};
				throw e;
			}
		});
	}
	upload(e, t, n) {
		return E(this, void 0, void 0, function* () {
			return this.uploadOrUpdate("POST", e, t, n);
		});
	}
	uploadToSignedUrl(e, t, n, r) {
		return E(this, void 0, void 0, function* () {
			let i = this._removeEmptyFolders(e), a = this._getFinalPath(i), o = new URL(this.url + `/object/upload/sign/${a}`);
			o.searchParams.set("token", t);
			try {
				let e, t = Object.assign({ upsert: no.upsert }, r), a = Object.assign(Object.assign({}, this.headers), { "x-upsert": String(t.upsert) });
				return typeof Blob < "u" && n instanceof Blob ? (e = new FormData(), e.append("cacheControl", t.cacheControl), e.append("", n)) : typeof FormData < "u" && n instanceof FormData ? (e = n, e.append("cacheControl", t.cacheControl)) : (e = n, a["cache-control"] = `max-age=${t.cacheControl}`, a["content-type"] = t.contentType), {
					data: {
						path: i,
						fullPath: (yield ua(this.fetch, o.toString(), e, { headers: a })).Key
					},
					error: null
				};
			} catch (e) {
				if (S(e)) return {
					data: null,
					error: e
				};
				throw e;
			}
		});
	}
	createSignedUploadUrl(e, t) {
		return E(this, void 0, void 0, function* () {
			try {
				let n = this._getFinalPath(e), r = Object.assign({}, this.headers);
				t?.upsert && (r["x-upsert"] = "true");
				let i = yield T(this.fetch, `${this.url}/object/upload/sign/${n}`, {}, { headers: r }), a = new URL(this.url + i.url), o = a.searchParams.get("token");
				if (!o) throw new ui("No token returned by API");
				return {
					data: {
						signedUrl: a.toString(),
						path: e,
						token: o
					},
					error: null
				};
			} catch (e) {
				if (S(e)) return {
					data: null,
					error: e
				};
				throw e;
			}
		});
	}
	update(e, t, n) {
		return E(this, void 0, void 0, function* () {
			return this.uploadOrUpdate("PUT", e, t, n);
		});
	}
	move(e, t, n) {
		return E(this, void 0, void 0, function* () {
			try {
				return {
					data: yield T(this.fetch, `${this.url}/object/move`, {
						bucketId: this.bucketId,
						sourceKey: e,
						destinationKey: t,
						destinationBucket: n?.destinationBucket
					}, { headers: this.headers }),
					error: null
				};
			} catch (e) {
				if (S(e)) return {
					data: null,
					error: e
				};
				throw e;
			}
		});
	}
	copy(e, t, n) {
		return E(this, void 0, void 0, function* () {
			try {
				return {
					data: { path: (yield T(this.fetch, `${this.url}/object/copy`, {
						bucketId: this.bucketId,
						sourceKey: e,
						destinationKey: t,
						destinationBucket: n?.destinationBucket
					}, { headers: this.headers })).Key },
					error: null
				};
			} catch (e) {
				if (S(e)) return {
					data: null,
					error: e
				};
				throw e;
			}
		});
	}
	createSignedUrl(e, t, n) {
		return E(this, void 0, void 0, function* () {
			try {
				let r = this._getFinalPath(e), i = yield T(this.fetch, `${this.url}/object/sign/${r}`, Object.assign({ expiresIn: t }, n?.transform ? { transform: n.transform } : {}), { headers: this.headers }), a = n?.download ? `&download=${n.download === !0 ? "" : n.download}` : "";
				return i = { signedUrl: encodeURI(`${this.url}${i.signedURL}${a}`) }, {
					data: i,
					error: null
				};
			} catch (e) {
				if (S(e)) return {
					data: null,
					error: e
				};
				throw e;
			}
		});
	}
	createSignedUrls(e, t, n) {
		return E(this, void 0, void 0, function* () {
			try {
				let r = yield T(this.fetch, `${this.url}/object/sign/${this.bucketId}`, {
					expiresIn: t,
					paths: e
				}, { headers: this.headers }), i = n?.download ? `&download=${n.download === !0 ? "" : n.download}` : "";
				return {
					data: r.map((e) => Object.assign(Object.assign({}, e), { signedUrl: e.signedURL ? encodeURI(`${this.url}${e.signedURL}${i}`) : null })),
					error: null
				};
			} catch (e) {
				if (S(e)) return {
					data: null,
					error: e
				};
				throw e;
			}
		});
	}
	download(e, t) {
		return E(this, void 0, void 0, function* () {
			let n = t?.transform === void 0 ? "object" : "render/image/authenticated", r = this.transformOptsToQueryString(t?.transform || {}), i = r ? `?${r}` : "";
			try {
				let t = this._getFinalPath(e);
				return {
					data: yield (yield la(this.fetch, `${this.url}/${n}/${t}${i}`, {
						headers: this.headers,
						noResolveJson: !0
					})).blob(),
					error: null
				};
			} catch (e) {
				if (S(e)) return {
					data: null,
					error: e
				};
				throw e;
			}
		});
	}
	info(e) {
		return E(this, void 0, void 0, function* () {
			let t = this._getFinalPath(e);
			try {
				return {
					data: ia(yield la(this.fetch, `${this.url}/object/info/${t}`, { headers: this.headers })),
					error: null
				};
			} catch (e) {
				if (S(e)) return {
					data: null,
					error: e
				};
				throw e;
			}
		});
	}
	exists(e) {
		return E(this, void 0, void 0, function* () {
			let t = this._getFinalPath(e);
			try {
				return yield da(this.fetch, `${this.url}/object/${t}`, { headers: this.headers }), {
					data: !0,
					error: null
				};
			} catch (e) {
				if (S(e) && e instanceof ea) {
					let t = e.originalError;
					if ([400, 404].includes(t?.status)) return {
						data: !1,
						error: e
					};
				}
				throw e;
			}
		});
	}
	getPublicUrl(e, t) {
		let n = this._getFinalPath(e), r = [], i = t?.download ? `download=${t.download === !0 ? "" : t.download}` : "";
		i !== "" && r.push(i);
		let a = t?.transform === void 0 ? "object" : "render/image", o = this.transformOptsToQueryString(t?.transform || {});
		o !== "" && r.push(o);
		let s = r.join("&");
		return s !== "" && (s = `?${s}`), { data: { publicUrl: encodeURI(`${this.url}/${a}/public/${n}${s}`) } };
	}
	remove(e) {
		return E(this, void 0, void 0, function* () {
			try {
				return {
					data: yield eo(this.fetch, `${this.url}/object/${this.bucketId}`, { prefixes: e }, { headers: this.headers }),
					error: null
				};
			} catch (e) {
				if (S(e)) return {
					data: null,
					error: e
				};
				throw e;
			}
		});
	}
	list(e, t, n) {
		return E(this, void 0, void 0, function* () {
			try {
				let r = Object.assign(Object.assign(Object.assign({}, to), t), { prefix: e || "" });
				return {
					data: yield T(this.fetch, `${this.url}/object/list/${this.bucketId}`, r, { headers: this.headers }, n),
					error: null
				};
			} catch (e) {
				if (S(e)) return {
					data: null,
					error: e
				};
				throw e;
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
		let t = [];
		return e.width && t.push(`width=${e.width}`), e.height && t.push(`height=${e.height}`), e.resize && t.push(`resize=${e.resize}`), e.format && t.push(`format=${e.format}`), e.quality && t.push(`quality=${e.quality}`), t.join("&");
	}
}, io = { "X-Client-Info": "storage-js/2.10.4" }, D = function(e, t, n, r) {
	return new (n ||= Promise)(function(i, a) {
		function o(e) {
			try {
				c(r.next(e));
			} catch (e) {
				a(e);
			}
		}
		function s(e) {
			try {
				c(r.throw(e));
			} catch (e) {
				a(e);
			}
		}
		function c(e) {
			e.done ? i(e.value) : function(e) {
				return e instanceof n ? e : new n(function(t) {
					t(e);
				});
			}(e.value).then(o, s);
		}
		c((r = r.apply(e, t || [])).next());
	});
}, ao = class {
	constructor(e, t = {}, n, r) {
		let i = new URL(e);
		r?.useNewHostname && /supabase\.(co|in|red)$/.test(i.hostname) && !i.hostname.includes("storage.supabase.") && (i.hostname = i.hostname.replace("supabase.", "storage.supabase.")), this.url = i.href, this.headers = Object.assign(Object.assign({}, io), t), this.fetch = na(n);
	}
	listBuckets() {
		return D(this, void 0, void 0, function* () {
			try {
				return {
					data: yield la(this.fetch, `${this.url}/bucket`, { headers: this.headers }),
					error: null
				};
			} catch (e) {
				if (S(e)) return {
					data: null,
					error: e
				};
				throw e;
			}
		});
	}
	getBucket(e) {
		return D(this, void 0, void 0, function* () {
			try {
				return {
					data: yield la(this.fetch, `${this.url}/bucket/${e}`, { headers: this.headers }),
					error: null
				};
			} catch (e) {
				if (S(e)) return {
					data: null,
					error: e
				};
				throw e;
			}
		});
	}
	createBucket(e, t = { public: !1 }) {
		return D(this, void 0, void 0, function* () {
			try {
				return {
					data: yield T(this.fetch, `${this.url}/bucket`, {
						id: e,
						name: e,
						type: t.type,
						public: t.public,
						file_size_limit: t.fileSizeLimit,
						allowed_mime_types: t.allowedMimeTypes
					}, { headers: this.headers }),
					error: null
				};
			} catch (e) {
				if (S(e)) return {
					data: null,
					error: e
				};
				throw e;
			}
		});
	}
	updateBucket(e, t) {
		return D(this, void 0, void 0, function* () {
			try {
				return {
					data: yield ua(this.fetch, `${this.url}/bucket/${e}`, {
						id: e,
						name: e,
						public: t.public,
						file_size_limit: t.fileSizeLimit,
						allowed_mime_types: t.allowedMimeTypes
					}, { headers: this.headers }),
					error: null
				};
			} catch (e) {
				if (S(e)) return {
					data: null,
					error: e
				};
				throw e;
			}
		});
	}
	emptyBucket(e) {
		return D(this, void 0, void 0, function* () {
			try {
				return {
					data: yield T(this.fetch, `${this.url}/bucket/${e}/empty`, {}, { headers: this.headers }),
					error: null
				};
			} catch (e) {
				if (S(e)) return {
					data: null,
					error: e
				};
				throw e;
			}
		});
	}
	deleteBucket(e) {
		return D(this, void 0, void 0, function* () {
			try {
				return {
					data: yield eo(this.fetch, `${this.url}/bucket/${e}`, {}, { headers: this.headers }),
					error: null
				};
			} catch (e) {
				if (S(e)) return {
					data: null,
					error: e
				};
				throw e;
			}
		});
	}
}, oo = class extends ao {
	constructor(e, t = {}, n, r) {
		super(e, t, n, r);
	}
	from(e) {
		return new ro(this.url, this.headers, e, this.fetch);
	}
}, so = "";
so = typeof Deno < "u" ? "deno" : typeof document < "u" ? "web" : typeof navigator < "u" && navigator.product === "ReactNative" ? "react-native" : "node";
var co = { headers: { "X-Client-Info": `supabase-js-${so}/2.53.0` } }, lo = { schema: "public" }, uo = {
	autoRefreshToken: !0,
	persistSession: !0,
	detectSessionInUrl: !0,
	flowType: "implicit"
}, es = {};
// node_modules/@supabase/supabase-js/dist/module/lib/fetch.js
g();
var ts = function(e, t, n, r) {
	return new (n ||= Promise)(function(i, a) {
		function o(e) {
			try {
				c(r.next(e));
			} catch (e) {
				a(e);
			}
		}
		function s(e) {
			try {
				c(r.throw(e));
			} catch (e) {
				a(e);
			}
		}
		function c(e) {
			e.done ? i(e.value) : function(e) {
				return e instanceof n ? e : new n(function(t) {
					t(e);
				});
			}(e.value).then(o, s);
		}
		c((r = r.apply(e, t || [])).next());
	});
}, ns = (e) => {
	let t;
	return t = e || (typeof fetch > "u" ? et : fetch), (...e) => t(...e);
}, rs = () => typeof Headers > "u" ? tt : Headers, is = (e, t, n) => {
	let r = ns(n), i = rs();
	return (n, a) => ts(void 0, void 0, void 0, function* () {
		let o = (yield t()) ?? e, s = new i(a?.headers);
		return s.has("apikey") || s.set("apikey", e), s.has("Authorization") || s.set("Authorization", `Bearer ${o}`), r(n, Object.assign(Object.assign({}, a), { headers: s }));
	});
}, as = function(e, t, n, r) {
	return new (n ||= Promise)(function(i, a) {
		function o(e) {
			try {
				c(r.next(e));
			} catch (e) {
				a(e);
			}
		}
		function s(e) {
			try {
				c(r.throw(e));
			} catch (e) {
				a(e);
			}
		}
		function c(e) {
			e.done ? i(e.value) : function(e) {
				return e instanceof n ? e : new n(function(t) {
					t(e);
				});
			}(e.value).then(o, s);
		}
		c((r = r.apply(e, t || [])).next());
	});
};
function os(e) {
	return e.endsWith("/") ? e : e + "/";
}
function ss(e, t) {
	let { db: n, auth: r, realtime: i, global: a } = e, { db: o, auth: s, realtime: c, global: l } = t, u = {
		db: Object.assign(Object.assign({}, o), n),
		auth: Object.assign(Object.assign({}, s), r),
		realtime: Object.assign(Object.assign({}, c), i),
		storage: {},
		global: Object.assign(Object.assign(Object.assign({}, l), a), { headers: Object.assign(Object.assign({}, l?.headers ?? {}), a?.headers ?? {}) }),
		accessToken: () => as(this, void 0, void 0, function* () {
			return "";
		})
	};
	return e.accessToken ? u.accessToken = e.accessToken : delete u.accessToken, u;
}
// node_modules/@supabase/auth-js/dist/module/lib/version.js
var cs = "2.71.1", ls = 3e4, us = 3 * ls, ds = { "X-Client-Info": `gotrue-js/${cs}` }, ec = "X-Supabase-Api-Version", tc = { "2024-01-01": {
	timestamp: Date.parse("2024-01-01T00:00:00.0Z"),
	name: "2024-01-01"
} }, nc = /^([a-z0-9_-]{4})*($|[a-z0-9_-]{3}$|[a-z0-9_-]{2}$)$/i, rc = class extends Error {
	constructor(e, t, n) {
		super(e), this.__isAuthError = !0, this.name = "AuthError", this.status = t, this.code = n;
	}
};
function O(e) {
	return typeof e == "object" && !!e && "__isAuthError" in e;
}
var ic = class extends rc {
	constructor(e, t, n) {
		super(e, t, n), this.name = "AuthApiError", this.status = t, this.code = n;
	}
};
function ac(e) {
	return O(e) && e.name === "AuthApiError";
}
var oc = class extends rc {
	constructor(e, t) {
		super(e), this.name = "AuthUnknownError", this.originalError = t;
	}
}, k = class extends rc {
	constructor(e, t, n, r) {
		super(e, n, r), this.name = t, this.status = n;
	}
}, A = class extends k {
	constructor() {
		super("Auth session missing!", "AuthSessionMissingError", 400, void 0);
	}
};
function sc(e) {
	return O(e) && e.name === "AuthSessionMissingError";
}
var cc = class extends k {
	constructor() {
		super("Auth session or user missing", "AuthInvalidTokenResponseError", 500, void 0);
	}
}, lc = class extends k {
	constructor(e) {
		super(e, "AuthInvalidCredentialsError", 400, void 0);
	}
}, uc = class extends k {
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
};
function dc(e) {
	return O(e) && e.name === "AuthImplicitGrantRedirectError";
}
var el = class extends k {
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
}, tl = class extends k {
	constructor(e, t) {
		super(e, "AuthRetryableFetchError", t, void 0);
	}
};
function nl(e) {
	return O(e) && e.name === "AuthRetryableFetchError";
}
var rl = class extends k {
	constructor(e, t, n) {
		super(e, "AuthWeakPasswordError", t, "weak_password"), this.reasons = n;
	}
}, il = class extends k {
	constructor(e) {
		super(e, "AuthInvalidJwtError", 400, "invalid_jwt");
	}
}, al = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_".split(""), ol = " 	\n\r=".split(""), sl = (() => {
	let e = Array(128);
	for (let t = 0; t < e.length; t += 1) e[t] = -1;
	for (let t = 0; t < ol.length; t += 1) e[ol[t].charCodeAt(0)] = -2;
	for (let t = 0; t < al.length; t += 1) e[al[t].charCodeAt(0)] = t;
	return e;
})();
function cl(e, t, n) {
	if (e !== null) for (t.queue = t.queue << 8 | e, t.queuedBits += 8; t.queuedBits >= 6;) n(al[t.queue >> t.queuedBits - 6 & 63]), t.queuedBits -= 6;
	else if (t.queuedBits > 0) for (t.queue <<= 6 - t.queuedBits, t.queuedBits = 6; t.queuedBits >= 6;) n(al[t.queue >> t.queuedBits - 6 & 63]), t.queuedBits -= 6;
}
function ll(e, t, n) {
	let r = sl[e];
	if (r > -1) for (t.queue = t.queue << 6 | r, t.queuedBits += 6; t.queuedBits >= 8;) n(t.queue >> t.queuedBits - 8 & 255), t.queuedBits -= 8;
	else if (r !== -2) throw Error(`Invalid Base64-URL character "${String.fromCharCode(e)}"`);
}
function ul(e) {
	let t = [], n = (e) => {
		t.push(String.fromCodePoint(e));
	}, r = {
		utf8seq: 0,
		codepoint: 0
	}, i = {
		queue: 0,
		queuedBits: 0
	}, a = (e) => {
		tu(e, r, n);
	};
	for (let t = 0; t < e.length; t += 1) ll(e.charCodeAt(t), i, a);
	return t.join("");
}
function dl(e, t) {
	if (e <= 127) t(e);
	else if (e <= 2047) t(192 | e >> 6), t(128 | e & 63);
	else if (e <= 65535) t(224 | e >> 12), t(128 | e >> 6 & 63), t(128 | e & 63);
	else if (e <= 1114111) t(240 | e >> 18), t(128 | e >> 12 & 63), t(128 | e >> 6 & 63), t(128 | e & 63);
	else throw Error(`Unrecognized Unicode codepoint: ${e.toString(16)}`);
}
function eu(e, t) {
	for (let n = 0; n < e.length; n += 1) {
		let r = e.charCodeAt(n);
		if (r > 55295 && r <= 56319) {
			let t = (r - 55296) * 1024 & 65535;
			r = (e.charCodeAt(n + 1) - 56320 & 65535 | t) + 65536, n += 1;
		}
		dl(r, t);
	}
}
function tu(e, t, n) {
	if (t.utf8seq === 0) {
		if (e <= 127) {
			n(e);
			return;
		}
		for (let n = 1; n < 6; n += 1) if (!(e >> 7 - n & 1)) {
			t.utf8seq = n;
			break;
		}
		if (t.utf8seq === 2) t.codepoint = e & 31;
		else if (t.utf8seq === 3) t.codepoint = e & 15;
		else if (t.utf8seq === 4) t.codepoint = e & 7;
		else throw Error("Invalid UTF-8 sequence");
		--t.utf8seq;
	} else if (t.utf8seq > 0) {
		if (e <= 127) throw Error("Invalid UTF-8 sequence");
		t.codepoint = t.codepoint << 6 | e & 63, --t.utf8seq, t.utf8seq === 0 && n(t.codepoint);
	}
}
function nu(e) {
	let t = [], n = {
		queue: 0,
		queuedBits: 0
	}, r = (e) => {
		t.push(e);
	};
	for (let t = 0; t < e.length; t += 1) ll(e.charCodeAt(t), n, r);
	return new Uint8Array(t);
}
function ru(e) {
	let t = [];
	return eu(e, (e) => t.push(e)), new Uint8Array(t);
}
function iu(e) {
	let t = [], n = {
		queue: 0,
		queuedBits: 0
	}, r = (e) => {
		t.push(e);
	};
	return e.forEach((e) => cl(e, n, r)), cl(null, n, r), t.join("");
}
function au() {
	return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function(e) {
		let t = Math.random() * 16 | 0;
		return (e == "x" ? t : t & 3 | 8).toString(16);
	});
}
var j = () => typeof window < "u" && typeof document < "u", M = {
	tested: !1,
	writable: !1
}, ou = () => {
	if (!j()) return !1;
	try {
		if (typeof globalThis.localStorage != "object") return !1;
	} catch {
		return !1;
	}
	if (M.tested) return M.writable;
	let e = `lswt-${Math.random()}${Math.random()}`;
	try {
		globalThis.localStorage.setItem(e, e), globalThis.localStorage.removeItem(e), M.tested = !0, M.writable = !0;
	} catch {
		M.tested = !0, M.writable = !1;
	}
	return M.writable;
};
function su(e) {
	let t = {}, n = new URL(e);
	if (n.hash && n.hash[0] === "#") try {
		new URLSearchParams(n.hash.substring(1)).forEach((e, n) => {
			t[n] = e;
		});
	} catch {}
	return n.searchParams.forEach((e, n) => {
		t[n] = e;
	}), t;
}
var cu = (e) => {
	let t;
	return t = e || (typeof fetch > "u" ? (...e) => Promise.resolve().then(() => (g(), m)).then(({ default: t }) => t(...e)) : fetch), (...e) => t(...e);
}, lu = (e) => typeof e == "object" && !!e && "status" in e && "ok" in e && "json" in e && typeof e.json == "function", N = async (e, t, n) => {
	await e.setItem(t, JSON.stringify(n));
}, P = async (e, t) => {
	let n = await e.getItem(t);
	if (!n) return null;
	try {
		return JSON.parse(n);
	} catch {
		return n;
	}
}, F = async (e, t) => {
	await e.removeItem(t);
}, uu = class e {
	constructor() {
		this.promise = new e.promiseConstructor((e, t) => {
			this.resolve = e, this.reject = t;
		});
	}
};
uu.promiseConstructor = Promise;
function du(e) {
	let t = e.split(".");
	if (t.length !== 3) throw new il("Invalid JWT structure");
	for (let e = 0; e < t.length; e++) if (!nc.test(t[e])) throw new il("JWT not in base64url format");
	return {
		header: JSON.parse(ul(t[0])),
		payload: JSON.parse(ul(t[1])),
		signature: nu(t[2]),
		raw: {
			header: t[0],
			payload: t[1]
		}
	};
}
async function ed(e) {
	return await new Promise((t) => {
		setTimeout(() => t(null), e);
	});
}
function td(e, t) {
	return new Promise((n, r) => {
		(async () => {
			for (let i = 0; i < 1e400; i++) try {
				let r = await e(i);
				if (!t(i, null, r)) {
					n(r);
					return;
				}
			} catch (e) {
				if (!t(i, e)) {
					r(e);
					return;
				}
			}
		})();
	});
}
function nd(e) {
	return ("0" + e.toString(16)).substr(-2);
}
function rd() {
	let e = /* @__PURE__ */ new Uint32Array(56);
	if (typeof crypto > "u") {
		let e = "";
		for (let t = 0; t < 56; t++) e += "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~".charAt(Math.floor(Math.random() * 66));
		return e;
	}
	return crypto.getRandomValues(e), Array.from(e, nd).join("");
}
async function id(e) {
	let t = new TextEncoder().encode(e), n = await crypto.subtle.digest("SHA-256", t), r = new Uint8Array(n);
	return Array.from(r).map((e) => String.fromCharCode(e)).join("");
}
async function ad(e) {
	if (typeof crypto > "u" || crypto.subtle === void 0 || typeof TextEncoder > "u") return console.warn("WebCrypto API is not supported. Code challenge method will default to use plain instead of sha256."), e;
	let t = await id(e);
	return btoa(t).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
async function I(e, t, n = !1) {
	let r = rd(), i = r;
	n && (i += "/PASSWORD_RECOVERY"), await N(e, `${t}-code-verifier`, i);
	let a = await ad(r);
	return [a, r === a ? "plain" : "s256"];
}
var od = /^2[0-9]{3}-(0[1-9]|1[0-2])-(0[1-9]|1[0-9]|2[0-9]|3[0-1])$/i;
function sd(e) {
	let t = e.headers.get(ec);
	if (!t || !t.match(od)) return null;
	try {
		return /* @__PURE__ */ new Date(`${t}T00:00:00.0Z`);
	} catch {
		return null;
	}
}
function cd(e) {
	if (!e) throw Error("Missing exp claim");
	if (e <= Math.floor(Date.now() / 1e3)) throw Error("JWT has expired");
}
function ld(e) {
	switch (e) {
		case "RS256": return {
			name: "RSASSA-PKCS1-v1_5",
			hash: { name: "SHA-256" }
		};
		case "ES256": return {
			name: "ECDSA",
			namedCurve: "P-256",
			hash: { name: "SHA-256" }
		};
		default: throw Error("Invalid alg claim");
	}
}
var ud = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
function L(e) {
	if (!ud.test(e)) throw Error("@supabase/auth-js: Expected parameter to be UUID but is not");
}
function dd() {
	return new Proxy({}, {
		get: (e, t) => {
			if (t === "__isUserNotAvailableProxy") return !0;
			if (typeof t == "symbol") {
				let e = t.toString();
				if (e === "Symbol(Symbol.toPrimitive)" || e === "Symbol(Symbol.toStringTag)" || e === "Symbol(util.inspect.custom)") return;
			}
			throw Error(`@supabase/auth-js: client was created with userStorage option and there was no user stored in the user storage. Accessing the "${t}" property of the session object is not supported. Please use getUser() instead.`);
		},
		set: (e, t) => {
			throw Error(`@supabase/auth-js: client was created with userStorage option and there was no user stored in the user storage. Setting the "${t}" property of the session object is not supported. Please use getUser() to fetch a user object you can manipulate.`);
		},
		deleteProperty: (e, t) => {
			throw Error(`@supabase/auth-js: client was created with userStorage option and there was no user stored in the user storage. Deleting the "${t}" property of the session object is not supported. Please use getUser() to fetch a user object you can manipulate.`);
		}
	});
}
function ef(e) {
	return JSON.parse(JSON.stringify(e));
}
// node_modules/@supabase/auth-js/dist/module/lib/fetch.js
var tf = function(e, t) {
	var n = {};
	for (var r in e) Object.prototype.hasOwnProperty.call(e, r) && t.indexOf(r) < 0 && (n[r] = e[r]);
	if (e != null && typeof Object.getOwnPropertySymbols == "function") for (var i = 0, r = Object.getOwnPropertySymbols(e); i < r.length; i++) t.indexOf(r[i]) < 0 && Object.prototype.propertyIsEnumerable.call(e, r[i]) && (n[r[i]] = e[r[i]]);
	return n;
}, R = (e) => e.msg || e.message || e.error_description || e.error || JSON.stringify(e), nf = [
	502,
	503,
	504
];
async function rf(e) {
	if (!lu(e)) throw new tl(R(e), 0);
	if (nf.includes(e.status)) throw new tl(R(e), e.status);
	let t;
	try {
		t = await e.json();
	} catch (e) {
		throw new oc(R(e), e);
	}
	let n, r = sd(e);
	if (r && r.getTime() >= tc["2024-01-01"].timestamp && typeof t == "object" && t && typeof t.code == "string" ? n = t.code : typeof t == "object" && t && typeof t.error_code == "string" && (n = t.error_code), !n) {
		if (typeof t == "object" && t && typeof t.weak_password == "object" && t.weak_password && Array.isArray(t.weak_password.reasons) && t.weak_password.reasons.length && t.weak_password.reasons.reduce((e, t) => e && typeof t == "string", !0)) throw new rl(R(t), e.status, t.weak_password.reasons);
	} else if (n === "weak_password") throw new rl(R(t), e.status, t.weak_password?.reasons || []);
	else if (n === "session_not_found") throw new A();
	throw new ic(R(t), e.status || 500, n);
}
var af = (e, t, n, r) => {
	let i = {
		method: e,
		headers: t?.headers || {}
	};
	return e === "GET" ? i : (i.headers = Object.assign({ "Content-Type": "application/json;charset=UTF-8" }, t?.headers), i.body = JSON.stringify(r), Object.assign(Object.assign({}, i), n));
};
async function z(e, t, n, r) {
	let i = Object.assign({}, r?.headers);
	i["X-Supabase-Api-Version"] || (i[ec] = tc["2024-01-01"].name), r?.jwt && (i.Authorization = `Bearer ${r.jwt}`);
	let a = r?.query ?? {};
	r?.redirectTo && (a.redirect_to = r.redirectTo);
	let o = await of(e, t, n + (Object.keys(a).length ? "?" + new URLSearchParams(a).toString() : ""), {
		headers: i,
		noResolveJson: r?.noResolveJson
	}, {}, r?.body);
	return r?.xform ? r?.xform(o) : {
		data: Object.assign({}, o),
		error: null
	};
}
async function of(e, t, n, r, i, a) {
	let o = af(t, r, i, a), s;
	try {
		s = await e(n, Object.assign({}, o));
	} catch (e) {
		throw console.error(e), new tl(R(e), 0);
	}
	if (s.ok || await rf(s), r?.noResolveJson) return s;
	try {
		return await s.json();
	} catch (e) {
		await rf(e);
	}
}
function B(e) {
	let t = null;
	e.access_token && e.refresh_token && e.expires_in && (t = Object.assign({}, e), e.expires_at || (t.expires_at = function(e) {
		return Math.round(Date.now() / 1e3) + e;
	}(e.expires_in)));
	let n = e.user ?? e;
	return {
		data: {
			session: t,
			user: n
		},
		error: null
	};
}
function sf(e) {
	let t = B(e);
	return !t.error && e.weak_password && typeof e.weak_password == "object" && Array.isArray(e.weak_password.reasons) && e.weak_password.reasons.length && e.weak_password.message && typeof e.weak_password.message == "string" && e.weak_password.reasons.reduce((e, t) => e && typeof t == "string", !0) && (t.data.weak_password = e.weak_password), t;
}
function V(e) {
	return {
		data: { user: e.user ?? e },
		error: null
	};
}
function cf(e) {
	return {
		data: e,
		error: null
	};
}
function lf(e) {
	let { action_link: t, email_otp: n, hashed_token: r, redirect_to: i, verification_type: a } = e, o = tf(e, [
		"action_link",
		"email_otp",
		"hashed_token",
		"redirect_to",
		"verification_type"
	]);
	return {
		data: {
			properties: {
				action_link: t,
				email_otp: n,
				hashed_token: r,
				redirect_to: i,
				verification_type: a
			},
			user: Object.assign({}, o)
		},
		error: null
	};
}
function uf(e) {
	return e;
}
// node_modules/@supabase/auth-js/dist/module/lib/types.js
var df = [
	"global",
	"local",
	"others"
], ep = function(e, t) {
	var n = {};
	for (var r in e) Object.prototype.hasOwnProperty.call(e, r) && t.indexOf(r) < 0 && (n[r] = e[r]);
	if (e != null && typeof Object.getOwnPropertySymbols == "function") for (var i = 0, r = Object.getOwnPropertySymbols(e); i < r.length; i++) t.indexOf(r[i]) < 0 && Object.prototype.propertyIsEnumerable.call(e, r[i]) && (n[r[i]] = e[r[i]]);
	return n;
}, tp = class {
	constructor({ url: e = "", headers: t = {}, fetch: n }) {
		this.url = e, this.headers = t, this.fetch = cu(n), this.mfa = {
			listFactors: this._listFactors.bind(this),
			deleteFactor: this._deleteFactor.bind(this)
		};
	}
	async signOut(e, t = df[0]) {
		if (df.indexOf(t) < 0) throw Error(`@supabase/auth-js: Parameter scope must be one of ${df.join(", ")}`);
		try {
			return await z(this.fetch, "POST", `${this.url}/logout?scope=${t}`, {
				headers: this.headers,
				jwt: e,
				noResolveJson: !0
			}), {
				data: null,
				error: null
			};
		} catch (e) {
			if (O(e)) return {
				data: null,
				error: e
			};
			throw e;
		}
	}
	async inviteUserByEmail(e, t = {}) {
		try {
			return await z(this.fetch, "POST", `${this.url}/invite`, {
				body: {
					email: e,
					data: t.data
				},
				headers: this.headers,
				redirectTo: t.redirectTo,
				xform: V
			});
		} catch (e) {
			if (O(e)) return {
				data: { user: null },
				error: e
			};
			throw e;
		}
	}
	async generateLink(e) {
		try {
			let { options: t } = e, n = ep(e, ["options"]), r = Object.assign(Object.assign({}, n), t);
			return "newEmail" in n && (r.new_email = n?.newEmail, delete r.newEmail), await z(this.fetch, "POST", `${this.url}/admin/generate_link`, {
				body: r,
				headers: this.headers,
				xform: lf,
				redirectTo: t?.redirectTo
			});
		} catch (e) {
			if (O(e)) return {
				data: {
					properties: null,
					user: null
				},
				error: e
			};
			throw e;
		}
	}
	async createUser(e) {
		try {
			return await z(this.fetch, "POST", `${this.url}/admin/users`, {
				body: e,
				headers: this.headers,
				xform: V
			});
		} catch (e) {
			if (O(e)) return {
				data: { user: null },
				error: e
			};
			throw e;
		}
	}
	async listUsers(e) {
		try {
			let t = {
				nextPage: null,
				lastPage: 0,
				total: 0
			}, n = await z(this.fetch, "GET", `${this.url}/admin/users`, {
				headers: this.headers,
				noResolveJson: !0,
				query: {
					page: (e?.page)?.toString() ?? "",
					per_page: (e?.perPage)?.toString() ?? ""
				},
				xform: uf
			});
			if (n.error) throw n.error;
			let r = await n.json(), i = n.headers.get("x-total-count") ?? 0, a = n.headers.get("link")?.split(",") ?? [];
			return a.length > 0 && (a.forEach((e) => {
				let n = parseInt(e.split(";")[0].split("=")[1].substring(0, 1)), r = JSON.parse(e.split(";")[1].split("=")[1]);
				t[`${r}Page`] = n;
			}), t.total = parseInt(i)), {
				data: Object.assign(Object.assign({}, r), t),
				error: null
			};
		} catch (e) {
			if (O(e)) return {
				data: { users: [] },
				error: e
			};
			throw e;
		}
	}
	async getUserById(e) {
		L(e);
		try {
			return await z(this.fetch, "GET", `${this.url}/admin/users/${e}`, {
				headers: this.headers,
				xform: V
			});
		} catch (e) {
			if (O(e)) return {
				data: { user: null },
				error: e
			};
			throw e;
		}
	}
	async updateUserById(e, t) {
		L(e);
		try {
			return await z(this.fetch, "PUT", `${this.url}/admin/users/${e}`, {
				body: t,
				headers: this.headers,
				xform: V
			});
		} catch (e) {
			if (O(e)) return {
				data: { user: null },
				error: e
			};
			throw e;
		}
	}
	async deleteUser(e, t = !1) {
		L(e);
		try {
			return await z(this.fetch, "DELETE", `${this.url}/admin/users/${e}`, {
				headers: this.headers,
				body: { should_soft_delete: t },
				xform: V
			});
		} catch (e) {
			if (O(e)) return {
				data: { user: null },
				error: e
			};
			throw e;
		}
	}
	async _listFactors(e) {
		L(e.userId);
		try {
			let { data: t, error: n } = await z(this.fetch, "GET", `${this.url}/admin/users/${e.userId}/factors`, {
				headers: this.headers,
				xform: (e) => ({
					data: { factors: e },
					error: null
				})
			});
			return {
				data: t,
				error: n
			};
		} catch (e) {
			if (O(e)) return {
				data: null,
				error: e
			};
			throw e;
		}
	}
	async _deleteFactor(e) {
		L(e.userId), L(e.id);
		try {
			return {
				data: await z(this.fetch, "DELETE", `${this.url}/admin/users/${e.userId}/factors/${e.id}`, { headers: this.headers }),
				error: null
			};
		} catch (e) {
			if (O(e)) return {
				data: null,
				error: e
			};
			throw e;
		}
	}
};
// node_modules/@supabase/auth-js/dist/module/lib/local-storage.js
function np(e = {}) {
	return {
		getItem: (t) => e[t] || null,
		setItem: (t, n) => {
			e[t] = n;
		},
		removeItem: (t) => {
			delete e[t];
		}
	};
}
// node_modules/@supabase/auth-js/dist/module/lib/locks.js
var H = { debug: !!(globalThis && ou() && globalThis.localStorage && globalThis.localStorage.getItem("supabase.gotrue-js.locks.debug") === "true") }, rp = class extends Error {
	constructor(e) {
		super(e), this.isAcquireTimeout = !0;
	}
}, ip = class extends rp {};
async function ap(e, t, n) {
	H.debug && console.log("@supabase/gotrue-js: navigatorLock: acquire lock", e, t);
	let r = new globalThis.AbortController();
	return t > 0 && setTimeout(() => {
		r.abort(), H.debug && console.log("@supabase/gotrue-js: navigatorLock acquire timed out", e);
	}, t), await Promise.resolve().then(() => globalThis.navigator.locks.request(e, t === 0 ? {
		mode: "exclusive",
		ifAvailable: !0
	} : {
		mode: "exclusive",
		signal: r.signal
	}, async (r) => {
		if (r) {
			H.debug && console.log("@supabase/gotrue-js: navigatorLock: acquired", e, r.name);
			try {
				return await n();
			} finally {
				H.debug && console.log("@supabase/gotrue-js: navigatorLock: released", e, r.name);
			}
		} else if (t === 0) throw H.debug && console.log("@supabase/gotrue-js: navigatorLock: not immediately available", e), new ip(`Acquiring an exclusive Navigator LockManager lock "${e}" immediately failed`);
		else {
			if (H.debug) try {
				let e = await globalThis.navigator.locks.query();
				console.log("@supabase/gotrue-js: Navigator LockManager state", JSON.stringify(e, null, "  "));
			} catch (e) {
				console.warn("@supabase/gotrue-js: Error when querying Navigator LockManager state", e);
			}
			return console.warn("@supabase/gotrue-js: Navigator LockManager returned a null lock when using #request without ifAvailable set to true, it appears this browser is not following the LockManager spec https://developer.mozilla.org/en-US/docs/Web/API/LockManager/request"), await n();
		}
	}));
}
if (typeof globalThis != "object") try {
	Object.defineProperty(Object.prototype, "__magic__", {
		get: function() {
			return this;
		},
		configurable: !0
	}), __magic__.globalThis = __magic__, delete Object.prototype.__magic__;
} catch {
	typeof self < "u" && (self.globalThis = self);
}
var op = {
	url: "http://localhost:9999",
	storageKey: "supabase.auth.token",
	autoRefreshToken: !0,
	persistSession: !0,
	detectSessionInUrl: !0,
	headers: ds,
	flowType: "implicit",
	debug: !1,
	hasCustomAuthorizationHeader: !1
};
async function sp(e, t, n) {
	return await n();
}
var U = {}, cp = class e {
	constructor(t) {
		var n;
		this.userStorage = null, this.memoryStorage = null, this.stateChangeEmitters = /* @__PURE__ */ new Map(), this.autoRefreshTicker = null, this.visibilityChangedCallback = null, this.refreshingDeferred = null, this.initializePromise = null, this.detectSessionInUrl = !0, this.hasCustomAuthorizationHeader = !1, this.suppressGetSessionWarning = !1, this.lockAcquired = !1, this.pendingInLock = [], this.broadcastChannel = null, this.logger = console.log, this.instanceID = e.nextInstanceID, e.nextInstanceID += 1, this.instanceID > 0 && j() && console.warn("Multiple GoTrueClient instances detected in the same browser context. It is not an error, but this should be avoided as it may produce undefined behavior when used concurrently under the same storage key.");
		let r = Object.assign(Object.assign({}, op), t);
		if (this.logDebugMessages = !!r.debug, typeof r.debug == "function" && (this.logger = r.debug), this.persistSession = r.persistSession, this.storageKey = r.storageKey, this.autoRefreshToken = r.autoRefreshToken, this.admin = new tp({
			url: r.url,
			headers: r.headers,
			fetch: r.fetch
		}), this.url = r.url, this.headers = r.headers, this.fetch = cu(r.fetch), this.lock = r.lock || sp, this.detectSessionInUrl = r.detectSessionInUrl, this.flowType = r.flowType, this.hasCustomAuthorizationHeader = r.hasCustomAuthorizationHeader, this.lock = r.lock ? r.lock : j() && (globalThis == null ? void 0 : globalThis.navigator)?.locks ? ap : sp, this.jwks || (this.jwks = { keys: [] }, this.jwks_cached_at = -(2 ** 53 - 1)), this.mfa = {
			verify: this._verify.bind(this),
			enroll: this._enroll.bind(this),
			unenroll: this._unenroll.bind(this),
			challenge: this._challenge.bind(this),
			listFactors: this._listFactors.bind(this),
			challengeAndVerify: this._challengeAndVerify.bind(this),
			getAuthenticatorAssuranceLevel: this._getAuthenticatorAssuranceLevel.bind(this)
		}, this.persistSession ? (r.storage ? this.storage = r.storage : ou() ? this.storage = globalThis.localStorage : (this.memoryStorage = {}, this.storage = np(this.memoryStorage)), r.userStorage && (this.userStorage = r.userStorage)) : (this.memoryStorage = {}, this.storage = np(this.memoryStorage)), j() && globalThis.BroadcastChannel && this.persistSession && this.storageKey) {
			try {
				this.broadcastChannel = new globalThis.BroadcastChannel(this.storageKey);
			} catch (e) {
				console.error("Failed to create a new BroadcastChannel, multi-tab state changes will not be available", e);
			}
			(n = this.broadcastChannel) == null || n.addEventListener("message", async (e) => {
				this._debug("received broadcast notification from other tab or client", e), await this._notifyAllSubscribers(e.data.event, e.data.session, !1);
			});
		}
		this.initialize();
	}
	get jwks() {
		return U[this.storageKey]?.jwks ?? { keys: [] };
	}
	set jwks(e) {
		U[this.storageKey] = Object.assign(Object.assign({}, U[this.storageKey]), { jwks: e });
	}
	get jwks_cached_at() {
		return U[this.storageKey]?.cachedAt ?? -(2 ** 53 - 1);
	}
	set jwks_cached_at(e) {
		U[this.storageKey] = Object.assign(Object.assign({}, U[this.storageKey]), { cachedAt: e });
	}
	_debug(...e) {
		return this.logDebugMessages && this.logger(`GoTrueClient@${this.instanceID} (${cs}) ${(/* @__PURE__ */ new Date()).toISOString()}`, ...e), this;
	}
	async initialize() {
		return this.initializePromise ||= (async () => await this._acquireLock(-1, async () => await this._initialize()))(), await this.initializePromise;
	}
	async _initialize() {
		try {
			let e = su(window.location.href), t = "none";
			if (this._isImplicitGrantCallback(e) ? t = "implicit" : await this._isPKCECallback(e) && (t = "pkce"), j() && this.detectSessionInUrl && t !== "none") {
				let { data: n, error: r } = await this._getSessionFromURL(e, t);
				if (r) {
					if (this._debug("#_initialize()", "error detecting session from URL", r), dc(r)) {
						let e = r.details?.code;
						if (e === "identity_already_exists" || e === "identity_not_found" || e === "single_identity_not_deletable") return { error: r };
					}
					return await this._removeSession(), { error: r };
				}
				let { session: i, redirectType: a } = n;
				return this._debug("#_initialize()", "detected session in URL", i, "redirect type", a), await this._saveSession(i), setTimeout(async () => {
					a === "recovery" ? await this._notifyAllSubscribers("PASSWORD_RECOVERY", i) : await this._notifyAllSubscribers("SIGNED_IN", i);
				}, 0), { error: null };
			}
			return await this._recoverAndRefresh(), { error: null };
		} catch (e) {
			return O(e) ? { error: e } : { error: new oc("Unexpected error during initialization", e) };
		} finally {
			await this._handleVisibilityChange(), this._debug("#_initialize()", "end");
		}
	}
	async signInAnonymously(e) {
		try {
			let { data: t, error: n } = await z(this.fetch, "POST", `${this.url}/signup`, {
				headers: this.headers,
				body: {
					data: e?.options?.data ?? {},
					gotrue_meta_security: { captcha_token: e?.options?.captchaToken }
				},
				xform: B
			});
			if (n || !t) return {
				data: {
					user: null,
					session: null
				},
				error: n
			};
			let r = t.session, i = t.user;
			return t.session && (await this._saveSession(t.session), await this._notifyAllSubscribers("SIGNED_IN", r)), {
				data: {
					user: i,
					session: r
				},
				error: null
			};
		} catch (e) {
			if (O(e)) return {
				data: {
					user: null,
					session: null
				},
				error: e
			};
			throw e;
		}
	}
	async signUp(e) {
		try {
			let t;
			if ("email" in e) {
				let { email: n, password: r, options: i } = e, a = null, o = null;
				this.flowType === "pkce" && ([a, o] = await I(this.storage, this.storageKey)), t = await z(this.fetch, "POST", `${this.url}/signup`, {
					headers: this.headers,
					redirectTo: i?.emailRedirectTo,
					body: {
						email: n,
						password: r,
						data: i?.data ?? {},
						gotrue_meta_security: { captcha_token: i?.captchaToken },
						code_challenge: a,
						code_challenge_method: o
					},
					xform: B
				});
			} else if ("phone" in e) {
				let { phone: n, password: r, options: i } = e;
				t = await z(this.fetch, "POST", `${this.url}/signup`, {
					headers: this.headers,
					body: {
						phone: n,
						password: r,
						data: i?.data ?? {},
						channel: i?.channel ?? "sms",
						gotrue_meta_security: { captcha_token: i?.captchaToken }
					},
					xform: B
				});
			} else throw new lc("You must provide either an email or phone number and a password");
			let { data: n, error: r } = t;
			if (r || !n) return {
				data: {
					user: null,
					session: null
				},
				error: r
			};
			let i = n.session, a = n.user;
			return n.session && (await this._saveSession(n.session), await this._notifyAllSubscribers("SIGNED_IN", i)), {
				data: {
					user: a,
					session: i
				},
				error: null
			};
		} catch (e) {
			if (O(e)) return {
				data: {
					user: null,
					session: null
				},
				error: e
			};
			throw e;
		}
	}
	async signInWithPassword(e) {
		try {
			let t;
			if ("email" in e) {
				let { email: n, password: r, options: i } = e;
				t = await z(this.fetch, "POST", `${this.url}/token?grant_type=password`, {
					headers: this.headers,
					body: {
						email: n,
						password: r,
						gotrue_meta_security: { captcha_token: i?.captchaToken }
					},
					xform: sf
				});
			} else if ("phone" in e) {
				let { phone: n, password: r, options: i } = e;
				t = await z(this.fetch, "POST", `${this.url}/token?grant_type=password`, {
					headers: this.headers,
					body: {
						phone: n,
						password: r,
						gotrue_meta_security: { captcha_token: i?.captchaToken }
					},
					xform: sf
				});
			} else throw new lc("You must provide either an email or phone number and a password");
			let { data: n, error: r } = t;
			return r ? {
				data: {
					user: null,
					session: null
				},
				error: r
			} : !n || !n.session || !n.user ? {
				data: {
					user: null,
					session: null
				},
				error: new cc()
			} : (n.session && (await this._saveSession(n.session), await this._notifyAllSubscribers("SIGNED_IN", n.session)), {
				data: Object.assign({
					user: n.user,
					session: n.session
				}, n.weak_password ? { weakPassword: n.weak_password } : null),
				error: r
			});
		} catch (e) {
			if (O(e)) return {
				data: {
					user: null,
					session: null
				},
				error: e
			};
			throw e;
		}
	}
	async signInWithOAuth(e) {
		return await this._handleProviderSignIn(e.provider, {
			redirectTo: e.options?.redirectTo,
			scopes: e.options?.scopes,
			queryParams: e.options?.queryParams,
			skipBrowserRedirect: e.options?.skipBrowserRedirect
		});
	}
	async exchangeCodeForSession(e) {
		return await this.initializePromise, this._acquireLock(-1, async () => this._exchangeCodeForSession(e));
	}
	async signInWithWeb3(e) {
		let { chain: t } = e;
		if (t === "solana") return await this.signInWithSolana(e);
		throw Error(`@supabase/auth-js: Unsupported chain "${t}"`);
	}
	async signInWithSolana(e) {
		let t, n;
		if ("message" in e) t = e.message, n = e.signature;
		else {
			let { chain: r, wallet: i, statement: a, options: o } = e, s;
			if (!j()) {
				if (typeof i != "object" || !o?.url) throw Error("@supabase/auth-js: Both wallet and url must be specified in non-browser environments.");
				s = i;
			} else if (typeof i == "object") s = i;
			else {
				let e = window;
				if ("solana" in e && typeof e.solana == "object" && ("signIn" in e.solana && typeof e.solana.signIn == "function" || "signMessage" in e.solana && typeof e.solana.signMessage == "function")) s = e.solana;
				else throw Error("@supabase/auth-js: No compatible Solana wallet interface on the window object (window.solana) detected. Make sure the user already has a wallet installed and connected for this app. Prefer passing the wallet interface object directly to signInWithWeb3({ chain: 'solana', wallet: resolvedUserWallet }) instead.");
			}
			let c = new URL(o?.url ?? window.location.href);
			if ("signIn" in s && s.signIn) {
				let e = await s.signIn(Object.assign(Object.assign(Object.assign({ issuedAt: (/* @__PURE__ */ new Date()).toISOString() }, o?.signInWithSolana), {
					version: "1",
					domain: c.host,
					uri: c.href
				}), a ? { statement: a } : null)), r;
				if (Array.isArray(e) && e[0] && typeof e[0] == "object") r = e[0];
				else if (e && typeof e == "object" && "signedMessage" in e && "signature" in e) r = e;
				else throw Error("@supabase/auth-js: Wallet method signIn() returned unrecognized value");
				if ("signedMessage" in r && "signature" in r && (typeof r.signedMessage == "string" || r.signedMessage instanceof Uint8Array) && r.signature instanceof Uint8Array) t = typeof r.signedMessage == "string" ? r.signedMessage : new TextDecoder().decode(r.signedMessage), n = r.signature;
				else throw Error("@supabase/auth-js: Wallet method signIn() API returned object without signedMessage and signature fields");
			} else {
				if (!("signMessage" in s) || typeof s.signMessage != "function" || !("publicKey" in s) || typeof s != "object" || !s.publicKey || !("toBase58" in s.publicKey) || typeof s.publicKey.toBase58 != "function") throw Error("@supabase/auth-js: Wallet does not have a compatible signMessage() and publicKey.toBase58() API");
				t = [
					`${c.host} wants you to sign in with your Solana account:`,
					s.publicKey.toBase58(),
					...a ? [
						"",
						a,
						""
					] : [""],
					"Version: 1",
					`URI: ${c.href}`,
					`Issued At: ${o?.signInWithSolana?.issuedAt ?? (/* @__PURE__ */ new Date()).toISOString()}`,
					...o?.signInWithSolana?.notBefore ? [`Not Before: ${o.signInWithSolana.notBefore}`] : [],
					...o?.signInWithSolana?.expirationTime ? [`Expiration Time: ${o.signInWithSolana.expirationTime}`] : [],
					...o?.signInWithSolana?.chainId ? [`Chain ID: ${o.signInWithSolana.chainId}`] : [],
					...o?.signInWithSolana?.nonce ? [`Nonce: ${o.signInWithSolana.nonce}`] : [],
					...o?.signInWithSolana?.requestId ? [`Request ID: ${o.signInWithSolana.requestId}`] : [],
					...o?.signInWithSolana?.resources?.length ? ["Resources", ...o.signInWithSolana.resources.map((e) => `- ${e}`)] : []
				].join("\n");
				let e = await s.signMessage(new TextEncoder().encode(t), "utf8");
				if (!e || !(e instanceof Uint8Array)) throw Error("@supabase/auth-js: Wallet signMessage() API returned an recognized value");
				n = e;
			}
		}
		try {
			let { data: r, error: i } = await z(this.fetch, "POST", `${this.url}/token?grant_type=web3`, {
				headers: this.headers,
				body: Object.assign({
					chain: "solana",
					message: t,
					signature: iu(n)
				}, e.options?.captchaToken ? { gotrue_meta_security: { captcha_token: e.options?.captchaToken } } : null),
				xform: B
			});
			if (i) throw i;
			return !r || !r.session || !r.user ? {
				data: {
					user: null,
					session: null
				},
				error: new cc()
			} : (r.session && (await this._saveSession(r.session), await this._notifyAllSubscribers("SIGNED_IN", r.session)), {
				data: Object.assign({}, r),
				error: i
			});
		} catch (e) {
			if (O(e)) return {
				data: {
					user: null,
					session: null
				},
				error: e
			};
			throw e;
		}
	}
	async _exchangeCodeForSession(e) {
		let [t, n] = (await P(this.storage, `${this.storageKey}-code-verifier`) ?? "").split("/");
		try {
			let { data: r, error: i } = await z(this.fetch, "POST", `${this.url}/token?grant_type=pkce`, {
				headers: this.headers,
				body: {
					auth_code: e,
					code_verifier: t
				},
				xform: B
			});
			if (await F(this.storage, `${this.storageKey}-code-verifier`), i) throw i;
			return !r || !r.session || !r.user ? {
				data: {
					user: null,
					session: null,
					redirectType: null
				},
				error: new cc()
			} : (r.session && (await this._saveSession(r.session), await this._notifyAllSubscribers("SIGNED_IN", r.session)), {
				data: Object.assign(Object.assign({}, r), { redirectType: n ?? null }),
				error: i
			});
		} catch (e) {
			if (O(e)) return {
				data: {
					user: null,
					session: null,
					redirectType: null
				},
				error: e
			};
			throw e;
		}
	}
	async signInWithIdToken(e) {
		try {
			let { options: t, provider: n, token: r, access_token: i, nonce: a } = e, { data: o, error: s } = await z(this.fetch, "POST", `${this.url}/token?grant_type=id_token`, {
				headers: this.headers,
				body: {
					provider: n,
					id_token: r,
					access_token: i,
					nonce: a,
					gotrue_meta_security: { captcha_token: t?.captchaToken }
				},
				xform: B
			});
			return s ? {
				data: {
					user: null,
					session: null
				},
				error: s
			} : !o || !o.session || !o.user ? {
				data: {
					user: null,
					session: null
				},
				error: new cc()
			} : (o.session && (await this._saveSession(o.session), await this._notifyAllSubscribers("SIGNED_IN", o.session)), {
				data: o,
				error: s
			});
		} catch (e) {
			if (O(e)) return {
				data: {
					user: null,
					session: null
				},
				error: e
			};
			throw e;
		}
	}
	async signInWithOtp(e) {
		try {
			if ("email" in e) {
				let { email: t, options: n } = e, r = null, i = null;
				this.flowType === "pkce" && ([r, i] = await I(this.storage, this.storageKey));
				let { error: a } = await z(this.fetch, "POST", `${this.url}/otp`, {
					headers: this.headers,
					body: {
						email: t,
						data: n?.data ?? {},
						create_user: n?.shouldCreateUser ?? !0,
						gotrue_meta_security: { captcha_token: n?.captchaToken },
						code_challenge: r,
						code_challenge_method: i
					},
					redirectTo: n?.emailRedirectTo
				});
				return {
					data: {
						user: null,
						session: null
					},
					error: a
				};
			}
			if ("phone" in e) {
				let { phone: t, options: n } = e, { data: r, error: i } = await z(this.fetch, "POST", `${this.url}/otp`, {
					headers: this.headers,
					body: {
						phone: t,
						data: n?.data ?? {},
						create_user: n?.shouldCreateUser ?? !0,
						gotrue_meta_security: { captcha_token: n?.captchaToken },
						channel: n?.channel ?? "sms"
					}
				});
				return {
					data: {
						user: null,
						session: null,
						messageId: r?.message_id
					},
					error: i
				};
			}
			throw new lc("You must provide either an email or phone number.");
		} catch (e) {
			if (O(e)) return {
				data: {
					user: null,
					session: null
				},
				error: e
			};
			throw e;
		}
	}
	async verifyOtp(e) {
		try {
			let t, n;
			"options" in e && (t = e.options?.redirectTo, n = e.options?.captchaToken);
			let { data: r, error: i } = await z(this.fetch, "POST", `${this.url}/verify`, {
				headers: this.headers,
				body: Object.assign(Object.assign({}, e), { gotrue_meta_security: { captcha_token: n } }),
				redirectTo: t,
				xform: B
			});
			if (i) throw i;
			if (!r) throw Error("An error occurred on token verification.");
			let a = r.session, o = r.user;
			return a?.access_token && (await this._saveSession(a), await this._notifyAllSubscribers(e.type == "recovery" ? "PASSWORD_RECOVERY" : "SIGNED_IN", a)), {
				data: {
					user: o,
					session: a
				},
				error: null
			};
		} catch (e) {
			if (O(e)) return {
				data: {
					user: null,
					session: null
				},
				error: e
			};
			throw e;
		}
	}
	async signInWithSSO(e) {
		try {
			let t = null, n = null;
			return this.flowType === "pkce" && ([t, n] = await I(this.storage, this.storageKey)), await z(this.fetch, "POST", `${this.url}/sso`, {
				body: Object.assign(Object.assign(Object.assign(Object.assign(Object.assign({}, "providerId" in e ? { provider_id: e.providerId } : null), "domain" in e ? { domain: e.domain } : null), { redirect_to: e.options?.redirectTo ?? void 0 }), e?.options?.captchaToken ? { gotrue_meta_security: { captcha_token: e.options.captchaToken } } : null), {
					skip_http_redirect: !0,
					code_challenge: t,
					code_challenge_method: n
				}),
				headers: this.headers,
				xform: cf
			});
		} catch (e) {
			if (O(e)) return {
				data: null,
				error: e
			};
			throw e;
		}
	}
	async reauthenticate() {
		return await this.initializePromise, await this._acquireLock(-1, async () => await this._reauthenticate());
	}
	async _reauthenticate() {
		try {
			return await this._useSession(async (e) => {
				let { data: { session: t }, error: n } = e;
				if (n) throw n;
				if (!t) throw new A();
				let { error: r } = await z(this.fetch, "GET", `${this.url}/reauthenticate`, {
					headers: this.headers,
					jwt: t.access_token
				});
				return {
					data: {
						user: null,
						session: null
					},
					error: r
				};
			});
		} catch (e) {
			if (O(e)) return {
				data: {
					user: null,
					session: null
				},
				error: e
			};
			throw e;
		}
	}
	async resend(e) {
		try {
			let t = `${this.url}/resend`;
			if ("email" in e) {
				let { email: n, type: r, options: i } = e, { error: a } = await z(this.fetch, "POST", t, {
					headers: this.headers,
					body: {
						email: n,
						type: r,
						gotrue_meta_security: { captcha_token: i?.captchaToken }
					},
					redirectTo: i?.emailRedirectTo
				});
				return {
					data: {
						user: null,
						session: null
					},
					error: a
				};
			}
			if ("phone" in e) {
				let { phone: n, type: r, options: i } = e, { data: a, error: o } = await z(this.fetch, "POST", t, {
					headers: this.headers,
					body: {
						phone: n,
						type: r,
						gotrue_meta_security: { captcha_token: i?.captchaToken }
					}
				});
				return {
					data: {
						user: null,
						session: null,
						messageId: a?.message_id
					},
					error: o
				};
			}
			throw new lc("You must provide either an email or phone number and a type");
		} catch (e) {
			if (O(e)) return {
				data: {
					user: null,
					session: null
				},
				error: e
			};
			throw e;
		}
	}
	async getSession() {
		return await this.initializePromise, await this._acquireLock(-1, async () => this._useSession(async (e) => e));
	}
	async _acquireLock(e, t) {
		this._debug("#_acquireLock", "begin", e);
		try {
			if (this.lockAcquired) {
				let e = this.pendingInLock.length ? this.pendingInLock[this.pendingInLock.length - 1] : Promise.resolve(), n = (async () => (await e, await t()))();
				return this.pendingInLock.push((async () => {
					try {
						await n;
					} catch {}
				})()), n;
			}
			return await this.lock(`lock:${this.storageKey}`, e, async () => {
				this._debug("#_acquireLock", "lock acquired for storage key", this.storageKey);
				try {
					this.lockAcquired = !0;
					let e = t();
					for (this.pendingInLock.push((async () => {
						try {
							await e;
						} catch {}
					})()), await e; this.pendingInLock.length;) {
						let e = [...this.pendingInLock];
						await Promise.all(e), this.pendingInLock.splice(0, e.length);
					}
					return await e;
				} finally {
					this._debug("#_acquireLock", "lock released for storage key", this.storageKey), this.lockAcquired = !1;
				}
			});
		} finally {
			this._debug("#_acquireLock", "end");
		}
	}
	async _useSession(e) {
		this._debug("#_useSession", "begin");
		try {
			return await e(await this.__loadSession());
		} finally {
			this._debug("#_useSession", "end");
		}
	}
	async __loadSession() {
		this._debug("#__loadSession()", "begin"), this.lockAcquired || this._debug("#__loadSession()", "used outside of an acquired lock!", (/* @__PURE__ */ Error()).stack);
		try {
			let e = null, t = await P(this.storage, this.storageKey);
			if (this._debug("#getSession()", "session from storage", t), t !== null && (this._isValidSession(t) ? e = t : (this._debug("#getSession()", "session from storage is not valid"), await this._removeSession())), !e) return {
				data: { session: null },
				error: null
			};
			let n = e.expires_at ? e.expires_at * 1e3 - Date.now() < us : !1;
			if (this._debug("#__loadSession()", `session has${n ? "" : " not"} expired`, "expires_at", e.expires_at), !n) {
				if (this.userStorage) {
					let t = await P(this.userStorage, this.storageKey + "-user");
					t?.user ? e.user = t.user : e.user = dd();
				}
				if (this.storage.isServer && e.user) {
					let t = this.suppressGetSessionWarning;
					e = new Proxy(e, { get: (e, n, r) => (!t && n === "user" && (console.warn("Using the user object as returned from supabase.auth.getSession() or from some supabase.auth.onAuthStateChange() events could be insecure! This value comes directly from the storage medium (usually cookies on the server) and may not be authentic. Use supabase.auth.getUser() instead which authenticates the data by contacting the Supabase Auth server."), t = !0, this.suppressGetSessionWarning = !0), Reflect.get(e, n, r)) });
				}
				return {
					data: { session: e },
					error: null
				};
			}
			let { session: r, error: i } = await this._callRefreshToken(e.refresh_token);
			return i ? {
				data: { session: null },
				error: i
			} : {
				data: { session: r },
				error: null
			};
		} finally {
			this._debug("#__loadSession()", "end");
		}
	}
	async getUser(e) {
		return e ? await this._getUser(e) : (await this.initializePromise, await this._acquireLock(-1, async () => await this._getUser()));
	}
	async _getUser(e) {
		try {
			return e ? await z(this.fetch, "GET", `${this.url}/user`, {
				headers: this.headers,
				jwt: e,
				xform: V
			}) : await this._useSession(async (e) => {
				let { data: t, error: n } = e;
				if (n) throw n;
				return !t.session?.access_token && !this.hasCustomAuthorizationHeader ? {
					data: { user: null },
					error: new A()
				} : await z(this.fetch, "GET", `${this.url}/user`, {
					headers: this.headers,
					jwt: t.session?.access_token ?? void 0,
					xform: V
				});
			});
		} catch (e) {
			if (O(e)) return sc(e) && (await this._removeSession(), await F(this.storage, `${this.storageKey}-code-verifier`)), {
				data: { user: null },
				error: e
			};
			throw e;
		}
	}
	async updateUser(e, t = {}) {
		return await this.initializePromise, await this._acquireLock(-1, async () => await this._updateUser(e, t));
	}
	async _updateUser(e, t = {}) {
		try {
			return await this._useSession(async (n) => {
				let { data: r, error: i } = n;
				if (i) throw i;
				if (!r.session) throw new A();
				let a = r.session, o = null, s = null;
				this.flowType === "pkce" && e.email != null && ([o, s] = await I(this.storage, this.storageKey));
				let { data: c, error: l } = await z(this.fetch, "PUT", `${this.url}/user`, {
					headers: this.headers,
					redirectTo: t?.emailRedirectTo,
					body: Object.assign(Object.assign({}, e), {
						code_challenge: o,
						code_challenge_method: s
					}),
					jwt: a.access_token,
					xform: V
				});
				if (l) throw l;
				return a.user = c.user, await this._saveSession(a), await this._notifyAllSubscribers("USER_UPDATED", a), {
					data: { user: a.user },
					error: null
				};
			});
		} catch (e) {
			if (O(e)) return {
				data: { user: null },
				error: e
			};
			throw e;
		}
	}
	async setSession(e) {
		return await this.initializePromise, await this._acquireLock(-1, async () => await this._setSession(e));
	}
	async _setSession(e) {
		try {
			if (!e.access_token || !e.refresh_token) throw new A();
			let t = Date.now() / 1e3, n = t, r = !0, i = null, { payload: a } = du(e.access_token);
			if (a.exp && (n = a.exp, r = n <= t), r) {
				let { session: t, error: n } = await this._callRefreshToken(e.refresh_token);
				if (n) return {
					data: {
						user: null,
						session: null
					},
					error: n
				};
				if (!t) return {
					data: {
						user: null,
						session: null
					},
					error: null
				};
				i = t;
			} else {
				let { data: r, error: a } = await this._getUser(e.access_token);
				if (a) throw a;
				i = {
					access_token: e.access_token,
					refresh_token: e.refresh_token,
					user: r.user,
					token_type: "bearer",
					expires_in: n - t,
					expires_at: n
				}, await this._saveSession(i), await this._notifyAllSubscribers("SIGNED_IN", i);
			}
			return {
				data: {
					user: i.user,
					session: i
				},
				error: null
			};
		} catch (e) {
			if (O(e)) return {
				data: {
					session: null,
					user: null
				},
				error: e
			};
			throw e;
		}
	}
	async refreshSession(e) {
		return await this.initializePromise, await this._acquireLock(-1, async () => await this._refreshSession(e));
	}
	async _refreshSession(e) {
		try {
			return await this._useSession(async (t) => {
				if (!e) {
					let { data: n, error: r } = t;
					if (r) throw r;
					e = n.session ?? void 0;
				}
				if (!e?.refresh_token) throw new A();
				let { session: n, error: r } = await this._callRefreshToken(e.refresh_token);
				return r ? {
					data: {
						user: null,
						session: null
					},
					error: r
				} : n ? {
					data: {
						user: n.user,
						session: n
					},
					error: null
				} : {
					data: {
						user: null,
						session: null
					},
					error: null
				};
			});
		} catch (e) {
			if (O(e)) return {
				data: {
					user: null,
					session: null
				},
				error: e
			};
			throw e;
		}
	}
	async _getSessionFromURL(e, t) {
		try {
			if (!j()) throw new uc("No browser detected.");
			if (e.error || e.error_description || e.error_code) throw new uc(e.error_description || "Error in URL with unspecified error_description", {
				error: e.error || "unspecified_error",
				code: e.error_code || "unspecified_code"
			});
			switch (t) {
				case "implicit":
					if (this.flowType === "pkce") throw new el("Not a valid PKCE flow url.");
					break;
				case "pkce": if (this.flowType === "implicit") throw new uc("Not a valid implicit grant flow url.");
			}
			if (t === "pkce") {
				if (this._debug("#_initialize()", "begin", "is PKCE flow", !0), !e.code) throw new el("No code detected.");
				let { data: t, error: n } = await this._exchangeCodeForSession(e.code);
				if (n) throw n;
				let r = new URL(window.location.href);
				return r.searchParams.delete("code"), window.history.replaceState(window.history.state, "", r.toString()), {
					data: {
						session: t.session,
						redirectType: null
					},
					error: null
				};
			}
			let { provider_token: n, provider_refresh_token: r, access_token: i, refresh_token: a, expires_in: o, expires_at: s, token_type: c } = e;
			if (!i || !o || !a || !c) throw new uc("No session defined in URL");
			let l = Math.round(Date.now() / 1e3), u = parseInt(o), d = l + u;
			s && (d = parseInt(s));
			let f = d - l;
			f * 1e3 <= 3e4 && console.warn(`@supabase/gotrue-js: Session as retrieved from URL expires in ${f}s, should have been closer to ${u}s`);
			let p = d - u;
			l - p >= 120 ? console.warn("@supabase/gotrue-js: Session as retrieved from URL was issued over 120s ago, URL could be stale", p, d, l) : l - p < 0 && console.warn("@supabase/gotrue-js: Session as retrieved from URL was issued in the future? Check the device clock for skew", p, d, l);
			let { data: ee, error: te } = await this._getUser(i);
			if (te) throw te;
			let ne = {
				provider_token: n,
				provider_refresh_token: r,
				access_token: i,
				expires_in: u,
				expires_at: d,
				refresh_token: a,
				token_type: c,
				user: ee.user
			};
			return window.location.hash = "", this._debug("#_getSessionFromURL()", "clearing window.location.hash"), {
				data: {
					session: ne,
					redirectType: e.type
				},
				error: null
			};
		} catch (e) {
			if (O(e)) return {
				data: {
					session: null,
					redirectType: null
				},
				error: e
			};
			throw e;
		}
	}
	_isImplicitGrantCallback(e) {
		return !!(e.access_token || e.error_description);
	}
	async _isPKCECallback(e) {
		let t = await P(this.storage, `${this.storageKey}-code-verifier`);
		return !!(e.code && t);
	}
	async signOut(e = { scope: "global" }) {
		return await this.initializePromise, await this._acquireLock(-1, async () => await this._signOut(e));
	}
	async _signOut({ scope: e } = { scope: "global" }) {
		return await this._useSession(async (t) => {
			let { data: n, error: r } = t;
			if (r) return { error: r };
			let i = n.session?.access_token;
			if (i) {
				let { error: t } = await this.admin.signOut(i, e);
				if (t && (!ac(t) || t.status !== 404 && t.status !== 401 && t.status !== 403)) return { error: t };
			}
			return e !== "others" && (await this._removeSession(), await F(this.storage, `${this.storageKey}-code-verifier`)), { error: null };
		});
	}
	onAuthStateChange(e) {
		let t = au(), n = {
			id: t,
			callback: e,
			unsubscribe: () => {
				this._debug("#unsubscribe()", "state change callback with id removed", t), this.stateChangeEmitters.delete(t);
			}
		};
		return this._debug("#onAuthStateChange()", "registered callback with id", t), this.stateChangeEmitters.set(t, n), (async () => {
			await this.initializePromise, await this._acquireLock(-1, async () => {
				this._emitInitialSession(t);
			});
		})(), { data: { subscription: n } };
	}
	async _emitInitialSession(e) {
		return await this._useSession(async (t) => {
			try {
				let { data: { session: n }, error: r } = t;
				if (r) throw r;
				await this.stateChangeEmitters.get(e)?.callback("INITIAL_SESSION", n), this._debug("INITIAL_SESSION", "callback id", e, "session", n);
			} catch (t) {
				await this.stateChangeEmitters.get(e)?.callback("INITIAL_SESSION", null), this._debug("INITIAL_SESSION", "callback id", e, "error", t), console.error(t);
			}
		});
	}
	async resetPasswordForEmail(e, t = {}) {
		let n = null, r = null;
		this.flowType === "pkce" && ([n, r] = await I(this.storage, this.storageKey, !0));
		try {
			return await z(this.fetch, "POST", `${this.url}/recover`, {
				body: {
					email: e,
					code_challenge: n,
					code_challenge_method: r,
					gotrue_meta_security: { captcha_token: t.captchaToken }
				},
				headers: this.headers,
				redirectTo: t.redirectTo
			});
		} catch (e) {
			if (O(e)) return {
				data: null,
				error: e
			};
			throw e;
		}
	}
	async getUserIdentities() {
		try {
			let { data: e, error: t } = await this.getUser();
			if (t) throw t;
			return {
				data: { identities: e.user.identities ?? [] },
				error: null
			};
		} catch (e) {
			if (O(e)) return {
				data: null,
				error: e
			};
			throw e;
		}
	}
	async linkIdentity(e) {
		try {
			let { data: t, error: n } = await this._useSession(async (t) => {
				let { data: n, error: r } = t;
				if (r) throw r;
				let i = await this._getUrlForProvider(`${this.url}/user/identities/authorize`, e.provider, {
					redirectTo: e.options?.redirectTo,
					scopes: e.options?.scopes,
					queryParams: e.options?.queryParams,
					skipBrowserRedirect: !0
				});
				return await z(this.fetch, "GET", i, {
					headers: this.headers,
					jwt: n.session?.access_token ?? void 0
				});
			});
			if (n) throw n;
			return j() && !e.options?.skipBrowserRedirect && window.location.assign(t?.url), {
				data: {
					provider: e.provider,
					url: t?.url
				},
				error: null
			};
		} catch (t) {
			if (O(t)) return {
				data: {
					provider: e.provider,
					url: null
				},
				error: t
			};
			throw t;
		}
	}
	async unlinkIdentity(e) {
		try {
			return await this._useSession(async (t) => {
				let { data: n, error: r } = t;
				if (r) throw r;
				return await z(this.fetch, "DELETE", `${this.url}/user/identities/${e.identity_id}`, {
					headers: this.headers,
					jwt: n.session?.access_token ?? void 0
				});
			});
		} catch (e) {
			if (O(e)) return {
				data: null,
				error: e
			};
			throw e;
		}
	}
	async _refreshAccessToken(e) {
		let t = `#_refreshAccessToken(${e.substring(0, 5)}...)`;
		this._debug(t, "begin");
		try {
			let n = Date.now();
			return await td(async (n) => (n > 0 && await ed(200 * 2 ** (n - 1)), this._debug(t, "refreshing attempt", n), await z(this.fetch, "POST", `${this.url}/token?grant_type=refresh_token`, {
				body: { refresh_token: e },
				headers: this.headers,
				xform: B
			})), (e, t) => {
				let r = 200 * 2 ** e;
				return t && nl(t) && Date.now() + r - n < 3e4;
			});
		} catch (e) {
			if (this._debug(t, "error", e), O(e)) return {
				data: {
					session: null,
					user: null
				},
				error: e
			};
			throw e;
		} finally {
			this._debug(t, "end");
		}
	}
	_isValidSession(e) {
		return typeof e == "object" && !!e && "access_token" in e && "refresh_token" in e && "expires_at" in e;
	}
	async _handleProviderSignIn(e, t) {
		let n = await this._getUrlForProvider(`${this.url}/authorize`, e, {
			redirectTo: t.redirectTo,
			scopes: t.scopes,
			queryParams: t.queryParams
		});
		return this._debug("#_handleProviderSignIn()", "provider", e, "options", t, "url", n), j() && !t.skipBrowserRedirect && window.location.assign(n), {
			data: {
				provider: e,
				url: n
			},
			error: null
		};
	}
	async _recoverAndRefresh() {
		let e = "#_recoverAndRefresh()";
		this._debug(e, "begin");
		try {
			let t = await P(this.storage, this.storageKey);
			if (t && this.userStorage) {
				let e = await P(this.userStorage, this.storageKey + "-user");
				!this.storage.isServer && Object.is(this.storage, this.userStorage) && !e && (e = { user: t.user }, await N(this.userStorage, this.storageKey + "-user", e)), t.user = e?.user ?? dd();
			} else if (t && !t.user && !t.user) {
				let e = await P(this.storage, this.storageKey + "-user");
				e && e?.user ? (t.user = e.user, await F(this.storage, this.storageKey + "-user"), await N(this.storage, this.storageKey, t)) : t.user = dd();
			}
			if (this._debug(e, "session from storage", t), !this._isValidSession(t)) {
				this._debug(e, "session is not valid"), t !== null && await this._removeSession();
				return;
			}
			let n = (t.expires_at ?? 1e400) * 1e3 - Date.now() < us;
			if (this._debug(e, `session has${n ? "" : " not"} expired with margin of ${us}s`), n) {
				if (this.autoRefreshToken && t.refresh_token) {
					let { error: n } = await this._callRefreshToken(t.refresh_token);
					n && (console.error(n), nl(n) || (this._debug(e, "refresh failed with a non-retryable error, removing the session", n), await this._removeSession()));
				}
			} else if (t.user && t.user.__isUserNotAvailableProxy === !0) try {
				let { data: n, error: r } = await this._getUser(t.access_token);
				!r && n?.user ? (t.user = n.user, await this._saveSession(t), await this._notifyAllSubscribers("SIGNED_IN", t)) : this._debug(e, "could not get user data, skipping SIGNED_IN notification");
			} catch (t) {
				console.error("Error getting user data:", t), this._debug(e, "error getting user data, skipping SIGNED_IN notification", t);
			}
			else await this._notifyAllSubscribers("SIGNED_IN", t);
		} catch (t) {
			this._debug(e, "error", t), console.error(t);
			return;
		} finally {
			this._debug(e, "end");
		}
	}
	async _callRefreshToken(e) {
		var t, n;
		if (!e) throw new A();
		if (this.refreshingDeferred) return this.refreshingDeferred.promise;
		let r = `#_callRefreshToken(${e.substring(0, 5)}...)`;
		this._debug(r, "begin");
		try {
			this.refreshingDeferred = new uu();
			let { data: t, error: n } = await this._refreshAccessToken(e);
			if (n) throw n;
			if (!t.session) throw new A();
			await this._saveSession(t.session), await this._notifyAllSubscribers("TOKEN_REFRESHED", t.session);
			let r = {
				session: t.session,
				error: null
			};
			return this.refreshingDeferred.resolve(r), r;
		} catch (e) {
			if (this._debug(r, "error", e), O(e)) {
				let n = {
					session: null,
					error: e
				};
				return nl(e) || await this._removeSession(), (t = this.refreshingDeferred) == null || t.resolve(n), n;
			}
			throw (n = this.refreshingDeferred) == null || n.reject(e), e;
		} finally {
			this.refreshingDeferred = null, this._debug(r, "end");
		}
	}
	async _notifyAllSubscribers(e, t, n = !0) {
		let r = `#_notifyAllSubscribers(${e})`;
		this._debug(r, "begin", t, `broadcast = ${n}`);
		try {
			this.broadcastChannel && n && this.broadcastChannel.postMessage({
				event: e,
				session: t
			});
			let r = [], i = Array.from(this.stateChangeEmitters.values()).map(async (n) => {
				try {
					await n.callback(e, t);
				} catch (e) {
					r.push(e);
				}
			});
			if (await Promise.all(i), r.length > 0) {
				for (let e = 0; e < r.length; e += 1) console.error(r[e]);
				throw r[0];
			}
		} finally {
			this._debug(r, "end");
		}
	}
	async _saveSession(e) {
		this._debug("#_saveSession()", e), this.suppressGetSessionWarning = !0;
		let t = Object.assign({}, e), n = t.user && t.user.__isUserNotAvailableProxy === !0;
		if (this.userStorage) {
			!n && t.user && await N(this.userStorage, this.storageKey + "-user", { user: t.user });
			let e = Object.assign({}, t);
			delete e.user;
			let r = ef(e);
			await N(this.storage, this.storageKey, r);
		} else {
			let e = ef(t);
			await N(this.storage, this.storageKey, e);
		}
	}
	async _removeSession() {
		this._debug("#_removeSession()"), await F(this.storage, this.storageKey), await F(this.storage, this.storageKey + "-code-verifier"), await F(this.storage, this.storageKey + "-user"), this.userStorage && await F(this.userStorage, this.storageKey + "-user"), await this._notifyAllSubscribers("SIGNED_OUT", null);
	}
	_removeVisibilityChangedCallback() {
		this._debug("#_removeVisibilityChangedCallback()");
		let e = this.visibilityChangedCallback;
		this.visibilityChangedCallback = null;
		try {
			e && j() && window != null && window.removeEventListener && window.removeEventListener("visibilitychange", e);
		} catch (e) {
			console.error("removing visibilitychange callback failed", e);
		}
	}
	async _startAutoRefresh() {
		await this._stopAutoRefresh(), this._debug("#_startAutoRefresh()");
		let e = setInterval(() => this._autoRefreshTokenTick(), ls);
		this.autoRefreshTicker = e, e && typeof e == "object" && typeof e.unref == "function" ? e.unref() : typeof Deno < "u" && typeof Deno.unrefTimer == "function" && Deno.unrefTimer(e), setTimeout(async () => {
			await this.initializePromise, await this._autoRefreshTokenTick();
		}, 0);
	}
	async _stopAutoRefresh() {
		this._debug("#_stopAutoRefresh()");
		let e = this.autoRefreshTicker;
		this.autoRefreshTicker = null, e && clearInterval(e);
	}
	async startAutoRefresh() {
		this._removeVisibilityChangedCallback(), await this._startAutoRefresh();
	}
	async stopAutoRefresh() {
		this._removeVisibilityChangedCallback(), await this._stopAutoRefresh();
	}
	async _autoRefreshTokenTick() {
		this._debug("#_autoRefreshTokenTick()", "begin");
		try {
			await this._acquireLock(0, async () => {
				try {
					let e = Date.now();
					try {
						return await this._useSession(async (t) => {
							let { data: { session: n } } = t;
							if (!n || !n.refresh_token || !n.expires_at) {
								this._debug("#_autoRefreshTokenTick()", "no session");
								return;
							}
							let r = Math.floor((n.expires_at * 1e3 - e) / ls);
							this._debug("#_autoRefreshTokenTick()", `access token expires in ${r} ticks, a tick lasts ${ls}ms, refresh threshold is 3 ticks`), r <= 3 && await this._callRefreshToken(n.refresh_token);
						});
					} catch (e) {
						console.error("Auto refresh tick failed with error. This is likely a transient error.", e);
					}
				} finally {
					this._debug("#_autoRefreshTokenTick()", "end");
				}
			});
		} catch (e) {
			if (e.isAcquireTimeout || e instanceof rp) this._debug("auto refresh token tick lock not available");
			else throw e;
		}
	}
	async _handleVisibilityChange() {
		if (this._debug("#_handleVisibilityChange()"), !j() || !(window != null && window.addEventListener)) return this.autoRefreshToken && this.startAutoRefresh(), !1;
		try {
			this.visibilityChangedCallback = async () => await this._onVisibilityChanged(!1), window == null || window.addEventListener("visibilitychange", this.visibilityChangedCallback), await this._onVisibilityChanged(!0);
		} catch (e) {
			console.error("_handleVisibilityChange", e);
		}
	}
	async _onVisibilityChanged(e) {
		let t = `#_onVisibilityChanged(${e})`;
		this._debug(t, "visibilityState", document.visibilityState), document.visibilityState === "visible" ? (this.autoRefreshToken && this._startAutoRefresh(), e || (await this.initializePromise, await this._acquireLock(-1, async () => {
			document.visibilityState === "visible" ? await this._recoverAndRefresh() : this._debug(t, "acquired the lock to recover the session, but the browser visibilityState is no longer visible, aborting");
		}))) : document.visibilityState === "hidden" && this.autoRefreshToken && this._stopAutoRefresh();
	}
	async _getUrlForProvider(e, t, n) {
		let r = [`provider=${encodeURIComponent(t)}`];
		if (n?.redirectTo && r.push(`redirect_to=${encodeURIComponent(n.redirectTo)}`), n?.scopes && r.push(`scopes=${encodeURIComponent(n.scopes)}`), this.flowType === "pkce") {
			let [e, t] = await I(this.storage, this.storageKey), n = new URLSearchParams({
				code_challenge: `${encodeURIComponent(e)}`,
				code_challenge_method: `${encodeURIComponent(t)}`
			});
			r.push(n.toString());
		}
		if (n?.queryParams) {
			let e = new URLSearchParams(n.queryParams);
			r.push(e.toString());
		}
		return n?.skipBrowserRedirect && r.push(`skip_http_redirect=${n.skipBrowserRedirect}`), `${e}?${r.join("&")}`;
	}
	async _unenroll(e) {
		try {
			return await this._useSession(async (t) => {
				let { data: n, error: r } = t;
				return r ? {
					data: null,
					error: r
				} : await z(this.fetch, "DELETE", `${this.url}/factors/${e.factorId}`, {
					headers: this.headers,
					jwt: n?.session?.access_token
				});
			});
		} catch (e) {
			if (O(e)) return {
				data: null,
				error: e
			};
			throw e;
		}
	}
	async _enroll(e) {
		try {
			return await this._useSession(async (t) => {
				let { data: n, error: r } = t;
				if (r) return {
					data: null,
					error: r
				};
				let i = Object.assign({
					friendly_name: e.friendlyName,
					factor_type: e.factorType
				}, e.factorType === "phone" ? { phone: e.phone } : { issuer: e.issuer }), { data: a, error: o } = await z(this.fetch, "POST", `${this.url}/factors`, {
					body: i,
					headers: this.headers,
					jwt: n?.session?.access_token
				});
				return o ? {
					data: null,
					error: o
				} : (e.factorType === "totp" && a?.totp?.qr_code && (a.totp.qr_code = `data:image/svg+xml;utf-8,${a.totp.qr_code}`), {
					data: a,
					error: null
				});
			});
		} catch (e) {
			if (O(e)) return {
				data: null,
				error: e
			};
			throw e;
		}
	}
	async _verify(e) {
		return this._acquireLock(-1, async () => {
			try {
				return await this._useSession(async (t) => {
					let { data: n, error: r } = t;
					if (r) return {
						data: null,
						error: r
					};
					let { data: i, error: a } = await z(this.fetch, "POST", `${this.url}/factors/${e.factorId}/verify`, {
						body: {
							code: e.code,
							challenge_id: e.challengeId
						},
						headers: this.headers,
						jwt: n?.session?.access_token
					});
					return a ? {
						data: null,
						error: a
					} : (await this._saveSession(Object.assign({ expires_at: Math.round(Date.now() / 1e3) + i.expires_in }, i)), await this._notifyAllSubscribers("MFA_CHALLENGE_VERIFIED", i), {
						data: i,
						error: a
					});
				});
			} catch (e) {
				if (O(e)) return {
					data: null,
					error: e
				};
				throw e;
			}
		});
	}
	async _challenge(e) {
		return this._acquireLock(-1, async () => {
			try {
				return await this._useSession(async (t) => {
					let { data: n, error: r } = t;
					return r ? {
						data: null,
						error: r
					} : await z(this.fetch, "POST", `${this.url}/factors/${e.factorId}/challenge`, {
						body: { channel: e.channel },
						headers: this.headers,
						jwt: n?.session?.access_token
					});
				});
			} catch (e) {
				if (O(e)) return {
					data: null,
					error: e
				};
				throw e;
			}
		});
	}
	async _challengeAndVerify(e) {
		let { data: t, error: n } = await this._challenge({ factorId: e.factorId });
		return n ? {
			data: null,
			error: n
		} : await this._verify({
			factorId: e.factorId,
			challengeId: t.id,
			code: e.code
		});
	}
	async _listFactors() {
		let { data: { user: e }, error: t } = await this.getUser();
		if (t) return {
			data: null,
			error: t
		};
		let n = e?.factors || [];
		return {
			data: {
				all: n,
				totp: n.filter((e) => e.factor_type === "totp" && e.status === "verified"),
				phone: n.filter((e) => e.factor_type === "phone" && e.status === "verified")
			},
			error: null
		};
	}
	async _getAuthenticatorAssuranceLevel() {
		return this._acquireLock(-1, async () => await this._useSession(async (e) => {
			let { data: { session: t }, error: n } = e;
			if (n) return {
				data: null,
				error: n
			};
			if (!t) return {
				data: {
					currentLevel: null,
					nextLevel: null,
					currentAuthenticationMethods: []
				},
				error: null
			};
			let { payload: r } = du(t.access_token), i = null;
			r.aal && (i = r.aal);
			let a = i;
			(t.user.factors?.filter((e) => e.status === "verified") ?? []).length > 0 && (a = "aal2");
			let o = r.amr || [];
			return {
				data: {
					currentLevel: i,
					nextLevel: a,
					currentAuthenticationMethods: o
				},
				error: null
			};
		}));
	}
	async fetchJwk(e, t = { keys: [] }) {
		let n = t.keys.find((t) => t.kid === e);
		if (n) return n;
		let r = Date.now();
		if ((n = this.jwks.keys.find((t) => t.kid === e)) && this.jwks_cached_at + 6e5 > r) return n;
		let { data: i, error: a } = await z(this.fetch, "GET", `${this.url}/.well-known/jwks.json`, { headers: this.headers });
		if (a) throw a;
		return !i.keys || i.keys.length === 0 || (this.jwks = i, this.jwks_cached_at = r, !(n = i.keys.find((t) => t.kid === e))) ? null : n;
	}
	async getClaims(e, t = {}) {
		try {
			let n = e;
			if (!n) {
				let { data: e, error: t } = await this.getSession();
				if (t || !e.session) return {
					data: null,
					error: t
				};
				n = e.session.access_token;
			}
			let { header: r, payload: i, signature: a, raw: { header: o, payload: s } } = du(n);
			t?.allowExpired || cd(i.exp);
			let c = !r.alg || r.alg.startsWith("HS") || !r.kid || !("crypto" in globalThis && "subtle" in globalThis.crypto) ? null : await this.fetchJwk(r.kid, t?.keys ? { keys: t.keys } : t?.jwks);
			if (!c) {
				let { error: e } = await this.getUser(n);
				if (e) throw e;
				return {
					data: {
						claims: i,
						header: r,
						signature: a
					},
					error: null
				};
			}
			let l = ld(r.alg), u = await crypto.subtle.importKey("jwk", c, l, !0, ["verify"]);
			if (!await crypto.subtle.verify(l, u, a, ru(`${o}.${s}`))) throw new il("Invalid JWT signature");
			return {
				data: {
					claims: i,
					header: r,
					signature: a
				},
				error: null
			};
		} catch (e) {
			if (O(e)) return {
				data: null,
				error: e
			};
			throw e;
		}
	}
};
cp.nextInstanceID = 0;
// node_modules/@supabase/auth-js/dist/module/AuthClient.js
var lp = cp, up = class extends lp {
	constructor(e) {
		super(e);
	}
}, dp = function(e, t, n, r) {
	return new (n ||= Promise)(function(i, a) {
		function o(e) {
			try {
				c(r.next(e));
			} catch (e) {
				a(e);
			}
		}
		function s(e) {
			try {
				c(r.throw(e));
			} catch (e) {
				a(e);
			}
		}
		function c(e) {
			e.done ? i(e.value) : function(e) {
				return e instanceof n ? e : new n(function(t) {
					t(e);
				});
			}(e.value).then(o, s);
		}
		c((r = r.apply(e, t || [])).next());
	});
}, em = class {
	constructor(e, t, n) {
		if (this.supabaseUrl = e, this.supabaseKey = t, !e) throw Error("supabaseUrl is required.");
		if (!t) throw Error("supabaseKey is required.");
		let r = os(e), i = new URL(r);
		this.realtimeUrl = new URL("realtime/v1", i), this.realtimeUrl.protocol = this.realtimeUrl.protocol.replace("http", "ws"), this.authUrl = new URL("auth/v1", i), this.storageUrl = new URL("storage/v1", i), this.functionsUrl = new URL("functions/v1", i);
		let a = `sb-${i.hostname.split(".")[0]}-auth-token`, o = {
			db: lo,
			realtime: es,
			auth: Object.assign(Object.assign({}, uo), { storageKey: a }),
			global: co
		}, s = ss(n ?? {}, o);
		this.storageKey = s.auth.storageKey ?? "", this.headers = s.global.headers ?? {}, s.accessToken ? (this.accessToken = s.accessToken, this.auth = new Proxy({}, { get: (e, t) => {
			throw Error(`@supabase/supabase-js: Supabase Client is configured with the accessToken option, accessing supabase.auth.${String(t)} is not possible`);
		} })) : this.auth = this._initSupabaseAuthClient(s.auth ?? {}, this.headers, s.global.fetch), this.fetch = is(t, this._getAccessToken.bind(this), s.global.fetch), this.realtime = this._initRealtimeClient(Object.assign({
			headers: this.headers,
			accessToken: this._getAccessToken.bind(this)
		}, s.realtime)), this.rest = new en(new URL("rest/v1", i).href, {
			headers: this.headers,
			schema: s.db.schema,
			fetch: this.fetch
		}), this.storage = new oo(this.storageUrl.href, this.headers, this.fetch, n?.storage), s.accessToken || this._listenForAuthEvents();
	}
	get functions() {
		return new le(this.functionsUrl.href, {
			headers: this.headers,
			customFetch: this.fetch
		});
	}
	from(e) {
		return this.rest.from(e);
	}
	schema(e) {
		return this.rest.schema(e);
	}
	rpc(e, t = {}, n = {}) {
		return this.rest.rpc(e, t, n);
	}
	channel(e, t = { config: {} }) {
		return this.realtime.channel(e, t);
	}
	getChannels() {
		return this.realtime.getChannels();
	}
	removeChannel(e) {
		return this.realtime.removeChannel(e);
	}
	removeAllChannels() {
		return this.realtime.removeAllChannels();
	}
	_getAccessToken() {
		return dp(this, void 0, void 0, function* () {
			if (this.accessToken) return yield this.accessToken();
			let { data: e } = yield this.auth.getSession();
			return e.session?.access_token ?? null;
		});
	}
	_initSupabaseAuthClient({ autoRefreshToken: e, persistSession: t, detectSessionInUrl: n, storage: r, storageKey: i, flowType: a, lock: o, debug: s }, c, l) {
		let u = {
			Authorization: `Bearer ${this.supabaseKey}`,
			apikey: `${this.supabaseKey}`
		};
		return new up({
			url: this.authUrl.href,
			headers: Object.assign(Object.assign({}, u), c),
			storageKey: i,
			autoRefreshToken: e,
			persistSession: t,
			detectSessionInUrl: n,
			storage: r,
			flowType: a,
			lock: o,
			debug: s,
			fetch: l,
			hasCustomAuthorizationHeader: "Authorization" in this.headers
		});
	}
	_initRealtimeClient(e) {
		return new li(this.realtimeUrl.href, Object.assign(Object.assign({}, e), { params: Object.assign({ apikey: this.supabaseKey }, e?.params) }));
	}
	_listenForAuthEvents() {
		return this.auth.onAuthStateChange((e, t) => {
			this._handleTokenChanged(e, "CLIENT", t?.access_token);
		});
	}
	_handleTokenChanged(e, t, n) {
		(e === "TOKEN_REFRESHED" || e === "SIGNED_IN") && this.changedAccessToken !== n ? this.changedAccessToken = n : e === "SIGNED_OUT" && (this.realtime.setAuth(), t == "STORAGE" && this.auth.signOut(), this.changedAccessToken = void 0);
	}
}, tm = (e, t, n) => new em(e, t, n);
(function() {
	if (typeof window < "u" || typeof process > "u" || process.version === void 0 || process.version === null) return !1;
	let e = process.version.match(/^v(\d+)\./);
	return e ? parseInt(e[1], 10) <= 18 : !1;
})() && console.warn("⚠️  Node.js 18 and below are deprecated and will no longer be supported in future versions of @supabase/supabase-js. Please upgrade to Node.js 20 or later. For more information, visit: https://github.com/orgs/supabase/discussions/37217");
// src/services/supabase-service.ts
var W = class e {
	static campaigns = /* @__PURE__ */ new Map();
	client;
	url;
	constructor(t, n) {
		let r = t || "https://yoflhmaayrceswiwvxba.supabase.co", i = n || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlvZmxobWFheXJjZXN3aXd2eGJhIiwicm9sZSI6ImFub24iLCJpYXQiOjE2NzI5MzQ4MzUsImV4cCI6MTk4ODUxMDgzNX0.dq8OdZylVnB1Gwa_nYLALxUHk2NOPmRlhS_YbA7E8pg";
		this.url = r, this.client = tm(r, i, { global: { fetch: e.fetchKeepingEventsAlive } });
	}
	static fetchKeepingEventsAlive(e, t) {
		let n = typeof e == "string" ? e : e instanceof URL ? e.href : e.url;
		return fetch(e, n.includes("/functions/v1/create-event") ? {
			...t,
			keepalive: !0
		} : t);
	}
	async getCheckoutCampaign(t) {
		let n = `${this.url}|${t}`, r = e.campaigns.get(n);
		if (r) return r;
		let i = this.fetchCheckoutCampaign(t);
		e.campaigns.set(n, i);
		let a = await i;
		return a || e.campaigns.delete(n), a;
	}
	static clearCampaignCache() {
		e.campaigns.clear();
	}
	async fetchCheckoutCampaign(e) {
		try {
			let { data: t, error: n } = await this.client.from("organizations_checkout_campaigns").select("*").eq("id", e).single();
			return n ? (console.error("Error fetching checkout campaign:", n), null) : t;
		} catch (e) {
			return console.error("Error fetching checkout campaign:", e), null;
		}
	}
	async submitCartSession(e) {
		try {
			let t = localStorage.getItem("ei_test"), n = {};
			t === "true" && (n.is_test = !0);
			let { data: r, error: i } = await this.client.functions.invoke("cart-checkout-session", { body: {
				...e,
				config: n
			} });
			return i ? (console.error("Error calling cart-checkout-session function:", i), null) : r;
		} catch (e) {
			return console.error("Error calling cart-checkout-session function:", e), null;
		}
	}
	async deleteCartSession(e) {
		try {
			let { error: t } = await this.client.functions.invoke("delete-checkout-session", { body: { session_id: e } });
			return !t || (console.error("Error calling delete-cart-session function:", t), !1);
		} catch (e) {
			return console.error("Error calling delete-cart-session function:", e), !1;
		}
	}
	async createAssistantEvent(e) {
		try {
			let { error: t } = await this.client.functions.invoke("create-event", { body: e });
			return !t || (console.error("Error calling create-event function:", t), !1);
		} catch (e) {
			return console.error("Error calling create-event function:", e), !1;
		}
	}
	async getCartRestore(e, t, n, r) {
		let { data: i, error: a } = await this.client.functions.invoke("get-checkout-session-restore", { body: {
			id_short_encoded: e,
			restore_token: t ?? void 0,
			organization_id: n,
			checkout_campaign_id: r
		} });
		if (a) {
			if (a.context?.status === 404) return null;
			throw a;
		}
		let o = i;
		if (!o || !Array.isArray(o.products)) return null;
		let s = (e) => typeof e == "string" && e ? e : null;
		return {
			...o,
			session_id: s(o.session_id),
			email: s(o.email),
			phone: s(o.phone),
			phone_country_code: s(o.phone_country_code)
		};
	}
	async getPipelineCampaign(e) {
		try {
			let { data: t, error: n } = await this.client.from("organizations_pipelines_campaigns").select("*").eq("id", e).single();
			return n ? (console.error("Error fetching pipeline campaign:", n), null) : t;
		} catch (e) {
			return console.error("Error fetching pipeline campaign:", e), null;
		}
	}
	async runOrganizationPipeline(e) {
		try {
			let { error: t } = await this.client.functions.invoke("run-organization-pipeline", { body: e });
			return !t || (console.error("Error calling run-organization-pipeline function:", t), !1);
		} catch (e) {
			return console.error("Error calling run-organization-pipeline function:", e), !1;
		}
	}
}, nm = class e {
	channelId;
	static API_BASE = "https://restapi.bookvisit.com";
	static BASKET_PATH = "/baskets/basket-v1";
	static SEARCH_PATH = "/accommodation/search-v1";
	static ADD_ROOM_PATH = "/baskets/rooms/add-v1";
	static TOKEN_COOKIE = "bv_jwt";
	static TOKEN_POLL_MS = 200;
	static SEARCH_FILTER = {
		roomContent: "Full",
		packageContent: "Full",
		addOnContent: "Full",
		includeFullyBooked: !1,
		includeRooms: !0,
		includePackages: !1,
		includeSearchResultAlerts: !0
	};
	constructor(e) {
		this.channelId = e;
	}
	getToken() {
		if (typeof document > "u") return null;
		let t = `; ${document.cookie}`.split(`; ${e.TOKEN_COOKIE}=`);
		return t.length === 2 && t.pop()?.split(";").shift() || null;
	}
	waitForToken(t) {
		return new Promise((n) => {
			let r = () => {
				if (t.aborted) {
					n(null);
					return;
				}
				let i = this.getToken();
				i ? n(i) : setTimeout(r, e.TOKEN_POLL_MS);
			};
			r();
		});
	}
	async getBasket(t) {
		return this.request(`${e.BASKET_PATH}?IncludePaymentHistory=false&ChannelId=${encodeURIComponent(this.channelId)}`, { method: "GET" }, t);
	}
	static basketHasRooms(e) {
		let t = e?.booking?.bookingData?.rooms;
		return Array.isArray(t) && t.length > 0;
	}
	async search(t, n) {
		let r = await this.request(e.SEARCH_PATH, {
			method: "POST",
			body: JSON.stringify({
				startDate: t.startDate,
				endDate: t.endDate,
				roomConfigs: t.roomConfigs,
				filter: {
					...e.SEARCH_FILTER,
					...t.promoCode ? { promoCode: t.promoCode } : {}
				},
				channelId: this.channelId
			})
		}, n), i = this.text(r?.resultId);
		return !r || !i ? null : {
			resultId: i,
			hits: this.parseSearchHits(r)
		};
	}
	async addRoom(t, n, r, i) {
		let a = await this.request(e.ADD_ROOM_PATH, {
			method: "PATCH",
			body: JSON.stringify({
				hitkey: t,
				nrOfUnits: 1,
				resultId: n,
				useExistingBasket: r,
				channelId: this.channelId
			})
		}, i);
		return a?.success === !0 || (a && console.error("BookVisit could not add room:", a.errorString), !1);
	}
	async request(t, n, r) {
		let i = this.getToken();
		if (!i) return console.warn("BookVisit JWT token not found in cookies"), null;
		try {
			let a = await fetch(`${e.API_BASE}${t}`, {
				...n,
				credentials: "include",
				signal: r,
				headers: {
					authorization: `Bearer ${i}`,
					...n.body ? { "content-type": "application/json" } : {}
				}
			});
			return a.ok ? await a.json() : (console.error(`BookVisit API error: ${a.status} ${a.statusText}`), null);
		} catch (e) {
			return r?.aborted || console.error(`BookVisit request to ${t} failed:`, e), null;
		}
	}
	parseSearchHits(e) {
		let t = /* @__PURE__ */ new Map();
		for (let n of Array.isArray(e?.ratePlanContent) ? e.ratePlanContent : []) {
			let e = this.text(n?.ratePlanId ?? n?.id), r = this.text(n?.name);
			e && r && t.set(e, r);
		}
		let n = [];
		for (let r of Array.isArray(e?.roomsResult) ? e.roomsResult : []) {
			let i = this.text(r?.roomId);
			if (i && !r?.isPackage) for (let a of Array.isArray(r.rateAlternatives) ? r.rateAlternatives : []) {
				if (a?.packageId) continue;
				let r = this.text(a?.rateplanId ?? a?.ratePlanId), o = (r ? t.get(r) : void 0) ?? this.text(a?.displayName), s = this.text(a?.currency) ?? this.text(e?.currencyCode);
				for (let e of Array.isArray(a.ratesPerRoomConfig) ? a.ratesPerRoomConfig : []) {
					let t = this.text(e?.hitKey);
					t && e?.isLocked !== !0 && n.push({
						hitKey: t,
						roomId: i,
						ratePlanId: r,
						ratePlanName: o,
						price: this.amount(e?.totalPrice),
						currency: s,
						roomConfig: this.roomConfig(e?.roomConfig)
					});
				}
			}
		}
		return n;
	}
	amount(e) {
		let t = e?.priceInclVAT ?? e?.displayPrice;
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
}, rm = class {
	static getUserLocale() {
		return typeof navigator > "u" ? "en" : navigator.languages && navigator.languages.length > 0 ? navigator.languages[0].split("-")[0].toLowerCase() : navigator.language ? navigator.language.split("-")[0].toLowerCase() : "en";
	}
}, im = "assistantAnalyticsPayload", am = "ei_enhanced_insights", om = "ei_analytics", sm = "ei_insights", G = "ei_analytics_consent", cm = 3500, lm = 10, um = 100, dm = 8, eh = 2592e6, th = 15552e3, nh = [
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
], rh = [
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
], ih = 18e5;
function ah(e) {
	let t = 0, n = -1e400, r = e.filter((e) => typeof e.enteredAt == "number").sort((e, t) => e.enteredAt - t.enteredAt);
	for (let e of r) e.enteredAt - n > ih && (t += 1), n = Math.max(e.enteredAt, e.enteredAt + sh(e));
	return t;
}
function oh() {
	try {
		if (typeof navigator > "u") return null;
		let e = String(navigator.userAgent ?? "");
		if (/ipad|tablet|playbook|silk/i.test(e) || /android(?!.*mobile)/i.test(e)) return "tablet";
		let t = navigator.userAgentData;
		return t && typeof t.mobile == "boolean" ? t.mobile ? "mobile" : "desktop" : /mobi|iphone|ipod|android|windows phone|opera mini/i.test(e) ? "mobile" : e ? "desktop" : null;
	} catch {
		return null;
	}
}
function sh(e) {
	return typeof e.activeMs == "number" && e.activeMs > 0 ? e.activeMs : typeof e.leftAt == "number" && e.leftAt > e.enteredAt ? e.leftAt - e.enteredAt : 0;
}
var K = {}, q = null, J = !0, ch = !1, lh = !1, Y, uh = [];
function dh(e) {
	if (typeof document > "u") return [];
	let t = e + "=", n = [];
	for (let e of ("; " + document.cookie).split("; ")) {
		if (e.slice(0, t.length) !== t) continue;
		let r = e.slice(t.length).split(";")[0];
		if (r) try {
			n.push(decodeURIComponent(r));
		} catch {}
	}
	return n;
}
function eg() {
	if (Y !== void 0) return Y;
	Y = null;
	try {
		if (K.cookieDomain) return Y = K.cookieDomain.replace(/^\./, "");
		let e = window.location.hostname;
		if (!e || /^[\d.]+$/.test(e) || e === "localhost") return null;
		let t = e.split("."), n = "ei_domain_probe";
		for (let e = t.length - 2; e >= 0; e--) {
			let r = t.slice(e).join(".");
			if (document.cookie = `${n}=1; domain=.${r}; path=/; SameSite=Lax`, document.cookie.indexOf(`${n}=1`) !== -1) return document.cookie = `${n}=; domain=.${r}; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT`, Y = r;
		}
	} catch {}
	return Y;
}
function tg(e, t, n) {
	try {
		let r = encodeURIComponent(JSON.stringify(t));
		if (r.length > cm) return !1;
		let i = eg(), a = window.location.protocol === "https:" ? "; Secure" : "";
		return document.cookie = `${e}=${r}` + (i ? `; domain=.${i}` : "") + (n ? `; max-age=${n}` : "") + `; path=/; SameSite=Lax${a}`, !0;
	} catch {
		return !1;
	}
}
function ng(e) {
	try {
		let t = eg(), n = "; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
		document.cookie = `${e}=${n}`, t && (document.cookie = `${e}=; domain=.${t}${n}`);
	} catch {}
}
function rg(e) {
	let t = [];
	for (let n of dh(e)) try {
		let e = JSON.parse(n);
		e && typeof e == "object" && !Array.isArray(e) && t.push(e);
	} catch {}
	return t;
}
function ig() {
	let e = {};
	for (let t of rg(sm)) for (let [n, r] of Object.entries(t)) {
		if (!r || typeof r != "object" || Array.isArray(r)) continue;
		let t = e[n];
		t && String(r.last_visit_at ?? "") <= String(t.last_visit_at ?? "") || (e[n] = r);
	}
	return e;
}
var ag = ["landing_page", "referrer"], og = 150;
function sg(e) {
	let t = {};
	for (let n of nh.concat([
		"s",
		"platform",
		"date_visited"
	])) e[n] !== void 0 && (t[n] = e[n]);
	for (let n of ag) {
		let r = e[n];
		r !== void 0 && (t[n] = typeof r == "string" ? r.slice(0, og) : r);
	}
	return t;
}
function cg(e) {
	let t = a_() ? eh / 1e3 : void 0, n = (e) => tg(om, e, t);
	if (n(e)) return;
	let r = i0(e), i = o1(e).map(sg);
	if (!n(o0(i, r))) {
		for (let e = i.length - 1; e >= 2; e--) if (n(o0([i[0], ...i.slice(-(e - 1))], r))) return;
	}
}
function lg() {
	let e = rg(om);
	if (e.length === 0) return null;
	let t = (e) => {
		let t = o1(e), n = t[0], r = n && typeof n.date_visited == "string" ? n.date_visited : "";
		return {
			touches: t.length,
			at: r
		};
	}, n = e[0], r = t(n);
	for (let i of e.slice(1)) {
		let e = t(i);
		(e.touches > r.touches || e.touches === r.touches && e.at && (!r.at || e.at < r.at)) && (n = i, r = e);
	}
	return n;
}
function ug() {
	let e = d0();
	if (!e) return null;
	let { visits: t, time_per_page: n, ...r } = e, i = {};
	return Object.entries(n ?? {}).sort((e, t) => t[1] - e[1]).slice(0, lm).forEach(([e, t]) => {
		i[e] = t;
	}), {
		...r,
		time_per_page: i
	};
}
function dg() {
	try {
		if (typeof window > "u" || K.shareInsightsAcrossSubdomains === !1 || !X()) return;
		let e = ug();
		if (!e) return;
		let t = window.location.hostname, n = ig(), r = Object.entries(n).filter(([e, n]) => e !== t && n && typeof n == "object").sort((e, t) => String(e[1]?.last_visit_at ?? "").localeCompare(String(t[1]?.last_visit_at ?? "")));
		r = r.slice(Math.max(0, r.length - 2));
		let i = e;
		for (;;) {
			let e = {};
			for (let [t, n] of r) e[t] = n;
			if (e[t] = i, tg(sm, e)) return;
			if (r.length > 0) {
				r = r.slice(1);
				continue;
			}
			if (i.time_per_page) {
				let { time_per_page: e, ...t } = i;
				i = t;
				continue;
			}
			let n = typeof i.pages == "string" ? i.pages : "";
			if (n) {
				let e = n.split(",");
				i = {
					...i,
					pages: e.slice(Math.ceil(e.length / 2)).join(",")
				};
			} else return;
		}
	} catch {}
}
function e_() {
	if (typeof window > "u") return [];
	let e = ig(), t = window.location.hostname;
	return Object.entries(e).filter(([e, n]) => e !== t && n && typeof n == "object" && !Array.isArray(n)).map(([, e]) => e);
}
function t_(e, t) {
	if (t.length === 0) return e;
	let n = e ? [e, ...t] : t, r = (e) => typeof e == "number" && isFinite(e) ? e : 0, i = 0, a = 0, o = 0, s = [], c = {}, l = null, u = null;
	for (let e of n) {
		i += r(e.visit_count), a += r(e.session_count), o += r(e.total_time_seconds), typeof e.pages == "string" && e.pages.split(",").forEach((e) => {
			e && s.indexOf(e) === -1 && s.push(e);
		});
		let t = e.time_per_page;
		if (t && typeof t == "object" && !Array.isArray(t)) for (let [e, n] of Object.entries(t)) c[e] = (c[e] ?? 0) + r(n);
		let n = typeof e.first_visit_at == "string" ? e.first_visit_at : null, d = typeof e.last_visit_at == "string" ? e.last_visit_at : null;
		n && (!l || n < l) && (l = n), d && (!u || d > u) && (u = d);
	}
	let d = {
		time_per_page: c,
		visit_count: i,
		unique_pages: s.length,
		total_time_seconds: o,
		pages: s.join(",")
	};
	return n.every((e) => typeof e.session_count == "number") && (d.session_count = a), l && (d.first_visit_at = l), u && (d.last_visit_at = u), e && Array.isArray(e.visits) && (d.visits = e.visits), d;
}
function n_() {
	try {
		let e = window, t = e.Cookiebot;
		if (t && t.consent && typeof t.consent.statistics == "boolean" && t.hasResponse) return !!(t.consent.statistics || t.consent.marketing);
		if (typeof e.OnetrustActiveGroups == "string" && e.OnetrustActiveGroups) return /C0002|C0004/.test(e.OnetrustActiveGroups);
	} catch {}
	return null;
}
function r_() {
	try {
		let e = window.dataLayer;
		if (!e || typeof e.length != "number") return null;
		let t, n, r = !1;
		for (let i = 0; i < e.length; i++) {
			let a = e[i];
			if (!a || a[0] !== "consent" || a[1] !== "update") continue;
			let o = a[2];
			o && typeof o == "object" && (o.analytics_storage !== void 0 && (t = o.analytics_storage, r = !0), o.ad_storage !== void 0 && (n = o.ad_storage, r = !0));
		}
		return r ? t === "granted" || n === "granted" : null;
	} catch {
		return null;
	}
}
function i_() {
	let e = n_();
	return e === null ? r_() : e;
}
function a_() {
	if (u_()) return !1;
	let e = i_();
	return e === null ? dh(G).indexOf("1") !== -1 : e;
}
function o_() {
	ng(G), tg(G, 1, th);
}
function s_() {
	try {
		if (u_()) return;
		let e = i_(), t = dh(G).indexOf("1") !== -1;
		e === !0 && !t ? o_() : e === !1 && t && ng(G), X() && s0();
	} catch {}
}
function c_() {
	if (!(lh || typeof window > "u")) {
		lh = !0;
		try {
			for (let e of [
				"CookiebotOnConsentReady",
				"CookiebotOnAccept",
				"CookiebotOnDecline",
				"OneTrustGroupsUpdated",
				"CookieInformationConsentGiven",
				"load"
			]) window.addEventListener(e, s_);
			setTimeout(s_, 2e3);
		} catch {}
	}
}
function l_() {
	if (ch || typeof window > "u") return;
	ch = !0;
	let e = () => {
		let e = n_();
		e === !0 ? e1(!0) : e === !1 && e1(!1);
	};
	try {
		window.addEventListener("CookiebotOnConsentReady", e), window.addEventListener("CookiebotOnAccept", e), window.addEventListener("CookiebotOnDecline", e), window.addEventListener("OneTrustGroupsUpdated", e);
		let t = window.__tcfapi;
		typeof t == "function" && t("addEventListener", 2, (e, t) => {
			t && e && (e.eventStatus === "tcloaded" || e.eventStatus === "useractioncomplete") && e1(!!e.purpose?.consents?.[1]);
		});
	} catch {}
}
function X() {
	return u_() ? !1 : !K.requireConsent || J;
}
function u_() {
	return dh(G).indexOf("0") !== -1;
}
function d_(e) {
	uh.push(e);
}
function e1(e) {
	let t = e !== J;
	if (J = e, e) o_(), s0();
	else {
		tg(G, 0, th), ng(om), ng(sm);
		try {
			sessionStorage.removeItem(im);
		} catch {}
	}
	if (t) for (let t of uh) try {
		t(e);
	} catch {}
}
var t1 = /^[A-Za-z0-9]{4,8}$/;
function n1(e) {
	let t = e.toLowerCase().split("."), n = t[t.length - 2] ?? "", r = t[t.length - 1] ?? "", i = t.length >= 3 && n.length <= 3 && r.length === 2 ? 3 : 2;
	return t.slice(-i).join(".");
}
function r1(e = typeof document > "u" ? "" : document.referrer, t = typeof window > "u" ? "" : window.location.hostname) {
	try {
		if (!e) return {};
		let n = new URL(e);
		if (n1(n.hostname) !== n1(t)) return {};
		let r = n.searchParams.get("s");
		return r && t1.test(r) ? { s: r } : {};
	} catch {
		return {};
	}
}
function i1() {
	let e = {};
	for (let [t, n] of new URL(window.location.href).searchParams.entries()) e[t] = n;
	return {
		...r1(),
		...e,
		landing_page: window.location.origin + window.location.pathname,
		date_visited: (/* @__PURE__ */ new Date()).toISOString(),
		referrer: document.referrer
	};
}
function a1(e) {
	return nh.filter((t) => e[t] !== void 0).map((t) => t + "=" + String(e[t])).join("&");
}
function o1(e) {
	if (!e) return [];
	let t = e.attribution_history;
	if (Array.isArray(t)) return t.filter((e) => !!e && typeof e == "object" && !Array.isArray(e));
	let n = {};
	for (let [t, r] of Object.entries(e)) rh.indexOf(t) === -1 && (n[t] = r);
	return Object.keys(n).length > 0 ? [n] : [];
}
function s1(...e) {
	let t = /* @__PURE__ */ new Set(), n = [];
	for (let r of e) for (let e of r) {
		let r = String(e.date_visited ?? "") + "|" + a1(e);
		t.has(r) || (t.add(r), n.push(e));
	}
	return n.sort((e, t) => String(e.date_visited ?? "").localeCompare(String(t.date_visited ?? "")));
}
function c1(e) {
	return e.length <= dm ? e : [e[0], ...e.slice(-7)];
}
function l1(e) {
	return typeof e == "string" ? Date.parse(e) : NaN;
}
function u1(e, t) {
	return e.filter((e) => !(l1(e.date_visited) < t - eh));
}
var d1 = [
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
], e0 = /^(mail|accounts|login|pay|payments|tagassistant)\.|\.android\.gm$/;
function t0(e) {
	let t = typeof e.referrer == "string" ? /^[a-z-]+:\/\/(?:www\.)?([^/:?#]+)/i.exec(e.referrer) : null;
	return t ? t[1].toLowerCase() : "";
}
function n0(e) {
	let t = t0(e);
	if (!t || e0.test(t)) return "";
	let n = d1.filter(([, e]) => e.test(t))[0];
	return n ? n[0] : "";
}
function r0(e) {
	if (typeof e.s != "string" || !e.s) return !1;
	let t = t0(e);
	return !t || n1(t) !== n1(window.location.hostname);
}
function i0(...e) {
	let t = null;
	for (let n of e) {
		let e = n?.last_seen_at;
		typeof e == "string" && (!t || e > t) && (t = e);
	}
	return t;
}
function a0(e, t, n) {
	if (e.length === 0) return [t];
	let r = e[e.length - 1], i = a1(t), a = a1(r);
	if (i && i !== a || r0(t) && t.s !== r.s) return c1([...e, t]);
	if (i || !n) return e;
	let o = n0(t);
	return !o || !a && !r.s && o === n0(r) ? e : c1([...e, t]);
}
function o0(e, t) {
	if (e.length === 0) return {};
	let n = e[0], r = { ...e[e.length - 1] }, i = (e, t) => {
		n[t] !== void 0 && (r[e] = n[t]);
	};
	return i("first_utm_source", "utm_source"), i("first_utm_medium", "utm_medium"), i("first_utm_campaign", "utm_campaign"), i("first_landing_page", "landing_page"), i("first_referrer", "referrer"), i("first_date_visited", "date_visited"), r.touch_count = e.length, r.attribution_history = e, t && (r.last_seen_at = t), r;
}
function s0() {
	if (typeof window < "u" && q && !u_()) try {
		window.sessionStorage && sessionStorage.setItem(im, JSON.stringify(q)), cg(q);
	} catch {}
}
function c0(e) {
	if (typeof window < "u") {
		K = e ?? {}, Y = void 0;
		try {
			let e = window.sessionStorage ? sessionStorage.getItem(im) : null, t = null;
			if (e) {
				let n = JSON.parse(e);
				n && typeof n == "object" && !Array.isArray(n) && (t = n);
			}
			let n = lg(), r = i1(), i = Date.now(), a = l1(i0(t, n)), o = !isNaN(a) && i - a > ih;
			if (q = o0(a0(u1(s1(o1(t), o1(n)), i), r, o), r.date_visited), K.requireConsent) {
				l_();
				let e = n_();
				e === null ? J = !1 : e1(e);
			} else J = !0, s_();
			c_();
		} catch {}
	}
}
function l0(e) {
	let t = e.trim();
	if (!t) return "";
	let n = t.search(/[?#]/);
	return n >= 0 && (t = t.slice(0, n)), t.startsWith("/") || (t = "/" + t), t.length > 1 && t.endsWith("/") && (t = t.slice(0, -1)), t;
}
function u0(e) {
	return l0(e).replace(/\./g, "_");
}
function d0() {
	try {
		if (typeof window > "u" || !window.localStorage) return null;
		let e = window.localStorage.getItem(am);
		if (!e) return null;
		let t = JSON.parse(e), n = Array.isArray(t?.visits) ? t.visits.filter((e) => e && typeof e.page == "string" && typeof e.enteredAt == "number") : [], r = n[0], i = n[n.length - 1];
		if (!r || !i) return null;
		let a = [];
		for (let e of n) {
			let t = l0(e.page);
			t && a.indexOf(t) === -1 && a.push(t);
		}
		let o = n.reduce((e, t) => e + sh(t), 0), s = {};
		for (let e of n) {
			let t = u0(e.page);
			t && (s[t] = (s[t] ?? 0) + sh(e));
		}
		let c = {};
		return Object.entries(s).slice(0, um).forEach(([e, t]) => {
			c[e] = Math.round(t / 1e3);
		}), {
			time_per_page: c,
			visits: n.slice(-50),
			visit_count: n.length,
			session_count: ah(n),
			unique_pages: a.length,
			total_time_seconds: Math.round(o / 1e3),
			pages: a.join(","),
			first_visit_at: new Date(r.enteredAt).toISOString(),
			last_visit_at: new Date(i.enteredAt).toISOString()
		};
	} catch {
		return null;
	}
}
function ev() {
	try {
		if (!X()) return null;
		let e = {};
		if (typeof window < "u" && window.sessionStorage) {
			let t = sessionStorage.getItem(im);
			if (t) {
				let n = JSON.parse(t);
				n && typeof n == "object" && (e = n);
			}
		}
		Object.keys(e).length === 0 && q && (e = { ...q });
		let t = d0();
		K.shareInsightsAcrossSubdomains !== !1 && (t = t_(t, e_())), t && (e.enhanced_insights = t);
		let n = oh();
		return n && (e.device = n), Object.keys(e).length > 0 ? JSON.stringify(e) : null;
	} catch {
		return null;
	}
}
// src/tools/stay-capture.ts
var tv = "ei_stay_params", nv = 432e5, rv = 60, iv = 864e5, av = [
	[
		"from",
		"to",
		"MDY"
	],
	[
		"start",
		"end",
		"DMY"
	],
	[
		"checkin",
		"checkout",
		"DMY"
	],
	[
		"check_in",
		"check_out",
		"DMY"
	],
	[
		"arrival",
		"departure",
		"DMY"
	],
	[
		"fromDate",
		"toDate",
		"DMY"
	],
	[
		"startDate",
		"endDate",
		"DMY"
	]
], ov = !0, Z = null, sv = !1, cv = !1, lv = (e) => e < 10 ? "0" + e : String(e);
function uv(e, t, n) {
	if (e < 2e3 || e > 2100 || t < 1 || t > 12 || n < 1 || n > 31) return null;
	let r = new Date(Date.UTC(e, t - 1, n));
	return r.getUTCMonth() !== t - 1 || r.getUTCDate() !== n ? null : `${e}-${lv(t)}-${lv(n)}`;
}
function dv(e, t) {
	let n = e.trim(), r = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:T.*)?$/.exec(n);
	if (r) {
		let e = uv(+r[1], +r[2], +r[3]);
		return e ? [e] : [];
	}
	if (!(r = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(n))) return [];
	let i = +r[1], a = +r[2], o = +r[3];
	if (n.charAt(r[1].length) === ".") {
		let e = uv(o, a, i);
		return e ? [e] : [];
	}
	let s = uv(o, a, i), c = uv(o, i, a), l = [], u = t === "DMY" ? [s, c] : [c, s];
	for (let e of u) e && l.indexOf(e) === -1 && l.push(e);
	return l;
}
function ey(e, t) {
	let [n, r, i] = e.split("-").map(Number), [a, o, s] = t.split("-").map(Number);
	return Math.round((Date.UTC(a, o - 1, s) - Date.UTC(n, r - 1, i)) / iv);
}
var ty = (e, t) => {
	let n = ey(e, t);
	return n >= 1 && n <= rv;
}, ny = (e) => {
	if (e == null) return;
	let t = Number(e.trim());
	return Number.isInteger(t) && t >= 0 && t <= 99 ? t : void 0;
};
function ry(e) {
	let t;
	try {
		t = new URL(e);
	} catch {
		return null;
	}
	let n = t.searchParams, r = [];
	for (let [e, t, i] of av) {
		let a = n.get(e), o = n.get(t);
		if (!a || !o) continue;
		let s = dv(a, i), c = dv(o, i), l = [];
		for (let e of s) for (let t of c) ty(e, t) && l.push({
			checkin: e,
			checkout: t
		});
		l.length > 0 && r.push(l);
	}
	if (r.length === 0) return null;
	let i = null;
	if (r.length > 1) {
		e: for (let e of r) for (let t of e) if (r.some((n) => n !== e && n.some((e) => e.checkin === t.checkin && e.checkout === t.checkout))) {
			i = t;
			break e;
		}
	}
	i ||= r[0][0];
	let a = {
		checkin: i.checkin,
		checkout: i.checkout,
		captured_at: (/* @__PURE__ */ new Date()).toISOString(),
		url: t.origin + t.pathname
	}, o = ny(n.get("adults")), s = ny(n.get("children")), c = ny(n.get("guests"));
	return o === void 0 ? c !== void 0 && (a.adults = c) : a.adults = o, s !== void 0 && (a.children = s), a;
}
var iy = (e, t = Date.now()) => {
	let n = Date.parse(e.captured_at);
	return Number.isFinite(n) && t - n >= 0 && t - n <= 6048e5;
};
function ay() {
	try {
		if (typeof window > "u" || !window.localStorage) return null;
		let e = window.localStorage.getItem(tv);
		if (!e) return null;
		let t = JSON.parse(e);
		if (!t || typeof t != "object" || typeof t.checkin != "string" || typeof t.checkout != "string" || typeof t.captured_at != "string") return null;
		let n = t;
		return !iy(n) || !ty(n.checkin, n.checkout) ? (window.localStorage.removeItem(tv), null) : n;
	} catch {
		return null;
	}
}
function oy() {
	if (typeof window < "u" && Z && X()) try {
		window.localStorage?.setItem(tv, JSON.stringify(Z));
	} catch {}
}
function sy() {
	try {
		typeof window < "u" && window.localStorage && window.localStorage.removeItem(tv);
	} catch {}
}
function cy() {
	if (!ov || typeof window > "u") return null;
	try {
		let e = ry(window.location.href);
		return e && (Z = e, oy()), e;
	} catch {
		return null;
	}
}
function ly(e) {
	if ((ov = e?.enabled !== !1) && typeof window < "u") {
		if (cy(), !cv) {
			cv = !0;
			try {
				window.addEventListener("popstate", () => {
					cy();
				});
			} catch {}
		}
		sv || (sv = !0, d_((e) => {
			e ? oy() : sy();
		}));
	}
}
function uy() {
	if (!ov) return null;
	let e = cy();
	if (e) return e;
	if (Z && iy(Z)) return Z;
	let t = ay();
	return t && (Z = t), t;
}
function dy() {
	Z = null, sy();
}
function e2(e, t, n = nv) {
	if (!t || !Array.isArray(e) || e.length === 0) return e;
	let r = Date.parse(t.captured_at);
	if (!Number.isFinite(r) || Date.now() - r > n) return e;
	let i = !1, a = ey(t.checkin, t.checkout), o = e.map((e) => !e || typeof e != "object" || e.startDate || e.endDate || String(e.type ?? "").toLowerCase() === "addon" ? e : (i = !0, {
		...e,
		startDate: t.checkin,
		endDate: t.checkout,
		nights: a,
		ei_stay_source: "url"
	}));
	return i ? o : e;
}
// src/tools/abandoned-cart.ts
var t2 = !1, n2 = "[data-testid=\"checkout_responsible_for_booking_section\"]", r2 = "/gw/itinerary/v1/createReservation", i2 = "ei_synxis_resv_", a2 = /* @__PURE__ */ new Map(), o2 = !1, s2 = class e {
	options;
	supabaseService;
	inputDetector;
	productDetector;
	totalExtractor;
	campaign;
	totalAverage = 0;
	_sessionId;
	isInitialized = !1;
	previousContent = {};
	previousProducts = [];
	previousTotal = 0;
	debounceTimer;
	pendingContentUpdate;
	isSubmitting = !1;
	autofieldSection;
	autofieldWrappers = [];
	autofieldObserver;
	hasTrackedAutofieldsShown = !1;
	hasTrackedAutofieldsHidden = !1;
	constructor(e) {
		this.options = e, this.supabaseService = new W(e.supabaseUrl, e.supabaseAnonKey);
	}
	async initialize() {
		if (this.isInitialized) return !0;
		try {
			if (this.loadSessionIdFromStorage(), this.options.config?.completedCheckout && this._sessionId) return await this.handleCompletedCheckout(), !0;
			let e = await this.supabaseService.getCheckoutCampaign(this.options.checkoutCampaignId);
			if (this.totalAverage = e?.average_checkout_value ? e.average_checkout_value : 0, !e) return console.error("Failed to fetch checkout campaign data"), !1;
			if (this.campaign = e, e.type === "synxis" && this.installSynxisReservationCapture(), this.inputDetector = new p(e.input_mapping), e.type !== "bookvisit" && e.type !== "synxis" && e.type !== "elinapms" && (this.productDetector = new ee(e.product_mapping), this.totalExtractor = new te(e.total_selector)), this.inputDetector.setOnContentUpdate(this.debouncedHandleContentUpdate.bind(this)), this._sessionId && this.inputDetector.setSessionId(this._sessionId), e.type === "bookvisit" && e.config?.bookvisit?.autofields === !0 && !t2) {
				t2 = !0;
				try {
					this.injectBookVisitAutofields(e.input_mapping);
				} catch (e) {
					console.error("Failed to inject BookVisit autofields:", e);
				}
			}
			return this.checkAndFillPaymentPageFields(), this.inputDetector.startListening(), this.setupUrlChangeListener(), this.isInitialized = !0, !0;
		} catch (e) {
			return console.error("Failed to initialize abandoned cart tool:", e), !1;
		}
	}
	debouncedHandleContentUpdate(e, t) {
		this.pendingContentUpdate = {
			content: e,
			sessionId: t
		}, this.debounceTimer && clearTimeout(this.debounceTimer), this.debounceTimer = setTimeout(() => {
			if (this.pendingContentUpdate) {
				let e = this.pendingContentUpdate;
				this.pendingContentUpdate = void 0, this.handleContentUpdate(e.content, e.sessionId);
			}
		}, 300);
	}
	async handleContentUpdate(t, n) {
		if (this.isSubmitting) this.pendingContentUpdate = {
			content: t,
			sessionId: n
		}, this.debounceTimer && clearTimeout(this.debounceTimer), this.debounceTimer = setTimeout(() => {
			if (this.pendingContentUpdate) {
				let e = this.pendingContentUpdate;
				this.pendingContentUpdate = void 0, this.handleContentUpdate(e.content, e.sessionId);
			}
		}, 100);
		else {
			this.isSubmitting = !0;
			try {
				let r = [], i = this.totalAverage;
				if (this.campaign?.type === "bookvisit") {
					let e = await this.withBasketTimeout(this.fetchBookVisitBasket());
					e && (r = e.products, i = e.total);
				} else if (this.campaign?.type === "synxis") {
					let e = await this.withBasketTimeout(this.fetchSynxisBasket());
					e && (r = e.products, i = e.total);
				} else if (this.campaign?.type === "elinapms") {
					let e = await this.fetchElinapmsBasket();
					e && (r = e.products, i = e.total);
				} else r = this.productDetector?.detectProducts() || [], i = this.totalExtractor?.extractTotal() || this.totalAverage;
				let a = this.options.features?.stayCapture === !1 ? null : uy();
				if (r = e2(r, a), !this.hasContentChanged(t, r, i)) return;
				let o = typeof window < "u" ? window.location.href : "", s = this._sessionId || n, c = this.withStay(ev(), a), l = { ...t }, u = {
					organization_id: this.options.organizationId,
					checkout_campaign_id: this.options.checkoutCampaignId,
					content: l,
					products: r,
					url: o,
					total: i,
					id: s,
					...c ? { analytics: c } : {},
					...this.campaign?.type === "synxis" && this._synxisSessionIds ? { metadata: this._synxisSessionIds } : {},
					...this.campaign?.type === "elinapms" && this._elinapmsSessionIds ? { metadata: this._elinapmsSessionIds } : {},
					...this.campaign?.type === "bookvisit" && this._bookvisitSessionIds ? { metadata: this._bookvisitSessionIds } : {}
				}, d = await this.supabaseService.submitCartSession(u);
				d && d.id ? (this._sessionId = d.id, this.inputDetector?.setSessionId(d.id), e.saveSessionIdToStorage(d.id), this.previousContent = l, this.previousProducts = [...r], this.previousTotal = i) : console.error("Failed to submit cart session");
			} catch (e) {
				console.error("Error handling content update:", e);
			} finally {
				this.isSubmitting = !1;
			}
		}
	}
	withStay(e, t) {
		if (!e || !t) return e;
		try {
			let n = JSON.parse(e);
			return !n || typeof n != "object" ? e : (n.ei_stay = t, JSON.stringify(n));
		} catch {
			return e;
		}
	}
	async withBasketTimeout(t) {
		let n, r = new Promise((t) => {
			n = setTimeout(() => {
				console.warn("Basket fetch timed out, continuing without it"), t(null);
			}, e.BASKET_FETCH_TIMEOUT_MS);
		});
		try {
			return await Promise.race([t, r]);
		} finally {
			n && clearTimeout(n);
		}
	}
	static BASKET_FETCH_TIMEOUT_MS = 8e3;
	hasContentChanged(e, t, n) {
		if (Object.keys(this.previousContent).length === 0 && this.previousProducts.length === 0 && this.previousTotal === 0) return !0;
		let r = JSON.stringify(e) !== JSON.stringify(this.previousContent), i = JSON.stringify(t) !== JSON.stringify(this.previousProducts), a = n !== this.previousTotal;
		return r || i || a;
	}
	destroy() {
		this.debounceTimer &&= (clearTimeout(this.debounceTimer), void 0), this._urlCheckInterval &&= (clearInterval(this._urlCheckInterval), void 0), this.stopSyncingAutofields(), this.autofieldSection && (this.autofieldSection.remove(), this.autofieldSection = void 0, t2 = !1), this._iframeObserver &&= (this._iframeObserver.disconnect(), void 0), this.pendingContentUpdate &&= (this.handleContentUpdate(this.pendingContentUpdate.content, this.pendingContentUpdate.sessionId), void 0), this.inputDetector && this.inputDetector.stopListening(), this.isInitialized = !1, this._sessionId = void 0, this.isSubmitting = !1, this.clearSessionIdFromStorage();
	}
	getContent() {
		return this.inputDetector?.getContent() || {};
	}
	hasEmailOrPhone() {
		return this.inputDetector?.hasEmailOrPhoneNumber() || !1;
	}
	getSessionId() {
		return this._sessionId;
	}
	resetChangeTracking() {
		this.previousContent = {}, this.previousProducts = [], this.previousTotal = 0;
	}
	loadSessionIdFromStorage() {
		if (typeof window < "u" && window.localStorage) try {
			let e = localStorage.getItem("ei_session_id");
			e && (this._sessionId = e);
		} catch (e) {
			console.warn("Failed to load session ID from localStorage:", e);
		}
	}
	static saveSessionIdToStorage(e) {
		if (typeof window < "u" && window.localStorage) try {
			localStorage.setItem("ei_session_id", e);
		} catch (e) {
			console.warn("Failed to save session ID to localStorage:", e);
		}
	}
	clearSessionIdFromStorage() {
		if (typeof window < "u" && window.localStorage) try {
			localStorage.removeItem("ei_session_id");
		} catch (e) {
			console.warn("Failed to clear session ID from localStorage:", e);
		}
	}
	async handleCompletedCheckout() {
		if (this._sessionId) try {
			await this.supabaseService.deleteCartSession(this._sessionId) || console.warn("Failed to delete completed checkout session from database");
		} catch (e) {
			console.error("Error deleting completed checkout session:", e);
		} finally {
			this.clearSessionIdFromStorage(), this._sessionId = void 0, dy();
		}
	}
	async fetchBookVisitBasket() {
		if (!this.campaign || this.campaign.type !== "bookvisit") return null;
		let e = this.campaign.config?.bookvisit?.channel_id;
		if (!e) return console.error("BookVisit channel_id not found in campaign config"), null;
		try {
			let t = await new nm(e).getBasket();
			if (!t) return null;
			let n = this.getBookVisitSessionIds(t);
			return n && (this._bookvisitSessionIds = n), this.extractBookVisitProductsAndTotal(t);
		} catch (e) {
			return console.error("Error fetching BookVisit basket:", e), null;
		}
	}
	getBookVisitSessionIds(e) {
		try {
			let t = (e) => typeof e == "string" && e.trim() ? e.trim() : typeof e == "number" && isFinite(e) ? String(e) : null, n = e?.booking ?? {}, r = n?.bookingData ?? {}, i = t(n?.basketId) ?? t(n?.id) ?? t(r?.basketId) ?? t(e?.basketId) ?? t(e?.id), a = t(r?.bookingNumber) ?? t(r?.bookingCode) ?? t(r?.reservationNumber) ?? t(n?.bookingNumber) ?? t(n?.bookingCode), o = t(r?.customer?.countryCode) ?? t(r?.customer?.country) ?? t(r?.guest?.countryCode) ?? t(n?.customer?.countryCode), s = null, c = null;
			if (typeof window < "u") {
				let e = new URLSearchParams(window.location.search);
				if (s = e.get("sbe_rc") ?? e.get("sbeRc")) try {
					c = atob(s);
				} catch {
					c = null;
				}
			}
			return !i && !a && !s ? null : {
				shoppingCartId: i,
				sbeRc: s,
				sbeRcDecoded: c,
				bookingReference: a,
				guestCountry: o
			};
		} catch {
			return null;
		}
	}
	extractBookVisitProductsAndTotal(e) {
		let t = [], n = 0;
		try {
			let r = e?.booking?.bookingData;
			if (!r) return {
				products: t,
				total: n
			};
			n = r.totalPrice || 0;
			let i = typeof r.customer?.countryCode == "string" ? r.customer.countryCode : typeof r.customer?.country == "string" ? r.customer.country : void 0, a = r.rooms || [], o = r.roomDescriptions || [], s = r.addOnDescriptions || [];
			a.forEach((e) => {
				let n = o.find((t) => t.id === e.roomId), a = e.totalPrice || 0, c = n?.images?.[0]?.uri, l = n?.images?.map((e) => e.uri), u = {
					id: e.roomId,
					name: n?.name || "Room",
					price: a,
					quantity: 1,
					type: "room",
					startDate: e.startDate,
					endDate: e.endDate,
					roomConfig: e.roomConfig,
					image: c,
					images: l,
					...i ? { guestCountry: i } : {}
				};
				if (e.priceInfo && e.priceInfo.length > 0) {
					let t = e.priceInfo[0].ratePlanId;
					t && (u.ratePlanId = t);
					let n = r.ratePlanDescriptions?.find((e) => e.id === t);
					n && (u.ratePlan = n.name);
				}
				t.push(u), (e.mandatoryAddOns || []).forEach((n) => {
					let r = n.totalPrice || 0;
					if (r > 0) {
						let i = s.find((e) => e.id === n.addOnId);
						t.push({
							id: n.addOnId,
							name: i?.name || "Add-on",
							price: r,
							quantity: n.numberOfUnits || 1,
							type: "addon",
							roomId: e.roomId,
							date: n.date
						});
					}
				});
			}), (r.optionalAddOns || []).forEach((e) => {
				let n = e.totalPrice || 0;
				if (n > 0) {
					let r = s.find((t) => t.id === e.addOnId);
					t.push({
						id: e.addOnId,
						name: r?.name || "Add-on",
						price: n,
						quantity: e.numberOfUnits || 1,
						type: "addon",
						roomId: e.roomId,
						date: e.date
					});
				}
			});
		} catch (e) {
			console.error("Error extracting BookVisit products and total:", e);
		}
		return {
			products: t,
			total: n
		};
	}
	injectBookVisitAutofields(e) {
		if (typeof document > "u") return;
		let t = this.getFieldsToInclude(e);
		if (t.length === 0) return;
		let n = document.createElement("template");
		n.innerHTML = this.createBookVisitFormSection(t), this.autofieldSection = n.content.querySelector("[data-ei-autofields]"), this.autofieldWrappers = Array.from(this.autofieldSection.querySelectorAll("[data-ei-autofield]")), typeof MutationObserver < "u" && (this.autofieldObserver = new MutationObserver(() => this.syncAutofields()), this.autofieldObserver.observe(document.body, {
			childList: !0,
			subtree: !0
		})), this.syncAutofields();
	}
	stopSyncingAutofields() {
		this.autofieldObserver?.disconnect(), this.autofieldObserver = void 0;
	}
	syncAutofields() {
		let e = this.autofieldSection;
		if (!e) return;
		if (!this.isBookVisitCheckoutPage()) {
			e.parentElement && e.remove();
			return;
		}
		let t = document.getElementById("main_content_container");
		if (!t) return;
		let n = !1, r = e.querySelector("[data-ei-autofield-grid]"), i = null;
		for (let e of this.autofieldWrappers) {
			let t = !this.nativeAutofieldExists(e.dataset.eiAutofield ?? "");
			t && e.parentElement !== r ? (r.insertBefore(e, i ? i.nextSibling : r.firstChild), n = !0) : !t && e.parentElement === r && (e.remove(), n = !0), t && (i = e);
		}
		i && e.parentElement !== t ? (t.insertAdjacentElement("afterbegin", e), n = !0, this.hasTrackedAutofieldsShown || (this.hasTrackedAutofieldsShown = !0, this.pushAutofieldsEvent("ei_autofields_shown"))) : !i && e.parentElement && (e.remove(), n = !0, this.hasTrackedAutofieldsHidden || (this.hasTrackedAutofieldsHidden = !0, this.pushAutofieldsEvent("ei_autofields_hidden"))), n && this.setupAutofieldListenersWithRetry();
	}
	pushAutofieldsEvent(e) {
		try {
			let t = this.autofieldWrappers.filter((e) => e.isConnected).map((e) => e.dataset.eiAutofield).join(","), n = window;
			n.dataLayer = n.dataLayer || [], n.dataLayer.push({
				event: e,
				...t ? { ei_autofields: t } : {}
			});
		} catch (e) {
			console.warn("Failed to push autofields event to dataLayer:", e);
		}
	}
	isBookVisitCheckoutPage() {
		return /\/checkout\/?$/.test(window.location.pathname);
	}
	static AUTOFIELD_SELECTORS = {
		firstName: `#customer-firstName, ${n2} input[name="firstName"]`,
		lastName: `#customer-lastName, ${n2} input[name="lastName"]`,
		email: `#customer-emailAddress, ${n2} input[name="emailAddress"]`,
		phoneNumber: `#customer-phoneNumber, ${n2} input[name="phoneNumber"]`
	};
	nativeAutofieldExists(t) {
		let n = e.AUTOFIELD_SELECTORS[t];
		return !n || typeof document > "u" ? !1 : Array.from(document.querySelectorAll(n)).some((e) => !e.closest("[data-ei-autofields]"));
	}
	getFieldsToInclude(e) {
		let t = [], n = e?.field_mappings || {}, r = e?.inputs || [];
		return (this.hasFieldMapping(n, ["first_name"]) || this.hasInputSelector(r, [
			"firstName",
			"firstname",
			"first_name",
			"given-name"
		])) && t.push("firstName"), (this.hasFieldMapping(n, ["last_name"]) || this.hasInputSelector(r, [
			"lastName",
			"lastname",
			"last_name",
			"family-name"
		])) && t.push("lastName"), (this.hasFieldMapping(n, ["email"]) || this.hasInputSelector(r, [
			"email",
			"emailAddress",
			"email_address",
			"e-mail"
		])) && t.push("email"), (this.hasFieldMapping(n, ["phone_number"]) || this.hasInputSelector(r, [
			"phoneNumber",
			"phonenumber",
			"phone_number",
			"phone",
			"tel",
			"telephone"
		])) && t.push("phoneNumber"), t.length === 0 ? [
			"firstName",
			"lastName",
			"email",
			"phoneNumber"
		] : t;
	}
	hasFieldMapping(e, t) {
		for (let n of Object.values(e)) {
			let e = n.toLowerCase();
			for (let n of t) if (e === n.toLowerCase()) return !0;
		}
		return !1;
	}
	hasInputSelector(e, t) {
		for (let n of e) {
			let e = n.toLowerCase();
			for (let n of t) {
				let t = n.toLowerCase();
				if (e.includes(t)) return !0;
			}
		}
		return !1;
	}
	getLocalizedText(e) {
		let t = rm.getUserLocale(), n = {
			email: {
				en: "Email",
				nb: "E-post",
				nn: "E-post",
				no: "E-post",
				sv: "E-post",
				da: "E-mail",
				de: "E-Mail",
				fr: "E-mail",
				es: "Correo electrónico",
				it: "E-mail",
				nl: "E-mail",
				pl: "E-mail"
			},
			phoneNumber: {
				en: "Phone number",
				nb: "Telefonnummer",
				nn: "Telefonnummer",
				no: "Telefonnummer",
				sv: "Telefonnummer",
				da: "Telefonnummer",
				de: "Telefonnummer",
				fr: "Numéro de téléphone",
				es: "Número de teléfono",
				it: "Numero di telefono",
				nl: "Telefoonnummer",
				pl: "Numer telefonu"
			}
		};
		return n[e][t] || n[e].en || e;
	}
	createBookVisitFormSection(e) {
		let t = e.includes("firstName"), n = e.includes("lastName"), r = e.includes("email"), i = e.includes("phoneNumber"), a = this.getLocalizedText("email"), o = this.getLocalizedText("phoneNumber"), s = "bv:box-border bv:flex bv:h-[40px] bv:w-full bv:pl-[14px] bv:rounded-bv_inputRoundedCorners bv:border-solid bv:bv_inputBorder bv:disabled:cursor-not-allowed bv:disabled:opacity-50 bv:font-bv_bodyFontFamily bv:text-bv_bodyFontSize bv:placeholder:text-bv_inputColor/70 bv:focus:outline-hidden! bv:focus:ring-2 bv:bg-bv_inputBackground bv:text-bv_inputColor", c = "<div data-ei-autofield-grid class=\"bv:m-0 bv:grid bv:gap-[10px] bv:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] bv:mt-[20px] bv:bv_small:grid-cols-1\">";
		return t && (c += `
                <div data-ei-autofield="firstName" style="display: contents;">
                <label for="customer-firstName" class="bv:sr-only">Fornavn</label>
                <div class="bv:relative bv:w-full">
                    <input id="customer-firstName" autocomplete="given-name" class="${s}" data-testid="customer_info_form_firstname" placeholder="Fornavn *" name="firstName">
                </div>
                </div>
            `), n && (c += `
                <div data-ei-autofield="lastName" style="display: contents;">
                <label for="customer-lastName" class="bv:sr-only">Etternavn</label>
                <div class="bv:relative bv:w-full">
                    <input id="customer-lastName" autocomplete="family-name" class="${s}" data-testid="customer_info_form_lastname" placeholder="Etternavn *" name="lastName">
                </div>
                </div>
            `), r && (c += `
                <div data-ei-autofield="email" style="display: contents;">
                <label for="customer-emailAddress" class="bv:sr-only">${a}</label>
                <div class="bv:relative bv:w-full">
                    <input id="customer-emailAddress" autocomplete="email" class="${s}" data-testid="customer_info_form_email" placeholder="${a} *" type="email" name="emailAddress">
                </div>
                </div>
            `), i && (c += `
                <div data-ei-autofield="phoneNumber" style="display: contents;">
                <div class="bv:relative" data-testid="customer_info_form_phone_number">
                    <div class="bv:flex bv:flex-col bv:justify-start">
                        <div class="bv:flex bv:flex-row bv:flex-nowrap bv:items-center bv:justify-start bv:gap-[8px]">
                            <div class="bv:relative bv:m-0 bv:min-w-[80px] bv:max-w-[80px] bv:p-0">
                                <label for="customer-phoneCountryCode" class="bv:sr-only">${o}</label>
                                <span class="bv:absolute bv:left-[6px] bv:top-1/2 bv:z-2 bv:block bv:w-auto bv:-translate-y-1/2 bv:border-2 bv:border-solid bv:border-transparent bv:text-bv_inputColor bv:opacity-70 bv:shadow-none">
                                    <svg data-prefix="far" data-icon="plus" class="svg-inline--fa fa-plus " role="img" viewBox="0 0 448 512" aria-hidden="true">
                                        <path fill="currentColor" d="M248 56c0-13.3-10.7-24-24-24s-24 10.7-24 24l0 176-176 0c-13.3 0-24 10.7-24 24s10.7 24 24 24l176 0 0 176c0 13.3 10.7 24 24 24s24-10.7 24-24l0-176 176 0c13.3 0 24-10.7 24-24s-10.7-24-24-24l-176 0 0-176z"></path>
                                    </svg>
                                </span>
                                <div class="bv:relative bv:w-full">
                                    <input id="customer-phoneCountryCode" inputmode="numeric" aria-label="${o} - country code" pattern="[0-9]*" autocomplete="tel-country-code" class="bv:box-border bv:flex bv:h-[40px] bv:w-full bv:rounded-bv_inputRoundedCorners bv:border-solid bv:bv_inputBorder bv:disabled:cursor-not-allowed bv:disabled:opacity-50 bv:font-bv_bodyFontFamily bv:text-bv_bodyFontSize bv:placeholder:text-bv_inputColor/70 bv:focus:outline-hidden! bv:focus:ring-2 bv:bg-bv_inputBackground bv:text-bv_inputColor bv:min-w-[80px] bv:max-w-[80px] bv:pl-[26px]" data-testid="checkout_phonecountrycode" placeholder="" type="tel" name="phoneCountryCode">
                                </div>
                            </div>
                            <label for="customer-phoneNumber" class="bv:sr-only">${o}</label>
                            <div class="bv:relative bv:w-full">
                                <input id="customer-phoneNumber" inputmode="tel" pattern="[0-9]*" autocomplete="tel-national" class="${s}" data-testid="checkout_phonenumber" placeholder="${o} *" type="tel" name="phoneNumber">
                            </div>
                        </div>
                    </div>
                </div>
                </div>
            `), c += "</div>", `
            <div data-ei-autofields data-testid="checkout_responsible_for_booking_section" class="bv:mx-0 bv:px-0 bv:pt-0 bv:pb-[40px] bv:w-full" aria-label="Ansvarlig for bestilling" role="group" style="scroll-margin-top: 20px;">
                <div class="bv:mb-[15px] bv:flex bv:items-center bv:justify-between bv:gap-[15px]">
                    <div data-orientation="horizontal" role="none" class="bv:bg-bv_dividerBorderColor bv:h-bv_dividerBorderWidth bv:w-full bv:flex-1"></div>
                    <p class="bv:bv_text bv:font-bv_bodyBoldFontWeight bv:opacity-bv_bodyMutedOpacity bv:text-bv_bodyFontSize bv:font-bv_bodyFontFamily" role="group" tabindex="-1">Ansvarlig for bestilling</p>
                    <div data-orientation="horizontal" role="none" class="bv:bg-bv_dividerBorderColor bv:h-bv_dividerBorderWidth bv:w-full bv:flex-1"></div>
                </div>
                <div class="bv:rounded-bv_cardBorderRadius bv:border-bv_cardBorderWidth bv:border-bv_cardBorderColor bv:bg-bv_cardBackground bv:text-bv_cardColor bv:shadow-bv_cardBoxShadow bv_card bv:relative bv:border-solid bv:select-none [&_.bv_card]:bv:shadow-none [&_.bv_card]:bv:bg-bv_cardInnerBackground bv:p-[25px] bv:bv_small:p-[20px]" data-testid="customer_info_section">
                    ${c}
                </div>
            </div>
        `;
	}
	async fetchSynxisBasket() {
		if (!this.campaign || this.campaign.type !== "synxis") return null;
		let e = this.getSynxisSessionIds();
		e && (this._synxisSessionIds = e);
		let t = await this.fetchSynxisCartApi();
		if (t) return t;
		try {
			let e = this.getSynxisDataLayer();
			if (e && e.length > 0) return this.extractSynxisProductsFromDataLayer(e);
		} catch (e) {
			console.error("SynXis: dataLayer fallback failed:", e);
		}
		return null;
	}
	async fetchSynxisCartApi() {
		let e = this.getCookie("shoppingCartId");
		if (!e) return console.warn("SynXis: No shoppingCartId cookie found"), null;
		try {
			let t = await fetch(`/gw/v1/cart/${e}?businesscontext=BE`, {
				credentials: "include",
				headers: {
					"Content-Type": "application/json",
					Accept: "application/json"
				}
			});
			if (!t.ok) return console.error(`SynXis cart API error: ${t.status} ${t.statusText}`), null;
			let n = await t.json();
			return this.extractSynxisCartApiData(n);
		} catch (e) {
			return console.error("SynXis: Error fetching cart API:", e), null;
		}
	}
	extractSynxisCartApiData(e) {
		let t = [], n = 0, r = [], i = this.getSynxisActualTotal(), a = this._synxisSessionIds;
		try {
			let o = e?.ShoppingCart || [], s = [];
			for (let e of o) {
				let t = e?.UpdatedData?.itinerary?.reservations || [];
				for (let n of t) s.push({
					resv: n,
					itineraryNumber: e?.Itemid || ""
				});
			}
			let c = s;
			if (a?.sbeRcDecoded) {
				let e = s.filter(({ resv: e }) => e.id === a.sbeRcDecoded);
				e.length > 0 && (c = e);
			}
			c === s && s.length > 1 && (c = [...s].sort((e, t) => t.itineraryNumber.localeCompare(e.itineraryNumber)).slice(0, 1));
			for (let { resv: e } of c) {
				let a = e.extrasFromShopping || {}, o = e.stayCriteria || {}, s = e.guestCriteria || {}, c = a.prices || {}, l = this.getCapturedSynxisReservation(e.id);
				e.id && r.push(String(e.id));
				let u = c?.Total?.Price?.Total?.AmountWithTaxesFees || c?.Total?.Price?.Total?.Amount || c?.Total?.Price?.Amount || 0, d = (c?.Daily || []).map((e) => ({
					date: e.Date,
					amount: e.Price?.Total?.Amount || e.Price?.Amount || 0,
					amountWithTax: e.Price?.Total?.AmountWithTaxesFees || 0,
					tax: e.Price?.Tax?.Amount || 0,
					fees: e.Price?.Fees?.Amount || 0,
					currency: e.Price?.CurrencyCode,
					inventory: e.AvailableInventory
				})), f = {
					id: e.id,
					confirmationNumber: e.confirmationNumber,
					itineraryNumber: e.itineraryNumber,
					name: a.displayname || "Room",
					roomCode: o.roomCode,
					rateCode: o.rateCode,
					price: u,
					actualTotal: i,
					discountedTotal: l?.total ?? null,
					originalTotal: l?.originalTotal ?? null,
					dailyRate: a.amount || a.amountWithTaxesFees,
					currency: a.currencyCode,
					dailyPrices: d,
					taxes: c?.Total?.Price?.Tax?.Amount || 0,
					fees: c?.Total?.Price?.Fees?.Amount || 0,
					startDate: o.startDate?.split("T")[0],
					endDate: o.endDate?.split("T")[0],
					nights: d.length || null,
					adults: s.numAdults || 1,
					children: s.numChildren || 0,
					hotelId: String(e.hotelId),
					chainId: String(e.chainId),
					bedDescription: a.bedDescription,
					bedType: a.bedType,
					bedQuantity: a.bedQuantity,
					maxRoomSize: a.maxRoomSize,
					minRoomSize: a.minRoomSize,
					guestLimit: a.guestLimit,
					inventory: a.inventory,
					bookingPolicyCode: a.bookingPolicyCode,
					cancelPolicyCode: a.cancelPolicyCode,
					status: e.status,
					type: "room",
					quantity: 1,
					addons: e.addOns || [],
					image: a.coverImage || a.imageUrls?.[0]?.Path || null
				};
				t.push(f), n += u;
			}
		} catch (e) {
			console.error("SynXis: Error extracting cart API data:", e);
		}
		let o = r.map((e) => this.getCapturedSynxisReservation(e)?.total ?? null);
		return n = o.length > 0 && o.every((e) => e !== null && e > 0) ? o.reduce((e, t) => e + t, 0) : this.selectSynxisTotal(n, i), {
			products: t,
			total: n
		};
	}
	selectSynxisTotal(e, t) {
		let n = t !== null && t > 0 ? t : null;
		if (e > 0) {
			if (n !== null) {
				if (n <= e && n > e * .5) return n;
				console.warn(`SynXis: Ignoring DOM total ${n}, API total is ${e}`);
			}
			return e;
		}
		return n === null ? this.totalAverage || 0 : n;
	}
	installSynxisReservationCapture() {
		if (!(o2 || typeof window > "u")) {
			o2 = !0;
			try {
				if (typeof window.fetch == "function") {
					let e = window.fetch;
					window.fetch = (t, n) => {
						let r = e.call(window, t, n);
						try {
							let e = typeof t == "string" ? t : t instanceof URL ? t.href : t?.url;
							this.isSynxisCreateReservationUrl(e) && r.then((e) => this.readSynxisReservationResponse(e), () => {});
						} catch {}
						return r;
					};
				}
			} catch (e) {
				console.warn("SynXis: Could not wrap fetch:", e);
			}
			try {
				let e = typeof XMLHttpRequest < "u" ? XMLHttpRequest.prototype : null;
				if (e) {
					let t = e.open, n = e.send, r = this;
					e.open = function(...e) {
						try {
							this.__eiSynxisUrl = String(e[1] ?? "");
						} catch {}
						return t.apply(this, e);
					}, e.send = function(...e) {
						try {
							r.isSynxisCreateReservationUrl(this.__eiSynxisUrl) && this.addEventListener("loadend", () => {
								try {
									let e = this.responseType === "" || this.responseType === "text" ? JSON.parse(this.responseText) : this.response;
									r.captureSynxisReservationResponse(e);
								} catch {}
							});
						} catch {}
						return n.apply(this, e);
					};
				}
			} catch (e) {
				console.warn("SynXis: Could not wrap XMLHttpRequest:", e);
			}
		}
	}
	isSynxisCreateReservationUrl(e) {
		return typeof e == "string" && e.toLowerCase().includes(r2.toLowerCase());
	}
	readSynxisReservationResponse(e) {
		try {
			if (!e || !e.ok) return;
			e.clone().json().then((e) => this.captureSynxisReservationResponse(e), () => {});
		} catch {}
	}
	captureSynxisReservationResponse(e) {
		try {
			let t = this.findSynxisReservationNode(e);
			if (!t) return null;
			let n = t.node, r = n.Prices?.Total?.Total ?? n.prices?.Total?.Total ?? {}, i = n.Id ?? n.id, a = Number(r.AmountWithTaxesFees ?? r.Amount);
			if (!i || !Number.isFinite(a) || a <= 0) return null;
			let o = Number(r.OriginalAmount), s = {
				id: String(i),
				total: a,
				originalTotal: r.OriginalAmount != null && Number.isFinite(o) ? o : null,
				currency: n.CurrencyCode ?? n.currencyCode ?? n.Prices?.Total?.CurrencyCode ?? r.CurrencyCode ?? null,
				hasDiscount: n.hasDiscount ?? n.HasDiscount,
				promotionDiscount: n.promotionDiscount ?? n.PromotionDiscount ?? null
			};
			return a2.set(s.id, s), this.saveToSessionStorage(i2 + s.id, JSON.stringify(s)), s;
		} catch (e) {
			return console.warn("SynXis: Could not read createReservation response:", e), null;
		}
	}
	findSynxisReservationNode(e, t = "", n = 0) {
		if (!e || typeof e != "object" || n > 4) return null;
		let r = e.Prices?.Total?.Total ?? e.prices?.Total?.Total;
		if (r && typeof r == "object" && (e.Id ?? e.id)) return {
			node: e,
			path: t
		};
		let i = Array.isArray(e) ? e.map((e, t) => [String(t), e]) : Object.entries(e);
		for (let [e, r] of i) {
			if (!r || typeof r != "object") continue;
			let i = this.findSynxisReservationNode(r, t ? `${t}.${e}` : e, n + 1);
			if (i) return i;
		}
		return null;
	}
	getCapturedSynxisReservation(e) {
		if (!e) return null;
		let t = String(e), n = a2.get(t);
		if (n) return n;
		let r = this.getFromSessionStorage(i2 + t);
		if (!r) return null;
		try {
			let e = JSON.parse(r);
			if (e && typeof e.total == "number") return a2.set(t, e), e;
		} catch {}
		return null;
	}
	getSynxisActualTotal() {
		if (typeof document > "u") return null;
		let e = document.querySelector(".price-summary_price span");
		return e?.textContent ? this.parseSynxisPrice(e.textContent) : null;
	}
	parseSynxisPrice(e) {
		return this.parseLocalizedNumber(e);
	}
	parseLocalizedNumber(e) {
		if (e == null) return null;
		let t = String(e).replace(/[^\d,.-]/g, "");
		if (!t) return null;
		let n = t.lastIndexOf("."), r = t.lastIndexOf(","), i;
		if (n !== -1 && r !== -1) i = n > r ? t.replace(/,/g, "") : t.replace(/\./g, "").replace(",", ".");
		else if (n === -1 && r === -1) i = t;
		else {
			let e = n === -1 ? "," : ".", a = Math.max(n, r), o = t.split(e).length - 1, s = t.length - a - 1;
			i = o > 1 || s === 3 ? t.split(e).join("") : t.replace(e, ".");
		}
		let a = parseFloat(i);
		return isNaN(a) ? null : a;
	}
	getSynxisSessionIds() {
		let e = this.getCookie("sbeSessionID"), t = this.getCookie("shoppingCartId"), n = null, r = null;
		if (typeof window < "u" && (n = new URLSearchParams(window.location.search).get("sbe_rc"))) try {
			r = atob(n);
		} catch {}
		return !e && !t && !n ? null : {
			sbeSessionId: e,
			shoppingCartId: t,
			sbeRc: n,
			sbeRcDecoded: r
		};
	}
	getSynxisDataLayer() {
		if (typeof window > "u") return null;
		let e = window.dataLayer;
		return Array.isArray(e) ? e.filter((e) => e.Cart || e.ecommerce?.checkout || e.ecommerce?.items || e.HName || e.HOTEL_ID || e.event === "checkout" || e.event === "checkoutLoad" || e.event === "app" || e.event === "purchase" || e.event === "confirmation" || e.event === "rooms.add" || e.TotalCost != null) : null;
	}
	extractSynxisProductsFromDataLayer(e) {
		let t = [], n = 0;
		try {
			let r = e.find((e) => e.event === "checkout") || e.find((e) => e.event === "purchase") || e.find((e) => e.event === "app" && e.Cart) || e.find((e) => e.Cart) || e.find((e) => e.event === "app") || {};
			n = r.TotalCostWithTax || r.TotalCost || r.ItineraryPrice || this.totalAverage || 0;
			let i = r.Cart || [];
			i.length > 0 ? i.forEach((e) => {
				t.push({
					id: e.RoomCode || e.HOTEL_ID,
					name: e.RoomName || "Room",
					price: e.TotalCostWithTax || e.TotalCost || 0,
					quantity: 1,
					type: "room",
					startDate: e.ArrivalDt,
					endDate: e.DepartDt,
					roomCode: e.RoomCode,
					rateCode: e.RateCode,
					rateName: e.RateName,
					hotelName: e.HName,
					hotelId: e.HOTEL_ID,
					chainName: e.ChainNm,
					chainId: e.CHAIN_ID,
					nights: e.NightsQty,
					adults: e.AdultQty,
					children: e.ChildQty,
					dailyRate: e.DailyRateWithTax || e.DailyRate,
					currency: e.CurrCode,
					taxes: e.Taxes || 0,
					status: e.DetailedResvStatus || e.ResvStatus
				});
			}) : (r.RoomCode || r.RoomName) && t.push({
				id: r.RoomCode || r.HOTEL_ID,
				name: r.RoomName || "Room",
				price: n,
				quantity: 1,
				type: "room",
				startDate: r.ArrivalDt,
				endDate: r.DepartDt,
				roomCode: r.RoomCode,
				rateCode: r.RateCode,
				rateName: r.RateName,
				hotelName: r.HName,
				hotelId: r.HOTEL_ID,
				nights: r.NightsQty,
				adults: r.AdultQty,
				children: r.ChildQty,
				dailyRate: r.ItineraryDailyRate,
				currency: r.CurrCode,
				taxes: r.Taxes || 0
			});
		} catch (e) {
			console.error("SynXis: Error extracting dataLayer data:", e);
		}
		return {
			products: t,
			total: n
		};
	}
	async fetchElinapmsBasket() {
		if (!this.campaign || this.campaign.type !== "elinapms" || typeof document > "u") return null;
		try {
			let e = document.querySelectorAll(".shoppingCartItem.align-centre");
			if (e.length === 0) return null;
			let t = this.getElinapmsSessionIds();
			t && (this._elinapmsSessionIds = t);
			let n = this.readElinapmsStay(document);
			return {
				products: Array.from(e).map((e) => {
					let t = e, r = this.readElinapmsStay(t) ?? n;
					return {
						id: t.dataset.id,
						name: t.dataset.tagname,
						price: this.parseElinapmsNumber(t.dataset.tagprice),
						quantity: 1,
						type: "accommodation",
						category: t.dataset.tagcategory,
						locationId: t.dataset.accid,
						ratePlanId: t.dataset.rateruleId,
						...r ?? {}
					};
				}),
				total: this.extractElinapmsTotal()
			};
		} catch (e) {
			return console.error("Error extracting Elina PMS basket:", e), null;
		}
	}
	readElinapmsStay(e) {
		try {
			let t = e.dataset, n = t && t.startdate && t.enddate ? e : e.querySelector("[data-startdate][data-enddate]");
			if (!n) return null;
			let r = /^(\d{4})-(\d{2})-(\d{2})/, i = r.exec(n.dataset.startdate ?? ""), a = r.exec(n.dataset.enddate ?? "");
			if (!i || !a) return null;
			let o = i[0], s = a[0], c = Math.round((Date.UTC(+a[1], a[2] - 1, +a[3]) - Date.UTC(+i[1], i[2] - 1, +i[3])) / 864e5);
			if (c < 1 || c > 60) return null;
			let l = Number(n.dataset.nights);
			return {
				startDate: o,
				endDate: s,
				nights: Number.isInteger(l) && l > 0 ? l : c
			};
		} catch {
			return null;
		}
	}
	extractElinapmsTotal() {
		let e = document.getElementById("Total");
		if (e && e.value) {
			let t = this.parseElinapmsNumber(e.value);
			if (t > 0) return t;
		}
		let t = document.getElementById("accommodationTotal");
		if (!t) return this.totalAverage;
		let n = t.querySelector(".formattedCurrency"), r = n ? this.parseElinapmsNumber(n.textContent) : 0, i = t.querySelector(".plusFees"), a = i ? this.parseElinapmsNumber(i.dataset.att) : 0, o = 0, s = document.getElementById("addonsTotal");
		if (s) {
			let e = s.querySelector(".formattedCurrency");
			o = e ? this.parseElinapmsNumber(e.textContent) : 0;
		}
		return r + a + o;
	}
	getElinapmsSessionIds() {
		let e = this.getCookie("bookingShoppingCart_0");
		return e ? { bookingShoppingCart: e } : null;
	}
	parseElinapmsNumber(e) {
		return this.parseLocalizedNumber(e) ?? 0;
	}
	getCookie(e) {
		if (typeof document > "u") return null;
		let t = `; ${document.cookie}`.split(`; ${e}=`);
		return t.length === 2 && t.pop()?.split(";").shift() || null;
	}
	setupAutofieldListenersWithRetry() {
		let e = 0, t = () => {
			let n = document.querySelector("input[name=\"emailAddress\"]"), r = document.querySelector("input[name=\"phoneCountryCode\"]"), i = document.querySelector("input[name=\"phoneNumber\"]"), a = document.querySelector("input[name=\"firstName\"]"), o = document.querySelector("input[name=\"lastName\"]");
			n || r || i || a || o ? (this.addDirectAutofieldListeners(), this.setupAutofieldStorageListeners(), this.inputDetector && (this.inputDetector.stopListening(), this.inputDetector.startListening())) : e < 5 ? (e++, setTimeout(t, 100)) : console.warn("Autofield inputs not found after retries, listeners may not be attached");
		};
		t();
	}
	addDirectAutofieldListeners() {
		typeof document < "u" && this.inputDetector && [
			document.querySelector("input[name=\"firstName\"]"),
			document.querySelector("input[name=\"lastName\"]"),
			document.querySelector("input[name=\"emailAddress\"]"),
			document.querySelector("input[name=\"phoneCountryCode\"]"),
			document.querySelector("input[name=\"phoneNumber\"]")
		].filter((e) => e !== null).forEach((e) => {
			e.addEventListener("blur", this.boundHandleAutofieldBlur);
		});
	}
	boundHandleAutofieldBlur = (e) => this.handleAutofieldBlur(e);
	handleAutofieldBlur(e) {
		if (!this.inputDetector) return;
		let t = e.target, n = t.value.trim();
		if (!n) return;
		let r = this.inputDetector.getContent(), i = t.name, a = this.inputDetector.inputMapping;
		a?.field_mappings?.[i] ? i = a.field_mappings[i] : i === "emailAddress" ? i = "email" : i === "phoneNumber" ? i = "phone_number" : i === "firstName" ? i = "first_name" : i === "lastName" && (i = "last_name");
		let o = {
			...r,
			[i]: n
		}, s = i === "email" || i.toLowerCase().includes("email") || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(n), c = i === "phone_number" || i.toLowerCase().includes("phone") || /^[\+]?[0-9\s\-\(\)]{7,}$/.test(n);
		if (s || c || this.inputDetector.hasEmailOrPhoneNumber()) {
			let e = this.inputDetector.sessionId;
			this.debouncedHandleContentUpdate(o, e);
		}
	}
	static AUTOFIELD_STORAGE_KEYS = {
		emailAddress: "autofield_email",
		phoneCountryCode: "autofield_phoneCountryCode",
		phoneNumber: "autofield_phoneNumber"
	};
	boundSaveAutofieldToStorage = (t) => {
		let n = t.target, r = e.AUTOFIELD_STORAGE_KEYS[n.name];
		r && n.value && this.saveToSessionStorage(r, n.value);
	};
	setupAutofieldStorageListeners() {
		typeof document < "u" && Object.keys(e.AUTOFIELD_STORAGE_KEYS).forEach((e) => {
			let t = document.querySelector(`input[name="${e}"]`);
			t?.addEventListener("input", this.boundSaveAutofieldToStorage), t?.addEventListener("blur", this.boundSaveAutofieldToStorage);
		});
	}
	checkAndFillPaymentPageFields() {
		typeof window < "u" && window.location.pathname.includes("payment/netseasy") && this.fillPaymentPageFields();
	}
	fillPaymentPageFields() {
		if (typeof document > "u") return;
		let e = 0, t = (e) => {
			let t = !0, n = this.getFromSessionStorage("autofield_email");
			if (n) {
				let r = e.getElementById("registrationManualEmail");
				r && !r.value ? (r.value = n, r.dispatchEvent(new Event("input", { bubbles: !0 })), r.dispatchEvent(new Event("change", { bubbles: !0 }))) : r || (t = !1);
			}
			let r = this.getFromSessionStorage("autofield_phoneCountryCode"), i = this.getFromSessionStorage("autofield_phoneNumber");
			if (r || i) {
				let n = e.querySelector("input[name=\"country-code\"]");
				if (n && r) {
					n.value = r, n.dispatchEvent(new Event("change", { bubbles: !0 }));
					let t = e.querySelector("#registrationManualPhonePrefix input[type=\"text\"]");
					t && (t.value = r, t.dispatchEvent(new Event("input", { bubbles: !0 })), t.dispatchEvent(new Event("change", { bubbles: !0 })));
					let i = e.getElementById("registrationManualPhonePrefix");
					if (i) {
						let e = i.querySelector(".css-1yh68ch-singleValue");
						e && (e.textContent = r);
					}
				} else r && !n && (t = !1);
				let a = e.getElementById("registrationManualPhoneNumber");
				a && i && !a.value ? (a.value = i, a.dispatchEvent(new Event("input", { bubbles: !0 })), a.dispatchEvent(new Event("change", { bubbles: !0 }))) : i && !a && (t = !1);
			}
			return t;
		}, n = () => {
			let r = !0, i = t(document);
			i || (r = !1);
			let a = document.querySelectorAll("iframe"), o = !1;
			a.forEach((e) => {
				try {
					let n = e.contentDocument || e.contentWindow?.document;
					n && (t(n) ? o = !0 : r = !1);
				} catch {
					this.tryPostMessageToIframe(e);
				}
			}), (i || o) && (r = !0), !r && e < 30 ? (e++, setTimeout(n, 300)) : e >= 30 && !r && console.warn("Payment page fields not found after maximum retries. Fields may be in a cross-origin iframe or not yet loaded.");
		};
		n(), this.setupIframeWatcher();
	}
	tryPostMessageToIframe(e) {
		try {
			let t = this.getFromSessionStorage("autofield_email"), n = this.getFromSessionStorage("autofield_phoneCountryCode"), r = this.getFromSessionStorage("autofield_phoneNumber");
			if (!t && !n && !r) return;
			let i = "*";
			if (e.src) try {
				i = new URL(e.src).origin;
			} catch {}
			let a = e.src?.includes("dibspayment.eu") || e.src?.includes("dibs.") || e.name?.toLowerCase().includes("dibs"), o = e.src?.includes("netseasy") || e.src?.includes("nets.eu") || e.src?.includes("nexigroup.com") || e.src?.includes("dibspayment.eu") || e.name?.toLowerCase().includes("nets") || e.name?.toLowerCase().includes("easy");
			if (!e.contentWindow) return;
			[
				{
					type: "ekteintelligens-autofill",
					email: t || null,
					phoneCountryCode: n || null,
					phoneNumber: r || null
				},
				...a || o ? [
					{
						type: "dibs-autofill",
						email: t || null,
						phoneCountryCode: n || null,
						phoneNumber: r || null
					},
					{
						type: "nets-easy-autofill",
						email: t || null,
						phoneCountryCode: n || null,
						phoneNumber: r || null
					},
					{
						action: "autofill",
						data: {
							email: t || null,
							phoneCountryCode: n || null,
							phoneNumber: r || null
						}
					},
					{
						event: "customer-data",
						customer: {
							email: t || null,
							phone: r ? `${n || ""}${r}` : null,
							phoneCountryCode: n || null
						}
					}
				] : [],
				{
					action: "autofill-fields",
					email: t || null,
					phoneCountryCode: n || null,
					phoneNumber: r || null
				}
			].forEach((t) => {
				try {
					e.contentWindow.postMessage(t, i);
				} catch {}
			});
		} catch (e) {
			console.warn("Failed to send postMessage to iframe:", e);
		}
	}
	setupIframeWatcher() {
		if (typeof document > "u" || this._iframeObserver) return;
		let e = new MutationObserver((e) => {
			e.forEach((e) => {
				e.addedNodes.forEach((e) => {
					if (e.nodeType === Node.ELEMENT_NODE) {
						let t = e;
						t.tagName === "IFRAME" && t.addEventListener("load", () => {
							setTimeout(() => {
								this.fillPaymentPageFields();
							}, 500);
						}), t.querySelectorAll("iframe").forEach((e) => {
							e.addEventListener("load", () => {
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
	saveToSessionStorage(e, t) {
		if (typeof window < "u" && window.sessionStorage) try {
			sessionStorage.setItem(e, t);
		} catch (t) {
			console.warn(`Failed to save to sessionStorage (${e}):`, t);
		}
	}
	getFromSessionStorage(e) {
		if (typeof window < "u" && window.sessionStorage) try {
			return sessionStorage.getItem(e);
		} catch (t) {
			return console.warn(`Failed to get from sessionStorage (${e}):`, t), null;
		}
		return null;
	}
	setupUrlChangeListener() {
		if (typeof window > "u") return;
		this.checkAndFillPaymentPageFields(), window.addEventListener("popstate", () => {
			setTimeout(() => {
				this.checkAndFillPaymentPageFields();
			}, 100);
		});
		let e = window.location.href, t = setInterval(() => {
			let t = window.location.href;
			t !== e && (e = t, this.checkAndFillPaymentPageFields(), this.syncAutofields());
		}, 500);
		this._urlCheckInterval = t;
	}
}, c2 = class {
	options;
	supabaseService;
	campaign;
	formData = {};
	inputListeners = [];
	buttonListeners = [];
	submitListener;
	isInitialized = !1;
	constructor(e) {
		this.options = e, this.supabaseService = new W(e.supabaseUrl, e.supabaseAnonKey);
	}
	async initialize() {
		if (this.isInitialized) return !0;
		if (!this.options.pipelineCampaignId) return console.error("pipelineCampaignId is required for organization pipeline"), !1;
		try {
			let e = await this.supabaseService.getPipelineCampaign(this.options.pipelineCampaignId);
			return e ? (this.campaign = e, this.initializeFormData(), this.setupInputListeners(), this.setupButtonListeners(), this.setupSubmitListener(), this.isInitialized = !0, !0) : (console.error("Failed to fetch pipeline campaign data"), !1);
		} catch (e) {
			return console.error("Failed to initialize organization pipeline tool:", e), !1;
		}
	}
	initializeFormData() {
		if (!this.campaign) return;
		let { input_mapping: e } = this.campaign;
		Object.keys(e).forEach((t) => {
			let n = e[t];
			if (n.type === "checkbox") {
				let e = this.getElementBySelector(n.selector_type, n.selector_value);
				if (e) {
					let r = n.true_value || "on", i = this.isCheckboxChecked(e), a = this.getCheckboxValue(e);
					i && a === r ? this.formData[t] = !0 : this.formData[t] = !1;
				} else this.formData[t] = n.default_value !== void 0 && n.default_value;
			} else n.default_value !== void 0 && (this.formData[t] = n.default_value);
		});
	}
	setupInputListeners() {
		if (!this.campaign) return;
		let { input_mapping: e } = this.campaign;
		Object.keys(e).forEach((t) => {
			let n = e[t];
			if (n.type !== "input" && n.type !== "checkbox") return;
			let r = this.getElementBySelector(n.selector_type, n.selector_value);
			if (!r) {
				console.warn(`Could not find element for field "${t}" with selector type "${n.selector_type}" and value "${n.selector_value}"`);
				return;
			}
			let i = (e) => {
				this.handleInputChange(t, e.target, n);
			};
			if (n.type === "checkbox") {
				if (r instanceof HTMLButtonElement || r.getAttribute("role") === "checkbox") {
					r.addEventListener("click", () => {
						setTimeout(() => {
							this.handleInputChange(t, r, n);
						}, 0);
					});
					let e = new MutationObserver(() => {
						this.handleInputChange(t, r, n);
					});
					e.observe(r, {
						attributes: !0,
						attributeFilter: ["aria-checked", "data-state"]
					}), r._eiObserver = e;
				} else r.addEventListener("change", i);
				this.handleInputChange(t, r, n);
			} else r.addEventListener("blur", i), r.addEventListener("change", i);
			this.inputListeners.push({
				element: r,
				fieldName: t,
				handler: i
			});
		});
	}
	setupButtonListeners() {
		if (!this.campaign) return;
		let { input_mapping: e } = this.campaign;
		Object.keys(e).forEach((t) => {
			let n = e[t];
			if (n.type !== "button" || n.mode !== "toggle") return;
			let r = this.getElementBySelector(n.selector_type, n.selector_value);
			if (!r) {
				console.warn(`Could not find button element for field "${t}" with selector type "${n.selector_type}" and value "${n.selector_value}"`);
				return;
			}
			let i = (e) => {
				e.preventDefault(), this.handleButtonToggle(t, n.default_value);
			};
			r.addEventListener("click", i), this.buttonListeners.push({
				element: r,
				fieldName: t,
				handler: i
			});
		});
	}
	setupSubmitListener() {
		if (!this.campaign) return;
		let { button_mapping: e } = this.campaign, t = this.getElementBySelector(e.selector_type, e.selector_value);
		if (!t) {
			console.warn(`Could not find submit button with selector type "${e.selector_type}" and value "${e.selector_value}"`);
			return;
		}
		let n = (e) => {
			this.handleSubmit(e);
		};
		t.addEventListener("click", n), this.submitListener = {
			element: t,
			handler: n
		};
	}
	getElementBySelector(e, t) {
		let n = t.replace(/\\\\/g, "\\");
		switch (e) {
			case "name": return document.querySelector(`[name="${n}"]`);
			case "id": return document.getElementById(n);
			case "querySelector": try {
				return document.querySelector(n);
			} catch (e) {
				return console.warn(`Invalid querySelector: ${n}`, e), null;
			}
			case "class": return document.querySelector(`.${n}`);
			default: return e.startsWith("data-"), document.querySelector(`[${e}="${n}"]`);
		}
	}
	isCheckboxChecked(e) {
		if (e instanceof HTMLInputElement && e.type === "checkbox") return e.checked;
		if (e.getAttribute("role") === "checkbox") {
			let t = e.getAttribute("aria-checked"), n = e.getAttribute("data-state");
			if (t === "true") return !0;
			if (t === "false") return !1;
			if (n === "checked") return !0;
		}
		return !1;
	}
	getCheckboxValue(e) {
		return e instanceof HTMLInputElement && e.type === "checkbox" ? e.value || "on" : e.getAttribute("value") || "on";
	}
	handleInputChange(e, t, n) {
		if (n?.type === "checkbox") {
			let r = n.true_value || "on", i = this.isCheckboxChecked(t), a = this.getCheckboxValue(t);
			i && a === r ? this.formData[e] = !0 : this.formData[e] = !1;
		} else t instanceof HTMLInputElement || t instanceof HTMLSelectElement || t instanceof HTMLTextAreaElement ? this.formData[e] = t.value : this.formData[e] = t.getAttribute("value") || t.textContent?.trim() || "";
	}
	handleButtonToggle(e, t) {
		let n = this.formData[e] ?? t ?? !1;
		this.formData[e] = !n;
	}
	collectFormData() {
		let e = { ...this.campaign?.additional_properties || {} };
		return Object.assign(e, this.formData), this.campaign && (e.ainternal_pipeline_campaign_id = this.campaign.id), e;
	}
	async handleSubmit(e) {
		e.cancelable && e.preventDefault();
		try {
			let e = this.collectFormData();
			e.ainternal_run_pipeline === !0 && (await this.supabaseService.runOrganizationPipeline(e) || console.error("Failed to execute organization pipeline"));
		} catch (e) {
			console.error("Error handling submit:", e);
		}
	}
	destroy() {
		this.inputListeners.forEach(({ element: e, handler: t }) => {
			e.removeEventListener("blur", t), e.removeEventListener("change", t), e.removeEventListener("click", t), e._eiObserver && (e._eiObserver.disconnect(), delete e._eiObserver);
		}), this.inputListeners = [], this.buttonListeners.forEach(({ element: e, handler: t }) => {
			e.removeEventListener("click", t);
		}), this.buttonListeners = [], this.submitListener &&= (this.submitListener.element.removeEventListener("click", this.submitListener.handler), void 0), this.isInitialized = !1, this.formData = {}, this.campaign = void 0;
	}
	getFormData() {
		return { ...this.formData };
	}
}, l2 = class {
	options;
	isInitialized = !1;
	currentPage = "";
	currentVisitStartTime = 0;
	segmentStart = 0;
	data = { visits: [] };
	storageKey = "ei_enhanced_insights";
	popstateHandler;
	beforeunloadHandler;
	visibilityChangeHandler;
	originalPushState;
	originalReplaceState;
	constructor(e) {
		this.options = e;
	}
	async initialize() {
		if (this.isInitialized) return !0;
		try {
			return this.loadDataFromStorage(), this.trackPageEntry(), this.setupNavigationListeners(), this.setupExitTracking(), this.isInitialized = !0, !0;
		} catch (e) {
			return console.error("Failed to initialize enhanced insights tool:", e), !1;
		}
	}
	currentVisitRef() {
		if (this.currentPage && this.currentVisitStartTime !== 0) return this.data.visits.find((e) => e.page === this.currentPage && e.enteredAt === this.currentVisitStartTime);
	}
	trackPageEntry() {
		if (typeof window > "u") return;
		let e = window.location.pathname;
		this.currentPage && this.currentVisitStartTime > 0 && this.trackPageExit(), this.currentPage = e, this.currentVisitStartTime = Date.now(), this.segmentStart = this.currentVisitStartTime;
		let t = {
			page: e,
			enteredAt: this.currentVisitStartTime,
			activeMs: 0
		};
		this.data.visits.push(t), this.saveDataToStorage();
	}
	pauseCurrentVisit() {
		if (this.segmentStart === 0) return;
		let e = this.currentVisitRef(), t = Date.now();
		e && (e.activeMs = (e.activeMs ?? 0) + Math.max(0, t - this.segmentStart), e.leftAt = t, this.saveDataToStorage()), this.segmentStart = 0;
	}
	resumeCurrentVisit() {
		this.segmentStart === 0 && this.currentVisitStartTime !== 0 && (this.segmentStart = Date.now());
	}
	trackPageExit() {
		this.pauseCurrentVisit(), this.currentPage = "", this.currentVisitStartTime = 0;
	}
	setupNavigationListeners() {
		if (typeof window > "u") return;
		this.popstateHandler = () => {
			this.trackPageEntry();
		}, window.addEventListener("popstate", this.popstateHandler), this.originalPushState = history.pushState, this.originalReplaceState = history.replaceState;
		let e = this;
		history.pushState = function(...t) {
			e.trackPageExit();
			let n = e.originalPushState.apply(history, t);
			return setTimeout(() => {
				e.trackPageEntry();
			}, 0), n;
		}, history.replaceState = function(...t) {
			e.trackPageExit();
			let n = e.originalReplaceState.apply(history, t);
			return setTimeout(() => {
				e.trackPageEntry();
			}, 0), n;
		};
	}
	setupExitTracking() {
		typeof window < "u" && (this.beforeunloadHandler = () => {
			this.trackPageExit();
		}, window.addEventListener("beforeunload", this.beforeunloadHandler), this.visibilityChangeHandler = () => {
			document.visibilityState === "hidden" ? this.pauseCurrentVisit() : document.visibilityState === "visible" && (window.location.pathname === this.currentPage ? this.resumeCurrentVisit() : this.trackPageEntry());
		}, document.addEventListener("visibilitychange", this.visibilityChangeHandler));
	}
	loadDataFromStorage() {
		if (typeof window < "u" && window.localStorage) try {
			let e = localStorage.getItem(this.storageKey);
			e ? (this.data = JSON.parse(e), Array.isArray(this.data.visits) || (this.data.visits = [])) : this.data = { visits: [] };
		} catch (e) {
			console.warn("Failed to load enhanced insights data from localStorage:", e), this.data = { visits: [] };
		}
	}
	saveDataToStorage() {
		if (typeof window < "u" && window.localStorage) {
			try {
				localStorage.setItem(this.storageKey, JSON.stringify(this.data));
			} catch (e) {
				console.warn("Failed to save enhanced insights data to localStorage:", e);
			}
			dg();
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
		this.trackPageExit(), typeof window < "u" && (this.popstateHandler && window.removeEventListener("popstate", this.popstateHandler), this.beforeunloadHandler && window.removeEventListener("beforeunload", this.beforeunloadHandler), this.visibilityChangeHandler && document.removeEventListener("visibilitychange", this.visibilityChangeHandler), this.originalPushState && (history.pushState = this.originalPushState), this.originalReplaceState && (history.replaceState = this.originalReplaceState)), this.isInitialized = !1, this.currentPage = "", this.currentVisitStartTime = 0;
	}
}, u2 = class e {
	supabaseService;
	isInitialized = !1;
	static URL_PARAM = "s";
	static STORAGE_KEY = "ei_tracked_subscriber_ids";
	constructor(e) {
		this.supabaseService = new W(e.supabaseUrl, e.supabaseAnonKey);
	}
	async initialize() {
		return this.isInitialized || (this.isInitialized = !0, this.trackShortlinkOpen()), !0;
	}
	async trackShortlinkOpen() {
		if (typeof window > "u") return;
		let e = this.getSubscriberShortId();
		if (e && !this.getTrackedShortIds().includes(e)) try {
			await this.supabaseService.createAssistantEvent({
				id_short_encoded: e,
				type: "funnel_subscriber"
			}) && this.markShortIdTracked(e);
		} catch (e) {
			console.error("Failed to track shortlink open:", e);
		}
	}
	getSubscriberShortId() {
		try {
			let t = new URLSearchParams(window.location.search).get(e.URL_PARAM);
			return t && t.trim() ? t.trim() : null;
		} catch {
			return null;
		}
	}
	getTrackedShortIds() {
		if (typeof window > "u" || !window.sessionStorage) return [];
		try {
			let t = sessionStorage.getItem(e.STORAGE_KEY);
			if (!t) return [];
			let n = JSON.parse(t);
			return Array.isArray(n) ? n : [];
		} catch {
			return [];
		}
	}
	markShortIdTracked(t) {
		if (typeof window < "u" && window.sessionStorage) try {
			let n = this.getTrackedShortIds();
			if (n.includes(t)) return;
			sessionStorage.setItem(e.STORAGE_KEY, JSON.stringify([...n, t]));
		} catch (e) {
			console.warn("Failed to persist tracked shortlink id:", e);
		}
	}
	destroy() {
		this.isInitialized = !1;
	}
}, d2 = class e {
	static STYLE_ID = "ei-restore-style";
	static Z_INDEX = "2147483646";
	overlay;
	banners = [];
	showLoading(t, n, r) {
		if (typeof document > "u" || this.overlay) return;
		this.ensureStyle();
		let i = document.createElement("div");
		i.setAttribute("data-ei-restore-overlay", ""), i.setAttribute("role", "dialog"), i.setAttribute("aria-modal", "true"), i.setAttribute("aria-busy", "true"), i.style.cssText = [
			"position:fixed",
			"inset:0",
			`z-index:${e.Z_INDEX}`,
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
		let a = document.createElement("div");
		a.setAttribute("aria-hidden", "true"), a.style.cssText = "width:40px;height:40px;border-radius:50%;border:4px solid rgba(0,0,0,0.12);border-top-color:currentColor;animation:ei-restore-spin 0.9s linear infinite";
		let o = document.createElement("p");
		o.setAttribute("data-ei-restore-text", ""), o.setAttribute("role", "status"), o.style.cssText = "margin:0;font-size:16px;line-height:1.4;max-width:420px", o.textContent = t;
		let s = this.closeButton(n, r);
		s.style.position = "absolute", s.style.top = "8px", s.style.right = "8px", i.append(a, o, s), document.body.appendChild(i), this.overlay = i;
	}
	hideLoading() {
		this.overlay?.remove(), this.overlay = void 0;
	}
	isLoadingVisible() {
		return !!this.overlay?.isConnected;
	}
	showBanner(t, n) {
		if (typeof document > "u") return;
		let r = document.createElement("div");
		r.setAttribute("data-ei-restore-banner", ""), r.setAttribute("role", "alert"), r.style.cssText = [
			"position:fixed",
			`top:${12 + this.banners.length * 8}px`,
			"left:50%",
			"transform:translateX(-50%)",
			`z-index:${e.Z_INDEX}`,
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
		let i = document.createElement("p");
		i.style.cssText = "margin:0;flex:1", i.textContent = t;
		let a = this.closeButton(n, () => {
			r.remove(), this.banners = this.banners.filter((e) => e !== r);
		});
		r.append(i, a), document.body.appendChild(r), this.banners.push(r);
	}
	destroy() {
		this.hideLoading(), this.banners.forEach((e) => e.remove()), this.banners = [];
	}
	closeButton(e, t) {
		let n = document.createElement("button");
		return n.type = "button", n.setAttribute("data-ei-restore-close", ""), n.setAttribute("aria-label", e), n.textContent = "×", n.style.cssText = "min-width:44px;min-height:44px;border:0;background:transparent;color:inherit;font-size:24px;line-height:1;cursor:pointer", n.addEventListener("click", t), n;
	}
	ensureStyle() {
		if (document.getElementById(e.STYLE_ID)) return;
		let t = document.createElement("style");
		t.id = e.STYLE_ID, t.textContent = "@keyframes ei-restore-spin{to{transform:rotate(360deg)}}", document.head.appendChild(t);
	}
}, Q = class e {
	static TEXT = {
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
	};
	static LOCALE_ALIASES = {
		no: "nb",
		nn: "nb"
	};
	static get(t) {
		let n = e.locale();
		return e.TEXT[n][t];
	}
	static forNotice(t) {
		let n = (n) => e.formatMoney(n ?? 0, t.currency), r = {
			oldPrice: n(t.oldPrice),
			newPrice: n(t.newPrice),
			savings: n(t.savings),
			promoCode: t.promoCode ?? ""
		};
		return e.get(t.kind).replace(/\{(\w+)\}/g, (e, t) => r[t] ?? e);
	}
	static locale() {
		let t = rm.getUserLocale(), n = e.LOCALE_ALIASES[t] ?? t;
		return e.TEXT[n] ? n : "en";
	}
	static formatMoney(t, n) {
		let r = e.locale();
		if (n) try {
			return new Intl.NumberFormat(r, {
				style: "currency",
				currency: n,
				maximumFractionDigits: 0
			}).format(t);
		} catch {}
		let i = new Intl.NumberFormat(r, { maximumFractionDigits: 0 }).format(t);
		return n ? `${i} ${n}` : i;
	}
}, $ = class e {
	static WAIT_MS = 2e4;
	static CHECK_EVERY_MS = 250;
	static EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
	static EMAIL_FIELD = "input[type=\"email\"]";
	static COUNTRY_CODE_FIELD = "input[autocomplete=\"tel-country-code\"]";
	static NATIONAL_FIELD = "input[autocomplete=\"tel-national\"]";
	static PHONE_FIELD = "input[type=\"tel\"]";
	stopWaiting;
	visitorFields = /* @__PURE__ */ new WeakSet();
	filledFields = /* @__PURE__ */ new WeakSet();
	static clean(t, n, r) {
		let i = {}, a = t?.trim();
		a && e.EMAIL_PATTERN.test(a) && (i.email = a);
		let o = n?.replace(/[^\d+]/g, "");
		if (o && o.replace(/\D/g, "").length >= 4) {
			i.phone = o;
			let e = r?.replace(/\D/g, "");
			e && (i.phoneCountryCode = e);
		}
		return i.email || i.phone ? i : null;
	}
	fill(t) {
		this.stopWaiting?.();
		let n = this.targets(t), r = (e) => {
			e.target && this.visitorFields.add(e.target);
		};
		document.addEventListener("pointerdown", r, !0), document.addEventListener("keydown", r, !0);
		let i = () => n.forEach((e) => this.fillTarget(e, t));
		i();
		let a = setInterval(i, e.CHECK_EVERY_MS), o = setTimeout(() => s(), e.WAIT_MS), s = () => {
			clearInterval(a), clearTimeout(o), document.removeEventListener("pointerdown", r, !0), document.removeEventListener("keydown", r, !0), this.stopWaiting = void 0;
		};
		this.stopWaiting = s;
	}
	destroy() {
		this.stopWaiting?.();
	}
	targets(e) {
		let t = [];
		return e.email && t.push("email"), e.phone && t.push("phone"), t;
	}
	fillTarget(t, n) {
		if (t === "email") {
			let t = this.find(e.EMAIL_FIELD);
			t && this.setIfEmpty(t, n.email);
			return;
		}
		let { countryCode: r, number: i } = this.splitPhone(n), a = this.find(e.NATIONAL_FIELD);
		if (a) {
			let t = this.find(e.COUNTRY_CODE_FIELD);
			t && r && this.setIfEmpty(t, r), this.setIfEmpty(a, i);
			return;
		}
		let o = this.find(e.PHONE_FIELD);
		o && this.setIfEmpty(o, r ? `+${r}${i}` : i);
	}
	splitPhone(e) {
		let t = e.phone;
		if (!e.phoneCountryCode) return {
			countryCode: null,
			number: t
		};
		let n = e.phoneCountryCode, r = t.replace(/\D/g, "");
		return {
			countryCode: n,
			number: t.startsWith("+") && r.startsWith(n) ? r.slice(n.length) : r
		};
	}
	find(e) {
		return document.querySelector(e);
	}
	setIfEmpty(e, t) {
		if (this.visitorFields.has(e)) return;
		if (e.value) {
			this.filledFields.has(e) || this.visitorFields.add(e);
			return;
		}
		this.filledFields.add(e);
		let n = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
		n ? n.call(e, t) : e.value = t, e.dispatchEvent(new Event("input", { bubbles: !0 })), e.dispatchEvent(new Event("change", { bubbles: !0 }));
	}
}, e4 = class e {
	static URL_PARAM = "s";
	static TOKEN_PARAM = "rt";
	static TOKEN_PATTERN = /^[0-9a-f-]{36}$/i;
	static ATTEMPTED_KEY = "ei_cart_restore_attempted_ids";
	static NOTICES_KEY = "ei_cart_restore_notices";
	static CONTACT_KEY = "ei_cart_restore_contact";
	static TIMEOUT_MS = 8e3;
	static CONTINUE_PATH = "/checkout";
	static DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
	static LANGUAGE_PREFIX = /^\/[a-z]{2}(?=\/)/;
	options;
	supabaseService;
	overlay = new d2();
	controller;
	isInitialized = !1;
	lastOutcome;
	prefill = new $();
	constructor(e) {
		this.options = e, this.supabaseService = new W(e.supabaseUrl, e.supabaseAnonKey);
	}
	async initialize() {
		if (this.isInitialized || (this.isInitialized = !0, typeof window > "u")) return !0;
		this.showPendingNotices(), this.fillPendingContact();
		let e = this.getShortId();
		if (!e || this.getAttemptedIds().includes(e)) return !0;
		let t = await this.getRestoreChannelId();
		if (!t) return !0;
		this.markAttempted(e);
		let n = await this.run(e, t);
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
		this.controller?.abort(), this.controller = void 0, this.prefill.destroy(), this.overlay.destroy(), this.isInitialized = !1;
	}
	navigate(e) {
		window.location.assign(e);
	}
	async getRestoreChannelId() {
		if (this.options.features?.cartRestore !== !0) return null;
		let e = await this.supabaseService.getCheckoutCampaign(this.options.checkoutCampaignId), t = e?.config?.bookvisit;
		return e?.type !== "bookvisit" || t?.restore !== !0 ? null : t.channel_id || null;
	}
	async run(t, n) {
		let r = new AbortController();
		this.controller = r;
		let i = { current: "spec" }, a = !1, o = !1, s = () => this.overlay.showLoading(Q.get("restoring"), Q.get("close"), () => r.abort()), c = setTimeout(() => {
			a = !0, r.abort(), this.overlay.hideLoading();
		}, e.TIMEOUT_MS), l = [];
		try {
			let e = await this.restore(t, n, r.signal, i, s);
			return l = e.notices, e.continueTo && (this.storePendingNotices(l), this.storePendingContact(e.contact), l = [], o = !0, this.navigate(e.continueTo)), e.outcome;
		} catch (e) {
			let t = i.current === "spec" ? [] : [{ kind: "failed" }];
			return r.signal.aborted ? a ? (l = t, i.current === "token" ? "no_token" : "timeout") : "cancelled" : (console.error("Cart restore failed:", e), l = t, "failed");
		} finally {
			o || (clearTimeout(c), this.overlay.hideLoading()), l.forEach((e) => this.overlay.showBanner(Q.forNotice(e), Q.get("close"))), this.controller === r && (this.controller = void 0);
		}
	}
	async restore(e, t, n, r, i) {
		let a = {
			outcome: "failed",
			notices: [{ kind: "failed" }]
		};
		r.current = "spec";
		let o = await this.abortable(this.supabaseService.getCartRestore(e, this.getRestoreToken(), this.options.organizationId, this.options.checkoutCampaignId), n), s = o ? this.getRestorableRooms(o) : null;
		if (!o || !s) return {
			outcome: "invalid_link",
			notices: []
		};
		if (i(), s.some((e) => e.startDate < this.today())) return {
			outcome: "unavailable",
			notices: [{ kind: "unavailable" }]
		};
		let c = new nm(t);
		if (r.current = "token", !await this.abortable(c.waitForToken(n), n)) return {
			...a,
			outcome: "no_token"
		};
		r.current = "basket";
		let l = await this.abortable(c.getBasket(n), n);
		if (!l) return a;
		if (nm.basketHasRooms(l)) return {
			outcome: "basket_exists",
			notices: []
		};
		o.session_id && s2.saveSessionIdToStorage(o.session_id), r.current = "search";
		let u = o.promo_code?.trim() || void 0, d = [];
		for (let e of this.groupByStay(s)) {
			let t = {
				startDate: e[0].startDate,
				endDate: e[0].endDate,
				roomConfigs: e.map((e) => this.toRoomConfig(e))
			}, [r, i] = await this.abortable(Promise.all([c.search(t, n), u ? c.search({
				...t,
				promoCode: u
			}, n) : Promise.resolve(null)]), n);
			if (!r) return a;
			let o = this.matchRooms(e, r, i);
			if (!o) return {
				outcome: "unavailable",
				notices: [{ kind: "unavailable" }]
			};
			d.push(...o);
		}
		r.current = "add";
		for (let [e, t] of d.entries()) if (!await this.abortable(c.addRoom(t.hitKey, t.resultId, e > 0, n), n)) return a;
		let f = this.buildNotices(d, u);
		return {
			outcome: f.some((e) => e.kind === "priceChanged") ? "restored_price_changed" : "restored",
			notices: f,
			continueTo: this.continueUrl(),
			contact: $.clean(o.email, o.phone, o.phone_country_code) ?? void 0
		};
	}
	getRestorableRooms(t) {
		let n = t.products.filter((e) => e?.type === "room");
		return n.length === 0 ? null : n.every((t) => typeof t.id == "string" && t.id.length > 0 && e.DATE_PATTERN.test(t.startDate ?? "") && e.DATE_PATTERN.test(t.endDate ?? "") && t.endDate > t.startDate && Number.isInteger(t.roomConfig?.adults) && t.roomConfig.adults > 0) ? n : null;
	}
	groupByStay(e) {
		let t = /* @__PURE__ */ new Map();
		for (let n of e) {
			let e = `${n.startDate}|${n.endDate}`;
			t.set(e, [...t.get(e) ?? [], n]);
		}
		return Array.from(t.values());
	}
	toRoomConfig(e) {
		let t = e.roomConfig?.childAges;
		return {
			adults: e.roomConfig?.adults ?? 1,
			childAges: Array.isArray(t) ? t.filter((e) => Number.isInteger(e)) : []
		};
	}
	matchRooms(e, t, n) {
		let r = /* @__PURE__ */ new Set(), i = /* @__PURE__ */ new Set(), a = [];
		for (let o of e) {
			let e = this.findHit(t.hits, o, r);
			if (!e) return null;
			r.add(e.hitKey);
			let s = n ? this.findHit(n.hits, o, i) : null;
			s && i.add(s.hitKey), a.push({
				room: o,
				hitKey: s?.hitKey ?? e.hitKey,
				resultId: s && n ? n.resultId : t.resultId,
				plainPrice: e.price,
				promoPrice: s?.price ?? null,
				currency: e.currency ?? s?.currency ?? null
			});
		}
		return a;
	}
	findHit(e, t, n) {
		let r = t.ratePlan?.trim().toLowerCase(), i = this.toRoomConfig(t);
		return e.find((e) => n.has(e.hitKey) || e.roomId !== t.id || e.roomConfig && !this.sameGuests(e.roomConfig, i) ? !1 : t.ratePlanId ? e.ratePlanId === t.ratePlanId : !!r && e.ratePlanName?.trim().toLowerCase() === r) ?? null;
	}
	sameGuests(e, t) {
		let n = (e) => [...e.childAges].sort((e, t) => e - t).join(",");
		return e.adults === t.adults && n(e) === n(t);
	}
	buildNotices(e, t) {
		let n = [], r = e.find((e) => e.currency)?.currency ?? null;
		if (e.every((e) => e.plainPrice !== null)) {
			let t = e.reduce((e, t) => e + Math.round(t.room.price), 0), i = e.reduce((e, t) => e + t.plainPrice, 0);
			t !== i && n.push({
				kind: "priceChanged",
				oldPrice: t,
				newPrice: i,
				currency: r
			});
		}
		if (t) {
			let i = e.reduce((e, t) => t.plainPrice !== null && t.promoPrice !== null && t.promoPrice < t.plainPrice ? e + (t.plainPrice - t.promoPrice) : e, 0);
			i > 0 && n.push({
				kind: "promoApplied",
				promoCode: t,
				savings: i,
				currency: r
			});
		}
		return n;
	}
	continueUrl() {
		let t = new URLSearchParams(window.location.search);
		t.delete(e.URL_PARAM), t.delete(e.TOKEN_PARAM);
		let n = t.toString();
		return `${e.LANGUAGE_PREFIX.exec(window.location.pathname)?.[0] ?? ""}${e.CONTINUE_PATH}${n ? `?${n}` : ""}`;
	}
	abortable(e, t) {
		return new Promise((n, r) => {
			if (t.aborted) {
				r(/* @__PURE__ */ Error("Cart restore aborted"));
				return;
			}
			let i = () => r(/* @__PURE__ */ Error("Cart restore aborted"));
			t.addEventListener("abort", i, { once: !0 }), e.then(n, r).finally(() => t.removeEventListener("abort", i));
		});
	}
	today() {
		let e = /* @__PURE__ */ new Date(), t = (e) => String(e).padStart(2, "0");
		return `${e.getFullYear()}-${t(e.getMonth() + 1)}-${t(e.getDate())}`;
	}
	getShortId() {
		try {
			let t = new URLSearchParams(window.location.search).get(e.URL_PARAM);
			return t && t.trim() ? t.trim() : null;
		} catch {
			return null;
		}
	}
	getRestoreToken() {
		try {
			let t = new URLSearchParams(window.location.search).get(e.TOKEN_PARAM)?.trim();
			return t && e.TOKEN_PATTERN.test(t) ? t : null;
		} catch {
			return null;
		}
	}
	getAttemptedIds() {
		try {
			let t = JSON.parse(sessionStorage.getItem(e.ATTEMPTED_KEY) ?? "[]");
			return Array.isArray(t) ? t : [];
		} catch {
			return [];
		}
	}
	markAttempted(t) {
		try {
			sessionStorage.setItem(e.ATTEMPTED_KEY, JSON.stringify([...this.getAttemptedIds(), t]));
		} catch (e) {
			console.warn("Failed to persist cart restore attempt:", e);
		}
	}
	storePendingNotices(t) {
		if (t.length !== 0) try {
			sessionStorage.setItem(e.NOTICES_KEY, JSON.stringify(t));
		} catch (e) {
			console.warn("Failed to persist cart restore notices:", e);
		}
	}
	storePendingContact(t) {
		if (t) try {
			sessionStorage.setItem(e.CONTACT_KEY, JSON.stringify(t));
		} catch (e) {
			console.warn("Failed to persist cart restore contact:", e);
		}
	}
	fillPendingContact() {
		let t = null;
		try {
			t = sessionStorage.getItem(e.CONTACT_KEY), sessionStorage.removeItem(e.CONTACT_KEY);
		} catch {
			return;
		}
		let n = null;
		try {
			n = t ? JSON.parse(t) : null;
		} catch {
			return;
		}
		let r = n ? $.clean(n.email, n.phone, n.phoneCountryCode) : null;
		r && this.prefill.fill(r);
	}
	showPendingNotices() {
		let t = [];
		try {
			let n = sessionStorage.getItem(e.NOTICES_KEY);
			sessionStorage.removeItem(e.NOTICES_KEY);
			let r = n ? JSON.parse(n) : [];
			t = Array.isArray(r) ? r : [];
		} catch {
			return;
		}
		t.forEach((e) => this.overlay.showBanner(Q.forNotice(e), Q.get("close")));
	}
}, t4 = class e {
	static TEXT = {
		en: { email: "Email" },
		nb: { email: "E-post" },
		sv: { email: "E-post" },
		da: { email: "E-mail" },
		de: { email: "E-Mail" }
	};
	static LOCALE_ALIASES = {
		no: "nb",
		nn: "nb"
	};
	static get(t) {
		return e.TEXT[e.locale()][t];
	}
	static locale() {
		let t = typeof document < "u" ? document.documentElement.lang.split("-")[0].toLowerCase() : "";
		for (let n of [t, rm.getUserLocale()]) {
			let t = e.LOCALE_ALIASES[n] ?? n;
			if (e.TEXT[t]) return t;
		}
		return "en";
	}
}, n4 = class e {
	static FIELD_ATTRIBUTE = "data-ei-search-email";
	static STORAGE_KEY = "ei_search_email";
	static STYLE_ID = "ei-search-email-style";
	static SEARCH_BOX_ID = "calendarInnerWrapper";
	static SEARCH_BUTTON = "[data-testid=\"search_button\"]";
	static CHECKOUT_PATH = /\/checkout(\/|$)/;
	static FIELD_CLASS = "sm:w-full bv:flex bv:min-h-[40px] bv:w-full bv:grid-cols-[max-content_1fr] bv:content-center bv:items-center bv:whitespace-nowrap bv:rounded-bv_inputRoundedCorners bv:border-bv_inputBorderWidth bv:border-solid bv:border-bv_formBorderColor bv:bg-bv_formBackground bv:px-[10px] bv:py-[5px] bv:text-left bv:font-bv_bodyFontFamily bv:text-bv_bodyFontSize bv:leading-bv_bodyLineHeight bv:text-bv_formColor bv:shadow-bv_inputTextBoxShadow bv:transition-[filter,background] bv:duration-200 bv:bv_small:w-full bv:hover:border-bv_inputBorderWidth! bv:hover:border-bv_inputBorderColor! bv:hover:bg-bv_formBackground! bv:hover:text-bv_formColor! bv:bv_large:mt-[20px]";
	static INPUT_STYLE = "flex:1 1 auto;min-width:0;width:100%;height:auto;margin:0;padding:0 0 0 8px;border:0;border-radius:0;background:transparent;box-shadow:none;outline:none;color:inherit;font:inherit";
	static CSS = `[${e.FIELD_ATTRIBUTE}]{cursor:text}[${e.FIELD_ATTRIBUTE}]:focus-within{outline:2px solid currentColor;outline-offset:-2px}[${e.FIELD_ATTRIBUTE}] input::placeholder{color:inherit;opacity:0.7}`;
	static ICON = "<svg data-prefix=\"far\" data-icon=\"envelope\" class=\"svg-inline--fa fa-envelope bv:text-[18px] bv:opacity-60\" role=\"img\" viewBox=\"0 0 512 512\" aria-hidden=\"true\"><path fill=\"currentColor\" d=\"M64 112c-8.8 0-16 7.2-16 16l0 22.1L220.5 291.7c20.7 17 50.4 17 71.1 0L464 150.1l0-22.1c0-8.8-7.2-16-16-16L64 112zM48 212.2L48 384c0 8.8 7.2 16 16 16l384 0c8.8 0 16-7.2 16-16l0-171.8L322 328.8c-38.4 31.5-93.7 31.5-132 0L48 212.2zM0 128C0 92.7 28.7 64 64 64l384 0c35.3 0 64 28.7 64 64l0 256c0 35.3-28.7 64-64 64L64 448c-35.3 0-64-28.7-64-64L0 128z\"></path></svg>";
	options;
	supabaseService;
	prefill = new $();
	field;
	observer;
	filledCheckoutField;
	isInitialized = !1;
	constructor(e) {
		this.options = e, this.supabaseService = new W(e.supabaseUrl, e.supabaseAnonKey);
	}
	async initialize() {
		return this.isInitialized || (this.isInitialized = !0, typeof window > "u" || typeof MutationObserver > "u") || !await this.isEnabled() || !this.isInitialized || (this.field = this.createField(), this.observer = new MutationObserver(() => this.sync()), this.observer.observe(document.body, {
			childList: !0,
			subtree: !0
		}), this.sync()), !0;
	}
	destroy() {
		this.observer?.disconnect(), this.observer = void 0, this.field?.remove(), this.field = void 0, this.filledCheckoutField = void 0, this.prefill.destroy(), this.isInitialized = !1;
	}
	static isRequested(e) {
		if (!e.checkoutCampaignId) return !1;
		let t = e.features?.searchEmail;
		return t === void 0 ? e.features?.abandonedCart === !0 : t === !0;
	}
	async isEnabled() {
		if (!e.isRequested(this.options)) return !1;
		let t = await this.supabaseService.getCheckoutCampaign(this.options.checkoutCampaignId);
		return t?.type === "bookvisit" && t.config?.bookvisit?.search_email === !0;
	}
	sync() {
		this.placeField(), this.fillCheckout();
	}
	placeField() {
		let t = this.field, n = document.getElementById(e.SEARCH_BOX_ID), r = n?.querySelector(e.SEARCH_BUTTON);
		if (!t || !n || !r) return;
		let i = r;
		for (; i.parentElement && i.parentElement !== n;) i = i.parentElement;
		(t.parentElement !== n || t.nextElementSibling !== i) && n.insertBefore(t, i);
	}
	fillCheckout() {
		if (!e.CHECKOUT_PATH.test(window.location.pathname)) return;
		let t = document.querySelector($.EMAIL_FIELD);
		if (!t || t === this.filledCheckoutField) return;
		let n = this.storedEmail();
		n && (this.filledCheckoutField = t, this.prefill.fill({ email: n }));
	}
	createField() {
		this.ensureStyle();
		let t = t4.get("email"), n = document.createElement("label");
		n.setAttribute(e.FIELD_ATTRIBUTE, ""), n.setAttribute(p.NO_CAPTURE_ATTRIBUTE, ""), n.className = e.FIELD_CLASS, n.innerHTML = e.ICON;
		let r = document.createElement("input");
		return r.type = "text", r.name = "ei-search-email", r.inputMode = "email", r.autocomplete = "email", r.spellcheck = !1, r.setAttribute("autocapitalize", "off"), r.setAttribute("aria-label", t), r.placeholder = t, r.style.cssText = e.INPUT_STYLE, r.value = this.storedEmail() ?? "", r.addEventListener("input", () => this.storeEmail(r.value)), n.appendChild(r), n;
	}
	storedEmail() {
		try {
			let t = sessionStorage.getItem(e.STORAGE_KEY);
			return $.clean(t, null, null)?.email ?? null;
		} catch {
			return null;
		}
	}
	storeEmail(t) {
		let n = $.clean(t, null, null)?.email;
		try {
			n ? sessionStorage.setItem(e.STORAGE_KEY, n) : sessionStorage.removeItem(e.STORAGE_KEY);
		} catch (e) {
			console.warn("Failed to persist search email:", e);
		}
	}
	ensureStyle() {
		if (document.getElementById(e.STYLE_ID)) return;
		let t = document.createElement("style");
		t.id = e.STYLE_ID, t.textContent = e.CSS, document.head.appendChild(t);
	}
}, r4 = class {
	options;
	tools = /* @__PURE__ */ new Map();
	_isInitialized = !1;
	constructor(e) {
		this.options = e;
	}
	async initialize() {
		if (this._isInitialized) return !0;
		try {
			c0({
				cookieDomain: this.options.cookieDomain,
				requireConsent: this.options.requireConsent,
				shareInsightsAcrossSubdomains: this.options.shareInsightsAcrossSubdomains
			}), ly({ enabled: !!this.options.features?.abandonedCart && this.options.features?.stayCapture !== !1 });
			let e = new u2(this.options);
			if (await e.initialize(), this.tools.set("linkTracking", e), this.options.features?.cartRestore) {
				let e = new e4(this.options);
				await e.initialize(), this.tools.set("cartRestore", e);
			}
			if (this.options.features?.abandonedCart) {
				let e = new s2(this.options);
				await e.initialize(), this.tools.set("abandonedCart", e);
			}
			if (n4.isRequested(this.options)) {
				let e = new n4(this.options);
				await e.initialize(), this.tools.set("searchEmail", e);
			}
			if (this.options.features?.organizationPipeline) {
				let e = new c2(this.options);
				await e.initialize(), this.tools.set("organizationPipeline", e);
			}
			if (this.options.features?.enhancedInsights) {
				let e = async () => {
					if (this.tools.has("enhancedInsights")) return;
					let e = new l2(this.options);
					await e.initialize(), this.tools.set("enhancedInsights", e);
				};
				X() && await e(), this.options.requireConsent && d_((t) => {
					if (t) e();
					else {
						let e = this.tools.get("enhancedInsights");
						e && (e.destroy(), e.clearData(), this.tools.delete("enhancedInsights"));
					}
				});
			}
			return this._isInitialized = !0, !0;
		} catch {
			return !1;
		}
	}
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
	setConsent(e) {
		e1(e);
	}
	destroy() {
		this.tools.forEach((e) => {
			e.destroy && e.destroy();
		}), this.tools.clear(), this._isInitialized = !1;
	}
	isInitialized() {
		return this._isInitialized;
	}
};
// src/index.ts
typeof window < "u" && (window.EkteIntelligensSDK = r4);
export { r4 as EkteIntelligensSDK };
