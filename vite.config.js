import {defineConfig,loadEnv} from 'vite';
import {resolve} from 'node:path';
import {resolveSupabaseEnv,isPrivateKey} from './server/env-values.js';
import {buildSite,devPage} from './scripts/build-site.mjs';
function middleware(server){server.middlewares.use((req,res,next)=>{if(!['GET','HEAD'].includes(req.method))return next();const result=devPage(req.url);if(!result)return next();if(result.redirect){res.statusCode=301;res.setHeader('Location',result.redirect);return res.end();}if(result.portal){req.url='/portal.html';return next();}res.setHeader('Content-Type','text/html; charset=utf-8');res.end(result.html);});}
function sitePages(){return {name:'livance-seo-pages',configureServer:middleware,configurePreviewServer:middleware,closeBundle(){buildSite(resolve(import.meta.dirname,'dist'));}}}
export default defineConfig(({mode})=>{const env={...loadEnv(mode,import.meta.dirname,''),...process.env};const {url,anon,service}=resolveSupabaseEnv(env);return ({
  define:{'import.meta.env.VITE_SUPABASE_URL':JSON.stringify(url),'import.meta.env.VITE_SUPABASE_ANON_KEY':JSON.stringify(isPrivateKey(anon)||anon===service?'':anon)},
  publicDir:'client/public',plugins:[sitePages()],
  server:{port:5173,proxy:{'/api':{target:`http://localhost:${Number(process.env.PORT||loadEnv(mode,process.cwd(),'PORT').PORT)||3001}`,changeOrigin:true}}},
  build:{outDir:'dist',rollupOptions:{input:{portal:resolve(import.meta.dirname,'portal.html')}}}
});});
