// Trusted local admin utility. Never run this in the frontend or deploy it as a public endpoint.
import {missing,setupMessage} from '../server/env.js';
import {createClient} from '@supabase/supabase-js';
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
const email='kunalvishwakarma2903@gmail.com';
async function main(){
 if(missing.length)throw Error(setupMessage());
 if(!process.stdin.isTTY)throw Error('Run this command in your interactive VS Code terminal.');
 const admin=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 let account;
 for(let page=1;page<=10000;page++){
  const {data,error}=await admin.auth.admin.listUsers({page,perPage:100});if(error)throw Error('Could not find Auth user. Check private key and URL.');
  account=data.users.find(u=>u.email?.toLowerCase()===email);if(account||data.users.length<100)break;
 }
 if(!account)throw Error('Create the user in Supabase Authentication > Users or register first.');
 const {data:profile,error}=await admin.from('profiles').select('role').eq('id',account.id).maybeSingle();if(error||profile?.role!=='member')throw Error('Run sql/MEMBER_ACCOUNT.sql first. This utility only changes a member password.');
 const muted=new Writable({write(_chunk,_encoding,cb){cb()}});
 const rl=createInterface({input:process.stdin,output:muted,terminal:true});
 let password,confirm;
 try{process.stdout.write('New member password (hidden, min 12 characters): ');password=await rl.question('');process.stdout.write('\nConfirm new password (hidden): ');confirm=await rl.question('');process.stdout.write('\n');}finally{rl.close()}
 if(password.length<12||password!==confirm)throw Error('Passwords must match and have at least 12 characters.');
 const {error:changeError}=await admin.auth.admin.updateUserById(account.id,{password});if(changeError)throw Error('Password update failed: '+(changeError.code||changeError.status||'Auth error'));
 console.log('Member password updated. Email verification status was not changed. Sign out and sign in with the new password.');
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
