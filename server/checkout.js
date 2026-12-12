import {indiaDate} from './date-utils.js';
import {dbFailure} from './db-errors.js';
import {missing,setupMessage} from './env.js';
import {Router} from 'express';
import {createHmac,randomUUID,timingSafeEqual} from 'node:crypto';
import {readFileSync,existsSync} from 'node:fs';
import {createClient} from '@supabase/supabase-js';

const router=Router();
const settings=JSON.parse(readFileSync(new URL('../content/settings.json',import.meta.url),'utf8'));
const keyId=process.env.RAZORPAY_KEY_ID||'';
const keySecret=process.env.RAZORPAY_KEY_SECRET||'';
const webhookSecret=process.env.RAZORPAY_WEBHOOK_SECRET||'';
const supabaseUrl=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL;
const anonKey=process.env.SUPABASE_ANON_KEY||process.env.VITE_SUPABASE_ANON_KEY;
const serviceKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
const mode=keyId.startsWith('rzp_live_')?'live':'test';
const error=(status,message)=>Object.assign(new Error(message),{status});
const route=fn=>(req,res,next)=>Promise.resolve(fn(req,res)).catch(next);
const db=()=>{if(missing.length)throw error(503,setupMessage());return createClient(supabaseUrl,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const clean=(value,max=180)=>String(value??'').trim().slice(0,max);
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])])):value;
const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const isoToday=()=>indiaDate();
const states={'06':'Haryana','07':'Delhi','29':'Karnataka','27':'Maharashtra','09':'Uttar Pradesh','33':'Tamil Nadu','36':'Telangana','24':'Gujarat','08':'Rajasthan','19':'West Bengal','03':'Punjab','32':'Kerala','23':'Madhya Pradesh','04':'Chandigarh'};
const centres={gurugram:'Haryana',ghitorni:'Delhi'};

function setupIssue(){
 if(missing.length)return setupMessage();
 if(process.env.RAZORPAY_PRODUCTION_ENABLED!=='true')return 'Permanent checkout is disabled. Set RAZORPAY_PRODUCTION_ENABLED=true after applying SQL 009.';
 if(!/^rzp_(test|live)_/.test(keyId)||!keySecret||!supabaseUrl||!anonKey||!serviceKey)return 'Razorpay or Supabase server credentials are missing.';
 if(mode!=='live')return 'Live Razorpay keys are required for this checkout.';
 try{paymentOverride()}catch(e){return e.message;}
 if(process.env.NODE_ENV==='production'&&!approved())return 'Publish approved privacy, terms and refund policies before live checkout.';
 return null;
}
const ready=()=>setupIssue()===null;
const overrideRaw=()=>String(process.env.CHECKOUT_AMOUNT_INR||'').trim();
const approved=()=>settings.privacyApproved&&settings.termsApproved&&settings.refundApproved
 &&existsSync(new URL('../content/legal/privacy-policy.html',import.meta.url))
 &&existsSync(new URL('../content/legal/terms.html',import.meta.url))
 &&existsSync(new URL('../content/legal/refund-policy.html',import.meta.url));
export function paymentOverride(raw=overrideRaw()){
 if(!raw)return null;
 if(!/^\d+(\.\d{1,2})?$/.test(raw)||!Number.isSafeInteger(Math.round(Number(raw)*100))||Number(raw)<1||Number(raw)>10000000)throw error(503,'CHECKOUT_AMOUNT_INR must be between 1 and 10000000 rupees.');
 return Math.round(Number(raw)*100);
}
function priceAccess(){return paymentOverride();}
function priced(input,billing,catalog,user){
 const override=priceAccess(user);
 const result=quoteCheckout(input,billing,catalog,isoToday(),override!==null);
 if(override!==null)result.quote={...result.quote,standard_amount_paise:result.quote.amount_paise,amount_paise:override,override:true,adjustment_paise:override-result.quote.amount_paise};
 return result;
}

