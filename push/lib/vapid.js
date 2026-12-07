import { createECDH } from 'node:crypto'

/** Public key that matches a web-push private key (base64url, 32-byte P-256 scalar). */
export function publicKeyFromPrivate(privateKey) {
  const ecdh = createECDH('prime256v1')
  ecdh.setPrivateKey(Buffer.from(privateKey, 'base64url'))
  return ecdh.getPublicKey(null, 'uncompressed').toString('base64url')
}
