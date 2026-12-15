# Permit Signature Scheme

Historical reference for the `AuthorizedTransitionSpec.signature` format. **This legacy signing path is retired.** The historical key is revoked; this document must not be used to authenticate or authorize any signature made under it.

## Overview

The historical design signed the canonical JSON body. With a trusted, non-revoked key and applicable contract it was intended to establish:

1. **Authenticity** — the permit was issued by AtlaSent, not a third party.
2. **Integrity** — the `from_state`, `to_state`, `authorized_trajectory`, `authority_basis`, and `execution_binding` have not been modified.
3. **Non-repudiation** — a specific key ID (`kid`) identifies which signing key was used, supporting rotation audits.

## Key Types

| Key ID pattern | Algorithm | Use |
|---|---|---|
| `permit-signing-v1` | Ed25519 | Historical only — revoked; never accepted |
| `cosign-v1` | ECDSA P-256 | Container image / artifact signatures (see `cosign.pub`) |

## Historical signing format (not an active signing procedure)

### 1. Canonical Body

The payload signed is the UTF-8 JSON encoding of the spec body **without** the `signature` field, with keys sorted alphabetically and no extra whitespace:

```json
{
  "authority_basis": { ... },
  "authorized_trajectory": { ... },
  "execution_binding": { ... },
  "from_state": { ... },
  "id": "ats_01JXYZ...",
  "issued_at": "2026-05-30T14:00:00Z",
  "to_state": { ... },
  "ttl_seconds": 3600
}
```

> Keys are sorted at every nesting level. Arrays preserve their original order.

### 2. Hashing

SHA-256 is computed over the canonical JSON bytes:

```
digest = SHA-256(canonical_json_utf8)
```

### 3. Signing

The digest is signed with Ed25519:

```
signature_bytes = Ed25519Sign(private_key, digest)
```

The resulting `signature` field in the spec is:

```json
"signature": {
  "alg": "ed25519",
  "kid": "permit-signing-v1",
  "sig": "<base64url(signature_bytes)>"
}
```

## Verification procedure — current boundary

The former standalone permit-signing JWKS is retired and intentionally
contains no keys. A signature with the historical `permit-signing-v1`
KID is unverified, regardless of its stated signing time. Do not accept it
using a cached JWKS, a pinned public key, or a supplied public key.

For supported current permit formats, use the [AtlaSent SDK](https://github.com/AtlaSent/atlasent-sdk)
and the signed canonical [trust-root index](https://keys.atlasent.io/.well-known/atlasent-trust-root.json).
Validate its signature and expiry, the resource digests and signatures,
and the [revocation ledger](https://keys.atlasent.io/.well-known/atlasent-revocations.json).
Select the exact KID only if the key is non-revoked, valid for the relevant
time and tenant, has the required role and algorithm, and has the expected
key material. Reject unknown or revoked KIDs and any unverifiable trust
snapshot. A valid signature is not by itself authority to execute; the
runtime permit verification and binding checks remain mandatory.

Do not treat the currently published R2 permit key as a replacement signer
for the historical format without separate evidence of that contract.

## Key rotation

Publish current public keys only through the governed trust-root workflow.
On revocation, update both the signed canonical verifier-keys document
and revocation ledger; do not reintroduce material into the retired JWKS.
A new active signer must be qualified by its actual signing contract before
publication.

## Compliance Artifact Signatures

`ComplianceComparisonArtifact` carries two signatures:

| Field | Signed by | Covers |
|---|---|---|
| `spec_signature` | AtlaSent authorization system | `authorized_trajectory` + `from_state` + `to_state` |
| `trace_signature` | AtlaSent execution system | `execution_trace` + `fidelity_score` + `deviation_events` |

This describes the historical design only, not evidence that either signature is accepted today.

## Trust Root

The signed canonical trust-root index and resources govern the published verification material:

- `cosign.pub` — container image signing key (Sigstore cosign)
- `.well-known/atlasent-verifier-keys.json` and `.well-known/atlasent-revocations.json` — signed canonical records
- `docs/permit-signing-keys.json` — retired compatibility JWKS (empty)
- `docs/permit-signature-scheme.md` — this document

The repository is protected: direct pushes to `main` are prohibited and all changes require a signed commit from an authorized maintainer.
