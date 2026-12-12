import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import bridge from './live-bridge.js';
import {preloadRazorpay,openRazorpay} from './razorpay-host.js';
import siteSettings from '../../content/settings.json';
import './pixel-match.css';
// The original two HTML applications remain visually untouched. Only business actions
// are replaced with a secure Supabase/Auth/API adapter. They run in a same-origin iframe.
window.LIVANCE_BRIDGE=bridge;
window.LIVANCE_RAZORPAY={preload:preloadRazorpay,open:openRazorpay};
const admin=window.location.pathname.startsWith('/admin');
const recovery=new URLSearchParams(location.search).has('recovery')||location.hash.includes('type=recovery');
const local=['localhost','127.0.0.1','::1'].includes(window.location.hostname);
const bookingRoute=['/virtual-office/checkout','/checkout-vo','/checkout','/book'].some(p=>window.location.pathname===p);
const policyBlocked=bookingRoute&&import.meta.env.PROD&&!local&&!(siteSettings.privacyApproved&&siteSettings.termsApproved&&siteSettings.refundApproved);
const pathname=window.location.pathname;
const params=new URLSearchParams(window.location.search);
const mapped=pathname==='/virtual-office/checkout'?'/checkout-vo':pathname==='/book'?(params.get('type')==='day_pass'?'/day-pass':'/meeting-rooms'):pathname==='/user-login'?'/login':pathname;
if(pathname==='/book'){if(params.get('centre')==='delhi')params.set('centre','ghitorni');if(params.get('centre')==='gurgaon')params.set('centre','gurugram');}
const loginPreview=admin||mapped==='/login'||mapped==='/dashboard';
if(mapped==='/checkout-vo'){const plan=params.get('plan');if(!['gst','company',...(siteSettings.businessAddressCheckoutApproved?['address']:[])].includes(plan))params.delete('plan');const centre=params.get('centre');if(centre==='delhi')params.set('centre','ghitorni');else if(centre==='gurgaon')params.set('centre','gurugram');else if(!['ghitorni','gurugram'].includes(centre))params.delete('centre');}
const initialRoute=(admin?'/admin':mapped)+(params.size?'?'+params.toString():'');
window.LIVANCE_SETTINGS=siteSettings;
const source='/reference/livance-public.html'+'#'+initialRoute;
window.LIVANCE_PUBLIC_PATHS=['/','/virtual-office','/virtual-office/company-registration','/virtual-office/gst-registration','/dedicated-seats','/dedicated-desk','/workspaces','/locations','/locations/nh-8','/locations/ghitorni','/locations/cyber-city-gurugram','/locations/ghitorni-delhi','/day-pass','/meeting-rooms','/gallery','/contact','/terms','/refund-policy','/privacy-policy','/private-cabins','/hot-desks','/managed-office','/virtual-office/business-address','/virtual-office/delhi','/virtual-office/gurgaon','/about','/testimonials'];
function App(){const[error,setError]=useState('');const[notice,setNotice]=useState('');
 useEffect(()=>{document.title=admin?'Livance Admin Portal':'Livance — Flexible Workspaces';
 const fn=e=>{setNotice(e.detail);setTimeout(()=>setNotice(''),12000)};
 window.addEventListener('livance-live-error',fn);return()=>window.removeEventListener('livance-live-error',fn);
 },[]);
 return <main className="livance-preview">
  {!bridge.enabled&&<div className="live-banner" role="status">Account service setup required — configure SUPABASE_URL and SUPABASE_ANON_KEY in the root .env.local, then restart.</div>}
  {notice&&<div className="live-alert" role="alert">{notice}</div>}
  {policyBlocked?<div className="livance-error" role="status"><h1>Online booking is not yet enabled.</h1><p>Contact Livance for assistance while the legal policies are being approved.</p><a href="/contact">Contact Livance</a></div>:error?<div className="livance-error">Unable to load the original Livance interface. {error}</div>:
  !bridge.enabled&&!loginPreview?<div className="livance-error" role="alert">Member and admin features need Supabase settings. Add SUPABASE_URL and SUPABASE_ANON_KEY to .env.local, then restart the dev server.</div>:
  <iframe className="livance-frame" title={admin?'Livance admin':'Livance website'} src={source} onError={()=>setError('The reference HTML did not load.')} allow="clipboard-write; payment"/>}
 </main>}
if(admin||recovery){document.documentElement.classList.add('crm-mode');import('./crm.jsx');}else{createRoot(document.getElementById('root')).render(<App/>);}
