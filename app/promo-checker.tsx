'use client';
import {useEffect,useState} from 'react';
import type {FormEvent} from 'react';
import {createPortal} from 'react-dom';
import {createClient,type SupabaseClient} from '@supabase/supabase-js';

export type PromoPrice={id:string;title:string;price:string};
type Result={valid:boolean;message:string;percent?:number;original_price?:number;discounted_price?:number};
const money=(n:number)=>new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',maximumFractionDigits:2}).format(n);
export default function PromoChecker({prices}:{prices:PromoPrice[]}){
 const [mounted,setMounted]=useState(false);
 const [client,setClient]=useState<SupabaseClient|null>(null);
 const [itemId,setItemId]=useState('');
 const [code,setCode]=useState('');
 const [checking,setChecking]=useState(false);
 const [message,setMessage]=useState('');
 const [result,setResult]=useState<Result|null>(null);
 useEffect(()=>{
  setMounted(true);
  let live=true;
  fetch('/api/public-config',{cache:'no-store'}).then(async response=>{
   if(!response.ok)throw Error('Сервис промокодов временно недоступен');
   const {url,key}=await response.json();
   if(live)setClient(createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}));
  }).catch(()=>{if(live)setMessage('Проверка промокодов временно недоступна');});
  return()=>{live=false};
 },[]);
 useEffect(()=>{setItemId(current=>prices.some(p=>p.id===current)?current:(prices[0]?.id??''));},[prices]);
 const selectedPrice=prices.find(p=>p.id===itemId)?.price;
 const target=mounted?document.getElementById('psycoach-promo-mount'):null;
 if(!target||!prices.length)return null;
 async function check(event:FormEvent){event.preventDefault();if(!client||!itemId||!code.trim())return;
  setChecking(true);setResult(null);setMessage('');
  try{
   const {data,error}=await client.rpc('check_psycoach_discount',{p_code:code.trim(),p_item_id:itemId});
   if(error)throw Error(error.message);
   const answer=data as Result;
   setResult(answer);
   setMessage(answer.message||'Не удалось проверить промокод');
  }catch{setMessage('Не удалось проверить промокод. Попробуйте позже.');}
  finally{setChecking(false);}
 }
 return createPortal(<div className="psycoach-promo" aria-label="Проверка промокода">
  <h3>Есть промокод?</h3>
  <p>Проверьте скидку на выбранную консультацию. Онлайн-оплата на сайте не производится.</p>
  <form onSubmit={check} className="psycoach-promo-form">
   <label>Услуга
    <select value={itemId} onChange={e=>{setItemId(e.target.value);setResult(null);setMessage('');}}>
     {prices.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}
    </select>
    {selectedPrice&&<small className="psycoach-promo-selected-price">Стоимость: {selectedPrice}</small>}
   </label>
   <label>Промокод
    <input type="text" maxLength={24} placeholder="Введите код" autoComplete="off" value={code}
     onChange={e=>{setCode(e.target.value.toUpperCase());setResult(null);setMessage('');}}/>
   </label>
   <button type="submit" className="btn btn-primary" disabled={checking||!client||!itemId||!code.trim()}>
    {checking?'Проверяем...':'Проверить'}
   </button>
  </form>
  {message&&<p role="status" className={'psycoach-promo-message'+(result?.valid?' is-success':'')}>{message}</p>}
  {result?.valid&&typeof result.original_price==='number'&&typeof result.discounted_price==='number'&&<div className="psycoach-promo-result">
   <span>Обычная стоимость: <s>{money(result.original_price)}</s></span>
   <strong>Со скидкой {result.percent}%: {money(result.discounted_price)}</strong>
   <small>Это расчет стоимости, а не оформление заказа.</small>
  </div>}
 </div>,target);
}
