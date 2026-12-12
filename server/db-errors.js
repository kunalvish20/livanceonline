export function dbFailure(context,err){
 const code=String(err?.code||err?.status||'DB_UNAVAILABLE').replace(/[^a-zA-Z0-9_-]/g,'').slice(0,40)||'DB_UNAVAILABLE';
 const detail=String(err?.message||'');
 let help='Check the Supabase project connection and run npm run check:db.';
 if(code==='42501'||/permission denied/i.test(detail))help='Database permission missing. Run sql/013_live_access_repair.sql in the same Supabase project, then retry.';
 else if(['42P01','42703','PGRST204','PGRST205','PGRST202'].includes(code)||/schema cache|does not exist/i.test(detail))help='Database schema is incomplete. Run sql/SETUP_ALL.sql in the same Supabase project, then retry.';
 else if(['401','403','PGRST301','PGRST302'].includes(code)||/invalid api key|invalid jwt/i.test(detail))help='Supabase credentials were rejected. Confirm URL, public key and server secret belong to the same project.';
 else if(/fetch failed|network|timed out|timeout/i.test(detail))help='Cannot reach Supabase. Check internet access, project status and URL.';
 // Never return raw database details or credentials to a public caller.
 console.error(`[database] ${context}: ${code}`);
 return Object.assign(new Error(`${context}. ${help} (${code})`),{status:503,code});
}
