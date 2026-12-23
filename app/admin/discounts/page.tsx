'use client';
import {useEffect,useState} from 'react';
import type {CSSProperties,FormEvent} from 'react';
import {createClient,type SupabaseClient} from '@supabase/supabase-js';

type CodeRow={id:number;code:string;discount_percent:number;expires_at:string;is_active:boolean};
const field:CSSProperties={width:'100%',padding:10,border:'1px solid #bac9bf',borderRadius:8,background:'#fff'};
const btn:CSSProperties={padding:'10px 14px',border:'1px solid #9fae9e',borderRadius:8,cursor:'pointer',background:'#e7ded2',color:'#2c3e44'};
const action=(active:boolean):CSSProperties=>({...btn,fontWeight:700,color:active?'white':'#8a8b86',background:active?'#286b50':'#e5e4df',borderColor:active?'#256449':'#d5d4ce',cursor:active?'pointer':'not-allowed'});
const normalize=(code:string)=>code.trim().toUpperCase();
// Технические коды ошибок Supabase/PostgreSQL не выводим пользователю.
type DbError={code?:string;message?:string;status?:number};
function explainError(error:DbError|null|undefined,action:string):string{
 const code=error?.code;
 const detail=(error?.message??'').toLowerCase();
 if(code==='23505')return 'Промокод с таким названием уже существует. Введите другой код или найдите существующий в списке ниже.';
 if(code==='23514'||code==='22P02')return 'Проверьте введенные данные: название промокода, размер скидки и дату окончания.';
 if(code==='42501'||detail.includes('permission denied')||detail.includes('row-level security'))return 'Недостаточно прав для этого действия. Войдите под учетной записью администратора.';
 if(code==='23503')return 'Запись связана с другими данными. Удалить ее сейчас нельзя.';
 if(detail.includes('jwt')||detail.includes('token')||error?.status===401)return 'Срок сеанса истек. Войдите в админку повторно.';
 if(detail.includes('fetch')||detail.includes('network')||detail.includes('timeout'))return 'Не удалось связаться с сервером. Проверьте подключение к интернету и попробуйте снова.';
 if(detail.includes('invalid login credentials'))return 'Неверный адрес электронной почты или пароль.';
 if(detail.includes('email not confirmed'))return 'Адрес электронной почты не подтвержден.';
 return 'Не удалось '+action+'. Попробуйте снова. Если ошибка повторится, проверьте настройки базы данных.';
}
export default function DiscountsAdmin(){
 const [client,setClient]=useState<SupabaseClient|null>(null);
 const [signed,setSigned]=useState(false);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const [email,setEmail]=useState('');
 const [password,setPassword]=useState('');
 const [rows,setRows]=useState<CodeRow[]>([]);
 const [code,setCode]=useState('');
 const [percent,setPercent]=useState('10');
 const [expiry,setExpiry]=useState('');
 const [active,setActive]=useState(true);
 const [listLoaded,setListLoaded]=useState(false);
 const [copiedId,setCopiedId]=useState<number|null>(null);
 useEffect(()=>{
  let live=true;let stop:undefined|(()=>void);
  (async()=>{try{
   const response=await fetch('/api/public-config',{cache:'no-store'});
   if(!response.ok)throw Error('Не удалось получить настройки Supabase');
   const {url,key}=await response.json();
   const supa=createClient(url,key);
   const {data:{user}}=await supa.auth.getUser();
   if(!live)return;
   setClient(supa);setSigned(Boolean(user));
   const {data:auth}=supa.auth.onAuthStateChange((_event,session)=>{if(live)setSigned(Boolean(session));});
   stop=()=>auth.subscription.unsubscribe();
  }catch(e){if(live)setMessage('Не удалось подключиться к базе данных. Проверьте соединение и настройки сайта.');}finally{if(live)setLoading(false);}})();
  return()=>{live=false;stop?.()};
 },[]);
 useEffect(()=>{
  if(!signed||!client)return;
  let live=true;
  setListLoaded(false);
  (async()=>{
   const {data,error}=await client.from('discount_codes').select('id,code,discount_percent,expires_at,is_active').order('id',{ascending:false});
   if(!live)return;
   if(error)setMessage(explainError(error,'загрузить промокоды'));
   else{setRows((data??[]) as CodeRow[]);setListLoaded(true);}
  })();
  return()=>{live=false;};
 },[signed,client]);
 async function signIn(e:FormEvent){e.preventDefault();if(!client)return;setBusy(true);setMessage('');
  const {error}=await client.auth.signInWithPassword({email,password});setPassword('');setBusy(false);
  if(error)setMessage(explainError(error,'войти'));
 }
 async function refresh(){
  if(!client)return;
  const {data,error}=await client.from('discount_codes').select('id,code,discount_percent,expires_at,is_active').order('id',{ascending:false});
  if(error)throw Error(explainError(error,'обновить список промокодов'));
  setRows((data??[]) as CodeRow[]);setListLoaded(true);
 }
 async function create(e:FormEvent){
  e.preventDefault();if(!client||busy)return;
  const value=normalize(code),valuePercent=Number(percent);
  if(!/^[A-Z0-9_-]{4,24}$/.test(value)){setMessage('Код: от 4 до 24 символов, латинские буквы, цифры, _ или -.');return;}
  if(!Number.isInteger(valuePercent)||valuePercent<1||valuePercent>100){setMessage('Скидка должна быть целым числом от 1 до 100%.');return;}
  if(!expiry){setMessage('Укажите дату окончания действия.');return;}
  setBusy(true);setMessage('');
  const {error}=await client.from('discount_codes').insert({code:value,discount_percent:valuePercent,expires_at:expiry,is_active:active});
  if(error){setMessage(explainError(error,'создать промокод'));setBusy(false);return;}
  try{await refresh();setCode('');setMessage('Промокод создан');}catch(e){setMessage('Промокод создан, но список не обновился. Обновите страницу. '+(e instanceof Error?e.message:''));}
  setBusy(false);
 }
 async function copyCode(row:CodeRow){
  try{
   await navigator.clipboard.writeText(row.code);
   setCopiedId(row.id);
   setMessage('Промокод '+row.code+' скопирован в буфер обмена');
  }catch{
   setCopiedId(null);
   setMessage('Не удалось скопировать промокод. Проверьте разрешение браузера на доступ к буферу обмена.');
  }
 }
 async function toggle(row:CodeRow){if(!client||busy)return;setBusy(true);setMessage('');
  const {data,error}=await client.from('discount_codes').update({is_active:!row.is_active}).eq('id',row.id).select('id');
  if(error||!data?.length)setMessage(error?explainError(error,'изменить состояние промокода'):'Не удалось изменить состояние промокода. Проверьте права администратора.');
  else{setRows(list=>list.map(x=>x.id===row.id?{...x,is_active:!x.is_active}:x));setMessage(row.is_active?'Промокод выключен':'Промокод включен');}
  setBusy(false);
 }
 async function remove(row:CodeRow){if(!client||busy||!window.confirm('Удалить промокод '+row.code+' без возможности восстановления?'))return;
  setBusy(true);setMessage('');
  const {data,error}=await client.from('discount_codes').delete().eq('id',row.id).select('id');
  if(error||!data?.length)setMessage(error?explainError(error,'удалить промокод'):'Не удалось удалить промокод. Проверьте права администратора.');
  else{setRows(list=>list.filter(x=>x.id!==row.id));setMessage('Промокод удален');}
  setBusy(false);
 }
 async function logout(){await client?.auth.signOut();setRows([]);setListLoaded(false);setMessage('Вы вышли');}
 return <main className="cms-admin" style={{maxWidth:1000,margin:'28px auto',padding:20}}>
  <header><h1 style={{fontSize:28}}>Скидки и промокоды</h1>
   <p><a href="/admin">Первый экран</a> · <a href="/admin/catalog">Услуги и цены</a> · <a href="/admin/details">Другие разделы</a> · <a href="/admin/reviews">Отзывы</a> · <a href="/#pricing" target="_blank" rel="noreferrer">Публичная стоимость</a></p>
  </header>
  {loading&&<p>Подключение...</p>}
  {client&&!signed&&!loading&&<form onSubmit={signIn} style={{maxWidth:480}}>
   <label>Email<input style={field} type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)}/></label>
   <label>Пароль<input style={field} type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/></label>
   <button style={btn} disabled={busy}>Войти</button>
  </form>}
  {signed&&<>
   <form onSubmit={create} style={{background:'#fffdf8',border:'1px solid #c7d3c8',borderRadius:12,padding:18,marginTop:18}}>
    <h2 style={{fontSize:21}}>Новый промокод</h2>
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))',gap:12}}>
     <label>Код<input style={field} maxLength={24} required placeholder="WELCOME10" autoComplete="off" value={code} onChange={e=>setCode(e.target.value.toUpperCase())}/></label>
     <label>Скидка, %<input style={field} type="number" min={1} max={100} step={1} required value={percent} onChange={e=>setPercent(e.target.value)}/></label>
     <label>Действует по (включительно)<input style={field} type="date" required value={expiry} onChange={e=>setExpiry(e.target.value)}/></label>
    </div>
    <label style={{display:'block',margin:'12px 0'}}><input type="checkbox" checked={active} onChange={e=>setActive(e.target.checked)}/> Активен</label>
    <button type="submit" style={action(!busy)} disabled={busy}>Создать промокод</button>
   </form>
   <section style={{marginTop:24}}>
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8}}>
     <h2 style={{fontSize:21}}>Промокоды</h2><button style={btn} onClick={logout}>Выйти</button>
    </div>
    {!listLoaded&&<p>Загрузка списка...</p>}
    {listLoaded&&rows.length===0&&<p>Промокодов еще нет.</p>}
    {listLoaded&&rows.map(row=><div key={row.id} style={{border:'1px solid #c7d3c8',borderRadius:10,background:'#fffdf8',padding:14,marginBottom:10,display:'flex',gap:12,alignItems:'center',justifyContent:'space-between',flexWrap:'wrap'}}>
     <div><strong>{row.code}</strong> · {row.discount_percent}% <div style={{fontSize:14,color:'#52686c'}}>Действует по {row.expires_at} · {row.is_active?'Включен':'Выключен'}{row.expires_at<new Date().toISOString().slice(0,10)?' · срок истек':''}</div></div>
     <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
      <button style={copiedId===row.id?{...btn,background:'#286b50',borderColor:'#256449',color:'#fff'}:btn} type="button" onClick={()=>copyCode(row)}>{copiedId===row.id?'Скопировано':'Скопировать'}</button>
      <button style={btn} disabled={busy} onClick={()=>toggle(row)}>{row.is_active?'Выключить':'Включить'}</button>
      <button style={btn} disabled={busy} onClick={()=>remove(row)}>Удалить</button>
     </div>
    </div>)}
   </section>
  </>}
  {message&&<p role="status" style={{marginTop:14,padding:12,background:'#e5ebe8',borderRadius:8}}>{message}</p>}
 </main>;
}