async function userId(req){
 if(missing.length)throw error(503,setupMessage());
 const bearer=/^Bearer (\S+)$/i.exec(req.headers.authorization||'');
 if(!bearer)throw error(401,'Please sign in first.');
 const auth=createClient(supabaseUrl,anonKey,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error:authError}=await auth.auth.getUser(bearer[1]);
 if(authError||!user)throw error(401,'Your session has expired. Please sign in again.');
 return user;
}
async function razorpay(path,options={}){
 const response=await fetch('https://api.razorpay.com/v1'+path,{
  ...options,headers:{Authorization:'Basic '+Buffer.from(keyId+':'+keySecret).toString('base64'),'Content-Type':'application/json',...options.headers},signal:AbortSignal.timeout(12000)
 });
 const data=await response.json().catch(()=>({}));
 if(!response.ok){
  const diagnosticId=randomUUID();
  console.error('[razorpay api]',JSON.stringify({diagnostic_id:diagnosticId,path,status:response.status,code:clean(data?.error?.code,60),source:clean(data?.error?.source,60),step:clean(data?.error?.step,60),reason:clean(data?.error?.reason,80)}));
  throw Object.assign(error(502,data?.error?.description||'Razorpay request failed.'),{diagnosticId});
 }
 return data;
}
function validHmac(payload,signature,secret){
 if(typeof signature!=='string'||! /^[0-9a-f]{64}$/i.test(signature))return false;
 const expected=createHmac('sha256',secret).update(payload).digest();
 return timingSafeEqual(expected,Buffer.from(signature,'hex'));
}
export const verifyCheckoutSignature=(orderId,paymentId,signature,secret=keySecret)=>
 /^order_[\w-]+$/.test(orderId)&&/^pay_[\w-]+$/.test(paymentId)&&validHmac(orderId+'|'+paymentId,signature,secret);

