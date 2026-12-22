import Script from 'next/script';
import { createClient } from '@supabase/supabase-js';
import { legacyMarkup } from './legacy-markup';
import { renderCatalogCards, replaceCatalogGrid } from './catalog';
import { applyDetails } from './details';

export const dynamic = 'force-dynamic';
type Hero = { title: string; subtitle: string };
function escapeHTML(input: string) {
 return input.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
async function getHero(): Promise<Hero | null> {
 const url = process.env.SUPABASE_URL;
 const key = process.env.SUPABASE_PUBLISHABLE_KEY;
 if (!url || !key) return null;
 try {
  const client = createClient(url, key, {auth:{persistSession:false, autoRefreshToken:false}});
  const { data, error } = await client.rpc('get_published_psycoach_hero');
  if (error || !data || typeof data.title !== 'string' || typeof data.subtitle !== 'string') {
   console.error('CMS published hero not available', error?.message);
   return null;
  }
  return {title:data.title, subtitle:data.subtitle};
 } catch (e) { console.error('CMS hero read failed', e); return null; }
}
async function getCatalog():Promise<Record<'services'|'pricing',unknown>|null>{
 const url=process.env.SUPABASE_URL, key=process.env.SUPABASE_PUBLISHABLE_KEY;
 if(!url||!key)return null;
 try{
  const supabase=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error}=await supabase.rpc('get_published_psycoach_catalog');
  if(error){console.error('Catalog read failed',error.message);return null;}
  return data&&typeof data==='object'?data as Record<'services'|'pricing',unknown>:null;
 }catch(error){console.error('Catalog fetch failed',error);return null;}
}
async function getDetails():Promise<Record<string,unknown>|null>{
 const url=process.env.SUPABASE_URL, key=process.env.SUPABASE_PUBLISHABLE_KEY;
 if(!url||!key)return null;
 try{
  const supabase=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error}=await supabase.rpc('get_published_psycoach_details');
  if(error){console.error('Details read failed',error.message);return null;}
  return data&&typeof data==='object'?data as Record<string,unknown>:null;
 }catch(error){console.error('Details fetch failed',error);return null;}
}
export default async function Home() {
 const [hero,catalog,details] = await Promise.all([getHero(),getCatalog(),getDetails()]);
 let html = legacyMarkup;
 if (hero) {
  html = html.replace(/(<h1 id="hero-title">)[\s\S]*?(<\/h1>)/, (_, start, end) => start + escapeHTML(hero.title) + end);
  html = html.replace(/(<p style="font-size: 1\.2rem; margin: 20px 0 24px; color: var\(--text-muted\);">)[\s\S]*?(<\/p>)/, (_, start, end) => start + escapeHTML(hero.subtitle) + end);
 }
 if(catalog){
  for(const kind of ['services','pricing'] as const){
    const cards=renderCatalogCards(kind,catalog[kind]);
    if(cards!==null)html=replaceCatalogGrid(html,kind,cards);
  }
 }
 if(details)html=applyDetails(html,details);
 return <><div dangerouslySetInnerHTML={{__html:html}}/><Script src="/legacy.js" strategy="afterInteractive"/></>;
}
