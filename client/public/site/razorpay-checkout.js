(() => {
  const bridge=window.parent?.LIVANCE_BRIDGE;
  if(!bridge?.enabled||!bridge.checkout)return;
  let busy=false,refreshTimer,refreshAttempts=0;
  const paymentHost=window.parent?.LIVANCE_RAZORPAY;
  const warmRoutes=new Set(['/checkout-vo','/checkout','/meeting-rooms','/day-pass']);
  function warmCheckout(){if(warmRoutes.has(location.hash.slice(1).split('?')[0]))paymentHost?.preload().catch(()=>{});}
  window.addEventListener('hashchange',warmCheckout);warmCheckout();
  const money=paise=>'₹'+(paise/100).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
  const service=s=>({meeting_room:'Meeting room',day_pass:'Day pass',virtual_office:'Virtual office'}[s.kind]||'Service');
  function failureMessage(error){
    const detail=[error?.code,error?.reason,error?.description].map(value=>String(value||'').toLowerCase()).join(' ');
    if(/upi.*(unavailable|disabled|not enabled|not supported)/.test(detail))return 'UPI is unavailable for this payment. Choose another method or contact support.';
    if(/declined|insufficient|incorrect.*pin/.test(detail))return 'The payment was declined. Please retry in Razorpay or choose another method.';
    if(/expired|timeout|timed out/.test(detail))return 'This payment session expired. Close Razorpay and check your dashboard before retrying.';
    if(/merchant|account|activation|not enabled/.test(detail))return 'This payment method is unavailable for the merchant. Please contact Livance support.';
    if(/network|gateway|service unavailable/.test(detail))return 'The payment network is temporarily unavailable. Check your dashboard before retrying.';
    return 'Payment failed. Retry in Razorpay or check your dashboard before trying again.';
  }
  function message(value,isError=false,withDashboard=false){
    const el=document.querySelector('#pay-err');if(!el)return;
    el.hidden=false;el.className=isError?'alert error':'small muted';el.replaceChildren(document.createTextNode(value));
    if(withDashboard){const link=document.createElement('a');link.href='#/dashboard';link.textContent=' Open dashboard';link.className='link';el.append(link);}
  }
  async function start(selection,billing,estimate,user,onDashboard){
    if(busy)return;if(!bridge.checkoutAvailability?.enabled){message(bridge.checkoutAvailability?.reason||'Online payment is temporarily unavailable. Please retry.',true);return;}busy=true;
    const button=document.querySelector('#pay-btn'),buttonLabel=button?.textContent;if(button){button.disabled=true;button.setAttribute('aria-busy','true');button.classList.add('lv-pay-loading');button.textContent='Opening secure payment…';}
    const release=()=>{busy=false;if(button?.isConnected){button.disabled=false;button.removeAttribute('aria-busy');button.classList.remove('lv-pay-loading');button.textContent=buttonLabel;}};
    let order,attemptKey,verifying=false,failed=false;
    const finish=()=>{try{sessionStorage.removeItem(attemptKey);sessionStorage.removeItem('livance-awaiting-booking');}catch{}release();onDashboard();};
    try{
      attemptKey='livance-checkout:'+user.auth_id+':'+JSON.stringify({selection,billing});
      let attempt;try{attempt=sessionStorage.getItem(attemptKey);}catch{}
      if(!attempt){attempt=crypto.randomUUID();try{sessionStorage.setItem(attemptKey,attempt);}catch{}}
      message('Creating your secure payment order…');
      if(!paymentHost)throw Error('Secure checkout is unavailable. Refresh and try again.');
      const sdk=paymentHost.preload();
      // Both tasks start immediately. All order creation/amount validation remains server-side.
      const [orderResult,sdkResult]=await Promise.allSettled([bridge.createCheckout({selection,billing,attempt}),sdk]);
      if(orderResult.status==='rejected')throw orderResult.reason;
      order=orderResult.value;
      if(sdkResult.status==='rejected'&&!['paid','authorized'].includes(order.status))throw sdkResult.reason;
      if(order.status==='paid'&&order.booking_request_id){finish();return;}
      if(order.status==='authorized'||order.status==='paid'){
        try{sessionStorage.setItem('livance-awaiting-booking',order.id);}catch{}
        message('Payment is being confirmed. Opening your dashboard to track it.');release();onDashboard();return;
      }
      if(['expired','refunded','refund_pending','refund_failed','partially_refunded','cancelled_no_refund'].includes(order.status)){
        try{sessionStorage.removeItem(attemptKey);}catch{}
        throw Error('This payment attempt has ended. Review your dashboard before starting a new one.');
      }
      if(order.amount_paise!==estimate&&!window.confirm('The verified service total is '+money(order.amount_paise)+' instead of '+money(estimate)+'. Continue with this amount?')){
        message('Payment not started. Review the updated amount before trying again.');release();return;
      }
      paymentHost.open({key:order.key_id,amount:order.amount_paise,currency:order.currency,
        name:'Livance',description:service(order.selection)+' · '+money(order.amount_paise),order_id:order.razorpay_order_id,
        prefill:{name:user.name||'',email:user.email||'',contact:user.phone||''},theme:{color:'#D9692A'},retry:{enabled:true},
        handler:async response=>{
          verifying=true;if(button?.isConnected)button.textContent='Verifying payment…';message('Verifying payment and booking…');
          try{
            const result=await bridge.verifyCheckout({id:order.id,...response});
            if(result.status==='paid'&&result.booking_request_id){finish();return;}
            try{sessionStorage.setItem('livance-awaiting-booking',order.id);}catch{}
            message('Payment is being reconciled. Do not pay again; track it in your dashboard.');release();onDashboard();
          }catch(e){try{sessionStorage.setItem('livance-awaiting-booking',order.id);}catch{} message('Payment status is uncertain. Do not pay again. '+e.message,true,true);release();onDashboard();}
          finally{release();}
        },
        modal:{ondismiss:()=>{if(!verifying){if(!failed)message('Checkout closed. You can resume this order or check your dashboard.',false,true);release();}}}
      },response=>{
        failed=true;
        const detail=response?.error||{};
        const explanation=failureMessage(detail);
        bridge.reportCheckoutFailure({id:order.id,code:detail.code,description:detail.description,source:detail.source,step:detail.step,reason:detail.reason,payment_id:detail.metadata?.payment_id,order_id:detail.metadata?.order_id})
          .then(result=>message(explanation+' Support reference: '+result.diagnostic_id,true,true)).catch(()=>{});
        message(explanation,true,true);
      });
    }catch(e){message(e.message,true,!!order);release();}
  }
  window.LIVANCE_CHECKOUT={start};
  function el(tag,value,cls){const node=document.createElement(tag);if(value)node.textContent=value;if(cls)node.className=cls;return node;}
  function acknowledgement(row){
    const lines=['LIVANCE PAYMENT ACKNOWLEDGEMENT','Service: '+service(row.selection),'Amount paid: '+money(row.amount_paise),'Payment ID: '+row.razorpay_payment_id,'Order ID: '+row.razorpay_order_id,'Captured at: '+row.paid_at,'Booking reference: '+(row.booking_request_id||'Awaiting reconciliation'),'This acknowledgement is not a GST tax invoice.'];
    const url=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/plain;charset=utf-8'}));
    const link=document.createElement('a');link.href=url;link.download='livance-payment-'+row.id+'.txt';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  async function history(panel){
    clearTimeout(refreshTimer);
    if(!panel.isConnected)return;
    const list=panel.querySelector('[data-checkout-history]'),notice=panel.querySelector('[data-checkout-message]');
    notice.textContent='Checking your payments…';
    try{
      const rows=await bridge.checkoutOrders();if(!panel.isConnected)return;
      let awaiting;try{awaiting=sessionStorage.getItem('livance-awaiting-booking');}catch{}
      if(awaiting&&rows.some(row=>row.id===awaiting&&row.booking_request_id)){
        try{sessionStorage.removeItem('livance-awaiting-booking');}catch{}
        window.parent.location.assign('/dashboard');return;
      }
      list.replaceChildren();notice.textContent='Payments and bookings are linked to your account.';
      if(!rows.length){list.append(el('p','No service payments yet.','muted'));return;}
      for(const row of rows){
        const item=el('article',null,'card stack'),head=el('div',null,'between'),details=el('div');
        details.append(el('span','SERVICE PAYMENT','eyebrow'),el('h3',service(row.selection)+' · '+money(row.amount_paise)));
        const p=row.selection?.params||{};
        details.append(el('p',[row.selection?.centre,p.date,p.start!=null?`${p.start}:00 · ${p.hours}h`:null,p.plan].filter(Boolean).join(' · '),'small muted'));
        const confirmed=row.status==='paid'&&row.booking_request_id;
        const label=confirmed?(row.kind==='virtual_office'?'Paid · onboarding pending':'Paid · booking confirmed'):
          row.status==='paid'?'Paid · booking reconciliation pending':row.status==='authorized'?'Authorized · capture pending':
          row.status==='refund_pending'?'Refund processing':row.status==='refund_failed'?'Refund needs support':
          row.status==='refunded'?'Refunded':row.status==='partially_refunded'?'Partially refunded':
          row.status==='cancelled_no_refund'?'Cancelled · no refund':row.status==='failed'?'Payment failed':'Payment incomplete';
        head.append(details,el('span',label,'pill '+(confirmed?'gr':'am')));item.append(head);
        item.append(el('p','Order '+row.razorpay_order_id+(row.booking_request_id?' · Booking '+row.booking_request_id:''),'small muted'));
        if(confirmed){const button=el('button','Download payment acknowledgement','btn btn-ghost btn-sm');button.type='button';button.onclick=()=>acknowledgement(row);item.append(button);}
        if(confirmed&&['meeting_room','day_pass'].includes(row.kind)){
          const button=el('button','Cancel booking','btn btn-ghost btn-sm');button.type='button';
          button.onclick=async()=>{
            if(!window.confirm(row.kind==='day_pass'?'Cancel this day pass? No online refund is available.':'Cancel this booking? Refund eligibility is calculated from the start time: 100% at least 24 hours before, 50% at 12–24 hours, none later.'))return;
            button.disabled=true;notice.textContent='Cancelling booking and checking refund…';
            try{await bridge.cancelCheckout(row.id);window.parent.location.assign('/dashboard');}
            catch(e){notice.textContent=e.message;button.disabled=false;}
          };
          item.append(button);
        }
        if(row.refund_amount_paise)item.append(el('p','Refund amount: '+money(row.refund_amount_paise)+(row.refund_id?' · '+row.refund_id:''),'small muted'));
        list.append(item);
      }
      if(rows.some(row=>row.status==='refund_pending'||(['created','authorized','paid'].includes(row.status)&&!row.booking_request_id))&&refreshAttempts<12){
        refreshAttempts++;refreshTimer=setTimeout(()=>history(panel),5000);
      }
    }catch(e){notice.textContent=e.message;}
  }
  const htmlEscape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const docDate=value=>value?new Date(value).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'}):'—';
  function downloadDocument(d){
    const title=d.type==='receipt'?'Payment receipt':'Internal invoice';
    const fields=[['Document number',d.number],['Issued',docDate(d.date)],['Customer',d.customer_name],['Email',d.customer_email],['Description',d.description],['Centre',d.centre==='gurugram'?'Gurgaon (NH-8)':d.centre==='ghitorni'?'Delhi (Ghitorni)':''],['Payment reference',d.payment_reference],['Order reference',d.order_reference],['Booking reference',d.booking_reference],['Due date',d.due_date?docDate(d.due_date):''],['Status',String(d.status).replaceAll('_',' ')]];
    const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+' | Livance</title><style>body{font:15px/1.6 Arial,sans-serif;color:#14213d;padding:32px;max-width:760px;margin:auto}h1{font-size:28px;margin:8px 0}header{border-bottom:2px solid #f58025;padding-bottom:20px}dl{display:grid;grid-template-columns:170px 1fr;gap:8px;overflow-wrap:anywhere}dt{color:#596378}dd{margin:0}aside{background:#f4f6f8;padding:18px;border-radius:8px;font-size:20px}small{display:block;margin-top:22px;color:#596378}button{padding:10px 16px;margin-top:20px}@media(max-width:480px){body{padding:16px}dl{grid-template-columns:1fr;gap:3px}dd{margin-bottom:8px}}@media print{button{display:none}body{padding:0}}</style></head><body><header><strong style="font-size:25px">Livance<span style="color:#f58025">.</span></strong><p>Livance Management Private Limited</p><h1>'+title+'</h1></header><dl>'+fields.filter(([,v])=>v).map(([k,v])=>'<dt>'+htmlEscape(k)+'</dt><dd>'+htmlEscape(v)+'</dd>').join('')+'</dl><aside><b>'+ (d.type==='receipt'?'Amount originally captured: ':'Invoice amount: ')+htmlEscape(money(d.amount_paise))+'</b>'+(d.refunded_paise?'<p>Refunded: '+htmlEscape(money(d.refunded_paise))+'</p><p>Net paid: '+htmlEscape(money(d.amount_paise-d.refunded_paise))+'</p>':'')+'</aside><small>'+ (d.override?'Configured checkout amount. ':'')+'This document is not a statutory GST tax invoice. Contact Livance accounts for an approved GST invoice if applicable.</small><button onclick="window.print()">Print / Save as PDF</button></body></html>';
    const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=d.number+'.html';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  async function documents(panel){
    if(!panel.isConnected)return;
    const status=panel.querySelector('[data-doc-status]'),list=panel.querySelector('[data-doc-list]'),refresh=panel.querySelector('[data-doc-refresh]');
    if(refresh.disabled)return;refresh.disabled=true;status.textContent='Loading billing documents…';
    try{
      const rows=await bridge.billingDocuments();if(!panel.isConnected)return;
      list.replaceChildren();status.textContent=rows.length?'Download a document, then use Print / Save as PDF.':'No verified payments or invoices yet. Your receipt appears after a payment is captured.';
      if(!rows.length){const a=el('a','Browse workspaces','btn btn-ghost');a.href='/workspaces';a.target='_top';list.append(a);return;}
      for(const d of rows){const item=el('article',null,'lv-document'),details=el('div'),actions=el('div',null,'lv-document-actions');
        details.append(el('span',d.type==='receipt'?'PAYMENT RECEIPT':'INTERNAL INVOICE','eyebrow'),el('h3',d.description),el('p',d.number+' · '+docDate(d.date),'small muted'));
        if(d.payment_reference)details.append(el('p','Payment: '+d.payment_reference,'small muted'));
        if(d.refunded_paise)details.append(el('p','Refunded: '+money(d.refunded_paise),'small muted'));
        actions.append(el('strong',money(d.amount_paise)),el('span',d.type==='receipt'&&d.status==='paid'?'Payment verified':String(d.status).replaceAll('_',' '),'lv-doc-status'));
        const btn=el('button','Download '+(d.type==='receipt'?'receipt':'invoice'),'btn btn-ghost btn-sm');btn.type='button';btn.onclick=()=>downloadDocument(d);actions.append(btn);item.append(details,actions);list.append(item);
      }
    }catch(e){status.textContent=e.message;}
    finally{refresh.disabled=false;}
  }
  async function mount(){
    if(location.hash.split('?')[0]==='#/dashboard/invoices'){const docPanel=document.querySelector('#livance-documents');if(docPanel&&!docPanel.dataset.mounted){docPanel.dataset.mounted='1';docPanel.querySelector('[data-doc-refresh]').onclick=()=>documents(docPanel);await documents(docPanel);}return;}
    if(location.hash.split('?')[0]!=='#/dashboard')return;
    const hero=document.querySelector('#app .dashboard-hero');
    if(!hero||document.querySelector('#livance-checkout-history'))return;
    const panel=el('section',null,'card stack');panel.id='livance-checkout-history';
    panel.innerHTML='<div class="between"><div><span class="eyebrow">YOUR PAYMENTS</span><h2>Payments and bookings</h2><p class="small muted">Verified payments and booking references for this account.</p></div><button type="button" class="btn btn-ghost btn-sm" data-refresh-checkout>Refresh status</button></div><p data-checkout-message class="small muted" role="status">Loading…</p><div data-checkout-history class="stack"></div>';
    hero.insertAdjacentElement('afterend',panel);
    panel.querySelector('[data-refresh-checkout]').onclick=()=>{refreshAttempts=0;history(panel);};
    await history(panel);
  }
  let timer;const schedule=()=>{clearTimeout(timer);timer=setTimeout(mount,50);};
  const root=document.querySelector('#app');if(root)new MutationObserver(schedule).observe(root,{childList:true,subtree:true});
  window.addEventListener('hashchange',schedule);schedule();
})();
