import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {renderPage} from '../scripts/build-site.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const css=read('client/public/site/select.css');
assert(css.includes('--lv-picker-gap: 8px'));assert(css.includes('position-try-fallbacks: flip-block'));assert(css.includes('appearance: base-select'));assert(css.includes('prefers-reduced-motion'));
for(const p of ['portal.html','index.html','client/public/reference/livance-public.html'])assert.match(read(p),/\/site\/select\.css/);
assert.match(read('client/src/crm.jsx'),/aria-label="Booking status"/);
console.log('PASS: shared control stylesheet connected to all portal entry points, anchored picker spacing, mobile native fallback, accessible CRM labels.');
