#!/usr/bin/env tsx
"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/investment/cli/export-banking-v3-identity-review.ts
var export_banking_v3_identity_review_exports = {};
__export(export_banking_v3_identity_review_exports, {
  exportIdentityReviewFromArgs: () => exportIdentityReviewFromArgs,
  run: () => run
});
module.exports = __toCommonJS(export_banking_v3_identity_review_exports);

// src/investment/ingestion/bankingV3IdentityReviewExport.ts
var import_node_crypto2 = require("node:crypto");
var import_node_fs = require("node:fs");
var import_node_path = require("node:path");

// src/investment/fundamentals/canonical.ts
var import_node_crypto = require("node:crypto");
var CanonicalError = class extends Error {
  constructor(message, path) {
    super(message);
    this.path = path;
    this.name = "CanonicalError";
  }
};
function canonicalValue(value, path, seen) {
  if (value === null) return "null";
  const type = typeof value;
  if (type === "boolean") return value === true ? "true" : "false";
  if (type === "string") return JSON.stringify(value);
  if (type === "number") {
    if (!Number.isFinite(value)) throw new CanonicalError("non-finite number", path);
    return JSON.stringify(value);
  }
  if (type === "undefined") throw new CanonicalError("undefined has no canonical form", path);
  if (type === "object") {
    const object = value;
    if (seen.has(object)) throw new CanonicalError("cyclic value", path);
    seen.add(object);
    try {
      if (Array.isArray(value)) {
        return `[${value.map((entry, index) => canonicalValue(entry, `${path}[${index}]`, seen)).join(",")}]`;
      }
      const record = value;
      const keys = Object.keys(record).sort();
      const body = keys.filter((key) => record[key] !== void 0).map((key) => `${JSON.stringify(key)}:${canonicalValue(record[key], `${path}.${key}`, seen)}`);
      return `{${body.join(",")}}`;
    } finally {
      seen.delete(object);
    }
  }
  throw new CanonicalError(`unsupported value type ${type}`, path);
}
function canonicalize(value) {
  return canonicalValue(value, "$", /* @__PURE__ */ new Set());
}
function sha256Hex(text) {
  return (0, import_node_crypto.createHash)("sha256").update(text, "utf8").digest("hex");
}
function digestOf(value) {
  return `sha256:${sha256Hex(canonicalize(value))}`;
}

// src/investment/contracts/ids.ts
var IdError = class extends Error {
  constructor(message, code, input) {
    super(message);
    this.code = code;
    this.input = input;
    this.name = "IdError";
  }
};
function fail(code, input, message) {
  throw new IdError(message, code, input);
}
var SECTOR_REFERENCE_PATTERN = /^[A-Za-z][A-Za-z &.\-]*-(?:H|R|REF)\d{1,4}$/i;
function isSectorReferenceId(value) {
  return typeof value === "string" && SECTOR_REFERENCE_PATTERN.test(value.trim());
}
function assertNotSectorReference(value, what) {
  if (isSectorReferenceId(value)) {
    fail(
      "SECTOR_REFERENCE_NOT_A_COMPANY",
      value,
      `${what} must identify a real entity; "${value}" is a sector reference and can never be used as one`
    );
  }
}
var ISIN_PATTERN = /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/;
function expandIsinBody(body) {
  let out = "";
  for (const ch of body) {
    if (ch >= "0" && ch <= "9") out += ch;
    else out += String(ch.toUpperCase().charCodeAt(0) - 55);
  }
  return out;
}
function luhnCheckDigit(digits) {
  let sum = 0;
  let double = true;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let d = digits.charCodeAt(i) - 48;
    if (d < 0 || d > 9) fail("INVALID_ISIN_FORMAT", digits, "Luhn input must be numeric");
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    double = !double;
    sum += d;
  }
  return (10 - sum % 10) % 10;
}
function isValidIsin(value) {
  if (typeof value !== "string") return false;
  const isin = value.trim().toUpperCase();
  if (!ISIN_PATTERN.test(isin)) return false;
  const expected = luhnCheckDigit(expandIsinBody(isin.slice(0, 11)));
  return expected === Number(isin[11]);
}
function assertValidIsin(value) {
  if (typeof value !== "string" || value.trim().length === 0) fail("EMPTY", String(value), "ISIN is required");
  const isin = value.trim().toUpperCase();
  if (!ISIN_PATTERN.test(isin)) {
    fail("INVALID_ISIN_FORMAT", isin, `"${isin}" is not a 12-character ISIN`);
  }
  if (!isValidIsin(isin)) {
    fail("INVALID_ISIN_CHECK_DIGIT", isin, `"${isin}" fails the ISIN check digit`);
  }
  return isin;
}
var CIN_PATTERN = /^[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}$/;
function isValidCin(value) {
  if (typeof value !== "string") return false;
  return CIN_PATTERN.test(value.trim().toUpperCase());
}
function assertValidCin(value) {
  if (typeof value !== "string" || value.trim().length === 0) fail("EMPTY", String(value), "CIN is required");
  const cin = value.trim().toUpperCase();
  if (!CIN_PATTERN.test(cin)) fail("INVALID_CIN_FORMAT", cin, `"${cin}" is not a 21-character CIN`);
  return cin;
}
var ISSUER_PREFIX_CIN = "IN:CIN:";
var ISSUER_PREFIX_EQISIN = "IN:EQISIN:";
var SECURITY_PREFIX = "IN:ISIN:";
var LISTING_PREFIX = "IN:";
function parseIssuerId(value) {
  if (typeof value !== "string" || value.trim().length === 0) fail("EMPTY", String(value), "issuer id is required");
  const raw = value.trim().toUpperCase();
  assertNotSectorReference(raw, "issuer id");
  if (raw.startsWith(ISSUER_PREFIX_CIN)) {
    return `${ISSUER_PREFIX_CIN}${assertValidCin(raw.slice(ISSUER_PREFIX_CIN.length))}`;
  }
  if (raw.startsWith(ISSUER_PREFIX_EQISIN)) {
    return `${ISSUER_PREFIX_EQISIN}${assertValidIsin(raw.slice(ISSUER_PREFIX_EQISIN.length))}`;
  }
  return fail(
    "UNKNOWN_ISSUER_PREFIX",
    raw,
    `issuer id must be IN:CIN:<cin> or IN:EQISIN:<isin>, received "${raw}"`
  );
}
function parseSecurityId(value) {
  if (typeof value !== "string" || value.trim().length === 0) {
    fail("EMPTY", String(value), "security id is required");
  }
  const raw = value.trim().toUpperCase();
  assertNotSectorReference(raw, "security id");
  if (!raw.startsWith(SECURITY_PREFIX)) {
    fail("UNKNOWN_SECURITY_PREFIX", raw, `security id must be IN:ISIN:<isin>, received "${raw}"`);
  }
  return `${SECURITY_PREFIX}${assertValidIsin(raw.slice(SECURITY_PREFIX.length))}`;
}
var EXCHANGES = ["NSE", "BSE"];
var NSE_LISTING_SERIES = ["EQ", "BE", "BZ", "N1", "W1", "SM", "IT", "MT"];
var BSE_LISTING_SERIES = ["A", "B", "EQ"];
var LISTING_SERIES_BY_EXCHANGE = Object.freeze({
  NSE: Object.freeze(NSE_LISTING_SERIES),
  BSE: Object.freeze(BSE_LISTING_SERIES)
});
var LISTING_SERIES = ["EQ", "BE", "BZ", "N1", "W1", "SM", "IT", "MT", "A", "B"];
function listingSeriesForExchange(exchange) {
  return EXCHANGES.includes(exchange) ? LISTING_SERIES_BY_EXCHANGE[exchange] : null;
}
function isKnownListingSeries(value) {
  return typeof value === "string" && LISTING_SERIES.includes(value);
}
function isListingSeriesForExchange(exchange, series) {
  if (typeof series !== "string") return false;
  const allowed = listingSeriesForExchange(exchange);
  return allowed !== null && allowed.includes(series);
}
var INSTRUMENT_TYPES = [
  "EQUITY",
  "PREFERENCE",
  "DEBENTURE",
  "ETF",
  "MF_UNIT",
  "REIT_INVIT",
  "WARRANT",
  "RIGHTS_ENTITLEMENT",
  "OTHER"
];
var SYMBOL_PATTERN = /^[A-Z0-9&\-]{1,32}$/;
function assertListingParts(parts, raw) {
  if (!EXCHANGES.includes(parts.exchange)) {
    fail("INVALID_LISTING_EXCHANGE", raw, `unknown exchange "${String(parts.exchange)}"`);
  }
  if (!SYMBOL_PATTERN.test(parts.symbol)) {
    fail("INVALID_LISTING_SYMBOL", raw, `invalid listing symbol "${parts.symbol}"`);
  }
  if (!isKnownListingSeries(parts.series)) {
    fail("INVALID_LISTING_SERIES", raw, `unknown series "${String(parts.series)}"`);
  }
  if (!isListingSeriesForExchange(parts.exchange, parts.series)) {
    const allowed = listingSeriesForExchange(parts.exchange) ?? [];
    fail(
      "INVALID_LISTING_SERIES_FOR_EXCHANGE",
      raw,
      `series "${String(parts.series)}" is not a ${String(parts.exchange)} listing series (allowed: ${allowed.join(", ")})`
    );
  }
  if (!INSTRUMENT_TYPES.includes(parts.instrumentType)) {
    fail("INVALID_INSTRUMENT_TYPE", raw, `unknown instrument type "${String(parts.instrumentType)}"`);
  }
  return parts;
}
function listingId(parts) {
  const validated = assertListingParts(
    { ...parts, symbol: parts.symbol.trim().toUpperCase() },
    JSON.stringify(parts)
  );
  return `${LISTING_PREFIX}${validated.exchange}:${validated.symbol}:${validated.series}:${validated.instrumentType}`;
}
function parseListingId(value) {
  if (typeof value !== "string" || value.trim().length === 0) {
    fail("EMPTY", String(value), "listing id is required");
  }
  const raw = value.trim().toUpperCase();
  assertNotSectorReference(raw, "listing id");
  const parts = raw.split(":");
  if (parts.length !== 5 || parts[0] !== "IN") {
    fail(
      "INCOMPLETE_LISTING_ID",
      raw,
      `listing id must be IN:<EXCHANGE>:<SYMBOL>:<SERIES>:<INSTRUMENT>, received "${raw}"`
    );
  }
  const [, exchange, symbol, series, instrumentType] = parts;
  return listingId({
    exchange,
    symbol,
    series,
    instrumentType
  });
}

