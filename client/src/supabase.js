import {createClient} from '@supabase/supabase-js';
const url=import.meta.env.VITE_SUPABASE_URL||'https://placeholder.supabase.co';
const anon=import.meta.env.VITE_SUPABASE_ANON_KEY||'placeholder';
const validUrl=(()=>{try{return ['http:','https:'].includes(new URL(url).protocol)}catch{return false}})();
export const supabase=createClient(validUrl?url:'https://placeholder.supabase.co',anon.startsWith('sb_secret_')?'placeholder':anon);
export const configured=!!(
  validUrl&&!anon.startsWith('sb_secret_')&&import.meta.env.VITE_SUPABASE_URL&&
  import.meta.env.VITE_SUPABASE_ANON_KEY&&
  !/YOUR_PROJECT_REF|placeholder/i.test(url)&&
  !/YOUR_SUPABASE_PUBLISHABLE_KEY|placeholder/i.test(anon)
);
export async function api(path,{method='GET',body,token}={}){const r=await fetch('/api'+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});const data=r.status===204?null:await r.json();if(!r.ok)throw Error(data?.error||'Request failed');return data}
