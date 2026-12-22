import {methodIcons} from './method-icons';
type Card={id:string;title:string;description:string;visible?:boolean;iconIndex?:number};
const esc=(x:unknown)=>String(x??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
function sectionReplace(html:string,id:string,modify:(content:string)=>string):string {
 const match=new RegExp('<section\\b[^>]*\\bid="'+id+'"[^>]*>[\\s\\S]*?<\\/section>').exec(html);
 if(!match)return html;
 return html.slice(0,match.index)+modify(match[0])+html.slice(match.index+match[0].length);
}
function gridReplace(section:string,cards:string):string {
 const start=section.indexOf('<div class="grid-3">');
 if(start<0)return section;
 const pos=start+'<div class="grid-3">'.length;
 const tag=/<\/?div\b[^>]*>/g;tag.lastIndex=pos;
 let depth=1;let match:RegExpExecArray|null;
 while((match=tag.exec(section))){
  depth+=match[0].startsWith('</')?-1:1;
  if(depth===0)return section.slice(0,pos)+'\n'+cards+'\n        '+section.slice(match.index);
 }
 return section;
}
function listItems(x:unknown):Card[]|null {
 if(!x||typeof x!=='object'||!('items' in x)||!Array.isArray(x.items))return null;
 const a=x.items as Card[];
 if(a.length>50)return null;
 return a.filter(it=>it && typeof it.title==='string' && typeof it.description==='string'&&it.visible!==false);
}
export function applyDetails(html:string,values:Record<string,unknown>):string {
 const method=listItems(values.method);
 if(method){
  const cards=method.map((it,i)=>{
   const icon=methodIcons[Number.isInteger(it.iconIndex)?Number(it.iconIndex):i]??methodIcons[0];
   return '<article class="step-card reveal"><div class="counter">'+String(i+1).padStart(2,'0')+'</div>'+icon+'<h3>'+esc(it.title)+'</h3><p>'+esc(it.description)+'</p></article>';
  }).join('\n');
  html=sectionReplace(html,'method',sec=>{
   let output=gridReplace(sec,cards);
   const v=values.method as {note?:unknown};
   if(typeof v.note==='string'){
    output=output.replace(/(Онлайн-сессии — Zoom, Google Meet или WhatsApp)/,esc(v.note));
   }
   return output;
  });
 }
 const questions=listItems(values.faq);
 if(questions){
  const cards=questions.map(it=>'<div class="faq-item"><div class="faq-question" role="button" tabindex="0" aria-expanded="false"><span>'+esc(it.title)+'</span><svg class="icon faq-chevron" viewBox="0 0 24 24" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg></div><div class="faq-answer">'+esc(it.description)+'</div></div>').join('\n');
  html=sectionReplace(html,'faq',sec=>{
   const begin=sec.indexOf('<div class="faq-item">');
   const end=sec.lastIndexOf('\n      </div>\n    </section>');
   if(begin<0||end<=begin)return sec;
   return sec.slice(0,begin)+cards+sec.slice(end);
  });
 }
 const about=values.about as {paragraph1?:unknown;paragraph2?:unknown;note?:unknown}|undefined;
 if(about&&typeof about==='object'){
  html=sectionReplace(html,'about',sec=>{
   let idx=0;
   let out=sec.replace(/<p(?: style="margin-top: 12px;")?>([\s\S]*?)<\/p>/g,(m,inside)=>{
    if(idx===0&&typeof about.paragraph1==='string'){idx++;return '<p>'+esc(about.paragraph1)+'</p>';}
    if(idx===1&&typeof about.paragraph2==='string'){idx++;return '<p style="margin-top: 12px;">'+esc(about.paragraph2)+'</p>';}
    idx++;return m;
   });
   if(typeof about.note==='string')out=out.replace('Сертификаты и дипломы — по запросу.',esc(about.note));
   return out;
  });
 }
 const contact=values.contact as {intro?:unknown;phone?:unknown;email?:unknown;location?:unknown}|undefined;
 if(contact&&typeof contact==='object'){
  if(typeof contact.intro==='string'){
   html=sectionReplace(html,'contact',sec=>sec.replace(/(<p style="text-align: center; max-width: 600px; margin: 0 auto 32px;">)[\s\S]*?(<\/p>)/,(_,a,b)=>a+esc(contact.intro)+b));
  }
  // Контактные ссылки остаются неактивными в демонстрационной версии.
  const footerStart=html.indexOf('<footer class="footer">');
  if(footerStart>=0){
   let footer=html.slice(footerStart);
   if(typeof contact.phone==='string')footer=footer.replace('+7 (999) 123-45-67',esc(contact.phone));
   if(typeof contact.email==='string')footer=footer.replace('hello@example.com',esc(contact.email));
   if(typeof contact.location==='string')footer=footer.replace('Санкт-Петербург, м. Петроградская',esc(contact.location));
   html=html.slice(0,footerStart)+footer;
  }
 }
 return html;
}