// src/investment/identity/types.ts
var REASON_TEXT = Object.freeze({
  SECTOR_REFERENCE_NOT_AN_IDENTITY: 'This identifier is a sector reference (for example "Banking-H1"), not a company or security. It can never be used as identity input.',
  NO_IDENTIFIER_PROVIDED: "The row carries neither an ISIN nor an exchange symbol, so nothing can be resolved.",
  ISIN_FORMAT_INVALID: "The ISIN is not 12 characters in the required format.",
  ISIN_CHECK_DIGIT_FAILED: "The ISIN fails its Luhn check digit, which means at least one character is corrupt.",
  ISIN_NOT_IN_ROSTER: "The ISIN is valid but is not in the eligible roster. No symbol fallback is attempted.",
  SYMBOL_NOT_IN_LISTING_MAP: "The exchange symbol is not in the listing map.",
  DUPLICATE_ACTIVE_SYMBOL: "More than one active issuer currently uses this exchange symbol.",
  SYMBOL_REUSED_BY_OTHER_SECURITY: "The symbol now belongs to a different security than the one observed.",
  LISTING_WINDOW_EXPIRED: "The symbol matched only outside its listing effective window (delisted or renamed).",
  LISTING_NOT_YET_EFFECTIVE: "The symbol matches a listing whose effective window has not started at the observation date.",
  MULTIPLE_SECURITIES_SHARE_LISTING: "Two distinct securities claim the same exchange, symbol, series and instrument class. Distinct instruments must never collapse into one listing.",
  NO_LISTING_FOR_SECURITY: "The security exists in the roster but has no listing in the listing map.",
  SECURITY_NOT_LISTED: "The security is not listed, so it cannot be assessed in v1.",
  INSTRUMENT_NOT_ASSESSABLE: "The instrument class is not assessable in v1 (only listed equity is). It is disclosed, not assessed by proxy.",
  NON_INDIAN_ISSUER: "The issuer is not an Indian listed issuer, which is outside v1 scope.",
  EXCHANGE_NOT_SUPPORTED: "The exchange is not NSE or BSE.",
  ISSUER_KEY_CONFLICT: "A CIN and an equity ISIN disagree about the same issuer or security. This is never resolved by picking one.",
  ISSUER_NOT_ELIGIBLE: "The issuer exists but is excluded from the eligible roster.",
  SECURITY_IDENTITY_MALFORMED: "The nested D114 securityIdentity envelope is incomplete or malformed, so no fallback symbol resolution is attempted.",
  INDUSTRY_CLASSIFICATION_UNVERIFIED: "The security carries no verified NSE 4-tier industry classification, so it is not assessable. An operator-supplied, checksum-pinned classification record is required; none is inferred.",
  BSE_SCRIP_UNVERIFIED: "The BSE listing carries no governed BSE scrip code, so it is not assessable. A BSE listing must declare the scrip code that equals its governed symbol."
});
var IDENTITY_SCHEMA = "IIPS_INVESTMENT_IDENTITY_V1";

