// Pure resolver: only public URL and publishable/anon key can be shared with Vite.
const claims=key=>{try{return JSON.parse(Buffer.from(String(key).split('.')[1],'base64url').toString())}catch{return {}}};
export function isPrivateKey(key){return !!key&&(key.startsWith('sb_secret_')||claims(key).role==='service_role')}
export function resolveSupabaseEnv(env={}) {
 const pick=(...keys)=>keys.map(k=>String(env[k]??'').trim()).find(v=>v&&!/^(?:YOUR_|<|placeholder|https:\/\/your[-_])/i.test(v))||'';
 return {url:pick('SUPABASE_URL','VITE_SUPABASE_URL'),anon:pick('SUPABASE_ANON_KEY','SUPABASE_PUBLISHABLE_KEY','VITE_SUPABASE_ANON_KEY','VITE_SUPABASE_PUBLISHABLE_KEY'),service:pick('SUPABASE_SERVICE_ROLE_KEY','SUPABASE_SECRET_KEY')};
}
export function missingSupabase(env={}) {
 const {url,anon,service}=resolveSupabaseEnv(env);
 const missing=[];try{const u=new URL(url);if(!['https:','http:'].includes(u.protocol)||!['','/'].includes(u.pathname)||u.search||u.hash||u.username||u.password)throw Error();}catch{missing.push('SUPABASE_URL');}
 if(!anon||isPrivateKey(anon)||anon===service||(!anon.startsWith('sb_publishable_')&&claims(anon).role!=='anon'))missing.push('SUPABASE_ANON_KEY');
 if(!isPrivateKey(service))missing.push('SUPABASE_SERVICE_ROLE_KEY');
 try{const ref=/^([a-z0-9]+)\.supabase\.co$/i.exec(new URL(url).hostname)?.[1];if(ref){for(const [name,k] of [['SUPABASE_ANON_KEY',anon],['SUPABASE_SERVICE_ROLE_KEY',service]]){const kr=claims(k).ref;if(kr&&kr!==ref&&!missing.includes(name))missing.push(name)}}}catch{}
 return missing;
}
