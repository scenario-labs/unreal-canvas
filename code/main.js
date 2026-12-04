// code-src/main.mjs
import { createElement as h, useEffect, useState } from "react";
import {
  registerNodeKind,
  baseNode,
  pin,
  getPlatform,
  loadSignal,
  useCanvasStore,
  useShallow,
  ParamRow,
  CustomSelect,
  CheckboxParamInput,
  NumericParamInput,
  useParamHelpers,
  sectionHeaderStyle,
  inputStyle
} from "@merlin/plugin-api";

// node_modules/@scenario-labs/sdk/internal/utils/uuid.mjs
var uuid4 = function() {
  const { crypto } = globalThis;
  if (crypto?.randomUUID) {
    uuid4 = crypto.randomUUID.bind(crypto);
    return crypto.randomUUID();
  }
  const u8 = new Uint8Array(1);
  const randomByte = crypto ? () => crypto.getRandomValues(u8)[0] : () => Math.random() * 255 & 255;
  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (+c ^ randomByte() & 15 >> +c / 4).toString(16));
};

// node_modules/@scenario-labs/sdk/internal/errors.mjs
function isAbortError(err) {
  return typeof err === "object" && err !== null && // Spec-compliant fetch implementations
  ("name" in err && err.name === "AbortError" || // Expo fetch
  "message" in err && String(err.message).includes("FetchRequestCanceledException"));
}
var castToError = (err) => {
  if (err instanceof Error)
    return err;
  if (typeof err === "object" && err !== null) {
    try {
      if (Object.prototype.toString.call(err) === "[object Error]") {
        const error = new Error(err.message, err.cause ? { cause: err.cause } : {});
        if (err.stack)
          error.stack = err.stack;
        if (err.cause && !error.cause)
          error.cause = err.cause;
        if (err.name)
          error.name = err.name;
        return error;
      }
    } catch {
    }
    try {
      return new Error(JSON.stringify(err));
    } catch {
    }
  }
  return new Error(err);
};

// node_modules/@scenario-labs/sdk/core/error.mjs
var ScenarioError = class extends Error {
};
var APIError = class _APIError extends ScenarioError {
  /** HTTP status for the response that caused the error */
  status;
  /** HTTP headers for the response that caused the error */
  headers;
  /** JSON body of the response that caused the error */
  error;
  constructor(status, error, message, headers) {
    super(`${_APIError.makeMessage(status, error, message)}`);
    this.status = status;
    this.headers = headers;
    this.error = error;
  }
  static makeMessage(status, error, message) {
    const msg = error?.message ? typeof error.message === "string" ? error.message : JSON.stringify(error.message) : error ? JSON.stringify(error) : message;
    if (status && msg) {
      return `${status} ${msg}`;
    }
    if (status) {
      return `${status} status code (no body)`;
    }
    if (msg) {
      return msg;
    }
    return "(no status code or body)";
  }
  static generate(status, errorResponse, message, headers) {
    if (!status || !headers) {
      return new APIConnectionError({ message, cause: castToError(errorResponse) });
    }
    const error = errorResponse;
    if (status === 400) {
      return new BadRequestError(status, error, message, headers);
    }
    if (status === 401) {
      return new AuthenticationError(status, error, message, headers);
    }
    if (status === 403) {
      return new PermissionDeniedError(status, error, message, headers);
    }
    if (status === 404) {
      return new NotFoundError(status, error, message, headers);
    }
    if (status === 409) {
      return new ConflictError(status, error, message, headers);
    }
    if (status === 422) {
      return new UnprocessableEntityError(status, error, message, headers);
    }
    if (status === 429) {
      return new RateLimitError(status, error, message, headers);
    }
    if (status >= 500) {
      return new InternalServerError(status, error, message, headers);
    }
    return new _APIError(status, error, message, headers);
  }
};
var APIUserAbortError = class extends APIError {
  constructor({ message } = {}) {
    super(void 0, void 0, message || "Request was aborted.", void 0);
  }
};
var APIConnectionError = class extends APIError {
  constructor({ message, cause }) {
    super(void 0, void 0, message || "Connection error.", void 0);
    if (cause)
      this.cause = cause;
  }
};
var APIConnectionTimeoutError = class extends APIConnectionError {
  constructor({ message } = {}) {
    super({ message: message ?? "Request timed out." });
  }
};
var BadRequestError = class extends APIError {
};
var AuthenticationError = class extends APIError {
};
var PermissionDeniedError = class extends APIError {
};
var NotFoundError = class extends APIError {
};
var ConflictError = class extends APIError {
};
var UnprocessableEntityError = class extends APIError {
};
var RateLimitError = class extends APIError {
};
var InternalServerError = class extends APIError {
};

// node_modules/@scenario-labs/sdk/internal/utils/values.mjs
var startsWithSchemeRegexp = /^[a-z][a-z0-9+.-]*:/i;
var isAbsoluteURL = (url) => {
  return startsWithSchemeRegexp.test(url);
};
var isArray = (val) => (isArray = Array.isArray, isArray(val));
var isReadonlyArray = isArray;
function maybeObj(x) {
  if (typeof x !== "object") {
    return {};
  }
  return x ?? {};
}
function omitUndefined(obj) {
  if (!obj)
    return {};
  return Object.fromEntries(Object.entries(obj).filter(([, value]) => value !== void 0));
}
function isEmptyObj(obj) {
  if (!obj)
    return true;
  for (const _k in obj)
    return false;
  return true;
}
function hasOwn(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key);
}
var validatePositiveInteger = (name, n) => {
  if (typeof n !== "number" || !Number.isInteger(n)) {
    throw new ScenarioError(`${name} must be an integer`);
  }
  if (n < 0) {
    throw new ScenarioError(`${name} must be a positive integer`);
  }
  return n;
};
var safeJSON = (text) => {
  try {
    return JSON.parse(text);
  } catch (err) {
    return void 0;
  }
};

// node_modules/@scenario-labs/sdk/internal/utils/sleep.mjs
var sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// node_modules/@scenario-labs/sdk/version.mjs
var VERSION = "3.6.0";

// node_modules/@scenario-labs/sdk/internal/detect-platform.mjs
function getDetectedPlatform() {
  if (typeof Deno !== "undefined" && Deno.build != null) {
    return "deno";
  }
  if (typeof EdgeRuntime !== "undefined") {
    return "edge";
  }
  if (Object.prototype.toString.call(typeof globalThis.process !== "undefined" ? globalThis.process : 0) === "[object process]") {
    return "node";
  }
  return "unknown";
}
var getPlatformProperties = () => {
  const detectedPlatform = getDetectedPlatform();
  if (detectedPlatform === "deno") {
    return {
      "X-Stainless-Lang": "js",
      "X-Stainless-Package-Version": VERSION,
      "X-Stainless-OS": normalizePlatform(Deno.build.os),
      "X-Stainless-Arch": normalizeArch(Deno.build.arch),
      "X-Stainless-Runtime": "deno",
      "X-Stainless-Runtime-Version": typeof Deno.version === "string" ? Deno.version : Deno.version?.deno ?? "unknown"
    };
  }
  if (typeof EdgeRuntime !== "undefined") {
    return {
      "X-Stainless-Lang": "js",
      "X-Stainless-Package-Version": VERSION,
      "X-Stainless-OS": "Unknown",
      "X-Stainless-Arch": `other:${EdgeRuntime}`,
      "X-Stainless-Runtime": "edge",
      "X-Stainless-Runtime-Version": globalThis.process.version
    };
  }
  if (detectedPlatform === "node") {
    return {
      "X-Stainless-Lang": "js",
      "X-Stainless-Package-Version": VERSION,
      "X-Stainless-OS": normalizePlatform(globalThis.process.platform ?? "unknown"),
      "X-Stainless-Arch": normalizeArch(globalThis.process.arch ?? "unknown"),
      "X-Stainless-Runtime": "node",
      "X-Stainless-Runtime-Version": globalThis.process.version ?? "unknown"
    };
  }
  const browserInfo = getBrowserInfo();
  if (browserInfo) {
    return {
      "X-Stainless-Lang": "js",
      "X-Stainless-Package-Version": VERSION,
      "X-Stainless-OS": "Unknown",
      "X-Stainless-Arch": "unknown",
      "X-Stainless-Runtime": `browser:${browserInfo.browser}`,
      "X-Stainless-Runtime-Version": browserInfo.version
    };
  }
  return {
    "X-Stainless-Lang": "js",
    "X-Stainless-Package-Version": VERSION,
    "X-Stainless-OS": "Unknown",
    "X-Stainless-Arch": "unknown",
    "X-Stainless-Runtime": "unknown",
    "X-Stainless-Runtime-Version": "unknown"
  };
};
function getBrowserInfo() {
  if (typeof navigator === "undefined" || !navigator) {
    return null;
  }
  const browserPatterns = [
    { key: "edge", pattern: /Edge(?:\W+(\d+)\.(\d+)(?:\.(\d+))?)?/ },
    { key: "ie", pattern: /MSIE(?:\W+(\d+)\.(\d+)(?:\.(\d+))?)?/ },
    { key: "ie", pattern: /Trident(?:.*rv\:(\d+)\.(\d+)(?:\.(\d+))?)?/ },
    { key: "chrome", pattern: /Chrome(?:\W+(\d+)\.(\d+)(?:\.(\d+))?)?/ },
    { key: "firefox", pattern: /Firefox(?:\W+(\d+)\.(\d+)(?:\.(\d+))?)?/ },
    { key: "safari", pattern: /(?:Version\W+(\d+)\.(\d+)(?:\.(\d+))?)?(?:\W+Mobile\S*)?\W+Safari/ }
  ];
  for (const { key, pattern } of browserPatterns) {
    const match = pattern.exec(navigator.userAgent);
    if (match) {
      const major = match[1] || 0;
      const minor = match[2] || 0;
      const patch = match[3] || 0;
      return { browser: key, version: `${major}.${minor}.${patch}` };
    }
  }
  return null;
}
var normalizeArch = (arch) => {
  if (arch === "x32")
    return "x32";
  if (arch === "x86_64" || arch === "x64")
    return "x64";
  if (arch === "arm")
    return "arm";
  if (arch === "aarch64" || arch === "arm64")
    return "arm64";
  if (arch)
    return `other:${arch}`;
  return "unknown";
};
var normalizePlatform = (platform) => {
  platform = platform.toLowerCase();
  if (platform.includes("ios"))
    return "iOS";
  if (platform === "android")
    return "Android";
  if (platform === "darwin")
    return "MacOS";
  if (platform === "win32")
    return "Windows";
  if (platform === "freebsd")
    return "FreeBSD";
  if (platform === "openbsd")
    return "OpenBSD";
  if (platform === "linux")
    return "Linux";
  if (platform)
    return `Other:${platform}`;
  return "Unknown";
};
var _platformHeaders;
var getPlatformHeaders = () => {
  return _platformHeaders ??= getPlatformProperties();
};

// node_modules/@scenario-labs/sdk/internal/shims.mjs
function getDefaultFetch() {
  if (typeof fetch !== "undefined") {
    return fetch;
  }
  throw new Error("`fetch` is not defined as a global; Either pass `fetch` to the client, `new Scenario({ fetch })` or polyfill the global, `globalThis.fetch = fetch`");
}
function makeReadableStream(...args) {
  const ReadableStream = globalThis.ReadableStream;
  if (typeof ReadableStream === "undefined") {
    throw new Error("`ReadableStream` is not defined as a global; You will need to polyfill it, `globalThis.ReadableStream = ReadableStream`");
  }
  return new ReadableStream(...args);
}
function ReadableStreamFrom(iterable) {
  let iter = Symbol.asyncIterator in iterable ? iterable[Symbol.asyncIterator]() : iterable[Symbol.iterator]();
  return makeReadableStream({
    start() {
    },
    async pull(controller) {
      const { done, value } = await iter.next();
      if (done) {
        controller.close();
      } else {
        controller.enqueue(value);
      }
    },
    async cancel() {
      await iter.return?.();
    }
  });
}
async function CancelReadableStream(stream) {
  if (stream === null || typeof stream !== "object")
    return;
  if (stream[Symbol.asyncIterator]) {
    await stream[Symbol.asyncIterator]().return?.();
    return;
  }
  const reader = stream.getReader();
  const cancelPromise = reader.cancel();
  reader.releaseLock();
  await cancelPromise;
}

// node_modules/@scenario-labs/sdk/internal/request-options.mjs
var FallbackEncoder = ({ headers, body }) => {
  return {
    bodyHeaders: {
      "content-type": "application/json"
    },
    body: JSON.stringify(body)
  };
};

// node_modules/@scenario-labs/sdk/internal/qs/formats.mjs
var default_format = "RFC3986";
var default_formatter = (v) => String(v);
var formatters = {
  RFC1738: (v) => String(v).replace(/%20/g, "+"),
  RFC3986: default_formatter
};
var RFC1738 = "RFC1738";

// node_modules/@scenario-labs/sdk/internal/qs/utils.mjs
var has = (obj, key) => (has = Object.hasOwn ?? Function.prototype.call.bind(Object.prototype.hasOwnProperty), has(obj, key));
var hex_table = /* @__PURE__ */ (() => {
  const array = [];
  for (let i = 0; i < 256; ++i) {
    array.push("%" + ((i < 16 ? "0" : "") + i.toString(16)).toUpperCase());
  }
  return array;
})();
var limit = 1024;
var encode = (str, _defaultEncoder, charset, _kind, format) => {
  if (str.length === 0) {
    return str;
  }
  let string = str;
  if (typeof str === "symbol") {
    string = Symbol.prototype.toString.call(str);
  } else if (typeof str !== "string") {
    string = String(str);
  }
  if (charset === "iso-8859-1") {
    return escape(string).replace(/%u[0-9a-f]{4}/gi, function($0) {
      return "%26%23" + parseInt($0.slice(2), 16) + "%3B";
    });
  }
  let out = "";
  for (let j = 0; j < string.length; j += limit) {
    const segment = string.length >= limit ? string.slice(j, j + limit) : string;
    const arr = [];
    for (let i = 0; i < segment.length; ++i) {
      let c = segment.charCodeAt(i);
      if (c === 45 || // -
      c === 46 || // .
      c === 95 || // _
      c === 126 || // ~
      c >= 48 && c <= 57 || // 0-9
      c >= 65 && c <= 90 || // a-z
      c >= 97 && c <= 122 || // A-Z
      format === RFC1738 && (c === 40 || c === 41)) {
        arr[arr.length] = segment.charAt(i);
        continue;
      }
      if (c < 128) {
        arr[arr.length] = hex_table[c];
        continue;
      }
      if (c < 2048) {
        arr[arr.length] = hex_table[192 | c >> 6] + hex_table[128 | c & 63];
        continue;
      }
      if (c < 55296 || c >= 57344) {
        arr[arr.length] = hex_table[224 | c >> 12] + hex_table[128 | c >> 6 & 63] + hex_table[128 | c & 63];
        continue;
      }
      i += 1;
      c = 65536 + ((c & 1023) << 10 | segment.charCodeAt(i) & 1023);
      arr[arr.length] = hex_table[240 | c >> 18] + hex_table[128 | c >> 12 & 63] + hex_table[128 | c >> 6 & 63] + hex_table[128 | c & 63];
    }
    out += arr.join("");
  }
  return out;
};
function is_buffer(obj) {
  if (!obj || typeof obj !== "object") {
    return false;
  }
  return !!(obj.constructor && obj.constructor.isBuffer && obj.constructor.isBuffer(obj));
}
function maybe_map(val, fn) {
  if (isArray(val)) {
    const mapped = [];
    for (let i = 0; i < val.length; i += 1) {
      mapped.push(fn(val[i]));
    }
    return mapped;
  }
  return fn(val);
}

// node_modules/@scenario-labs/sdk/internal/qs/stringify.mjs
var array_prefix_generators = {
  brackets(prefix) {
    return String(prefix) + "[]";
  },
  comma: "comma",
  indices(prefix, key) {
    return String(prefix) + "[" + key + "]";
  },
  repeat(prefix) {
    return String(prefix);
  }
};
var push_to_array = function(arr, value_or_array) {
  Array.prototype.push.apply(arr, isArray(value_or_array) ? value_or_array : [value_or_array]);
};
var toISOString;
var defaults = {
  addQueryPrefix: false,
  allowDots: false,
  allowEmptyArrays: false,
  arrayFormat: "indices",
  charset: "utf-8",
  charsetSentinel: false,
  delimiter: "&",
  encode: true,
  encodeDotInKeys: false,
  encoder: encode,
  encodeValuesOnly: false,
  format: default_format,
  formatter: default_formatter,
  /** @deprecated */
  indices: false,
  serializeDate(date) {
    return (toISOString ??= Function.prototype.call.bind(Date.prototype.toISOString))(date);
  },
  skipNulls: false,
  strictNullHandling: false
};
function is_non_nullish_primitive(v) {
  return typeof v === "string" || typeof v === "number" || typeof v === "boolean" || typeof v === "symbol" || typeof v === "bigint";
}
var sentinel = {};
function inner_stringify(object, prefix, generateArrayPrefix, commaRoundTrip, allowEmptyArrays, strictNullHandling, skipNulls, encodeDotInKeys, encoder, filter, sort, allowDots, serializeDate, format, formatter, encodeValuesOnly, charset, sideChannel) {
  let obj = object;
  let tmp_sc = sideChannel;
  let step = 0;
  let find_flag = false;
  while ((tmp_sc = tmp_sc.get(sentinel)) !== void 0 && !find_flag) {
    const pos = tmp_sc.get(object);
    step += 1;
    if (typeof pos !== "undefined") {
      if (pos === step) {
        throw new RangeError("Cyclic object value");
      } else {
        find_flag = true;
      }
    }
    if (typeof tmp_sc.get(sentinel) === "undefined") {
      step = 0;
    }
  }
  if (typeof filter === "function") {
    obj = filter(prefix, obj);
  } else if (obj instanceof Date) {
    obj = serializeDate?.(obj);
  } else if (generateArrayPrefix === "comma" && isArray(obj)) {
    obj = maybe_map(obj, function(value) {
      if (value instanceof Date) {
        return serializeDate?.(value);
      }
      return value;
    });
  }
  if (obj === null) {
    if (strictNullHandling) {
      return encoder && !encodeValuesOnly ? (
        // @ts-expect-error
        encoder(prefix, defaults.encoder, charset, "key", format)
      ) : prefix;
    }
    obj = "";
  }
  if (is_non_nullish_primitive(obj) || is_buffer(obj)) {
    if (encoder) {
      const key_value = encodeValuesOnly ? prefix : encoder(prefix, defaults.encoder, charset, "key", format);
      return [
        formatter?.(key_value) + "=" + // @ts-expect-error
        formatter?.(encoder(obj, defaults.encoder, charset, "value", format))
      ];
    }
    return [formatter?.(prefix) + "=" + formatter?.(String(obj))];
  }
  const values = [];
  if (typeof obj === "undefined") {
    return values;
  }
  let obj_keys;
  if (generateArrayPrefix === "comma" && isArray(obj)) {
    if (encodeValuesOnly && encoder) {
      obj = maybe_map(obj, encoder);
    }
    obj_keys = [{ value: obj.length > 0 ? obj.join(",") || null : void 0 }];
  } else if (isArray(filter)) {
    obj_keys = filter;
  } else {
    const keys = Object.keys(obj);
    obj_keys = sort ? keys.sort(sort) : keys;
  }
  const encoded_prefix = encodeDotInKeys ? String(prefix).replace(/\./g, "%2E") : String(prefix);
  const adjusted_prefix = commaRoundTrip && isArray(obj) && obj.length === 1 ? encoded_prefix + "[]" : encoded_prefix;
  if (allowEmptyArrays && isArray(obj) && obj.length === 0) {
    return adjusted_prefix + "[]";
  }
  for (let j = 0; j < obj_keys.length; ++j) {
    const key = obj_keys[j];
    const value = (
      // @ts-ignore
      typeof key === "object" && typeof key.value !== "undefined" ? key.value : obj[key]
    );
    if (skipNulls && value === null) {
      continue;
    }
    const encoded_key = allowDots && encodeDotInKeys ? key.replace(/\./g, "%2E") : key;
    const key_prefix = isArray(obj) ? typeof generateArrayPrefix === "function" ? generateArrayPrefix(adjusted_prefix, encoded_key) : adjusted_prefix : adjusted_prefix + (allowDots ? "." + encoded_key : "[" + encoded_key + "]");
    sideChannel.set(object, step);
    const valueSideChannel = /* @__PURE__ */ new WeakMap();
    valueSideChannel.set(sentinel, sideChannel);
    push_to_array(values, inner_stringify(
      value,
      key_prefix,
      generateArrayPrefix,
      commaRoundTrip,
      allowEmptyArrays,
      strictNullHandling,
      skipNulls,
      encodeDotInKeys,
      // @ts-ignore
      generateArrayPrefix === "comma" && encodeValuesOnly && isArray(obj) ? null : encoder,
      filter,
      sort,
      allowDots,
      serializeDate,
      format,
      formatter,
      encodeValuesOnly,
      charset,
      valueSideChannel
    ));
  }
  return values;
}
function normalize_stringify_options(opts = defaults) {
  if (typeof opts.allowEmptyArrays !== "undefined" && typeof opts.allowEmptyArrays !== "boolean") {
    throw new TypeError("`allowEmptyArrays` option can only be `true` or `false`, when provided");
  }
  if (typeof opts.encodeDotInKeys !== "undefined" && typeof opts.encodeDotInKeys !== "boolean") {
    throw new TypeError("`encodeDotInKeys` option can only be `true` or `false`, when provided");
  }
  if (opts.encoder !== null && typeof opts.encoder !== "undefined" && typeof opts.encoder !== "function") {
    throw new TypeError("Encoder has to be a function.");
  }
  const charset = opts.charset || defaults.charset;
  if (typeof opts.charset !== "undefined" && opts.charset !== "utf-8" && opts.charset !== "iso-8859-1") {
    throw new TypeError("The charset option must be either utf-8, iso-8859-1, or undefined");
  }
  let format = default_format;
  if (typeof opts.format !== "undefined") {
    if (!has(formatters, opts.format)) {
      throw new TypeError("Unknown format option provided.");
    }
    format = opts.format;
  }
  const formatter = formatters[format];
  let filter = defaults.filter;
  if (typeof opts.filter === "function" || isArray(opts.filter)) {
    filter = opts.filter;
  }
  let arrayFormat;
  if (opts.arrayFormat && opts.arrayFormat in array_prefix_generators) {
    arrayFormat = opts.arrayFormat;
  } else if ("indices" in opts) {
    arrayFormat = opts.indices ? "indices" : "repeat";
  } else {
    arrayFormat = defaults.arrayFormat;
  }
  if ("commaRoundTrip" in opts && typeof opts.commaRoundTrip !== "boolean") {
    throw new TypeError("`commaRoundTrip` must be a boolean, or absent");
  }
  const allowDots = typeof opts.allowDots === "undefined" ? !!opts.encodeDotInKeys === true ? true : defaults.allowDots : !!opts.allowDots;
  return {
    addQueryPrefix: typeof opts.addQueryPrefix === "boolean" ? opts.addQueryPrefix : defaults.addQueryPrefix,
    // @ts-ignore
    allowDots,
    allowEmptyArrays: typeof opts.allowEmptyArrays === "boolean" ? !!opts.allowEmptyArrays : defaults.allowEmptyArrays,
    arrayFormat,
    charset,
    charsetSentinel: typeof opts.charsetSentinel === "boolean" ? opts.charsetSentinel : defaults.charsetSentinel,
    commaRoundTrip: !!opts.commaRoundTrip,
    delimiter: typeof opts.delimiter === "undefined" ? defaults.delimiter : opts.delimiter,
    encode: typeof opts.encode === "boolean" ? opts.encode : defaults.encode,
    encodeDotInKeys: typeof opts.encodeDotInKeys === "boolean" ? opts.encodeDotInKeys : defaults.encodeDotInKeys,
    encoder: typeof opts.encoder === "function" ? opts.encoder : defaults.encoder,
    encodeValuesOnly: typeof opts.encodeValuesOnly === "boolean" ? opts.encodeValuesOnly : defaults.encodeValuesOnly,
    filter,
    format,
    formatter,
    serializeDate: typeof opts.serializeDate === "function" ? opts.serializeDate : defaults.serializeDate,
    skipNulls: typeof opts.skipNulls === "boolean" ? opts.skipNulls : defaults.skipNulls,
    // @ts-ignore
    sort: typeof opts.sort === "function" ? opts.sort : null,
    strictNullHandling: typeof opts.strictNullHandling === "boolean" ? opts.strictNullHandling : defaults.strictNullHandling
  };
}
function stringify(object, opts = {}) {
  let obj = object;
  const options = normalize_stringify_options(opts);
  let obj_keys;
  let filter;
  if (typeof options.filter === "function") {
    filter = options.filter;
    obj = filter("", obj);
  } else if (isArray(options.filter)) {
    filter = options.filter;
    obj_keys = filter;
  }
  const keys = [];
  if (typeof obj !== "object" || obj === null) {
    return "";
  }
  const generateArrayPrefix = array_prefix_generators[options.arrayFormat];
  const commaRoundTrip = generateArrayPrefix === "comma" && options.commaRoundTrip;
  if (!obj_keys) {
    obj_keys = Object.keys(obj);
  }
  if (options.sort) {
    obj_keys.sort(options.sort);
  }
  const sideChannel = /* @__PURE__ */ new WeakMap();
  for (let i = 0; i < obj_keys.length; ++i) {
    const key = obj_keys[i];
    if (options.skipNulls && obj[key] === null) {
      continue;
    }
    push_to_array(keys, inner_stringify(
      obj[key],
      key,
      // @ts-expect-error
      generateArrayPrefix,
      commaRoundTrip,
      options.allowEmptyArrays,
      options.strictNullHandling,
      options.skipNulls,
      options.encodeDotInKeys,
      options.encode ? options.encoder : null,
      options.filter,
      options.sort,
      options.allowDots,
      options.serializeDate,
      options.format,
      options.formatter,
      options.encodeValuesOnly,
      options.charset,
      sideChannel
    ));
  }
  const joined = keys.join(options.delimiter);
  let prefix = options.addQueryPrefix === true ? "?" : "";
  if (options.charsetSentinel) {
    if (options.charset === "iso-8859-1") {
      prefix += "utf8=%26%2310003%3B&";
    } else {
      prefix += "utf8=%E2%9C%93&";
    }
  }
  return joined.length > 0 ? prefix + joined : "";
}

// node_modules/@scenario-labs/sdk/internal/utils/query.mjs
function stringifyQuery(query) {
  return stringify(query, { arrayFormat: "comma" });
}

// node_modules/@scenario-labs/sdk/internal/utils/log.mjs
var levelNumbers = {
  off: 0,
  error: 200,
  warn: 300,
  info: 400,
  debug: 500
};
var parseLogLevel = (maybeLevel, sourceName, client) => {
  if (!maybeLevel) {
    return void 0;
  }
  if (hasOwn(levelNumbers, maybeLevel)) {
    return maybeLevel;
  }
  loggerFor(client).warn(`${sourceName} was set to ${JSON.stringify(maybeLevel)}, expected one of ${JSON.stringify(Object.keys(levelNumbers))}`);
  return void 0;
};
function noop() {
}
function makeLogFn(fnLevel, logger, logLevel) {
  if (!logger || levelNumbers[fnLevel] > levelNumbers[logLevel]) {
    return noop;
  } else {
    return logger[fnLevel].bind(logger);
  }
}
var noopLogger = {
  error: noop,
  warn: noop,
  info: noop,
  debug: noop
};
var cachedLoggers = /* @__PURE__ */ new WeakMap();
function loggerFor(client) {
  const logger = client.logger;
  const logLevel = client.logLevel ?? "off";
  if (!logger) {
    return noopLogger;
  }
  const cachedLogger = cachedLoggers.get(logger);
  if (cachedLogger && cachedLogger[0] === logLevel) {
    return cachedLogger[1];
  }
  const levelLogger = {
    error: makeLogFn("error", logger, logLevel),
    warn: makeLogFn("warn", logger, logLevel),
    info: makeLogFn("info", logger, logLevel),
    debug: makeLogFn("debug", logger, logLevel)
  };
  cachedLoggers.set(logger, [logLevel, levelLogger]);
  return levelLogger;
}
var formatRequestDetails = (details) => {
  if (details.options) {
    details.options = { ...details.options };
    delete details.options["headers"];
  }
  if (details.headers) {
    details.headers = Object.fromEntries((details.headers instanceof Headers ? [...details.headers] : Object.entries(details.headers)).map(([name, value]) => [
      name,
      name.toLowerCase() === "authorization" || name.toLowerCase() === "api-key" || name.toLowerCase() === "x-api-key" || name.toLowerCase() === "cookie" || name.toLowerCase() === "set-cookie" ? "***" : value
    ]));
  }
  if ("retryOfRequestLogID" in details) {
    if (details.retryOfRequestLogID) {
      details.retryOf = details.retryOfRequestLogID;
    }
    delete details.retryOfRequestLogID;
  }
  return details;
};

// node_modules/@scenario-labs/sdk/internal/parse.mjs
async function defaultParseResponse(client, props) {
  const { response, requestLogID, retryOfRequestLogID, startTime } = props;
  const body = await (async () => {
    if (response.status === 204) {
      return null;
    }
    if (props.options.__binaryResponse) {
      return response;
    }
    const contentType = response.headers.get("content-type");
    const mediaType = contentType?.split(";")[0]?.trim();
    const isJSON = mediaType?.includes("application/json") || mediaType?.endsWith("+json");
    if (isJSON) {
      const contentLength = response.headers.get("content-length");
      if (contentLength === "0") {
        return void 0;
      }
      const json = await response.json();
      return json;
    }
    const text = await response.text();
    return text;
  })();
  loggerFor(client).debug(`[${requestLogID}] response parsed`, formatRequestDetails({
    retryOfRequestLogID,
    url: response.url,
    status: response.status,
    body,
    durationMs: Date.now() - startTime
  }));
  return body;
}

// node_modules/@scenario-labs/sdk/core/api-promise.mjs
var APIPromise = class _APIPromise extends Promise {
  responsePromise;
  parseResponse;
  parsedPromise;
  #client;
  constructor(client, responsePromise, parseResponse = defaultParseResponse) {
    super((resolve) => {
      resolve(null);
    });
    this.responsePromise = responsePromise;
    this.parseResponse = parseResponse;
    this.#client = client;
  }
  _thenUnwrap(transform) {
    return new _APIPromise(this.#client, this.responsePromise, async (client, props) => transform(await this.parseResponse(client, props), props));
  }
  /**
   * Gets the raw `Response` instance instead of parsing the response
   * data.
   *
   * If you want to parse the response body but still get the `Response`
   * instance, you can use {@link withResponse()}.
   *
   * 👋 Getting the wrong TypeScript type for `Response`?
   * Try setting `"moduleResolution": "NodeNext"` or add `"lib": ["DOM"]`
   * to your `tsconfig.json`.
   */
  asResponse() {
    return this.responsePromise.then((p) => p.response);
  }
  /**
   * Gets the parsed response data and the raw `Response` instance.
   *
   * If you just want to get the raw `Response` instance without parsing it,
   * you can use {@link asResponse()}.
   *
   * 👋 Getting the wrong TypeScript type for `Response`?
   * Try setting `"moduleResolution": "NodeNext"` or add `"lib": ["DOM"]`
   * to your `tsconfig.json`.
   */
  async withResponse() {
    const [data, response] = await Promise.all([this.parse(), this.asResponse()]);
    return { data, response };
  }
  parse() {
    if (!this.parsedPromise) {
      this.parsedPromise = this.responsePromise.then((data) => this.parseResponse(this.#client, data));
    }
    return this.parsedPromise;
  }
  then(onfulfilled, onrejected) {
    return this.parse().then(onfulfilled, onrejected);
  }
  catch(onrejected) {
    return this.parse().catch(onrejected);
  }
  finally(onfinally) {
    return this.parse().finally(onfinally);
  }
};

// node_modules/@scenario-labs/sdk/core/pagination.mjs
var AbstractPage = class {
  #client;
  options;
  response;
  body;
  constructor(client, response, body, options) {
    this.#client = client;
    this.options = options;
    this.response = response;
    this.body = body;
  }
  hasNextPage() {
    const items = this.getPaginatedItems();
    if (!items.length)
      return false;
    return this.nextPageRequestOptions() != null;
  }
  async getNextPage() {
    const nextOptions = this.nextPageRequestOptions();
    if (!nextOptions) {
      throw new ScenarioError("No next page expected; please check `.hasNextPage()` before calling `.getNextPage()`.");
    }
    return await this.#client.requestAPIList(this.constructor, nextOptions);
  }
  async *iterPages() {
    let page = this;
    yield page;
    while (page.hasNextPage()) {
      page = await page.getNextPage();
      yield page;
    }
  }
  async *[Symbol.asyncIterator]() {
    for await (const page of this.iterPages()) {
      for (const item of page.getPaginatedItems()) {
        yield item;
      }
    }
  }
};
var PagePromise = class extends APIPromise {
  constructor(client, request, Page) {
    super(client, request, async (client2, props) => new Page(client2, props.response, await defaultParseResponse(client2, props), props.options));
  }
  /**
   * Allow auto-paginating iteration on an unawaited list call, eg:
   *
   *    for await (const item of client.items.list()) {
   *      console.log(item)
   *    }
   */
  async *[Symbol.asyncIterator]() {
    const page = await this;
    for await (const item of page) {
      yield item;
    }
  }
};
var AssetsCursor = class extends AbstractPage {
  assets;
  nextPaginationToken;
  constructor(client, response, body, options) {
    super(client, response, body, options);
    this.assets = body.assets || [];
    this.nextPaginationToken = body.nextPaginationToken || "";
  }
  getPaginatedItems() {
    return this.assets ?? [];
  }
  hasNextPage() {
    return this.nextPageRequestOptions() != null;
  }
  nextPageRequestOptions() {
    const cursor = this.nextPaginationToken;
    if (!cursor) {
      return null;
    }
    return {
      ...this.options,
      query: {
        ...maybeObj(this.options.query),
        paginationToken: cursor
      }
    };
  }
};
var SnapshotsCursor = class extends AbstractPage {
  nextPaginationToken;
  snapshots;
  constructor(client, response, body, options) {
    super(client, response, body, options);
    this.nextPaginationToken = body.nextPaginationToken || "";
    this.snapshots = body.snapshots || [];
  }
  getPaginatedItems() {
    return this.snapshots ?? [];
  }
  hasNextPage() {
    return this.nextPageRequestOptions() != null;
  }
  nextPageRequestOptions() {
    const cursor = this.nextPaginationToken;
    if (!cursor) {
      return null;
    }
    return {
      ...this.options,
      query: {
        ...maybeObj(this.options.query),
        paginationToken: cursor
      }
    };
  }
};
var CollectionsCursor = class extends AbstractPage {
  collections;
  nextPaginationToken;
  constructor(client, response, body, options) {
    super(client, response, body, options);
    this.collections = body.collections || [];
    this.nextPaginationToken = body.nextPaginationToken || "";
  }
  getPaginatedItems() {
    return this.collections ?? [];
  }
  hasNextPage() {
    return this.nextPageRequestOptions() != null;
  }
  nextPageRequestOptions() {
    const cursor = this.nextPaginationToken;
    if (!cursor) {
      return null;
    }
    return {
      ...this.options,
      query: {
        ...maybeObj(this.options.query),
        paginationToken: cursor
      }
    };
  }
};
var JobsCursor = class extends AbstractPage {
  jobs;
  nextPaginationToken;
  constructor(client, response, body, options) {
    super(client, response, body, options);
    this.jobs = body.jobs || [];
    this.nextPaginationToken = body.nextPaginationToken || "";
  }
  getPaginatedItems() {
    return this.jobs ?? [];
  }
  hasNextPage() {
    return this.nextPageRequestOptions() != null;
  }
  nextPageRequestOptions() {
    const cursor = this.nextPaginationToken;
    if (!cursor) {
      return null;
    }
    return {
      ...this.options,
      query: {
        ...maybeObj(this.options.query),
        paginationToken: cursor
      }
    };
  }
};
var ModelsCursor = class extends AbstractPage {
  models;
  nextPaginationToken;
  constructor(client, response, body, options) {
    super(client, response, body, options);
    this.models = body.models || [];
    this.nextPaginationToken = body.nextPaginationToken || "";
  }
  getPaginatedItems() {
    return this.models ?? [];
  }
  hasNextPage() {
    return this.nextPageRequestOptions() != null;
  }
  nextPageRequestOptions() {
    const cursor = this.nextPaginationToken;
    if (!cursor) {
      return null;
    }
    return {
      ...this.options,
      query: {
        ...maybeObj(this.options.query),
        paginationToken: cursor
      }
    };
  }
};
var TagsCursor = class extends AbstractPage {
  nextPaginationToken;
  tags;
  constructor(client, response, body, options) {
    super(client, response, body, options);
    this.nextPaginationToken = body.nextPaginationToken || "";
    this.tags = body.tags || [];
  }
  getPaginatedItems() {
    return this.tags ?? [];
  }
  hasNextPage() {
    return this.nextPageRequestOptions() != null;
  }
  nextPageRequestOptions() {
    const cursor = this.nextPaginationToken;
    if (!cursor) {
      return null;
    }
    return {
      ...this.options,
      query: {
        ...maybeObj(this.options.query),
        paginationToken: cursor
      }
    };
  }
};
var WorkflowsCursor = class extends AbstractPage {
  nextPaginationToken;
  workflows;
  constructor(client, response, body, options) {
    super(client, response, body, options);
    this.nextPaginationToken = body.nextPaginationToken || "";
    this.workflows = body.workflows || [];
  }
  getPaginatedItems() {
    return this.workflows ?? [];
  }
  hasNextPage() {
    return this.nextPageRequestOptions() != null;
  }
  nextPageRequestOptions() {
    const cursor = this.nextPaginationToken;
    if (!cursor) {
      return null;
    }
    return {
      ...this.options,
      query: {
        ...maybeObj(this.options.query),
        paginationToken: cursor
      }
    };
  }
};
var ProjectsCursor = class extends AbstractPage {
  nextPaginationToken;
  projects;
  constructor(client, response, body, options) {
    super(client, response, body, options);
    this.nextPaginationToken = body.nextPaginationToken || "";
    this.projects = body.projects || [];
  }
  getPaginatedItems() {
    return this.projects ?? [];
  }
  hasNextPage() {
    return this.nextPageRequestOptions() != null;
  }
  nextPageRequestOptions() {
    const cursor = this.nextPaginationToken;
    if (!cursor) {
      return null;
    }
    return {
      ...this.options,
      query: {
        ...maybeObj(this.options.query),
        paginationToken: cursor
      }
    };
  }
};
var ItemsCursor = class extends AbstractPage {
  items;
  nextPaginationToken;
  constructor(client, response, body, options) {
    super(client, response, body, options);
    this.items = body.items || [];
    this.nextPaginationToken = body.nextPaginationToken || "";
  }
  getPaginatedItems() {
    return this.items ?? [];
  }
  hasNextPage() {
    return this.nextPageRequestOptions() != null;
  }
  nextPageRequestOptions() {
    const cursor = this.nextPaginationToken;
    if (!cursor) {
      return null;
    }
    return {
      ...this.options,
      query: {
        ...maybeObj(this.options.query),
        paginationToken: cursor
      }
    };
  }
};
var RecommendationsCursor = class extends AbstractPage {
  models;
  nextToken;
  constructor(client, response, body, options) {
    super(client, response, body, options);
    this.models = body.models || [];
    this.nextToken = body.nextToken || "";
  }
  getPaginatedItems() {
    return this.models ?? [];
  }
  hasNextPage() {
    return this.nextPageRequestOptions() != null;
  }
  nextPageRequestOptions() {
    const cursor = this.nextToken;
    if (!cursor) {
      return null;
    }
    return {
      ...this.options,
      query: {
        ...maybeObj(this.options.query),
        nextToken: cursor
      }
    };
  }
};
var SearchHitsOffset = class extends AbstractPage {
  estimatedTotalHits;
  hits;
  offset;
  constructor(client, response, body, options) {
    super(client, response, body, options);
    this.estimatedTotalHits = body.estimatedTotalHits || 0;
    this.hits = body.hits || [];
    this.offset = body.offset || 0;
  }
  getPaginatedItems() {
    return this.hits ?? [];
  }
  nextPageRequestOptions() {
    const offset = this.offset ?? 0;
    const length = this.getPaginatedItems().length;
    const currentCount = offset + length;
    const totalCount = this.estimatedTotalHits;
    if (!totalCount) {
      return null;
    }
    if (currentCount < totalCount) {
      return {
        ...this.options,
        body: {
          ...maybeObj(this.options.body),
          offset: currentCount
        }
      };
    }
    return null;
  }
};

// node_modules/@scenario-labs/sdk/internal/uploads.mjs
var checkFileSupport = () => {
  if (typeof File === "undefined") {
    const { process } = globalThis;
    const isOldNode = typeof process?.versions?.node === "string" && parseInt(process.versions.node.split(".")) < 20;
    throw new Error("`File` is not defined as a global, which is required for file uploads." + (isOldNode ? " Update to Node 20 LTS or newer, or set `globalThis.File` to `import('node:buffer').File`." : ""));
  }
};
function makeFile(fileBits, fileName, options) {
  checkFileSupport();
  return new File(fileBits, fileName ?? "unknown_file", options);
}
function getName(value) {
  return (typeof value === "object" && value !== null && ("name" in value && value.name && String(value.name) || "url" in value && value.url && String(value.url) || "filename" in value && value.filename && String(value.filename) || "path" in value && value.path && String(value.path)) || "").split(/[\\/]/).pop() || void 0;
}
var isAsyncIterable = (value) => value != null && typeof value === "object" && typeof value[Symbol.asyncIterator] === "function";

// node_modules/@scenario-labs/sdk/internal/to-file.mjs
var isBlobLike = (value) => value != null && typeof value === "object" && typeof value.size === "number" && typeof value.type === "string" && typeof value.text === "function" && typeof value.slice === "function" && typeof value.arrayBuffer === "function";
var isFileLike = (value) => value != null && typeof value === "object" && typeof value.name === "string" && typeof value.lastModified === "number" && isBlobLike(value);
var isResponseLike = (value) => value != null && typeof value === "object" && typeof value.url === "string" && typeof value.blob === "function";
async function toFile(value, name, options) {
  checkFileSupport();
  value = await value;
  if (isFileLike(value)) {
    if (value instanceof File) {
      return value;
    }
    return makeFile([await value.arrayBuffer()], value.name);
  }
  if (isResponseLike(value)) {
    const blob = await value.blob();
    name ||= new URL(value.url).pathname.split(/[\\/]/).pop();
    return makeFile(await getBytes(blob), name, options);
  }
  const parts = await getBytes(value);
  name ||= getName(value);
  if (!options?.type) {
    const type = parts.find((part) => typeof part === "object" && "type" in part && part.type);
    if (typeof type === "string") {
      options = { ...options, type };
    }
  }
  return makeFile(parts, name, options);
}
async function getBytes(value) {
  let parts = [];
  if (typeof value === "string" || ArrayBuffer.isView(value) || // includes Uint8Array, Buffer, etc.
  value instanceof ArrayBuffer) {
    parts.push(value);
  } else if (isBlobLike(value)) {
    parts.push(value instanceof Blob ? value : await value.arrayBuffer());
  } else if (isAsyncIterable(value)) {
    for await (const chunk of value) {
      parts.push(...await getBytes(chunk));
    }
  } else {
    const constructor = value?.constructor?.name;
    throw new Error(`Unexpected data type: ${typeof value}${constructor ? `; constructor: ${constructor}` : ""}${propsForError(value)}`);
  }
  return parts;
}
function propsForError(value) {
  if (typeof value !== "object" || value === null)
    return "";
  const props = Object.getOwnPropertyNames(value);
  return `; props: [${props.map((p) => `"${p}"`).join(", ")}]`;
}

// node_modules/@scenario-labs/sdk/core/resource.mjs
var APIResource = class {
  _client;
  constructor(client) {
    this._client = client;
  }
};

// node_modules/@scenario-labs/sdk/internal/utils/path.mjs
function encodeURIPath(str) {
  return str.replace(/[^A-Za-z0-9\-._~!$&'()*+,;=:@]+/g, encodeURIComponent);
}
var EMPTY = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.create(null));
var createPathTagFunction = (pathEncoder = encodeURIPath) => function path2(statics, ...params) {
  if (statics.length === 1)
    return statics[0];
  let postPath = false;
  const invalidSegments = [];
  const path3 = statics.reduce((previousValue, currentValue, index) => {
    if (/[?#]/.test(currentValue)) {
      postPath = true;
    }
    const value = params[index];
    let encoded = (postPath ? encodeURIComponent : pathEncoder)("" + value);
    if (index !== params.length && (value == null || typeof value === "object" && // handle values from other realms
    value.toString === Object.getPrototypeOf(Object.getPrototypeOf(value.hasOwnProperty ?? EMPTY) ?? EMPTY)?.toString)) {
      encoded = value + "";
      invalidSegments.push({
        start: previousValue.length + currentValue.length,
        length: encoded.length,
        error: `Value of type ${Object.prototype.toString.call(value).slice(8, -1)} is not a valid path parameter`
      });
    }
    return previousValue + currentValue + (index === params.length ? "" : encoded);
  }, "");
  const pathOnly = path3.split(/[?#]/, 1)[0];
  const invalidSegmentPattern = /(?<=^|\/)(?:\.|%2e){1,2}(?=\/|$)/gi;
  let match;
  while ((match = invalidSegmentPattern.exec(pathOnly)) !== null) {
    invalidSegments.push({
      start: match.index,
      length: match[0].length,
      error: `Value "${match[0]}" can't be safely passed as a path parameter`
    });
  }
  invalidSegments.sort((a, b) => a.start - b.start);
  if (invalidSegments.length > 0) {
    let lastEnd = 0;
    const underline = invalidSegments.reduce((acc, segment) => {
      const spaces = " ".repeat(segment.start - lastEnd);
      const arrows = "^".repeat(segment.length);
      lastEnd = segment.start + segment.length;
      return acc + spaces + arrows;
    }, "");
    throw new ScenarioError(`Path parameters result in path with invalid segments:
${invalidSegments.map((e) => e.error).join("\n")}
${path3}
${underline}`);
  }
  return path3;
};
var path = /* @__PURE__ */ createPathTagFunction(encodeURIPath);

// node_modules/@scenario-labs/sdk/resources/assets/download.mjs
var Download = class extends APIResource {
  /**
   * Retrieve the status and the url of a batch download assets request
   */
  getStatus(jobID, query = {}, options) {
    return this._client.get(path`/assets/download/${jobID}`, {
      ...options,
      query: { ...query, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Request a link to download the given `assetId` in the given `targetFormat`
   */
  request(assetID, params, options) {
    const { projectId, ...body } = params;
    return this._client.post(path`/assets/${assetID}/download`, {
      body,
      ...options,
      query: { projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Request a link to batch download assets (batch limited to 1000 assets)
   */
  requestBatch(params, options) {
    const { dryRun, projectId, ...body } = params;
    return this._client.post("/assets/download", {
      body,
      ...options,
      query: { dryRun, projectId, ...omitUndefined(options?.query) }
    });
  }
};

// node_modules/@scenario-labs/sdk/resources/assets/assets.mjs
var Assets = class extends APIResource {
  download = new Download(this._client);
  /**
   * Get the details of an asset. Supports both public access (via the
   * `Authorization` header set to `public-auth-token`) and authenticated user access
   * (including API keys).
   */
  retrieve(assetID, query = {}, options) {
    return this._client.get(path`/assets/${assetID}`, {
      ...options,
      query: { ...query, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Update a canvas asset
   */
  update(assetID, params, options) {
    const { originalAssets, projectId, ...body } = params;
    return this._client.put(path`/assets/${assetID}`, {
      body,
      ...options,
      query: { originalAssets, projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * List assets of a project team. Supports both public access (via the
   * `Authorization` header set to `public-auth-token`) and authenticated user access
   * (including API keys).
   */
  list(query = {}, options) {
    return this._client.getAPIList("/assets", AssetsCursor, {
      ...options,
      query: { ...query, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Delete multiple assets
   */
  deleteMultiple(params, options) {
    const { projectId, ...body } = params;
    return this._client.delete("/assets", {
      body,
      ...options,
      query: { projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Duplicate an asset
   */
  duplicate(assetID, params, options) {
    const { originalAssets, projectId, ...body } = params;
    return this._client.post(path`/assets/${assetID}/copy`, {
      body,
      ...options,
      query: { originalAssets, projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Get multiple assets by their IDs
   */
  getBulk(params, options) {
    const { originalAssets, projectId, ...body } = params;
    return this._client.post("/assets/get-bulk", {
      body,
      ...options,
      query: { originalAssets, projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * List snapshots of a canvas type asset
   */
  listSnapshots(assetID, query = {}, options) {
    return this._client.getAPIList(path`/assets/${assetID}/snapshots`, SnapshotsCursor, { ...options, query: { ...query, ...omitUndefined(options?.query) } });
  }
  /**
   * Lock a canvas
   */
  lock(assetID, params, options) {
    const { originalAssets, projectId, ...body } = params;
    return this._client.put(path`/assets/${assetID}/lock`, {
      body,
      ...options,
      query: { originalAssets, projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Restore assets deleted within the Bin retention period: 30 days, or the period
   * an Enterprise team or project sets, from 15 to 180 days. Tags and collections
   * are not restored. Max plan and above only.
   */
  restoreMultiple(params, options) {
    const { projectId, ...body } = params;
    return this._client.post("/assets/restore", {
      body,
      ...options,
      query: { projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Unlock a canvas
   */
  unlock(assetID, params, options) {
    const { originalAssets, projectId, ...body } = params;
    return this._client.put(path`/assets/${assetID}/unlock`, {
      body,
      ...options,
      query: { originalAssets, projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Add/delete tags on a specific asset
   */
  updateTags(assetID, params, options) {
    const { projectId, ...body } = params;
    return this._client.put(path`/assets/${assetID}/tags`, {
      body,
      ...options,
      query: { projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Upload an image or canvas
   */
  upload(params, options) {
    const { originalAssets, projectId, ...body } = params;
    return this._client.post("/assets", {
      body,
      ...options,
      query: { originalAssets, projectId, ...omitUndefined(options?.query) }
    });
  }
};
Assets.Download = Download;

// node_modules/@scenario-labs/sdk/resources/collections/assets.mjs
var Assets2 = class extends APIResource {
  /**
   * Add assets to a specific collection
   */
  add(collectionID, params, options) {
    const { projectId, ...body } = params;
    return this._client.put(path`/collections/${collectionID}/assets`, {
      body,
      ...options,
      query: { projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Remove assets from a specific collection
   */
  remove(collectionID, params, options) {
    const { projectId, ...body } = params;
    return this._client.delete(path`/collections/${collectionID}/assets`, {
      body,
      ...options,
      query: { projectId, ...omitUndefined(options?.query) }
    });
  }
};

// node_modules/@scenario-labs/sdk/resources/collections/models.mjs
var Models = class extends APIResource {
  /**
   * Add models to a specific collection
   */
  add(collectionID, params, options) {
    const { projectId, ...body } = params;
    return this._client.put(path`/collections/${collectionID}/models`, {
      body,
      ...options,
      query: { projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Remove models from a specific collection
   */
  remove(collectionID, params, options) {
    const { projectId, ...body } = params;
    return this._client.delete(path`/collections/${collectionID}/models`, {
      body,
      ...options,
      query: { projectId, ...omitUndefined(options?.query) }
    });
  }
};

// node_modules/@scenario-labs/sdk/resources/collections/collections.mjs
var Collections = class extends APIResource {
  assets = new Assets2(this._client);
  models = new Models(this._client);
  /**
   * Create a new collection
   */
  create(params, options) {
    const { projectId, ...body } = params;
    return this._client.post("/collections", {
      body,
      ...options,
      query: { projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Get the details of a collection
   */
  retrieve(collectionID, query = {}, options) {
    return this._client.get(path`/collections/${collectionID}`, {
      ...options,
      query: { ...query, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Update the name and/or thumbnail of a Collection
   */
  update(collectionID, params, options) {
    const { projectId, ...body } = params;
    return this._client.put(path`/collections/${collectionID}`, {
      body,
      ...options,
      query: { projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * List collections of a team
   */
  list(query = {}, options) {
    return this._client.getAPIList("/collections", CollectionsCursor, {
      ...options,
      query: { ...query, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Delete a collection
   */
  delete(collectionID, params = {}, options) {
    const { projectId } = params ?? {};
    return this._client.delete(path`/collections/${collectionID}`, {
      ...options,
      query: { projectId, ...omitUndefined(options?.query) }
    });
  }
};
Collections.Assets = Assets2;
Collections.Models = Models;

// node_modules/@scenario-labs/sdk/resources/generate.mjs
var Generate = class extends APIResource {
  /**
   * Caption image(s)
   */
  caption(params, options) {
    const { dryRun, projectId, ...body } = params;
    return this._client.post("/generate/caption", {
      body,
      ...options,
      query: { dryRun, projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Describe the style of the given images or models.
   */
  describeStyle(params, options) {
    const { dryRun, projectId, ...body } = params;
    return this._client.post("/generate/describe-style", {
      body,
      ...options,
      query: { dryRun, projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Advanced precision in image generation by transforming visual data from input
   * images into mode maps.
   */
  detect(params, options) {
    const { dryRun, originalAssets, projectId, ...body } = params;
    return this._client.post("/generate/detect", {
      body,
      ...options,
      query: { dryRun, originalAssets, projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Get embeddings from text
   */
  embed(params, options) {
    const { dryRun, originalAssets, projectId, ...body } = params;
    return this._client.post("/generate/embed", {
      body,
      ...options,
      query: { dryRun, originalAssets, projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Check prompts and/or existing assets against the team's enabled IP-detection
   * filters, without generating anything. Advisory only: the call never blocks and
   * nothing is stored. The payload is analyzed as ONE input set, so the answer is a
   * single merged verdict — call the route once per item to know which item trips a
   * filter. Videos are analyzed through their extracted frames; audio and 3d assets
   * are returned in `skippedAssetIds` and are never checked. Available on the
   * Enterprise plan only; a team with no enabled filter gets `evaluatedFilters: 0`
   * and is charged nothing. Billed on the provider tokens the check sends — the
   * prompt plus every analyzed image, once per filter with an entry in
   * `ipDetection.findings` — with a 1 CU minimum when `findings` is not empty. A
   * filter that errors has no entry and is not billed, so a run where every filter
   * errors is free. The fee is reported under `ipDetection.creativeUnitsCharged` and
   * surfaced in `GET /v1/usages` as `ip-detection`.
   */
  ipDetection(params, options) {
    const { dryRun, projectId, ...body } = params;
    return this._client.post("/generate/ip-detection", {
      body,
      ...options,
      query: { dryRun, projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Patch an asset with an image.
   */
  patch(params, options) {
    const { originalAssets, projectId, ...body } = params;
    return this._client.post("/generate/patch", {
      body,
      ...options,
      query: { originalAssets, projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Generate, complete or invent new prompts.
   */
  prompt(params, options) {
    const { dryRun, projectId, ...body } = params;
    return this._client.post("/generate/prompt", {
      body,
      ...options,
      query: { dryRun, projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Verify an image against the applicable brand/style/campaign briefs and generic
   * AI-quality checks; returns a combined score, verdict, reasons, and suggested
   * fixes. The verdict is stored on the asset: pass an asset id to re-score it in
   * place (for example after the brief changed), or a data URL to upload the image
   * as an asset (deduplicated on content) and score it.
   */
  qualityGate(params, options) {
    const { dryRun, originalAssets, projectId, ...body } = params;
    return this._client.post("/generate/quality-gate", {
      body,
      ...options,
      query: { dryRun, originalAssets, projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Generate with any model (Image, Video, Audio, 3d, Text).
   *
   * You can retrieve the model inputs from the `GET /models/{modelId}` endpoint.
   */
  runModel(modelID, params, options) {
    const { body, dryRun, ipDetection, projectId } = params;
    return this._client.post(path`/generate/custom/${modelID}`, {
      body,
      ...options,
      query: { dryRun, ipDetection, projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Translate text from one language to english.
   */
  translate(params, options) {
    const { dryRun, projectId, ...body } = params;
    return this._client.post("/generate/translate", {
      body,
      ...options,
      query: { dryRun, projectId, ...omitUndefined(options?.query) }
    });
  }
};

// node_modules/@scenario-labs/sdk/resources/jobs.mjs
var Jobs = class extends APIResource {
  /**
   * Get job data by job ID
   */
  retrieve(jobID, query = {}, options) {
    return this._client.get(path`/jobs/${jobID}`, {
      ...options,
      query: { ...query, ...omitUndefined(options?.query) }
    });
  }
  /**
   * List all jobs matching the given filters. A job is a synchronous operation or an
   * asynchronous task such as a training, a generation, etc. It offers a unified
   * view of all operations running on the platform along with their status and
   * results. A page can hold fewer jobs than "pageSize", or none, while
   * "nextPaginationToken" is set: keep paginating until it is absent.
   */
  list(query = {}, options) {
    return this._client.getAPIList("/jobs", JobsCursor, {
      ...options,
      query: { ...query, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Trigger an action on a job: cancel
   */
  triggerAction(jobID, params, options) {
    const { projectId, ...body } = params;
    return this._client.post(path`/jobs/${jobID}/action`, {
      body,
      ...options,
      query: { projectId, ...omitUndefined(options?.query) }
    });
  }
};

// node_modules/@scenario-labs/sdk/resources/models/description.mjs
var Description = class extends APIResource {
  /**
   * Get the description of the given `modelId`
   */
  retrieve(modelID, query = {}, options) {
    return this._client.get(path`/models/${modelID}/description`, {
      ...options,
      query: { ...query, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Update the markdown description of the given `modelId`
   */
  update(modelID, params, options) {
    const { originalAssets, projectId, ...body } = params;
    return this._client.put(path`/models/${modelID}/description`, {
      body,
      ...options,
      query: { originalAssets, projectId, ...omitUndefined(options?.query) }
    });
  }
};

// node_modules/@scenario-labs/sdk/resources/models/examples.mjs
var Examples = class extends APIResource {
  /**
   * Add/delete/sort examples of the given `modelId`
   */
  update(modelID, params, options) {
    const { originalAssets, projectId, ...body } = params;
    return this._client.put(path`/models/${modelID}/examples`, {
      body,
      ...options,
      query: { originalAssets, projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * List all examples of the given `modelId`
   */
  list(modelID, query = {}, options) {
    return this._client.get(path`/models/${modelID}/examples`, {
      ...options,
      query: { ...query, ...omitUndefined(options?.query) }
    });
  }
};

// node_modules/@scenario-labs/sdk/resources/models/presets.mjs
var Presets = class extends APIResource {
  /**
   * Create a new preset for the given `modelId`
   */
  create(modelID, params, options) {
    const { originalAssets, projectId, ...body } = params;
    return this._client.post(path`/models/${modelID}/presets`, {
      body,
      ...options,
      query: { originalAssets, projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Modify the given `presetId`
   */
  update(presetID, params, options) {
    const { modelId, originalAssets, projectId, ...body } = params;
    return this._client.put(path`/models/${modelId}/presets/${presetID}`, {
      body,
      ...options,
      query: { originalAssets, projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * List all presets for the given `modelId`
   */
  list(modelID, query = {}, options) {
    return this._client.get(path`/models/${modelID}/presets`, {
      ...options,
      query: { ...query, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Delete a preset for the given `modelId`
   */
  delete(presetID, params, options) {
    const { modelId, projectId } = params;
    return this._client.delete(path`/models/${modelId}/presets/${presetID}`, {
      ...options,
      query: { projectId, ...omitUndefined(options?.query) }
    });
  }
};

// node_modules/@scenario-labs/sdk/resources/models/prompt-guide.mjs
var PromptGuide = class extends APIResource {
  /**
   * Get the prompt guide of the given `modelId`
   */
  retrieve(modelID, query = {}, options) {
    return this._client.get(path`/models/${modelID}/prompt-guide`, {
      ...options,
      query: { ...query, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Update the markdown prompt guide of the given `modelId`
   */
  update(modelID, params, options) {
    const { projectId, ...body } = params;
    return this._client.put(path`/models/${modelID}/prompt-guide`, {
      body,
      ...options,
      query: { projectId, ...omitUndefined(options?.query) }
    });
  }
};

// node_modules/@scenario-labs/sdk/resources/models/scores.mjs
var Scores = class extends APIResource {
  /**
   * Get the prompt scores for the given `modelId`
   */
  retrievePrompt(modelID, query = {}, options) {
    return this._client.get(path`/models/${modelID}/scores/prompt`, {
      ...options,
      query: { ...query, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Get the training dataset scores for the given `modelId`
   */
  retrieveTrainingDataset(modelID, query = {}, options) {
    return this._client.get(path`/models/${modelID}/scores/training-dataset`, {
      ...options,
      query: { ...query, ...omitUndefined(options?.query) }
    });
  }
};

// node_modules/@scenario-labs/sdk/resources/models/train.mjs
var Train = class extends APIResource {
  /**
   * Trigger an action on a model training: cancel
   */
  action(modelID, params, options) {
    const { projectId, ...body } = params;
    return this._client.post(path`/models/${modelID}/train/action`, {
      body,
      ...options,
      query: { projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Train the given `modelId` on its training assets. Non-edit LoRAs take 5 to 100
   * captioned training assets; edit and MiniMax H3 Ref models take 5 to 50 pairs
   * (see `PUT /models/{modelId}/training-images/pairs`). The videos and audio of a
   * MiniMax H3 dataset are limited to 4 GB in total and are checked at this point,
   * and MiniMax H3 bills video assets at a higher rate than images. On a dryRun
   * against a `dummy_<modelType>` placeholder model ID, `trainingImagesCount` and
   * `trainingVideosCount` simulate the dataset.
   */
  trigger(modelID, params, options) {
    const { dryRun, originalAssets, projectId, trainingImagesCount, trainingVideosCount, ...body } = params;
    return this._client.put(path`/models/${modelID}/train`, {
      body,
      ...options,
      query: {
        dryRun,
        originalAssets,
        projectId,
        trainingImagesCount,
        trainingVideosCount,
        ...omitUndefined(options?.query)
      }
    });
  }
};

// node_modules/@scenario-labs/sdk/resources/models/training-images.mjs
var TrainingImages = class extends APIResource {
  /**
   * Delete the given `trainingImageId` from the given `modelId`
   */
  delete(trainingImageID, params, options) {
    const { modelId, projectId } = params;
    return this._client.delete(path`/models/${modelId}/training-images/${trainingImageID}`, {
      ...options,
      query: { projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Add a training asset to the given `modelId`. Every trainable model accepts
   * images. MiniMax H3 (`minimax-h3-lora`) also accepts video clips, which must last
   * 5.25 to 30 seconds and weigh at most 400 MB when training starts, of which only
   * the first ~5.3 seconds are used for training: split longer videos into clips
   * first. MiniMax H3 Ref (`minimax-h3-ref-lora`) accepts videos and audio, combined
   * into its dataset through `PUT /models/{modelId}/training-images/pairs`.
   * ElevenLabs voice models accept audio. Videos and audio are attached by `assetId`
   * or `assetIds`; `data` only takes an image. Images are captioned automatically
   * when possible; videos are not, so set their description before training. A
   * manual description always takes precedence over an automatic caption.
   */
  add(modelID, params, options) {
    const { originalAssets, projectId, ...body } = params;
    return this._client.post(path`/models/${modelID}/training-images`, {
      body,
      ...options,
      query: { originalAssets, projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Replace the given `trainingImageId` for the given `modelId`
   */
  replace(trainingImageID, params, options) {
    const { modelId, originalAssets, projectId, ...body } = params;
    return this._client.put(path`/models/${modelId}/training-images/${trainingImageID}`, {
      body,
      ...options,
      query: { originalAssets, projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Replace all training image pairs for the given `modelId` (at most 50). Edit
   * models pair a `sourceId` with a `targetId`. MiniMax H3 Ref
   * (`minimax-h3-ref-lora`) pairs are its dataset: a video `targetId` (5.25 to 30
   * seconds), its caption in `instruction` (or the video description) and 1 to 12
   * `referenceIds` (at most 9 images, 3 videos of 2 to 15 seconds and 3 audio files,
   * at least one image or video, none of them the target or repeated); each video
   * target may appear in only one pair. Training needs at least 5 pairs and checks
   * the target durations and the 400 MB cap on every file when it starts.
   */
  replacePairs(modelID, params, options) {
    const { body, projectId } = params;
    return this._client.put(path`/models/${modelID}/training-images/pairs`, {
      body,
      ...options,
      query: { projectId, ...omitUndefined(options?.query) }
    });
  }
};

// node_modules/@scenario-labs/sdk/resources/models/models.mjs
var Models2 = class extends APIResource {
  description = new Description(this._client);
  examples = new Examples(this._client);
  presets = new Presets(this._client);
  promptGuide = new PromptGuide(this._client);
  scores = new Scores(this._client);
  train = new Train(this._client);
  trainingImages = new TrainingImages(this._client);
  /**
   * Create a new model
   */
  create(params, options) {
    const { originalAssets, projectId, ...body } = params;
    return this._client.post("/models", {
      body,
      ...options,
      query: { originalAssets, projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Get the details of the given `modelId`, including its training status and
   * training progress if available. Supports both public access (via the
   * `Authorization` header set to `public-auth-token`) and authenticated user access
   * (including API keys).
   */
  retrieve(modelID, query = {}, options) {
    return this._client.get(path`/models/${modelID}`, {
      ...options,
      query: { ...query, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Update the given `modelId`
   */
  update(modelID, params, options) {
    const { originalAssets, projectId, ...body } = params;
    return this._client.put(path`/models/${modelID}`, {
      body,
      ...options,
      query: { originalAssets, projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * List all models. Supports both public access (via the `Authorization` header set
   * to `public-auth-token`) and authenticated user access (including API keys).
   */
  list(query = {}, options) {
    return this._client.getAPIList("/models", ModelsCursor, {
      ...options,
      query: { ...query, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Delete a model
   */
  delete(modelID, params = {}, options) {
    const { projectId } = params ?? {};
    return this._client.delete(path`/models/${modelID}`, {
      ...options,
      query: { projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Copy the given `modelId` to a new model, thumbnail, presets, and all of its
   * training images and pairs if any
   */
  copy(modelID, params, options) {
    const { originalAssets, projectId, ...body } = params;
    return this._client.post(path`/models/${modelID}/copy`, {
      body,
      ...options,
      query: { originalAssets, projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Delete an image
   */
  deleteImages(modelID, params, options) {
    const { ids, projectId } = params;
    return this._client.delete(path`/models/${modelID}/images`, {
      ...options,
      query: { ids, projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Request a link to download the given `modelId`
   */
  download(modelID, params, options) {
    const { dryRun, projectId, ...body } = params;
    return this._client.post(path`/models/${modelID}/download`, {
      body,
      ...options,
      query: { dryRun, projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Get multiple models by their `modelIds`
   */
  getBulk(params, options) {
    const { originalAssets, projectId, ...body } = params;
    return this._client.post("/models/get-bulk", {
      body,
      ...options,
      query: { originalAssets, projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Restore a model deleted in the last 30 days, back to the status it had (an
   * interrupted training comes back as `training-canceled`). Tags and collections
   * are not restored. Max plan and above only. Returns 400 if the model is not
   * deleted, and 410 if it was deleted more than 30 days ago or permanently.
   */
  restore(modelID, params = {}, options) {
    const { originalAssets, projectId } = params ?? {};
    return this._client.post(path`/models/${modelID}/restore`, {
      ...options,
      query: { originalAssets, projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Transfer (with a copy or a full ownership change) a model to a new owner,
   * including all of its training images
   */
  transfer(modelID, params, options) {
    const { projectId, ...body } = params;
    return this._client.post(path`/models/${modelID}/transfer`, {
      body,
      ...options,
      query: { projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Add/delete tags for the given `modelId`
   */
  updateTags(modelID, params, options) {
    const { projectId, ...body } = params;
    return this._client.put(path`/models/${modelID}/tags`, {
      body,
      ...options,
      query: { projectId, ...omitUndefined(options?.query) }
    });
  }
};
Models2.Description = Description;
Models2.Examples = Examples;
Models2.Presets = Presets;
Models2.PromptGuide = PromptGuide;
Models2.Scores = Scores;
Models2.Train = Train;
Models2.TrainingImages = TrainingImages;

// node_modules/@scenario-labs/sdk/resources/oscu.mjs
var Oscu = class extends APIResource {
  /**
   * Get the public Prepaid Compute Units (or OSCU for One Shot Compute Units) price
   * details
   *
   * @deprecated Use `pricing` instead.
   */
  retrievePrices(options) {
    return this._client.get("/oscu/prices", options);
  }
};

// node_modules/@scenario-labs/sdk/resources/pricing/oscu.mjs
var Oscu2 = class extends APIResource {
  /**
   * Get the public Prepaid Compute Units (or OSCU for One Shot Compute Units) price
   * details
   */
  retrievePrices(options) {
    return this._client.get("/oscu/prices", options);
  }
};

// node_modules/@scenario-labs/sdk/resources/pricing/pricing.mjs
var Pricing = class extends APIResource {
  oscu = new Oscu2(this._client);
};
Pricing.Oscu = Oscu2;

// node_modules/@scenario-labs/sdk/resources/projects/api-keys.mjs
var APIKeys = class extends APIResource {
  /**
   * Create an API key for a particular project
   */
  create(projectID, body, options) {
    return this._client.post(path`/projects/${projectID}/api-keys`, { body, ...options });
  }
  /**
   * Delete a particular api key
   */
  delete(keyID, params, options) {
    const { projectId } = params;
    return this._client.delete(path`/projects/${projectId}/api-keys/${keyID}`, options);
  }
};

// node_modules/@scenario-labs/sdk/resources/projects/brief.mjs
var Brief = class extends APIResource {
  /**
   * Get the project's Quality Gate brief
   */
  retrieve(projectID, options) {
    return this._client.get(path`/projects/${projectID}/brief`, options);
  }
  /**
   * Create or update the project's Quality Gate brief
   */
  update(projectID, body, options) {
    return this._client.put(path`/projects/${projectID}/brief`, { body, ...options });
  }
  /**
   * Delete the project's Quality Gate brief
   */
  delete(projectID, options) {
    return this._client.delete(path`/projects/${projectID}/brief`, options);
  }
};

// node_modules/@scenario-labs/sdk/resources/projects/instructions.mjs
var Instructions = class extends APIResource {
  /**
   * Get the project's assistant instructions (markdown). Returns 404 if not set. Any
   * project member can read.
   */
  retrieve(projectID, options) {
    return this._client.get(path`/projects/${projectID}/instructions`, options);
  }
  /**
   * Set the project's assistant instructions (markdown, max 50KB). Set content to
   * null to clear. Team or project admins only.
   */
  update(projectID, body, options) {
    return this._client.put(path`/projects/${projectID}/instructions`, { body, ...options });
  }
};

// node_modules/@scenario-labs/sdk/resources/projects/members.mjs
var Members = class extends APIResource {
  /**
   * Add a member to the project
   */
  create(projectID, body, options) {
    return this._client.post(path`/projects/${projectID}/members`, { body, ...options });
  }
  /**
   * Change a member role
   */
  update(memberID, params, options) {
    const { projectId, ...body } = params;
    return this._client.put(path`/projects/${projectId}/members/${memberID}`, { body, ...options });
  }
  /**
   * Remove a member from the project
   */
  delete(memberID, params, options) {
    const { projectId } = params;
    return this._client.delete(path`/projects/${projectId}/members/${memberID}`, options);
  }
};

// node_modules/@scenario-labs/sdk/resources/projects/memory.mjs
var Memory = class extends APIResource {
  /**
   * Get the caller's assistant memory scoped to this project (auto-learned). Returns
   * 404 if empty.
   */
  retrieve(projectID, options) {
    return this._client.get(path`/projects/${projectID}/memory`, options);
  }
  /**
   * Set the caller's assistant memory scoped to this project (markdown, max 30KB).
   * Set content to null to clear.
   */
  update(projectID, body, options) {
    return this._client.put(path`/projects/${projectID}/memory`, { body, ...options });
  }
};

// node_modules/@scenario-labs/sdk/resources/projects/task-source.mjs
var TaskSource = class extends APIResource {
  /**
   * Get the project's task source: the endpoint that lists the tasks of the team's
   * task tracker. The Authorization header value is never returned. Team or project
   * admins only, not API keys.
   */
  retrieve(projectID, options) {
    return this._client.get(path`/projects/${projectID}/task-source`, options);
  }
  /**
   * Create or replace the project's task source. Scenario calls the endpoint first
   * and saves it only if the response holds tasks it can read with the mapping. The
   * Authorization value is stored encrypted; null removes it. A project admin who
   * omits it must keep the stored method, URL, parameters and body. Enterprise only.
   * Team or project admins only, not API keys.
   */
  update(projectID, body, options) {
    return this._client.put(path`/projects/${projectID}/task-source`, { body, ...options });
  }
  /**
   * Delete the project's task source. Team or project admins only, not API keys.
   */
  delete(projectID, options) {
    return this._client.delete(path`/projects/${projectID}/task-source`, options);
  }
  /**
   * Call a task source with the same checks as saving it, without saving it, and
   * return the request sent, the response received and the arrays of objects it
   * holds, to build the mapping from. The mapping is optional here. An omitted
   * authorization uses the stored one, and a project admin who omits it must keep
   * the stored method, URL, parameters and body. Enterprise only. Team or project
   * admins only, not API keys.
   */
  test(projectID, body, options) {
    return this._client.post(path`/projects/${projectID}/task-source/test`, { body, ...options });
  }
};

// node_modules/@scenario-labs/sdk/resources/projects/tasks.mjs
var Tasks = class extends APIResource {
  /**
   * List the tasks of the project's task source for the current user, to send one in
   * the X-Scenario-Task-Id header. Returns 502 when the task source fails.
   * Enterprise only.
   */
  list(projectID, options) {
    return this._client.get(path`/projects/${projectID}/tasks`, options);
  }
};

// node_modules/@scenario-labs/sdk/resources/projects/watermark.mjs
var Watermark = class extends APIResource {
  /**
   * Get the project's forced watermark configuration
   */
  retrieve(projectID, options) {
    return this._client.get(path`/projects/${projectID}/watermark`, options);
  }
  /**
   * Create or update the project's forced watermark configuration
   */
  update(projectID, body, options) {
    return this._client.put(path`/projects/${projectID}/watermark`, { body, ...options });
  }
  /**
   * Delete the project's forced watermark configuration
   */
  delete(projectID, options) {
    return this._client.delete(path`/projects/${projectID}/watermark`, options);
  }
  /**
   * Remove the project's watermark logo, falling back to its configured text
   */
  deleteLogo(projectID, options) {
    return this._client.delete(path`/projects/${projectID}/watermark/logo`, options);
  }
  /**
   * Draw the given watermark settings on a sample image, without saving them
   */
  preview(projectID, body, options) {
    return this._client.post(path`/projects/${projectID}/watermark/preview`, { body, ...options });
  }
  /**
   * Upload the project's watermark logo, used as the mark instead of its text
   */
  updateLogo(projectID, body, options) {
    return this._client.put(path`/projects/${projectID}/watermark/logo`, { body, ...options });
  }
};

// node_modules/@scenario-labs/sdk/resources/projects/webhook-endpoints/events.mjs
var Events = class extends APIResource {
  /**
   * Retrieve one delivery event of one of the project's webhook endpoints
   */
  retrieve(eventID, params, options) {
    const { projectId, webhookEndpointId } = params;
    return this._client.get(path`/projects/${projectId}/webhook-endpoints/${webhookEndpointId}/events/${eventID}`, options);
  }
  /**
   * List the project's webhook events
   */
  list(webhookEndpointID, params, options) {
    const { projectId, ...query } = params;
    return this._client.getAPIList(path`/projects/${projectId}/webhook-endpoints/${webhookEndpointID}/events`, ItemsCursor, { ...options, query: { ...query, ...omitUndefined(options?.query) } });
  }
};

// node_modules/@scenario-labs/sdk/resources/projects/webhook-endpoints/webhook-endpoints.mjs
var WebhookEndpoints = class extends APIResource {
  events = new Events(this._client);
  /**
   * Register a new webhook endpoint for the project
   */
  create(projectID, body, options) {
    return this._client.post(path`/projects/${projectID}/webhook-endpoints`, { body, ...options });
  }
  /**
   * Update a particular webhook endpoint for a project
   */
  update(webhookEndpointID, params, options) {
    const { projectId, ...body } = params;
    return this._client.put(path`/projects/${projectId}/webhook-endpoints/${webhookEndpointID}`, {
      body,
      ...options
    });
  }
  /**
   * List the project's webhook endpoints
   */
  list(projectID, options) {
    return this._client.get(path`/projects/${projectID}/webhook-endpoints`, options);
  }
  /**
   * Delete a particular webhook endpoint by its Id
   */
  delete(webhookEndpointID, params, options) {
    const { projectId } = params;
    return this._client.delete(path`/projects/${projectId}/webhook-endpoints/${webhookEndpointID}`, options);
  }
};
WebhookEndpoints.Events = Events;

// node_modules/@scenario-labs/sdk/resources/projects/projects.mjs
var Projects = class extends APIResource {
  apiKeys = new APIKeys(this._client);
  brief = new Brief(this._client);
  instructions = new Instructions(this._client);
  members = new Members(this._client);
  memory = new Memory(this._client);
  taskSource = new TaskSource(this._client);
  tasks = new Tasks(this._client);
  watermark = new Watermark(this._client);
  webhookEndpoints = new WebhookEndpoints(this._client);
  /**
   * Create a new project
   */
  create(params, options) {
    const { teamId, ...body } = params;
    return this._client.post("/projects", {
      body,
      ...options,
      query: { teamId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Get a project by projectId
   */
  retrieve(projectID, options) {
    return this._client.get(path`/projects/${projectID}`, options);
  }
  /**
   * Update the name of a Project
   */
  update(projectID, body, options) {
    return this._client.put(path`/projects/${projectID}`, { body, ...options });
  }
  /**
   * List projects of a team
   */
  list(query = {}, options) {
    return this._client.getAPIList("/projects", ProjectsCursor, {
      ...options,
      query: { ...query, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Delete a particular project
   */
  delete(projectID, options) {
    return this._client.delete(path`/projects/${projectID}`, options);
  }
};
Projects.APIKeys = APIKeys;
Projects.Brief = Brief;
Projects.Instructions = Instructions;
Projects.Members = Members;
Projects.Memory = Memory;
Projects.TaskSource = TaskSource;
Projects.Tasks = Tasks;
Projects.Watermark = Watermark;
Projects.WebhookEndpoints = WebhookEndpoints;

// node_modules/@scenario-labs/sdk/resources/recommendations.mjs
var Recommendations = class extends APIResource {
  /**
   * List recommended models matching the given filters
   */
  listModels(query = {}, options) {
    return this._client.getAPIList("/recommendations/models", RecommendationsCursor, { ...options, query: { ...query, ...omitUndefined(options?.query) } });
  }
};

// node_modules/@scenario-labs/sdk/resources/search.mjs
var Search = class extends APIResource {
  /**
   * Search for assets. At least one of the following fields must have a value:
   * `query`, `filter`, `image`, or `images`.
   *
   * `image`, `images` are mutually exclusive.
   */
  assetSearch(params, options) {
    const { originalAssets, projectId, ...body } = params;
    return this._client.getAPIList("/search/assets", SearchHitsOffset, {
      body,
      method: "post",
      ...options,
      query: { originalAssets, projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Search for models. At least one of the following fields must have a value:
   * `query`, `filter`, `image`, or `images`.
   *
   * `image`, and `images` are mutually exclusive.
   */
  modelSearch(params, options) {
    const { originalAssets, projectId, ...body } = params;
    return this._client.getAPIList("/search/models", SearchHitsOffset, {
      body,
      method: "post",
      ...options,
      query: { originalAssets, projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Search for workflows. At least one of the following fields must have a value:
   * `query` or `filter`.
   */
  workflowSearch(params, options) {
    const { originalAssets, projectId, ...body } = params;
    return this._client.getAPIList("/search/workflows", SearchHitsOffset, {
      body,
      method: "post",
      ...options,
      query: { originalAssets, projectId, ...omitUndefined(options?.query) }
    });
  }
};

// node_modules/@scenario-labs/sdk/resources/tags.mjs
var Tags = class extends APIResource {
  /**
   * List all tags in use for the given `projectId`
   */
  list(query = {}, options) {
    return this._client.getAPIList("/tags", TagsCursor, {
      ...options,
      query: { ...query, ...omitUndefined(options?.query) }
    });
  }
};

// node_modules/@scenario-labs/sdk/resources/teams/brief.mjs
var Brief2 = class extends APIResource {
  /**
   * Get the team's Quality Gate brief
   */
  retrieve(teamID, options) {
    return this._client.get(path`/teams/${teamID}/brief`, options);
  }
  /**
   * Create or update the team's Quality Gate brief
   */
  update(teamID, body, options) {
    return this._client.put(path`/teams/${teamID}/brief`, { body, ...options });
  }
  /**
   * Delete the team's Quality Gate brief
   */
  delete(teamID, options) {
    return this._client.delete(path`/teams/${teamID}/brief`, options);
  }
};

// node_modules/@scenario-labs/sdk/resources/teams/ip-filters.mjs
var IPFilters = class extends APIResource {
  /**
   * Create a custom IP-detection filter for a team (built-in filters are toggled via
   * PUT /teams/{teamId}/ip-filters/{filterId})
   */
  create(teamID, body, options) {
    return this._client.post(path`/teams/${teamID}/ip-filters`, { body, ...options });
  }
  /**
   * Enable, disable, or override a built-in or custom IP-detection filter for a team
   */
  update(filterID, params, options) {
    const { teamId, ...body } = params;
    return this._client.put(path`/teams/${teamId}/ip-filters/${filterID}`, { body, ...options });
  }
  /**
   * List the built-in and custom IP-detection filters available to a team, with
   * their enabled state
   */
  list(teamID, options) {
    return this._client.get(path`/teams/${teamID}/ip-filters`, options);
  }
  /**
   * Delete a custom IP-detection filter for a team
   */
  delete(filterID, params, options) {
    const { teamId } = params;
    return this._client.delete(path`/teams/${teamId}/ip-filters/${filterID}`, options);
  }
  /**
   * Draft a custom IP-detection filter instruction from reference assets (the caller
   * must have read access to every asset)
   */
  draftInstruction(teamID, body, options) {
    return this._client.post(path`/teams/${teamID}/ip-filters/draft-instruction`, { body, ...options });
  }
};

// node_modules/@scenario-labs/sdk/resources/teams/members.mjs
var Members2 = class extends APIResource {
  /**
   * Add a member to the team
   */
  create(teamID, body, options) {
    return this._client.post(path`/teams/${teamID}/members`, { body, ...options });
  }
  /**
   * Update a team member's role and/or consumption limit
   */
  update(memberID, params, options) {
    const { teamId, ...body } = params;
    return this._client.put(path`/teams/${teamId}/members/${memberID}`, { body, ...options });
  }
  /**
   * Remove a member from the team
   */
  delete(memberID, params, options) {
    const { teamId } = params;
    return this._client.delete(path`/teams/${teamId}/members/${memberID}`, options);
  }
};

// node_modules/@scenario-labs/sdk/resources/teams/watermark.mjs
var Watermark2 = class extends APIResource {
  /**
   * Get the team's forced watermark configuration
   */
  retrieve(teamID, options) {
    return this._client.get(path`/teams/${teamID}/watermark`, options);
  }
  /**
   * Create or update the team's forced watermark configuration
   */
  update(teamID, body, options) {
    return this._client.put(path`/teams/${teamID}/watermark`, { body, ...options });
  }
  /**
   * Delete the team's forced watermark configuration
   */
  delete(teamID, options) {
    return this._client.delete(path`/teams/${teamID}/watermark`, options);
  }
  /**
   * Remove the team's watermark logo, falling back to its configured text
   */
  deleteLogo(teamID, options) {
    return this._client.delete(path`/teams/${teamID}/watermark/logo`, options);
  }
  /**
   * Draw the given watermark settings on a sample image, without saving them
   */
  preview(teamID, body, options) {
    return this._client.post(path`/teams/${teamID}/watermark/preview`, { body, ...options });
  }
  /**
   * Upload the team's watermark logo, used as the mark instead of its text
   */
  updateLogo(teamID, body, options) {
    return this._client.put(path`/teams/${teamID}/watermark/logo`, { body, ...options });
  }
};

// node_modules/@scenario-labs/sdk/resources/teams/webhook-endpoints/events.mjs
var Events2 = class extends APIResource {
  /**
   * Retrieve one delivery event of one of the team's webhook endpoints
   */
  retrieve(eventID, params, options) {
    const { teamId, webhookEndpointId } = params;
    return this._client.get(path`/teams/${teamId}/webhook-endpoints/${webhookEndpointId}/events/${eventID}`, options);
  }
  /**
   * List the delivery events of one of the team's webhook endpoints
   */
  list(webhookEndpointID, params, options) {
    const { teamId, ...query } = params;
    return this._client.getAPIList(path`/teams/${teamId}/webhook-endpoints/${webhookEndpointID}/events`, ItemsCursor, { ...options, query: { ...query, ...omitUndefined(options?.query) } });
  }
};

// node_modules/@scenario-labs/sdk/resources/teams/webhook-endpoints/webhook-endpoints.mjs
var WebhookEndpoints2 = class extends APIResource {
  events = new Events2(this._client);
  /**
   * Register a new webhook endpoint for the team, at most 10 of them. The response
   * carries the secret, which is never returned again
   */
  create(teamID, body, options) {
    return this._client.post(path`/teams/${teamID}/webhook-endpoints`, { body, ...options });
  }
  /**
   * Update a particular webhook endpoint for a team
   */
  update(webhookEndpointID, params, options) {
    const { teamId, ...body } = params;
    return this._client.put(path`/teams/${teamId}/webhook-endpoints/${webhookEndpointID}`, {
      body,
      ...options
    });
  }
  /**
   * List the team's webhook endpoints
   */
  list(teamID, options) {
    return this._client.get(path`/teams/${teamID}/webhook-endpoints`, options);
  }
  /**
   * Delete a particular webhook endpoint by its Id
   */
  delete(webhookEndpointID, params, options) {
    const { teamId } = params;
    return this._client.delete(path`/teams/${teamId}/webhook-endpoints/${webhookEndpointID}`, options);
  }
};
WebhookEndpoints2.Events = Events2;

// node_modules/@scenario-labs/sdk/resources/teams/teams.mjs
var Teams = class extends APIResource {
  brief = new Brief2(this._client);
  ipFilters = new IPFilters(this._client);
  members = new Members2(this._client);
  watermark = new Watermark2(this._client);
  webhookEndpoints = new WebhookEndpoints2(this._client);
  /**
   * Get the details of a team
   */
  retrieve(teamID, options) {
    return this._client.get(path`/teams/${teamID}`, options);
  }
  /**
   * Update a particular team
   */
  update(teamID, body, options) {
    return this._client.put(path`/teams/${teamID}`, { body, ...options });
  }
  /**
   * List the teams the user belongs to
   */
  list(options) {
    return this._client.get("/teams", options);
  }
  /**
   * Withdraw a user invitation on the team
   */
  deleteInvitations(teamID, params, options) {
    const { email } = params;
    return this._client.delete(path`/teams/${teamID}/invitations`, {
      ...options,
      query: { email, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Retrieve current limits for a team
   */
  retrieveLimits(teamID, options) {
    return this._client.get(path`/teams/${teamID}/limits`, options);
  }
};
Teams.Brief = Brief2;
Teams.IPFilters = IPFilters;
Teams.Members = Members2;
Teams.Watermark = Watermark2;
Teams.WebhookEndpoints = WebhookEndpoints2;

// node_modules/@scenario-labs/sdk/resources/uploads.mjs
var Uploads = class extends APIResource {
  /**
   * Create a temporary upload URL for a file. Support multipart uploads. Return a
   * list of URLs for each part of the file.
   */
  create(params, options) {
    const { dryRun, projectId, ...body } = params;
    return this._client.post("/uploads", {
      body,
      ...options,
      query: { dryRun, projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Get the details of an existing upload
   */
  retrieve(uploadID, query = {}, options) {
    return this._client.get(path`/uploads/${uploadID}`, {
      ...options,
      query: { ...query, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Trigger an action on upload
   */
  triggerAction(uploadID, params, options) {
    const { projectId, ...body } = params;
    return this._client.post(path`/uploads/${uploadID}/action`, {
      body,
      ...options,
      query: { projectId, ...omitUndefined(options?.query) }
    });
  }
};

// node_modules/@scenario-labs/sdk/resources/usages.mjs
var Usages = class extends APIResource {
  /**
   * Provide usage data for the given filters. Such as consumed compute units, number
   * of assets generated, etc. Maximum time range with custom startDate and endDate
   * is 120 days. Granularity is calculated based on the time range.
   */
  list(query = {}, options) {
    return this._client.get("/usages", { ...options, query: { ...query, ...omitUndefined(options?.query) } });
  }
};

// node_modules/@scenario-labs/sdk/resources/workflows.mjs
var Workflows = class extends APIResource {
  /**
   * Create workflow
   */
  create(params, options) {
    const { projectId, ...body } = params;
    return this._client.post("/workflows", {
      body,
      ...options,
      query: { projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Get workflow by ID
   */
  retrieve(workflowID, query = {}, options) {
    return this._client.get(path`/workflows/${workflowID}`, {
      ...options,
      query: { ...query, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Update workflow
   */
  update(workflowID, params, options) {
    const { projectId, ...body } = params;
    return this._client.put(path`/workflows/${workflowID}`, {
      body,
      ...options,
      query: { projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * List workflows
   */
  list(query = {}, options) {
    return this._client.getAPIList("/workflows", WorkflowsCursor, {
      ...options,
      query: { ...query, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Delete workflow
   */
  delete(workflowID, params = {}, options) {
    const { projectId } = params ?? {};
    return this._client.delete(path`/workflows/${workflowID}`, {
      ...options,
      query: { projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Get all unique tags from workflows in a project (all privacy levels). Optionally
   * filter by status.
   */
  getTags(query = {}, options) {
    return this._client.get("/workflows/tags", {
      ...options,
      query: { ...query, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Run a workflow
   */
  run(workflowID, params, options) {
    const { body, dryRun, projectId } = params;
    return this._client.put(path`/workflows/${workflowID}/run`, {
      body,
      ...options,
      query: { dryRun, projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Respond to a user-approval node in a workflow. Pass action="approve" (default)
   * to advance the workflow, or action="reject" to mark the node Rejected and cancel
   * the workflow, even inside a ForEach iteration (other iterations are left as-is).
   */
  userApproval(workflowID, params, options) {
    const { projectId, ...body } = params;
    return this._client.put(path`/workflows/${workflowID}/user-approval`, {
      body,
      ...options,
      query: { projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * Respond to a user-selection node in a workflow. Pass action="select" with
   * selectedIndices to pick items and resume the workflow, or action="reject" to
   * mark the node Rejected and cancel the workflow.
   */
  userSelection(workflowID, params, options) {
    const { projectId, ...body } = params;
    return this._client.put(path`/workflows/${workflowID}/user-selection`, {
      body,
      ...options,
      query: { projectId, ...omitUndefined(options?.query) }
    });
  }
  /**
   * @deprecated Use `userApproval()` instead
   */
  approveUser = this.userApproval;
};

// node_modules/@scenario-labs/sdk/internal/headers.mjs
var brand_privateNullableHeaders = /* @__PURE__ */ Symbol("brand.privateNullableHeaders");
function* iterateHeaders(headers) {
  if (!headers)
    return;
  if (brand_privateNullableHeaders in headers) {
    const { values, nulls } = headers;
    yield* values.entries();
    for (const name of nulls) {
      yield [name, null];
    }
    return;
  }
  let shouldClear = false;
  let iter;
  if (headers instanceof Headers) {
    iter = headers.entries();
  } else if (isReadonlyArray(headers)) {
    iter = headers;
  } else {
    shouldClear = true;
    iter = Object.entries(headers ?? {});
  }
  for (let row of iter) {
    const name = row[0];
    if (typeof name !== "string")
      throw new TypeError("expected header name to be a string");
    const values = isReadonlyArray(row[1]) ? row[1] : [row[1]];
    let didClear = false;
    for (const value of values) {
      if (value === void 0)
        continue;
      if (shouldClear && !didClear) {
        didClear = true;
        yield [name, null];
      }
      yield [name, value];
    }
  }
}
var buildHeaders = (newHeaders) => {
  const targetHeaders = new Headers();
  const nullHeaders = /* @__PURE__ */ new Set();
  for (const headers of newHeaders) {
    const seenHeaders = /* @__PURE__ */ new Set();
    for (const [name, value] of iterateHeaders(headers)) {
      const lowerName = name.toLowerCase();
      if (!seenHeaders.has(lowerName)) {
        targetHeaders.delete(name);
        seenHeaders.add(lowerName);
      }
      if (value === null) {
        targetHeaders.delete(name);
        nullHeaders.add(lowerName);
      } else {
        targetHeaders.append(name, value);
        nullHeaders.delete(lowerName);
      }
    }
  }
  return { [brand_privateNullableHeaders]: true, values: targetHeaders, nulls: nullHeaders };
};

// node_modules/@scenario-labs/sdk/internal/utils/bytes.mjs
var encodeUTF8_;
function encodeUTF8(str) {
  let encoder;
  return (encodeUTF8_ ?? (encoder = new globalThis.TextEncoder(), encodeUTF8_ = encoder.encode.bind(encoder)))(str);
}

// node_modules/@scenario-labs/sdk/internal/utils/base64.mjs
var toBase64 = (data) => {
  if (!data)
    return "";
  if (typeof globalThis.Buffer !== "undefined") {
    return globalThis.Buffer.from(data).toString("base64");
  }
  if (typeof data === "string") {
    data = encodeUTF8(data);
  }
  if (typeof btoa !== "undefined") {
    return btoa(String.fromCharCode.apply(null, data));
  }
  throw new ScenarioError("Cannot generate base64 string; Expected `Buffer` or `btoa` to be defined");
};

// node_modules/@scenario-labs/sdk/internal/utils/env.mjs
var readEnv = (env) => {
  if (typeof globalThis.process !== "undefined") {
    return globalThis.process.env?.[env]?.trim() || void 0;
  }
  if (typeof globalThis.Deno !== "undefined") {
    return globalThis.Deno.env?.get?.(env)?.trim() || void 0;
  }
  return void 0;
};

// node_modules/@scenario-labs/sdk/client.mjs
var Scenario = class _Scenario {
  apiKey;
  apiSecret;
  bearerAuth;
  taskID;
  baseURL;
  maxRetries;
  timeout;
  logger;
  logLevel;
  fetchOptions;
  fetch;
  #encoder;
  idempotencyHeader;
  _options;
  /**
   * API Client for interfacing with the Scenario API.
   *
   * @param {string | null | undefined} [opts.apiKey=process.env['SCENARIO_SDK_API_KEY'] ?? null]
   * @param {string | null | undefined} [opts.apiSecret=process.env['SCENARIO_SDK_API_SECRET'] ?? null]
   * @param {string | null | undefined} [opts.bearerAuth=process.env['SCENARIO_SDK_JWT'] ?? null]
   * @param {string | null | undefined} [opts.taskID=process.env['SCENARIO_SDK_TASK_ID'] ?? null]
   * @param {string} [opts.baseURL=process.env['SCENARIO_BASE_URL'] ?? https://api.cloud.scenario.com/v1] - Override the default base URL for the API.
   * @param {number} [opts.timeout=1 minute] - The maximum amount of time (in milliseconds) the client will wait for a response before timing out.
   * @param {MergedRequestInit} [opts.fetchOptions] - Additional `RequestInit` options to be passed to `fetch` calls.
   * @param {Fetch} [opts.fetch] - Specify a custom `fetch` function implementation.
   * @param {number} [opts.maxRetries=2] - The maximum number of times the client will retry a request.
   * @param {HeadersLike} opts.defaultHeaders - Default headers to include with every request to the API.
   * @param {Record<string, string | undefined>} opts.defaultQuery - Default query parameters to include with every request to the API.
   */
  constructor({ baseURL = readEnv("SCENARIO_BASE_URL"), apiKey = readEnv("SCENARIO_SDK_API_KEY") ?? null, apiSecret = readEnv("SCENARIO_SDK_API_SECRET") ?? null, bearerAuth = readEnv("SCENARIO_SDK_JWT") ?? null, taskID = readEnv("SCENARIO_SDK_TASK_ID") ?? null, ...opts } = {}) {
    const options = {
      apiKey,
      apiSecret,
      bearerAuth,
      taskID,
      ...opts,
      baseURL: baseURL || `https://api.cloud.scenario.com/v1`
    };
    this.baseURL = options.baseURL;
    this.timeout = options.timeout ?? _Scenario.DEFAULT_TIMEOUT;
    this.logger = options.logger ?? console;
    const defaultLogLevel = "warn";
    this.logLevel = defaultLogLevel;
    this.logLevel = parseLogLevel(options.logLevel, "ClientOptions.logLevel", this) ?? parseLogLevel(readEnv("SCENARIO_LOG"), "process.env['SCENARIO_LOG']", this) ?? defaultLogLevel;
    this.fetchOptions = options.fetchOptions;
    this.maxRetries = options.maxRetries ?? 2;
    this.fetch = options.fetch ?? getDefaultFetch();
    this.#encoder = FallbackEncoder;
    const customHeadersEnv = readEnv("SCENARIO_CUSTOM_HEADERS");
    if (customHeadersEnv) {
      const parsed = {};
      for (const line of customHeadersEnv.split("\n")) {
        const colon = line.indexOf(":");
        if (colon >= 0) {
          parsed[line.substring(0, colon).trim()] = line.substring(colon + 1).trim();
        }
      }
      options.defaultHeaders = { ...parsed, ...options.defaultHeaders };
    }
    this._options = options;
    this.apiKey = apiKey;
    this.apiSecret = apiSecret;
    this.bearerAuth = bearerAuth;
    this.taskID = taskID;
  }
  /**
   * Create a new client instance re-using the same options given to the current client with optional overriding.
   */
  withOptions(options) {
    const client = new this.constructor({
      ...this._options,
      baseURL: this.baseURL,
      maxRetries: this.maxRetries,
      timeout: this.timeout,
      logger: this.logger,
      logLevel: this.logLevel,
      fetch: this.fetch,
      fetchOptions: this.fetchOptions,
      apiKey: this.apiKey,
      apiSecret: this.apiSecret,
      bearerAuth: this.bearerAuth,
      taskID: this.taskID,
      ...options
    });
    return client;
  }
  /**
   * Check whether the base URL is set to its default.
   */
  #baseURLOverridden() {
    return this.baseURL !== "https://api.cloud.scenario.com/v1";
  }
  defaultQuery() {
    return this._options.defaultQuery;
  }
  validateHeaders({ values, nulls }) {
    if (this.apiKey && this.apiSecret && values.get("authorization")) {
      return;
    }
    if (nulls.has("authorization")) {
      return;
    }
    if (this.bearerAuth && values.get("authorization")) {
      return;
    }
    if (nulls.has("authorization")) {
      return;
    }
    throw new Error('Could not resolve authentication method. Expected either apiKey, apiSecret or bearerAuth to be set. Or for one of the "Authorization" or "Authorization" headers to be explicitly omitted');
  }
  async authHeaders(opts) {
    return buildHeaders([await this.scBasicAuth(opts), await this.scBearerAuth(opts)]);
  }
  async scBasicAuth(opts) {
    if (!this.apiKey) {
      return void 0;
    }
    if (!this.apiSecret) {
      return void 0;
    }
    const credentials = `${this.apiKey}:${this.apiSecret}`;
    const Authorization = `Basic ${toBase64(credentials)}`;
    return buildHeaders([{ Authorization }]);
  }
  async scBearerAuth(opts) {
    if (this.bearerAuth == null) {
      return void 0;
    }
    return buildHeaders([{ Authorization: `Bearer ${this.bearerAuth}` }]);
  }
  stringifyQuery(query) {
    return stringifyQuery(query);
  }
  getUserAgent() {
    return `${this.constructor.name}/JS ${VERSION}`;
  }
  defaultIdempotencyKey() {
    return `stainless-node-retry-${uuid4()}`;
  }
  makeStatusError(status, error, message, headers) {
    return APIError.generate(status, error, message, headers);
  }
  buildURL(path2, query, defaultBaseURL) {
    const baseURL = !this.#baseURLOverridden() && defaultBaseURL || this.baseURL;
    const url = isAbsoluteURL(path2) ? new URL(path2) : new URL(baseURL + (baseURL.endsWith("/") && path2.startsWith("/") ? path2.slice(1) : path2));
    const defaultQuery = this.defaultQuery();
    const pathQuery = Object.fromEntries(url.searchParams);
    if (!isEmptyObj(defaultQuery) || !isEmptyObj(pathQuery)) {
      query = { ...pathQuery, ...defaultQuery, ...query };
    }
    if (typeof query === "object" && query && !Array.isArray(query)) {
      url.search = this.stringifyQuery(query);
    }
    return url.toString();
  }
  /**
   * Used as a callback for mutating the given `FinalRequestOptions` object.
   */
  async prepareOptions(options) {
  }
  /**
   * Used as a callback for mutating the given `RequestInit` object.
   *
   * This is useful for cases where you want to add certain headers based off of
   * the request properties, e.g. `method` or `url`.
   */
  async prepareRequest(request, { url, options }) {
  }
  get(path2, opts) {
    return this.methodRequest("get", path2, opts);
  }
  post(path2, opts) {
    return this.methodRequest("post", path2, opts);
  }
  patch(path2, opts) {
    return this.methodRequest("patch", path2, opts);
  }
  put(path2, opts) {
    return this.methodRequest("put", path2, opts);
  }
  delete(path2, opts) {
    return this.methodRequest("delete", path2, opts);
  }
  methodRequest(method, path2, opts) {
    return this.request(Promise.resolve(opts).then((opts2) => {
      return { method, path: path2, ...opts2 };
    }));
  }
  request(options, remainingRetries = null) {
    return new APIPromise(this, this.makeRequest(options, remainingRetries, void 0));
  }
  async makeRequest(optionsInput, retriesRemaining, retryOfRequestLogID) {
    const options = await optionsInput;
    const maxRetries = options.maxRetries ?? this.maxRetries;
    if (retriesRemaining == null) {
      retriesRemaining = maxRetries;
    }
    await this.prepareOptions(options);
    const { req, url, timeout } = await this.buildRequest(options, {
      retryCount: maxRetries - retriesRemaining
    });
    await this.prepareRequest(req, { url, options });
    const requestLogID = "log_" + (Math.random() * (1 << 24) | 0).toString(16).padStart(6, "0");
    const retryLogStr = retryOfRequestLogID === void 0 ? "" : `, retryOf: ${retryOfRequestLogID}`;
    const startTime = Date.now();
    loggerFor(this).debug(`[${requestLogID}] sending request`, formatRequestDetails({
      retryOfRequestLogID,
      method: options.method,
      url,
      options,
      headers: req.headers
    }));
    if (options.signal?.aborted) {
      throw new APIUserAbortError();
    }
    const controller = new AbortController();
    const response = await this.fetchWithTimeout(url, req, timeout, controller).catch(castToError);
    const headersTime = Date.now();
    if (response instanceof globalThis.Error) {
      const retryMessage = `retrying, ${retriesRemaining} attempts remaining`;
      if (options.signal?.aborted) {
        throw new APIUserAbortError();
      }
      const isTimeout = isAbortError(response) || /timed? ?out/i.test(String(response) + ("cause" in response ? String(response.cause) : ""));
      if (retriesRemaining) {
        loggerFor(this).info(`[${requestLogID}] connection ${isTimeout ? "timed out" : "failed"} - ${retryMessage}`);
        loggerFor(this).debug(`[${requestLogID}] connection ${isTimeout ? "timed out" : "failed"} (${retryMessage})`, formatRequestDetails({
          retryOfRequestLogID,
          url,
          durationMs: headersTime - startTime,
          message: response.message
        }));
        return this.retryRequest(options, retriesRemaining, retryOfRequestLogID ?? requestLogID);
      }
      loggerFor(this).info(`[${requestLogID}] connection ${isTimeout ? "timed out" : "failed"} - error; no more retries left`);
      loggerFor(this).debug(`[${requestLogID}] connection ${isTimeout ? "timed out" : "failed"} (error; no more retries left)`, formatRequestDetails({
        retryOfRequestLogID,
        url,
        durationMs: headersTime - startTime,
        message: response.message
      }));
      if (isTimeout) {
        throw new APIConnectionTimeoutError();
      }
      throw new APIConnectionError({ cause: response });
    }
    const responseInfo = `[${requestLogID}${retryLogStr}] ${req.method} ${url} ${response.ok ? "succeeded" : "failed"} with status ${response.status} in ${headersTime - startTime}ms`;
    if (!response.ok) {
      const shouldRetry = await this.shouldRetry(response);
      if (retriesRemaining && shouldRetry) {
        const retryMessage2 = `retrying, ${retriesRemaining} attempts remaining`;
        await CancelReadableStream(response.body);
        loggerFor(this).info(`${responseInfo} - ${retryMessage2}`);
        loggerFor(this).debug(`[${requestLogID}] response error (${retryMessage2})`, formatRequestDetails({
          retryOfRequestLogID,
          url: response.url,
          status: response.status,
          headers: response.headers,
          durationMs: headersTime - startTime
        }));
        return this.retryRequest(options, retriesRemaining, retryOfRequestLogID ?? requestLogID, response.headers);
      }
      const retryMessage = shouldRetry ? `error; no more retries left` : `error; not retryable`;
      loggerFor(this).info(`${responseInfo} - ${retryMessage}`);
      const errText = await response.text().catch((err2) => castToError(err2).message);
      const errJSON = safeJSON(errText);
      const errMessage = errJSON ? void 0 : errText;
      loggerFor(this).debug(`[${requestLogID}] response error (${retryMessage})`, formatRequestDetails({
        retryOfRequestLogID,
        url: response.url,
        status: response.status,
        headers: response.headers,
        message: errMessage,
        durationMs: Date.now() - startTime
      }));
      const err = this.makeStatusError(response.status, errJSON, errMessage, response.headers);
      throw err;
    }
    loggerFor(this).info(responseInfo);
    loggerFor(this).debug(`[${requestLogID}] response start`, formatRequestDetails({
      retryOfRequestLogID,
      url: response.url,
      status: response.status,
      headers: response.headers,
      durationMs: headersTime - startTime
    }));
    return { response, options, controller, requestLogID, retryOfRequestLogID, startTime };
  }
  getAPIList(path2, Page, opts) {
    return this.requestAPIList(Page, opts && "then" in opts ? opts.then((opts2) => ({ method: "get", path: path2, ...opts2 })) : { method: "get", path: path2, ...opts });
  }
  requestAPIList(Page, options) {
    const request = this.makeRequest(options, null, void 0);
    return new PagePromise(this, request, Page);
  }
  async fetchWithTimeout(url, init, ms, controller) {
    const { signal, method, ...options } = init || {};
    const abort = this._makeAbort(controller);
    if (signal)
      signal.addEventListener("abort", abort, { once: true });
    const timeout = setTimeout(abort, ms);
    const isReadableBody = globalThis.ReadableStream && options.body instanceof globalThis.ReadableStream || typeof options.body === "object" && options.body !== null && Symbol.asyncIterator in options.body;
    const fetchOptions = {
      signal: controller.signal,
      ...isReadableBody ? { duplex: "half" } : {},
      method: "GET",
      ...options
    };
    if (method) {
      fetchOptions.method = method.toUpperCase();
    }
    try {
      return await this.fetch.call(void 0, url, fetchOptions);
    } finally {
      clearTimeout(timeout);
    }
  }
  async shouldRetry(response) {
    const shouldRetryHeader = response.headers.get("x-should-retry");
    if (shouldRetryHeader === "true")
      return true;
    if (shouldRetryHeader === "false")
      return false;
    if (response.status === 408)
      return true;
    if (response.status === 409)
      return true;
    if (response.status === 429)
      return true;
    if (response.status >= 500)
      return true;
    return false;
  }
  async retryRequest(options, retriesRemaining, requestLogID, responseHeaders) {
    let timeoutMillis;
    const retryAfterMillisHeader = responseHeaders?.get("retry-after-ms");
    if (retryAfterMillisHeader) {
      const timeoutMs = parseFloat(retryAfterMillisHeader);
      if (!Number.isNaN(timeoutMs)) {
        timeoutMillis = timeoutMs;
      }
    }
    const retryAfterHeader = responseHeaders?.get("retry-after");
    if (retryAfterHeader && !timeoutMillis) {
      const timeoutSeconds = parseFloat(retryAfterHeader);
      if (!Number.isNaN(timeoutSeconds)) {
        timeoutMillis = timeoutSeconds * 1e3;
      } else {
        timeoutMillis = Date.parse(retryAfterHeader) - Date.now();
      }
    }
    if (timeoutMillis === void 0) {
      const maxRetries = options.maxRetries ?? this.maxRetries;
      timeoutMillis = this.calculateDefaultRetryTimeoutMillis(retriesRemaining, maxRetries);
    }
    await sleep(timeoutMillis);
    return this.makeRequest(options, retriesRemaining - 1, requestLogID);
  }
  calculateDefaultRetryTimeoutMillis(retriesRemaining, maxRetries) {
    const initialRetryDelay = 0.5;
    const maxRetryDelay = 8;
    const numRetries = maxRetries - retriesRemaining;
    const sleepSeconds = Math.min(initialRetryDelay * Math.pow(2, numRetries), maxRetryDelay);
    const jitter = 1 - Math.random() * 0.25;
    return sleepSeconds * jitter * 1e3;
  }
  async buildRequest(inputOptions, { retryCount = 0 } = {}) {
    const options = { ...inputOptions };
    const { method, path: path2, query, defaultBaseURL } = options;
    const url = this.buildURL(path2, query, defaultBaseURL);
    if ("timeout" in options)
      validatePositiveInteger("timeout", options.timeout);
    options.timeout = options.timeout ?? this.timeout;
    const { bodyHeaders, body } = this.buildBody({ options });
    const reqHeaders = await this.buildHeaders({ options: inputOptions, method, bodyHeaders, retryCount });
    const req = {
      method,
      headers: reqHeaders,
      ...options.signal && { signal: options.signal },
      ...globalThis.ReadableStream && body instanceof globalThis.ReadableStream && { duplex: "half" },
      ...body && { body },
      ...this.fetchOptions ?? {},
      ...options.fetchOptions ?? {}
    };
    return { req, url, timeout: options.timeout };
  }
  async buildHeaders({ options, method, bodyHeaders, retryCount }) {
    let idempotencyHeaders = {};
    if (this.idempotencyHeader && method !== "get") {
      if (!options.idempotencyKey)
        options.idempotencyKey = this.defaultIdempotencyKey();
      idempotencyHeaders[this.idempotencyHeader] = options.idempotencyKey;
    }
    const headers = buildHeaders([
      idempotencyHeaders,
      {
        Accept: "application/json",
        "User-Agent": this.getUserAgent(),
        "X-Stainless-Retry-Count": String(retryCount),
        ...options.timeout ? { "X-Stainless-Timeout": String(Math.trunc(options.timeout / 1e3)) } : {},
        ...getPlatformHeaders(),
        "X-Scenario-Task-Id": this.taskID
      },
      await this.authHeaders(options),
      this._options.defaultHeaders,
      bodyHeaders,
      options.headers
    ]);
    this.validateHeaders(headers);
    return headers.values;
  }
  _makeAbort(controller) {
    return () => controller.abort();
  }
  buildBody({ options }) {
    const { body, headers: rawHeaders } = options;
    if (!body) {
      if (body == null && "body" in options) {
        return this.#encoder({ body, headers: buildHeaders([rawHeaders]) });
      }
      return { bodyHeaders: void 0, body: void 0 };
    }
    const headers = buildHeaders([rawHeaders]);
    if (
      // Pass raw type verbatim
      ArrayBuffer.isView(body) || body instanceof ArrayBuffer || body instanceof DataView || typeof body === "string" && // Preserve legacy string encoding behavior for now
      headers.values.has("content-type") || // `Blob` is superset of `File`
      globalThis.Blob && body instanceof globalThis.Blob || // `FormData` -> `multipart/form-data`
      body instanceof FormData || // `URLSearchParams` -> `application/x-www-form-urlencoded`
      body instanceof URLSearchParams || // Send chunked stream (each chunk has own `length`)
      globalThis.ReadableStream && body instanceof globalThis.ReadableStream
    ) {
      return { bodyHeaders: void 0, body };
    } else if (typeof body === "object" && (Symbol.asyncIterator in body || Symbol.iterator in body && "next" in body && typeof body.next === "function")) {
      return { bodyHeaders: void 0, body: ReadableStreamFrom(body) };
    } else if (typeof body === "object" && headers.values.get("content-type") === "application/x-www-form-urlencoded") {
      return {
        bodyHeaders: { "content-type": "application/x-www-form-urlencoded" },
        body: this.stringifyQuery(body)
      };
    } else {
      return this.#encoder({ body, headers });
    }
  }
  static Scenario = this;
  static DEFAULT_TIMEOUT = 6e4;
  // 1 minute
  static ScenarioError = ScenarioError;
  static APIError = APIError;
  static APIConnectionError = APIConnectionError;
  static APIConnectionTimeoutError = APIConnectionTimeoutError;
  static APIUserAbortError = APIUserAbortError;
  static NotFoundError = NotFoundError;
  static ConflictError = ConflictError;
  static RateLimitError = RateLimitError;
  static BadRequestError = BadRequestError;
  static AuthenticationError = AuthenticationError;
  static InternalServerError = InternalServerError;
  static PermissionDeniedError = PermissionDeniedError;
  static UnprocessableEntityError = UnprocessableEntityError;
  static toFile = toFile;
  assets = new Assets(this);
  collections = new Collections(this);
  generate = new Generate(this);
  jobs = new Jobs(this);
  models = new Models2(this);
  oscu = new Oscu(this);
  pricing = new Pricing(this);
  projects = new Projects(this);
  recommendations = new Recommendations(this);
  search = new Search(this);
  tags = new Tags(this);
  teams = new Teams(this);
  uploads = new Uploads(this);
  usages = new Usages(this);
  workflows = new Workflows(this);
};
Scenario.Assets = Assets;
Scenario.Collections = Collections;
Scenario.Generate = Generate;
Scenario.Jobs = Jobs;
Scenario.Models = Models2;
Scenario.Oscu = Oscu;
Scenario.Pricing = Pricing;
Scenario.Projects = Projects;
Scenario.Recommendations = Recommendations;
Scenario.Search = Search;
Scenario.Tags = Tags;
Scenario.Teams = Teams;
Scenario.Uploads = Uploads;
Scenario.Usages = Usages;
Scenario.Workflows = Workflows;

// node_modules/@scenario-labs/sdk/lib/asset.mjs
var AssetMethods = class _AssetMethods {
  /**
   * Fetch the asset's content as bytes, using the signed `url` field on the
   * asset. Works in Node.js and in browsers with no extra setup.
   *
   * This is a thin wrapper around `fetch(asset.url)` — use `asset.url`
   * directly if you need streaming or a Response object.
   *
   * @example
   * ```ts
   * const res = await client.assets.retrieve(assetId);
   * const bytes = await res.asset.download();
   * await fs.writeFile('out.png', bytes);
   * ```
   */
  async download() {
    const res = await fetch(this.url);
    if (!res.ok) {
      throw new Error(`Failed to download asset ${this.id}: ${res.status} ${res.statusText}`);
    }
    return new Uint8Array(await res.arrayBuffer());
  }
  /** @internal Create an Asset from raw asset data. */
  static from(data) {
    return Object.assign(Object.create(_AssetMethods.prototype), data);
  }
};
var Asset = AssetMethods;
function enhanceAsset(promise) {
  return promise._thenUnwrap((data) => ({
    ...data,
    asset: Asset.from(data.asset)
  }));
}
var EnhancedAssets = class extends Assets {
  retrieve(assetID, query = {}, options) {
    return enhanceAsset(super.retrieve(assetID, query, options));
  }
  update(assetID, params, options) {
    return enhanceAsset(super.update(assetID, params, options));
  }
};

// node_modules/@scenario-labs/sdk/lib/scope.mjs
function extractScope(options) {
  const query = options?.query;
  if (!query)
    return void 0;
  const projectId = typeof query["projectId"] === "string" ? query["projectId"] : void 0;
  if (!projectId)
    return void 0;
  return { projectId };
}
function paramsProjectId(params) {
  if (!params || typeof params !== "object")
    return void 0;
  const projectId = params["projectId"];
  return typeof projectId === "string" && projectId ? projectId : void 0;
}
function sentScope(finalOptions, clientDefault) {
  const projectId = extractScope(finalOptions)?.projectId ?? clientDefault;
  return projectId ? { projectId } : void 0;
}
function hasExplicitProjectId(options, params) {
  return paramsProjectId(params) !== void 0 || extractScope(options) !== void 0;
}
function clientProjectId(client) {
  return client.projectId;
}
function withScope(scope, options) {
  if (!scope?.projectId)
    return options;
  const existingQuery = options?.query ?? {};
  return {
    ...options,
    query: { ...existingQuery, projectId: scope.projectId }
  };
}

// node_modules/@scenario-labs/sdk/lib/job.mjs
var TERMINAL_STATUSES = /* @__PURE__ */ new Set(["success", "failure", "canceled"]);
var JobMethods = class _JobMethods {
  /**
   * Poll until the job reaches a terminal status (success, failure, or canceled).
   *
   * @example
   * ```ts
   * const response = await client.workflows.run(workflowId, { body });
   * const completed = await response.job.wait();
   * console.log(completed.status);
   * ```
   */
  async wait(options) {
    const intervalMs = options?.intervalMs ?? 3e3;
    const timeoutMs = options?.timeoutMs ?? 12e4;
    const scope = waitOverrideScope(options) ?? this._scope;
    let elapsed = 0;
    while (elapsed < timeoutMs) {
      const response = await this._client.jobs.retrieve(this.jobId, void 0, withScope(scope));
      if (TERMINAL_STATUSES.has(response.job.status)) {
        return Job.from(this._client, response.job, scope);
      }
      await new Promise((resolve) => setTimeout(resolve, intervalMs));
      elapsed += intervalMs;
    }
    throw new Error(`Job ${this.jobId} did not complete within ${timeoutMs / 1e3}s`);
  }
  /** @internal Create a Job from raw job data, optionally remembering the originating scope. */
  static from(client, data, scope) {
    const job = Object.assign(Object.create(_JobMethods.prototype), data);
    Object.defineProperty(job, "_client", { value: client, enumerable: false });
    if (scope)
      Object.defineProperty(job, "_scope", { value: scope, enumerable: false });
    return job;
  }
};
var Job = JobMethods;
function enhanceJob(client, promise) {
  return promise._thenUnwrap((data, props) => ({
    ...data,
    job: Job.from(client, data.job, sentScope(props.options, clientProjectId(client)))
  }));
}
var EnhancedJobs = class extends Jobs {
  retrieve(jobID, query = {}, options) {
    return enhanceJob(this._client, super.retrieve(jobID, query, options));
  }
  triggerAction(jobID, params, options) {
    return enhanceJob(this._client, super.triggerAction(jobID, params, options));
  }
};
function waitOverrideScope(options) {
  if (!options?.projectId)
    return void 0;
  return { projectId: options.projectId };
}

// node_modules/@scenario-labs/sdk/lib/generate.mjs
var EnhancedGenerate = class extends Generate {
  caption(params, options) {
    return enhanceJob(this._client, super.caption(params, options));
  }
  describeStyle(params, options) {
    return enhanceJob(this._client, super.describeStyle(params, options));
  }
  detect(params, options) {
    return enhanceJob(this._client, super.detect(params, options));
  }
  embed(params, options) {
    return enhanceJob(this._client, super.embed(params, options));
  }
  patch(params, options) {
    return enhanceJob(this._client, super.patch(params, options));
  }
  runModel(modelID, params, options) {
    return enhanceJob(this._client, super.runModel(modelID, params, options));
  }
  translate(params, options) {
    return enhanceJob(this._client, super.translate(params, options));
  }
};

// node_modules/@scenario-labs/sdk/lib/models.mjs
var ModelEntity = class _ModelEntity {
  /**
   * Generate with this model. Shortcut for
   * `client.generate.runModel(this.id, params)`.
   *
   * Returns an enhanced response where `response.job` has `.wait()`.
   * If the model was fetched with a `projectId` scope (per-call override or
   * client default), that scope is reused unless overridden by
   * `options.query`.
   */
  run(params, options) {
    const scope = hasExplicitProjectId(options, params) ? void 0 : this._scope;
    return this._client.generate.runModel(this.id, params, withScope(scope, options));
  }
  /** @internal Create a ModelEntity wrapping raw model data, optionally remembering the originating scope. */
  static from(client, data, scope) {
    const entity = Object.assign(Object.create(_ModelEntity.prototype), data);
    Object.defineProperty(entity, "_client", { value: client, enumerable: false });
    if (scope)
      Object.defineProperty(entity, "_scope", { value: scope, enumerable: false });
    return entity;
  }
};
var EnhancedTrain = class extends Train {
  trigger(modelID, params, options) {
    return enhanceJob(this._client, super.trigger(modelID, params, options));
  }
};
var EnhancedModels = class extends Models2 {
  train = new EnhancedTrain(this._client);
  retrieve(modelID, query = {}, options) {
    const client = this._client;
    return super.retrieve(modelID, query, options)._thenUnwrap((data, props) => ({
      ...data,
      model: ModelEntity.from(client, data.model, sentScope(props.options, client.projectId))
    }));
  }
};

// node_modules/@scenario-labs/sdk/lib/query.mjs
function normalizeQuery(options, defaultQuery) {
  const query = options.query;
  if (typeof query !== "object" || query === null)
    return;
  const proto = Object.getPrototypeOf(query);
  if (proto !== Object.prototype && proto !== null)
    return;
  options.query = Object.fromEntries(Object.entries(query).filter(([key, value]) => value !== void 0 && !(defaultQuery && Object.prototype.hasOwnProperty.call(defaultQuery, key) && (value === null || value === ""))));
}

// node_modules/@scenario-labs/sdk/lib/upload.mjs
var MIN_PART_SIZE = 6e6;
var MAX_PART_SIZE = 5368709120;
var MAX_PARTS = 1e4;
var MAX_FILE_SIZE = 5497558138880;
var TERMINAL_STATUSES2 = /* @__PURE__ */ new Set(["complete", "failed", "imported"]);
var UploadMethods = class _UploadMethods {
  /**
   * Poll until the upload has been processed into an entity (asset or model),
   * or reaches a terminal state (`imported`, `complete`, `failed`). Resolves
   * with the latest upload data so you can read `entityId`, `status`, or
   * `errorMessage` without a follow-up retrieve.
   *
   * @example
   * ```ts
   * const res = await client.uploads.retrieve(uploadId);
   * const done = await res.upload.wait();
   * if (done.status === 'failed') throw new Error(done.errorMessage);
   * console.log(done.entityId);
   * ```
   */
  async wait(options) {
    const scope = waitOverrideScope2(options) ?? this._scope;
    const final = await pollUntilImported(() => this._client.uploads.retrieve(this.id, void 0, withScope(scope)), options?.intervalMs ?? 2e3, options?.timeoutMs ?? 3e5);
    return _UploadMethods.from(this._client, final.upload, scope);
  }
  /** @internal Create an Upload from raw upload data, optionally remembering the originating scope. */
  static from(client, data, scope) {
    const upload = Object.assign(Object.create(_UploadMethods.prototype), data);
    Object.defineProperty(upload, "_client", { value: client, enumerable: false });
    if (scope)
      Object.defineProperty(upload, "_scope", { value: scope, enumerable: false });
    return upload;
  }
};
var Upload = UploadMethods;
function enhanceUpload(client, promise) {
  return promise._thenUnwrap((data, props) => ({
    ...data,
    upload: Upload.from(client, data.upload, sentScope(props.options, clientProjectId(client)))
  }));
}
var EnhancedUploads = class extends Uploads {
  create(body, options) {
    return enhanceUpload(this._client, super.create(body, options));
  }
  retrieve(uploadID, query = {}, options) {
    return enhanceUpload(this._client, super.retrieve(uploadID, query, options));
  }
  triggerAction(uploadID, body, options) {
    return enhanceUpload(this._client, super.triggerAction(uploadID, body, options));
  }
  /**
   * Upload a file end-to-end. Computes an optimal part size (within AWS's
   * 5 MiB / 5 GiB / 10,000-part bounds), uploads all parts in parallel,
   * triggers completion, polls until the server has validated and imported
   * the file, and returns the resolved entity.
   *
   * The returned type narrows on `kind`: `'model'` returns a Model,
   * everything else returns an Asset.
   *
   * @example
   * ```ts
   * // From a file path (Node)
   * const { asset } = await client.uploads.uploadFile({
   *   file: './photo.jpg',
   *   fileName: 'photo.jpg',
   *   contentType: 'image/jpeg',
   *   kind: 'image',
   * });
   * console.log(asset.id, asset.url);
   *
   * // Or from bytes / Blob — anything you already have in memory
   * await client.uploads.uploadFile({
   *   file: new Blob([pngBytes], { type: 'image/png' }),
   *   fileName: 'generated.png',
   *   contentType: 'image/png',
   *   kind: 'image',
   * });
   * ```
   */
  async uploadFile(params, options) {
    const bytes = await normalizeToBytes(params.file);
    const fileSize = bytes.byteLength;
    if (fileSize === 0) {
      throw new Error("Cannot upload an empty file");
    }
    if (fileSize > MAX_FILE_SIZE) {
      throw new Error(`File size (${fileSize} bytes) exceeds the maximum allowed size of ${MAX_FILE_SIZE} bytes (5 TiB)`);
    }
    const requiredPartSize = Math.ceil(fileSize / MAX_PARTS);
    const partSize = Math.max(MIN_PART_SIZE, requiredPartSize);
    if (partSize > MAX_PART_SIZE) {
      throw new Error(`File size (${fileSize} bytes) requires a part size of ${partSize} bytes, which exceeds the maximum part size of ${MAX_PART_SIZE} bytes (5 GiB)`);
    }
    const partsCount = Math.max(1, Math.ceil(fileSize / partSize));
    const createBody = {
      fileName: params.fileName,
      fileSize,
      contentType: params.contentType,
      kind: params.kind,
      parts: partsCount,
      ...params.kind !== "model" && params.assetOptions ? { assetOptions: params.assetOptions } : {}
    };
    const createRes = await this.create(createBody, options);
    const session = createRes.upload;
    const uploadId = session.id;
    const parts = session.parts;
    if (parts?.length !== partsCount) {
      throw new Error(`Expected ${partsCount} presigned part URL(s), got ${parts?.length ?? 0}`);
    }
    const concurrency = Math.max(1, params.partConcurrency ?? 4);
    await uploadPartsWithConcurrency(bytes, parts, partSize, concurrency);
    await this.triggerAction(uploadId, { action: "complete" }, options);
    const final = await pollUntilImported(() => this.retrieve(uploadId, void 0, options), params.pollIntervalMs ?? 2e3, params.pollTimeoutMs ?? 3e5);
    if (final.upload.status === "failed") {
      throw new Error(`Upload ${uploadId} failed: ${final.upload.errorMessage ?? "<no error message>"}`);
    }
    const entityId = final.upload.entityId;
    if (!entityId) {
      throw new Error(`Upload ${uploadId} reached status "${final.upload.status}" but has no entityId`);
    }
    if (params.kind === "model") {
      const model = await this._client.models.retrieve(entityId, void 0, options);
      return model;
    }
    const asset = await this._client.assets.retrieve(entityId, void 0, options);
    return asset;
  }
};
function waitOverrideScope2(options) {
  if (!options?.projectId)
    return void 0;
  return { projectId: options.projectId };
}
async function normalizeToBytes(input) {
  if (typeof input === "string") {
    const { readFile } = await import("node:fs/promises");
    return new Uint8Array(await readFile(input));
  }
  if (input instanceof Uint8Array) {
    return input;
  }
  if (typeof Blob !== "undefined" && input instanceof Blob) {
    return new Uint8Array(await input.arrayBuffer());
  }
  throw new Error("uploadFile: unsupported input type \u2014 expected a path string, Uint8Array, or Blob");
}
async function uploadPartsWithConcurrency(bytes, parts, partSize, concurrency) {
  const sorted = [...parts].sort((a, b) => a.number - b.number);
  let nextIndex = 0;
  const workers = Array.from({ length: concurrency }, () => worker());
  await Promise.all(workers);
  async function worker() {
    while (true) {
      const i = nextIndex++;
      if (i >= sorted.length)
        return;
      const part = sorted[i];
      if (!part)
        continue;
      const start = i * partSize;
      const end = Math.min(bytes.byteLength, start + partSize);
      const chunk = bytes.subarray(start, end);
      const res = await fetch(part.url, { method: "PUT", body: chunk });
      if (!res.ok) {
        throw new Error(`Failed to upload part ${part.number}/${sorted.length}: ${res.status} ${res.statusText}`);
      }
    }
  }
}
async function pollUntilImported(retrieve, intervalMs, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const res = await retrieve();
    const { status } = res.upload;
    if (res.upload.entityId || TERMINAL_STATUSES2.has(status)) {
      return res;
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new Error(`Upload did not reach a terminal status within ${timeoutMs / 1e3}s`);
}

// node_modules/@scenario-labs/sdk/lib/user_selection_limits.mjs
var USER_SELECTION_MIN_SELECT = 1;
var USER_SELECTION_MAX_CANDIDATES = 50;
var USER_SELECTION_DEFAULT_MAX = 100;

// node_modules/@scenario-labs/sdk/lib/workflow_validator.mjs
var VALID_NODE_TYPES = /* @__PURE__ */ new Set([
  "custom-model",
  "for-each",
  "generate-prompt",
  "list",
  "logic",
  "model",
  "organize-assets",
  "remove-background",
  "transform",
  "user-approval",
  "user-selection",
  "workflow"
]);
var USER_SELECTION_INPUT_TYPES = /* @__PURE__ */ new Set(["file_array", "string_array"]);
var ORGANIZE_ASSETS_ASSET_INPUT_TYPES = /* @__PURE__ */ new Set(["file", "file_array"]);
var ORGANIZE_ASSETS_VALUE_INPUT_NAMES = /* @__PURE__ */ new Set(["tags", "collectionIds"]);
var FOR_EACH_INPUT_TYPES = /* @__PURE__ */ new Set(["file_array", "string_array", "connection"]);
function validateWorkflowFlow(flow) {
  const nodeIds = /* @__PURE__ */ new Set();
  const nodeTypes = /* @__PURE__ */ new Map();
  const firstSeenAt = /* @__PURE__ */ new Map();
  for (let i = 0; i < flow.length; i++) {
    const node = flow[i];
    if (typeof node.id !== "string" || !node.id) {
      throw new Error(`Node at index ${i} is missing an "id" field`);
    }
    if (nodeIds.has(node.id)) {
      throw new Error(`Duplicate node id "${node.id}" at index ${i} (first seen at index ${firstSeenAt.get(node.id)})`);
    }
    nodeIds.add(node.id);
    firstSeenAt.set(node.id, i);
    const label = `"${node.id}"`;
    if (typeof node.type !== "string" || !VALID_NODE_TYPES.has(node.type)) {
      throw new Error(`Node ${label} has invalid type "${node.type}". Valid types are: ${[...VALID_NODE_TYPES].join(", ")}`);
    }
    const type = node.type;
    nodeTypes.set(node.id, type);
    if (type === "custom-model" && !node.modelId) {
      throw new Error(`Node ${label} (custom-model) is missing required field "modelId"`);
    }
    if (type === "workflow" && !node.workflowId) {
      throw new Error(`Node ${label} (workflow) is missing required field "workflowId"`);
    }
    if (type === "logic" && !node.logicType) {
      throw new Error(`Node ${label} (logic) is missing required field "logicType"`);
    }
    if (type === "for-each") {
      const hasLoopBody = Array.isArray(node.loopBodyNodeIds) && node.loopBodyNodeIds.length > 0;
      const hasCount = typeof node.count === "number" && node.count > 0;
      if (!hasLoopBody && !hasCount) {
        const hasListInput = Array.isArray(node.inputs) && node.inputs.length > 0;
        const hint = hasListInput ? "" : "; the Loop has no list input, so it has nothing to iterate over: connect a list (such as a multi-image asset or a Split Text) to one of its inputs";
        throw new Error(`Node ${label} (for-each) requires either "loopBodyNodeIds" (non-empty array) or "count" (positive number)${hint}`);
      }
      validateLoopResultNodeIds(label, node);
      if (Array.isArray(node.inputs)) {
        for (const input of node.inputs) {
          if (typeof input.type === "string" && FOR_EACH_INPUT_TYPES.has(input.type))
            continue;
          throw new Error(`Node ${label} (for-each) input "${String(input.name)}" must be a list (file_array or string_array), got "${String(input.type)}"`);
        }
      }
    }
    if (type === "user-selection") {
      validateUserSelectionNode(label, node);
    }
    if (type === "organize-assets") {
      validateOrganizeAssetsNode(label, node);
    }
  }
  const organizeAssetsNodeIds = new Set(flow.filter((n) => n.type === "organize-assets").map((n) => n.id));
  for (const rawNode of flow) {
    const node = rawNode;
    const nodeId = node.id;
    if (Array.isArray(node.dependsOn)) {
      for (const depId of node.dependsOn) {
        if (typeof depId === "string" && !nodeIds.has(depId)) {
          throw new Error(`Node "${nodeId}" dependsOn unknown node "${depId}"`);
        }
      }
    }
    if (Array.isArray(node.inputs)) {
      for (const input of node.inputs) {
        validateInputRefs(nodeId, input, nodeIds, nodeTypes);
      }
      if (organizeAssetsNodeIds.size > 0) {
        const inputs = node.inputs;
        const readIds = [
          ...collectPlainRefs(inputs).map(({ refNode }) => refNode),
          ...collectConditionalRefs(inputs).flat()
        ];
        const readOrganizeId = readIds.find((id) => organizeAssetsNodeIds.has(id));
        if (readOrganizeId) {
          throw new Error(`Node "${nodeId}" reads organize-assets node "${readOrganizeId}", which has no output`);
        }
      }
    }
    if (Array.isArray(node.loopBodyNodeIds)) {
      for (const bodyId of node.loopBodyNodeIds) {
        if (typeof bodyId === "string" && !nodeIds.has(bodyId)) {
          throw new Error(`Node "${nodeId}" loopBodyNodeIds references unknown node "${bodyId}"`);
        }
      }
    }
  }
}
function validateLoopResultNodeIds(label, node) {
  if (node.loopResultNodeIds === void 0)
    return;
  if (!Array.isArray(node.loopResultNodeIds)) {
    throw new Error(`Node ${label} (for-each) "loopResultNodeIds" must be an array of node ids`);
  }
  const body = new Set(Array.isArray(node.loopBodyNodeIds) ? node.loopBodyNodeIds : []);
  for (const resultId of node.loopResultNodeIds) {
    if (typeof resultId !== "string" || !body.has(resultId)) {
      throw new Error(`Node ${label} (for-each) loopResultNodeIds entry "${String(resultId)}" is not in its loopBodyNodeIds`);
    }
  }
}
function collectConditionalRefs(inputs) {
  const lists = [];
  for (const input of inputs) {
    const conditional = input.ref?.conditional;
    if (Array.isArray(conditional)) {
      lists.push(conditional.filter((id) => typeof id === "string"));
    }
    if (Array.isArray(input.items)) {
      for (const item of input.items) {
        if (Array.isArray(item))
          lists.push(...collectConditionalRefs(item));
      }
    }
  }
  return lists;
}
function collectPlainRefs(inputs) {
  const refs = [];
  for (const input of inputs) {
    const refNode = input.ref?.node;
    if (input.type !== "connection" && typeof refNode === "string" && refNode !== "workflow") {
      refs.push({
        inputName: typeof input.name === "string" && input.name ? input.name : "(unnamed)",
        refNode
      });
    }
    if (Array.isArray(input.items)) {
      for (const item of input.items) {
        if (Array.isArray(item))
          refs.push(...collectPlainRefs(item));
      }
    }
  }
  return refs;
}
function validateInputRefs(nodeId, input, nodeIds, nodeTypes) {
  const inputName = typeof input.name === "string" && input.name ? input.name : "(unnamed)";
  if (input.ref) {
    const { node: refNode, conditional } = input.ref;
    if (typeof refNode === "string" && refNode !== "workflow" && !nodeIds.has(refNode)) {
      throw new Error(`Node "${nodeId}" input "${inputName}" references unknown node "${refNode}"`);
    }
    if (input.type === "cel_data" && refNode !== void 0 && refNode !== "workflow" && nodeTypes.get(refNode) !== "transform") {
      throw new Error(`Node ${nodeId} input ${inputName} of type cel_data must reference a transform node or a workflow input`);
    }
    if (Array.isArray(conditional)) {
      for (const condId of conditional) {
        if (typeof condId === "string" && !nodeIds.has(condId)) {
          throw new Error(`Node "${nodeId}" input "${inputName}" has a conditional ref pointing to unknown node "${condId}"`);
        }
      }
    }
  }
  if (Array.isArray(input.items)) {
    for (const item of input.items) {
      if (Array.isArray(item)) {
        for (const subInput of item) {
          validateInputRefs(nodeId, subInput, nodeIds, nodeTypes);
        }
      }
    }
  }
}
function validateUserSelectionNode(label, node) {
  const inputs = Array.isArray(node.inputs) ? node.inputs : [];
  const selectionInputs = inputs.filter((input2) => typeof input2.type === "string" && USER_SELECTION_INPUT_TYPES.has(input2.type));
  const otherInputs = inputs.filter((input2) => !(typeof input2.type === "string" && USER_SELECTION_INPUT_TYPES.has(input2.type)));
  if (selectionInputs.length !== 1) {
    throw new Error(`Node ${label} (user-selection) must have exactly one input of type file_array or string_array`);
  }
  for (const input2 of otherInputs) {
    if (input2.type !== "connection") {
      throw new Error(`Node ${label} (user-selection) only allows an optional connection input besides the selection array, got "${String(input2.type)}"`);
    }
  }
  const input = selectionInputs[0];
  const min = input.min === void 0 ? USER_SELECTION_MIN_SELECT : input.min;
  const max = input.max === void 0 ? USER_SELECTION_DEFAULT_MAX : input.max;
  if (typeof min !== "number" || !Number.isInteger(min) || min < USER_SELECTION_MIN_SELECT || min > USER_SELECTION_MAX_CANDIDATES) {
    throw new Error(`Node ${label} (user-selection) input.min must be an integer between ${USER_SELECTION_MIN_SELECT} and ${USER_SELECTION_MAX_CANDIDATES}`);
  }
  if (typeof max !== "number" || !Number.isInteger(max) || max < USER_SELECTION_MIN_SELECT || max > USER_SELECTION_DEFAULT_MAX) {
    throw new Error(`Node ${label} (user-selection) input.max must be an integer between ${USER_SELECTION_MIN_SELECT} and ${USER_SELECTION_DEFAULT_MAX}`);
  }
  if (min > max) {
    throw new Error(`Node ${label} (user-selection) input.min (${min}) must be <= input.max (${max})`);
  }
}
function validateOrganizeAssetsNode(label, node) {
  const inputs = Array.isArray(node.inputs) ? node.inputs : [];
  let hasAssetInput = false;
  let valueCount = 0;
  for (const input of inputs) {
    const type = typeof input.type === "string" ? input.type : "";
    const name = typeof input.name === "string" ? input.name : "";
    if (ORGANIZE_ASSETS_VALUE_INPUT_NAMES.has(name)) {
      if (type !== "string_array" || input.ref !== void 0 || !Array.isArray(input.value) || input.value.some((item) => typeof item !== "string")) {
        throw new Error(`Node ${label} (organize-assets) input "${name}" must be a string_array value`);
      }
      valueCount += input.value.filter((item) => item.trim() !== "").length;
    } else if (ORGANIZE_ASSETS_ASSET_INPUT_TYPES.has(type)) {
      if (!input.ref) {
        throw new Error(`Node ${label} (organize-assets) asset input "${name}" must reference another node`);
      }
      hasAssetInput = true;
    } else if (type !== "connection") {
      throw new Error(`Node ${label} (organize-assets) only allows file or file_array inputs, "tags", "collectionIds" and connections, got "${type}"`);
    }
  }
  if (!hasAssetInput) {
    throw new Error(`Node ${label} (organize-assets) must have at least one file or file_array input`);
  }
  if (valueCount === 0) {
    throw new Error(`Node ${label} (organize-assets) needs at least one tag or one collection`);
  }
}

// node_modules/@scenario-labs/sdk/lib/workflow.mjs
var WorkflowEntity = class _WorkflowEntity {
  /** Find a node in the workflow definition by ID. */
  findNode(nodeId) {
    return this.flow.find((node) => node.id === nodeId);
  }
  /** Get all nodes of a specific type from the workflow definition. */
  getNodesByType(type) {
    return this.flow.filter((node) => node.type === type);
  }
  /**
   * Validate the structural integrity of a workflow flow.
   * Throws an `Error` with a human-readable message on the first violation found.
   */
  validate() {
    validateWorkflowFlow(this.flow);
  }
  /**
   * Run this workflow. Shortcut for
   * `client.workflows.run(this.id, params)`.
   *
   * Returns an enhanced response where `response.job` has `.wait()`.
   * If the workflow was fetched with a `projectId` scope (per-call override
   * or client default), that scope is reused unless overridden by
   * `options.query`.
   */
  run(params, options) {
    const scope = hasExplicitProjectId(options, params) ? void 0 : this._scope;
    return this._client.workflows.run(this.id, params, withScope(scope, options));
  }
  /** @internal Create a WorkflowEntity from raw workflow data, optionally remembering the originating scope. */
  static from(client, data, scope) {
    const entity = Object.assign(Object.create(_WorkflowEntity.prototype), data);
    Object.defineProperty(entity, "_client", { value: client, enumerable: false });
    if (scope)
      Object.defineProperty(entity, "_scope", { value: scope, enumerable: false });
    return entity;
  }
};
var EnhancedWorkflows = class extends Workflows {
  /**
   * Get workflow by ID. Returns an enhanced response where `workflow` has
   * `findNode()`, `getNodesByType()`, and `validate()`.
   */
  retrieve(workflowID, query = {}, options) {
    const client = this._client;
    return super.retrieve(workflowID, query, options)._thenUnwrap((data, props) => ({
      ...data,
      workflow: WorkflowEntity.from(client, data.workflow, sentScope(props.options, client.projectId))
    }));
  }
  /** Run a workflow. Returns an enhanced response where `job` has `.wait()`. */
  run(workflowID, params, options) {
    return enhanceJob(this._client, super.run(workflowID, params, options));
  }
  /** Approve a user approval node. Returns an enhanced response where `job` has `.wait()`. */
  userApproval(workflowID, body, options) {
    return enhanceJob(this._client, super.userApproval(workflowID, body, options));
  }
  /** Answer a user selection node. Returns an enhanced response where `job` has `.wait()`. */
  userSelection(workflowID, params, options) {
    return enhanceJob(this._client, super.userSelection(workflowID, params, options));
  }
};

// node_modules/@scenario-labs/sdk/lib/scenario.mjs
var Scenario2 = class extends Scenario {
  workflows = new EnhancedWorkflows(this);
  generate = new EnhancedGenerate(this);
  models = new EnhancedModels(this);
  uploads = new EnhancedUploads(this);
  assets = new EnhancedAssets(this);
  jobs = new EnhancedJobs(this);
  /** The default project this client scopes every request to, or `null` if unset. */
  projectId;
  constructor(options = {}) {
    const { projectId, defaultQuery, ...rest } = options;
    const cleanedDefaultQuery = stripKey(defaultQuery, "projectId");
    super({
      ...rest,
      // Pass projectId through so it lands in `_options` and survives a
      // `withOptions()` round-trip. The base ClientOptions doesn't declare
      // this field, hence the cast.
      projectId,
      defaultQuery: projectId ? { ...cleanedDefaultQuery, projectId } : cleanedDefaultQuery
    });
    this.projectId = projectId ?? null;
  }
  /** Keep unset query values from erasing the client's `defaultQuery` (see `./query`). */
  async prepareOptions(options) {
    await super.prepareOptions(options);
    normalizeQuery(options, this.defaultQuery());
  }
};
function stripKey(obj, key) {
  if (!obj || !(key in obj))
    return obj;
  const { [key]: _omit, ...rest } = obj;
  return rest;
}

// node_modules/@marcbachmann/cel-js/lib/errors.js
var CelError = class extends Error {
  #node;
  #code;
  #range;
  #summary;
  constructor({ name, code, message, node, cause, range }) {
    super(message, cause ? { cause } : void 0);
    this.name = name;
    this.#code = code;
    this.#summary = message;
    this.#node = node;
    this.#range = range && normalizeRange(range) || normalizeRange(node);
    if (!node?.input) return;
    this.message = formatErrorWithHighlight(this.#summary, node, this.#range);
  }
  get node() {
    return this.#node;
  }
  get code() {
    return this.#code;
  }
  get range() {
    return this.#range;
  }
  get summary() {
    return this.#summary;
  }
  withAst(node) {
    if (this.#node || !node?.input) return this;
    this.#node = node;
    this.#range ??= normalizeRange(node);
    this.message = formatErrorWithHighlight(this.#summary, node, this.#range);
    return this;
  }
};
function normalizeArgs(name, defaultCode, message, node, cause) {
  if (typeof message === "string") return { name, code: defaultCode, message, node, cause };
  const opts = message;
  if (typeof opts !== "object") throw new Error("First param to error must be a string or object");
  return {
    name,
    code: opts.code || defaultCode,
    message: opts.message,
    node: opts.node,
    cause: opts.cause,
    range: opts.range
  };
}
var ParseError = class extends CelError {
  constructor(message, node, cause) {
    super(normalizeArgs("ParseError", "parse_error", message, node, cause));
  }
};
var EvaluationError = class extends CelError {
  constructor(message, node, cause) {
    super(normalizeArgs("EvaluationError", "evaluation_error", message, node, cause));
  }
};
var TypeError2 = class extends CelError {
  constructor(message, node, cause) {
    super(normalizeArgs("TypeError", "type_error", message, node, cause));
  }
};
function parseError(code, message, node) {
  if (typeof code === "object") return new ParseError(code);
  return new ParseError({ code, message, node });
}
function evaluationError(code, message, node) {
  if (typeof code === "object") return new EvaluationError(code);
  return new EvaluationError({ code, message, node });
}
function typeError(code, message, node) {
  if (typeof code === "object") return new TypeError2(code);
  return new TypeError2({ code, message, node });
}
function normalizeRange(node) {
  const start = node?.pos ?? node?.start;
  if (typeof start !== "number") return;
  const end = typeof node.end === "number" ? node.end : start;
  return { start, end };
}
function formatErrorWithHighlight(message, node, range) {
  const pos = node.pos ?? range?.start;
  if (typeof pos !== "number") return message;
  const input = node.input;
  let lineNum = 1;
  let currentPos = 0;
  let columnNum = 0;
  while (currentPos < pos) {
    if (input[currentPos] === "\n") {
      lineNum++;
      columnNum = 0;
    } else {
      columnNum++;
    }
    currentPos++;
  }
  let contextStart = pos;
  let contextEnd = pos;
  while (contextStart > 0 && input[contextStart - 1] !== "\n") contextStart--;
  while (contextEnd < input.length && input[contextEnd] !== "\n") contextEnd++;
  const line = input.slice(contextStart, contextEnd);
  const highlight = `> ${`${lineNum}`.padStart(4, " ")} | ${line}
${" ".repeat(9 + columnNum)}^`;
  return `${message}

${highlight}`;
}
function attachErrorAst(error, node) {
  if (error instanceof CelError) return error.withAst(node);
  return error;
}

// node_modules/@marcbachmann/cel-js/lib/optional.js
var Optional = class _Optional {
  #value;
  constructor(value) {
    this.#value = value;
  }
  static of(value) {
    if (value === void 0) return OPTIONAL_NONE;
    return new _Optional(value);
  }
  static none() {
    return OPTIONAL_NONE;
  }
  hasValue() {
    return this.#value !== void 0;
  }
  value() {
    if (this.#value === void 0) {
      throw evaluationError("optional_value_missing", "Optional value is not present");
    }
    return this.#value;
  }
  or(optional) {
    if (this.#value !== void 0) return this;
    if (optional instanceof _Optional) return optional;
    throw evaluationError(
      "invalid_optional_argument",
      "Optional.or must be called with an Optional argument"
    );
  }
  orValue(defaultValue) {
    return this.#value === void 0 ? defaultValue : this.#value;
  }
  get [Symbol.toStringTag]() {
    return "optional";
  }
  [/* @__PURE__ */ Symbol.for("nodejs.util.inspect.custom")]() {
    return this.#value === void 0 ? `Optional { none }` : `Optional { value: ${JSON.stringify(this.#value)} }`;
  }
};
var OPTIONAL_NONE = Object.freeze(new Optional());
var OptionalNamespace = class {
};
var optionalNamespace = new OptionalNamespace();
function toggleOptionalTypes(registry, enable) {
  const optionalConstant = enable ? optionalNamespace : void 0;
  registry.deleteVariable("optional");
  registry.registerConstant("optional", "OptionalNamespace", optionalConstant);
}
function register(registry) {
  const sync = { async: false };
  const functionOverload = (sig, handler) => registry.registerFunctionOverload(sig, handler, sync);
  const optionalConstant = registry.enableOptionalTypes ? optionalNamespace : void 0;
  registry.registerType("OptionalNamespace", OptionalNamespace);
  registry.registerConstant("optional", "OptionalNamespace", optionalConstant);
  functionOverload("optional.hasValue(): bool", (v) => v.hasValue());
  functionOverload("optional<A>.value(): A", (v) => v.value());
  registry.registerFunctionOverload("OptionalNamespace.none(): optional<T>", () => Optional.none());
  functionOverload("OptionalNamespace.of(A): optional<A>", (_, value) => Optional.of(value));
  function ensureOptional(value, ast, description) {
    if (value instanceof Optional) return value;
    throw evaluationError("optional_expected", `${description} must be optional`, ast);
  }
  function evaluateOptional(ev, macro, ctx) {
    const v = ev.eval(macro.receiver, ctx);
    if (v instanceof Promise) return v.then((_v) => handleOptionalResolved(_v, ev, macro, ctx));
    return handleOptionalResolved(v, ev, macro, ctx);
  }
  function handleOptionalResolved(value, ev, macro, ctx) {
    const optional = ensureOptional(value, macro.receiver, `${macro.functionDesc} receiver`);
    if (optional.hasValue()) return macro.onHasValue(optional);
    return macro.onEmpty(ev, macro, ctx);
  }
  function ensureOptionalType(checker, node, ctx, description) {
    const type = checker.check(node, ctx);
    if (type.kind === "optional") return type;
    if (type.kind === "dyn") return checker.getType("optional");
    throw checker.createError("optional_expected", `${description} must be optional, got '${type}'`, node);
  }
  function createOptionalMacro({ functionDesc, evaluate: evaluate2, typeCheck, onHasValue, onEmpty }) {
    return ({ ast, args, receiver }) => ({
      ast,
      functionDesc,
      receiver,
      arg: args[0],
      evaluate: evaluate2,
      typeCheck,
      onHasValue,
      onEmpty
    });
  }
  const invalidOrValueReceiver = "optional.orValue() receiver";
  const invalidOrReceiver = "optional.or(optional) receiver";
  const invalidOrArg = "optional.or(optional) argument";
  registry.registerFunctionOverload(
    "optional.or(ast): optional<dyn>",
    createOptionalMacro({
      functionDesc: "optional.or(optional)",
      evaluate: evaluateOptional,
      typeCheck(check2, macro, ctx) {
        const l = ensureOptionalType(check2, macro.receiver, ctx, invalidOrReceiver);
        const r = ensureOptionalType(check2, macro.arg, ctx, invalidOrArg);
        if (!(macro.receiver.maybeAsync || macro.arg.maybeAsync)) macro.ast.setMeta("async", false);
        const unified = l.unify(check2.registry, r);
        if (unified) return unified;
        throw check2.createError(
          "incompatible_argument_type",
          `${macro.functionDesc} argument must be compatible type, got '${l}' and '${r}'`,
          macro.arg
        );
      },
      onHasValue: (optional) => optional,
      onEmpty(ev, macro, ctx) {
        const ast = macro.arg;
        const v = ev.eval(ast, ctx);
        if (v instanceof Promise) return v.then((_v) => ensureOptional(_v, ast, invalidOrArg));
        return ensureOptional(v, ast, invalidOrArg);
      }
    })
  );
  registry.registerFunctionOverload(
    "optional.orValue(ast): dyn",
    createOptionalMacro({
      functionDesc: "optional.orValue(value)",
      onHasValue: (optionalValue) => optionalValue.value(),
      onEmpty(ev, macro, ctx) {
        return ev.eval(macro.arg, ctx);
      },
      evaluate: evaluateOptional,
      typeCheck(check2, macro, ctx) {
        const l = ensureOptionalType(check2, macro.receiver, ctx, invalidOrValueReceiver).valueType;
        const r = check2.check(macro.arg, ctx);
        if (!(macro.receiver.maybeAsync || macro.arg.maybeAsync)) macro.ast.setMeta("async", false);
        const unified = l.unify(check2.registry, r);
        if (unified) return unified;
        throw check2.createError(
          "incompatible_argument_type",
          `${macro.functionDesc} argument must be compatible type, got '${l}' and '${r}'`,
          macro.arg
        );
      }
    })
  );
}

// node_modules/@marcbachmann/cel-js/lib/globals.js
var hasOwn2 = Object.hasOwn;
var objKeys = Object.keys;
var objFreeze = Object.freeze;
var objEntries = Object.entries;
var isArray2 = Array.isArray;
var arrayFrom = Array.from;
var MIN_UINT = 0n;
var MAX_UINT = 18446744073709551615n;
var MAX_INT = 9223372036854775807n;
var MIN_INT = -9223372036854775808n;
function isAsync(fn, fallback) {
  if (fn?.[Symbol.toStringTag] === "AsyncFunction") return true;
  return typeof fallback === "boolean" ? fallback : true;
}
var RESERVED = /* @__PURE__ */ new Set([
  "as",
  "break",
  "const",
  "continue",
  "else",
  "for",
  "function",
  "if",
  "import",
  "let",
  "loop",
  "package",
  "namespace",
  "return",
  "var",
  "void",
  "while",
  "__proto__",
  "prototype"
]);

// node_modules/@marcbachmann/cel-js/lib/functions.js
var UnsignedInt = class {
  #value;
  constructor(value) {
    this.verify(typeof value === "bigint" ? value : BigInt(value));
  }
  get value() {
    return this.#value;
  }
  valueOf() {
    return this.#value;
  }
  toString() {
    return `${this.#value}`;
  }
  verify(v) {
    if (v < MIN_UINT || v > MAX_UINT) {
      throw evaluationError("numeric_overflow", "Unsigned integer overflow");
    }
    this.#value = v;
  }
  get [Symbol.toStringTag]() {
    return `value = ${this.#value}`;
  }
  [/* @__PURE__ */ Symbol.for("nodejs.util.inspect.custom")]() {
    return `UnsignedInteger { value: ${this.#value} }`;
  }
};
var billion = 1e9;
var billionBigInt = 1000000000n;
var UNIT_NANOSECONDS = {
  h: 3600000000000n,
  m: 60000000000n,
  s: billionBigInt,
  ms: 1000000n,
  us: 1000n,
  \u00B5s: 1000n,
  ns: 1n
};
var Duration = class _Duration {
  #seconds;
  #nanos;
  constructor(seconds, nanos = 0) {
    this.#seconds = BigInt(seconds);
    this.#nanos = nanos;
  }
  get seconds() {
    return this.#seconds;
  }
  get nanos() {
    return this.#nanos;
  }
  valueOf() {
    return Number(this.#seconds) * 1e3 + this.#nanos / 1e6;
  }
  static fromMilliseconds(ms) {
    const totalNanos = BigInt(Math.trunc(ms * 1e6));
    const seconds = totalNanos / billionBigInt;
    const nanos = Number(totalNanos % billionBigInt);
    return new _Duration(seconds, nanos);
  }
  addDuration(other) {
    const nanos = this.#nanos + other.nanos;
    return new _Duration(
      this.#seconds + other.seconds + BigInt(Math.floor(nanos / billion)),
      nanos % billion
    );
  }
  subtractDuration(other) {
    const nanos = this.#nanos - other.nanos;
    return new _Duration(
      this.#seconds - other.seconds + BigInt(Math.floor(nanos / billion)),
      (nanos + billion) % billion
    );
  }
  extendTimestamp(ts) {
    return new Date(
      ts.getTime() + Number(this.#seconds) * 1e3 + Math.floor(this.#nanos / 1e6)
    );
  }
  subtractTimestamp(ts) {
    return new Date(
      ts.getTime() - Number(this.#seconds) * 1e3 - Math.floor(this.#nanos / 1e6)
    );
  }
  toString() {
    const nanos = this.#nanos ? (this.#nanos / billion).toLocaleString("en-US", { useGrouping: false, maximumFractionDigits: 9 }).slice(1) : "";
    return `${this.#seconds}${nanos}s`;
  }
  getHours() {
    return this.#seconds / 3600n;
  }
  getMinutes() {
    return this.#seconds / 60n;
  }
  getSeconds() {
    return this.#seconds;
  }
  getMilliseconds() {
    return this.#seconds * 1000n + BigInt(Math.floor(this.#nanos / 1e6));
  }
  get [Symbol.toStringTag]() {
    return "google.protobuf.Duration";
  }
  [/* @__PURE__ */ Symbol.for("nodejs.util.inspect.custom")]() {
    return `google.protobuf.Duration { seconds: ${this.#seconds}, nanos: ${this.#nanos} }`;
  }
};
function registerFunctions(registry) {
  const sync = { async: false };
  const functionOverload = (sig, handler) => registry.registerFunctionOverload(sig, handler, sync);
  const identity2 = (v) => v;
  functionOverload("dyn(dyn): dyn", identity2);
  for (const _t in TYPES) {
    const type = TYPES[_t];
    if (!(type instanceof Type)) continue;
    functionOverload(`type(${type.name}): type`, () => type);
  }
  functionOverload("bool(bool): bool", identity2);
  functionOverload("bool(string): bool", (v) => {
    switch (v) {
      case "1":
      case "t":
      case "true":
      case "TRUE":
      case "True":
        return true;
      case "0":
      case "f":
      case "false":
      case "FALSE":
      case "False":
        return false;
      default:
        throw evaluationError(
          "bool_conversion_error",
          `bool() conversion error: invalid string value "${v}"`
        );
    }
  });
  functionOverload("size(string): int", (v) => BigInt(stringSize(v)));
  functionOverload("size(bytes): int", (v) => BigInt(v.length));
  functionOverload("size(list): int", (v) => BigInt(v.length ?? v.size));
  functionOverload("size(map): int", (v) => BigInt(v instanceof Map ? v.size : objKeys(v).length));
  functionOverload("string.size(): int", (v) => BigInt(stringSize(v)));
  functionOverload("bytes.size(): int", (v) => BigInt(v.length));
  functionOverload("list.size(): int", (v) => BigInt(v.length ?? v.size));
  functionOverload("map.size(): int", (v) => BigInt(v instanceof Map ? v.size : objKeys(v).length));
  functionOverload("bytes(string): bytes", (v) => ByteOpts.fromString(v));
  functionOverload("bytes(bytes): bytes", identity2);
  functionOverload("double(double): double", identity2);
  functionOverload("double(int): double", (v) => Number(v));
  functionOverload("double(uint): double", (v) => Number(v));
  functionOverload("double(string): double", (v) => {
    if (!v || v !== v.trim())
      throw evaluationError(
        "double_conversion_error",
        "double() type error: cannot convert to double"
      );
    const s = v.toLowerCase();
    switch (s) {
      case "inf":
      case "+inf":
      case "infinity":
      case "+infinity":
        return Number.POSITIVE_INFINITY;
      case "-inf":
      case "-infinity":
        return Number.NEGATIVE_INFINITY;
      case "nan":
        return Number.NaN;
      default: {
        const parsed = Number(v);
        if (!Number.isNaN(parsed)) return parsed;
        throw evaluationError(
          "double_conversion_error",
          "double() type error: cannot convert to double"
        );
      }
    }
  });
  functionOverload("int(int): int", identity2);
  functionOverload("int(double): int", (v) => {
    if (Number.isFinite(v)) return BigInt(Math.trunc(v));
    throw evaluationError("numeric_overflow", "int() type error: integer overflow");
  });
  functionOverload("int(string): int", (v) => {
    if (v !== v.trim() || v.length > 20 || v.includes("0x")) {
      throw evaluationError("int_conversion_error", "int() type error: cannot convert to int");
    }
    try {
      const num = BigInt(v);
      if (num <= MAX_INT && num >= MIN_INT) return num;
    } catch (_e) {
    }
    throw evaluationError("int_conversion_error", "int() type error: cannot convert to int");
  });
  functionOverload("uint(uint): uint", identity2);
  functionOverload("uint(int): uint", (v) => {
    try {
      return new UnsignedInt(v);
    } catch (e) {
      throw evaluationError("uint_conversion_error", "uint() type error: cannot convert to uint");
    }
  });
  functionOverload("uint(double): uint", (v) => {
    try {
      return new UnsignedInt(Math.trunc(v));
    } catch (e) {
      throw evaluationError("numeric_overflow", "uint() type error: unsigned integer overflow");
    }
  });
  functionOverload("uint(string): uint", (v) => {
    if (v !== v.trim() || v.length > 20 || v.includes("0x")) {
      throw evaluationError("uint_conversion_error", "uint() type error: cannot convert to uint");
    }
    try {
      return new UnsignedInt(v);
    } catch (e) {
      throw evaluationError("uint_conversion_error", "uint() type error: cannot convert to uint");
    }
  });
  functionOverload("string(string): string", identity2);
  functionOverload("string(bool): string", (v) => `${v}`);
  functionOverload("string(int): string", (v) => `${v}`);
  functionOverload("string(uint): string", (v) => `${v}`);
  functionOverload("string(bytes): string", (v) => ByteOpts.toUtf8(v));
  functionOverload("string(double): string", (v) => {
    if (v === Infinity) return "+Inf";
    if (v === -Infinity) return "-Inf";
    return `${v}`;
  });
  functionOverload("string.startsWith(string): bool", (a, b) => a.startsWith(b));
  functionOverload("string.endsWith(string): bool", (a, b) => a.endsWith(b));
  functionOverload("string.contains(string): bool", (a, b) => a.includes(b));
  functionOverload("string.lowerAscii(): string", (a) => a.toLowerCase());
  functionOverload("string.upperAscii(): string", (a) => a.toUpperCase());
  functionOverload("string.trim(): string", (a) => a.trim());
  functionOverload(
    "string.indexOf(string): int",
    (string, search) => BigInt(string.indexOf(search))
  );
  functionOverload("string.indexOf(string, int): int", (string, search, fromIndex) => {
    if (search === "") return fromIndex;
    fromIndex = Number(fromIndex);
    if (fromIndex < 0 || fromIndex >= string.length) {
      throw evaluationError(
        "index_out_of_range",
        "string.indexOf(search, fromIndex): fromIndex out of range"
      );
    }
    return BigInt(string.indexOf(search, fromIndex));
  });
  functionOverload(
    "string.lastIndexOf(string): int",
    (string, search) => BigInt(string.lastIndexOf(search))
  );
  functionOverload("string.lastIndexOf(string, int): int", (string, search, fromIndex) => {
    if (search === "") return fromIndex;
    fromIndex = Number(fromIndex);
    if (fromIndex < 0 || fromIndex >= string.length) {
      throw evaluationError(
        "index_out_of_range",
        "string.lastIndexOf(search, fromIndex): fromIndex out of range"
      );
    }
    return BigInt(string.lastIndexOf(search, fromIndex));
  });
  functionOverload("string.substring(int): string", (string, start) => {
    start = Number(start);
    if (start < 0 || start > string.length) {
      throw evaluationError(
        "index_out_of_range",
        "string.substring(start, end): start index out of range"
      );
    }
    return string.substring(start);
  });
  functionOverload("string.substring(int, int): string", (string, start, end) => {
    start = Number(start);
    if (start < 0 || start > string.length) {
      throw evaluationError(
        "index_out_of_range",
        "string.substring(start, end): start index out of range"
      );
    }
    end = Number(end);
    if (end < start || end > string.length) {
      throw evaluationError(
        "index_out_of_range",
        "string.substring(start, end): end index out of range"
      );
    }
    return string.substring(start, end);
  });
  functionOverload("string.matches(string): bool", (a, b) => {
    try {
      return new RegExp(b).test(a);
    } catch (_err) {
      throw evaluationError("invalid_regular_expression", `Invalid regular expression: ${b}`);
    }
  });
  functionOverload("string.split(string): list<string>", (s, sep) => s.split(sep));
  functionOverload("string.split(string, int): list<string>", (s, sep, l) => {
    l = Number(l);
    if (l === 0) return [];
    const parts = s.split(sep);
    if (l < 0 || parts.length <= l) return parts;
    const limited = parts.slice(0, l - 1);
    limited.push(parts.slice(l - 1).join(sep));
    return limited;
  });
  functionOverload("list<string>.join(): string", (v) => {
    for (let i = 0; i < v.length; i++) {
      if (typeof v[i] !== "string") {
        throw evaluationError(
          "invalid_list_element_type",
          "string.join(): list must contain only strings"
        );
      }
    }
    return v.join("");
  });
  functionOverload("list<string>.join(string): string", (v, sep) => {
    for (let i = 0; i < v.length; i++) {
      if (typeof v[i] !== "string") {
        throw evaluationError(
          "invalid_list_element_type",
          "string.join(separator): list must contain only strings"
        );
      }
    }
    return v.join(sep);
  });
  const textEncoder = new TextEncoder("utf8");
  const textDecoder = new TextDecoder("utf8");
  const ByteOpts = typeof Buffer !== "undefined" ? {
    byteLength: (v) => Buffer.byteLength(v),
    fromString: (str) => Buffer.from(str, "utf8"),
    toHex: (b) => Buffer.prototype.hexSlice.call(b, 0, b.length),
    toBase64: (b) => Buffer.prototype.base64Slice.call(b, 0, b.length),
    toUtf8: (b) => Buffer.prototype.utf8Slice.call(b, 0, b.length),
    jsonParse: (b) => JSON.parse(b)
  } : {
    textEncoder: new TextEncoder("utf8"),
    byteLength: (v) => textEncoder.encode(v).length,
    fromString: (str) => textEncoder.encode(str),
    toHex: Uint8Array.prototype.toHex ? (b) => b.toHex() : (b) => arrayFrom(b, (i) => i.toString(16).padStart(2, "0")).join(""),
    toBase64: Uint8Array.prototype.toBase64 ? (b) => b.toBase64() : (b) => btoa(arrayFrom(b, (i) => String.fromCodePoint(i)).join("")),
    toUtf8: (b) => textDecoder.decode(b),
    jsonParse: (b) => JSON.parse(textEncoder.decode(b))
  };
  functionOverload("bytes.json(): map", ByteOpts.jsonParse);
  functionOverload("bytes.hex(): string", ByteOpts.toHex);
  functionOverload("bytes.string(): string", ByteOpts.toUtf8);
  functionOverload("bytes.base64(): string", ByteOpts.toBase64);
  functionOverload("bytes.at(int): int", (b, index) => {
    if (index < 0 || index >= b.length) {
      throw evaluationError("index_out_of_range", "Bytes index out of range");
    }
    return BigInt(b[index]);
  });
  const TS = "google.protobuf.Timestamp";
  const GPD = "google.protobuf.Duration";
  const TimestampType = registry.registerType(TS, Date).typeType;
  const DurationType = registry.registerType(GPD, Duration).typeType;
  registry.registerConstant("google", "map<string, map<string, type>>", {
    protobuf: { Duration: DurationType, Timestamp: TimestampType }
  });
  function tzDate(d, timeZone) {
    return new Date(d.toLocaleString("en-US", { timeZone }));
  }
  function getDayOfYear(d, tz) {
    const workingDate = tz ? tzDate(d, tz) : new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    const start = new Date(workingDate.getFullYear(), 0, 0);
    return BigInt(Math.floor((workingDate - start) / 864e5) - 1);
  }
  functionOverload(`timestamp(string): ${TS}`, (v) => {
    if (v.length < 20 || v.length > 30) {
      throw evaluationError("invalid_timestamp", "timestamp() requires a string in ISO 8601 format");
    }
    const d = new Date(v);
    if (d <= 253402300799999 && d >= -621355968e5) return d;
    throw evaluationError("invalid_timestamp", "timestamp() requires a string in ISO 8601 format");
  });
  functionOverload(`timestamp(int): ${TS}`, (i) => {
    i = Number(i) * 1e3;
    if (i <= 253402300799999 && i >= -621355968e5) return new Date(i);
    throw evaluationError(
      "invalid_timestamp",
      "timestamp() requires a valid integer unix timestamp"
    );
  });
  functionOverload(`${TS}.getDate(): int`, (d) => BigInt(d.getUTCDate()));
  functionOverload(`${TS}.getDate(string): int`, (d, tz) => BigInt(tzDate(d, tz).getDate()));
  functionOverload(`${TS}.getDayOfMonth(): int`, (d) => BigInt(d.getUTCDate() - 1));
  functionOverload(
    `${TS}.getDayOfMonth(string): int`,
    (d, tz) => BigInt(tzDate(d, tz).getDate() - 1)
  );
  functionOverload(`${TS}.getDayOfWeek(): int`, (d) => BigInt(d.getUTCDay()));
  functionOverload(`${TS}.getDayOfWeek(string): int`, (d, tz) => BigInt(tzDate(d, tz).getDay()));
  functionOverload(`${TS}.getDayOfYear(): int`, getDayOfYear);
  functionOverload(`${TS}.getDayOfYear(string): int`, getDayOfYear);
  functionOverload(`${TS}.getFullYear(): int`, (d) => BigInt(d.getUTCFullYear()));
  functionOverload(`${TS}.getFullYear(string): int`, (d, tz) => BigInt(tzDate(d, tz).getFullYear()));
  functionOverload(`${TS}.getHours(): int`, (d) => BigInt(d.getUTCHours()));
  functionOverload(`${TS}.getHours(string): int`, (d, tz) => BigInt(tzDate(d, tz).getHours()));
  functionOverload(`${TS}.getMilliseconds(): int`, (d) => BigInt(d.getUTCMilliseconds()));
  functionOverload(`${TS}.getMilliseconds(string): int`, (d) => BigInt(d.getUTCMilliseconds()));
  functionOverload(`${TS}.getMinutes(): int`, (d) => BigInt(d.getUTCMinutes()));
  functionOverload(`${TS}.getMinutes(string): int`, (d, tz) => BigInt(tzDate(d, tz).getMinutes()));
  functionOverload(`${TS}.getMonth(): int`, (d) => BigInt(d.getUTCMonth()));
  functionOverload(`${TS}.getMonth(string): int`, (d, tz) => BigInt(tzDate(d, tz).getMonth()));
  functionOverload(`${TS}.getSeconds(): int`, (d) => BigInt(d.getUTCSeconds()));
  functionOverload(`${TS}.getSeconds(string): int`, (d, tz) => BigInt(tzDate(d, tz).getSeconds()));
  const parseDurationPattern = /(\d*\.?\d*)(ns|us|µs|ms|s|m|h)/;
  function parseDuration(string) {
    if (!string) throw evaluationError("invalid_duration", `Invalid duration string: ''`);
    const isNegative = string[0] === "-";
    if (string[0] === "-" || string[0] === "+") string = string.slice(1);
    let nanoseconds = BigInt(0);
    while (true) {
      const match = parseDurationPattern.exec(string);
      if (!match) throw evaluationError("invalid_duration", `Invalid duration string: ${string}`);
      if (match.index !== 0)
        throw evaluationError("invalid_duration", `Invalid duration string: ${string}`);
      string = string.slice(match[0].length);
      const unitNanos = UNIT_NANOSECONDS[match[2]];
      const [intPart = "0", fracPart = ""] = match[1].split(".");
      const intVal = BigInt(intPart) * unitNanos;
      const fracNanos = fracPart ? BigInt(fracPart.slice(0, 13).padEnd(13, "0")) * unitNanos / 10000000000000n : 0n;
      nanoseconds += intVal + fracNanos;
      if (string === "") break;
    }
    const seconds = nanoseconds >= billionBigInt ? nanoseconds / billionBigInt : 0n;
    const nanos = Number(nanoseconds % billionBigInt);
    if (isNegative) return new Duration(-seconds, -nanos);
    return new Duration(seconds, nanos);
  }
  functionOverload(`duration(string): google.protobuf.Duration`, (s) => parseDuration(s));
  functionOverload(`google.protobuf.Duration.getHours(): int`, (d) => d.getHours());
  functionOverload(`google.protobuf.Duration.getMinutes(): int`, (d) => d.getMinutes());
  functionOverload(`google.protobuf.Duration.getSeconds(): int`, (d) => d.getSeconds());
  functionOverload(`google.protobuf.Duration.getMilliseconds(): int`, (d) => d.getMilliseconds());
  register(registry);
}
function stringSize(str) {
  let count = 0;
  for (const c of str) count++;
  return count;
}

// node_modules/@marcbachmann/cel-js/lib/registry.js
var Type = class {
  #name;
  constructor(name) {
    this.#name = name;
    objFreeze(this);
  }
  get name() {
    return this.#name;
  }
  get [Symbol.toStringTag]() {
    return `Type<${this.#name}>`;
  }
  toString() {
    return `Type<${this.#name}>`;
  }
};
var TYPES = {
  string: new Type("string"),
  bool: new Type("bool"),
  int: new Type("int"),
  uint: new Type("uint"),
  double: new Type("double"),
  map: new Type("map"),
  list: new Type("list"),
  bytes: new Type("bytes"),
  null_type: new Type("null"),
  type: new Type("type")
};
var optionalType = new Type("optional");
var valueTypeMatchers = {
  dyn(v, ev) {
    switch (typeof v) {
      case "string":
      case "bigint":
      case "number":
      case "boolean":
        return true;
      case "object":
        switch (v ? v.constructor : v) {
          case null:
          case void 0:
          case Object:
          case Map:
          case Array:
          case Set:
            return true;
          default:
            if (ev.objectTypesByConstructor.get(v.constructor)) return true;
        }
    }
    return !!ev.debugType(v);
  },
  string(v) {
    return typeof v === "string";
  },
  int(v) {
    return typeof v === "bigint";
  },
  double(v) {
    return typeof v === "number";
  },
  bool(v) {
    return typeof v === "boolean";
  },
  null(v) {
    return v === null;
  },
  bytes(v) {
    return v instanceof Uint8Array;
  },
  uint(v) {
    return v instanceof UnsignedInt;
  },
  type(v) {
    return v instanceof Type;
  },
  list(v) {
    switch (v?.constructor) {
      case Array:
      case Set:
        return true;
      default:
        return false;
    }
  },
  map(v) {
    switch (typeof v === "object" && v ? v.constructor : null) {
      case void 0:
      case Object:
      case Map:
        return true;
      default:
        return false;
    }
  },
  optional(v) {
    return v instanceof Optional;
  },
  message(v, ev) {
    return this === ev.debugType(v);
  }
};
valueTypeMatchers.param = valueTypeMatchers.dyn;
var TypeDeclaration = class {
  #matchesCache = /* @__PURE__ */ new WeakMap();
  constructor({ kind, type, name, keyType, valueType }) {
    this.kind = kind;
    this.type = type;
    this.name = name;
    this.keyType = keyType;
    this.valueType = valueType;
    this.unwrappedType = kind === "dyn" && valueType ? valueType.unwrappedType : this;
    this.wrappedType = kind === "dyn" ? this : _createDynType(this.unwrappedType);
    this.hasDynType = this.kind === "dyn" || this.valueType?.hasDynType || this.keyType?.hasDynType || false;
    this.hasPlaceholderType = this.kind === "param" || this.keyType?.hasPlaceholderType || this.valueType?.hasPlaceholderType || false;
    if (kind === "list") this.fieldLazy = this.#getListField;
    else if (kind === "map") this.fieldLazy = this.#getMapField;
    else if (kind === "message") this.fieldLazy = this.#getMessageField;
    else if (kind === "optional") this.fieldLazy = this.#getOptionalField;
    this.matchesValueType = valueTypeMatchers[name] || valueTypeMatchers[kind];
    objFreeze(this);
  }
  isDynOrBool() {
    return this.type === "bool" || this.kind === "dyn";
  }
  isEmpty() {
    return this.valueType && this.valueType.kind === "param";
  }
  unify(r, t2) {
    const t1 = this;
    if (t1 === t2 || t1.kind === "dyn" || t2.kind === "param") return t1;
    if (t2.kind === "dyn" || t1.kind === "param") return t2;
    if (t1.kind !== t2.kind) return null;
    if (!(t1.hasPlaceholderType || t2.hasPlaceholderType || t1.hasDynType || t2.hasDynType))
      return null;
    const valueType = t1.valueType.unify(r, t2.valueType);
    if (!valueType) return null;
    switch (t1.kind) {
      case "optional":
        return r.getOptionalType(valueType);
      case "list":
        return r.getListType(valueType);
      case "map":
        const keyType = t1.keyType.unify(r, t2.keyType);
        return keyType ? r.getMapType(keyType, valueType) : null;
    }
  }
  templated(r, bind) {
    if (!this.hasPlaceholderType) return this;
    switch (this.kind) {
      case "dyn":
        return this.valueType.templated(r, bind);
      case "param":
        return bind?.get(this.name) || this;
      case "map":
        return r.getMapType(this.keyType.templated(r, bind), this.valueType.templated(r, bind));
      case "list":
        return r.getListType(this.valueType.templated(r, bind));
      case "optional":
        return r.getOptionalType(this.valueType.templated(r, bind));
      default:
        return this;
    }
  }
  toString() {
    return this.name;
  }
  #getOptionalField(obj, key, ast, ev) {
    obj = obj instanceof Optional ? obj.orValue() : obj;
    if (obj === void 0) return OPTIONAL_NONE;
    const type = ev.debugType(obj);
    try {
      return Optional.of(type.fieldLazy(obj, key, ast, ev));
    } catch (e) {
      if (e instanceof EvaluationError) return OPTIONAL_NONE;
      throw e;
    }
  }
  #getMessageField(obj, key, ast, ev) {
    const message = obj ? ev.objectTypesByConstructor.get(obj.constructor) : void 0;
    if (!message) return;
    const type = message.fields ? message.fields[key] : dynType;
    if (!type) return void 0;
    const value = obj instanceof Map ? obj.get(key) : obj[key];
    if (value === void 0) return;
    if (type.matchesValueType(value, ev)) return value;
    throw evaluationError(
      "field_type_mismatch",
      `Field '${key}' is not of type '${type}', got '${ev.debugType(value)}'`,
      ast
    );
  }
  #getMapField(obj, key, ast, ev) {
    const value = obj instanceof Map ? obj.get(key) : obj && hasOwn2(obj, key) ? obj[key] : void 0;
    if (value === void 0) return;
    if (this.valueType.matchesValueType(value, ev)) return value;
    throw evaluationError(
      "field_type_mismatch",
      `Field '${key}' is not of type '${this.valueType}', got '${ev.debugType(value)}'`,
      ast
    );
  }
  #getListElementAtIndex(list, pos) {
    switch (list?.constructor) {
      case Array:
        return list[pos];
      case Set: {
        let i = 0;
        for (const item of list) {
          if (i++ !== pos) continue;
          return item;
        }
      }
    }
  }
  #getListField(obj, key, ast, ev) {
    if (typeof key === "bigint") key = Number(key);
    else if (typeof key !== "number") return;
    const value = this.#getListElementAtIndex(obj, key);
    if (value === void 0) {
      if (!obj) return;
      throw evaluationError(
        "index_out_of_bounds",
        `No such key: index out of bounds, index ${key} ${key < 0 ? "< 0" : `>= size ${obj.length || obj.size}`}`,
        ast
      );
    }
    if (this.valueType.matchesValueType(value, ev)) return value;
    throw evaluationError(
      "list_item_type_mismatch",
      `List item with index '${key}' is not of type '${this.valueType}', got '${ev.debugType(value)}'`,
      ast
    );
  }
  fieldLazy() {
  }
  field(obj, key, ast, ev) {
    const v = this.fieldLazy(obj, key, ast, ev);
    if (v !== void 0) return v;
    throw evaluationError("no_such_key", `No such key: ${key}`, ast);
  }
  matchesBoth(other) {
    return this.matches(other) && other.matches(this);
  }
  matches(o) {
    const s = this.unwrappedType;
    o = o.unwrappedType;
    if (s === o || s.kind === "dyn" || o.kind === "dyn" || o.kind === "param") return true;
    return this.#matchesCache.get(o) ?? this.#matchesCache.set(o, this.#matches(s, o)).get(o);
  }
  #matches(s, o) {
    switch (s.kind) {
      case "dyn":
      case "param":
        return true;
      case "list":
        return o.kind === "list" && s.valueType.matches(o.valueType);
      case "map":
        return o.kind === "map" && s.keyType.matches(o.keyType) && s.valueType.matches(o.valueType);
      case "optional":
        return o.kind === "optional" && s.valueType.matches(o.valueType);
      default:
        return s.name === o.name;
    }
  }
};
var macroEvaluateErr = `have a .callAst property or .evaluate(checker, macro, ctx) method.`;
var macroTypeCheckErr = `have a .callAst property or .typeCheck(checker, macro, ctx) method.`;
function wrapMacroExpander(name, handler) {
  const p = `Macro '${name}' must`;
  return function macroExpander(opts) {
    const macro = handler(opts);
    if (!macro || typeof macro !== "object") throw new Error(`${p} return an object.`);
    if (macro.callAst) return macro;
    if (!macro.evaluate) throw new Error(`${p} ${macroEvaluateErr}`);
    if (!macro.typeCheck) throw new Error(`${p} ${macroTypeCheckErr}`);
    return macro;
  };
}
var VariableDeclaration = class {
  constructor(name, type, description, value) {
    this.name = name;
    this.type = type;
    this.description = description ?? null;
    this.constant = value !== void 0;
    this.value = value;
    objFreeze(this);
  }
};
var FunctionDeclaration = class {
  constructor({ name, receiverType, returnType, handler, description, params, async }) {
    if (typeof name !== "string") throw new Error("name must be a string");
    if (typeof handler !== "function") throw new Error("handler must be a function");
    this.name = name;
    this.async = isAsync(handler, async);
    this.receiverType = receiverType ?? null;
    this.returnType = returnType;
    this.description = description ?? null;
    this.params = params;
    this.argTypes = params.map((p) => p.type);
    this.macro = this.argTypes.includes(astType);
    const receiverString = receiverType ? `${receiverType}.` : "";
    this.signature = `${receiverString}${name}(${this.argTypes.join(", ")}): ${returnType}`;
    this.handler = this.macro ? wrapMacroExpander(this.signature, handler) : handler;
    this.partitionKey = `${receiverType ? "rcall" : "call"}:${name}:${params.length}`;
    this.hasPlaceholderType = this.returnType.hasPlaceholderType || this.receiverType?.hasPlaceholderType || this.argTypes.some((t) => t.hasPlaceholderType) || false;
    objFreeze(this);
  }
  matchesArgs(argTypes) {
    return argTypes.length === this.argTypes.length && this.argTypes.every((t, i) => t.matches(argTypes[i])) ? this : null;
  }
};
var OperatorDeclaration = class {
  constructor({ op, leftType, rightType, handler, returnType, async }) {
    this.operator = op;
    this.leftType = leftType;
    this.rightType = rightType || null;
    this.handler = handler;
    this.async = isAsync(handler, async);
    this.returnType = returnType;
    if (rightType) this.signature = `${leftType} ${op} ${rightType}: ${returnType}`;
    else this.signature = `${op}${leftType}: ${returnType}`;
    this.hasPlaceholderType = this.leftType.hasPlaceholderType || this.rightType?.hasPlaceholderType || false;
    objFreeze(this);
  }
  equals(other) {
    return this.operator === other.operator && this.leftType === other.leftType && this.rightType === other.rightType;
  }
};
function _createListType(valueType) {
  return new TypeDeclaration({
    kind: "list",
    name: `list<${valueType}>`,
    type: "list",
    valueType
  });
}
function _createPrimitiveType(name) {
  return new TypeDeclaration({ kind: "primitive", name, type: name });
}
function _createMessageType(name) {
  return new TypeDeclaration({ kind: "message", name, type: name });
}
function _createDynType(valueType) {
  const name = valueType ? `dyn<${valueType}>` : "dyn";
  return new TypeDeclaration({ kind: "dyn", name, type: name, valueType });
}
function _createOptionalType(valueType) {
  const name = `optional<${valueType}>`;
  return new TypeDeclaration({ kind: "optional", name, type: "optional", valueType });
}
function _createMapType(keyType, valueType) {
  return new TypeDeclaration({
    kind: "map",
    name: `map<${keyType}, ${valueType}>`,
    type: "map",
    keyType,
    valueType
  });
}
function _createPlaceholderType(name) {
  return new TypeDeclaration({ kind: "param", name, type: name });
}
var dynType = _createDynType();
var astType = _createPrimitiveType("ast");
var listType = _createListType(dynType);
var mapType = _createMapType(dynType, dynType);
var celTypes = {
  string: _createPrimitiveType("string"),
  bool: _createPrimitiveType("bool"),
  int: _createPrimitiveType("int"),
  uint: _createPrimitiveType("uint"),
  double: _createPrimitiveType("double"),
  bytes: _createPrimitiveType("bytes"),
  dyn: dynType,
  null: _createPrimitiveType("null"),
  type: _createPrimitiveType("type"),
  optional: _createOptionalType(dynType),
  list: listType,
  "list<dyn>": listType,
  map: mapType,
  "map<dyn, dyn>": mapType
};
for (const t of [celTypes.string, celTypes.double, celTypes.int]) {
  const list = _createListType(t);
  const map = _createMapType(celTypes.string, t);
  celTypes[list.name] = list;
  celTypes[map.name] = map;
}
Object.freeze(celTypes);
var Candidates = class {
  returnType = null;
  async = false;
  macro = false;
  #matchCache = null;
  #checkCache = null;
  /** @type {Array<FunctionDeclaration>|Array<OperatorDeclaration>} */
  declarations = [];
  constructor(registry) {
    this.registry = registry;
  }
  [Symbol.iterator]() {
    return this.declarations[Symbol.iterator]();
  }
  add(decl) {
    this.returnType = (this.returnType || decl.returnType).unify(this.registry, decl.returnType) || dynType;
    if (decl.macro) this.macro = decl;
    if (decl.async && !this.async) this.async = true;
    this.declarations.push(decl);
    this.#matchCache?.clear();
    this.#checkCache?.clear();
  }
  findFunction(argTypes, receiverType = null) {
    for (let i = 0; i < this.declarations.length; i++) {
      const match = this.#matchesFunction(this.declarations[i], argTypes, receiverType);
      if (match) return match;
    }
    return null;
  }
  findUnaryOverload(left) {
    const cached = (this.#matchCache ??= /* @__PURE__ */ new Map()).get(left);
    if (cached !== void 0) return cached;
    let value = false;
    for (const decl of this.declarations) {
      if (decl.leftType !== left) continue;
      value = decl;
      break;
    }
    this.#matchCache.set(left, value);
    return value;
  }
  findBinaryOverload(left, right) {
    if (left.kind === "dyn" && left.valueType) right = right.wrappedType;
    else if (right.kind === "dyn" && right.valueType) left = left.wrappedType;
    return (this.#matchCache ??= /* @__PURE__ */ new Map()).get(left)?.get(right) ?? this.#cacheBinary(this.#matchCache, left, right, this.#findBinaryUncached(left, right));
  }
  checkBinaryOverload(left, right) {
    return (this.#checkCache ??= /* @__PURE__ */ new Map()).get(left)?.get(right) ?? this.#cacheBinary(this.#checkCache, left, right, this.#checkBinaryUncached(left, right));
  }
  #cacheBinary(c, l, r, v) {
    return (c.get(l) || c.set(l, /* @__PURE__ */ new Map()).get(l)).set(r, v), v;
  }
  #findBinaryUncached(left, right) {
    const ops = this.#findBinaryOverloads(left, right);
    if (ops.length === 0) return false;
    if (ops.length === 1) return ops[0];
    throw new Error(`Operator overload '${ops[0].signature}' overlaps with '${ops[1].signature}'.`);
  }
  #checkBinaryUncached(left, right) {
    const ops = this.#findBinaryOverloads(left, right);
    if (ops.length === 0) return false;
    let rt = ops[0].returnType;
    for (let i = 1; i < ops.length; i++) rt = rt.unify(this.registry, ops[i].returnType) || dynType;
    return rt;
  }
  #findBinaryOverloads(leftType, rightType) {
    const nonexactMatches = [];
    for (const decl of this.declarations) {
      if (decl.leftType === leftType && decl.rightType === rightType) return [decl];
      const secondary = this.#matchBinaryOverload(decl, leftType, rightType);
      if (secondary) nonexactMatches.push(secondary);
    }
    if (nonexactMatches.length === 0) {
      const op = this.declarations[0]?.operator;
      if ((op === "==" || op === "!=") && leftType.kind === "dyn") {
        return fallbackDynEqualityMatchers[op];
      }
    }
    return nonexactMatches;
  }
  #matchBinaryOverload(decl, actualLeft, actualRight) {
    const bindings = decl.hasPlaceholderType ? /* @__PURE__ */ new Map() : null;
    const leftType = this.#matchTypeWithPlaceholders(decl.leftType, actualLeft, bindings);
    if (!leftType) return;
    const rightType = this.#matchTypeWithPlaceholders(decl.rightType, actualRight, bindings);
    if (!rightType) return;
    if ((decl.operator === "==" || decl.operator === "!=") && decl.leftType.kind === "dyn" && decl.leftType.valueType && actualLeft.kind !== "dyn" && actualRight.kind !== "dyn")
      return false;
    return decl.hasPlaceholderType ? {
      async: decl.async,
      signature: decl.signature,
      handler: decl.handler,
      leftType,
      rightType,
      returnType: decl.returnType.templated(this.registry, bindings)
    } : decl;
  }
  #matchesFunction(fn, argTypes, receiverType) {
    if (fn.hasPlaceholderType) return this.#matchWithPlaceholders(fn, argTypes, receiverType);
    if (receiverType && fn.receiverType && !receiverType.matches(fn.receiverType)) return;
    return fn.matchesArgs(argTypes);
  }
  #matchWithPlaceholders(fn, argTypes, receiverType) {
    const bindings = /* @__PURE__ */ new Map();
    if (receiverType && fn.receiverType) {
      if (!this.#matchTypeWithPlaceholders(fn.receiverType, receiverType, bindings)) {
        return null;
      }
    }
    for (let i = 0; i < argTypes.length; i++) {
      if (!this.#matchTypeWithPlaceholders(fn.argTypes[i], argTypes[i], bindings)) {
        return null;
      }
    }
    return {
      async: fn.async,
      handler: fn.handler,
      signature: fn.signature,
      returnType: fn.returnType.templated(this.registry, bindings)
    };
  }
  #matchTypeWithPlaceholders(declared, actual, bindings) {
    if (!declared.hasPlaceholderType) return actual.matches(declared) ? actual : null;
    const treatAsDyn = actual.kind === "dyn";
    if (!this.#collectPlaceholderBindings(declared, actual, bindings, treatAsDyn)) return null;
    if (treatAsDyn) return actual;
    return actual.matches(declared.templated(this.registry, bindings)) ? actual : null;
  }
  #collectPlaceholderBindings(dec, act, bind, fromDyn = false) {
    if (!dec.hasPlaceholderType) return true;
    if (!act) return false;
    const asDyn = fromDyn || act.kind === "dyn";
    act = act.unwrappedType;
    switch (dec.kind) {
      case "param": {
        const type = asDyn ? dynType : act;
        const existing = bind.get(dec.name);
        if (!existing) return bind.set(dec.name, type) && true;
        return existing.kind === "dyn" || type.kind === "dyn" ? true : existing.matchesBoth(type);
      }
      case "list": {
        if (act.name === "dyn") act = dec;
        if (act.kind !== "list") return false;
        return this.#collectPlaceholderBindings(dec.valueType, act.valueType, bind, asDyn);
      }
      case "map": {
        if (act.name === "dyn") act = dec;
        if (act.kind !== "map") return false;
        return this.#collectPlaceholderBindings(dec.keyType, act.keyType, bind, asDyn) && this.#collectPlaceholderBindings(dec.valueType, act.valueType, bind, asDyn);
      }
      case "optional": {
        if (act.name === "dyn") act = dec;
        if (act.kind !== "optional") return false;
        return this.#collectPlaceholderBindings(dec.valueType, act.valueType, bind, asDyn);
      }
    }
    return true;
  }
};
function splitByComma(str) {
  const parts = [];
  let current = "";
  let depth = 0;
  for (const char of str) {
    if (char === "<") depth++;
    else if (char === ">") depth--;
    else if (char === "," && depth === 0) {
      parts.push(current.trim());
      current = "";
      continue;
    }
    current += char;
  }
  if (current) parts.push(current.trim());
  return parts;
}
var objTypesDecls = [
  [UnsignedInt, "uint", TYPES.uint, celTypes.uint],
  [Type, "type", TYPES.type, celTypes.type],
  [Optional, "optional", optionalType, celTypes.optional],
  [Uint8Array, "bytes", TYPES.bytes, celTypes.bytes],
  ...typeof Buffer !== "undefined" ? [[Buffer, "bytes", TYPES.bytes, celTypes.bytes]] : []
].map(([ctor, name, typeType, type]) => Object.freeze({ name, typeType, type, ctor }));
var objTypes = objTypesDecls.map((t) => [t.name, t]);
var objTypesCtor = objTypesDecls.map((t) => [t.ctor, t]);
var invalidVar = (postfix) => new Error(`Invalid variable declaration: ${postfix}`);
var invalidType = (postfix) => new Error(`Invalid type declaration: ${postfix}`);
var fallbackDynEqualityMatchers = {
  "==": [{ handler: (a, b) => a === b, returnType: celTypes.bool }],
  "!=": [{ handler: (a, b) => a !== b, returnType: celTypes.bool }]
};
var Registry = class _Registry {
  #parent = null;
  #typeDeclarations;
  #ownsVariables = true;
  #operators = null;
  #functions = null;
  #operatorsByOp = null;
  #functionsByKey = null;
  #listTypes = null;
  #mapTypes = null;
  #optionalTypes = null;
  #others = null;
  #locked = false;
  constructor(opts = {}) {
    this.enableOptionalTypes = opts.enableOptionalTypes ?? false;
    this.unlistedVariablesAreDyn = opts.unlistedVariablesAreDyn ?? false;
    const parent = opts.parent instanceof _Registry ? opts.parent : null;
    if (parent) {
      this.#parent = parent;
      let opParent = parent;
      while (opParent && !opParent.#operators) opParent = opParent.#parent;
      let fnParent = parent;
      while (fnParent && !fnParent.#functions) fnParent = fnParent.#parent;
      this.#operatorsByOp = parent.#operatorsByOp;
      this.#functionsByKey = parent.#functionsByKey;
      this.#others = { operators: opParent.#operators, functions: fnParent.#functions };
      this.objectTypes = new Map(parent.objectTypes);
      this.objectTypesByConstructor = new Map(parent.objectTypesByConstructor);
      this.variables = parent.variables;
      this.#ownsVariables = false;
      this.#typeDeclarations = parent.#typeDeclarations;
      this.#listTypes = parent.#listTypes;
      this.#mapTypes = parent.#mapTypes;
      this.#optionalTypes = parent.#optionalTypes;
      if (this.enableOptionalTypes !== parent.enableOptionalTypes || this.unlistedVariablesAreDyn !== parent.unlistedVariablesAreDyn) {
        toggleOptionalTypes(this, this.enableOptionalTypes);
      }
    } else {
      this.#operators = [];
      this.#functions = [];
      this.objectTypes = new Map(objTypes);
      this.objectTypesByConstructor = new Map(objTypesCtor);
      this.#typeDeclarations = new Map(objEntries(celTypes));
      this.#listTypes = /* @__PURE__ */ new Map();
      this.#mapTypes = /* @__PURE__ */ new Map();
      this.#optionalTypes = /* @__PURE__ */ new Map();
      this.variables = /* @__PURE__ */ new Map();
      this.variables.dyn = this.unlistedVariablesAreDyn;
      for (const n in TYPES) this.registerConstant(n, "type", TYPES[n]);
    }
  }
  #ensureOwnVariables() {
    if (this.#ownsVariables) return;
    this.variables = new Map(this.variables);
    this.variables.dyn = this.unlistedVariablesAreDyn;
    this.#ownsVariables = true;
  }
  // Used by toggleOptionalTypes in optional.js to clear a variable before re-registering it
  deleteVariable(name) {
    this.#ensureOwnVariables();
    this.variables.delete(name);
  }
  #pushOperator(decl) {
    if (!this.#operators) this.#operatorsByOp = null;
    this.operatorCandidates(decl.operator).add(decl);
    this.#operators.push(decl);
  }
  #pushFunction(decl) {
    if (!this.#functions) this.#functionsByKey = null;
    this.#functionCandidates(decl.partitionKey).add(decl);
    this.#functions.push(decl);
  }
  #ensureCandiate(c, key) {
    return c.get(key) || c.set(key, new Candidates(this)).get(key);
  }
  #getOperators() {
    if (this.#operators) return this.#operators;
    return this.#operators = [...this.#others.operators];
  }
  #getFunctions() {
    if (this.#functions) return this.#functions;
    return this.#functions = [...this.#others.functions];
  }
  operatorCandidates(op) {
    if (this.#operatorsByOp) return this.#ensureCandiate(this.#operatorsByOp, op);
    const c = this.#operatorsByOp = /* @__PURE__ */ new Map();
    for (const decl of this.#getOperators()) this.#ensureCandiate(c, decl.operator).add(decl);
    return this.#ensureCandiate(c, op);
  }
  functionCandidates(rec, name, argLen) {
    return this.#functionCandidates(`${rec ? "rcall" : "call"}:${name}:${argLen}`);
  }
  #functionCandidates(key) {
    if (this.#functionsByKey) return this.#ensureCandiate(this.#functionsByKey, key);
    const c = this.#functionsByKey = /* @__PURE__ */ new Map();
    for (const decl of this.#getFunctions()) this.#ensureCandiate(c, decl.partitionKey).add(decl);
    return this.#ensureCandiate(c, key);
  }
  registerVariable(name, type, opts) {
    if (this.#locked) throw new Error("Cannot modify frozen registry");
    let description = opts?.description;
    let value;
    if (typeof name === "string" && typeof type === "object" && !(type instanceof TypeDeclaration)) {
      description = type.description;
      value = type.value;
      if (type.schema) type = this.registerType({ name: `$${name}`, schema: type.schema }).type;
      else type = type.type;
    } else if (typeof name === "object") {
      if (name.schema) type = this.registerType({ name: `$${name.name}`, schema: name.schema }).type;
      else type = name.type;
      description = name.description;
      value = name.value;
      name = name.name;
    }
    if (typeof name !== "string" || !name) throw invalidVar(`name must be a string`);
    if (RESERVED.has(name)) throw invalidVar(`'${name}' is a reserved name`);
    if (this.variables.get(name) !== void 0) throw invalidVar(`'${name}' is already registered`);
    if (typeof type === "string") type = this.getType(type);
    else if (!(type instanceof TypeDeclaration)) throw invalidVar(`type is required`);
    this.#ensureOwnVariables();
    this.variables.set(name, new VariableDeclaration(name, type, description, value));
    return this;
  }
  #registerSchemaAsType(name, schema) {
    const fields = /* @__PURE__ */ Object.create(null);
    for (const key of objKeys(schema)) {
      const def = schema[key];
      if (typeof def === "object" && def) {
        fields[key] = this.registerType({ name: `${name}.${key}`, schema: def }).type.name;
      } else if (typeof def === "string") {
        fields[key] = def;
      } else {
        throw new Error(`Invalid field definition for '${name}.${key}'`);
      }
    }
    return fields;
  }
  registerConstant(name, type, value) {
    if (typeof name === "object") this.registerVariable(name);
    else this.registerVariable({ name, type, value });
    return this;
  }
  getType(typename) {
    return this.#parseTypeString(typename, true);
  }
  getListType(type) {
    return this.#listTypes.get(type) || this.#listTypes.set(type, this.#parseTypeString(`list<${type}>`, true)).get(type);
  }
  getMapType(a, b) {
    return this.#mapTypes.get(a)?.get(b) || (this.#mapTypes.get(a) || this.#mapTypes.set(a, /* @__PURE__ */ new Map()).get(a)).set(b, this.#parseTypeString(`map<${a}, ${b}>`, true)).get(b);
  }
  getOptionalType(type) {
    return this.#optionalTypes.get(type) || this.#optionalTypes.set(type, this.#parseTypeString(`optional<${type}>`, true)).get(type);
  }
  assertType(typename, type, signature) {
    try {
      return this.#parseTypeString(typename, true);
    } catch (e) {
      e.message = `Invalid ${type} '${e.unknownType || typename}' in '${signature}'`;
      throw e;
    }
  }
  getFunctionType(typename) {
    if (typename === "ast") return astType;
    const t = this.#parseTypeString(typename, true);
    if (t.kind === "dyn" && t.valueType) throw new Error(`type '${t.name}' is not supported`);
    return t;
  }
  registerType(name, _d) {
    if (this.#locked) throw new Error("Cannot modify frozen registry");
    if (typeof name === "object") _d = name, name = _d.fullName || _d.name || _d.ctor?.name;
    if (typeof name === "string" && name[0] === ".") name = name.slice(1);
    if (typeof name !== "string" || name.length < 2 || RESERVED.has(name)) {
      throw invalidType(`name '${name}' is not valid`);
    }
    if (this.objectTypes.has(name)) throw invalidType(`type '${name}' already registered`);
    const type = this.#parseTypeString(name, false);
    if (type.kind !== "message") throw invalidType(`type '${name}' is not valid`);
    const decl = {
      name,
      typeType: new Type(name),
      type,
      ctor: typeof _d === "function" ? _d : _d?.ctor,
      convert: typeof _d === "function" ? void 0 : _d?.convert,
      fields: typeof _d?.schema === "object" ? this.#normalizeFields(name, this.#registerSchemaAsType(name, _d.schema)) : this.#normalizeFields(name, typeof _d === "function" ? void 0 : _d?.fields)
    };
    if (typeof decl.ctor !== "function") {
      if (!decl.fields) throw invalidType(`type '${name}' requires a constructor or fields`);
      Object.assign(decl, this.#createDefaultConvert(name, decl.fields));
    }
    this.objectTypes.set(name, Object.freeze(decl));
    this.objectTypesByConstructor.set(decl.ctor, decl);
    this.registerFunctionOverload(`type(${name}): type`, () => decl.typeType, { async: false });
    return decl;
  }
  /** @returns {TypeDeclaration} */
  #parseTypeString(typeStr, requireKnownTypes = true) {
    let match = this.#typeDeclarations.get(typeStr);
    if (match) return match;
    if (typeof typeStr !== "string" || !typeStr.length) {
      throw new Error(`Invalid type: must be a string`);
    }
    match = typeStr.match(/^[A-Z]$/);
    if (match) return this.#createDeclaration(_createPlaceholderType, typeStr, typeStr);
    match = typeStr.match(/^(dyn|list|map|optional)<(.+)>$/);
    if (!match) {
      if (requireKnownTypes) {
        const err = new Error(`Unknown type: ${typeStr}`);
        err.unknownType = typeStr;
        throw err;
      }
      return this.#createDeclaration(_createMessageType, typeStr, typeStr);
    }
    const kind = match[1];
    const inner = match[2].trim();
    switch (kind) {
      case "dyn": {
        const type = this.#parseTypeString(inner, requireKnownTypes).wrappedType;
        this.#typeDeclarations.set(type.name, type);
        return type;
      }
      case "list": {
        const vType = this.#parseTypeString(inner, requireKnownTypes);
        return this.#createDeclaration(_createListType, `list<${vType}>`, vType);
      }
      case "map": {
        const parts = splitByComma(inner);
        if (parts.length !== 2) throw new Error(`Invalid map type: ${typeStr}`);
        const kType = this.#parseTypeString(parts[0], requireKnownTypes);
        const vType = this.#parseTypeString(parts[1], requireKnownTypes);
        return this.#createDeclaration(_createMapType, `map<${kType}, ${vType}>`, kType, vType);
      }
      case "optional": {
        const vType = this.#parseTypeString(inner, requireKnownTypes);
        return this.#createDeclaration(_createOptionalType, `optional<${vType}>`, vType);
      }
    }
  }
  #createDeclaration(creator, key, ...args) {
    return this.#typeDeclarations.get(key) || this.#typeDeclarations.set(key, creator(...args)).get(key);
  }
  findMacro(name, hasReceiver, argLen) {
    return this.functionCandidates(hasReceiver, name, argLen).macro;
  }
  findUnaryOverload(op, left) {
    return this.operatorCandidates(op).findUnaryOverload(left);
  }
  findBinaryOverload(op, left, right) {
    return this.operatorCandidates(op).findBinaryOverload(left, right);
  }
  #toCelFieldType(field) {
    if (typeof field === "string") return { type: field };
    if (field.id) return protobufjsFieldToCelType(field);
    return field;
  }
  #toCelFieldDeclaration(typename, fields, k, requireKnownTypes = false) {
    try {
      const field = this.#toCelFieldType(fields[k]);
      if (typeof field?.type !== "string") throw new Error(`unsupported declaration`);
      return this.#parseTypeString(field.type, requireKnownTypes);
    } catch (e) {
      e.message = `Field '${k}' in type '${typename}' has unsupported declaration: ${JSON.stringify(fields[k])}`;
      throw e;
    }
  }
  #normalizeFields(typename, fields) {
    if (!fields) return;
    const all = /* @__PURE__ */ Object.create(null);
    for (const k of objKeys(fields)) all[k] = this.#toCelFieldDeclaration(typename, fields, k);
    return all;
  }
  #createDefaultConvert(name, fields) {
    const keys = objKeys(fields);
    const conversions = /* @__PURE__ */ Object.create(null);
    for (const k of keys) {
      const type = fields[k];
      const decl = type.kind === "message" && this.objectTypes.get(type.name);
      if (decl === false) conversions[k] = false;
      else conversions[k] = decl.convert ? decl : false;
    }
    const Ctor = {
      [name]: class extends Map {
        #raw;
        constructor(v) {
          super();
          this.#raw = v;
        }
        [Symbol.iterator]() {
          if (this.size !== keys.length) for (const k of keys) this.get(k);
          return super[Symbol.iterator]();
        }
        get(field) {
          let v = super.get(field);
          if (v !== void 0 || this.has(field)) return v;
          const dec = conversions[field];
          if (dec === void 0) return;
          v = this.#raw instanceof Map ? this.#raw.get(field) : this.#raw?.[field];
          if (dec && v && typeof v === "object") {
            switch (v.constructor) {
              case void 0:
              case Object:
              case Map:
                v = dec.convert(v);
            }
          }
          return super.set(field, v), v;
        }
      }
    }[name];
    return {
      ctor: Ctor,
      convert(v) {
        if (!v) return;
        if (v.constructor === Ctor) return v;
        return new Ctor(v);
      }
    };
  }
  clone(opts) {
    this.#locked = true;
    return new _Registry({
      parent: this,
      unlistedVariablesAreDyn: opts.unlistedVariablesAreDyn,
      enableOptionalTypes: opts.enableOptionalTypes
    });
  }
  getDefinitions() {
    const variables = [];
    const functions = [];
    for (const [, varDecl] of this.variables) {
      if (!varDecl) continue;
      variables.push({
        name: varDecl.name,
        description: varDecl.description || null,
        type: varDecl.type.name
      });
    }
    for (const decl of this.#getFunctions()) {
      functions.push({
        signature: decl.signature,
        name: decl.name,
        description: decl.description,
        receiverType: decl.receiverType ? decl.receiverType.name : null,
        returnType: decl.returnType.name,
        params: decl.params.map((p) => ({
          name: p.name,
          type: p.type.name,
          description: p.description
        }))
      });
    }
    return { variables, functions };
  }
  #parseSignature(signature) {
    if (typeof signature !== "string") throw new Error("Invalid signature: must be a string");
    const match = signature.match(/^(?:([a-zA-Z0-9.<>]+)\.)?(\w+)\(([^)]*)\):(.*)$/);
    if (!match) throw new Error(`Invalid signature: ${signature}`);
    const returnType = match[4].trim();
    if (!returnType) throw new Error(`Invalid signature: ${signature}`);
    return {
      receiverType: match[1] || null,
      name: match[2],
      argTypes: splitByComma(match[3]),
      returnType
    };
  }
  /**
   * @param {FunctionDeclaration} a
   * @param {FunctionDeclaration} b
   */
  #functionSignatureOverlaps(a, b) {
    if (a.name !== b.name) return false;
    if (a.argTypes.length !== b.argTypes.length) return false;
    if ((a.receiverType || b.receiverType) && (!a.receiverType || !b.receiverType)) return false;
    const isDifferentReceiver = a.receiverType !== b.receiverType && a.receiverType !== dynType && b.receiverType !== dynType;
    return !isDifferentReceiver && (b.macro || a.macro || b.argTypes.every((t, i) => {
      const o = a.argTypes[i];
      return t === o || t === dynType || o === dynType;
    }));
  }
  /** @param {FunctionDeclaration} newDec */
  #checkOverlappingSignatures(newDec) {
    for (const decl of this.#functionCandidates(newDec.partitionKey)) {
      if (!this.#functionSignatureOverlaps(decl, newDec)) continue;
      throw new Error(
        `Function signature '${newDec.signature}' overlaps with existing overload '${decl.signature}'.`
      );
    }
  }
  #normalizeParam(i, aType, param) {
    if (!param) return { type: this.getFunctionType(aType), name: `arg${i}`, description: null };
    const type = param.type || aType;
    if (!type) throw new Error(`params[${i}].type is required`);
    if (aType && type !== aType) throw new Error(`params[${i}].type not equal to signature type`);
    return {
      name: param.name || `arg${i}`,
      type: this.getFunctionType(type),
      description: param.description ?? null
    };
  }
  registerFunctionOverload(s, handler, opts) {
    if (this.#locked) throw new Error("Cannot modify frozen registry");
    if (typeof s === "object") opts = s;
    else if (typeof handler === "object") opts = handler;
    else if (!opts) opts = {};
    const sig = typeof s === "string" ? s : opts.signature ?? void 0;
    const parsed = sig !== void 0 ? this.#parseSignature(sig) : void 0;
    const name = parsed?.name || opts.name;
    const receiverType = parsed?.receiverType || opts.receiverType;
    const argTypes = parsed?.argTypes;
    const returnType = parsed?.returnType || opts.returnType;
    const params = opts.params;
    handler = typeof handler === "function" ? handler : opts.handler;
    let dec;
    try {
      if (!name) throw new Error(`signature or name are required`);
      if (!returnType) throw new Error(`must have a returnType`);
      if (params) {
        if (argTypes && params.length !== argTypes.length) {
          throw new Error(`mismatched length in params and args in signature`);
        }
      } else if (!argTypes) throw new Error(`signature or params are required`);
      dec = new FunctionDeclaration({
        name,
        async: opts?.async,
        receiverType: receiverType ? this.getType(receiverType) : null,
        returnType: this.getType(returnType),
        handler,
        description: opts.description,
        params: (argTypes || params).map(
          (_, i) => this.#normalizeParam(i, argTypes?.[i], params?.[i])
        )
      });
    } catch (e) {
      if (typeof sig === "string") e.message = `Invalid function declaration '${sig}': ${e.message}`;
      else if (name) e.message = `Invalid function declaration '${name}': ${e.message}`;
      else e.message = `Invalid function declaration: ${e.message}`;
      throw e;
    }
    this.#checkOverlappingSignatures(dec);
    this.#pushFunction(dec);
  }
  registerOperatorOverload(string, handler, opts) {
    const unaryParts = string.match(/^([-!])([\w.<>]+)(?::\s*([\w.<>]+))?$/);
    if (unaryParts) {
      const [, op2, operandType, returnType2] = unaryParts;
      return this.unaryOverload(op2, operandType, handler, returnType2, opts?.async);
    }
    const parts = string.match(
      /^([\w.<>]+) ([-+*%/]|==|!=|<|<=|>|>=|in) ([\w.<>]+)(?::\s*([\w.<>]+))?$/
    );
    if (!parts) throw new Error(`Operator overload invalid: ${string}`);
    const [, leftType, op, rightType, returnType] = parts;
    return this.binaryOverload(leftType, op, rightType, handler, returnType);
  }
  unaryOverload(op, typeStr, handler, returnTypeStr, async) {
    if (this.#locked) throw new Error("Cannot modify frozen registry");
    const leftType = this.assertType(typeStr, "type", `${op}${typeStr}`);
    const returnType = this.assertType(
      returnTypeStr || typeStr,
      "return type",
      `${op}${typeStr}: ${returnTypeStr || typeStr}`
    );
    const d = new OperatorDeclaration({ op: `${op}_`, leftType, returnType, handler, async });
    this.#pushOperator(this.#assertOverload(d));
  }
  #hasOverload(d) {
    for (const o of this.operatorCandidates(d.operator)) if (d.equals(o)) return true;
    return false;
  }
  #assertOverload(decl) {
    if (!this.#hasOverload(decl)) return decl;
    throw new Error(`Operator overload already registered: ${decl.signature}`);
  }
  binaryOverload(leftTypeStr, op, rightTypeStr, handler, returnTypeStr, async) {
    if (this.#locked) throw new Error("Cannot modify frozen registry");
    returnTypeStr ??= isRelational.has(op) ? "bool" : leftTypeStr;
    const sig = `${leftTypeStr} ${op} ${rightTypeStr}: ${returnTypeStr}`;
    let leftType = this.assertType(leftTypeStr, "left type", sig);
    let rightType = this.assertType(rightTypeStr, "right type", sig);
    const returnType = this.assertType(returnTypeStr, "return type", sig);
    if (leftType.kind === "dyn" && leftType.valueType) rightType = rightType.wrappedType;
    else if (rightType.kind === "dyn" && rightType.valueType) leftType = leftType.wrappedType;
    if (isRelational.has(op) && returnType.type !== "bool") {
      throw new Error(`Comparison operator '${op}' must return 'bool', got '${returnType.type}'`);
    }
    const dec = new OperatorDeclaration({ op, leftType, rightType, returnType, handler, async });
    if (dec.hasPlaceholderType && !(rightType.hasPlaceholderType && leftType.hasPlaceholderType)) {
      throw new Error(
        `Operator overload with placeholders must use them in both left and right types: ${sig}`
      );
    }
    this.#assertOverload(dec);
    if (op === "==") {
      const declarations = [
        new OperatorDeclaration({
          op: "!=",
          leftType,
          rightType,
          handler(a, b, ast, ev) {
            return !handler(a, b, ast, ev);
          },
          returnType,
          async
        })
      ];
      if (leftType !== rightType) {
        declarations.push(
          new OperatorDeclaration({
            op: "==",
            leftType: rightType,
            rightType: leftType,
            handler(a, b, ast, ev) {
              return handler(b, a, ast, ev);
            },
            returnType,
            async
          }),
          new OperatorDeclaration({
            op: "!=",
            leftType: rightType,
            rightType: leftType,
            handler(a, b, ast, ev) {
              return !handler(b, a, ast, ev);
            },
            returnType,
            async
          })
        );
      }
      for (const decl of declarations) this.#assertOverload(decl);
      for (const decl of declarations) this.#pushOperator(decl);
    }
    this.#pushOperator(dec);
  }
};
var isRelational = /* @__PURE__ */ new Set(["<", "<=", ">", ">=", "==", "!=", "in"]);
function createRegistry(opts) {
  return new Registry(opts);
}
var RootContext = class {
  #vars;
  #contextObj;
  #contextMap;
  #convertCache;
  constructor(registry, context) {
    this.#vars = registry.variables;
    if (context === void 0 || context === null) return;
    if (typeof context !== "object") {
      throw evaluationError("invalid_context", "Context must be an object");
    }
    if (context instanceof Map) this.#contextMap = context;
    else this.#contextObj = context;
  }
  getValue(key) {
    return this.#convertCache?.get(key) || (this.#contextObj ? this.#contextObj[key] : this.#contextMap?.get(key));
  }
  getVariable(name) {
    return this.#vars.get(name) ?? (this.#vars.dyn && !RESERVED.has(name) ? new VariableDeclaration(name, dynType) : void 0);
  }
  getCheckedValue(ev, ast) {
    const v = this.getValue(ast.args);
    if (v === void 0) throw ev.createError("unknown_variable", `Unknown variable: ${ast.args}`, ast);
    if (ast.checkedType.matchesValueType(v, ev)) return v;
    const type = ast.checkedType;
    const valueType = ev.debugType(v);
    if (type.kind === "message" && valueType.kind === "map") {
      const c = ev.objectTypes.get(type.name)?.convert?.(v);
      if (c) return (this.#convertCache ??= /* @__PURE__ */ new Map()).set(ast.args, c), c;
    }
    throw ev.createError(
      "variable_type_mismatch",
      `Variable '${ast.args}' is not of type '${type}', got '${valueType}'`,
      ast
    );
  }
  forkWithVariable(iterVar, iterType) {
    return new OverlayContext(this, iterVar, iterType);
  }
};
var OverlayContext = class _OverlayContext {
  #parent;
  accuType;
  accuValue;
  iterValue;
  constructor(parent, iterVar, iterType) {
    this.#parent = parent;
    this.iterVar = iterVar;
    this.iterType = iterType;
  }
  forkWithVariable(iterVar, iterType) {
    return new _OverlayContext(this, iterVar, iterType);
  }
  reuse(parent) {
    if (!this.async) return this.#parent = parent, this;
    const ctx = new _OverlayContext(parent, this.iterVar, this.iterType);
    ctx.accuType = this.accuType;
    return ctx;
  }
  setIterValue(v, ev) {
    if (this.iterType.matchesValueType(v, ev)) return this.iterValue = v, this;
    const type = this.iterType;
    const valueType = ev.debugType(v);
    if (type.kind === "message" && valueType.kind === "map") {
      const c = ev.objectTypes.get(type.name)?.convert?.(v);
      if (c) return this.iterValue = c, this;
    }
    throw ev.createError(
      "variable_type_mismatch",
      `Variable '${this.iterVar}' is not of type '${type}', got '${valueType}'`
    );
  }
  setAccuType(type) {
    return this.accuType = type, this;
  }
  setAccuValue(v) {
    return this.accuValue = v, this;
  }
  getValue(key) {
    return this.iterVar === key ? this.iterValue : this.#parent.getValue(key);
  }
  getCheckedValue(ev, ast) {
    if (this.iterVar === ast.args) return this.iterValue;
    return this.#parent.getCheckedValue(ev, ast);
  }
  getVariable(name) {
    if (this.iterVar === name) return new VariableDeclaration(name, this.iterType);
    return this.#parent.getVariable(name);
  }
};
function protobufjsFieldToCelType(field) {
  let fieldType;
  if (field.map) {
    const keyType = protobufjsTypeToCelType(field.keyType, field.resolvedKeyType);
    const valueType = protobufjsTypeToCelType(field.type, field.resolvedType);
    fieldType = `map<${keyType}, ${valueType}>`;
  } else {
    fieldType = protobufjsTypeToCelType(field.type, field.resolvedType);
  }
  return { type: field.repeated ? `list<${fieldType}>` : fieldType };
}
function protobufjsTypeToCelType(protoType, resolvedType) {
  switch (protoType) {
    case "string":
      return "string";
    case "bytes":
      return "bytes";
    case "bool":
      return "bool";
    // protobufjs uses JavaScript numbers for all numeric types
    case "double":
    case "float":
    case "int32":
    case "int64":
    case "sint32":
    case "sint64":
    case "sfixed32":
    case "sfixed64":
    case "uint32":
    case "uint64":
    case "fixed32":
    case "fixed64":
      return "double";
    default:
      switch (resolvedType?.constructor.name) {
        case "Type":
          return resolvedType.fullName.slice(1);
        case "Enum":
          return "int";
      }
      if (protoType?.includes(".")) return protoType;
      return "dyn";
  }
}

// node_modules/@marcbachmann/cel-js/lib/operators.js
var dynType2 = celTypes.dyn;
var Base = class {
  dynType = celTypes.dyn;
  optionalType = celTypes.optional;
  stringType = celTypes.string;
  intType = celTypes.int;
  doubleType = celTypes.double;
  boolType = celTypes.bool;
  nullType = celTypes.null;
  listType = celTypes.list;
  mapType = celTypes.map;
  constructor(opts) {
    this.opts = opts.opts;
    this.registry = opts.registry;
    this.objectTypes = this.registry.objectTypes;
    this.objectTypesByConstructor = this.registry.objectTypesByConstructor;
  }
  /**
   * Get a TypeDeclaration instance for a type name
   * @param {string} typeName - The type name (e.g., 'string', 'int', 'dyn')
   * @returns {TypeDeclaration} The type declaration instance
   */
  getType(typeName) {
    return this.registry.getType(typeName);
  }
  debugType(v) {
    switch (typeof v) {
      case "string":
        return this.stringType;
      case "bigint":
        return this.intType;
      case "number":
        return this.doubleType;
      case "boolean":
        return this.boolType;
      case "object":
        if (v === null) return this.nullType;
        switch (v.constructor) {
          case void 0:
          case Object:
          case Map:
            return this.mapType;
          case Array:
          case Set:
            return this.listType;
          default:
            return this.objectTypesByConstructor.get(v.constructor)?.type || unsupportedType(this, v.constructor?.name || typeof v);
        }
      default:
        unsupportedType(this, typeof v);
    }
  }
};
function unsupportedType(self, type) {
  throw self.createError("unsupported_type", `Unsupported type: ${type}`);
}
var maybeAsyncArray = (a) => Array.isArray(a) ? a.some((n) => n.maybeAsync) : false;
function maybeAsync(l, r, h2) {
  if (r === true || r && (r?.maybeAsync || maybeAsyncArray(r))) return maybeAsyncBoth(h2);
  if (l === true || l && (l?.maybeAsync || maybeAsyncArray(l))) return maybeAsyncFirst(h2);
  return h2;
}
function maybeAsyncBoth(handler) {
  return handler.__asyncBoth ??= function handle(a, b, c, d) {
    if (!(a instanceof Promise || b instanceof Promise)) return handler(a, b, c, d);
    if (!(b instanceof Promise)) return a.then((_a) => handler(_a, b, c, d));
    if (!(a instanceof Promise)) return b.then((_b) => handler(a, _b, c, d));
    return Promise.all([a, b]).then((p) => handler(p[0], p[1], c, d));
  };
}
function maybeAsyncFirst(handler) {
  return handler.__asyncFirst ??= function handle(a, b, c, d) {
    if (a instanceof Promise) return a.then((_a) => handler(_a, b, c, d));
    return handler(a, b, c, d);
  };
}
function checkAccessNode(chk, ast, ctx) {
  ast.right = ast.args[1];
  const leftType = chk.check(ast.left = ast.args[0], ctx);
  if (ast.op === "[]") chk.check(ast.right, ctx);
  ast.handle = maybeAsync(
    ast.left,
    ast.op === "[]" ? ast.right : false,
    leftType !== dynType2 ? fieldAccessStatic : fieldAccess
  );
  if (leftType.kind !== "optional") return chk.checkAccessOnType(ast, ctx, leftType);
  return chk.registry.getOptionalType(chk.checkAccessOnType(ast, ctx, leftType.valueType, true));
}
function checkOptionalAccessNode(chk, ast, ctx) {
  ast.right = ast.args[1];
  const leftType = chk.check(ast.left = ast.args[0], ctx);
  if (ast.op === "[?]") chk.check(ast.right, ctx);
  ast.handle = maybeAsync(ast.left, ast.op === "[?]" ? ast.right : false, oFieldAccess);
  const actualType = leftType.kind === "optional" ? leftType.valueType : leftType;
  return chk.registry.getOptionalType(chk.checkAccessOnType(ast, ctx, actualType, true));
}
var HOMOGENEOUS_PREFIX = {
  heterogeneous_list_element: "List elements must have the same type,",
  heterogeneous_map_key: "Map key uses wrong type,",
  heterogeneous_map_value: "Map value uses wrong type,"
};
function checkElementHomogenous(chk, ctx, expected, el, code) {
  const type = chk.check(el, ctx);
  if (type === expected || expected.isEmpty()) return type;
  if (type.isEmpty()) return expected;
  throw chk.createError(
    code,
    `${HOMOGENEOUS_PREFIX[code]} expected type '${chk.formatType(expected)}' but found '${chk.formatType(type)}'`,
    el
  );
}
function checkElement(chk, ctx, expected, el) {
  return expected.unify(chk.registry, chk.check(el, ctx)) || dynType2;
}
function ternaryConditionError(ev, value, node) {
  const type = ev.debugRuntimeType(value);
  return ev.createError(
    "invalid_condition_type",
    `${node.meta.label || "Ternary condition must be bool"}, got '${type}'`,
    node
  );
}
function handleTernary(c, ev, ast, ctx) {
  if (c === true) return ev.eval(ast.left, ctx);
  if (c === false) return ev.eval(ast.right, ctx);
  throw ternaryConditionError(ev, c, ast.condition);
}
function logicalOperandError(ev, value, node) {
  const type = ev.debugRuntimeType(value);
  return ev.createError(
    "invalid_logical_operand",
    `Logical operator requires bool operands, got '${type}'`,
    node
  );
}
function logicalValueOrErr(ev, v, node) {
  if (v instanceof Error) return v;
  return logicalOperandError(ev, v, node);
}
function _logicalOp(exp, ev, ast, left, right) {
  if (right === exp) return exp;
  if (right === !exp) {
    if (left === right) return right;
    throw logicalValueOrErr(ev, left, ast.left);
  }
  if (right instanceof Promise) return right.then((r) => _logicalOpAsync(exp, ev, ast, left, r));
  throw logicalOperandError(ev, right, ast.left);
}
function _logicalOpAsync(exp, ev, ast, left, right) {
  if (right === exp) return exp;
  if (typeof right !== "boolean") throw logicalOperandError(ev, right, ast.right);
  if (typeof left !== "boolean") throw logicalValueOrErr(ev, left, ast.left);
  return !exp;
}
function checkLogicalOp(chk, ast, ctx) {
  const leftType = chk.check(ast.left = ast.args[0], ctx);
  const rightType = chk.check(ast.right = ast.args[1], ctx);
  if (!leftType.isDynOrBool()) {
    throw chk.createError(
      "invalid_logical_operand",
      `Logical operator requires bool operands, got '${chk.formatType(leftType)}'`,
      ast
    );
  }
  if (!rightType.isDynOrBool()) {
    throw chk.createError(
      "invalid_logical_operand",
      `Logical operator requires bool operands, got '${chk.formatType(rightType)}'`,
      ast
    );
  }
  return chk.boolType;
}
function checkUnary(chk, ast, ctx) {
  const op = ast.op;
  const right = chk.check(ast.args, ctx);
  ast.candidates = chk.registry.operatorCandidates(op);
  if (right.kind === "dyn") {
    ast.handle = maybeAsync(ast.args, false, handleUnary);
    return ast.candidates.returnType;
  }
  const overload = ast.candidates.findUnaryOverload(right);
  if (!overload) {
    throw chk.createError(
      "no_such_overload",
      `no such overload: ${op[0]}${chk.formatType(right)}`,
      ast
    );
  }
  ast.handle = maybeAsync(ast.args, false, overload.handler);
  return overload.returnType;
}
function handleUnary(left, ast, ev) {
  const leftType = ev.debugRuntimeType(left, ast.args.checkedType);
  const overload = ast.candidates.findUnaryOverload(leftType);
  if (overload) return overload.handler(left);
  throw ev.createError("no_such_overload", `no such overload: ${ast.op[0]}${leftType}`, ast);
}
function evaluateUnary(ev, ast, ctx) {
  return ast.handle(ev.eval(ast.args, ctx), ast, ev);
}
function checkBinary(chk, ast, ctx) {
  const op = ast.op;
  const left = chk.check(ast.left = ast.args[0], ctx);
  const right = chk.check(ast.right = ast.args[1], ctx);
  ast.candidates = chk.registry.operatorCandidates(op);
  const overload = left.hasDynType || right.hasDynType ? void 0 : ast.candidates.findBinaryOverload(left, right);
  ast.handle = maybeAsync(ast.left, ast.right, overload?.handler || handleBinary);
  if (overload) return overload.returnType;
  const type = ast.candidates.checkBinaryOverload(left, right);
  if (!left.hasDynType) ast.leftStaticType = left;
  if (!right.hasDynType) ast.rightStaticType = right;
  if (type) return type;
  throw chk.createError(
    "no_such_overload",
    `no such overload: ${chk.formatType(left)} ${op} ${chk.formatType(right)}`,
    ast
  );
}
function evaluateBinary(ev, ast, ctx) {
  return ast.handle(ev.eval(ast.left, ctx), ev.eval(ast.right, ctx), ast, ev);
}
function evaluateBinaryFirst(ev, ast, ctx) {
  return ast.handle(ev.eval(ast.left, ctx), ast.right, ast, ev);
}
function handleBinary(left, right, ast, ev) {
  const leftType = ast.leftStaticType || ev.debugTypeDeep(left).wrappedType;
  const rightType = ast.rightStaticType || ev.debugTypeDeep(right).wrappedType;
  const overload = ast.candidates.findBinaryOverload(leftType, rightType);
  if (overload) return overload.handler(left, right, ast, ev);
  throw ev.createError(
    "no_such_overload",
    `no such overload: ${leftType} ${ast.op} ${rightType}`,
    ast
  );
}
function callFunctionHandler(handler, ev, args, ast) {
  try {
    const result = handler.apply(ev, args);
    if (result instanceof Promise) {
      return result.catch((error) => {
        throw attachErrorAst(error, ast);
      });
    }
    return result;
  } catch (error) {
    throw attachErrorAst(error, ast);
  }
}
function callFn(args, ast, ev) {
  const argAst = ast.args[1];
  const types = ast.argTypes;
  let i = argAst.length;
  while (i--) types[i] = ev.debugRuntimeType(args[i], argAst[i].checkedType);
  const decl = ast.candidates.findFunction(types);
  if (decl) return callFunctionHandler(decl.handler, ev, args, ast);
  throw ev.createError(
    "no_matching_overload",
    `found no matching overload for '${ast.args[0]}(${types.map((t) => t.unwrappedType).join(", ")})'`,
    ast
  );
}
function callRecFn(args, ev, ast) {
  const [, receiverAst, argAst] = ast.args;
  const types = ast.argTypes;
  for (let i = 0; i < types.length; i++)
    types[i] = ev.debugRuntimeType(args[i + 1], argAst[i].checkedType);
  const receiverType = ev.debugRuntimeType(args[0], receiverAst.checkedType);
  const decl = ast.candidates.findFunction(types, receiverType);
  if (decl) return callFunctionHandler(decl.handler, ev, args, ast);
  throw ev.createError(
    "no_matching_overload",
    `found no matching overload for '${receiverType.type}.${ast.args[0]}(${types.map((t) => t.unwrappedType).join(", ")})'`,
    ast
  );
}
function resolveAstArray(ev, astArray, ctx, i = astArray.length) {
  if (i === 0) return [];
  let async;
  const results = new Array(i);
  while (i--) if ((results[i] = ev.eval(astArray[i], ctx)) instanceof Promise) async ??= true;
  return async ? Promise.all(results) : results;
}
function safeFromEntries(entries) {
  const obj = {};
  for (let i = 0; i < entries.length; i++) {
    const [k, v] = entries[i];
    if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
    obj[k] = v;
  }
  return obj;
}
function comprehensionElementType(chk, iterable, ctx) {
  const iterType = chk.check(iterable, ctx);
  if (iterType.kind === "dyn") return iterType;
  if (iterType.kind === "list") return iterType.valueType;
  if (iterType.kind === "map") return iterType.keyType;
  throw chk.createError(
    "invalid_comprehension_range",
    `Expression of type '${chk.formatType(
      iterType
    )}' cannot be range of a comprehension (must be list, map, or dynamic).`,
    iterable
  );
}
function toIterable(ev, args, coll) {
  if (coll instanceof Set) return [...coll];
  if (coll instanceof Map) return [...coll.keys()];
  if (coll && typeof coll === "object") return objKeys(coll);
  throw ev.createError(
    "invalid_comprehension_range",
    `Expression of type '${ev.debugType(
      coll
    )}' cannot be range of a comprehension (must be list, map, or dynamic).`,
    args.iterable
  );
}
function runQualifier(items, args, ev, ctx) {
  if (!isArray2(items)) items = toIterable(ev, args, items);
  const accu = ev.eval(args.init, ctx = args.iterCtx.reuse(ctx));
  ctx.accuValue = accu;
  if (ctx === args.iterCtx) return iterateQuantifier(ev, ctx, args, items, accu, 0);
  return continueQuantifier(ev, ctx, args, items, accu, 0);
}
function runComprehension(items, args, ev, ctx) {
  if (!isArray2(items)) items = toIterable(ev, args, items);
  const accu = ev.eval(args.init, ctx = args.iterCtx.reuse(ctx));
  ctx.accuValue = accu;
  if (ctx === args.iterCtx) return iterateLoop(ev, ctx, args, items, accu, 0);
  return continueLoop(ev, ctx, args, items, accu, 0);
}
function iterateLoop(ev, ctx, args, items, accu, i) {
  const condition = args.condition;
  const step = args.step;
  const len = items.length;
  while (i < len) {
    if (condition && !condition(accu)) break;
    accu = ev.eval(step, ctx.setIterValue(items[i++], ev));
    if (accu instanceof Promise) return continueLoop(ev, ctx, args, items, accu, i);
  }
  return args.result(accu);
}
async function continueLoop(ev, ctx, args, items, accu, i) {
  if (ctx === args.iterCtx) ctx.async = true;
  const condition = args.condition;
  const step = args.step;
  const len = items.length;
  accu = await accu;
  while (i < len) {
    if (condition && !condition(accu)) return args.result(accu);
    accu = ev.eval(step, ctx.setIterValue(items[i++], ev));
    if (accu instanceof Promise) accu = await accu;
  }
  return args.result(accu);
}
function iterateQuantifier(ev, ctx, args, items, accu, i, error, stp) {
  const condition = args.condition;
  const step = args.step;
  const len = items.length;
  while (i < len) {
    if (!condition(accu)) return args.result(accu);
    stp = ev.tryEval(step, ctx.setIterValue(items[i++], ev));
    if (stp instanceof Promise) return continueQuantifier(ev, ctx, args, items, accu, i, error, stp);
    if (stp instanceof Error && (error ??= stp)) continue;
    accu = stp;
  }
  if (error && condition(accu)) throw error;
  return args.result(accu);
}
async function continueQuantifier(ev, ctx, args, items, accu, i, error, stp) {
  if (ctx === args.iterCtx) ctx.async = true;
  const condition = args.condition;
  const step = args.step;
  const len = items.length;
  stp = await stp;
  if (stp instanceof Error) error ??= stp;
  else accu = stp;
  while (i < len) {
    if (!condition(accu)) return args.result(accu);
    stp = ev.tryEval(step, ctx.setIterValue(items[i++], ev));
    if (stp instanceof Promise) stp = await stp;
    if (stp instanceof Error && (error ??= stp)) continue;
    accu = stp;
  }
  if (error && condition(accu)) throw error;
  return args.result(accu);
}
function oFieldAccess(left, right, ast, ev) {
  return ev.optionalType.field(left, right, ast, ev);
}
function fieldAccessStatic(left, right, ast, ev) {
  return ast.left.checkedType.field(left, right, ast, ev);
}
var empty = /* @__PURE__ */ Object.create(null);
function fieldAccess(left, right, ast, ev) {
  switch (left?.constructor) {
    case void 0:
    case Object: {
      const v = hasOwn2(left || empty, right) ? left[right] : void 0;
      if (v !== void 0) return ev.debugType(v), v;
      break;
    }
    case Map: {
      const v = left.get(right);
      if (v !== void 0) return ev.debugType(v), v;
      break;
    }
    case Array:
    case Set:
      return ev.listType.field(left, right, ast, ev);
    default:
      const t = ev.objectTypesByConstructor.get(left.constructor);
      if (t) return t.type.field(left, right, ast, ev);
      else if (typeof left === "object") unsupportedType(ev, left.constructor.name);
  }
  throw ev.createError("no_such_key", `No such key: ${right}`, ast);
}
var emptyList = () => [];
var emptyMap = () => ({});
var OPERATORS = {
  value: {
    check(chk, ast) {
      return chk.debugType(ast.args);
    },
    evaluate(_ev, ast) {
      return ast.args;
    }
  },
  id: {
    check(chk, ast, ctx) {
      const variable = ctx.getVariable(ast.args);
      if (!variable) throw chk.createError("unknown_variable", `Unknown variable: ${ast.args}`, ast);
      if (variable.constant) {
        const alternate = ast.clone(OPERATORS.value, variable.value);
        ast.setMeta("alternate", alternate);
        return chk.check(alternate, ctx);
      }
      return variable.type;
    },
    evaluate(ev, ast, ctx) {
      return ctx.getCheckedValue(ev, ast);
    }
  },
  ".": {
    alias: "fieldAccess",
    check: checkAccessNode,
    evaluate: evaluateBinaryFirst
  },
  ".?": {
    alias: "optionalFieldAccess",
    check: checkOptionalAccessNode,
    evaluate: evaluateBinaryFirst
  },
  "[]": {
    alias: "bracketAccess",
    check: checkAccessNode,
    evaluate: evaluateBinary
  },
  "[?]": {
    alias: "optionalBracketAccess",
    check: checkOptionalAccessNode,
    evaluate: evaluateBinary
  },
  call: {
    check(chk, ast, ctx) {
      const [functionName, args] = ast.args;
      const candidates = ast.candidates = chk.registry.functionCandidates(
        false,
        functionName,
        args.length
      );
      const argTypes = ast.argTypes = args.map((a) => chk.check(a, ctx));
      const decl = candidates.findFunction(argTypes);
      if (!decl) {
        throw chk.createError(
          "no_matching_overload",
          `found no matching overload for '${functionName}(${chk.formatTypeList(argTypes)})'`,
          ast
        );
      }
      const handle = argTypes.some((t) => t.hasDynType) ? callFn : decl.handler.__handle ??= (l, _ast, e) => callFunctionHandler(decl.handler, e, l, _ast);
      ast.handle = maybeAsync(args, false, handle);
      return decl.returnType;
    },
    evaluate(ev, ast, ctx) {
      return ast.handle(resolveAstArray(ev, ast.args[1], ctx), ast, ev);
    }
  },
  rcall: {
    check(chk, ast, ctx) {
      const [methodName, receiver, args] = ast.args;
      const receiverType = chk.check(receiver, ctx);
      const candidates = ast.candidates = chk.registry.functionCandidates(
        true,
        methodName,
        args.length
      );
      const argTypes = ast.argTypes = args.map((a) => chk.check(a, ctx));
      ast.receiverWithArgs = [receiver, ...args];
      ast.handle = maybeAsync(ast.receiverWithArgs, false, callRecFn);
      if (receiverType.kind === "dyn" && candidates.returnType) return candidates.returnType;
      const decl = candidates.findFunction(argTypes, receiverType);
      if (!decl) {
        throw chk.createError(
          "no_matching_overload",
          `found no matching overload for '${receiverType.type}.${methodName}(${chk.formatTypeList(
            argTypes
          )})'`,
          ast
        );
      }
      if (!receiverType.hasPlaceholderType && !argTypes.some((t) => t.hasDynType)) {
        const fn = decl.handler;
        const handle = fn.__handle ??= (a, ev, _ast) => callFunctionHandler(fn, ev, a, _ast);
        ast.handle = maybeAsync(ast.receiverWithArgs, false, handle);
      }
      return decl.returnType;
    },
    evaluate(ev, ast, ctx) {
      return ast.handle(resolveAstArray(ev, ast.receiverWithArgs, ctx), ev, ast);
    }
  },
  list: {
    check(chk, ast, ctx) {
      const arr = ast.args;
      const arrLen = arr.length;
      if (arrLen === 0) return ast.setMeta("evaluate", emptyList) && chk.getType("list<T>");
      let valueType = chk.check(arr[0], ctx);
      const check2 = chk.opts.homogeneousAggregateLiterals ? checkElementHomogenous : checkElement;
      for (let i = 1; i < arrLen; i++)
        valueType = check2(chk, ctx, valueType, arr[i], "heterogeneous_list_element");
      return chk.registry.getListType(valueType);
    },
    evaluate(ev, ast, ctx) {
      return resolveAstArray(ev, ast.args, ctx);
    }
  },
  map: {
    check(chk, ast, ctx) {
      const arr = ast.args;
      const arrLen = arr.length;
      if (arrLen === 0) return ast.setMeta("evaluate", emptyMap) && chk.getType("map<K, V>");
      const check2 = chk.opts.homogeneousAggregateLiterals ? checkElementHomogenous : checkElement;
      let keyType = chk.check(arr[0][0], ctx);
      let valueType = chk.check(arr[0][1], ctx);
      for (let i = 1; i < arrLen; i++) {
        const e = arr[i];
        keyType = check2(chk, ctx, keyType, e[0], "heterogeneous_map_key");
        valueType = check2(chk, ctx, valueType, e[1], "heterogeneous_map_value");
      }
      return chk.registry.getMapType(keyType, valueType);
    },
    evaluate(ev, ast, ctx) {
      const astEntries = ast.args;
      const len = astEntries.length;
      const results = new Array(len);
      let async;
      for (let i = 0; i < len; i++) {
        const e = astEntries[i];
        const k = ev.eval(e[0], ctx);
        const v = ev.eval(e[1], ctx);
        if (k instanceof Promise || v instanceof Promise) {
          results[i] = Promise.all([k, v]);
          async ??= true;
        } else {
          results[i] = [k, v];
        }
      }
      if (async) return Promise.all(results).then(safeFromEntries);
      return safeFromEntries(results);
    }
  },
  comprehension: {
    check(chk, ast, ctx) {
      const args = ast.args;
      args.iterCtx = ctx.forkWithVariable(args.iterVarName, comprehensionElementType(chk, args.iterable, ctx)).setAccuType(chk.check(args.init, ctx));
      const stepType = chk.check(args.step, args.iterCtx);
      const handler = args.errorsAreFatal ? runComprehension : runQualifier;
      ast.handle = maybeAsync(args.iterable, false, handler);
      if (args.kind === "quantifier") return chk.boolType;
      return stepType;
    },
    evaluate(ev, ast, ctx) {
      return ast.handle(ev.eval(ast.args.iterable, ctx), ast.args, ev, ctx);
    }
  },
  accuValue: {
    check(_chk, _ast, ctx) {
      return ctx.accuType;
    },
    evaluate(_ev, _ast, ctx) {
      return ctx.accuValue;
    }
  },
  accuInc: {
    check(_chk, _ast, ctx) {
      return ctx.accuType;
    },
    evaluate(_ev, _ast, ctx) {
      return ctx.accuValue += 1;
    }
  },
  accuPush: {
    check(chk, ast, ctx) {
      const listType2 = ctx.accuType;
      const itemType = chk.check(ast.args, ctx);
      if (!ast.args.maybeAsync) ast.setMeta("evaluate", OPERATORS.accuPush.evaluateSync);
      if (listType2.kind === "list" && listType2.valueType.kind !== "param") return listType2;
      return chk.registry.getListType(itemType);
    },
    evaluateSync(ev, ast, ctx) {
      return ctx.accuValue.push(ev.eval(ast.args, ctx)), ctx.accuValue;
    },
    evaluate(ev, ast, ctx) {
      const arr = ctx.accuValue;
      const el = ev.eval(ast.args, ctx);
      if (el instanceof Promise) return el.then((_e) => arr.push(_e) && arr);
      arr.push(el);
      return arr;
    }
  },
  "?:": {
    alias: "ternary",
    check(chk, ast, ctx) {
      const condast = ast.condition = ast.args[0];
      const leftast = ast.left = ast.args[1];
      const rightast = ast.right = ast.args[2];
      const condType = chk.check(condast, ctx);
      if (!condType.isDynOrBool()) {
        throw chk.createError(
          "invalid_condition_type",
          `${condast.meta.label || "Ternary condition must be bool"}, got '${chk.formatType(condType)}'`,
          condast
        );
      }
      const leftType = chk.check(leftast, ctx);
      const rightType = chk.check(rightast, ctx);
      const unified = leftType.unify(chk.registry, rightType);
      ast.handle = maybeAsync(condast, false, handleTernary);
      if (unified) return unified;
      throw chk.createError(
        "incompatible_ternary_branches",
        `Ternary branches must have the same type, got '${chk.formatType(
          leftType
        )}' and '${chk.formatType(rightType)}'`,
        ast
      );
    },
    evaluate(ev, ast, ctx) {
      return ast.handle(ev.eval(ast.condition, ctx), ev, ast, ctx);
    }
  },
  "||": {
    check: checkLogicalOp,
    evaluate(ev, ast, ctx) {
      const l = ev.tryEval(ast.left, ctx);
      if (l === true) return true;
      if (l === false) {
        const right = ev.eval(ast.right, ctx);
        if (typeof right === "boolean") return right;
        return _logicalOp(true, ev, ast, l, right);
      }
      if (l instanceof Promise)
        return l.then(
          (_l) => _l === true ? _l : _logicalOp(true, ev, ast, _l, ev.eval(ast.right, ctx))
        );
      return _logicalOp(true, ev, ast, l, ev.eval(ast.right, ctx));
    }
  },
  "&&": {
    check: checkLogicalOp,
    evaluate(ev, ast, ctx) {
      const l = ev.tryEval(ast.left, ctx);
      if (l === false) return false;
      if (l === true) {
        const right = ev.eval(ast.right, ctx);
        if (typeof right === "boolean") return right;
        return _logicalOp(false, ev, ast, l, right);
      }
      if (l instanceof Promise)
        return l.then(
          (_l) => _l === false ? _l : _logicalOp(false, ev, ast, _l, ev.eval(ast.right, ctx))
        );
      return _logicalOp(false, ev, ast, l, ev.eval(ast.right, ctx));
    }
  },
  "!_": { alias: "unaryNot", check: checkUnary, evaluate: evaluateUnary },
  "-_": { alias: "unaryMinus", check: checkUnary, evaluate: evaluateUnary }
};
var binaryOperators = ["!=", "==", "in", "+", "-", "*", "/", "%", "<", "<=", ">", ">="];
for (const op of binaryOperators) OPERATORS[op] = { check: checkBinary, evaluate: evaluateBinary };
for (const op of objKeys(OPERATORS)) {
  const obj = OPERATORS[op];
  obj.name = op;
  if (obj.alias) OPERATORS[obj.alias] = obj;
}

// node_modules/@marcbachmann/cel-js/lib/macros.js
var identity = (x) => x;
function assertIdentifier(node, message) {
  if (node.op === "id") return node.args;
  throw parseError("invalid_macro_argument", message, node);
}
function createMapExpander(hasFilter) {
  const functionDesc = hasFilter ? "map(var, filter, transform)" : "map(var, transform)";
  const invalidMsg = `${functionDesc} invalid predicate iteration variable`;
  const label = `${functionDesc} filter predicate must return bool`;
  return ({ args, receiver, ast: callAst }) => {
    const [iterVar, predicate, transform] = hasFilter ? args : [args[0], null, args[1]];
    let step = transform.clone(OPERATORS.accuPush, transform);
    if (predicate) {
      const accuValue = predicate.clone(OPERATORS.accuValue);
      step = predicate.clone(OPERATORS.ternary, [predicate.setMeta("label", label), step, accuValue]);
    }
    return {
      callAst: callAst.clone(OPERATORS.comprehension, {
        errorsAreFatal: true,
        iterable: receiver,
        iterVarName: assertIdentifier(iterVar, invalidMsg),
        init: callAst.clone(OPERATORS.list, []),
        step,
        result: identity
      })
    };
  };
}
function createFilterExpander() {
  const functionDesc = "filter(var, predicate)";
  const invalidMsg = `${functionDesc} invalid predicate iteration variable`;
  const label = `${functionDesc} predicate must return bool`;
  return ({ args, receiver, ast: callAst }) => {
    const iterVarName = assertIdentifier(args[0], invalidMsg);
    const accuValue = callAst.clone(OPERATORS.accuValue);
    const predicate = args[1].setMeta("label", label);
    const appendItem = callAst.clone(OPERATORS.accuPush, callAst.clone(OPERATORS.id, iterVarName));
    const step = predicate.clone(OPERATORS.ternary, [predicate, appendItem, accuValue]);
    return {
      callAst: callAst.clone(OPERATORS.comprehension, {
        errorsAreFatal: true,
        iterable: receiver,
        iterVarName,
        init: callAst.clone(OPERATORS.list, []),
        step,
        result: identity
      })
    };
  };
}
function createQuantifierExpander(opts) {
  const invalidMsg = `${opts.name}(var, predicate) invalid predicate iteration variable`;
  const label = `${opts.name}(var, predicate) predicate must return bool`;
  return ({ args, receiver, ast: callAst }) => {
    const predicate = args[1].setMeta("label", label);
    const transform = opts.transform({ args, ast: callAst, predicate, opts });
    return {
      callAst: callAst.clone(OPERATORS.comprehension, {
        kind: "quantifier",
        errorsAreFatal: opts.errorsAreFatal || false,
        iterable: receiver,
        iterVarName: assertIdentifier(args[0], invalidMsg),
        init: transform.init,
        condition: transform.condition,
        step: transform.step,
        result: transform.result || identity
      })
    };
  };
}
function createHasExpander() {
  const invalidHasArgument = "has() invalid argument";
  function evaluate2(ev, macro, ctx) {
    const nodes = macro.macroHasProps;
    let i = nodes.length;
    let obj = ev.eval(nodes[--i], ctx);
    let inOptionalContext;
    while (i--) {
      const node = nodes[i];
      if (node.op === ".?") inOptionalContext ??= true;
      obj = ev.debugType(obj).fieldLazy(obj, node.args[1], node, ev);
      if (obj !== void 0) continue;
      if (!(!inOptionalContext && i && node.op === ".")) break;
      throw evaluationError("no_such_key", `No such key: ${node.args[1]}`, node);
    }
    return obj !== void 0;
  }
  function typeCheck(checker, macro, ctx) {
    let node = macro.args[0];
    if (node.op !== ".") throw checker.createError("invalid_macro_argument", invalidHasArgument, node);
    if (!macro.macroHasProps) {
      const props = [];
      while (node.op === "." || node.op === ".?") node = props.push(node) && node.args[0];
      if (node.op !== "id") throw checker.createError("invalid_macro_argument", invalidHasArgument, node);
      checker.check(node, ctx);
      props.push(node);
      macro.macroHasProps = props;
    }
    return checker.getType("bool");
  }
  return function({ args }) {
    return { args, evaluate: evaluate2, typeCheck, async: false };
  };
}
function registerMacros(registry) {
  const functionOverload = (sig, handler) => registry.registerFunctionOverload(sig, handler);
  functionOverload("has(ast): bool", createHasExpander());
  functionOverload(
    "list.all(ast, ast): bool",
    createQuantifierExpander({
      name: "all",
      transform({ ast: callAst, predicate, opts }) {
        return {
          init: callAst.clone(OPERATORS.value, true),
          condition: identity,
          step: predicate.clone(OPERATORS.ternary, [
            predicate,
            predicate.clone(OPERATORS.value, true),
            predicate.clone(OPERATORS.value, false)
          ])
        };
      }
    })
  );
  functionOverload(
    "list.exists(ast, ast): bool",
    createQuantifierExpander({
      name: "exists",
      condition(accu) {
        return !accu;
      },
      transform({ ast: callAst, predicate, opts }) {
        return {
          init: callAst.clone(OPERATORS.value, false),
          condition: opts.condition,
          step: predicate.clone(OPERATORS.ternary, [
            predicate,
            predicate.clone(OPERATORS.value, true),
            predicate.clone(OPERATORS.value, false)
          ])
        };
      }
    })
  );
  functionOverload(
    "list.exists_one(ast, ast): bool",
    createQuantifierExpander({
      name: "exists_one",
      errorsAreFatal: true,
      result(accu) {
        return accu === 1;
      },
      transform({ ast: callAst, predicate, opts }) {
        const accuValue = callAst.clone(OPERATORS.accuValue);
        return {
          init: callAst.clone(OPERATORS.value, 0),
          step: predicate.clone(OPERATORS.ternary, [predicate, callAst.clone(OPERATORS.accuInc), accuValue]),
          result: opts.result
        };
      }
    })
  );
  functionOverload("list.map(ast, ast): list<dyn>", createMapExpander(false));
  functionOverload("list.map(ast, ast, ast): list<dyn>", createMapExpander(true));
  functionOverload("list.filter(ast, ast): list<dyn>", createFilterExpander());
  class CelNamespace {
  }
  const celNamespace = new CelNamespace();
  registry.registerType("CelNamespace", CelNamespace);
  registry.registerConstant("cel", "CelNamespace", celNamespace);
  function bindTypeCheck(checker, m, ctx) {
    m.bindCtx = ctx.forkWithVariable(m.var, checker.check(m.val, ctx));
    const type = checker.check(m.exp, m.bindCtx);
    if (m.val.maybeAsync || m.exp.maybeAsync) return type;
    m.ast.setMeta("async", false);
    m.evaluate = bindEvaluateSync;
    return type;
  }
  function bindOptionalEvaluate(ev, exp, bindCtx, ctx, boundValue) {
    const res = ev.eval(exp, ctx = bindCtx.reuse(ctx).setIterValue(boundValue, ev));
    if (res instanceof Promise && ctx === bindCtx) ctx.async = true;
    return res;
  }
  function bindEvaluate(ev, { val, exp, bindCtx }, ctx) {
    const v = ev.eval(val, ctx);
    if (v instanceof Promise) return v.then((_v) => bindOptionalEvaluate(ev, exp, bindCtx, ctx, _v));
    return bindOptionalEvaluate(ev, exp, bindCtx, ctx, v);
  }
  function bindEvaluateSync(ev, { val, exp, bindCtx }, ctx) {
    return ev.eval(exp, bindCtx.reuse(ctx).setIterValue(ev.eval(val, ctx), ev));
  }
  functionOverload("CelNamespace.bind(ast, dyn, ast): dyn", ({ ast, args }) => {
    return {
      ast,
      var: assertIdentifier(args[0], "invalid variable argument"),
      val: args[1],
      exp: args[2],
      bindCtx: void 0,
      typeCheck: bindTypeCheck,
      evaluate: bindEvaluate
    };
  });
}

// node_modules/@marcbachmann/cel-js/lib/overloads.js
function registerOverloads(registry) {
  const unaryOverload = (op, t, h2, ret) => registry.unaryOverload(op, t, h2, ret, false);
  const binaryOverload = (l, op, r, h2, ret) => registry.binaryOverload(l, op, r, h2, ret, false);
  function verifyInteger(v, ast) {
    if (v <= MAX_INT && v >= MIN_INT) return v;
    throw evaluationError("numeric_overflow", `integer overflow: ${v}`, ast);
  }
  function throwDivisionByZero(ast) {
    throw evaluationError("division_by_zero", "division by zero", ast);
  }
  function throwModuloByZero(ast) {
    throw evaluationError("modulo_by_zero", "modulo by zero", ast);
  }
  unaryOverload("!", "bool", (a) => !a);
  unaryOverload("-", "int", (a) => -a);
  binaryOverload("dyn<int>", `==`, `double`, (a, b) => a == b);
  binaryOverload("dyn<int>", `==`, `uint`, (a, b) => a == b.valueOf());
  binaryOverload("int", "*", "int", (a, b, ast) => verifyInteger(a * b, ast));
  binaryOverload("int", "+", "int", (a, b, ast) => verifyInteger(a + b, ast));
  binaryOverload("int", "-", "int", (a, b, ast) => verifyInteger(a - b, ast));
  binaryOverload("int", "/", "int", (a, b, ast) => {
    if (b === MIN_UINT) return throwDivisionByZero(ast);
    return a / b;
  });
  binaryOverload("int", "%", "int", (a, b, ast) => {
    if (b === MIN_UINT) return throwModuloByZero(ast);
    return a % b;
  });
  unaryOverload("-", "double", (a) => -a);
  binaryOverload("double", "*", "double", (a, b) => a * b);
  binaryOverload("double", "+", "double", (a, b) => a + b);
  binaryOverload("double", "-", "double", (a, b) => a - b);
  binaryOverload("double", "/", "double", (a, b) => a / b);
  binaryOverload("string", "+", "string", (a, b) => a + b);
  binaryOverload("list<V>", "+", "list<V>", (a, b) => [...a, ...b]);
  binaryOverload("bytes", "+", "bytes", (a, b) => {
    if (!a.length) return b;
    if (!b.length) return a;
    const result = new Uint8Array(a.length + b.length);
    result.set(a, 0);
    result.set(b, a.length);
    return result;
  });
  const GPD = "google.protobuf.Duration";
  binaryOverload(GPD, "+", GPD, (a, b) => a.addDuration(b));
  binaryOverload(GPD, "-", GPD, (a, b) => a.subtractDuration(b));
  binaryOverload(GPD, "==", GPD, (a, b) => a.seconds === b.seconds && a.nanos === b.nanos);
  const GPT = "google.protobuf.Timestamp";
  binaryOverload(GPT, "==", GPT, (a, b) => a.getTime() === b.getTime());
  binaryOverload(GPT, "-", GPT, (a, b) => Duration.fromMilliseconds(a.getTime() - b.getTime()), GPD);
  binaryOverload(GPT, "-", GPD, (a, b) => b.subtractTimestamp(a));
  binaryOverload(GPT, "+", GPD, (a, b) => b.extendTimestamp(a));
  binaryOverload(GPD, "+", GPT, (a, b) => a.extendTimestamp(b));
  function listIncludes(value, list, ast, ev) {
    if (list instanceof Set && list.has(value)) return true;
    for (const v of list) if (isEqual(value, v, ast, ev)) return true;
    return false;
  }
  function mapIncludes(a, b) {
    if (b instanceof Map) return b.get(a) !== void 0;
    return hasOwn2(b, a) ? b[a] !== void 0 : false;
  }
  function listMembership(value, list, ast, ev) {
    return listIncludes(value, list, ast, ev);
  }
  binaryOverload("V", "in", "list<V>", listMembership);
  binaryOverload("K", "in", "map<K, V>", mapIncludes);
  for (const t of ["type", "null", "bool", "string", "int", "double"]) {
    binaryOverload(t, "==", t, (a, b) => a === b);
  }
  binaryOverload("bytes", `==`, "bytes", (a, b) => {
    if (a === b) return true;
    let i = a.length;
    if (i !== b.length) return false;
    while (i--) if (a[i] !== b[i]) return false;
    return true;
  });
  binaryOverload("list<V>", `==`, "list<V>", (a, b, ast, ev) => {
    if (a === b) return true;
    if (isArray2(a) && isArray2(b)) {
      const length = a.length;
      if (length !== b.length) return false;
      for (let i = 0; i < length; i++) {
        if (!isEqual(a[i], b[i], ast, ev)) return false;
      }
      return true;
    }
    if (a instanceof Set && b instanceof Set) {
      if (a.size !== b.size) return false;
      for (const value of a) if (!b.has(value)) return false;
      return true;
    }
    const arr = a instanceof Set ? b : a;
    const set = a instanceof Set ? a : b;
    if (!isArray2(arr)) return false;
    if (arr.length !== set?.size) return false;
    for (let i = 0; i < arr.length; i++) if (!set.has(arr[i])) return false;
    return true;
  });
  binaryOverload("map<K, V>", `==`, "map<K, V>", (a, b, ast, ev) => {
    if (a === b) return true;
    if (a instanceof Map && b instanceof Map) {
      if (a.size !== b.size) return false;
      for (const [key, value] of a)
        if (!(b.has(key) && isEqual(value, b.get(key), ast, ev))) return false;
      return true;
    }
    if (a instanceof Map || b instanceof Map) {
      const obj = a instanceof Map ? b : a;
      const map = a instanceof Map ? a : b;
      const keysObj = objKeys(obj);
      if (map.size !== keysObj.length) return false;
      for (const [key, value] of map) {
        if (!(key in obj && isEqual(value, obj[key], ast, ev))) return false;
      }
      return true;
    }
    const keysA = objKeys(a);
    const keysB = objKeys(b);
    if (keysA.length !== keysB.length) return false;
    for (let i = 0; i < keysA.length; i++) {
      const key = keysA[i];
      if (!(key in b && isEqual(a[key], b[key], ast, ev))) return false;
    }
    return true;
  });
  binaryOverload("uint", "==", "uint", (a, b) => a.valueOf() === b.valueOf());
  binaryOverload("dyn<uint>", `==`, `double`, (a, b) => a.valueOf() == b);
  binaryOverload("uint", "+", "uint", (a, b) => new UnsignedInt(a.valueOf() + b.valueOf()));
  binaryOverload("uint", "-", "uint", (a, b) => new UnsignedInt(a.valueOf() - b.valueOf()));
  binaryOverload("uint", "*", "uint", (a, b) => new UnsignedInt(a.valueOf() * b.valueOf()));
  binaryOverload("uint", "/", "uint", (a, b, ast) => {
    if (b.valueOf() === MIN_UINT) return throwDivisionByZero(ast);
    return new UnsignedInt(a.valueOf() / b.valueOf());
  });
  binaryOverload("uint", "%", "uint", (a, b, ast) => {
    if (b.valueOf() === MIN_UINT) return throwModuloByZero(ast);
    return new UnsignedInt(a.valueOf() % b.valueOf());
  });
  for (const [left, right] of [
    ["bool", "bool"],
    ["int", "int"],
    ["uint", "uint"],
    ["double", "double"],
    ["string", "string"],
    ["google.protobuf.Timestamp", "google.protobuf.Timestamp"],
    ["google.protobuf.Duration", "google.protobuf.Duration"],
    ["int", "uint"],
    ["int", "double"],
    ["double", "int"],
    ["double", "uint"],
    ["uint", "int"],
    ["uint", "double"]
  ]) {
    binaryOverload(left, "<", right, (a, b) => a < b);
    binaryOverload(left, "<=", right, (a, b) => a <= b);
    binaryOverload(left, ">", right, (a, b) => a > b);
    binaryOverload(left, ">=", right, (a, b) => a >= b);
  }
}
function isEqual(a, b, ast, ev) {
  if (a === b) return true;
  switch (typeof a) {
    case "undefined":
    case "string":
    case "boolean":
      return false;
    case "bigint":
      if (typeof b === "number") return a == b;
      return false;
    case "number":
      if (typeof b === "bigint") return a == b;
      return false;
    case "object":
      if (typeof b !== "object") return false;
      const leftType = ev.debugType(a);
      const rightType = ev.debugType(b);
      if (leftType !== rightType) return false;
      const overload = ev.registry.findBinaryOverload("==", leftType, rightType);
      if (!overload) return false;
      return overload.handler(a, b, ast, ev);
  }
  throw evaluationError("invalid_comparison_type", `Cannot compare values of type ${typeof a}`, ast);
}

// node_modules/@marcbachmann/cel-js/lib/type-checker.js
var toDynTypeBinding = (/* @__PURE__ */ new Map()).set("A", "dyn").set("T", "dyn").set("K", "dyn").set("V", "dyn");
var TypeChecker = class extends Base {
  constructor(opts, isEvaluating) {
    super(opts);
    this.createError = isEvaluating ? evaluationError : typeError;
  }
  /**
   * Check an expression and return its inferred type
   * @param {Array|any} ast - The AST node to check
   * @returns {Object} The inferred type declaration
   * @throws {TypeError} If type checking fails
   */
  check(ast, ctx) {
    try {
      return ast.checkedType ??= ast.check(this, ast, ctx);
    } catch (error) {
      throw attachErrorAst(error, ast);
    }
  }
  checkAccessOnType(ast, ctx, leftType, allowMissingField = false) {
    if (leftType === this.dynType) return leftType;
    const indexTypeName = (ast.op === "[]" || ast.op === "[?]" ? this.check(ast.args[1], ctx) : this.stringType).type;
    if (leftType.kind === "list") {
      if (indexTypeName === "int" || indexTypeName === "dyn") return leftType.valueType;
      throw this.createError("invalid_index_type", `List index must be int, got '${indexTypeName}'`, ast);
    }
    if (leftType.kind === "map") return leftType.valueType;
    const customType = this.objectTypes.get(leftType.name);
    if (customType) {
      if (!(indexTypeName === "string" || indexTypeName === "dyn")) {
        throw this.createError(
          "invalid_index_type",
          `Cannot index type '${leftType.name}' with type '${indexTypeName}'`,
          ast
        );
      }
      if (customType.fields) {
        let keyName;
        if (ast.op === "." || ast.op === ".?") keyName = ast.args[1];
        else if (ast.args[1].op === "value") keyName = ast.args[1].args;
        if (typeof keyName === "string") {
          const fieldType = customType.fields[keyName];
          if (fieldType) return fieldType;
          if (allowMissingField) return this.dynType;
          throw this.createError("no_such_key", `No such key: ${keyName}`, ast);
        }
      }
      return this.dynType;
    }
    throw this.createError("cannot_index_type", `Cannot index type '${this.formatType(leftType)}'`, ast);
  }
  formatType(type) {
    if (!type.hasPlaceholderType) return type.name;
    return type.templated(this.registry, toDynTypeBinding).name;
  }
  formatTypeList(types) {
    return types.map((t) => this.formatType(t)).join(", ");
  }
};

// node_modules/@marcbachmann/cel-js/lib/parser.js
var TOKEN = {
  EOF: 0,
  NUMBER: 1,
  STRING: 2,
  BOOLEAN: 3,
  NULL: 4,
  IDENTIFIER: 5,
  PLUS: 6,
  MINUS: 7,
  MULTIPLY: 8,
  DIVIDE: 9,
  MODULO: 10,
  EQ: 11,
  NE: 12,
  LT: 13,
  LE: 14,
  GT: 15,
  GE: 16,
  AND: 17,
  OR: 18,
  NOT: 19,
  IN: 20,
  LPAREN: 21,
  RPAREN: 22,
  LBRACKET: 23,
  RBRACKET: 24,
  LBRACE: 25,
  RBRACE: 26,
  DOT: 27,
  COMMA: 28,
  COLON: 29,
  QUESTION: 30,
  BYTES: 31
};
var OP_FOR_TOKEN = {
  [TOKEN.EQ]: OPERATORS["=="],
  [TOKEN.PLUS]: OPERATORS["+"],
  [TOKEN.MINUS]: OPERATORS["-"],
  [TOKEN.MULTIPLY]: OPERATORS["*"],
  [TOKEN.DIVIDE]: OPERATORS["/"],
  [TOKEN.MODULO]: OPERATORS["%"],
  [TOKEN.LE]: OPERATORS["<="],
  [TOKEN.LT]: OPERATORS["<"],
  [TOKEN.GE]: OPERATORS[">="],
  [TOKEN.GT]: OPERATORS[">"],
  [TOKEN.NE]: OPERATORS["!="],
  [TOKEN.IN]: OPERATORS["in"]
};
var TOKEN_BY_NUMBER = {};
for (const key in TOKEN) TOKEN_BY_NUMBER[TOKEN[key]] = key;
var HEX_CODES = new Uint8Array(128);
for (const ch of "0123456789abcdefABCDEF") HEX_CODES[ch.charCodeAt(0)] = 1;
var ESCAPE_ERRORS = {
  bytes_unicode_escape: (e) => `\\${e} not allowed in bytes literals`,
  invalid_unicode_escape: (e) => `Invalid Unicode escape: \\${e}`,
  invalid_unicode_surrogate: (e) => `Invalid Unicode surrogate: \\${e}`,
  invalid_hex_escape: (e) => `Invalid hex escape: \\${e}`,
  invalid_octal_escape: () => "Octal escape must be 3 digits",
  octal_escape_out_of_range: (e) => `Octal escape out of range: \\${e}`,
  invalid_escape_sequence: (e) => `Invalid escape sequence: \\${e}`
};
var STRING_ESCAPES = {
  "\\": "\\",
  "?": "?",
  '"': '"',
  "'": "'",
  "`": "`",
  a: "\x07",
  b: "\b",
  f: "\f",
  n: "\n",
  r: "\r",
  t: "	",
  v: "\v"
};
var ASTNode = class _ASTNode {
  #meta;
  #input;
  constructor(input, pos, start, end, op, args) {
    this.#meta = { check: op.check, evaluate: op.evaluate };
    this.#input = input;
    this.op = op.name;
    this.args = args;
    this.pos = pos;
    this.start = start;
    this.end = end;
  }
  clone(op, args) {
    return new _ASTNode(this.#input, this.pos, this.start, this.end, op, args);
  }
  get meta() {
    return this.#meta;
  }
  get input() {
    return this.#input;
  }
  #computeIsAsync() {
    const ast = this.#meta.alternate ?? this;
    switch (ast.op) {
      case "value":
      case "id":
      case "accuValue":
      case "accuInc":
        return false;
      case "accuPush":
        return ast.args.maybeAsync;
      case "!_":
      case "-_":
        if (ast.candidates?.async !== false) return true;
        return ast.args.maybeAsync;
      case "!=":
      case "==":
      case "in":
      case "+":
      case "-":
      case "*":
      case "/":
      case "%":
      case "<":
      case "<=":
      case ">":
      case ">=":
        if (ast.candidates?.async !== false) return true;
        return ast.args.some((a) => a.maybeAsync);
      case "call":
      case "rcall":
        if (ast.candidates?.async !== false) return true;
        return (ast.receiverWithArgs || ast.args[1]).some((a) => a.maybeAsync);
      case "comprehension":
        return ast.args.iterable.maybeAsync || ast.args.step.maybeAsync;
      case ".":
      case ".?":
        return ast.args[0].maybeAsync;
      case "?:":
      case "list":
      case "[]":
      case "[?]":
        return ast.args.some((a) => a.maybeAsync);
      case "||":
      case "&&":
        return ast.args.some((a) => a.maybeAsync);
      case "map":
        return ast.args.some((a) => a[0].maybeAsync || a[1].maybeAsync);
      default:
        return true;
    }
  }
  /**
   * Check whether we can optimize away async calling
   * If no ast members includes a function, we can optimize the call
   * for which we want to return true here.
   * @returns {boolean}
   */
  get maybeAsync() {
    return this.#meta.async ??= this.#computeIsAsync();
  }
  check(chk, ast, ctx) {
    const meta = this.#meta;
    if (meta.alternate) return chk.check(meta.alternate, ctx);
    else if (meta.macro) return meta.macro.typeCheck(chk, meta.macro, ctx);
    return meta.check(chk, ast, ctx);
  }
  evaluate(ev, ast, ctx) {
    const meta = this.#meta;
    if (meta.alternate) this.evaluate = this.#evaluateAlternate;
    else if (meta.macro) this.evaluate = this.#evaluateMacro;
    else this.evaluate = meta.evaluate;
    return this.evaluate(ev, ast, ctx);
  }
  #evaluateAlternate(ev, ast, ctx) {
    return (ast = this.#meta.alternate).evaluate(ev, ast, ctx);
  }
  #evaluateMacro(ev, ast, ctx) {
    return (ast = this.#meta.macro).evaluate(ev, ast, ctx);
  }
  setMeta(key, value) {
    return this.#meta[key] = value, this;
  }
  get range() {
    return { start: this.start, end: this.end };
  }
  toOldStructure() {
    const args = Array.isArray(this.args) ? this.args : [this.args];
    return [this.op, ...args.map((a) => a instanceof _ASTNode ? a.toOldStructure() : a)];
  }
};
var Lexer = class {
  input;
  pos;
  length;
  tokenPos;
  tokenType;
  tokenValue;
  reset(input) {
    this.pos = 0;
    this.input = input;
    this.length = input.length;
    return input;
  }
  token(pos, type, value) {
    this.tokenPos = pos;
    this.tokenType = type;
    this.tokenValue = value;
    return this;
  }
  // Read next token
  nextToken() {
    while (true) {
      const { pos, input, length } = this;
      if (pos >= length) return this.token(pos, TOKEN.EOF);
      const ch = input[pos];
      switch (ch) {
        // Whitespaces
        case " ":
        case "	":
        case "\n":
        case "\r":
          this.pos++;
          continue;
        // Operators
        case "=":
          if (input[pos + 1] !== "=") break;
          return this.token((this.pos += 2) - 2, TOKEN.EQ);
        case "&":
          if (input[pos + 1] !== "&") break;
          return this.token((this.pos += 2) - 2, TOKEN.AND);
        case "|":
          if (input[pos + 1] !== "|") break;
          return this.token((this.pos += 2) - 2, TOKEN.OR);
        case "+":
          return this.token(this.pos++, TOKEN.PLUS);
        case "-":
          return this.token(this.pos++, TOKEN.MINUS);
        case "*":
          return this.token(this.pos++, TOKEN.MULTIPLY);
        case "/":
          if (input[pos + 1] === "/") {
            while (this.pos < length && this.input[this.pos] !== "\n") this.pos++;
            continue;
          }
          return this.token(this.pos++, TOKEN.DIVIDE);
        case "%":
          return this.token(this.pos++, TOKEN.MODULO);
        case "<":
          if (input[pos + 1] === "=") return this.token((this.pos += 2) - 2, TOKEN.LE);
          return this.token(this.pos++, TOKEN.LT);
        case ">":
          if (input[pos + 1] === "=") return this.token((this.pos += 2) - 2, TOKEN.GE);
          return this.token(this.pos++, TOKEN.GT);
        case "!":
          if (input[pos + 1] === "=") return this.token((this.pos += 2) - 2, TOKEN.NE);
          return this.token(this.pos++, TOKEN.NOT);
        case "(":
          return this.token(this.pos++, TOKEN.LPAREN);
        case ")":
          return this.token(this.pos++, TOKEN.RPAREN);
        case "[":
          return this.token(this.pos++, TOKEN.LBRACKET);
        case "]":
          return this.token(this.pos++, TOKEN.RBRACKET);
        case "{":
          return this.token(this.pos++, TOKEN.LBRACE);
        case "}":
          return this.token(this.pos++, TOKEN.RBRACE);
        case ".":
          return this.token(this.pos++, TOKEN.DOT);
        case ",":
          return this.token(this.pos++, TOKEN.COMMA);
        case ":":
          return this.token(this.pos++, TOKEN.COLON);
        case "?":
          return this.token(this.pos++, TOKEN.QUESTION);
        case `"`:
        case `'`:
          return this.readString(ch);
        // Check for string prefixes (b, B, r, R followed by quote)
        case "b":
        case "B":
        case "r":
        case "R": {
          const next = input[pos + 1];
          if (next === '"' || next === "'") return ++this.pos && this.readString(next, ch);
          return this.readIdentifier();
        }
        default: {
          const code = ch.charCodeAt(0);
          if (code <= 57 && code >= 48) return this.readNumber();
          if (this._isIdentifierCharCode(code)) return this.readIdentifier();
        }
      }
      throw parseError("unexpected_character", `Unexpected character: ${ch}`, {
        pos,
        start: pos,
        end: pos + 1,
        input
      });
    }
  }
  // Characters: 0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_
  _isIdentifierCharCode(c) {
    if (c < 48 || c > 122) return false;
    return c >= 97 || c >= 65 && c <= 90 || c <= 57 || c === 95;
  }
  _parseAsDouble(start, end) {
    const value = Number(this.input.substring(start, end));
    if (Number.isFinite(value)) return this.token(start, TOKEN.NUMBER, value);
    throw parseError("invalid_number", `Invalid number: ${value}`, {
      pos: start,
      start,
      end,
      input: this.input
    });
  }
  _parseAsBigInt(start, end, isHex, unsigned) {
    const string = this.input.substring(start, end);
    if (unsigned === "u" || unsigned === "U") {
      this.pos++;
      try {
        return this.token(start, TOKEN.NUMBER, new UnsignedInt(string));
      } catch (_err) {
      }
    } else {
      try {
        return this.token(start, TOKEN.NUMBER, BigInt(string));
      } catch (_err) {
      }
    }
    throw parseError(
      isHex ? "invalid_hex_integer" : "invalid_integer",
      isHex ? `Invalid hex integer: ${string}` : `Invalid integer: ${string}`,
      { pos: start, start, end: this.pos, input: this.input }
    );
  }
  _readDigits(input, length, pos, code) {
    while (pos < length && (code = input.charCodeAt(pos)) && !(code > 57 || code < 48)) pos++;
    return pos;
  }
  _readExponent(input, length, pos) {
    let ch = pos < length && input[pos];
    if (ch === "e" || ch === "E") {
      ch = ++pos < length && input[pos];
      if (ch === "-" || ch === "+") pos++;
      const start = pos;
      pos = this._readDigits(input, length, pos);
      if (start === pos)
        throw parseError("invalid_exponent", "Invalid exponent", {
          pos,
          start: pos,
          end: Math.min(pos + 1, input.length),
          input
        });
    }
    return pos;
  }
  readNumber() {
    const { input, length, pos: start } = this;
    let pos = start;
    if (input[pos] === "0" && (input[pos + 1] === "x" || input[pos + 1] === "X")) {
      pos += 2;
      while (pos < length && HEX_CODES[input[pos].charCodeAt(0)]) pos++;
      return this._parseAsBigInt(start, this.pos = pos, true, input[pos]);
    }
    pos = this._readDigits(input, length, pos);
    if (pos + 1 < length) {
      let isDouble = false;
      let afterpos = input[pos] === "." ? this._readDigits(input, length, pos + 1) : pos + 1;
      if (afterpos !== pos + 1) (isDouble = true) && (pos = afterpos);
      afterpos = this._readExponent(input, length, pos);
      if (afterpos !== pos) (isDouble = true) && (pos = afterpos);
      if (isDouble) return this._parseAsDouble(start, this.pos = pos);
    }
    return this._parseAsBigInt(start, this.pos = pos, false, input[pos]);
  }
  readString(del, prefix) {
    const { input: i, pos: s } = this;
    if (i[s + 1] === del && i[s + 2] === del) return this.readTripleQuotedString(del, prefix);
    return this.readSingleQuotedString(del, prefix);
  }
  _closeQuotedString(rawStart, rawValue, prefix, pos) {
    switch (prefix) {
      case "b":
      case "B": {
        const processed = this.processEscapes(rawStart, rawValue, true);
        const bytes = new Uint8Array(processed.length);
        for (let i = 0; i < processed.length; i++) bytes[i] = processed.charCodeAt(i) & 255;
        return this.token(pos - 1, TOKEN.BYTES, bytes);
      }
      case "r":
      case "R": {
        return this.token(pos - 1, TOKEN.STRING, rawValue);
      }
      default: {
        const value = this.processEscapes(rawStart, rawValue, false);
        return this.token(pos, TOKEN.STRING, value);
      }
    }
  }
  readSingleQuotedString(delimiter, prefix) {
    const { input, length, pos: start } = this;
    let ch;
    let pos = this.pos + 1;
    while (pos < length && (ch = input[pos])) {
      switch (ch) {
        case delimiter:
          const rawStart = start + 1;
          const rawValue = input.slice(rawStart, pos);
          this.pos = ++pos;
          return this._closeQuotedString(rawStart, rawValue, prefix, start);
        case "\n":
        case "\r":
          throw parseError("newline_in_string", "Newlines not allowed in single-quoted strings", {
            pos,
            start: pos,
            end: pos + 1,
            input
          });
        case "\\":
          pos++;
      }
      pos++;
    }
    throw parseError("unterminated_string", "Unterminated string", {
      pos: start,
      start,
      end: input.length,
      input
    });
  }
  readTripleQuotedString(delimiter, prefix) {
    const { input, length, pos: start } = this;
    let ch;
    let pos = this.pos + 3;
    while (pos < length && (ch = input[pos])) {
      switch (ch) {
        case delimiter:
          if (input[pos + 1] === delimiter && input[pos + 2] === delimiter) {
            const rawStart = start + 3;
            const rawValue = input.slice(rawStart, pos);
            this.pos = pos + 3;
            return this._closeQuotedString(rawStart, rawValue, prefix, start);
          }
          break;
        case "\\":
          pos++;
      }
      pos++;
    }
    throw parseError("unterminated_triple_quoted_string", "Unterminated triple-quoted string", {
      pos: start,
      start,
      end: input.length,
      input
    });
  }
  #escapeErr(code, offset, len, i, chars, extra) {
    const start = offset + i;
    return parseError(code, ESCAPE_ERRORS[code](extra), {
      input: this.input,
      pos: start,
      start,
      end: Math.min(start + chars, offset + len)
    });
  }
  processEscapes(offset, str, isBytes) {
    if (!str.includes("\\")) return str;
    const len = str.length;
    let result = "";
    let i = 0;
    while (i < len) {
      if (str[i] !== "\\" || i + 1 >= len) {
        result += str[i++];
        continue;
      }
      const next = str[i + 1];
      if (STRING_ESCAPES[next]) {
        result += STRING_ESCAPES[next];
        i += 2;
      } else if (next === "u" || next === "U") {
        if (isBytes) throw this.#escapeErr("bytes_unicode_escape", offset, len, i, 2, next);
        const hexLen = next === "u" ? 4 : 8;
        const hex = str.substring(i + 2, i + 2 + hexLen);
        const c = Number.parseInt(hex, 16);
        if (hex.length !== hexLen || !/^[0-9a-fA-F]+$/.test(hex) || c > 1114111)
          throw this.#escapeErr("invalid_unicode_escape", offset, len, i, 2 + hexLen, next + hex);
        if (c >= 55296 && c <= 57343)
          throw this.#escapeErr("invalid_unicode_surrogate", offset, len, i, 2 + hexLen, next + hex);
        result += String.fromCodePoint(c);
        i += 2 + hexLen;
      } else if (next === "x" || next === "X") {
        const h2 = str.substring(i + 2, i + 4);
        if (!/^[0-9a-fA-F]{2}$/.test(h2))
          throw this.#escapeErr("invalid_hex_escape", offset, len, i, 4, next + h2);
        result += String.fromCharCode(Number.parseInt(h2, 16));
        i += 4;
      } else if (next >= "0" && next <= "7") {
        const o = str.substring(i + 1, i + 4);
        if (!/^[0-7]{3}$/.test(o)) throw this.#escapeErr("invalid_octal_escape", offset, len, i, 4);
        const value = Number.parseInt(o, 8);
        if (value > 255) throw this.#escapeErr("octal_escape_out_of_range", offset, len, i, 4, o);
        result += String.fromCharCode(value);
        i += 4;
      } else {
        throw this.#escapeErr("invalid_escape_sequence", offset, len, i, 2, next);
      }
    }
    return result;
  }
  readIdentifier() {
    const { pos, input, length } = this;
    let p = pos;
    while (p < length && this._isIdentifierCharCode(input[p].charCodeAt(0))) p++;
    const value = input.substring(pos, this.pos = p);
    switch (value) {
      case "true":
        return this.token(pos, TOKEN.BOOLEAN, true);
      case "false":
        return this.token(pos, TOKEN.BOOLEAN, false);
      case "null":
        return this.token(pos, TOKEN.NULL, null);
      case "in":
        return this.token(pos, TOKEN.IN);
      default:
        return this.token(pos, TOKEN.IDENTIFIER, value);
    }
  }
};
var globalLexer = new Lexer();
var Parser = class {
  lexer = globalLexer;
  input = null;
  maxDepthRemaining = null;
  astNodesRemaining = null;
  type = null;
  pos = null;
  constructor(limits, registry) {
    this.limits = limits;
    this.registry = registry;
  }
  #limitExceeded(limitKey, pos = this.pos) {
    throw parseError("limit_exceeded", `Exceeded ${limitKey} (${this.limits[limitKey]})`, {
      pos,
      start: pos,
      end: pos,
      input: this.input
    });
  }
  #node(start, end, op, args, pos = start) {
    const node = new ASTNode(this.input, pos, start, end, op, args);
    if (!this.astNodesRemaining--) this.#limitExceeded("maxAstNodes", pos);
    return node;
  }
  #infixNode(op, left, right) {
    return this.#node(left.start, right.end, op, [left, right]);
  }
  #ternaryNode(expression, consequent, alternate) {
    return this.#node(expression.start, alternate.end, OPERATORS.ternary, [
      expression,
      consequent,
      alternate
    ]);
  }
  #unaryNode(pos, op, arg) {
    return this.#node(pos, arg.end, op, arg);
  }
  #accessNode(op, left, right, end, pos = left.start) {
    return this.#node(left.start, end, op, [left, right], pos);
  }
  #advanceToken(returnValue = this.pos) {
    const l = this.lexer.nextToken();
    this.pos = l.tokenPos;
    this.type = l.tokenType;
    return returnValue;
  }
  // The value of the current token is accessed less regularly,
  // so we use a getter to reduce assignment overhead
  get value() {
    return this.lexer.tokenValue;
  }
  consume(expectedType) {
    if (this.type === expectedType) return this.#advanceToken();
    throw parseError(
      "expected_token",
      `Expected ${TOKEN_BY_NUMBER[expectedType]}, got ${TOKEN_BY_NUMBER[this.type]}`,
      { pos: this.pos, start: this.pos, end: this.lexer.pos, input: this.input }
    );
  }
  match(type) {
    return this.type === type;
  }
  // Parse entry point
  parse(input) {
    if (typeof input !== "string") {
      throw parseError("expression_must_be_string", "Expression must be a string");
    }
    this.input = this.lexer.reset(input);
    this.#advanceToken();
    this.maxDepthRemaining = this.limits.maxDepth;
    this.astNodesRemaining = this.limits.maxAstNodes;
    const result = this.parseExpression();
    if (this.match(TOKEN.EOF)) return result;
    throw parseError(
      "unexpected_character",
      `Unexpected character: '${this.input[this.lexer.pos - 1]}'`,
      {
        pos: this.pos,
        start: this.pos,
        end: this.lexer.pos,
        input: this.input
      }
    );
  }
  #expandMacro(start, end, op, args) {
    const methodName = args[0];
    const receiver = op === OPERATORS.rcall ? args[1] : null;
    const fnArgs = op === OPERATORS.rcall ? args[2] : args[1];
    const decl = this.registry.findMacro(methodName, !!receiver, fnArgs.length);
    const ast = this.#node(start, end, op, args);
    if (!decl) return ast;
    const macro = decl.handler({ ast, args: fnArgs, receiver, methodName, parser: this });
    if (macro.callAst) return ast.setMeta("alternate", macro.callAst);
    return ast.setMeta("macro", macro).setMeta("async", isAsync(macro.evaluate, macro.async));
  }
  // Expression ::= LogicalOr ('?' Expression ':' Expression)?
  parseExpression() {
    if (!this.maxDepthRemaining--) this.#limitExceeded("maxDepth");
    const expr = this.parseLogicalOr();
    if (!this.match(TOKEN.QUESTION)) return ++this.maxDepthRemaining && expr;
    this.#advanceToken();
    const consequent = this.parseExpression();
    this.consume(TOKEN.COLON);
    const alternate = this.parseExpression();
    this.maxDepthRemaining++;
    return this.#ternaryNode(expr, consequent, alternate);
  }
  // LogicalOr ::= LogicalAnd ('||' LogicalAnd)*
  parseLogicalOr() {
    let expr = this.parseLogicalAnd();
    while (this.match(TOKEN.OR)) {
      this.#advanceToken();
      expr = this.#infixNode(OPERATORS["||"], expr, this.parseLogicalAnd());
    }
    return expr;
  }
  // LogicalAnd ::= Equality ('&&' Equality)*
  parseLogicalAnd() {
    let expr = this.parseEquality();
    while (this.match(TOKEN.AND)) {
      this.#advanceToken();
      expr = this.#infixNode(OPERATORS["&&"], expr, this.parseEquality());
    }
    return expr;
  }
  // Equality ::= Relational (('==' | '!=') Relational)*
  parseEquality() {
    let expr = this.parseRelational();
    while (this.match(TOKEN.EQ) || this.match(TOKEN.NE)) {
      const op = OP_FOR_TOKEN[this.type];
      this.#advanceToken();
      expr = this.#infixNode(op, expr, this.parseRelational());
    }
    return expr;
  }
  // Relational ::= Additive (('<' | '<=' | '>' | '>=' | 'in') Additive)*
  parseRelational() {
    let expr = this.parseAdditive();
    while (this.match(TOKEN.LT) || this.match(TOKEN.LE) || this.match(TOKEN.GT) || this.match(TOKEN.GE) || this.match(TOKEN.IN)) {
      const op = OP_FOR_TOKEN[this.type];
      this.#advanceToken();
      expr = this.#infixNode(op, expr, this.parseAdditive());
    }
    return expr;
  }
  // Additive ::= Multiplicative (('+' | '-') Multiplicative)*
  parseAdditive() {
    let expr = this.parseMultiplicative();
    while (this.match(TOKEN.PLUS) || this.match(TOKEN.MINUS)) {
      const op = OP_FOR_TOKEN[this.type];
      this.#advanceToken();
      expr = this.#infixNode(op, expr, this.parseMultiplicative());
    }
    return expr;
  }
  // Multiplicative ::= Unary (('*' | '/' | '%') Unary)*
  parseMultiplicative() {
    let expr = this.parseUnary();
    while (this.match(TOKEN.MULTIPLY) || this.match(TOKEN.DIVIDE) || this.match(TOKEN.MODULO)) {
      const op = OP_FOR_TOKEN[this.type];
      this.#advanceToken();
      expr = this.#infixNode(op, expr, this.parseUnary());
    }
    return expr;
  }
  // Unary ::= ('!' | '-')* Postfix
  parseUnary() {
    if (this.type === TOKEN.NOT) {
      return this.#unaryNode(this.#advanceToken(), OPERATORS.unaryNot, this.parseUnary());
    }
    if (this.type === TOKEN.MINUS) {
      return this.#unaryNode(this.#advanceToken(), OPERATORS.unaryMinus, this.parseUnary());
    }
    return this.parsePostfix();
  }
  // Postfix ::= Primary (('.' IDENTIFIER ('(' ArgumentList ')')? | '[' Expression ']'))*
  parsePostfix() {
    let expr = this.parsePrimary();
    const depth = this.maxDepthRemaining;
    while (true) {
      if (this.match(TOKEN.DOT)) {
        const dot = this.#advanceToken();
        if (!this.maxDepthRemaining--) this.#limitExceeded("maxDepth", dot);
        const op = this.match(TOKEN.QUESTION) && this.registry.enableOptionalTypes && this.#advanceToken() ? OPERATORS.optionalFieldAccess : OPERATORS.fieldAccess;
        const propertyValue = this.value;
        const start = this.pos;
        const end = this.lexer.pos;
        this.consume(TOKEN.IDENTIFIER);
        if (op === OPERATORS.fieldAccess && this.match(TOKEN.LPAREN) && this.#advanceToken()) {
          const args = this.parseArgumentList();
          const closeEnd = this.lexer.pos;
          this.consume(TOKEN.RPAREN);
          expr = this.#expandMacro(expr.start, closeEnd, OPERATORS.rcall, [propertyValue, expr, args]);
        } else {
          expr = this.#accessNode(op, expr, propertyValue, end, start);
        }
        continue;
      }
      if (this.match(TOKEN.LBRACKET)) {
        const bracket = this.#advanceToken();
        if (!this.maxDepthRemaining--) this.#limitExceeded("maxDepth", bracket);
        const op = this.match(TOKEN.QUESTION) && this.registry.enableOptionalTypes && this.#advanceToken() ? OPERATORS.optionalBracketAccess : OPERATORS.bracketAccess;
        const index = this.parseExpression();
        const closeEnd = this.lexer.pos;
        this.consume(TOKEN.RBRACKET);
        expr = this.#accessNode(op, expr, index, closeEnd);
        continue;
      }
      break;
    }
    this.maxDepthRemaining = depth;
    return expr;
  }
  // Primary ::= NUMBER | STRING | BOOLEAN | NULL | IDENTIFIER | '(' Expression ')' | Array | Object
  parsePrimary() {
    switch (this.type) {
      case TOKEN.NUMBER:
      case TOKEN.STRING:
      case TOKEN.BYTES:
      case TOKEN.BOOLEAN:
      case TOKEN.NULL:
        return this.#consumeLiteral();
      case TOKEN.IDENTIFIER:
        return this.#parseIdentifierPrimary();
      case TOKEN.LPAREN:
        return this.#parseParenthesizedExpression();
      case TOKEN.LBRACKET:
        return this.parseList();
      case TOKEN.LBRACE:
        return this.parseMap();
    }
    throw parseError("unexpected_token", `Unexpected token: ${TOKEN_BY_NUMBER[this.type]}`, {
      pos: this.pos,
      start: this.pos,
      end: this.lexer.pos,
      input: this.input
    });
  }
  #consumeLiteral() {
    return this.#advanceToken(this.#node(this.pos, this.lexer.pos, OPERATORS.value, this.value));
  }
  #parseIdentifierPrimary() {
    const value = this.value;
    const end = this.lexer.pos;
    const start = this.consume(TOKEN.IDENTIFIER);
    if (RESERVED.has(value)) {
      throw parseError("reserved_identifier", `Reserved identifier: ${value}`, {
        pos: start,
        start,
        end,
        input: this.input
      });
    }
    if (!this.match(TOKEN.LPAREN)) return this.#node(start, end, OPERATORS.id, value);
    this.#advanceToken();
    const args = this.parseArgumentList();
    const closeEnd = this.lexer.pos;
    this.consume(TOKEN.RPAREN);
    return this.#expandMacro(start, closeEnd, OPERATORS.call, [value, args]);
  }
  #parseParenthesizedExpression() {
    this.consume(TOKEN.LPAREN);
    const expr = this.parseExpression();
    this.consume(TOKEN.RPAREN);
    return expr;
  }
  parseList() {
    const start = this.consume(TOKEN.LBRACKET);
    const elements = [];
    let remainingElements = this.limits.maxListElements;
    if (!this.match(TOKEN.RBRACKET)) {
      elements.push(this.parseExpression());
      if (!remainingElements--) this.#limitExceeded("maxListElements", elements.at(-1).pos);
      while (this.match(TOKEN.COMMA)) {
        this.#advanceToken();
        if (this.match(TOKEN.RBRACKET)) break;
        elements.push(this.parseExpression());
        if (!remainingElements--) this.#limitExceeded("maxListElements", elements.at(-1).pos);
      }
    }
    const closeEnd = this.lexer.pos;
    this.consume(TOKEN.RBRACKET);
    return this.#node(start, closeEnd, OPERATORS.list, elements);
  }
  parseMap() {
    const start = this.consume(TOKEN.LBRACE);
    const props = [];
    let remainingEntries = this.limits.maxMapEntries;
    if (!this.match(TOKEN.RBRACE)) {
      props.push(this.parseProperty());
      if (!remainingEntries--) this.#limitExceeded("maxMapEntries", props.at(-1)[0].pos);
      while (this.match(TOKEN.COMMA)) {
        this.#advanceToken();
        if (this.match(TOKEN.RBRACE)) break;
        props.push(this.parseProperty());
        if (!remainingEntries--) this.#limitExceeded("maxMapEntries", props.at(-1)[0].pos);
      }
    }
    const closeEnd = this.lexer.pos;
    this.consume(TOKEN.RBRACE);
    return this.#node(start, closeEnd, OPERATORS.map, props);
  }
  parseProperty() {
    return [this.parseExpression(), (this.consume(TOKEN.COLON), this.parseExpression())];
  }
  parseArgumentList() {
    const args = [];
    let remainingArgs = this.limits.maxCallArguments;
    if (!this.match(TOKEN.RPAREN)) {
      args.push(this.parseExpression());
      if (!remainingArgs--) this.#limitExceeded("maxCallArguments", args.at(-1).pos);
      while (this.match(TOKEN.COMMA)) {
        this.#advanceToken();
        if (this.match(TOKEN.RPAREN)) break;
        args.push(this.parseExpression());
        if (!remainingArgs--) this.#limitExceeded("maxCallArguments", args.at(-1).pos);
      }
    }
    return args;
  }
};

// node_modules/@marcbachmann/cel-js/lib/options.js
var DEFAULT_LIMITS = objFreeze({
  maxAstNodes: 1e5,
  maxDepth: 250,
  maxListElements: 1e3,
  maxMapEntries: 1e3,
  maxCallArguments: 32
});
var LIMIT_KEYS = new Set(objKeys(DEFAULT_LIMITS));
function createLimits(overrides, base = DEFAULT_LIMITS) {
  const keys = overrides ? objKeys(overrides) : void 0;
  if (!keys?.length) return base;
  const merged = { ...base };
  for (const key of keys) {
    if (!LIMIT_KEYS.has(key)) throw new TypeError(`Unknown limits option: ${key}`);
    const value = overrides[key];
    if (typeof value !== "number") continue;
    merged[key] = value;
  }
  return objFreeze(merged);
}
var DEFAULT_OPTIONS = objFreeze({
  unlistedVariablesAreDyn: false,
  homogeneousAggregateLiterals: true,
  enableOptionalTypes: false,
  limits: DEFAULT_LIMITS
});
function bool(a, b, key) {
  const value = a?.[key] ?? b?.[key];
  if (typeof value !== "boolean") throw new TypeError(`Invalid option: ${key}`);
  return value;
}
function createOptions(opts, base = DEFAULT_OPTIONS) {
  if (!opts) return base;
  return objFreeze({
    unlistedVariablesAreDyn: bool(opts, base, "unlistedVariablesAreDyn"),
    homogeneousAggregateLiterals: bool(opts, base, "homogeneousAggregateLiterals"),
    enableOptionalTypes: bool(opts, base, "enableOptionalTypes"),
    limits: createLimits(opts.limits, base.limits)
  });
}

// node_modules/@marcbachmann/cel-js/lib/evaluator.js
var globalRegistry = createRegistry({ enableOptionalTypes: false });
registerFunctions(globalRegistry);
registerOverloads(globalRegistry);
registerMacros(globalRegistry);
var Environment = class _Environment {
  #registry;
  #evaluator;
  #typeChecker;
  #evalTypeChecker;
  #parser;
  constructor(opts, inherited) {
    this.opts = createOptions(opts, inherited?.opts);
    this.#registry = (inherited instanceof _Environment ? inherited.#registry : globalRegistry).clone(this.opts);
    const childOpts = { registry: this.#registry, opts: this.opts };
    this.#typeChecker = new TypeChecker(childOpts);
    this.#evalTypeChecker = new TypeChecker(childOpts, true);
    this.#evaluator = new Evaluator(childOpts);
    this.#parser = new Parser(this.opts.limits, this.#registry);
    Object.freeze(this);
  }
  clone(opts) {
    return new _Environment(opts, this);
  }
  registerFunction(signature, handler, opts) {
    this.#registry.registerFunctionOverload(signature, handler, opts);
    return this;
  }
  registerOperator(string, handler, opts) {
    this.#registry.registerOperatorOverload(string, handler, opts);
    return this;
  }
  registerType(typename, constructor) {
    this.#registry.registerType(typename, constructor);
    return this;
  }
  registerVariable(name, type, opts) {
    this.#registry.registerVariable(name, type, opts);
    return this;
  }
  registerConstant(name, type, value) {
    this.#registry.registerConstant(name, type, value);
    return this;
  }
  hasVariable(name) {
    return this.#registry.variables.has(name);
  }
  getDefinitions() {
    return this.#registry.getDefinitions();
  }
  check(expression) {
    try {
      return this.#checkAST(this.#parser.parse(expression));
    } catch (error) {
      return { valid: false, error };
    }
  }
  #checkAST(ast) {
    try {
      const typeDecl = this.#typeChecker.check(ast, new RootContext(this.#registry));
      return { valid: true, type: this.#formatTypeForCheck(typeDecl) };
    } catch (error) {
      return { valid: false, error };
    }
  }
  #formatTypeForCheck(typeDecl) {
    if (typeDecl.name === `list<dyn>`) return "list";
    if (typeDecl.name === `map<dyn, dyn>`) return "map";
    return typeDecl.name;
  }
  parse(expression) {
    const ast = this.#parser.parse(expression);
    const evaluateParsed = this.#evaluateAST.bind(this, ast);
    evaluateParsed.check = this.#checkAST.bind(this, ast);
    evaluateParsed.ast = ast;
    return evaluateParsed;
  }
  evaluate(expression, context) {
    return this.#evaluateAST(this.#parser.parse(expression), context);
  }
  #evaluateAST(ast, ctx) {
    if (ast.checkedType) {
      return ast.evaluate(this.#evaluator, ast, new RootContext(this.#registry, ctx));
    } else {
      this.#evalTypeChecker.check(ast, ctx = new RootContext(this.#registry, ctx));
      return ast.evaluate(this.#evaluator, ast, ctx);
    }
  }
};
var Evaluator = class extends Base {
  constructor(opts) {
    super(opts);
    this.createError = evaluationError;
  }
  #firstMapElement(coll) {
    if (coll instanceof Map) return coll.entries().next().value;
    for (const key in coll) return [key, coll[key]];
  }
  debugRuntimeType(value, checkedType) {
    return checkedType?.hasDynType === false ? checkedType : this.debugTypeDeep(value);
  }
  debugTypeDeep(value) {
    const runtimeType = this.debugType(value);
    switch (runtimeType.kind) {
      case "list": {
        const first = value instanceof Array ? value[0] : value.values().next().value;
        if (first === void 0) return runtimeType;
        return this.registry.getListType(this.debugTypeDeep(first));
      }
      case "map": {
        const first = this.#firstMapElement(value);
        if (!first) return runtimeType;
        return this.registry.getMapType(
          runtimeType.keyType.hasDynType ? this.debugTypeDeep(first[0]) : runtimeType.keyType,
          runtimeType.valueType.hasDynType ? this.debugTypeDeep(first[1]) : runtimeType.valueType
        );
      }
      default:
        return runtimeType;
    }
  }
  tryEval(ast, ctx) {
    try {
      const res = this.eval(ast, ctx);
      if (res instanceof Promise) return res.catch((err) => err);
      return res;
    } catch (err) {
      return err;
    }
  }
  eval(ast, ctx) {
    return ast.evaluate(this, ast, ctx);
  }
};
var globalEnvironment = new Environment({
  unlistedVariablesAreDyn: true
});

// code-src/cards.mjs
var KINDS = [
  {
    kind: "scenario.image",
    label: "Scenario Image",
    output: "image",
    ext: "png",
    capabilities: ["txt2img", "img2img"],
    description: "Makes a picture with any Scenario image model, in the Scenario team and project you pick."
  },
  {
    kind: "scenario.mesh",
    label: "Scenario 3D",
    output: "mesh",
    ext: "glb",
    capabilities: ["txt23d", "img23d"],
    description: "Makes a 3D model with any Scenario 3D model, in the Scenario team and project you pick."
  },
  {
    kind: "scenario.video",
    label: "Scenario Video",
    output: "video",
    ext: "mp4",
    capabilities: ["txt2video", "img2video"],
    description: "Makes a video with any Scenario video model, in the Scenario team and project you pick."
  },
  {
    kind: "scenario.audio",
    label: "Scenario Audio",
    output: "audio",
    ext: "mp3",
    capabilities: ["txt2audio"],
    description: "Makes a sound or a piece of music with any Scenario audio model, in the Scenario team and project you pick."
  }
];
function modelsFor(models, kind, search = "") {
  const wanted = new Set(kind.capabilities);
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  return models.filter((m) => (m.type ?? "custom") === "custom" && (m.capabilities ?? []).some((c) => wanted.has(c))).filter((m) => words.every((w) => String(m.name ?? m.id).toLowerCase().includes(w))).sort((a, b) => String(a.name ?? a.id).localeCompare(String(b.name ?? b.id)));
}
function projectOptions(teams) {
  const options = [];
  for (const team of teams ?? []) {
    for (const project of team.projects ?? []) {
      options.push({ value: project.id, label: project.name, group: team.name, title: `${team.name} / ${project.name}` });
    }
  }
  return options;
}
var PICTURE = /\.(png|jpe?g|webp)$/i;
function pictureOf(node) {
  const results = node?.results ?? [];
  const result = results[node?.activeResultIndex] ?? results[results.length - 1];
  return (result?.files ?? []).find((file) => PICTURE.test(String(file).split(/[?#]/)[0]));
}
function pictureCards(canvases, selfId) {
  const seen = /* @__PURE__ */ new Map();
  const listed = /* @__PURE__ */ new Set();
  const options = [];
  for (const node of [canvases].flat().flatMap((canvas) => canvas?.nodes ?? [])) {
    if (node.id === selfId || listed.has(node.id) || node.archivedAt || !pictureOf(node)) continue;
    listed.add(node.id);
    let name = String(node.name || "Picture");
    const prompt = typeof node.params?.prompt === "string" ? node.params.prompt.trim() : "";
    if (prompt && !name.startsWith(prompt.slice(0, 16))) {
      name += `: ${prompt.length > 40 ? `${prompt.slice(0, 40).trimEnd()}...` : prompt}`;
    }
    const count = (seen.get(name) ?? 0) + 1;
    seen.set(name, count);
    options.push({ value: node.id, label: count > 1 ? `${name} (${count})` : name });
  }
  return options;
}
function pictureInput(model) {
  return (model?.inputs ?? []).find((i) => (i.type === "file" || i.type === "file_array") && (i.kind ?? "image") === "image");
}
function fieldsFor(model) {
  const picture = pictureInput(model);
  return (model?.inputs ?? []).flatMap((input) => {
    if (input.name === "prompt" || input === picture) return [];
    const base = { name: input.name, label: input.label ?? input.name, default: input.default, description: input.description };
    if (Array.isArray(input.allowedValues) && input.allowedValues.length && (input.type === "string" || input.type === "number")) {
      return [{ ...base, control: "select", options: input.allowedValues.map(String), number: input.type === "number" }];
    }
    if (input.type === "number") return [{ ...base, control: "number", min: input.min, max: input.max, step: input.step }];
    if (input.type === "boolean") return [{ ...base, control: "checkbox" }];
    if (input.type === "string") return [{ ...base, control: "text" }];
    return [];
  });
}
var FIELD_PREFIX = "field_";
function requestBody(model, params, prompt, pictureAssetId) {
  const body = {};
  const inputs = model?.inputs ?? [];
  if (prompt && inputs.some((i) => i.name === "prompt")) body.prompt = prompt;
  const picture = pictureInput(model);
  if (pictureAssetId && picture) body[picture.name] = picture.type === "file_array" ? [pictureAssetId] : pictureAssetId;
  for (const field of fieldsFor(model)) {
    const value = params?.[FIELD_PREFIX + field.name];
    if (value === void 0 || value === "" || value === null) continue;
    body[field.name] = field.control === "select" && field.number ? Number(value) : value;
  }
  return body;
}
var EXTENSIONS = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "model/gltf-binary": "glb",
  "model/gltf+json": "gltf",
  "application/octet-stream": null,
  "video/mp4": "mp4",
  "video/webm": "webm",
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
  "audio/x-wav": "wav"
};
function outputName(asset, kind) {
  const ext = EXTENSIONS[asset?.mimeType] ?? kind.ext;
  return `scenario-${asset?.id ?? "result"}.${ext}`;
}
function jobState(job) {
  const status = String(job?.status ?? "");
  if (status === "success") return { done: true };
  if (["failed", "failure", "canceled"].includes(status)) {
    return { failed: true, message: job?.metadata?.error || `The Scenario job ended as ${status}.` };
  }
  const progress = Number(job?.progress);
  return { running: true, fraction: Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : null, status };
}

// code-src/main.mjs
var SIGN_IN = "scenario.canvas.account";
var API = "https://api.cloud.scenario.com/v1";
var DEFAULT_PROJECT_KEY = "scenario.canvas.projectId";
async function viaCanvas(url, init = {}) {
  const target = String(typeof url === "string" ? url : url.url ?? url);
  const headers = new Headers(init.headers);
  headers.delete("authorization");
  const platform = await getPlatform();
  if (target.startsWith(API + "/") || target === API) {
    const answer = await platform.http.fetch(target, { ...init, headers, auth: SIGN_IN });
    if (answer.status === 412 && answer.headers.get("x-merlin-auth-missing")) {
      throw new Error("Sign in to Scenario first: Settings > Model providers > Scenario account.");
    }
    return answer;
  }
  try {
    return await fetch(target, { ...init, headers });
  } catch {
    return platform.http.fetch(target, { ...init, headers });
  }
}
var scenario = new Scenario2({ bearerAuth: "unreal-canvas", baseURL: API, fetch: viaCanvas, maxRetries: 2 });
var catalog;
function loadCatalog() {
  catalog ??= (async () => {
    const { teams = [] } = await scenario.teams.list();
    const withProjects = await Promise.all(teams.map(async (team) => {
      if (Array.isArray(team.projects) && team.projects.length) return team;
      const projects = [];
      for await (const project of scenario.projects.list({ teamId: team.id })) projects.push(project);
      return { ...team, projects };
    }));
    const models = [];
    for await (const model of scenario.models.list({ privacy: "public", pageSize: 100 })) models.push(model);
    return { teams: withProjects, models };
  })();
  catalog.catch(() => {
    catalog = void 0;
  });
  return catalog;
}
var modelDetails = /* @__PURE__ */ new Map();
function loadModel(modelId, projectId) {
  const key = `${projectId}|${modelId}`;
  if (!modelDetails.has(key)) {
    const promise = scenario.models.retrieve(modelId, { projectId }).then((answer) => answer.model);
    promise.catch(() => modelDetails.delete(key));
    modelDetails.set(key, promise);
  }
  return modelDetails.get(key);
}
function rememberedProject() {
  try {
    return globalThis.localStorage?.getItem(DEFAULT_PROJECT_KEY) ?? "";
  } catch {
    return "";
  }
}
function rememberProject(projectId) {
  try {
    globalThis.localStorage?.setItem(DEFAULT_PROJECT_KEY, projectId);
  } catch {
  }
}
function useAsync(load, deps) {
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    let live = true;
    setState({ loading: true });
    Promise.resolve().then(load).then(
      (value) => live && setState({ value }),
      (error) => live && setState({ error: String(error?.message ?? error) })
    );
    return () => {
      live = false;
    };
  }, deps);
  return state;
}
var note = (text, tone) => h("div", { style: { padding: "4px 0", fontSize: 12, color: tone === "error" ? "var(--color-error-text)" : "var(--color-text-secondary)" } }, text);
function FieldInput({ field, value, setParam }) {
  const key = FIELD_PREFIX + field.name;
  if (field.control === "select") {
    return h(CustomSelect, {
      value: value === void 0 ? String(field.default ?? "") : String(value),
      options: field.options.map((o) => ({ value: o, label: o })),
      onChange: (v) => setParam(key, v),
      "aria-label": field.label
    });
  }
  if (field.control === "number") {
    return h(NumericParamInput, {
      value: Number(value ?? field.default ?? 0),
      min: field.min,
      max: field.max,
      step: field.step,
      ariaLabel: field.label,
      onCommit: (v) => setParam(key, v)
    });
  }
  if (field.control === "checkbox") {
    return h(CheckboxParamInput, { checked: Boolean(value ?? field.default), onChange: (v) => setParam(key, v), ariaLabel: field.label });
  }
  return h("input", {
    style: inputStyle,
    defaultValue: String(value ?? field.default ?? ""),
    "aria-label": field.label,
    onBlur: (e) => setParam(key, e.target.value)
  });
}
function makeEditor(kind) {
  return function ScenarioEditor({ node, canvasId, canvas }) {
    const { setParam } = useParamHelpers(canvasId, node.id, node.pins);
    const params = node.params ?? {};
    const lists = useAsync(loadCatalog, []);
    const model = useAsync(
      () => params.modelId && params.projectId ? loadModel(params.modelId, params.projectId) : null,
      [params.modelId, params.projectId]
    );
    const [price, setPrice] = useState("");
    const [search, setSearch] = useState("");
    const shown = useCanvasStore(useShallow((s) => Object.values(s.canvases).filter(
      (c) => c.id === s.activeCanvasId || c.nodes.some((n) => n.id === node.id)
    )));
    if (lists.loading) return note("Loading your Scenario teams and models...");
    if (lists.error) return note(lists.error, "error");
    const projects = projectOptions(lists.value.teams);
    const models = modelsFor(lists.value.models, kind, search).map((m) => ({ value: m.id, label: m.name ?? m.id }));
    const chosen = lists.value.models.find((m) => m.id === params.modelId);
    if (chosen && !models.some((m) => m.value === chosen.id)) models.unshift({ value: chosen.id, label: chosen.name ?? chosen.id });
    const fields = model.value ? fieldsFor(model.value) : [];
    const takesPicture = Boolean(model.value && pictureInput(model.value));
    const pictures = [{ value: "", label: "None" }, ...pictureCards(shown.length ? shown : canvas, node.id)];
    const checkPrice = async () => {
      setPrice("Checking...");
      try {
        const picture = pictureInput(model.value);
        const address = picture ? pictureOfCard(params.pictureFrom) : void 0;
        if (!address && picture?.required) {
          setPrice("Pick a Picture first: this model needs one.");
          return;
        }
        const assetId = address ? await uploadPicture(address, params.projectId) : void 0;
        const body = requestBody(model.value, params, params.prompt, assetId);
        const answer = await scenario.generate.runModel(params.modelId, { body, projectId: params.projectId, dryRun: "true" }, { maxRetries: 0 });
        setPrice(`${answer.creativeUnitsCost ?? "?"} CU per run`);
      } catch (error) {
        setPrice(String(error?.message ?? error));
      }
    };
    return h(
      "div",
      null,
      h("div", { style: sectionHeaderStyle }, kind.label),
      h(
        ParamRow,
        { label: "Project", paramKey: "projectId" },
        h(CustomSelect, {
          value: params.projectId ?? "",
          options: projects,
          "aria-label": "Scenario team and project",
          onChange: (v) => {
            setParam("projectId", v);
            rememberProject(v);
          }
        })
      ),
      h(
        ParamRow,
        { label: "Find" },
        h("input", { style: inputStyle, value: search, placeholder: "Search models", "aria-label": "Search Scenario models", onChange: (e) => setSearch(e.target.value) })
      ),
      h(
        ParamRow,
        { label: "Model", paramKey: "modelId" },
        h(CustomSelect, { value: params.modelId ?? "", options: models, "aria-label": "Scenario model", onChange: (v) => setParam("modelId", v) })
      ),
      h(
        ParamRow,
        { label: "Prompt", paramKey: "prompt" },
        h("textarea", {
          style: { ...inputStyle, minHeight: 64, resize: "vertical" },
          defaultValue: String(params.prompt ?? ""),
          "aria-label": "Prompt",
          onBlur: (e) => setParam("prompt", e.target.value)
        })
      ),
      takesPicture ? h(
        ParamRow,
        { label: "Picture", paramKey: "pictureFrom" },
        h(CustomSelect, {
          value: params.pictureFrom ?? "",
          options: pictures,
          "aria-label": "The card whose picture the model takes",
          onChange: (v) => setParam("pictureFrom", v)
        })
      ) : null,
      model.error ? note(model.error, "error") : null,
      ...fields.map((field) => h(
        ParamRow,
        { key: field.name, label: field.label, paramKey: FIELD_PREFIX + field.name },
        h(FieldInput, { field, value: params[FIELD_PREFIX + field.name], setParam })
      )),
      params.modelId && params.projectId && model.value ? h(
        "div",
        { style: { display: "flex", gap: 8, alignItems: "center", padding: "6px 0" } },
        h("button", { type: "button", onClick: checkPrice, style: { ...inputStyle, width: "auto", cursor: "pointer" } }, "Check price"),
        price ? note(price) : null
      ) : null
    );
  };
}
function makeFace(kind) {
  return function ScenarioFace({ node }) {
    const lists = useAsync(loadCatalog, []);
    const params = node.params ?? {};
    const model = lists.value?.models.find((m) => m.id === params.modelId);
    const project = lists.value && projectOptions(lists.value.teams).find((p) => p.value === params.projectId);
    const text = model ? `${model.name} \xB7 ${project?.title ?? "pick a project"}` : "Pick a Scenario model in the Inspector";
    return h("div", { style: { padding: "6px 8px", fontSize: 12, color: "var(--color-text-secondary)" } }, text);
  };
}
async function readPicture(address) {
  const platform = await getPlatform();
  const answer = await fetch(platform.convertFileSrc(address));
  if (!answer.ok) throw new Error(`Could not read the picture (${answer.status}).`);
  return answer.blob();
}
var uploads = /* @__PURE__ */ new Map();
function uploadPicture(address, projectId, signal) {
  const key = `${projectId}|${address}`;
  if (!uploads.has(key)) {
    const promise = (async () => {
      const picture = await readPicture(address);
      const { asset } = await scenario.uploads.uploadFile(
        { file: picture, fileName: "canvas-input.png", contentType: picture.type || "image/png", kind: "image" },
        { query: { projectId }, signal }
      );
      return asset.id;
    })();
    promise.catch(() => uploads.delete(key));
    uploads.set(key, promise);
  }
  return uploads.get(key);
}
function pictureOfCard(nodeId) {
  if (!nodeId) return void 0;
  for (const canvas of Object.values(useCanvasStore.getState().canvases)) {
    const node = canvas.nodes.find((n) => n.id === nodeId);
    if (node) return pictureOf(node);
  }
  return void 0;
}
var pause = (ms, signal) => new Promise((resolve, reject) => {
  const timer = setTimeout(resolve, ms);
  signal?.addEventListener("abort", () => {
    clearTimeout(timer);
    reject(signal.reason ?? new Error("Stopped."));
  }, { once: true });
});
function makeAdapter(kind) {
  return {
    handles: [kind.kind],
    run: async ({ node, inputs, signal, onProgress }) => {
      const params = node.params ?? {};
      const { projectId, modelId } = params;
      if (!projectId) throw new Error("Pick a Scenario team and project in the card's settings.");
      if (!modelId) throw new Error("Pick a Scenario model in the card's settings.");
      const model = await loadModel(modelId, projectId);
      const address = typeof inputs.image === "string" ? inputs.image : pictureOfCard(params.pictureFrom);
      if (!address && pictureInput(model)?.required) {
        throw new Error("This model needs a picture: pick a card in Picture, in the card's settings.");
      }
      let pictureAssetId;
      if (address && pictureInput(model)) {
        onProgress?.({ message: "Uploading the picture to Scenario..." });
        pictureAssetId = await uploadPicture(address, projectId, signal);
      }
      const prompt = typeof inputs.prompt === "string" && inputs.prompt.trim() ? inputs.prompt : params.prompt;
      const body = requestBody(model, params, prompt, pictureAssetId);
      onProgress?.({ message: "Sent to Scenario" });
      const { job } = await scenario.generate.runModel(modelId, { body, projectId }, { maxRetries: 0, signal });
      const jobId = job.jobId;
      let current = job;
      for (; ; ) {
        const state = jobState(current);
        if (state.done) break;
        if (state.failed) throw new Error(state.message);
        onProgress?.({ fraction: state.fraction, message: `Scenario: ${state.status || "queued"}` });
        try {
          await pause(3e3, signal);
        } catch (error) {
          await scenario.jobs.triggerAction(jobId, { action: "cancel", projectId }).catch(() => {
          });
          throw error;
        }
        current = (await scenario.jobs.retrieve(jobId, { projectId })).job;
      }
      const assetIds = current.metadata?.assetIds ?? [];
      if (!assetIds.length) throw new Error("The Scenario job finished without a result.");
      const { asset } = await scenario.assets.retrieve(assetIds[0], { projectId });
      const download = await viaCanvas(asset.url, { signal });
      if (!download.ok) throw new Error(`Could not download the result from Scenario (${download.status}).`);
      return {
        outputFiles: { [outputName(asset, kind)]: await download.blob() },
        metadata: { scenarioJobId: jobId, scenarioAssetIds: assetIds, scenarioModelId: modelId, scenarioProjectId: projectId }
      };
    }
  };
}
for (const kind of KINDS) {
  const pins = [pin("prompt", "text", "input")];
  if (kind.output !== "audio") pins.push(pin("image", "image", "input"));
  pins.push(pin("result", kind.output, "output"));
  registerNodeKind({
    kind: kind.kind,
    meta: { label: kind.label, color: "#ff7a45", category: "Generate", description: kind.description },
    factory: (position = { x: 0, y: 0 }) => baseNode(kind.kind, kind.label, position, pins.map((p) => ({ ...p })), {
      projectId: rememberedProject(),
      modelId: "",
      prompt: ""
    }),
    traits: { canvasPlacement: true, isGeneration: true, inlineControls: makeFace(kind), inlineControlsHeight: 30 },
    editor: makeEditor(kind),
    adapter: makeAdapter(kind)
  });
}
loadSignal?.addEventListener?.("abort", () => {
  catalog = void 0;
  modelDetails.clear();
  uploads.clear();
});