export function quoteCheckout(input,billingInput,catalogue={},today=isoToday(),restrictedLaunch=false){
 const raw=input&&typeof input==='object'&&!Array.isArray(input)?input:{};
 const p=raw.params&&typeof raw.params==='object'&&!Array.isArray(raw.params)?raw.params:{};
 const kind=clean(raw.kind,40),centre=clean(raw.centre||p.centre,80);
 if(!['meeting_room','day_pass','virtual_office'].includes(kind)||!centres[centre])throw error(400,'Select a valid service and centre.');
 const billing={name:clean(billingInput?.name,160),gstin:clean(billingInput?.gstin,15).toUpperCase(),address:clean(billingInput?.address,500)};
 if(billing.name.length<2)throw error(400,'Enter the legal billing name.');
 if(billing.gstin&&(!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(billing.gstin)||!states[billing.gstin.slice(0,2)]||!billing.address))throw error(400,'Enter a valid GSTIN and billing address.');
 const billingState=billing.gstin?states[billing.gstin.slice(0,2)]:centres[centre];
 const location=(catalogue.centres||[]).find(c=>c.key===centre&&c.active===true);
 if(!location)throw error(409,'This centre is not accepting online bookings.');
 const selection={kind,centre,params:{}};
 const lines=[];
 let capacity;
 if(kind==='meeting_room'||kind==='day_pass'){
  const date=clean(p.date,10);
  const parsed=new Date(date+'T00:00:00Z');
  const lastDate=new Date(Date.parse(today+'T00:00:00Z')+60*86400000).toISOString().slice(0,10);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(parsed.getTime())||parsed.toISOString().slice(0,10)!==date||date<today||date>lastDate||parsed.getUTCDay()===0)throw error(400,'Choose a working day within 60 days.');
  selection.params.date=date;
  if(kind==='meeting_room'){
   if(!restrictedLaunch&&!settings.meetingRoomOnlineBookingApproved)throw error(403,'Meeting room online booking is not approved yet.');
   const room=(catalogue.rooms||[]).find(r=>String(r.id)===String(p.roomId));
   const start=Number(p.start),hours=Number(p.hours);
   const currentHour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',hour:'2-digit',hourCycle:'h23'}).format(new Date()));
   if(!room||!room.active||room.centre!==centre||!Number.isInteger(start)||!Number.isInteger(hours)||start<(centre==='ghitorni'?8:9)||hours<1||start+hours>20||(date===today&&start<=currentHour)||!Number.isInteger(Number(room.seats))||Number(room.seats)<1)throw error(400,'Choose an available room and time.');
   selection.params={date,roomId:String(room.id),start,hours};
   lines.push({description:clean(room.name,100),taxable_paise:Number(room.seats)*Number(settings.prices.meeting)*100*hours,place:'property'});
  }else{
   const qty=Number(p.qty);
   if(!Number.isInteger(qty)||qty<1||qty>5)throw error(400,'Choose 1 to 5 day passes.');
   capacity=Number(location?.totalSeats);
   if(!Number.isInteger(capacity)||capacity<qty)throw error(409,'Day passes are unavailable at this centre.');
   selection.params={date,qty};
   lines.push({description:`${qty} day pass${qty===1?'':'es'}`,taxable_paise:Number(settings.prices.day)*100*qty,place:'property'});
  }
 }else{
  const plan=clean(p.plan,30),months=Number(p.months),business=clean(raw.business,180);
  if(!['gst','company',...((restrictedLaunch||settings.businessAddressCheckoutApproved)?['address']:[])].includes(plan)||![12,24].includes(months)||business.length<2)throw error(400,'Choose a valid virtual office plan, term and business name.');
  const addons=Array.isArray(p.addons)?[...new Set(p.addons.map(x=>clean(x,30)))]:[];
  const addonPrices={sign_a4:3000,sign_sunboard:6000,sign_metal:12000,ca:{gst:2999,company:9999,address:1499}[plan],mail:1800};
  if(addons.some(x=>!(x in addonPrices))||addons.filter(x=>x.startsWith('sign_')).length>1)throw error(400,'Choose valid add-ons.');
  selection.business=business;selection.params={plan,months,addons};
  lines.push({description:'Virtual office '+plan,taxable_paise:Math.round(Number(settings.prices[plan])*100*months/12*(months===24?.9:1)),place:'property'});
  for(const addon of addons)lines.push({description:addon,taxable_paise:addonPrices[addon]*100*(addon==='ca'?1:months/12),place:addon==='ca'||addon==='mail'?'recipient':'property'});
 }
 let taxable=0,cgst=0,sgst=0,igst=0;
 for(const line of lines){
  if(!Number.isSafeInteger(line.taxable_paise)||line.taxable_paise<0)throw error(503,'Service price is not configured.');
  taxable+=line.taxable_paise;
  if((line.place==='property'?centres[centre]:billingState)===centres[centre]){
   line.cgst_paise=Math.round(line.taxable_paise*.09);line.sgst_paise=line.cgst_paise;line.igst_paise=0;
  }else{line.cgst_paise=0;line.sgst_paise=0;line.igst_paise=Math.round(line.taxable_paise*.18);}
  cgst+=line.cgst_paise;sgst+=line.sgst_paise;igst+=line.igst_paise;
 }
 const amount_paise=taxable+cgst+sgst+igst;
 if(!Number.isSafeInteger(amount_paise)||amount_paise<100)throw error(503,'Service price is not configured.');
 return {selection,billing,quote:{lines,taxable_paise:taxable,cgst_paise:cgst,sgst_paise:sgst,igst_paise:igst,amount_paise,...(capacity?{capacity}:{})}};
}

async function catalogue(admin){
 const {data,error:dbError}=await admin.from('livance_public_state').select('payload').eq('id',1).maybeSingle();
 if(dbError)throw dbFailure('Could not load current service catalogue',dbError);
 if(!data?.payload)throw error(503,'Publish the service catalogue before checkout.');
 return data.payload;
}
const publicOrder=o=>({id:o.id,kind:o.kind,mode:o.mode,selection:o.selection,quote:o.quote,status:o.status,amount_paise:o.amount_paise,currency:o.currency,razorpay_order_id:o.razorpay_order_id,razorpay_payment_id:o.razorpay_payment_id,booking_request_id:o.booking_request_id,refund_id:o.refund_id,refund_amount_paise:o.refund_amount_paise,cancelled_at:o.cancelled_at,created_at:o.created_at,paid_at:o.paid_at});

