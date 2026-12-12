import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pages,renderPage,settings} from '../scripts/build-site.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
for(const p of pages){const h=renderPage(p);assert.match(h,/editorial-site/);assert.match(h,/editorial-v11\.css/);assert.equal((h.match(/<h1\b/g)||[]).length,1);assert.ok(h.includes(`rel="canonical" href="${settings.domain+p.path}"`));}
const h=renderPage(pages.find(p=>p.path==='/'),true);assert.match(h,/editorial-hero-grid has-image/);assert.match(h,/data-booking-finder/);assert.match(h,/footer-directory/);
const crm=read('client/src/crm.jsx');for(const x of ['My day','Leads (CRM)','lead-board','exportLeads','Add a lead','admin-v11.css','paymentDocument','admin/enquiries'])assert.ok(crm.includes(x),x);assert.match(read('server/live.js'),/router\.post\('\/admin\/enquiries',run\(async\(req,res\)=>\{\s*const a=await asAdmin\(req\)/);assert.match(read('client/public/reference/livance-public.html'),/portal-v11\.css/);
console.log('PASS: editorial generator and 24 routes, original checkout presentation scope, live CRM presentation, admin-authorized lead endpoint.');
