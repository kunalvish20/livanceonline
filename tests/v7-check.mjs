import assert from 'node:assert/strict';
import {readFileSync,readdirSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {paymentDocument,internalDocument} from '../server/customer-documents.js';
import {buildSite,pages} from '../scripts/build-site.mjs';
const root=new URL('../',import.meta.url);const read=p=>readFileSync(new URL(p,root),'utf8');
const sample={id:'12345678-1234-4234-8234-123456789abc',mode:'live',kind:'virtual_office',paid_at:'2026-12-12T00:00:00Z',razorpay_payment_id:'pay_example',razorpay_order_id:'order_example',amount_paise:100,billing:{name:'Example'},member_email:'example@example.invalid',status:'paid',quote:{override:true}};
assert.equal(paymentDocument(sample).amount_paise,100);assert.equal(paymentDocument(sample).type,'receipt');assert.equal(paymentDocument({...sample,paid_at:null}),null);assert.equal(paymentDocument({...sample,mode:'test'}),null);assert.equal(paymentDocument({...sample,razorpay_payment_id:null}),null);assert.equal(paymentDocument({...sample,status:'partially_refunded',refund_amount_paise:50}).refunded_paise,50);assert.equal(paymentDocument({...sample,status:'refund_pending',refund_amount_paise:50}).refunded_paise,0);assert.equal(internalDocument({id:'x',invoice_no:42,amount_paise:12345,status:'unpaid'}).number,'LV-I-42');
for(const f of readdirSync(new URL('sql/',root)).filter(f=>f.endsWith('.sql'))){const s=read('sql/'+f);assert(!s.includes('\uFEFF'),f);assert(!s.includes('\u0000'),f);}
assert(read('sql/SETUP_ALL.sql').includes(read('sql/012_customer_invoices.sql').trim()));assert(read('server/live.js').includes(".eq('customer_id',a.user.id)"));assert(read('server/live.js').includes(".eq('user_id',a.user.id).eq('mode','live')"));
const script=read('client/public/site/razorpay-checkout.js');assert(script.includes('warmCheckout'));assert(script.includes('Promise.allSettled([bridge.createCheckout'));assert(script.includes('bridge.verifyCheckout'));assert(script.includes('bridge.billingDocuments'));
const tmp=mkdtempSync(join(tmpdir(),'lv7-'));try{buildSite(tmp);for(const p of pages){const file=p.path==='/'?'home':p.path.slice(1).replaceAll('/','--');const html=readFileSync(join(tmp,'site-pages',file+'.html'),'utf8');assert(html.includes('/site/livance-mark.png'),p.path);assert(html.includes('href="/favicon.png"'),p.path);}}finally{rmSync(tmp,{recursive:true,force:true});}
console.log('PASS: document mapping, captured amount, refund representation, account-scoped query assertions, SDK warmup, BOM-free SQL, 24 branded pages. No live DB or payment was used.');