async function submitRefund(row,admin){
 if(row.status!=='refund_pending'||!row.razorpay_payment_id||!row.refund_amount_paise)return row;
 const refund=row.refund_id
  ?await razorpay('/refunds/'+encodeURIComponent(row.refund_id))
  :await razorpay('/payments/'+encodeURIComponent(row.razorpay_payment_id)+'/refund',{
    method:'POST',headers:{'X-Refund-Idempotency':row.id},
    body:JSON.stringify({amount:row.refund_amount_paise,receipt:'lv_'+row.id.replaceAll('-','').slice(0,28)})
   });
 if(!/^rfnd_[\w-]+$/.test(refund.id)||refund.payment_id!==row.razorpay_payment_id||refund.amount!==row.refund_amount_paise)throw error(502,'Razorpay returned an unexpected refund.');
 const status=refund.status==='processed'?(row.refund_amount_paise===row.amount_paise?'refunded':'partially_refunded'):refund.status==='failed'?'refund_failed':'refund_pending';
 const {data,error:saveError}=await admin.from('livance_checkout_orders').update({refund_id:refund.id,status,updated_at:new Date().toISOString()}).eq('id',row.id).select('*').single();
 if(saveError)throw error(503,'Refund was requested but its status could not be saved.');
 return data;
}

async function reconcile(row,admin,paymentId){
 let payment;
 if(paymentId)payment=await razorpay('/payments/'+encodeURIComponent(paymentId));
 else{
  const list=await razorpay('/orders/'+encodeURIComponent(row.razorpay_order_id)+'/payments');
  payment=(list.items||[]).find(p=>p.status==='captured')||(list.items||[]).find(p=>p.status==='authorized')||(list.items||[]).find(p=>p.status==='failed');
 }
 if(!payment)return row;
 if(payment.order_id!==row.razorpay_order_id||payment.amount!==row.amount_paise||payment.currency!=='INR')throw error(409,'Payment amount or order does not match.');
 if(['refunded','partially_refunded','cancelled_no_refund','refund_failed'].includes(row.status))return row;
 if(row.status==='refund_pending')return await submitRefund(row,admin);
 const status=payment.status==='captured'?'paid':payment.status==='authorized'?'authorized':payment.status==='failed'?'failed':row.status;
 if(row.status!=='paid'){
  const {data,error:dbError}=await admin.from('livance_checkout_orders').update({status,razorpay_payment_id:payment.id,updated_at:new Date().toISOString(),...(status==='paid'?{paid_at:new Date().toISOString()}:{})}).eq('id',row.id).in('status',['created','authorized','failed','expired']).select('*').maybeSingle();
  if(!dbError&&!data){const latest=await admin.from('livance_checkout_orders').select('*').eq('id',row.id).single();if(latest.error)throw error(503,'Refresh your payment history.');return reconcile(latest.data,admin,paymentId);}
  if(dbError)throw error(503,'Payment was processed but could not be saved. Refresh your dashboard.');
  row=data;
 }
 if(row.status==='paid'&&!row.booking_request_id){
  const {data:bookingId,error:fulfillError}=await admin.rpc('livance_fulfill_checkout',{p_order_id:row.id});
  if(fulfillError)throw error(503,'Payment verified. Booking is awaiting reconciliation; do not pay again.');
  if(!bookingId){
   const {data:pending,error:refundError}=await admin.rpc('livance_refund_unfulfilled_checkout',{p_order_id:row.id});
   if(refundError)throw error(503,'Payment captured. Booking is unavailable and refund reconciliation needs support.');
   try{return await submitRefund(pending,admin)}catch(e){console.error('[checkout refund]',e.message);return pending;}
  }
  const {data:latest,error:readError}=await admin.from('livance_checkout_orders').select('*').eq('id',row.id).single();
  if(readError)throw error(503,'Payment verified. Refresh your dashboard to load the booking.');
  row=latest;
 }
 return row;
}

