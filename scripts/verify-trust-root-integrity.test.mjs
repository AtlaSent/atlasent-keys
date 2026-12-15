import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { runValidator } from "./verify-trust-root-integrity.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const legacy = "docs/permit-signing-keys.json";
const read = (dir, file) => JSON.parse(readFileSync(path.join(dir, file), "utf8"));
const write = (dir, file, doc) => writeFileSync(path.join(dir, file), JSON.stringify(doc));

function fixture(t) {
  const dir = mkdtempSync(path.join(tmpdir(), "trust-root-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const file of [".well-known", "docs", "cosign.pub"]) {
    cpSync(path.join(root, file), path.join(dir, file), { recursive: true });
  }
  return dir;
}
const validate = dir => runValidator({ dir, now: Date.parse("2026-12-15T00:00:00Z"), trackedFiles: [] });
const fails = (dir, code) => assert.ok(validate(dir).failures.some(x => x.code === code), code);

test("candidate: old KID is revoked in signed resource inputs and unavailable via legacy JWKS", t => {
  const dir = fixture(t);
  const jwks = read(dir, ".well-known/atlasent-verifier-keys.json");
  const ledger = read(dir, ".well-known/atlasent-revocations.json");
  const revoked = jwks.keys.find(k => k.kid === "permit-signing-v1");
  assert.equal(revoked.revoked, true);
  assert.ok(ledger.revoked_keys.some(k => k.kid === revoked.kid));
  assert.ok(!jwks.keys.some(k => !k.revoked && k.x === revoked.x));
  assert.deepEqual(read(dir, legacy).keys, []);
  assert.equal(validate(dir).ok, true);
});
test("reject reintroducing revoked key even when marked revoked", t => {
  const dir = fixture(t);
  const key = read(dir, ".well-known/atlasent-verifier-keys.json").keys.find(k => k.kid === "permit-signing-v1");
  write(dir, legacy, { status: "retired", keys: [key] });
  fails(dir, "LEGACY_PERMIT_JWKS_NOT_RETIRED");
});
test("reject alias or active key on retired JWKS", t => {
  const dir = fixture(t);
  const key = read(dir, ".well-known/atlasent-verifier-keys.json").keys.find(k => !k.revoked);
  write(dir, legacy, { status: "retired", keys: [{ ...key, kid: "alias" }] });
  fails(dir, "LEGACY_PERMIT_JWKS_NOT_RETIRED");
});
test("reject missing legacy JWKS", t => {
  const dir = fixture(t);
  rmSync(path.join(dir, legacy));
  fails(dir, "LEGACY_PERMIT_JWKS_NOT_RETIRED");
});
test("reject malformed or undeclared retirement", t => {
  const dir = fixture(t);
  write(dir, legacy, { keys: {} });
  fails(dir, "LEGACY_PERMIT_JWKS_NOT_RETIRED");
  write(dir, legacy, { keys: [] });
  fails(dir, "LEGACY_PERMIT_JWKS_NOT_RETIRED");
});
