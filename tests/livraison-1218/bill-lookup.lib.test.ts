// Règles pures de bill-lookup : npx tsx --test tests/bill-lookup.lib.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanCustomer, formatAmount, mapDbError, maskCustomer, normalizeBillOperator, parseAmount, parseBillProvider, parseDueDate, providerUrl } from "../supabase/functions/bill-lookup/lib.ts";

test("operator", () => {
  assert.equal(normalizeBillOperator(" awasr "), "AWASR");
  assert.equal(normalizeBillOperator("FRIENDI"), null);
});

test("amount: only a plain OMR number is accepted", () => {
  assert.equal(parseAmount("12.500"), 12.5);
  assert.equal(parseAmount(7), 7);
  assert.equal(parseAmount("0"), 0);
  for (const bad of ["12,500", "1e3", "-4", "12.5000", " ", "OMR 12", null, undefined, {}, NaN, Infinity, "1234567"]) assert.equal(parseAmount(bad), null, String(bad));
  assert.equal(formatAmount(12.5), "12.500");
});

test("due date", () => {
  assert.equal(parseDueDate("2026-12-31"), "2026-12-31");
  assert.equal(parseDueDate("2026-12-31T00:00:00Z"), "2026-12-31");
  assert.equal(parseDueDate("31/12/2026"), "2026-12-31");
  assert.equal(parseDueDate("31/02/2026"), null);
  assert.equal(parseDueDate("soon"), null);
  assert.equal(parseDueDate(null), null);
});

test("customer name: plain text, masked for a non-administrator", () => {
  assert.equal(cleanCustomer("  Ahmed <b>Al</b>\n Balushi "), "Ahmed b Al /b Balushi");
  assert.equal(cleanCustomer(42), null);
  assert.equal(maskCustomer("Ahmed Al Balushi"), "A*** A*** B***");
  assert.equal(maskCustomer("أحمد البلوشي"), "أ*** ا***");
  assert.equal(maskCustomer(null), null);
});

test("provider answer: found", () => {
  assert.deepEqual(parseBillProvider(200, { status: "FOUND", amount_due: "40.950", customer_name: "Ahmed Al Balushi", due_date: "30/06/2026", currency: "OMR" }),
    { kind: "found", amount: 40.95, customer: "Ahmed Al Balushi", due: "2026-06-30" });
  assert.deepEqual(parseBillProvider(200, { status: "success", amount: 17.68 }), { kind: "found", amount: 17.68, customer: null, due: null });
});

test("provider answer: nothing to pay / unknown account", () => {
  assert.deepEqual(parseBillProvider(200, { status: "NO_DUE" }), { kind: "no_due" });
  assert.deepEqual(parseBillProvider(200, { status: "OK", amount_due: "0.000" }), { kind: "no_due" });
  assert.deepEqual(parseBillProvider(200, { status: "not found" }), { kind: "not_found" });
  assert.deepEqual(parseBillProvider(404, null), { kind: "not_found" });
});

test("provider answer: every doubt is « unknown » (no amount shown)", () => {
  assert.equal(parseBillProvider(500, { status: "FOUND", amount: 5 }).kind, "unknown");
  assert.equal(parseBillProvider(401, {}).kind, "unknown");
  assert.equal(parseBillProvider(200, null).kind, "unknown");
  assert.equal(parseBillProvider(200, [{ status: "FOUND", amount: 5 }]).kind, "unknown");
  assert.equal(parseBillProvider(200, { amount: 5 }).kind, "unknown");
  assert.deepEqual(parseBillProvider(200, { status: "FOUND" }), { kind: "unknown", reason: "found_without_amount" });
  assert.deepEqual(parseBillProvider(200, { status: "FOUND", amount: "12,5" }), { kind: "unknown", reason: "invalid_amount" });
  assert.deepEqual(parseBillProvider(200, { status: "FOUND", amount: -3 }), { kind: "unknown", reason: "invalid_amount" });
  assert.deepEqual(parseBillProvider(200, { status: "FOUND", amount: 5, currency: "USD" }), { kind: "unknown", reason: "unexpected_currency" });
});

test("provider url and database errors", () => {
  assert.equal(providerUrl("https://bills.example.com/v1/inquiry"), "https://bills.example.com/v1/inquiry");
  for (const bad of ["http://bills.example.com", "https://user:pw@bills.example.com", "", null, "ftp://x", "bills.example.com"]) assert.equal(providerUrl(bad), null, String(bad));
  assert.equal(mapDbError("P0001 too_many_lookups"), "too_many_lookups");
  assert.equal(mapDbError("relation does not exist"), "server_error");
});
