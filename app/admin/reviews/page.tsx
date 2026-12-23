'use client';
import {useEffect,useState} from 'react';
import type {CSSProperties,FormEvent} from 'react';
import {createClient,type SupabaseClient} from '@supabase/supabase-js';

type Review={id:string;text:string;topic:string;author:string;visible:boolean};
type Section={items:Review[]};
const initial:Section={items:[]};
const field:CSSProperties={boxSizing:'border-box',width:'100%',padding:10,border:'1px solid #bac9bf',borderRadius:9,background:'#fff'};
const btn:CSSProperties={padding:'10px 14px',border:'1px solid #9fae9e',borderRadius:8,cursor:'pointer',background:'#e7ded2',color:'#2c3e44'};
const actionStyle=(enabled:boolean):CSSProperties=>({...btn,fontWeight:700,color:enabled?'white':'#8a8b86',background:enabled?'#286b50':'#e5e4df',borderColor:enabled?'#256449':'#d5d4ce',cursor:enabled?'pointer':'not-allowed',opacity:enabled?1:.72});
const explain=(error:{code?:string;message?:string}|null|undefined,action:string):string=>{
 if(error?.code==='42501')return 'Недостаточно прав. Войдите под учетной записью владельца.';
 if(error?.code==='22023')return 'Заполните текст, тему и автора у всех видимых отзывов.';
 return 'Не удалось '+action+'. Проверьте соединение и попробуйте снова.';
};
export default function ReviewsEditor(){
 const [client,setClient]=useState<SupabaseClient|null>(null);
 const [signed,setSigned]=useState(false);
 const [loading,setLoading]=useState(true);
 const [loaded,setLoaded]=useState(false);
 const [busy,setBusy]=useState(false);
 const [email,setEmail]=useState('');
 const [password,setPassword]=useState('');
 const [message,setMessage]=useState('');
 const [data,setData]=useState<Section>(initial);
 const [draft,setDraft]=useState<Section>(initial);
 const [published,setPublished]=useState<Section>(initial);
 const dirty=loaded&&JSON.stringify(data)!==JSON.stringify(draft);
 const pending=loaded&&JSON.stringify(draft)!==JSON.stringify(published);
 const missing=(draft.items??[]).flatMap((v,i)=>v.visible!==false&&(!v.text?.trim()||!v.topic?.trim()||!v.author?.trim())?[i+1]:[]);
 const canSave=loaded&&!busy&&dirty;
 const canPublish=loaded&&!busy&&!dirty&&pending&&missing.length===0;
 useEffect(()=>{
  let active=true;let stop:undefined|(()=>void);
  (async()=>{try{
   const res=await fetch('/api/public-config',{cache:'no-store'});
   if(!res.ok)throw Error('config');
   const {url,key}=await res.json();
   const supa=createClient(url,key);
   const {data:{user}}=await supa.auth.getUser();
   if(!active)return;
   setClient(supa);setSigned(Boolean(user));
   const {data:auth}=supa.auth.onAuthStateChange((_event,session)=>{if(active)setSigned(Boolean(session));});
   stop=()=>auth.subscription.unsubscribe();
  }catch{if(active)setMessage('Не удалось подключиться к базе данных. Проверьте соединение.');}
  finally{if(active)setLoading(false);}})();
  return()=>{active=false;stop?.()};
 },[]);
 useEffect(()=>{
  if(!signed||!client)return;
  let active=true;
  setLoaded(false);setData(initial);setDraft(initial);setPublished(initial);setMessage('');
  (async()=>{
   const {data:row,error}=await client.from('site_sections').select('draft_content,published_content').eq('section_key','psycoach_reviews').single();
   if(!active)return;
   if(error){setMessage('Отзывы пока не загружены. Проверьте выполнение SQL-миграции и права доступа.');return;}
   if(!Array.isArray(row?.draft_content?.items)){setMessage('Раздел отзывов не найден в базе данных.');return;}
   const current={items:row.draft_content.items as Review[]};
   const live={items:Array.isArray(row.published_content?.items)?row.published_content.items as Review[]:[]};
   setData(current);setDraft(current);setPublished(live);setLoaded(true);
  })();
  return()=>{active=false;};
 },[signed,client]);
 async function signIn(e:FormEvent){e.preventDefault();if(!client)return;setBusy(true);setMessage('');
  const {error}=await client.auth.signInWithPassword({email,password});
  setBusy(false);setPassword('');
  if(error)setMessage('Не удалось войти. Проверьте почту и пароль.');
 }
 function edit(index:number,patch:Partial<Review>){
  setData(old=>({items:old.items.map((v,i)=>i===index?{...v,...patch}:v)}));setMessage('');
 }
 function move(index:number,by:number){
  setData(old=>{const a=[...old.items],j=index+by;if(j<0||j>=a.length)return old;[a[index],a[j]]=[a[j],a[index]];return {items:a};});setMessage('');
 }
 function add(){setData(old=>({items:[...old.items,{id:crypto.randomUUID(),text:'',topic:'',author:'',visible:false}]}));setMessage('Новый отзыв скрыт до заполнения.');}
 function remove(index:number){if(!window.confirm('Удалить отзыв из черновика?'))return;
  setData(old=>({items:old.items.filter((_,i)=>i!==index)}));setMessage('');
 }
 async function save(){if(!client||!canSave)return;setBusy(true);setMessage('');
  const {data:rows,error}=await client.from('site_sections').update({draft_content:data}).eq('section_key','psycoach_reviews').select('section_key');
  setBusy(false);
  if(error)setMessage(explain(error,'сохранить черновик'));
  else if(!rows?.length)setMessage('Нет прав на сохранение отзывов.');
  else{setDraft(JSON.parse(JSON.stringify(data)) as Section);setMessage('Сохранено в черновик');}
 }
 async function publish(){if(!client||!canPublish)return;
  if(!window.confirm('Опубликовать сохраненные отзывы?'))return;
  setBusy(true);setMessage('');
  const {data:result,error}=await client.rpc('publish_psycoach_reviews');
  setBusy(false);
  if(error)setMessage(explain(error,'опубликовать отзывы'));
  else if(!result||!Array.isArray(result.items))setMessage('Публикация не подтверждена.');
  else{setPublished({items:result.items as Review[]});setMessage('Отзывы опубликованы. Проверьте публичный сайт.');}
 }
 async function logout(){await client?.auth.signOut();setData(initial);setDraft(initial);setPublished(initial);setLoaded(false);setMessage('Вы вышли.');}
 return <main className="cms-admin" style={{maxWidth:1040,margin:'28px auto',padding:20}}>
  <header><h1 style={{fontSize:28}}>Управление отзывами</h1>
   <p><a href="/admin">Первый экран</a> · <a href="/admin/catalog">Услуги и цены</a> · <a href="/admin/details">Другие разделы</a> · <a href="/admin/discounts">Промокоды</a> · <a href="/#reviews" target="_blank" rel="noreferrer">Отзывы на сайте</a></p>
  </header>
  {loading&&<p>Подключение...</p>}
  {client&&!signed&&!loading&&<form onSubmit={signIn} style={{maxWidth:480}}>
   <label>Email<input style={field} type="email" required autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)}/></label>
   <label>Пароль<input style={field} type="password" required autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/></label>
   <button style={btn} disabled={busy} type="submit">Войти</button>
  </form>}
  {signed&&<section>
   <div style={{display:'flex',gap:12,alignItems:'center',flexWrap:'wrap',margin:'20px 0'}}>
    <button type="button" style={btn} onClick={add} disabled={!loaded||busy}>Добавить отзыв</button>
    <button type="button" style={actionStyle(canSave)} disabled={!canSave} onClick={save}>Сохранить черновик</button>
    <button type="button" style={actionStyle(canPublish)} disabled={!canPublish} onClick={publish}>Опубликовать</button>
    <button type="button" style={btn} onClick={logout}>Выйти</button>
   </div>
   {dirty&&<p style={{fontWeight:600}}>Есть несохраненные изменения</p>}
   {!dirty&&pending&&missing.length===0&&<p style={{fontWeight:600}}>Черновик сохранен, ожидает публикации.</p>}
   {loaded&&missing.length>0&&<p role="alert" style={{background:'#fff0ea',color:'#813a24',border:'1px solid #b05b42',borderRadius:8,padding:12}}>Нельзя публиковать: заполните текст, тему и автора видимых отзывов № {missing.join(', ')}. Незаконченные отзывы можно оставить скрытыми.</p>}
   {loaded&&data.items.length===0&&<p>Отзывы отсутствуют. Можно добавить новые карточки.</p>}
   {data.items.map((item,index)=><div key={item.id} style={{background:'#fffdf8',border:'1px solid #c7d3c8',borderRadius:14,marginBottom:14,padding:18}}>
    <div style={{display:'flex',justifyContent:'space-between',gap:10,flexWrap:'wrap',alignItems:'center'}}>
     <strong>Отзыв {index+1}</strong>
     <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
      <button style={btn} type="button" disabled={busy||index===0} onClick={()=>move(index,-1)}>↑</button>
      <button style={btn} type="button" disabled={busy||index===data.items.length-1} onClick={()=>move(index,1)}>↓</button>
      <button style={btn} type="button" disabled={busy} onClick={()=>remove(index)}>Удалить</button>
     </div>
    </div>
    <label style={{display:'block',margin:'12px 0'}}>Текст отзыва<textarea style={{...field,minHeight:100,resize:'vertical'}} value={item.text} onChange={e=>edit(index,{text:e.target.value})}/></label>
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(210px,1fr))',gap:12,marginBottom:12}}>
     <label>Тема<input style={field} value={item.topic} onChange={e=>edit(index,{topic:e.target.value})}/></label>
     <label>Автор<input style={field} value={item.author} onChange={e=>edit(index,{author:e.target.value})}/></label>
    </div>
    <label><input type="checkbox" checked={item.visible!==false} onChange={e=>edit(index,{visible:e.target.checked})}/> Показывать на сайте</label>
   </div>)}
  </section>}
  {message&&<p role="status" style={{padding:12,borderRadius:8,background:'#e5ebe8',marginTop:14}}>{message}</p>}
 </main>;
}