// Admin-only retry for captured-payment reconciliation when webhook is unavailable.
router.post('/admin/reconcile',route(async(req,res)=>{
 const user=await userId(req),admin=db();
 const {data:profile,error:roleError}=await admin.from('profiles').select('role').eq('id',user.id).maybeSingle();
 if(roleError||profile?.role!=='admin'||!['kunalvishwakarmaa20@gmail.com','shwetaansh@livance.co.in','labs@seoinformatica.com'].includes(String(user.email||'').toLowerCase()))throw error(403,'Administrator access required.');
 const {data:rows,error:lookup}=await admin.from('livance_checkout_orders').select('*').eq('mode','live').in('status',['created','authorized','paid','expired','failed','refund_pending']).is('booking_request_id',null).order('created_at',{ascending:false}).limit(20);
 if(lookup)throw error(503,'Unable to load payment attempts.');
 const results=await Promise.allSettled(rows.map(row=>row.status==='refund_pending'?submitRefund(row,admin):reconcile(row,admin)));
 res.json({checked:rows.length,updated:results.filter(r=>r.status==='fulfilled').length,errors:results.filter(r=>r.status==='rejected').length});
}));
router.get('/config',(_req,res)=>{const issue=setupIssue();res.json({enabled:!issue,mode,override_amount_paise:issue?null:paymentOverride(),webhook_configured:!!webhookSecret,...(issue?{reason:issue}:{})});});
router.post('/failure',route(async(req,res)=>{
 const user=await userId(req),id=String(req.body?.id||'');
 if(!uuid.test(id))throw error(400,'Invalid order reference.');
 const {data:row,error:lookup}=await db().from('livance_checkout_orders').select('id,razorpay_order_id').eq('id',id).eq('user_id',user.id).maybeSingle();
 if(lookup||!row)throw error(404,'Order not found.');
 const field=(value,max=100)=>clean(value,max).replace(/[\r\n\t]/g,' ').replace(/https?:\/\/\S+/gi,'[url]').replace(/\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b/g,'[email]').replace(/\b\d{10,}\b/g,'[number]').replace(/\b[A-Za-z0-9_-]{40,}\b/g,'[token]');
 const ref=value=>/^(?:pay|order)_[\w-]{6,60}$/.test(String(value||''))?String(value):'';
 const event={diagnostic_id:randomUUID(),order_id:row.razorpay_order_id,code:field(req.body?.code,60),description:field(req.body?.description,180),source:field(req.body?.source,60),step:field(req.body?.step,60),reason:field(req.body?.reason,80),payment_id:ref(req.body?.payment_id)};
 if(ref(req.body?.order_id)&&ref(req.body.order_id)!==row.razorpay_order_id)throw error(400,'Order reference does not match.');
 console.error('[checkout payment.failed]',JSON.stringify(event));
 res.json({diagnostic_id:event.diagnostic_id});
}));
router.post('/quote',route(async(req,res)=>{if(!ready())throw error(503,setupIssue());const user=await userId(req);res.json(priced(req.body?.selection,req.body?.billing,await catalogue(db()),user));}));
router.post('/orders',route(async(req,res)=>{
 if(!ready())throw error(503,setupIssue());
 const attempt=String(req.body?.attempt||'');
 if(!uuid.test(attempt))throw error(400,'Invalid checkout attempt.');
 const admin=db();
 const [user,currentCatalogue]=await Promise.all([userId(req),catalogue(admin)]);
 const {selection,billing,quote}=priced(req.body?.selection,req.body?.billing,currentCatalogue,user);
 const {data:existing,error:lookupError}=await admin.from('livance_checkout_orders').select('*').eq('user_id',user.id).eq('mode',mode).eq('attempt_id',attempt).maybeSingle();
 if(lookupError)throw error(503,'Apply SQL 009 before using permanent checkout.');
 if(existing){
  if(!same(existing.selection,selection)||!same(existing.billing,billing))throw error(409,'Checkout details changed. Start a new attempt.');
  let latest=await reconcile(existing,admin);
  if(['created','failed'].includes(latest.status)&&Date.parse(latest.hold_until)<Date.now()){const exp=await admin.from('livance_checkout_orders').update({status:'expired'}).eq('id',latest.id).in('status',['created','failed']).select('*').maybeSingle();if(exp.error)throw error(503,'Unable to refresh expired payment.');latest=exp.data||latest;}
  return res.json({...publicOrder(latest),key_id:keyId});
 }
 const {error:expiryError}=await admin.from('livance_checkout_orders').update({status:'expired',updated_at:new Date().toISOString()}).eq('status','created').lt('hold_until',new Date().toISOString());
 if(expiryError)throw error(503,'Could not refresh checkout availability.');
 const p=selection.params;
 if(selection.kind==='meeting_room'){
  const {data:occupied,error:occupiedError}=await admin.from('livance_booking_requests').select('id').eq('kind','meeting_room').eq('status','confirmed').eq('room_id',p.roomId).eq('booking_date',p.date).lt('start_hour',p.start+p.hours).gt('end_hour',p.start).limit(1);
  if(occupiedError)throw error(503,'Could not check room availability.');
  if(occupied.length)throw error(409,'This room is already booked for that time.');
 }
 const gateway=await razorpay('/orders',{method:'POST',body:JSON.stringify({amount:quote.amount_paise,currency:'INR',receipt:'lv_'+randomUUID().replaceAll('-','').slice(0,28),notes:{purpose:'Livance service checkout',kind:selection.kind}})});
 if(!/^order_[\w-]+$/.test(gateway.id)||gateway.amount!==quote.amount_paise||gateway.currency!=='INR')throw error(502,'Razorpay returned an unexpected order.');
 const order={user_id:user.id,attempt_id:attempt,member_email:user.email,mode,razorpay_order_id:gateway.id,amount_paise:quote.amount_paise,kind:selection.kind,selection,quote,billing,...(selection.kind==='meeting_room'?{room_id:p.roomId,booking_date:p.date,start_hour:p.start,end_hour:p.start+p.hours}:selection.kind==='day_pass'?{booking_date:p.date}:{})};
 const {data:created,error:insertError}=await admin.rpc('livance_create_checkout',{p_payload:order});
 if(insertError){if(insertError.code==='23P01')throw error(409,'This room is being booked. Choose another slot.');throw error(503,'Order created but could not be saved. No payment was taken.');}
 const data=Array.isArray(created)?created[0]:created;
 res.status(201).json({...publicOrder(data),key_id:keyId});
}));
router.post('/:id/resume',route(async(req,res)=>{
 if(!ready())throw error(503,setupIssue());const user=await userId(req);priceAccess(user);if(!uuid.test(req.params.id))throw error(400,'Invalid order.');const admin=db();const {data:row,error:lookup}=await admin.from('livance_checkout_orders').select('*').eq('id',req.params.id).eq('user_id',user.id).eq('mode',mode).maybeSingle();if(lookup||!row)throw error(404,'Order not found.');const current=await reconcile(row,admin);if(current.status==='created'&&Date.parse(current.hold_until)<Date.now()){const {error:expiry}=await admin.from('livance_checkout_orders').update({status:'expired'}).eq('id',row.id).eq('status','created');if(expiry)throw error(503,'Unable to refresh order.');return res.json({...publicOrder({...current,status:'expired'}),key_id:keyId});}res.json({...publicOrder(current),key_id:keyId});
}));
router.post('/verify',route(async(req,res)=>{
 if(!keySecret||!supabaseUrl||!anonKey||!serviceKey)throw error(503,'Checkout verification is unavailable.');
 const user=await userId(req),{id,razorpay_order_id:orderId,razorpay_payment_id:paymentId,razorpay_signature:signature}=req.body||{};
 if(!uuid.test(String(id))||typeof orderId!=='string'||typeof paymentId!=='string'||typeof signature!=='string')throw error(400,'Invalid payment response.');
 const admin=db(),{data:row,error:lookupError}=await admin.from('livance_checkout_orders').select('*').eq('id',id).eq('user_id',user.id).eq('mode',mode).maybeSingle();
 if(lookupError)throw error(503,'Could not load your order.');
 if(!row)throw error(404,'Order not found.');
 if(row.razorpay_order_id!==orderId||!verifyCheckoutSignature(orderId,paymentId,signature))throw error(400,'Payment signature verification failed.');
 res.json(publicOrder(await reconcile(row,admin,paymentId)));
}));
router.post('/:id/cancel',route(async(req,res)=>{
 if(!keySecret||!supabaseUrl||!anonKey||!serviceKey)throw error(503,'Cancellation is unavailable.');
 if(!uuid.test(req.params.id))throw error(400,'Invalid order reference.');
 const user=await userId(req),admin=db();
 const {data:row,error:lookupError}=await admin.from('livance_checkout_orders').select('*').eq('id',req.params.id).eq('user_id',user.id).eq('mode',mode).maybeSingle();
 if(lookupError)throw error(503,'Could not load your order.');
 if(!row)throw error(404,'Order not found.');
 if(row.cancelled_at){
  const latest=row.status==='refund_pending'?await submitRefund(row,admin).catch(()=>row):row;
  return res.json(publicOrder(latest));
 }
 if(row.status!=='paid'||!row.booking_request_id||!['meeting_room','day_pass'].includes(row.kind))throw error(409,'This booking cannot be cancelled online.');
 const hour=row.kind==='day_pass'?(row.selection.centre==='ghitorni'?8:9):row.selection.params.start;
 const start=Date.parse(row.selection.params.date+'T'+String(hour).padStart(2,'0')+':00:00+05:30');
 const hours=(start-Date.now())/3600000;
 if(!Number.isFinite(hours)||hours<=0)throw error(409,'This booking has already started. Contact support.');
 const percent=row.kind==='day_pass'?0:hours>=24?100:hours>=12?50:0;
 const refundAmount=Math.round(row.amount_paise*percent/100);
 const {data:cancelled,error:cancelError}=await admin.rpc('livance_begin_checkout_cancel',{p_order_id:row.id,p_user_id:user.id,p_refund_paise:refundAmount});
 if(cancelError)throw error(409,'Booking status changed. Refresh your dashboard before cancelling.');
 const latest=cancelled.status==='refund_pending'?await submitRefund(cancelled,admin).catch(e=>{console.error('[checkout refund]',e.message);return cancelled;}):cancelled;
 res.json(publicOrder(latest));
}));
router.get('/',route(async(req,res)=>{
 if(!keySecret||!supabaseUrl||!anonKey||!serviceKey)throw error(503,'Payment history is unavailable.');
 const user=await userId(req),admin=db();
 const {data,error:lookupError}=await admin.from('livance_checkout_orders').select('*').eq('user_id',user.id).eq('mode',mode).order('created_at',{ascending:false}).limit(50);
 if(lookupError)throw error(503,'Could not load your payments.');
 const rows=await Promise.all(data.map(async row=>{
  if(row.status==='paid'&&row.booking_request_id)return row;
  if(row.status==='refund_pending'){
   try{return await submitRefund(row,admin)}catch(e){console.error('[checkout refund]',e.message);return row;}
  }
  if(!['created','authorized','paid','expired','failed'].includes(row.status))return row;
  try{const latest=await reconcile(row,admin);if(latest.status==='created'&&Date.parse(latest.hold_until)<Date.now()){const {data,error}=await admin.from('livance_checkout_orders').update({status:'expired'}).eq('id',latest.id).eq('status','created').select('*').maybeSingle();if(!error&&data)return data;}return latest;}catch(e){console.error('[checkout reconciliation]',e.message);return row;}
 }));
 res.json(rows.map(publicOrder));
}));
router.use((err,_req,res,_next)=>{console.error('[checkout]',err.diagnosticId||'',err.message);res.status(err.status||500).json({error:err.status?err.message:'Checkout is temporarily unavailable.',...(err.diagnosticId?{diagnostic_id:err.diagnosticId}:{})});});

