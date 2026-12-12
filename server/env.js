import {config} from 'dotenv';
import {fileURLToPath} from 'node:url';
import {resolveSupabaseEnv,missingSupabase} from './env-values.js';
// Root-relative paths work even when the command is launched from a different directory.
config({path:fileURLToPath(new URL('../.env.local',import.meta.url))});
config({path:fileURLToPath(new URL('../.env',import.meta.url))});
const {url,anon,service}=resolveSupabaseEnv(process.env);
if(url)process.env.SUPABASE_URL=url;
if(anon)process.env.SUPABASE_ANON_KEY=anon;
if(service)process.env.SUPABASE_SERVICE_ROLE_KEY=service;
export const missing=missingSupabase(process.env);
export const setupMessage=()=>`Supabase setup missing or invalid: ${missing.join(', ')}. Fill the project root .env.local and restart both servers.`;
