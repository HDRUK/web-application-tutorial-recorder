/**
 * Simple AES-256-CBC encryption for sensitive step values (passwords, tokens, etc.).
 * The key is generated once and stored in the user's home directory.
 * Playback reads the same key to decrypt before interacting with the page.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const os = require('os');

const KEY_PATH = path.join(os.homedir(), '.tutorial-recorder-key');

function getKey() {
  if (!fs.existsSync(KEY_PATH)) {
    const key = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(KEY_PATH, key, { mode: 0o600 });
    console.log(`[crypto] Encryption key created at ${KEY_PATH}`);
  }
  return Buffer.from(fs.readFileSync(KEY_PATH, 'utf8').trim(), 'hex');
}

function encrypt(plaintext) {
  const key = getKey();
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  return iv.toString('hex') + ':' + encrypted.toString('hex');
}

function decrypt(ciphertext) {
  const key = getKey();
  const [ivHex, dataHex] = ciphertext.split(':');
  const iv = Buffer.from(ivHex, 'hex');
  const data = Buffer.from(dataHex, 'hex');
  const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}

module.exports = { encrypt, decrypt, KEY_PATH };