// src/investment/identity/sources.ts
var CORPORATE_ACTION_TYPES = /* @__PURE__ */ new Set([
  "SPLIT",
  "BONUS",
  "CONSOLIDATION",
  "RIGHTS",
  "BUYBACK_TENDER",
  "BUYBACK_OPEN_MARKET",
  "MERGER",
  "DEMERGER",
  "SYMBOL_CHANGE",
  "NAME_CHANGE",
  "DELISTING",
  "PREFERENCE_REDEMPTION",
  "CAPITAL_REDUCTION"
]);
var ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
function isIsoCalendarDate(value) {
  if (!ISO_DATE_PATTERN.test(value)) return false;
  const parsed = /* @__PURE__ */ new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
function isIsoInstant(value) {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) && isIsoCalendarDate(value.slice(0, 10)) && Number.isFinite(Date.parse(value));
}
function issue(file, code, subject, detail) {
  return { file, code, subject, detail };
}
function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function describeValueKind(value) {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value;
}
function tryParseJson(text, file, issues) {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch (error) {
    issues.push(issue(file, "INVALID_JSON", file, error instanceof Error ? error.message : String(error)));
    return { ok: false };
  }
}
function readRootObject(text, file, issues) {
  const parsed = tryParseJson(text, file, issues);
  if (!parsed.ok) return null;
  if (!isPlainObject(parsed.value)) {
    issues.push(
      issue(
        file,
        "INVALID_ROOT_TYPE",
        file,
        `expected a top-level JSON object, received ${describeValueKind(parsed.value)}`
      )
    );
    return null;
  }
  return parsed.value;
}
function readRequiredArray(record, key, file, subject, issues) {
  if (!Object.prototype.hasOwnProperty.call(record, key) || record[key] === void 0) {
    issues.push(issue(file, "MISSING_REQUIRED_ARRAY", subject, `required array "${key}" is missing`));
    return null;
  }
  const value = record[key];
  if (!Array.isArray(value)) {
    issues.push(
      issue(
        file,
        "INVALID_ARRAY_TYPE",
        subject,
        `field "${key}" must be an array, received ${describeValueKind(value)}`
      )
    );
    return null;
  }
  return value;
}
function readString(record, key) {
  const value = record[key];
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}
function precheckListingMapContainer(text) {
  const file = "listing-map.json";
  const issues = [];
  const root = readRootObject(text, file, issues);
  if (root === null) return issues;
  if (root.schemaVersion !== IDENTITY_SCHEMA) {
    issues.push(issue(file, "SCHEMA_MISMATCH", file, `expected ${IDENTITY_SCHEMA}`));
    return issues;
  }
  const entries = readRequiredArray(root, "entries", file, "entries", issues);
  if (entries !== null && entries.length === 0) {
    issues.push(
      issue(
        file,
        "EMPTY_LISTING_MAP",
        "entries",
        "listing-map.json must contain at least one listing entry; empty placeholder listing maps are not operational identity data"
      )
    );
  }
  return issues;
}
function precheckCorporateActionContainer(text) {
  const file = "corporate-actions.json";
  const issues = [];
  const root = readRootObject(text, file, issues);
  if (root === null) return issues;
  if (root.schemaVersion !== IDENTITY_SCHEMA) {
    issues.push(issue(file, "SCHEMA_MISMATCH", file, `expected ${IDENTITY_SCHEMA}`));
    return issues;
  }
  readRequiredArray(root, "actions", file, "actions", issues);
  return issues;
}
function validateRoster(text) {
  const file = "eligible-roster.json";
  const issues = [];
  const root = readRootObject(text, file, issues);
  if (root === null) return { roster: null, issues };
  if (root.schemaVersion !== IDENTITY_SCHEMA) {
    issues.push(issue(file, "SCHEMA_MISMATCH", file, `expected ${IDENTITY_SCHEMA}`));
    return { roster: null, issues };
  }
  const rosterLabel = readString(root, "rosterLabel");
  if (rosterLabel === null) {
    issues.push(
      issue(
        file,
        "MISSING_ROSTER_LABEL",
        "rosterLabel",
        "rosterLabel is required and must be a non-empty string"
      )
    );
  }
  const rawIssuers = readRequiredArray(root, "issuers", file, "issuers", issues);
  const rawSecurities = readRequiredArray(root, "securities", file, "securities", issues);
  if (rawIssuers !== null && rawIssuers.length === 0) {
    issues.push(
      issue(
        file,
        "EMPTY_ROSTER_ISSUERS",
        "issuers",
        "eligible-roster.json must contain at least one issuer; empty placeholder rosters are not operational identity data"
      )
    );
  }
  if (rawSecurities !== null && rawSecurities.length === 0) {
    issues.push(
      issue(
        file,
        "EMPTY_ROSTER_SECURITIES",
        "securities",
        "eligible-roster.json must contain at least one security; empty placeholder rosters are not operational identity data"
      )
    );
  }
  if (rawIssuers === null || rawSecurities === null) {
    return { roster: null, issues };
  }
  const issuers = [];
  const seenIssuerIds = /* @__PURE__ */ new Set();
  const seenCins = /* @__PURE__ */ new Map();
  const seenEquityIsins = /* @__PURE__ */ new Map();
  for (const [index, raw] of rawIssuers.entries()) {
    if (!isPlainObject(raw)) {
      issues.push(
        issue(
          file,
          "INVALID_RECORD_TYPE",
          `issuers[${index}]`,
          `issuer record must be a JSON object, received ${describeValueKind(raw)}`
        )
      );
      continue;
    }
    const record = raw;
    const subject = readString(record, "issuerId") ?? `issuers[${index}]`;
    const issuerIdRaw = readString(record, "issuerId");
    if (issuerIdRaw === null) {
      issues.push(issue(file, "ISSUER_ID_MISSING", subject, "issuerId is required"));
      continue;
    }
    let issuerId;
    try {
      issuerId = parseIssuerId(issuerIdRaw);
    } catch (error) {
      issues.push(
        issue(file, error instanceof IdError ? error.code : "ISSUER_ID_INVALID", subject, String(error.message))
      );
      continue;
    }
    if (seenIssuerIds.has(issuerId)) {
      issues.push(issue(file, "DUPLICATE_ISSUER", subject, "issuer appears more than once"));
      continue;
    }
    seenIssuerIds.add(issuerId);
    const cin = readString(record, "cin");
    const equityIsin = readString(record, "equityIsin");
    const basis = issuerId.startsWith("IN:CIN:") ? "CIN" : "EQUITY_ISIN";
    if (basis === "CIN") {
      if (cin === null || !isValidCin(cin)) {
        issues.push(issue(file, "CIN_INVALID", subject, "a CIN-keyed issuer requires a structurally valid CIN"));
        continue;
      }
      if (issuerId !== `IN:CIN:${cin.toUpperCase()}`) {
        issues.push(issue(file, "ISSUER_KEY_CONFLICT", subject, `issuerId does not match its CIN ${cin}`));
        continue;
      }
      const previous = seenCins.get(cin.toUpperCase());
      if (previous !== void 0 && previous !== issuerId) {
        issues.push(issue(file, "ISSUER_KEY_CONFLICT", subject, `CIN ${cin} is claimed by ${previous} as well`));
        continue;
      }
      seenCins.set(cin.toUpperCase(), issuerId);
    } else {
      if (equityIsin === null || !isValidIsin(equityIsin)) {
        issues.push(issue(file, "ISIN_INVALID", subject, "an equity-ISIN-keyed issuer requires a valid ISIN"));
        continue;
      }
      if (issuerId !== `IN:EQISIN:${equityIsin.toUpperCase()}`) {
        issues.push(issue(file, "ISSUER_KEY_CONFLICT", subject, `issuerId does not match its equity ISIN ${equityIsin}`));
        continue;
      }
    }
    if (equityIsin !== null) {
      const previous = seenEquityIsins.get(equityIsin.toUpperCase());
      if (previous !== void 0 && previous !== issuerId) {
        issues.push(
          issue(file, "ISSUER_KEY_CONFLICT", subject, `equity ISIN ${equityIsin} is claimed by ${previous} as well`)
        );
        continue;
      }
      seenEquityIsins.set(equityIsin.toUpperCase(), issuerId);
    }
    const status = readString(record, "status") ?? "ELIGIBLE";
    if (status !== "ELIGIBLE" && status !== "EXCLUDED") {
      issues.push(issue(file, "INVALID_STATUS", subject, `status "${status}" is not ELIGIBLE|EXCLUDED`));
      continue;
    }
    if (record.foreignIssuer !== void 0 && typeof record.foreignIssuer !== "boolean") {
      issues.push(issue(file, "INVALID_FIELD_TYPE", subject, "foreignIssuer must be a boolean when supplied"));
      continue;
    }
    issuers.push({
      issuerId,
      legalName: readString(record, "legalName") ?? issuerId,
      cin: cin === null ? null : cin.toUpperCase(),
      equityIsin: equityIsin === null ? null : equityIsin.toUpperCase(),
      issuerKeyBasis: basis,
      sector: readString(record, "sector") ?? "UNCLASSIFIED",
      subSegment: readString(record, "subSegment"),
      status,
      statusReason: readString(record, "statusReason"),
      foreignIssuer: record.foreignIssuer === true
    });
  }
  const issuerById = new Map(issuers.map((issuer) => [issuer.issuerId, issuer]));
  const securities = [];
  const seenSecurityIds = /* @__PURE__ */ new Set();
  const seenIsins = /* @__PURE__ */ new Map();
  for (const [index, raw] of rawSecurities.entries()) {
    if (!isPlainObject(raw)) {
      issues.push(
        issue(
          file,
          "INVALID_RECORD_TYPE",
          `securities[${index}]`,
          `security record must be a JSON object, received ${describeValueKind(raw)}`
        )
      );
      continue;
    }
    const record = raw;
    const subject = readString(record, "securityId") ?? `securities[${index}]`;
    const securityIdRaw = readString(record, "securityId");
    const isinRaw = readString(record, "isin");
    if (securityIdRaw === null || isinRaw === null) {
      issues.push(issue(file, "SECURITY_INCOMPLETE", subject, "securityId and isin are required"));
      continue;
    }
    if (!isValidIsin(isinRaw)) {
      issues.push(issue(file, "ISIN_INVALID", subject, `"${isinRaw}" is not a valid ISIN`));
      continue;
    }
    let securityId;
    try {
      securityId = parseSecurityId(securityIdRaw);
    } catch (error) {
      issues.push(issue(file, "SECURITY_ID_INVALID", subject, String(error.message)));
      continue;
    }
    if (securityId !== `IN:ISIN:${isinRaw.toUpperCase()}`) {
      issues.push(issue(file, "ISSUER_KEY_CONFLICT", subject, "securityId does not match its ISIN"));
      continue;
    }
    if (seenSecurityIds.has(securityId)) {
      issues.push(issue(file, "DUPLICATE_SECURITY", subject, "security appears more than once"));
      continue;
    }
    seenSecurityIds.add(securityId);
    const duplicateIsin = seenIsins.get(isinRaw.toUpperCase());
    if (duplicateIsin !== void 0) {
      issues.push(issue(file, "DUPLICATE_ISIN", subject, `ISIN already belongs to ${duplicateIsin}`));
      continue;
    }
    seenIsins.set(isinRaw.toUpperCase(), securityId);
    const issuerIdRaw = readString(record, "issuerId");
    if (issuerIdRaw === null || !issuerById.has(issuerIdRaw)) {
      issues.push(issue(file, "UNKNOWN_ISSUER", subject, `issuer "${String(issuerIdRaw)}" is not in the roster`));
      continue;
    }
    const instrumentType = readString(record, "instrumentType") ?? "EQUITY";
    if (!INSTRUMENT_TYPES.includes(instrumentType)) {
      issues.push(issue(file, "INVALID_INSTRUMENT_TYPE", subject, `"${instrumentType}" is not a known instrument class`));
      continue;
    }
    const status = readString(record, "status") ?? (instrumentType === "EQUITY" ? "ASSESSABLE" : "OUT_OF_SCOPE");
    if (status !== "ASSESSABLE" && status !== "OUT_OF_SCOPE" && status !== "INELIGIBLE") {
      issues.push(issue(file, "INVALID_STATUS", subject, `status "${status}" is not a known security status`));
      continue;
    }
    if (status === "ASSESSABLE" && instrumentType !== "EQUITY") {
      issues.push(
        issue(file, "ASSESSABLE_NON_EQUITY", subject, `a ${instrumentType} security may not be marked ASSESSABLE in v1`)
      );
      continue;
    }
    const industryRaw = record.industryClassification;
    let industryClassification = null;
    if (industryRaw !== void 0 && industryRaw !== null) {
      const tier = (value) => typeof value === "string" && value.trim() !== "" && value.trim().length <= 128 ? value.trim() : null;
      const ic = isPlainObject(industryRaw) ? industryRaw : null;
      const macroEconomy = ic === null ? null : tier(ic.macroEconomy);
      const icSector = ic === null ? null : tier(ic.sector);
      const icIndustry = ic === null ? null : tier(ic.industry);
      const icBasic = ic === null ? null : tier(ic.basicIndustry);
      const icAsOf = ic === null ? null : readString(ic, "classificationAsOf");
      if (ic === null || ic.taxonomy !== "NSE_INDUSTRY_CLASSIFICATION" || icAsOf === null || !isIsoCalendarDate(icAsOf) || macroEconomy === null || icSector === null || icIndustry === null || icBasic === null) {
        issues.push(
          issue(
            file,
            "INDUSTRY_CLASSIFICATION_INVALID",
            subject,
            'industryClassification must be {taxonomy:"NSE_INDUSTRY_CLASSIFICATION", classificationAsOf:YYYY-MM-DD, macroEconomy, sector, industry, basicIndustry} with all four tiers non-empty'
          )
        );
        continue;
      }
      industryClassification = {
        taxonomy: "NSE_INDUSTRY_CLASSIFICATION",
        classificationAsOf: icAsOf,
        macroEconomy,
        sector: icSector,
        industry: icIndustry,
        basicIndustry: icBasic
      };
    }
    securities.push({
      securityId,
      issuerId: issuerIdRaw,
      isin: isinRaw.toUpperCase(),
      instrumentType,
      status,
      statusReason: readString(record, "statusReason"),
      industryClassification
    });
  }
  for (const issuer of issuers) {
    if (issuer.equityIsin === null) continue;
    const owns = securities.some(
      (security) => security.issuerId === issuer.issuerId && security.isin === issuer.equityIsin
    );
    if (!owns) {
      issues.push(
        issue(
          file,
          "ISSUER_KEY_CONFLICT",
          issuer.issuerId,
          `declares equity ISIN ${issuer.equityIsin} but no security with that ISIN belongs to it`
        )
      );
    }
  }
  if (issues.length > 0 || rosterLabel === null) return { roster: null, issues };
  return {
    roster: {
      schemaVersion: IDENTITY_SCHEMA,
      rosterLabel,
      issuers,
      securities
    },
    issues
  };
}
function normalizeSourceListingSeries(exchange, rawSeries) {
  if (typeof rawSeries !== "string") return null;
  const canonical = rawSeries.trim().toUpperCase();
  if (canonical === "") return null;
  if (!isKnownListingSeries(canonical)) return null;
  if (!isListingSeriesForExchange(exchange, canonical)) return null;
  return { series: canonical, rawSeries };
}
var RAW_SERIES_FIELDS = ["series", "group"];
function validateListingMap(text, roster) {
  const file = "listing-map.json";
  const issues = [];
  const root = readRootObject(text, file, issues);
  if (root === null) return { listingMap: null, issues };
  if (root.schemaVersion !== IDENTITY_SCHEMA) {
    issues.push(issue(file, "SCHEMA_MISMATCH", file, `expected ${IDENTITY_SCHEMA}`));
    return { listingMap: null, issues };
  }
  const rawEntries = readRequiredArray(root, "entries", file, "entries", issues);
  if (rawEntries === null) return { listingMap: null, issues };
  if (rawEntries.length === 0) {
    issues.push(
      issue(
        file,
        "EMPTY_LISTING_MAP",
        "entries",
        "listing-map.json must contain at least one listing entry; empty placeholder listing maps are not operational identity data"
      )
    );
    return { listingMap: null, issues };
  }
  const securityById = new Map(roster.securities.map((security) => [security.securityId, security]));
  const entries = [];
  const byKey = /* @__PURE__ */ new Map();
  for (const [index, raw] of rawEntries.entries()) {
    if (!isPlainObject(raw)) {
      issues.push(
        issue(
          file,
          "INVALID_RECORD_TYPE",
          `entries[${index}]`,
          `listing entry must be a JSON object, received ${describeValueKind(raw)}`
        )
      );
      continue;
    }
    const record = raw;
    const subject = readString(record, "listingId") ?? `entries[${index}]`;
    const listingIdRaw = readString(record, "listingId");
    if (listingIdRaw === null) {
      issues.push(issue(file, "LISTING_ID_MISSING", subject, "listingId is required"));
      continue;
    }
    let listingId2;
    try {
      listingId2 = parseListingId(listingIdRaw);
    } catch (error) {
      issues.push(
        issue(file, error instanceof IdError ? error.code : "LISTING_ID_INVALID", subject, String(error.message))
      );
      continue;
    }
    const parts = listingId2.split(":");
    const exchange = parts[1];
    const symbol = parts[2];
    const series = parts[3];
    const instrumentType = parts[4];
    if (!EXCHANGES.includes(exchange)) {
      issues.push(issue(file, "EXCHANGE_NOT_SUPPORTED", subject, exchange));
      continue;
    }
    if (!isKnownListingSeries(series)) {
      issues.push(issue(file, "INVALID_SERIES", subject, series));
      continue;
    }
    if (!isListingSeriesForExchange(exchange, series)) {
      issues.push(
        issue(
          file,
          "INVALID_SERIES_FOR_EXCHANGE",
          subject,
          `series ${series} is not a ${exchange} listing series (allowed: ${(listingSeriesForExchange(exchange) ?? []).join(", ")})`
        )
      );
      continue;
    }
    if (listingId2 !== listingId({ exchange, symbol, series, instrumentType })) {
      issues.push(issue(file, "LISTING_ID_INVALID", subject, "listingId is not in canonical form"));
      continue;
    }
    const securityIdRaw = readString(record, "securityId");
    const security = securityIdRaw === null ? void 0 : securityById.get(securityIdRaw);
    if (security === void 0) {
      issues.push(issue(file, "UNKNOWN_SECURITY", subject, `security "${String(securityIdRaw)}" is not in the roster`));
      continue;
    }
    if (security.instrumentType !== instrumentType) {
      issues.push(
        issue(file, "INSTRUMENT_MISMATCH", subject, `listing declares ${instrumentType} but the security is ${security.instrumentType}`)
      );
      continue;
    }
    const effectiveFrom = readString(record, "effectiveFrom");
    const effectiveToRaw = record.effectiveTo;
    if (effectiveToRaw !== void 0 && effectiveToRaw !== null && typeof effectiveToRaw !== "string") {
      issues.push(issue(file, "INVALID_DATE", subject, "effectiveTo must be a YYYY-MM-DD date string or null"));
      continue;
    }
    const effectiveTo = readString(record, "effectiveTo");
    if (effectiveFrom === null) {
      issues.push(issue(file, "EFFECTIVE_FROM_MISSING", subject, "effectiveFrom is required"));
      continue;
    }
    if (!isIsoCalendarDate(effectiveFrom)) {
      issues.push(issue(file, "INVALID_DATE", subject, `effectiveFrom "${effectiveFrom}" is not a valid YYYY-MM-DD date`));
      continue;
    }
    if (effectiveTo !== null && !isIsoCalendarDate(effectiveTo)) {
      issues.push(issue(file, "INVALID_DATE", subject, `effectiveTo "${effectiveTo}" is not a valid YYYY-MM-DD date`));
      continue;
    }
    if (effectiveTo !== null && effectiveTo < effectiveFrom) {
      issues.push(issue(file, "WINDOW_INVERTED", subject, `${effectiveFrom}..${effectiveTo}`));
      continue;
    }
    const rawSeriesField = RAW_SERIES_FIELDS.map((field) => record[field]).find(
      (value) => typeof value === "string" && value !== ""
    );
    let rawSeries;
    if (rawSeriesField !== void 0) {
      const normalized = normalizeSourceListingSeries(exchange, rawSeriesField);
      if (normalized === null) {
        issues.push(
          issue(
            file,
            "SERIES_NOT_VALID_FOR_EXCHANGE",
            subject,
            `raw source series "${rawSeriesField}" does not normalize to a ${exchange} listing series`
          )
        );
        continue;
      }
      if (normalized.series !== series) {
        issues.push(
          issue(
            file,
            "SERIES_CONFLICT",
            subject,
            `raw source series "${rawSeriesField}" normalizes to ${normalized.series} but the listing id declares ${series}`
          )
        );
        continue;
      }
      if (normalized.rawSeries !== series) rawSeries = normalized.rawSeries;
    }
    const variantsRaw = record.seriesVariants;
    let seriesVariants;
    if (variantsRaw !== void 0) {
      if (!Array.isArray(variantsRaw)) {
        issues.push(issue(file, "INVALID_SERIES_VARIANTS", subject, "seriesVariants must be an array of broker-observation series strings"));
        continue;
      }
      const cleaned = [];
      const seen = /* @__PURE__ */ new Set();
      let ok = true;
      for (const member of variantsRaw) {
        if (typeof member !== "string") {
          issues.push(issue(file, "INVALID_SERIES_VARIANTS", subject, "each seriesVariants member must be a string"));
          ok = false;
          break;
        }
        const variant = member.trim().toUpperCase();
        if (!/^[A-Z0-9]{1,4}$/.test(variant)) {
          issues.push(issue(file, "INVALID_SERIES_VARIANTS", subject, `broker series variant "${member}" is not a 1-4 character alphanumeric code`));
          ok = false;
          break;
        }
        if (variant === series) {
          issues.push(issue(file, "INVALID_SERIES_VARIANTS", subject, "a seriesVariants member equals the listing own series; declared variants must differ from it"));
          ok = false;
          break;
        }
        if (seen.has(variant)) {
          issues.push(issue(file, "INVALID_SERIES_VARIANTS", subject, `duplicate seriesVariants member "${variant}"`));
          ok = false;
          break;
        }
        seen.add(variant);
        cleaned.push(variant);
      }
      if (!ok) continue;
      seriesVariants = cleaned;
    }
    const symbolVariantsRaw = record.symbolVariants;
    let symbolVariants;
    if (symbolVariantsRaw !== void 0) {
      if (!Array.isArray(symbolVariantsRaw)) {
        issues.push(issue(file, "INVALID_SYMBOL_VARIANTS", subject, "symbolVariants must be an array of broker-observation symbol strings"));
        continue;
      }
      const cleanedSymbols = [];
      const seenSymbols = /* @__PURE__ */ new Set();
      let ok = true;
      for (const member of symbolVariantsRaw) {
        if (typeof member !== "string") {
          issues.push(issue(file, "INVALID_SYMBOL_VARIANTS", subject, "each symbolVariants member must be a string"));
          ok = false;
          break;
        }
        const variant = member.trim().toUpperCase();
        if (!/^[A-Z0-9&\-]{1,32}$/.test(variant)) {
          issues.push(issue(file, "INVALID_SYMBOL_VARIANTS", subject, `broker symbol variant "${member}" is not a 1-32 character listing symbol`));
          ok = false;
          break;
        }
        if (variant === symbol) {
          issues.push(issue(file, "INVALID_SYMBOL_VARIANTS", subject, "a symbolVariants member equals the listing own symbol; declared variants must differ from it"));
          ok = false;
          break;
        }
        if (seenSymbols.has(variant)) {
          issues.push(issue(file, "INVALID_SYMBOL_VARIANTS", subject, `duplicate symbolVariants member "${variant}"`));
          ok = false;
          break;
        }
        seenSymbols.add(variant);
        cleanedSymbols.push(variant);
      }
      if (!ok) continue;
      symbolVariants = cleanedSymbols;
    }
    const bseScripRaw = record.bseScripCode;
    let bseScripCode;
    if (bseScripRaw !== void 0 && bseScripRaw !== null) {
      if (typeof bseScripRaw !== "string" || !/^\d{6}$/.test(bseScripRaw)) {
        issues.push(issue(file, "BSE_SCRIP_INVALID", subject, `bseScripCode "${String(bseScripRaw)}" is not a six-digit BSE scrip code`));
        continue;
      }
      if (exchange !== "BSE") {
        issues.push(issue(file, "BSE_SCRIP_ON_NON_BSE", subject, "bseScripCode is a BSE venue identifier and must not appear on a non-BSE listing"));
        continue;
      }
      if (bseScripRaw !== symbol) {
        issues.push(issue(file, "BSE_SCRIP_SYMBOL_MISMATCH", subject, `bseScripCode ${bseScripRaw} does not equal the governed BSE symbol ${symbol}`));
        continue;
      }
      bseScripCode = bseScripRaw;
    }
    const entry = {
      listingId: listingId2,
      securityId: security.securityId,
      issuerId: security.issuerId,
      exchange,
      symbol,
      series,
      instrumentType,
      effectiveFrom,
      effectiveTo,
      sourceRef: readString(record, "sourceRef") ?? "listing-map",
      ...rawSeries === void 0 ? {} : { rawSeries },
      ...seriesVariants === void 0 ? {} : { seriesVariants },
      ...symbolVariants === void 0 ? {} : { symbolVariants },
      ...bseScripCode === void 0 ? {} : { bseScripCode }
    };
    entries.push(entry);
    const bucket = byKey.get(listingId2) ?? [];
    bucket.push(entry);
    byKey.set(listingId2, bucket);
  }
  for (const [key, bucket] of byKey) {
    const sorted = [...bucket].sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
    for (let i = 1; i < sorted.length; i += 1) {
      const previous = sorted[i - 1];
      const current = sorted[i];
      const previousEnd = previous.effectiveTo ?? "9999-12-31";
      if (current.effectiveFrom <= previousEnd) {
        issues.push(
          issue(file, "AMBIGUOUS_LISTING", key, `overlapping windows ${previous.effectiveFrom}..${previousEnd} and ${current.effectiveFrom}..`)
        );
      }
    }
  }
  if (issues.length > 0) return { listingMap: null, issues };
  return { listingMap: { schemaVersion: IDENTITY_SCHEMA, entries }, issues };
}
function validateCorporateActionTable(text, roster) {
  const file = "corporate-actions.json";
  const issues = [];
  const root = readRootObject(text, file, issues);
  if (root === null) return { table: null, issues };
  if (root.schemaVersion !== IDENTITY_SCHEMA) {
    issues.push(issue(file, "SCHEMA_MISMATCH", file, `expected ${IDENTITY_SCHEMA}`));
    return { table: null, issues };
  }
  const rawActions = readRequiredArray(root, "actions", file, "actions", issues);
  if (rawActions === null) return { table: null, issues };
  const coverageDeclared = Object.prototype.hasOwnProperty.call(root, "coverage");
  const rawCoverage = !coverageDeclared ? [] : Array.isArray(root.coverage) ? root.coverage : null;
  if (rawCoverage === null) {
    issues.push(issue(file, "INVALID_ARRAY_TYPE", "coverage", "optional coverage field must be an array when supplied"));
    return { table: null, issues };
  }
  const coverageResult = validateCorporateActionCoverage(rawCoverage, roster);
  issues.push(...coverageResult.issues);
  const actionsResult = validateCorporateActionRecords(rawActions, new Set(roster.issuers.map((issuer) => issuer.issuerId)));
  issues.push(...actionsResult.issues);
  if (actionsResult.table === null || issues.length > 0) return { table: null, issues };
  return {
    table: coverageDeclared ? { ...actionsResult.table, coverage: coverageResult.coverage } : actionsResult.table,
    issues
  };
}
function validateCorporateActionCoverage(rawCoverage, roster) {
  const file = "corporate-actions.json";
  const issues = [];
  const coverage = [];
  const seen = /* @__PURE__ */ new Set();
  for (const [index, raw] of rawCoverage.entries()) {
    const subject = `coverage[${index}]`;
    if (!isPlainObject(raw)) {
      issues.push(issue(file, "INVALID_RECORD_TYPE", subject, "coverage record must be an object"));
      continue;
    }
    const issuerId = readString(raw, "issuerId");
    const securityId = readString(raw, "securityId");
    const coveredFrom = readString(raw, "coveredFrom");
    const coveredThrough = readString(raw, "coveredThrough");
    const checkedAt = readString(raw, "checkedAt");
    const sourceRef = readString(raw, "sourceRef");
    const status = readString(raw, "status");
    if (issuerId === null || securityId === null || coveredFrom === null || coveredThrough === null || checkedAt === null || sourceRef === null || status === null) {
      issues.push(issue(file, "COVERAGE_INCOMPLETE", subject, "issuerId, securityId, coveredFrom, coveredThrough, checkedAt, sourceRef, and status are required"));
      continue;
    }
    const security = roster.securities.find((entry) => entry.securityId === securityId && entry.issuerId === issuerId && entry.instrumentType === "EQUITY");
    if (roster.issuers.every((entry) => entry.issuerId !== issuerId) || security === void 0) {
      issues.push(issue(file, "COVERAGE_IDENTITY_MISMATCH", subject, "coverage issuer/security pair must identify one roster equity security"));
      continue;
    }
    if (!isIsoCalendarDate(coveredFrom) || !isIsoCalendarDate(coveredThrough) || coveredFrom > coveredThrough) {
      issues.push(issue(file, "COVERAGE_DATE_INVALID", subject, "coverage window must be ordered valid YYYY-MM-DD dates"));
      continue;
    }
    if (!isIsoInstant(checkedAt) || checkedAt.slice(0, 10) < coveredThrough) {
      issues.push(issue(file, "COVERAGE_CHECK_TIME_INVALID", subject, "checkedAt must be an ISO instant on or after coveredThrough"));
      continue;
    }
    if (status !== "COMPLETE") {
      issues.push(issue(file, "COVERAGE_NOT_COMPLETE", subject, "only explicit COMPLETE coverage is admissible for W-33"));
      continue;
    }
    const key = `${issuerId}\0${securityId}`;
    if (seen.has(key)) {
      issues.push(issue(file, "COVERAGE_DUPLICATE", subject, "only one exact issuer/security coverage row is permitted"));
      continue;
    }
    seen.add(key);
    coverage.push({ issuerId, securityId, coveredFrom, coveredThrough, checkedAt, sourceRef, status: "COMPLETE" });
  }
  return { coverage, issues };
}
function validateCorporateActionRecords(rawActions, issuerIds) {
  const file = "corporate-actions.json";
  const issues = [];
  const actions = [];
  const seen = /* @__PURE__ */ new Set();
  for (const [index, raw] of rawActions.entries()) {
    if (!isPlainObject(raw)) {
      issues.push(
        issue(
          file,
          "INVALID_RECORD_TYPE",
          `actions[${index}]`,
          `corporate action record must be a JSON object, received ${describeValueKind(raw)}`
        )
      );
      continue;
    }
    const record = raw;
    const subject = readString(record, "actionId") ?? `actions[${index}]`;
    const actionId = readString(record, "actionId");
    const type = readString(record, "type");
    const effectiveDate = readString(record, "effectiveDate");
    const subjectIssuerId = readString(record, "subjectIssuerId");
    if (actionId === null || type === null || effectiveDate === null || subjectIssuerId === null) {
      issues.push(issue(file, "ACTION_INCOMPLETE", subject, "actionId, type, effectiveDate and subjectIssuerId are required"));
      continue;
    }
    if (!isIsoCalendarDate(effectiveDate)) {
      issues.push(issue(file, "INVALID_DATE", subject, `effectiveDate "${effectiveDate}" is not a valid YYYY-MM-DD date`));
      continue;
    }
    if (seen.has(actionId)) {
      issues.push(issue(file, "DUPLICATE_ACTION", subject, "actionId appears more than once"));
      continue;
    }
    seen.add(actionId);
    if (!CORPORATE_ACTION_TYPES.has(type)) {
      issues.push(issue(file, "UNKNOWN_ACTION_TYPE", subject, type));
      continue;
    }
    if (!issuerIds.has(subjectIssuerId)) {
      issues.push(issue(file, "UNKNOWN_ISSUER", subject, `subject issuer ${subjectIssuerId} is not in the roster`));
      continue;
    }
    if (record.perShareComparable !== void 0 && typeof record.perShareComparable !== "boolean") {
      issues.push(issue(file, "INVALID_FIELD_TYPE", subject, "perShareComparable must be a boolean"));
      continue;
    }
    const adjustmentFactorRaw = record.adjustmentFactor;
    if (adjustmentFactorRaw !== void 0 && adjustmentFactorRaw !== null && (typeof adjustmentFactorRaw !== "number" || !Number.isFinite(adjustmentFactorRaw))) {
      issues.push(issue(file, "INVALID_FACTOR", subject, "adjustmentFactor must be a finite number or null"));
      continue;
    }
    const adjustmentFactor = typeof adjustmentFactorRaw === "number" ? adjustmentFactorRaw : null;
    if (adjustmentFactor !== null && adjustmentFactor <= 0) {
      issues.push(issue(file, "INVALID_FACTOR", subject, "adjustmentFactor must be greater than zero"));
      continue;
    }
    const rawSuccessors = readRequiredArray(record, "successors", file, `${subject}.successors`, issues);
    if (rawSuccessors === null) {
      continue;
    }
    let successorInvalid = false;
    const successors = rawSuccessors.map((successor) => {
      if (!isPlainObject(successor)) {
        successorInvalid = true;
        return { issuerId: "", ratio: Number.NaN };
      }
      return {
        issuerId: readString(successor, "issuerId") ?? "",
        ratio: typeof successor.ratio === "number" && Number.isFinite(successor.ratio) ? successor.ratio : Number.NaN
      };
    });
    if (successorInvalid || successors.some((successor) => successor.issuerId === "" || !Number.isFinite(successor.ratio))) {
      issues.push(issue(file, "SUCCESSOR_INVALID", subject, "each successor needs an issuerId and a numeric ratio"));
      continue;
    }
    if (successors.some((successor) => successor.ratio <= 0) || new Set(successors.map((successor) => successor.issuerId)).size !== successors.length) {
      issues.push(issue(file, "SUCCESSOR_INVALID", subject, "successor ratios must be positive and issuerIds distinct"));
      continue;
    }
    if (successors.length > 0) {
      const total = successors.reduce((sum, successor) => sum + successor.ratio, 0);
      if (Math.abs(total - 1) > 1e-6) {
        issues.push(issue(file, "SUCCESSOR_WEIGHTS_DO_NOT_RECONCILE", subject, `ratios sum to ${total}, expected 1`));
        continue;
      }
    }
    if ((type === "MERGER" || type === "DEMERGER") && successors.length === 0) {
      issues.push(issue(file, "SUCCESSORS_REQUIRED", subject, `${type} requires successor mappings`));
      continue;
    }
    actions.push({
      actionId,
      type,
      effectiveDate,
      subjectIssuerId,
      subjectSecurityId: readString(record, "subjectSecurityId"),
      perShareComparable: record.perShareComparable === true,
      adjustmentFactor,
      factorBasis: readString(record, "factorBasis"),
      successors,
      sourceRef: readString(record, "sourceRef") ?? "corporate-actions"
    });
  }
  if (issues.length > 0) return { table: null, issues };
  return { table: { schemaVersion: IDENTITY_SCHEMA, actions }, issues };
}
function loadIdentitySources(texts) {
  const issues = [];
  const rosterResult = validateRoster(texts.roster);
  issues.push(...rosterResult.issues);
  if (rosterResult.roster === null) {
    issues.push(...precheckListingMapContainer(texts.listingMap));
    issues.push(...precheckCorporateActionContainer(texts.corporateActions));
    return { available: false, issues };
  }
  const roster = rosterResult.roster;
  const listingResult = validateListingMap(texts.listingMap, roster);
  issues.push(...listingResult.issues);
  const actionResult = validateCorporateActionTable(texts.corporateActions, roster);
  issues.push(...actionResult.issues);
  if (listingResult.listingMap === null || actionResult.table === null) return { available: false, issues };
  const rosterDigest = digestOf(roster);
  const listingMapDigest = digestOf(listingResult.listingMap);
  const corporateActionTableDigest = digestOf(actionResult.table);
  return {
    available: true,
    sources: {
      roster,
      listingMap: listingResult.listingMap,
      corporateActionTable: actionResult.table,
      versions: {
        rosterVersion: rosterDigest,
        listingMapVersion: listingMapDigest,
        corporateActionTableVersion: corporateActionTableDigest,
        rosterDigest,
        listingMapDigest,
        corporateActionTableDigest
      },
      rosterDataClass: texts.dataClass ?? (/synthetic/i.test(roster.rosterLabel) ? "SYNTHETIC_FIXTURE" : "OPERATOR_SUPPLIED"),
      sourceSummary: {
        issuerCount: roster.issuers.length,
        securityCount: roster.securities.length,
        listingCount: listingResult.listingMap.entries.length,
        corporateActionCount: actionResult.table.actions.length,
        corporateActionsEmpty: actionResult.table.actions.length === 0
      }
    }
  };
}
var IDENTITY_FILE_NAMES = Object.freeze({
  roster: "eligible-roster.json",
  listingMap: "listing-map.json",
  corporateActions: "corporate-actions.json"
});

