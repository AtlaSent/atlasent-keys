# atlasent-keys — Public Verification Material

Public verification material and trust root for AtlaSent.

> **What this repo is (and is NOT).**
>
> **Is:** A static HTTP host serving AtlaSent's published public
> verification keys and trust-root documents. The container is an
> Nginx image that copies only the published paths (`.well-known/`,
> `cosign.pub`, `schemas/`, `docs/`) into `/usr/share/nginx/html`. Assets include `cosign.pub` (used to verify
> signed runtime artifacts) and the `.well-known/` trust-root index,
> verifier-keys JWKS, accepted Sigstore identities, and revocation list.
>
> **Is NOT:** A Key Management Service (KMS), an HSM, a secrets store,
> a private-key manager, or anything that holds, signs with, or controls
> access to private cryptographic material. Despite the repo name,
> there are **no private keys** in this repository and **no key
> management capability** in the running container.
>
> The name `atlasent-keys` is descriptive of its content (public
> verification keys — the kind anyone is expected to download and
> verify against), not its capability. AtlaSent does not hold a
> long-lived private release-signing key: production releases are signed
> with cosign **keyless** signing, where the signing identity is the
> short-lived GitHub Actions OIDC token issued through Sigstore.

## Current assets

- `cosign.pub` — public key for verifying Sigstore-signed runtime artifacts
- `.well-known/atlasent-trust-root.json` — signed canonical index of trust-root resources (each entry names its `sha256` and its `.bundle` signature)
- `.well-known/atlasent-verifier-keys.json` — R2 (permit) + R3 (audit) Ed25519 verifier-keys JWKS. Current entries are production and placeholder/historical material (see [`.well-known/README.md`](.well-known/README.md) for which is which) — **staging runtime signing keys are excluded specifically**, deliberately and never published here; see [`docs/STAGING_KEY_TRUST_POLICY.md`](docs/STAGING_KEY_TRUST_POLICY.md).
- `.well-known/atlasent-pq-verifier-keys.json` — ML-DSA-65 (post-quantum) verifier keys for the optional audit-export co-signature, as JOSE `AKP` JWKs. Kept separate from `atlasent-verifier-keys.json` so verifiers released before ML-DSA support keep loading that file unchanged. Empty until a key is published.
- `.well-known/atlasent-sigstore-identities.json` — accepted Sigstore/Fulcio signing identities
- `.well-known/atlasent-revocations.json` — revoked KIDs and signing identities
- `*.json.bundle` — cosign Sigstore bundles for each `.well-known/*.json`, produced by the publish workflow

## Used for

- supply-chain verification
- runtime artifact verification
- deployment provenance validation
- independent permit and audit-evidence verification

## How it ships

The Dockerfile is intentionally small. On top of `nginx:alpine` it adds a
read-only CORS config and copies an allowlist of published paths:
`.well-known/`, `cosign.pub`, `schemas/` and `docs/`. Nothing else in the
repository is served. `scripts/check-serve-config.sh` builds the image and
asserts both directions: published paths serve the repo's exact bytes, and
repository files return 404. Consumers (cosign, CI verifiers, deployment gates)
fetch the public verification material and validate signatures without
requiring access to AtlaSent private infrastructure.

## Where actual key management happens

Production key management is intentionally outside this public repository:

- **Release signing** uses Sigstore + GitHub OIDC keyless signing; no long-lived
  release-signing private key is stored here.
- **Tenant API keys** are issued and rotated by the AtlaSent runtime, not this repo.
- **Customer-managed KMS / HSM** integrations for customer-controlled signing
  remain in the customer's deployment boundary; this repository publishes only
  the public material needed by verifiers.

None of those paths place private keys or tenant credentials in this repository.

## Consumer starting point

See the [public documentation](https://docs.atlasent.io) and the [standalone verifier](https://github.com/AtlaSent/atlasent-verify) for the verification contract and supported checks. This repository provides public trust material, not a customer account or authorization service. Verify the signed trust-root resources and their applicable environment and revocation status; fetching a key alone does not establish its authority or the completeness of an evidence package.

## Verification ecosystem

- [`atlasent-verify`](https://github.com/Atlasent/atlasent-verify) — standalone offline audit-chain verifier
- [`atlasent-sdk`](https://github.com/Atlasent/atlasent-sdk) — public client SDKs and wire contract
- [`atlasent-action`](https://github.com/Atlasent/atlasent-action) — execution-time authorization gate for GitHub Actions

If a public verifier needs a trust root, revocation list, or published verifier
key, this repository is the public source. Product-internal runbooks and customer
configuration are deliberately not prerequisites for understanding what is
published here.
