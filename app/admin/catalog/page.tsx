'use client';
import {useEffect,useState} from 'react';
import type {FormEvent,CSSProperties} from 'react';
import {createClient,type SupabaseClient} from '@supabase/supabase-js';
type Kind='services'|'pricing';
type Item={id:string;title:string;description:string;visible:boolean;iconIndex:number;price?:string;note?:string};
type Section={items:Item[]};
const initial:Section={items:[]};
export default function CatalogEditor(){
 const [client,setClient]=useState<SupabaseClient|null>(null);
 const [signed,setSigned]=useState(false);
 const [loading,setLoading]=useState(true);
 const [kind,setKind]=useState<Kind>('services');
 const [data,setData]=useState<Section>(initial);
 const [email,setEmail]=useState('');
 const [password,setPassword]=useState('');
 const [message,setMessage]=useState('');
 const [busy,setBusy]=useState(false);
 const [savedDraft,setSavedDraft]=useState<Section>(initial);
 const [publishedData,setPublishedData]=useState<Section>(initial);
 const [loaded,setLoaded]=useState(false);
 const dirty=loaded&&JSON.stringify(data)!==JSON.stringify(savedDraft);
 const pendingPublish=loaded&&JSON.stringify(savedDraft)!==JSON.stringify(publishedData);
 useEffect(()=>{
  let active=true;let unsubscribe:(()=>void)|undefined;
  (async()=>{try{
   const r=await fetch('/api/public-config',{cache:'no-store'});
   if(!r.ok)throw Error('Не удалось получить конфигурацию базы');
   const {url,key}=await r.json();
   const supa=createClient(url,key);
   const {data:{user}}=await supa.auth.getUser();
   if(!active)return;
   setClient(supa);setSigned(Boolean(user));
   const {data:auth}=supa.auth.onAuthStateChange((_event,session)=>{if(active)setSigned(Boolean(session));});
   unsubscribe=()=>auth.subscription.unsubscribe();
  }catch(e){if(active)setMessage(String(e));}finally{if(active)setLoading(false);}})();
  return()=>{active=false;unsubscribe?.();};
 },[]);
 useEffect(()=>{
  if(!signed||!client)return;
  let active=true;
  setData(initial);setSavedDraft(initial);setPublishedData(initial);setLoaded(false);setMessage('');
  (async()=>{
   const {data,error}=await client.from('site_sections').select('draft_content,published_content').eq('section_key','psycoach_'+kind).single();
   if(!active)return;
   if(error){setMessage('Ошибка чтения: '+error.message);return;}
   if(!data?.draft_content?.items || !Array.isArray(data.draft_content.items)){setMessage('Карточки отсутствуют. Проверьте SQL инициализации.');return;}
   const draft={items:data.draft_content.items as Item[]};
   const published={items:Array.isArray(data.published_content?.items)?data.published_content.items as Item[]:[]};
   setData(draft);setSavedDraft(draft);setPublishedData(published);setLoaded(true);
  })();
  return()=>{active=false;};
 },[client,signed,kind]);
 async function login(e:FormEvent){e.preventDefault();if(!client)return;setBusy(true);setMessage('');
  const {error}=await client.auth.signInWithPassword({email,password});setPassword('');setBusy(false);
  if(error)setMessage('Ошибка входа: '+error.message);
 }
 function edit(index:number,patch:Partial<Item>){setData(prev=>({items:prev.items.map((v,i)=>i===index?{...v,...patch}:v)}));}
 function shift(index:number,step:number){setData(prev=>{const items=[...prev.items];const j=index+step;if(j<0||j>=items.length)return prev;[items[index],items[j]]=[items[j],items[index]];return {items};});}
 function add(){setData(prev=>({items:[...prev.items,{id:crypto.randomUUID(),title:'Новая карточка',description:'',visible:false,iconIndex:0,...(kind==='pricing'?{price:'0 ₽',note:''}:{})}]}));}
 function remove(index:number){if(!window.confirm('Удалить карточку из черновика?'))return;setData(prev=>({items:prev.items.filter((_,i)=>i!==index)}));}
 async function save(){if(!client)return;setBusy(true);setMessage('');
  const {data:rows,error}=await client.from('site_sections').update({draft_content:data}).eq('section_key','psycoach_'+kind).select('section_key');
  setBusy(false);if(error)setMessage('Ошибка: '+error.message);else if(!rows?.length)setMessage('Нет прав на сохранение');else{setSavedDraft(JSON.parse(JSON.stringify(data)) as Section);setMessage('Сохранено в черновик');}
 }
 async function publish(){if(!client)return;if(dirty){setMessage('Сначала сохраните черновик');return;}
  if(!window.confirm('Опубликовать сохраненные карточки раздела?'))return;
  setBusy(true);setMessage('');
  const {data:published,error}=await client.rpc('publish_psycoach_catalog_section',{p_section_key:'psycoach_'+kind});
  setBusy(false);
  if(error)setMessage('Публикация не выполнена: '+error.message);
  else if(published&&Array.isArray(published.items)){setPublishedData({items:published.items as Item[]});setMessage('Раздел опубликован. Проверьте сайт.');}
  else setMessage('Публикация не подтверждена');
 }
 async function logout(){await client?.auth.signOut();setData(initial);setSavedDraft(initial);setPublishedData(initial);setLoaded(false);setMessage('Вы вышли');}
 const field:CSSProperties={boxSizing:'border-box',width:'100%',padding:10,border:'1px solid #bac9bf',borderRadius:9,background:'#fff'};
 const btn:CSSProperties={border:'1px solid #9fae9e',borderRadius:8,padding:'10px 14px',cursor:'pointer',background:'#e7ded2',color:'#2c3e44'};
 const saveEnabled=loaded&&!busy&&dirty;
 const publishEnabled=loaded&&!busy&&!dirty&&pendingPublish;
 const actionStyle=(enabled:boolean):CSSProperties=>({
  ...btn,fontWeight:700,
  border:enabled?'1px solid #256449':'1px solid #d5d4ce',
  background:enabled?'#286b50':'#e5e4df',
  color:enabled?'#ffffff':'#8a8b86',
  cursor:enabled?'pointer':'not-allowed',
  opacity:enabled?1:0.72,
  boxShadow:enabled?'0 2px 6px rgba(20,70,48,0.22)':'none',
  transition:'background-color 0.15s ease, color 0.15s ease'
 });
 return <main className="cms-admin" style={{maxWidth:1050,margin:'28px auto',padding:20}}>
  <header><h1 style={{fontSize:28}}>Управление карточками</h1><p>Направления работы и стоимость консультаций</p><p><a href="/admin">Первый экран</a> · <a href="/admin/details">Другие разделы</a> · <a href="/admin/discounts">Промокоды</a> · <a href="/admin/reviews">Отзывы</a> · <a href="/" target="_blank" rel="noreferrer">Публичный сайт</a></p></header>
  {loading&&<p>Подключение...</p>}
  {client&&!signed&&!loading&&<form onSubmit={login} style={{maxWidth:500}}>
   <label>Email<input style={field} type="email" required autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)}/></label>
   <label>Пароль<input style={field} type="password" required autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/></label>
   <button style={btn} disabled={busy}>Войти</button>
  </form>}
  {signed&&<div>
   <div style={{display:'flex',gap:12,flexWrap:'wrap',alignItems:'center',margin:'20px 0'}}>
    <label>Раздел <select style={{...field,width:'auto'}} value={kind} onChange={e=>{if(dirty&&!window.confirm('Несохраненные изменения будут потеряны. Продолжить?'))return;setKind(e.target.value as Kind);}}><option value="services">Направления работы</option><option value="pricing">Стоимость</option></select></label>
    <button style={btn} onClick={add} disabled={!loaded}>Добавить карточку</button>
    <button style={actionStyle(saveEnabled)} onClick={save} disabled={!saveEnabled}>Сохранить черновик</button>
    <button style={actionStyle(publishEnabled)} onClick={publish} disabled={!publishEnabled}>Опубликовать</button>
    <button style={btn} onClick={logout}>Выйти</button>
   </div>
   {dirty&&<p style={{fontWeight:600}}>Есть несохраненные изменения</p>}
   {!dirty&&pendingPublish&&<p style={{fontWeight:600}}>Черновик сохранен, изменения ожидают публикации</p>}
   {data.items.map((item,index)=><section key={item.id} style={{background:'#fffdf8',border:'1px solid #c7d3c8',borderRadius:14,padding:18,marginBottom:14}}>
    <div style={{display:'flex',justifyContent:'space-between',gap:10,flexWrap:'wrap'}}>
     <strong>Карточка {index+1}</strong>
     <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
      <button style={btn} disabled={index===0} onClick={()=>shift(index,-1)}>↑</button>
      <button style={btn} disabled={index===data.items.length-1} onClick={()=>shift(index,1)}>↓</button>
      <button style={btn} onClick={()=>remove(index)}>Удалить</button>
     </div>
    </div>
    <label style={{display:'block',margin:'12px 0'}}>Название<input style={field} value={item.title} onChange={e=>edit(index,{title:e.target.value})}/></label>
    {kind==='pricing'&&<div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))',gap:12}}>
     <label>Цена<input style={field} value={item.price??''} onChange={e=>edit(index,{price:e.target.value})}/></label>
     <label>Примечание<input style={field} value={item.note??''} onChange={e=>edit(index,{note:e.target.value})}/></label>
    </div>}
    <label style={{display:'block',margin:'12px 0'}}>Описание<textarea style={{...field,minHeight:65}} value={item.description} onChange={e=>edit(index,{description:e.target.value})}/></label>
    <label><input type="checkbox" checked={item.visible!==false} onChange={e=>edit(index,{visible:e.target.checked})}/> Показывать на сайте</label>
   </section>)}
   {!data.items.length&&<p>Карточки еще не загружены. Проверьте таблицу в базе.</p>}
  </div>}
  {message&&<p role="status" style={{padding:12,borderRadius:8,background:'#e5ebe8',whiteSpace:'pre-wrap'}}>{message}</p>}
 </main>;
}