export async function checkoutWebhook(req,res){
 try{
  if(!webhookSecret)return res.status(503).json({error:'Webhook not configured; direct verification remains available.'});
  if(!Buffer.isBuffer(req.body)||!validHmac(req.body,req.headers['x-razorpay-signature'],webhookSecret))return res.status(401).json({error:'Invalid webhook signature'});
  const event=JSON.parse(req.body.toString('utf8'));
  if(event.event==='refund.processed'||event.event==='refund.failed'){
   const refund=event.payload?.refund?.entity;
   if(refund?.payment_id){
    const admin=db(),{data:row}=await admin.from('livance_checkout_orders').select('*').eq('razorpay_payment_id',refund.payment_id).eq('status','refund_pending').maybeSingle();
    if(row)await submitRefund(row,admin);
   }
   return res.json({ok:true});
  }
  if(!['payment.captured','payment.authorized'].includes(event.event))return res.json({ok:true});
  const payment=event.payload?.payment?.entity;
  if(!payment?.order_id||!payment?.id)return res.json({ok:true});
  const admin=db(),{data:row,error:lookupError}=await admin.from('livance_checkout_orders').select('*').eq('razorpay_order_id',payment.order_id).maybeSingle();
  if(lookupError)throw lookupError;
  if(row)await reconcile(row,admin,payment.id);
  res.json({ok:true});
 }catch(e){console.error('[checkout webhook]',e.message);res.status(500).json({error:'Webhook will be retried'});}
}
export default router;
