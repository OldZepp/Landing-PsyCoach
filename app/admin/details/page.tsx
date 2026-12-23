'use client';
import {useEffect,useState} from 'react';
import type {CSSProperties,FormEvent} from 'react';
import {createClient,type SupabaseClient} from '@supabase/supabase-js';

type Kind='method'|'faq'|'about'|'contact';
type Item={id:string;title:string;description:string;visible:boolean;iconIndex:number};
type Section={items?:Item[];note?:string;paragraph1?:string;paragraph2?:string;intro?:string;phone?:string;email?:string;location?:string};
const names:Record<Kind,string>={method:'Метод работы',faq:'Частые вопросы',about:'Обо мне',contact:'Контакты'};
const defaults:Section={};
const field:CSSProperties={boxSizing:'border-box',width:'100%',padding:11,border:'1px solid #bac9bf',borderRadius:9,background:'#fff'};
const standard:CSSProperties={border:'1px solid #9fae9e',borderRadius:8,padding:'10px 14px',cursor:'pointer',background:'#e7ded2',color:'#2c3e44'};
const action=(enabled:boolean):CSSProperties=>({...standard,fontWeight:700,border:enabled?'1px solid #256449':'1px solid #d5d4ce',background:enabled?'#286b50':'#e5e4df',color:enabled?'white':'#8a8b86',cursor:enabled?'pointer':'not-allowed',opacity:enabled?1:0.72});
export default function DetailEditor(){
 const [client,setClient]=useState<SupabaseClient|null>(null);
 const [signed,setSigned]=useState(false);
 const [kind,setKind]=useState<Kind>('method');
 const [data,setData]=useState<Section>(defaults);
 const [draft,setDraft]=useState<Section>(defaults);
 const [published,setPublished]=useState<Section>(defaults);
 const [loaded,setLoaded]=useState(false);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [email,setEmail]=useState('');
 const [password,setPassword]=useState('');
 const [message,setMessage]=useState('');
 const dirty=loaded&&JSON.stringify(data)!==JSON.stringify(draft);
 const pending=loaded&&JSON.stringify(draft)!==JSON.stringify(published);
 // Незаполненные записи можно сохранять как черновик, но нельзя публиковать.
 // Скрытые вопросы не проверяем: они не попадут на публичный сайт.
 const invalidFaqItems=kind==='faq'?(draft.items??[]).flatMap((item,i)=>
  item.visible!==false&&(!item.title?.trim()||!item.description?.trim())?[i+1]:[]
 ):[];
 const canSave=loaded&&!busy&&dirty;
 const canPublish=loaded&&!busy&&!dirty&&pending&&invalidFaqItems.length===0;
 useEffect(()=>{
  let active=true;let stop:undefined|(()=>void);
  (async()=>{try{
   const res=await fetch('/api/public-config',{cache:'no-store'});
   if(!res.ok)throw Error('Нет публичной конфигурации Supabase');
   const {url,key}=await res.json();
   const supa=createClient(url,key);
   const {data:{user}}=await supa.auth.getUser();
   if(!active)return;
   setClient(supa);setSigned(Boolean(user));
   const {data:auth}=supa.auth.onAuthStateChange((_event,session)=>{if(active)setSigned(Boolean(session));});
   stop=()=>auth.subscription.unsubscribe();
  }catch(e){if(active)setMessage(String(e));}finally{if(active)setLoading(false);}})();
  return()=>{active=false;stop?.()};
 },[]);
 useEffect(()=>{
  if(!signed||!client)return;
  let active=true;
  setLoaded(false);setData(defaults);setDraft(defaults);setPublished(defaults);setMessage('');
  (async()=>{
   const {data:row,error}=await client.from('site_sections').select('draft_content,published_content').eq('section_key','psycoach_'+kind).single();
   if(!active)return;
   if(error){setMessage('Ошибка загрузки: '+error.message);return;}
   if(!row){setMessage('Раздел не найден. Нужно выполнить SQL-скрипт.');return;}
   const current=row.draft_content as Section;
   const live=row.published_content as Section;
   setData(current);setDraft(current);setPublished(live);setLoaded(true);
  })();
  return()=>{active=false;};
 },[client,signed,kind]);
 async function signIn(e:FormEvent){e.preventDefault();if(!client)return;setBusy(true);setMessage('');
  const {error}=await client.auth.signInWithPassword({email,password});setPassword('');setBusy(false);
  if(error)setMessage('Ошибка входа: '+error.message);
 }
 function change(key:keyof Section,value:string){setData(v=>({...v,[key]:value}));setMessage('');}
 function listChange(next:Item[]){setData(v=>({...v,items:next}));setMessage('');}
 function editItem(i:number,p:Partial<Item>){listChange((data.items??[]).map((v,n)=>n===i?{...v,...p}:v));}
 function move(i:number,by:number){const a=[...(data.items??[])],j=i+by;if(j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]];listChange(a);}
 function add(){listChange([...(data.items??[]),{id:crypto.randomUUID(),title:'Новая запись',description:'',visible:false,iconIndex:0}]);}
 function remove(i:number){if(window.confirm('Удалить запись из черновика?'))listChange((data.items??[]).filter((_,j)=>i!==j));}
 async function save(){if(!client||!canSave)return;setBusy(true);setMessage('');
  const {data:rows,error}=await client.from('site_sections').update({draft_content:data}).eq('section_key','psycoach_'+kind).select('section_key');
  setBusy(false);
  if(error)setMessage('Ошибка сохранения: '+error.message);
  else if(!rows?.length)setMessage('Недостаточно прав для сохранения');
  else{setDraft(JSON.parse(JSON.stringify(data)) as Section);setMessage('Сохранено в черновик');}
 }
 async function publish(){if(!client||!canPublish)return;
  if(!window.confirm('Опубликовать сохраненный черновик раздела?'))return;
  setBusy(true);setMessage('');
  const {data:result,error}=await client.rpc('publish_psycoach_detail_section',{p_section_key:'psycoach_'+kind});
  setBusy(false);
  if(error)setMessage('Ошибка публикации: '+error.message);
  else if(!result)setMessage('Публикация не подтверждена');
  else{setPublished(result as Section);setMessage('Раздел опубликован. Проверьте публичный сайт.');}
 }
 async function logout(){await client?.auth.signOut();setData(defaults);setDraft(defaults);setPublished(defaults);setLoaded(false);}
 function textField(key:keyof Section,label:string,rows=3){
  return <label style={{display:'block',margin:'12px 0'}}>{label}
   <textarea rows={rows} style={{...field,resize:'vertical'}} value={String(data[key]??'')} onChange={e=>change(key,e.target.value)}/>
  </label>;
 }
 return <main className="cms-admin" style={{maxWidth:1040,margin:'28px auto',padding:20}}>
  <header><h1 style={{fontSize:28}}>Редактирование разделов сайта</h1>
   <p><a href="/admin">Первый экран</a> · <a href="/admin/catalog">Услуги и цены</a> · <a href="/admin/discounts">Промокоды</a> · <a href="/admin/reviews">Отзывы</a> · <a href="/" target="_blank" rel="noreferrer">Публичный сайт</a></p>
  </header>
  {loading&&<p>Подключаем базу...</p>}
  {client&&!signed&&!loading&&<form onSubmit={signIn} style={{maxWidth:480}}>
   <label>Email<input type="email" autoComplete="username" required style={field} value={email} onChange={e=>setEmail(e.target.value)}/></label>
   <label>Пароль<input type="password" autoComplete="current-password" required style={field} value={password} onChange={e=>setPassword(e.target.value)}/></label>
   <button style={standard} disabled={busy}>Войти</button>
  </form>}
  {signed&&<section>
   <div style={{display:'flex',gap:12,alignItems:'center',flexWrap:'wrap',margin:'18px 0'}}>
    <label>Раздел <select style={{...field,width:'auto'}} value={kind} onChange={e=>{if(dirty&&!window.confirm('Несохраненные изменения будут потеряны. Продолжить?'))return;setKind(e.target.value as Kind);}}>
      {Object.entries(names).map(([v,label])=><option key={v} value={v}>{label}</option>)}
    </select></label>
    <button style={action(canSave)} onClick={save} disabled={!canSave}>Сохранить черновик</button>
    <button style={action(canPublish)} onClick={publish} disabled={!canPublish}>Опубликовать</button>
    <button style={standard} onClick={logout}>Выйти</button>
   </div>
   {dirty&&<p style={{fontWeight:600}}>Есть несохраненные изменения</p>}
   {!dirty&&pending&&invalidFaqItems.length===0&&<p style={{fontWeight:600}}>Черновик сохранен, ожидает публикации</p>}
   {loaded&&kind==='faq'&&invalidFaqItems.length>0&&<p role="alert" style={{padding:12,border:'1px solid #b05b42',borderRadius:8,background:'#fff0ea',color:'#813a24'}}>Публикация недоступна: заполните название и ответ у видимых вопросов № {invalidFaqItems.join(', ')}. Можно сохранить незаконченные записи как черновик или скрыть их до заполнения.</p>}
   {loaded&&(kind==='method'||kind==='faq')&&<>
    {kind==='method'&&textField('note','Примечание под этапами работы',2)}
    <button style={standard} onClick={add}>Добавить {kind==='faq'?'вопрос':'этап'}</button>
    {(data.items??[]).map((item,i)=><div key={item.id} style={{background:'#fffdf8',border:'1px solid #c7d3c8',borderRadius:14,margin:'14px 0',padding:16}}>
     <div style={{display:'flex',justifyContent:'space-between',gap:10,flexWrap:'wrap'}}>
      <strong>{kind==='faq'?'Вопрос':'Этап'} {i+1}</strong>
      <div style={{display:'flex',gap:7}}><button style={standard} disabled={i===0} onClick={()=>move(i,-1)}>↑</button><button style={standard} disabled={i===(data.items?.length??0)-1} onClick={()=>move(i,1)}>↓</button><button style={standard} onClick={()=>remove(i)}>Удалить</button></div>
     </div>
     <label>Название<input style={field} value={item.title} onChange={e=>editItem(i,{title:e.target.value})}/></label>
     <label>Описание<textarea rows={3} style={field} value={item.description} onChange={e=>editItem(i,{description:e.target.value})}/></label>
     <label><input type="checkbox" checked={item.visible!==false} onChange={e=>editItem(i,{visible:e.target.checked})}/> Показывать на сайте</label>
    </div>)}
   </>}
   {loaded&&kind==='about'&&<>{textField('paragraph1','Биография и квалификация',5)}{textField('paragraph2','Описание подхода',4)}{textField('note','Текст о документах',2)}</>}
   {loaded&&kind==='contact'&&<>{textField('intro','Текст над формой',4)}
    {(['phone','email','location'] as const).map(key=><label key={key} style={{display:'block',margin:'12px 0'}}>{key==='phone'?'Телефон':key==='email'?'Email':'Адрес'}
     <input style={field} value={data[key]??''} onChange={e=>change(key,e.target.value)}/></label>)}
    <p>Форма пока не отправляет обращения. Контактные ссылки остаются неактивными в версии для портфолио.</p>
   </>}
  </section>}
  {message&&<p role="status" style={{padding:12,borderRadius:8,background:'#e5ebe8'}}>{message}</p>}
 </main>;
}
