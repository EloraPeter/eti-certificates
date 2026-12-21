import test from "node:test";
import assert from "node:assert/strict";
import { parseVerificationInput } from "../lib/certificates/verificationInput.ts";

test("normalizes certificate numbers", () => {
  assert.deepEqual(parseVerificationInput("  eti-cert-2026-00001 "), { kind: "number", value: "ETI-CERT-2026-00001" });
});

test("recognizes a verification code", () => {
  const code = "ABCDEF0123456789ABCDEF0123456789";
  assert.deepEqual(parseVerificationInput(code), { kind: "token", value: code.toLowerCase() });
});

test("rejects empty and malformed input", () => {
  assert.equal(parseVerificationInput("").kind, "invalid");
  assert.equal(parseVerificationInput("not a certificate").kind, "invalid");
  assert.equal(parseVerificationInput("A".repeat(81)).kind, "invalid");
});
