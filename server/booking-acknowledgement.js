const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const displayDate=value=>{const date=new Date(value);return Number.isNaN(date.getTime())?'To be confirmed':new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeZone:'Asia/Kolkata'}).format(date)};
const amount=value=>Number(value)>0&&Number.isFinite(Number(value))?new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(Number(value)/100):'To be confirmed';
const service=row=>({meeting_room:'Meeting room',day_pass:'Day pass',virtual_office:'Virtual office',credits:'Workspace credits'}[row.kind]||'Workspace');
const details=row=>[
  ['Booking reference',row.id],['Service',service(row)],['Centre',row.centre||'To be confirmed'],
  ['Requested for',row.booking_date?displayDate(row.booking_date):'To be confirmed'],
  ['Submitted',displayDate(row.created_at)],['Customer email',row.member_email],
  ...(row.business?[['Business',row.business]]:[]),['Booking request status',row.status]
];

function documentHtml({title,intro,notice,lines,footer,sample=false}){
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title><style>
  *{box-sizing:border-box}body{font:16px/1.55 Arial,sans-serif;color:#14213d;background:#f3f5f9;margin:0;padding:32px}.sheet{position:relative;max-width:760px;margin:auto;background:#fff;padding:42px;border:1px solid #d9dfeb;border-radius:16px;box-shadow:0 16px 40px #14213d12}.brand{font-size:25px;font-weight:800}.brand i{font-style:normal;color:#d9692a}h1{font-size:29px;line-height:1.2;margin:32px 0 8px}p{margin:8px 0 20px}.notice{background:#fff4ed;border-left:4px solid #d9692a;padding:14px 17px;font-weight:700}.details{border-top:1px solid #e0e5ef;margin:26px 0}.detail{display:flex;justify-content:space-between;gap:20px;padding:12px 0;border-bottom:1px solid #e0e5ef}.detail span{color:#59657b}.detail b{text-align:right;overflow-wrap:anywhere}.small{font-size:13px;color:#59657b}.print{border:0;background:#d9692a;color:white;border-radius:8px;padding:11px 17px;font:700 14px Arial;cursor:pointer}.watermark{position:absolute;top:30px;right:40px;color:#b42318;border:2px solid #b42318;border-radius:5px;padding:5px 10px;transform:rotate(7deg);font-weight:800;letter-spacing:.08em}@media(max-width:560px){body{padding:0}.sheet{border:0;border-radius:0;padding:24px}.detail{display:block}.detail b{display:block;text-align:left}.watermark{right:24px;top:18px}}@media print{body{background:white;padding:0}.sheet{max-width:none;border:0;box-shadow:none;padding:0}.print{display:none}}
  </style></head><body><main class="sheet">${sample?'<span class="watermark">TEST ONLY</span>':''}<div class="brand">Livance<i>.</i></div><h1>${escapeHtml(title)}</h1><p>${escapeHtml(intro)}</p><div class="notice">${escapeHtml(notice)}</div><div class="details">${lines.map(([label,value])=>`<div class="detail"><span>${escapeHtml(label)}</span><b>${escapeHtml(value)}</b></div>`).join('')}</div><p class="small">${escapeHtml(footer)}</p><button class="print" onclick="window.print()">Print / Save as PDF</button></main></body></html>`;
}

export function bookingAcknowledgement(row){
  return documentHtml({title:'Booking request acknowledgement',intro:'This confirms that we received your request. Our team will review availability and contact you.',notice:'This is not a payment receipt or tax invoice. No payment has been collected through this website.',lines:[...details(row),['Estimated amount',amount(row.requested_total_paise)],['Payment received','No']],footer:'The estimated amount may change after the team confirms your booking. Keep your reference number when contacting Livance.'});
}

export function samplePaymentReceipt(row){
  return documentHtml({title:'TEST payment receipt preview',intro:'This is a sample layout for testing the future paid booking journey.',notice:'TEST ONLY — no real payment was made. This is not a valid payment receipt or tax invoice.',lines:[...details(row),['Sample transaction ID',`TEST-${String(row.id).slice(0,8).toUpperCase()}`],['Sample amount (not charged)',amount(row.requested_total_paise)],['Payment status','SIMULATED — NOT PAID']],footer:'A real receipt will only be issued after a payment gateway verifies a completed transaction.',sample:true});
}
