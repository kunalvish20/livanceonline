import assert from 'node:assert/strict';
import {preloadRazorpay,openRazorpay} from '../client/src/razorpay-host.js';

const scripts=[];
const instances=[];
class Checkout{
 constructor(options){this.options=options;instances.push(this);}
 on(event,handler){assert.equal(event,'payment.failed');this.failed=handler;}
 open(){this.opened=true;}
}
globalThis.window={};
globalThis.document={
 createElement:()=>({remove(){}}),
 head:{append(script){scripts.push(script);window.Razorpay=Checkout;queueMicrotask(()=>script.onload());}}
};
await Promise.all([preloadRazorpay(),preloadRazorpay()]);
assert.equal(scripts.length,1,'SDK loads once even with concurrent preloads');
let dismissed=0,failed=0,success=0;
const options={order_id:'order_unit',handler:()=>success++,modal:{ondismiss:()=>dismissed++}};
openRazorpay(options,()=>failed++);
assert(instances[0].opened);
assert.throws(()=>openRazorpay(options,()=>{}),/already open/);
instances[0].failed({error:{code:'BAD_REQUEST_ERROR'}});
assert.equal(failed,1);
instances[0].options.modal.ondismiss();
assert.equal(dismissed,1);
openRazorpay(options,()=>{});
instances[1].options.handler({razorpay_payment_id:'pay_unit'});
assert.equal(success,1);
openRazorpay(options,()=>{});
assert.equal(instances.length,3,'success releases the checkout lock');
console.log('PASS: top-level Razorpay SDK singleton, modal lock, failure, dismissal and success lifecycle.');
