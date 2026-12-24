// Store a non-extractable key in IndexedDB and ciphertext only in this tab.
// Same-origin script execution still requires trust. Never cache the ledger.
type Envelope = { nonce: number[]; ciphertext: number[] }
const encoder = new TextEncoder()
const storage = (scope: string) => 'gk-drafts:' + scope
async function key(scope: string): Promise<CryptoKey> {
  const generated = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
    'encrypt',
    'decrypt',
  ])
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('gk-draft-keys', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('keys')
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result
      const tx = db.transaction('keys', 'readwrite')
      const store = tx.objectStore('keys')
      const lookup = store.get(scope)
      lookup.onsuccess = () => {
        if (!lookup.result) store.add(generated, scope)
      }
      tx.oncomplete = () => {
        db.close()
        resolve(lookup.result || generated)
      }
      tx.onabort = () => {
        db.close()
        reject(tx.error)
      }
    }
  })
}
function read(scope: string): Envelope[] {
  return JSON.parse(sessionStorage.getItem(storage(scope)) || '[]')
}
export async function enqueue(scope: string, record: Record<string, unknown>) {
  const nonce = crypto.getRandomValues(new Uint8Array(12))
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: nonce, additionalData: encoder.encode(scope) },
    await key(scope),
    encoder.encode(JSON.stringify(record)),
  )
  sessionStorage.setItem(
    storage(scope),
    JSON.stringify([...read(scope), { nonce: [...nonce], ciphertext: [...new Uint8Array(encrypted)] }]),
  )
}
export async function flush(scope: string, send: (record: Record<string, unknown>) => Promise<void>) {
  let count = 0
  for (const envelope of read(scope)) {
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: new Uint8Array(envelope.nonce), additionalData: encoder.encode(scope) },
      await key(scope),
      new Uint8Array(envelope.ciphertext),
    )
    await send(JSON.parse(new TextDecoder().decode(plain)))
    sessionStorage.setItem(
      storage(scope),
      JSON.stringify(read(scope).filter((e) => String(e.nonce) !== String(envelope.nonce))),
    )
    count++
  }
  return count
}
