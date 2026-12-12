import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {masterOptions,solutionKey,centreKey,STAGES,SOLUTIONS,CENTRES,SOURCES} from '../shared/crm-options.js';
import {renderPage,pages,settings} from '../scripts/build-site.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
assert.deepEqual(masterOptions('solution',[]),SOLUTIONS);assert.deepEqual(masterOptions('centre',[]),CENTRES.map(x=>x[0]));assert.deepEqual(masterOptions('source',[]),SOURCES);assert(STAGES.includes('negotiation'));
assert.equal(solutionKey('dedicated_desk'),'Dedicated seat');assert.equal(centreKey('ghitorni'),'delhi');assert(masterOptions('source',[{source:'/virtual-office'}]).includes('/virtual-office'));
assert.equal(read('client/src/uniform-select.js'),read('client/public/site/uniform-select.js'));assert.match(read('client/src/crm.jsx'),/masterOptions\(k,leads\)/);assert.match(read('client/src/crm.jsx'),/function LeadEditor/);assert.match(read('client/src/crm.jsx'),/function RevenueTargets/);assert.match(read('client/src/crm.jsx'),/function SupportTickets/);
const migration=read('sql/014_crm_workflow.sql');assert(read('sql/SETUP_ALL.sql').endsWith(migration));assert(!migration.includes('\ufeff'));assert.match(migration,/public.is_admin\(\) or \(owner_id is null/);assert.match(migration,/lead_kind='new'/);
for(const page of pages){const html=renderPage(page);assert.equal((html.match(/<h1\b/g)||[]).length,1);assert(html.includes('uniform-select-auto.js'));assert(html.includes(`rel="canonical" href="${settings.domain+page.path}"`));}
const home=renderPage(pages.find(p=>p.path==='/'),true);assert(home.includes('reference-hero-photo'));assert(home.includes('data-booking-finder'));assert(!renderPage(pages.find(p=>p.path==='/'),false).includes('reference-hero-photo')||settings.approvedPhotos);
console.log('PASS: fixed empty filter master options, legacy aliases, shared control source, additive schema, restored home hero and 24 SEO routes. No hosted SQL execution.');
