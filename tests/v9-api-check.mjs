// Local integration test: real Express routes + Supabase SDK + controlled HTTP fixture.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
const uid='4c6a7f1d-f017-43cb-b6c3-bd9949529454';let rejectProfile=false,rejectBookings=false,invalidSession=false;
const response=(res,status,body)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(body))};
const fixture=createServer((req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname;
 if(path==='/auth/v1/user')return invalidSession?response(res,401,{code:'bad_jwt',message:'bad token'}):response(res,200,{id:uid,email:'member@example.invalid',aud:'authenticated',user_metadata:{full_name:'Member'},app_metadata:{},created_at:'2026-01-01T00:00:00Z'});
 if(path==='/rest/v1/profiles')return rejectProfile?response(res,403,{code:'42501',message:'permission denied for table profiles'}):response(res,200,[{id:uid,role:'member',full_name:'Member'}]);
 if(path==='/rest/v1/livance_public_state')return response(res,200,[{version:1,payload:{centres:[{key:'gurugram'}],rooms:[]}}]);
 if(path==='/rest/v1/livance_booking_requests')return rejectBookings?response(res,403,{code:'42501',message:'permission denied'}):response(res,200,[]);
 if(path==='/rest/v1/livance_checkout_orders')return response(res,200,[]);
 return response(res,404,{code:'PGRST205',message:'missing table'});
});
fixture.listen(0,'127.0.0.1');await once(fixture,'listening');
Object.assign(process.env,{NODE_ENV:'test',SUPABASE_URL:`http://127.0.0.1:${fixture.address().port}`,SUPABASE_ANON_KEY:'sb_publishable_fixture',SUPABASE_SERVICE_ROLE_KEY:'sb_secret_fixture'});
let appServer;
try{
 const {default:app}=await import('../server/index.js');appServer=app.listen(0,'127.0.0.1');await once(appServer,'listening');const base=`http://127.0.0.1:${appServer.address().port}/api/v2`;
 const get=async(path,auth=false)=>{const r=await fetch(base+path,{headers:auth?{Authorization:'Bearer local-fixture-token'}:{}});return [r.status,await r.json()]};
 assert.equal((await get('/session'))[0],401);assert.equal((await get('/session',true))[1].role,'member');assert.equal((await get('/availability'))[0],200);assert.equal((await get('/public-state'))[0],200);
 rejectProfile=true;const [ps,pb]=await get('/session',true);assert.equal(ps,503);assert.match(pb.error,/013_live_access_repair/);rejectProfile=false;
 rejectBookings=true;const [bs,bb]=await get('/availability');assert.equal(bs,503);assert.match(bb.error,/013_live_access_repair/);rejectBookings=false;
 invalidSession=true;assert.equal((await get('/session',true))[0],401);
 console.log('PASS: Express/Supabase SDK fixture: session, anonymous guard, public catalogue, availability, profile and availability grant failure, expired token. No hosted database used.');
}finally{appServer?.closeAllConnections();appServer?.close();fixture.closeAllConnections();fixture.close();}
