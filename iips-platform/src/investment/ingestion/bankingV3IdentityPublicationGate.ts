/**
 * A dataset digest is not an issuer-identity roster pin. The runtime may also have
 * consumers with separately pinned expectedDatasetDigest values. Until the installed
 * consumer(s), their pin update and rollback are established, real publication is
 * not safe. This is an unconditional product gate, not an operator-overridable flag.
 */
export function assertBankingV3IdentityPublicationReady(): never {
  throw new Error('Q2 execution disabled: a compatible installed identity/dataset-pin update and rollback have not been established; no dataset was written');
}