// src/investment/ingestion/bankingV3IdentityReviewExport.ts
var names = ["eligible-roster.json", "listing-map.json", "corporate-actions.json"];
var inside = (parent, child) => {
  const r = (0, import_node_path.relative)(parent, child);
  return r === "" || !(0, import_node_path.isAbsolute)(r) && r !== ".." && !r.startsWith(`..${import_node_path.sep}`);
};
function dir(path) {
  const p = (0, import_node_path.resolve)(path), s = (0, import_node_fs.lstatSync)(p);
  if (!s.isDirectory() || s.isSymbolicLink()) throw new Error("Expected a non-symlink directory");
  return (0, import_node_fs.realpathSync)(p);
}
function copySource(path) {
  const s = (0, import_node_fs.lstatSync)(path);
  if (!s.isFile() || s.isSymbolicLink() || s.nlink !== 1 || s.size > 10 * 1024 * 1024) throw new Error("Identity source must be an independent regular file at most 10 MiB");
  const bytes = (0, import_node_fs.readFileSync)(path);
  if (bytes.length !== s.size || bytes.length > 10 * 1024 * 1024) throw new Error("Identity source changed during inspection");
  return bytes;
}
var hash = (bytes) => (0, import_node_crypto2.createHash)("sha256").update(bytes).digest("hex");
function exportBankingV3IdentityReview(options) {
  const root = dir(options.dataRoot), investment = dir((0, import_node_path.join)(root, "investment")), identity = dir((0, import_node_path.join)(investment, "identity"));
  if (!inside(root, investment) || !inside(investment, identity)) throw new Error("Identity source must be inside the requested runtime");
  const requested = (0, import_node_path.resolve)(options.outputDir), parent = dir((0, import_node_path.dirname)(requested)), target = (0, import_node_path.join)(parent, (0, import_node_path.basename)(requested));
  if (inside(root, target) || inside(target, root)) throw new Error("Review output and runtime must be disjoint");
  const source = names.map((name) => copySource((0, import_node_path.join)(identity, name)));
  const load = (bytes) => loadIdentitySources({ roster: bytes[0].toString("utf8"), listingMap: bytes[1].toString("utf8"), corporateActions: bytes[2].toString("utf8") });
  const parsed = load(source);
  if (!parsed.available) throw new Error("Installed identity sources failed governed validation");
  const rechecked = names.map((name) => copySource((0, import_node_path.join)(identity, name)));
  if (source.some((bytes, i) => !bytes.equals(rechecked[i]))) throw new Error("Identity changed during inspection; no output created");
  (0, import_node_fs.mkdirSync)(target, { mode: 448 });
  try {
    names.forEach((name, i) => (0, import_node_fs.writeFileSync)((0, import_node_path.join)(target, name), source[i], { flag: "wx", mode: 384 }));
    const output = names.map((name) => copySource((0, import_node_path.join)(target, name)));
    const after = names.map((name) => copySource((0, import_node_path.join)(identity, name)));
    if (source.some((bytes, i) => !bytes.equals(output[i]) || !bytes.equals(after[i]))) throw new Error("Identity changed during copy");
    const validated = load(output);
    if (!validated.available || JSON.stringify(validated.sources.versions) !== JSON.stringify(parsed.sources.versions)) throw new Error("Copied identity failed governed validation");
    const receipt = {
      schema: "IIPS_BANKING_V3_IDENTITY_REVIEW_EXPORT_V1",
      files: names.map((name, i) => ({ name, sha256: hash(source[i]) })),
      versions: parsed.sources.versions,
      dataClass: parsed.sources.rosterDataClass,
      state: "IDENTITY_COPY_NOT_A_BACKUP_OR_ADMISSION",
      pinState: "NOT_INSPECTED",
      consumerDiscovery: "NOT_PERFORMED",
      runtimeWrites: false
    };
    (0, import_node_fs.writeFileSync)((0, import_node_path.join)(target, "review-receipt.json"), `${JSON.stringify(receipt, null, 2)}
`, { flag: "wx", mode: 384 });
    return {
      state: "IDENTITY_COPY_CREATED_FOR_REVIEW_NOT_ADMITTED",
      outputDir: target,
      files: [...names, "review-receipt.json"],
      dataClass: receipt.dataClass,
      versions: receipt.versions,
      runtimeWrites: false,
      backup: "NOT_COMPLETE",
      activePin: "NOT_INSPECTED",
      caveat: "This explicit copy may contain personal information. Share it only with the intended reviewer. It does not establish trusted custody, consumer coverage, authorization, restore readiness or permission to write."
    };
  } catch (error) {
    throw new Error(`Review copy incomplete; new folder retained for inspection: ${target}. ${error instanceof Error ? error.message : String(error)}`);
  }
}

// src/investment/cli/export-banking-v3-identity-review.ts
function exportIdentityReviewFromArgs(args) {
  const keys = ["--data-root", "--output"];
  if (args.length !== 4) throw new Error("Exactly --data-root and --output are required");
  const m = /* @__PURE__ */ new Map();
  for (let i = 0; i < args.length; i += 2) {
    const k = args[i], v = args[i + 1];
    if (!k || !v || v.startsWith("--") || !keys.includes(k) || m.has(k)) throw new Error("Invalid or repeated argument");
    m.set(k, v);
  }
  if (keys.some((k) => !m.has(k))) throw new Error("Required argument missing");
  return exportBankingV3IdentityReview({ dataRoot: m.get("--data-root"), outputDir: m.get("--output") });
}
function run(args) {
  try {
    console.log(JSON.stringify(exportIdentityReviewFromArgs(args), null, 2));
    return 0;
  } catch (e) {
    console.error(e instanceof Error ? e.message : "Identity review export failed");
    return 1;
  }
}
if (require.main === module) process.exitCode = run(process.argv.slice(2));
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  exportIdentityReviewFromArgs,
  run
});
