// Список исходных SVG-иконок сохранен из версии master.
import { catalogIcons } from './catalog-icons';
export type CatalogKind = 'services'|'pricing';
export type CatalogItem = {id:string;title:string;description:string;visible:boolean;iconIndex:number;price?:string;note?:string};
export type CatalogData = {items:CatalogItem[]};
const escapeHTML=(v:string)=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
export function renderCatalogCards(kind: CatalogKind, value: unknown): string | null {
 if (!value || typeof value !== 'object' || !('items' in value) || !Array.isArray(value.items)) return null;
 const items=value.items as CatalogItem[];
 if(items.length>100) return null;
 return items.filter(x=>x&&x.visible!==false).map(item=>{
  const index=Number.isInteger(item.iconIndex)?item.iconIndex:0;
  const icon=catalogIcons[kind][index]??catalogIcons[kind][0];
  const title=escapeHTML(String(item.title??''));
  const description=escapeHTML(String(item.description??''));
  if(kind==='services')return '<article class="service-card reveal">'+icon+'<h3>'+title+'</h3><p>'+description+'</p></article>';
  const price=escapeHTML(String(item.price??''));
  const note=item.note?'<p class="price-note">'+escapeHTML(String(item.note))+'</p>':'';
  return '<article class="price-card reveal">'+icon+'<h3>'+title+'</h3><div class="price">'+price+'</div>'+note+'<p>'+description+'</p></article>';
 }).join('\n');
}
// Заменяем только внутреннее содержимое целевой сетки; остальную страницу не трогаем.
export function replaceCatalogGrid(html:string,id:CatalogKind,cards:string):string {
 const sectionStart=html.indexOf('id="'+id+'"');
 if(sectionStart<0)return html;
 const gridStart=html.indexOf('<div class="grid-3">',sectionStart);
 if(gridStart<0)return html;
 const innerStart=gridStart+'<div class="grid-3">'.length;
 const tag=/<\/?div\b[^>]*>/g;
 tag.lastIndex=innerStart;let depth=1;let match:RegExpExecArray|null;
 while((match=tag.exec(html))){
  depth+=match[0].startsWith('</')?-1:1;
  if(depth===0)return html.slice(0,innerStart)+'\n'+cards+'\n        '+html.slice(match.index);
 }
 return html;
}
