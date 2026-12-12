import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,readdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Script} from 'node:vm';
import {createHmac} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {quoteCheckout,verifyCheckoutSignature,paymentOverride} from '../server/checkout.js';
import {buildSite,devPage,pages,settings} from '../scripts/build-site.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
for(const p of ['server/index.js','server/checkout.js','server/live.js','client/src/live-bridge.js','client/public/site/razorpay-checkout.js','client/public/site/site.js'])assert.equal(spawnSync(process.execPath,['--check',fileURLToPath(new URL('../'+p,import.meta.url))]).status,0,p);
assert.equal(paymentOverride('1'),100);assert.equal(paymentOverride('12.50'),1250);assert.equal(paymentOverride(''),null);for(const x of ['0','-1','1.001','NaN','abc'])assert.throws(()=>paymentOverride(x));
const secret='unit-test-only',signature=createHmac('sha256',secret).update('order_unit|pay_unit').digest('hex');assert(verifyCheckoutSignature('order_unit','pay_unit',signature,secret));assert(!verifyCheckoutSignature('order_unit','pay_tampered',signature,secret));
const catalogue={centres:[{key:'gurugram',active:true,totalSeats:30},{key:'ghitorni',active:true,totalSeats:40}],rooms:[{id:'ggn-a',centre:'gurugram',seats:4,name:'Meeting Room A',active:true}]};const billing={name:'Unit example'};const today='2026-12-12';const day='2026-12-14';
function quote(kind,centre,params,business='Unit business'){return quoteCheckout({kind,centre,params,business},billing,catalogue,today).quote.amount_paise;}
assert.equal(quote('virtual_office','gurugram',{plan:'gst',months:12,addons:[]}),Math.round(settings.prices.gst*118));assert.equal(quote('virtual_office','gurugram',{plan:'company',months:24,addons:[]}),3186000);assert.equal(quote('virtual_office','gurugram',{plan:'address',months:12,addons:[]}),1416000);assert.equal(quote('meeting_room','gurugram',{roomId:'ggn-a',date:day,start:10,hours:2}),94400);assert.equal(quote('day_pass','ghitorni',{date:day,qty:2}),118000);assert.throws(()=>quote('meeting_room','ghitorni',{roomId:'ggn-a',date:day,start:10,hours:2}));assert.throws(()=>quote('virtual_office','gurugram',{plan:'gst',months:1,addons:[]}));
const html=read('client/public/reference/livance-public.html');for(const m of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))new Script(m[1]);for(const text of ['data-step="1"','data-step="2"','data-step="3"','data-step="4"','id="mr-days"','id="mr-slots"','id="mr-gallery"','id="dp-go"','LIVANCE_CHECKOUT.start','window.parent.location.assign(\'/dashboard\')'])assert(html.includes(text),text);assert(!html.includes('src="/site/razorpay-test.js"'));assert(!read('server/checkout.js').includes('CHECKOUT_OVERRIDE_EMAILS'));assert(!read('.env.example').includes('CHECKOUT_OVERRIDE_EMAILS'));assert(!read('client/src/main.jsx').includes('Book your workspace'));
const tmp=mkdtempSync(join(tmpdir(),'lv6-site-'));try{buildSite(tmp);assert.equal(pages.length,24);assert.equal(readdirSync(join(tmp,'site-pages')).length,24);for(const p of pages){const path=p.path==='/'?'home':p.path.slice(1).replaceAll('/','--');const content=readFileSync(join(tmp,'site-pages',path+'.html'),'utf8');assert.equal((content.match(/<h1\b/gi)||[]).length,1,p.path);assert(content.includes(`rel="canonical" href="${settings.domain+p.path}"`),p.path);}assert(devPage('/book').portal);assert(devPage('/virtual-office/checkout').portal);assert(devPage('/dashboard').portal);assert(devPage('/admin').portal);}finally{rmSync(tmp,{recursive:true,force:true});}
console.log('PASS: 24 static pages, canonical/H1, original checkout controls, prices for 3 services, amount validation, signature verification, JS parsing, utility routes. No network or real payment used.');
