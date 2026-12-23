// Сохраняет исходную разметку и оформление отзывов.
const quoteIcon = "<svg class=\"icon review-quote\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z\"/><path d=\"M15 21c3 0 7-1 7-8V5c0-1.25-.757-2.017-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2h.75c0 2.25.25 4-2.75 4v3c0 1 0 1 1 1z\"/></svg>";
type Review = {id:string;text:string;topic:string;author:string;visible?:boolean};
const esc=(x:unknown)=>String(x??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
export function renderReviews(value:unknown):string|null {
 if(!value||typeof value!=='object'||!('items' in value)||!Array.isArray(value.items))return null;
 const items=value.items as Review[];
 if(items.length>100)return null;
 return items.filter(item=>item&&item.visible!==false&&typeof item.text==='string'&&typeof item.topic==='string'&&typeof item.author==='string')
  .map(item=>'<article class="review-card reveal">'+quoteIcon+'<p class="review-text">'+esc(item.text)+'</p><div class="review-meta"><span class="review-topic">'+esc(item.topic)+'</span><span class="review-author">'+esc(item.author)+'</span></div></article>')
  .join('\n');
}
export function replaceReviewsGrid(html:string,cards:string):string{
 const s=html.indexOf('id="reviews"');
 if(s<0)return html;
 const sectionEnd=html.indexOf('</section>',s);
 const grid=html.indexOf('<div class="grid-3">',s);
 if(grid<0||sectionEnd<grid)return html;
 const inside=grid+'<div class="grid-3">'.length;
 const matcher=/<\/?div\b[^>]*>/g; matcher.lastIndex=inside;
 let depth=1;let match:RegExpExecArray|null;
 while((match=matcher.exec(html))){
  depth+=match[0].startsWith('</')?-1:1;
  if(depth===0){if(match.index>sectionEnd)return html;return html.slice(0,inside)+'\n'+cards+'\n        '+html.slice(match.index);}
 }
 return html;
}
