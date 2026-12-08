// Builds the private invite link: the site URL + the home data packed into the URL fragment.
// The fragment is never sent to the server and home.local.json is git-ignored.
// Usage: npm run link -- https://<user>.github.io/travel-guide/tokyo/
import { readFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';

const base = process.argv[2] ?? 'http://localhost:5173/tokyo/';
const home = JSON.parse(readFileSync(new URL('../../home.local.json', import.meta.url), 'utf8'));
const payload = deflateRawSync(Buffer.from(JSON.stringify(home)), { level: 9 }).toString('base64url');
console.log(`${base}#h=${payload}`);
