(()=>{
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)], page=location.pathname.split('/').pop()||'index.html', params=new URLSearchParams(location.search);
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem('astex-'+k))??d}catch{return d}},write=(k,v)=>{try{localStorage.setItem('astex-'+k,JSON.stringify(v))}catch{}};
let vat=read('vat',false),cart=read('cart',[]),quote=read('quote',[]),favorites=read('favorites',[]),qty=1,ram=false,disk=false,prod=CATALOG.find(p=>p.id===params.get('id'))||CATALOG[0];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), money=(n,v=vat)=>new Intl.NumberFormat('bg-BG',{minimumFractionDigits:2,maximumFractionDigits:2}).format(Math.round(n*(v?1.2:1)*100)/100).replace(/\d(?=(?:\d{3})+,)/g,'$& ')+' €',label=()=>vat?'с ДДС':'без ДДС',discount=q=>q>=10?.95:q>=5?.97:1, unit=(p,q)=>Math.round(p*discount(q)*100)/100;
const get=id=>CATALOG.find(p=>p.id===id)||PACKS.find(p=>p.id===id), categories=['Лаптопи','Настолни компютри','Монитори','Сървъри и сторидж','Мрежово оборудване','Принтери и МФУ','Периферия и аксесоари','UPS и захранване','Софтуер и лицензи','Сигурност и архивиране','Изработка на сайтове','Услуги и поддръжка'];
const catLink=c=>c==='Изработка на сайтове'?'websites.html':c==='Услуги и поддръжка'?'info.html?page=services':'category.html?cat='+encodeURIComponent(c);
const count=a=>a.reduce((n,x)=>n+x.qty,0);
function sync(){write('cart',cart);write('quote',quote);write('favorites',favorites);$$('[data-badge]').forEach(el=>{let n=el.dataset.badge==='cart'?count(cart):favorites.length;el.textContent=n;el.hidden=!n;el.closest('a').setAttribute('aria-label',(el.dataset.badge==='cart'?'Количка':'Любими')+' ('+n+')')});let title=$('[data-preview=account] .action-title');if(title){const signed=read('session',false);title.textContent=signed?'Моят профил':'Вход';title.closest('a').href=signed?'profile.html':'account.html'}}
function toast(t){$('.toast')?.remove();const d=document.createElement('div');d.className='toast';d.setAttribute('role','status');d.textContent=t;document.body.append(d);setTimeout(()=>d.remove(),3000)}
function add(k,id,q=1,config='',price){const p=get(id);if(!p)return;if(k==='cart'&&!p.stock){toast('Продуктът е по заявка. Свържете се с нас за повече информация.');return}const a=k==='cart'?cart:quote;const key=id+'|'+config;let item=a.find(x=>x.key===key);if(item)item.qty+=q;else a.push({key,id,qty:q,config,price:price??p.price??null});sync();if(k==='cart'&&(page==='cart.html'||page==='profile.html'))renderDynamic();toast(k==='cart'?'Добавено в количката':'Добавено в запитването за оферта')}
function priceRefresh(){
 $$('[data-price]').forEach(el=>{let n=Number(el.dataset.price),v=money(n);if(el.querySelector('span')){let m=v.match(/^(.*)(,\d{2} €)$/);if(m){el.childNodes[0].textContent=m[1];el.querySelector('span').textContent=m[2]}else el.textContent=v}else el.textContent=v});
 $$('[data-alt-price]').forEach(el=>el.textContent=(vat?'без ДДС: ':'с ДДС: ')+money(+el.dataset.altPrice,!vat));$$('[data-vat-label]').forEach(el=>el.textContent=label());
 $$('button[aria-pressed]').filter(b=>['без ДДС','с ДДС'].includes(b.textContent.trim())).forEach(b=>{let active=(b.textContent.trim()==='с ДДС')===vat;b.setAttribute('aria-pressed',active);b.style.background=active?'#fff':'transparent';b.style.color=active?'#181626':'#fff'});
 $$('article[data-product]').forEach(a=>{let b=$('[aria-label="Добави в любими"]',a);if(b){let on=favorites.includes(a.dataset.product);b.style.color=on?'#5b3fd6':'#33415a';b.style.background=on?'#eee9ff':'#fff';b.setAttribute('aria-pressed',on)}})
}
function card(p){return p.markup||'<article data-product="'+p.id+'" class="panel"><div data-image-link="'+p.id+'" style="background:#eef1f5;display:grid;place-items:center;aspect-ratio:16/10">'+p.image+'</div><p class="muted">'+esc(p.brand||p.category)+'</p><a href="product.html?id='+p.id+'"><strong>'+esc(p.name)+'</strong></a><p class="muted">'+esc(p.spec)+'</p><p>'+ (p.stock?'В наличност':'По заявка')+'</p><div class="price" data-price="'+p.price+'">'+money(p.price)+'</div><button class="btn" aria-label="Добави в запитване за оферта">Добави в запитване</button></article>'}
const grid=(ps)=>ps.map(card).join('')||'<div class="panel empty"><h2>Няма намерени продукти</h2><p>Променете филтрите или потърсете друг продукт.</p></div>';
const shell=(title,body)=>'<div class="shell"><div class="crumb"><a href="index.html">Начало</a> › '+esc(title)+'</div><h1>'+esc(title)+'</h1>'+body+'</div>';
function category(){
 let box=$('#catalog-grid');if(!box)return;let cat=params.get('cat')||'Лаптопи',search=params.get('q'),promo=params.has('promo'),all=params.has('all'),title=search!==null?'Резултати от търсене':promo?'Промоции':all?'Всички продукти':cat;
 $('main h1').textContent=title;let crumb=$('main>div:first-child');crumb.innerHTML='<a href="index.html">Начало</a> › '+esc(title);let sub=$('main h1').parentElement.querySelector('p');if(sub)sub.textContent=search!==null?'Търсене: „'+search+'“':'Техника и решения за вашия бизнес.';
 let pool=CATALOG.filter(p=>search!==null?[p.name,p.brand,p.category,p.spec,p.id].join(' ').toLowerCase().includes(search.toLowerCase()):promo?p.promo:all?true:p.category===cat);
 let aside=$('main aside'),toolbar=$('#catalog-toolbar'),sort=$('select',toolbar),filterGroups=$$('aside div:has(>h2)',document);
 if(cat!=='Лаптопи'||search!==null||promo||all){filterGroups.slice(2).forEach(d=>d.hidden=true);$$('input[type=checkbox]',aside).forEach(x=>x.checked=false);}
 if(cat==='Лаптопи'&&search===null&&!promo&&!all){let g=filterGroups.find(g=>$('h2',g).textContent==='Процесор');if(g){for(let name of ['Core Ultra 5','Core Ultra 7']){let l=document.createElement('label');l.style.cssText='display:flex;align-items:center;gap:10px;min-height:44px;font-size:15px';l.innerHTML='<input type="checkbox" style="width:18px;height:18px;accent-color:#5b3fd6">'+name+'<span style="margin-left:auto;font-size:13px"></span>';g.append(l)}}}let optionText=l=>[...l.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim();
 function match(p,g,v){switch(g){case 'Наличност':return p.stock===(v==='В наличност');case 'Цена без ДДС':return v.startsWith('до')?p.price<600:v.startsWith('600')?p.price>=600&&p.price<900:v.startsWith('900')?p.price>=900&&p.price<=1300:p.price>1300;case 'Марка':return p.brand===v;case 'Размер на екрана':return p.name.includes(v);default:return p.spec.includes(v)}}
 function render(){let groups=filterGroups.filter(g=>!g.hidden).map(g=>({g:$('h2',g).textContent,labels:$$('label',g)}));let active=groups.map(g=>({...g,selected:g.labels.filter(l=>$('input',l).checked).map(optionText)}));let pass=(p,skip)=>active.every(g=>g.g===skip||!g.selected.length||g.selected.some(v=>match(p,g.g,v)));let ps=pool.filter(p=>pass(p));for(let g of groups)for(let l of g.labels){let s=$('span',l);if(s)s.textContent=pool.filter(p=>pass(p,g.g)&&match(p,g.g,optionText(l))).length}
 if(sort?.value==='asc'||sort?.selectedIndex===1)ps.sort((a,b)=>a.price-b.price);if(sort?.value==='desc'||sort?.selectedIndex===2)ps.sort((a,b)=>b.price-a.price);
 box.innerHTML=grid(ps);let countEl=$('span:first-child',toolbar);countEl.textContent=ps.length+' от '+pool.length+' продукта';$$('button',toolbar).forEach(b=>b.remove());active.forEach(g=>g.labels.filter(l=>$('input',l).checked).forEach(l=>{let b=document.createElement('button');b.className='filter-chip';b.textContent=optionText(l)+' ×';b.onclick=()=>{$('input',l).checked=false;render()};toolbar.insertBefore(b,sort.parentElement)}));priceRefresh()}
 aside.addEventListener('change',render);sort?.addEventListener('change',render);$('button',aside)?.addEventListener('click',()=>{$$('input',aside).forEach(i=>i.checked=false);render()});render();
}
function product(){
 let detail=$('#product-detail');if(!detail)return;document.title='Astex – '+prod.name;
 if(prod.id!=='AX-1001'){
  let crumb=$('main>div:first-child');crumb.innerHTML='<a href="index.html">Начало</a> › <a href="'+catLink(prod.category)+'">'+esc(prod.category)+'</a> › '+esc(prod.name);
  detail.innerHTML='<div class="panel" style="flex:1.4 1 380px;display:grid;place-items:center;min-height:290px;background:#eef1f5">'+prod.image.replace(/width: 50%/,'width: 65%')+'</div><div style="flex:1 1 300px;min-width:0"><p class="muted">'+esc(prod.brand||prod.category)+' · '+prod.id+'</p><h1 style="font-size:34px;line-height:1.1">'+esc(prod.name)+'</h1><p>'+esc(prod.spec)+'</p><p class="muted">Фактура за всяка поръчка</p></div><div id="custom-buy" class="panel" style="flex:0 1 340px"></div>';
  $('#spec').innerHTML='<div class="panel"><h2>Технически характеристики</h2><div class="line"><strong>Марка</strong><span>'+esc(prod.brand)+'</span></div><div class="line"><strong>Продуктов код</strong><span>'+esc(prod.id)+'</span></div>'+prod.spec.split(' · ').map(t=>'<div class="line">'+esc(t)+'</div>').join('')+'<div class="line"><strong>Гаранция / срок</strong><span>'+esc(prod.warranty)+'</span></div></div>';$('#desc').innerHTML='<div class="panel"><h2>Описание</h2><p>'+esc(prod.description)+'</p></div>';
 }else{
  let buy=detail.lastElementChild;buy.id='custom-buy';let gallery=detail.firstElementChild;gallery.innerHTML='<div class="panel" style="display:grid;place-items:center;aspect-ratio:1/1">'+prod.image+'</div>';let hero=null;let original=null;$$('button[aria-label]',gallery).forEach(b=>b.onclick=()=>{let svg=$('svg',b);if(hero&&svg){hero.outerHTML=b.getAttribute('aria-label')==='Изглед отпред'?original:svg.outerHTML.replace(/width: [^;]+/,'width: 62%');hero=gallery.firstElementChild.querySelector('svg')}$$('button',gallery).forEach(x=>{x.setAttribute('aria-pressed',String(x===b));x.style.borderColor=x===b?'#5b3fd6':'#dfe3ea'})});
  $$('button[aria-pressed]',detail).forEach(b=>b.onclick=()=>{let group=b.parentElement;$$('button',group).forEach(x=>{let a=x===b;x.setAttribute('aria-pressed',a);x.style.borderColor=a?'#5b3fd6':'#c5ccd8';x.style.background=a?'#eee9ff':'white'});let t=b.textContent; if(t.includes('GB')&&!t.includes('SSD'))ram=t.includes('32');else disk=t.includes('1 TB');renderBuy()});
 }
 function renderBuy(){let buy=$('#custom-buy'),base=prod.price+(ram?70:0)+(disk?60:0),p=unit(base,qty);buy.innerHTML='<p style="color:'+(prod.stock?'#0b7a4b':'#5b6676')+';font-weight:700">'+(prod.stock?'● В наличност':'По заявка')+'</p><div class="price" style="font-size:46px">'+money(p)+' <span class="muted">'+label()+'</span></div><p class="muted">'+(vat?'без ДДС: ':'с ДДС: ')+money(p,!vat)+' за брой</p><div style="border:1px solid #dfe3ea;border-radius:6px;overflow:hidden"><div class="muted" style="padding:10px;background:#f3f5f8;font-weight:700">ЦЕНА ЗА КОЛИЧЕСТВО</div>'+[[1,'1 – 4 бр.'],[5,'5 – 9 бр. (−3%)'],[10,'10 и повече бр. (−5%)']].map(([n,t])=>'<div class="line" style="padding:10px;background:'+(discount(n)===discount(qty)?'#eee9ff':'white')+'"><span>'+t+'</span><strong>'+money(unit(base,n))+'</strong></div>').join('')+'</div><div class="line"><strong>Количество</strong><div class="qty"><button data-pqty="-1" aria-label="Намали количеството">−</button> <strong>'+qty+'</strong> <button data-pqty="1" aria-label="Увеличи количеството">+</button></div></div><div class="line"><span>Общо '+label()+'</span><strong>'+money(p*qty)+'</strong></div><button class="btn" style="width:100%;margin:12px 0 8px" data-add-main="cart" '+(!prod.stock?'disabled':'')+'>Добави в количката</button><button class="btn secondary product-save" style="width:100%" data-favorite-main="'+prod.id+'" aria-pressed="'+favorites.includes(prod.id)+'">'+(favorites.includes(prod.id)?'♥ В любими':'♡ Добави в любими')+'</button><p class="muted">Фактура за всяка поръчка, плащане по банков път.</p><p class="muted">Доставка: 1–3 работни дни за налични артикули. Гаранция: '+esc(prod.warranty)+'.</p>'; }
 window.renderBuy=renderBuy;renderBuy();
 $('#question-product-name').textContent=prod.name;$('#question-product-code').textContent='Код: '+prod.id;
 $('#product-question-form').addEventListener('submit',e=>{e.preventDefault();e.target.reset();$('#question-status').textContent='Благодарим! Въпросът е приет в демонстрационен режим.';toast('Въпросът е приет. Няма изпратени данни.')});
}
function itemRows(items,k){return items.map(x=>{let p=get(x.id);if(!p)return '';return '<div class="basket-item"><div style="background:#eef1f5;border-radius:6px;text-align:center">'+(p.image||'ПАКЕТ')+'</div><div><a href="'+(p.image?'product.html?id='+p.id:'packs.html')+'"><strong>'+esc(p.name)+'</strong></a><div class="muted">'+esc(x.config||p.spec||'По индивидуална оферта')+'</div><div class="qty"><button data-list="'+k+'" data-key="'+esc(x.key)+'" data-delta="-1">−</button><span>'+x.qty+'</span><button data-list="'+k+'" data-key="'+esc(x.key)+'" data-delta="1">+</button><button class="small" data-list="'+k+'" data-key="'+esc(x.key)+'" data-remove="1" aria-label="Премахни">×</button></div></div><div><strong>'+ (x.price==null?'По оферта':money(unit(x.price,x.qty)*x.qty))+'</strong><div class="muted">'+(x.price==null?'':money(unit(x.price,x.qty))+' / бр.')+'</div></div></div>'}).join('')}
const total=a=>a.reduce((s,x)=>s+(x.price==null?0:unit(x.price,x.qty)*x.qty),0);
function field(n,type='text',required=true,full=false){return '<label class="field '+(full?'full':'')+'">'+n+'<input type="'+type+'" '+(required?'required':'')+' autocomplete="off"></label>'}
const details=()=>customerField('Име и фамилия','name',read('session',false)?customer().name:'','text',true)+customerField('Имейл','email',read('session',false)?customer().email:'','email',true)+customerField('Телефон','phone',read('session',false)?customer().phone:'','tel',true)+customerField('Адрес за доставка','address',read('session',false)?customer().address:'','text',true)+customerField('Фирма (по избор)','company',read('session',false)?customer().company:'')+customerField('ЕИК (по избор)','eik',read('session',false)?customer().eik:'')+ '<label class="field full">Допълнителна информация<textarea rows="3"></textarea></label>';
function confirmation(title,body,id='AX-'+Math.floor(1000000+Math.random()*9000000)){$('#dynamic-page').innerHTML=shell(title,'<div class="panel success"><span class="tick">✓</span><h2>'+esc(body)+'</h2><p>Номер: '+esc(id)+'</p><p>Това е демонстрация — няма изпратени данни или реална поръчка.</p><a class="btn" href="index.html">Към началната страница</a></div>')}
const customer=()=>read('customer',{name:'',email:'',phone:'',address:'',company:'',eik:''});
const currentOrders=()=>read('orders',[]).filter(o=>o.customer===customer().email);
const customerField=(label,name,value='',type='text',required=false,full=false,placeholder='')=>'<label class="field '+(full?'full':'')+'">'+label+'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+(required?'required ':'')+'placeholder="'+esc(placeholder)+'" autocomplete="off"></label>';
function loginDemo(form){
 const data=new FormData(form),email=String(data.get('email')||'').trim().toLowerCase(),old=customer();
 const next=old.email===email?old:{name:'',email,phone:'',address:'',company:'',eik:''};
 if(data.has('name'))next.name=String(data.get('name')).trim();
 write('customer',next);write('session',true);location.href='profile.html';
}
function customerShell(title,description,content,action=''){
 return '<div class="shell customer-shell"><div class="crumb"><a href="index.html">Начало</a> › '+esc(title)+'</div><div class="customer-page-head"><div><h1>'+esc(title)+'</h1>'+(description?'<p>'+esc(description)+'</p>':'')+'</div>'+action+'</div>'+content+'</div>';
}
const pageIcon=(k)=>quickIcon(k);
function recommended(excluded=[]){
 const ps=CATALOG.filter(p=>p.stock&&!excluded.includes(p.id)).slice(0,4);
 return '<section class="customer-recommend"><div class="customer-section-head"><h2>Разгледайте още</h2><a href="category.html?all=1">Към каталога</a></div><div class="tiles favorite-page-grid">'+grid(ps)+'</div></section>';
}
function customerEmpty(kind,title,descr,href='category.html?all=1',cta='Разгледай каталога'){
 return '<div class="panel customer-empty"><span class="customer-empty-icon">'+pageIcon(kind)+'</span><h2>'+title+'</h2><p>'+descr+'</p><a class="btn" href="'+href+'">'+cta+'</a></div>';
}
function renderFavorites(main){
 const saved=CATALOG.filter(p=>favorites.includes(p.id));
 main.innerHTML=customerShell('Любими продукти',saved.length?(saved.length===1?'1 запазен продукт':saved.length+' запазени продукта'):'Запазете интересните за вас предложения на едно място.',(saved.length?'<div class="customer-favorite-grid">'+saved.map(p=>'<article class="customer-favorite panel" data-product="'+p.id+'"><a class="customer-favorite-image" href="product.html?id='+p.id+'">'+p.image+'</a><button type="button" class="saved-remove" data-remove-favorite="'+p.id+'" aria-label="Премахни от любими">'+smallIcon('M6 6l12 12M18 6L6 18')+'</button><div class="customer-favorite-detail"><span class="product-brand">'+esc(p.brand||p.category)+'</span><a class="customer-product-name" href="product.html?id='+p.id+'">'+esc(p.name)+'</a><p class="muted">'+esc(p.spec)+'</p><span class="quick-stock '+(p.stock?'available':'')+'">'+(p.stock?'В наличност':'По заявка')+'</span><div class="customer-favorite-price"><strong class="price">'+money(p.price)+'</strong><span class="muted">'+label()+'</span></div><div class="customer-favorite-actions"><button type="button" class="btn" data-customer-add="'+p.id+'" '+(!p.stock?'disabled':'')+'>'+pageIcon('cart')+'В количката</button><a class="btn secondary" href="product.html?id='+p.id+'">Детайли</a></div></div></article>').join('')+'</div>':customerEmpty('favorites','Нямате любими продукти','Натиснете сърцето до продукт, за да го запазите и намерите лесно по-късно.'))+recommended(saved.map(p=>p.id)),'<a class="btn secondary" href="category.html?all=1">Продължи пазаруването</a>');
}
function cartRows(){
 return cart.map(x=>{const p=get(x.id);if(!p)return '';const price=unit(x.price,x.qty);return '<article class="customer-cart-row"><div class="customer-cart-product"><a class="customer-cart-thumb" href="product.html?id='+p.id+'">'+p.image+'</a><div><span class="product-brand">'+esc(p.brand||p.category)+'</span><a class="customer-product-name" href="product.html?id='+p.id+'">'+esc(p.name)+'</a><p class="muted">'+esc(x.config||p.spec)+'</p><span class="quick-stock available">В наличност</span></div></div><div class="customer-cart-unit"><span class="customer-mobile-label">Ед. цена</span><strong>'+money(price)+'</strong><small>'+label()+'</small></div><div class="customer-cart-qty"><span class="customer-mobile-label">Количество</span><div class="qty"><button type="button" data-list="cart" data-key="'+esc(x.key)+'" data-delta="-1" aria-label="Намали количеството" '+(x.qty<=1?'disabled':'')+'>−</button><strong>'+x.qty+'</strong><button type="button" data-list="cart" data-key="'+esc(x.key)+'" data-delta="1" aria-label="Увеличи количеството">+</button></div></div><div class="customer-cart-price"><span class="customer-mobile-label">Общо</span><strong>'+money(price*x.qty)+'</strong><button type="button" class="customer-remove" data-list="cart" data-key="'+esc(x.key)+'" data-remove="1" aria-label="Премахни '+esc(p.name)+'">Премахни</button></div></article>'}).join('');
}
function renderCart(main){
 const subtotal=total(cart),number=count(cart);
 const steps='<nav class="customer-steps" aria-label="Стъпки на поръчката"><span class="current"><b>1</b>Количка</span><span><b>2</b>Данни за доставка</span><span><b>3</b>Потвърждение</span></nav>';
 const summary='<aside class="panel customer-summary"><h2>Обобщение</h2><div class="summary-line"><span>Стоки без ДДС</span><strong>'+money(subtotal,false)+'</strong></div><div class="summary-line"><span>ДДС (20%)</span><strong>'+money(subtotal*.2,false)+'</strong></div><div class="summary-line"><span>Доставка</span><span class="muted">При потвърждение</span></div><div class="summary-total"><span>Общо с ДДС</span><strong class="price">'+money(subtotal,true)+'</strong></div><a class="btn" href="checkout.html">Продължи към поръчка</a><a class="quick-text-link" href="category.html?all=1">Продължи пазаруването</a><div class="summary-note">'+smallIcon('M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6zM9 12l2 2 4-4')+'<span>Детайли за плащането и доставката при потвърждение.</span></div></aside>';
 const body=cart.length?'<div class="customer-cart-layout"><section class="panel customer-cart-table"><div class="customer-cart-table-head"><span>Продукт</span><span>Ед. цена</span><span>Количество</span><span>Общо</span></div>'+cartRows()+'</section>'+summary+'</div>':customerEmpty('cart','Количката е празна','Добавете нужните продукти от каталога, за да продължите към поръчка.');
 main.innerHTML=customerShell('Количка',number?(number===1?'1 продукт във вашата количка':number+' продукта във вашата количка'):'Прегледайте избраните от вас продукти.',steps+body+recommended(cart.map(x=>x.id)));
}
function renderAuth(main){
 const isReg=page==='register.html',reset=params.has('reset');
 if(read('session',false)){location.replace('profile.html');return}
 let title=reset?'Забравена парола':isReg?'Регистрация':'Вход';
 const fields=reset?customerField('Имейл','email','','email',true,true,'name@example.com'):(isReg?customerField('Име и фамилия','name','','text',true,true,'Иван Иванов'):'')+customerField('Имейл','email','','email',true,true,'name@example.com')+customerField('Парола','password','','password',true,true,'Въведете парола')+(isReg?customerField('Повторете паролата','passwordConfirm','','password',true,true,'Повторете паролата'):'');
 const body='<div class="customer-auth-layout"><div class="panel customer-auth-card"><div class="customer-auth-title"><span class="customer-auth-icon">'+pageIcon('account')+'</span><h2>'+ (reset?'Възстановяване на парола':isReg?'Създайте своя профил':'Добре дошли')+'</h2><p>'+(reset?'Въведете имейла, свързан с вашия профил.':isReg?'Регистрирайте се с имейл и парола.':'Влезте с вашия имейл и парола.')+'</p></div><form id="auth-form"><div class="form-grid">'+fields+'</div>'+(!reset&&!isReg?'<a class="auth-forgot" href="account.html?reset=1">Забравена парола?</a>':'')+'<p class="muted">Демонстрационен режим — използвайте тестови данни.</p><button class="btn" type="submit">'+(reset?'Изпрати инструкции':isReg?'Създай профил':'Вход')+'</button></form><div class="auth-bottom">'+(reset?'<a href="account.html">Обратно към вход</a>':isReg?'Вече имате профил? <a href="account.html">Вход</a>':'Нямате профил? <a href="register.html">Регистрирайте се</a>')+'</div></div><aside class="customer-auth-benefits"><div><h2>Всичко за вашия профил</h2><ul><li>'+pageIcon('favorites')+'Запазвайте любими продукти</li><li>'+pageIcon('cart')+'Проследявайте поръчките си</li><li>'+pageIcon('account')+'Управлявайте данните си за доставка</li></ul></div><img src="assets/office.png" alt="Модерно работно място"></aside></div>';
 main.innerHTML=customerShell(title,'',body);
 $('#auth-form').addEventListener('submit',e=>{e.preventDefault();const f=e.target;if(reset){f.reset();toast('Демонстрация — инструкции не са изпратени.');return}if(isReg&&f.elements.password.value!==f.elements.passwordConfirm.value){f.elements.passwordConfirm.setCustomValidity('Паролите не съвпадат.');f.elements.passwordConfirm.reportValidity();return}loginDemo(f)});
 $('#auth-form [name=passwordConfirm]')?.addEventListener('input',e=>e.target.setCustomValidity(''));
 $('#auth-form [name=password]')?.addEventListener('input',()=>{if($('#auth-form [name=passwordConfirm]'))$('#auth-form [name=passwordConfirm]').setCustomValidity('')});
}
function renderProfile(main){
 if(!read('session',false)){main.innerHTML=customerShell('Моят профил','',customerEmpty('account','Влезте във вашия профил','Управлявайте поръчки, любими продукти и лични данни.','account.html','Вход')+'<p class="profile-guest-register"><a href="register.html">Нямате профил? Регистрирайте се</a></p>');return}
 const p=customer(),orders=currentOrders(),tab=['overview','details','orders'].includes(params.get('tab'))?params.get('tab'):'overview',name=p.name||'Моят профил';
 const navItem=(id,title,icon)=>'<a href="profile.html?tab='+id+'" '+(tab===id?'aria-current="page"':'')+'>'+icon+title+'</a>';
 const sidebar='<aside class="panel profile-sidebar"><div class="profile-identity"><span class="profile-avatar">'+(p.name?esc(p.name.split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase()):pageIcon('account'))+'</span><strong>'+esc(name)+'</strong><span class="muted">'+esc(p.email||'Демонстрационен профил')+'</span></div><nav aria-label="Профил">'+navItem('overview','Преглед',pageIcon('account'))+navItem('details','Лични данни',smallIcon('M4 4h16v16H4zM8 9h8M8 13h8M8 17h4'))+navItem('orders','Моите поръчки',pageIcon('cart'))+'<a href="favorites.html">'+pageIcon('favorites')+'Любими продукти</a><a href="cart.html">'+pageIcon('cart')+'Количка</a><button type="button" data-logout>'+smallIcon('M10 4H4v16h6M10 12h10M16 8l4 4-4 4')+'Изход</button></nav></aside>';
 let content='';
 if(tab==='details'){
  content='<section class="panel profile-content"><h2>Лични данни</h2><p class="muted">Променете информацията за контакт и доставка. Използвайте само тестови данни.</p><form id="profile-form"><div class="form-grid">'+customerField('Име и фамилия','name',p.name,'text',true)+customerField('Имейл','email',p.email,'email',true)+customerField('Телефон','phone',p.phone,'tel')+customerField('Адрес за доставка','address',p.address)+'</div><h3>Фирмени данни (по избор)</h3><div class="form-grid">'+customerField('Фирма','company',p.company)+customerField('ЕИК','eik',p.eik)+'</div><div class="profile-form-actions"><button class="btn" type="submit">Запази промените</button><span id="profile-status" role="status" class="muted">Данните се запазват само в браузъра.</span></div></form></section>';
 }else if(tab==='orders'){
  content='<section class="panel profile-content"><h2>Моите поръчки</h2>'+(orders.length?'<div class="profile-order-list">'+orders.slice().reverse().map(o=>'<article><div><strong>'+esc(o.id)+'</strong><small>'+esc(o.date)+'</small></div><div><span>'+o.qty+' бр.</span><strong>'+money(o.total,true)+'</strong></div><span class="profile-order-state">Демо поръчка</span></article>').join('')+'</div>':'<div class="profile-no-orders">'+pageIcon('cart')+'<h3>Все още нямате поръчки</h3><p>Вашите демонстрационни поръчки ще се показват тук.</p><a class="btn secondary" href="category.html?all=1">Към каталога</a></div>')+'</section>';
 }else {
  content='<section class="panel profile-welcome"><div><h2>Здравейте'+(p.name?', '+esc(p.name.split(/\s+/)[0]):'')+'!</h2><p>Управлявайте профила, поръчките и запазените си продукти.</p></div><a class="btn secondary" href="profile.html?tab=details">Редактирай профила</a></section><div class="profile-stats"><a class="panel" href="profile.html?tab=orders">'+pageIcon('cart')+'<strong>'+orders.length+'</strong><span>Поръчки</span></a><a class="panel" href="favorites.html">'+pageIcon('favorites')+'<strong>'+favorites.length+'</strong><span>Любими</span></a><a class="panel" href="cart.html">'+pageIcon('cart')+'<strong>'+count(cart)+'</strong><span>В количката</span></a></div><section class="panel profile-content"><div class="customer-section-head"><h2>Данни за контакт</h2><a href="profile.html?tab=details">Редактирай</a></div><dl class="profile-details"><div><dt>Име и фамилия</dt><dd>'+esc(p.name||'Не е добавено')+'</dd></div><div><dt>Имейл</dt><dd>'+esc(p.email||'Не е добавен')+'</dd></div><div><dt>Телефон</dt><dd>'+esc(p.phone||'Не е добавен')+'</dd></div><div><dt>Адрес</dt><dd>'+esc(p.address||'Не е добавен')+'</dd></div></dl></section>';
 }
 main.innerHTML=customerShell('Моят профил','', '<div class="profile-layout">'+sidebar+'<div class="profile-main">'+content+'</div></div>');
 $('#profile-form')?.addEventListener('submit',e=>{e.preventDefault();const next=Object.fromEntries(new FormData(e.target));next.email=next.email.trim().toLowerCase();if(next.email!==p.email){const orders=read('orders',[]);write('orders',orders.map(o=>o.customer===p.email?{...o,customer:next.email}:o))}write('customer',next);renderProfile(main);$('#profile-status').textContent='Промените са запазени.';toast('Данните са запазени в браузъра.')});
}

function renderDynamic(){
 const main=$('#dynamic-page');if(!main)return;
 if(page==='cart.html'){renderCart(main)}
 else if(page==='quote.html'){
  let isCart=page==='cart.html',k=isCart?'cart':'quote',items=isCart?cart:quote,title=isCart?'Количка':'Запитване за оферта';
  let empty='<div class="panel empty"><h2>'+ (isCart?'Количката е празна':'Списъкът е празен')+'</h2><p>'+ (isCart?'Добавете продукти от каталога.':'Добавете продукти или опишете какво ви е необходимо.')+'</p><a class="btn secondary" href="category.html?all=1">Към каталога</a></div>';
  main.innerHTML=shell(title,(isCart?'<div class="steps cart-steps"><span class="active">1. Количка</span><span>2. Данни за доставка</span><span>3. Потвърждение</span></div>':'')+'<div class="split"><div>'+ (items.length?'<div class="panel"><h2>'+count(items)+(count(items)===1?' продукт':' продукта')+'</h2>'+itemRows(items,k)+'</div>':empty)+(!isCart?'<form class="panel" id="quote-form" style="margin-top:20px"><h2>Данни за запитването</h2><div class="form-grid">'+field('Име и фамилия')+field('Фирма')+field('Имейл','email')+field('Телефон','tel')+'<label class="field full">Какво ви е необходимо?<textarea rows="4" '+(!items.length?'required':'')+'></textarea></label></div><p class="muted">Демонстрационна форма — данните не се изпращат.</p><button class="btn">Изпрати запитване</button></form>':'')+'</div><aside class="panel"><h2>'+ (isCart?'Обобщение':'Вашата оферта')+'</h2><div class="line"><span>Стоки без ДДС</span><strong>'+money(total(items),false)+'</strong></div><div class="line"><span>ДДС (20%)</span><strong>'+money(total(items)*.2,false)+'</strong></div><div class="line"><strong>Общо с ДДС</strong><strong class="price">'+money(total(items),true)+'</strong></div><p class="muted">'+(isCart?'Доставка: уточнява се при потвърждение. Плащане по банков път.':'Окончателните цени се потвърждават с индивидуална оферта.')+'</p>'+(isCart&&items.length?'<a class="btn" href="checkout.html" style="width:100%">Продължи към поръчка</a>':'')+'<a class="btn secondary" href="category.html?all=1" style="width:100%;margin-top:10px">Продължи пазаруването</a></aside></div>');
  $('#quote-form')?.addEventListener('submit',e=>{e.preventDefault();quote=[];sync();confirmation('Запитване за оферта','Запитването е прието')});
 }else if(page==='checkout.html'){
  main.innerHTML=shell('Поръчка',cart.length?'<div class="steps"><span>1. Количка</span><span class="active">2. Данни за доставка</span><span>3. Потвърждение</span></div><div class="split"><form id="checkout-form" class="panel"><h2>Данни за фактура и доставка</h2><div class="form-grid">'+details()+'</div><div class="notice"><strong>Плащане по банков път</strong><p>След потвърждение ще получите фактура и инструкции за плащане.</p></div><label><input type="checkbox" required> Запознат съм с общите условия.</label><p class="muted">Демонстрационна поръчка. Не въвеждайте реални лични данни.</p><button class="btn">Потвърди поръчката</button></form><aside class="panel"><h2>Обобщение</h2>'+itemRows(cart,'cart')+'<div class="line"><strong>Общо с ДДС</strong><strong>'+money(total(cart),true)+'</strong></div><a href="cart.html">Редактирай количката</a></aside></div>':'<div class="panel empty"><h2>Количката е празна</h2><a class="btn" href="category.html?all=1">Към каталога</a></div>');
  $('#checkout-form')?.addEventListener('submit',e=>{e.preventDefault();const id='AX-'+Math.floor(1000000+Math.random()*9000000);if(read('session',false)){const orders=read('orders',[]);orders.push({id,date:new Date().toLocaleDateString('bg-BG'),qty:count(cart),total:total(cart),customer:customer().email});write('orders',orders)}cart=[];sync();confirmation('Поръчка потвърдена','Благодарим за поръчката!',id)});
 }else if(page==='packs.html'){main.innerHTML=shell('Готови офис пакети','<p>Цялостни решения за 5, 10 или 20 работни места. Цените се уточняват според нуждите на вашия бизнес.</p><div class="tiles">'+PACKS.map(p=>p.markup).join('')+'</div>')}
 else if(page==='favorites.html'){renderFavorites(main)}
 else if(page==='account.html'||page==='register.html'){renderAuth(main)}
 else if(page==='profile.html'){renderProfile(main)}
 else {let info=INFO_PAGES[params.get('page')]||INFO_PAGES.about;document.title='Astex – '+info.title;let current=params.get('page') in INFO_PAGES?params.get('page'):'about';let nav=[['За Astex',['about','how','contact']],['Поръчки и обслужване',['returns','delivery','warranty','faq']],['Решения за фирми',['services','discount']],['Условия и данни',['terms','privacy','cookies']]].map(([heading,ids])=>'<h3>'+heading+'</h3>'+ids.map(id=>'<a '+(id===current?'aria-current="page"':'')+' href="info.html?page='+id+'">'+esc(INFO_PAGES[id].title)+'</a>').join('')).join('');main.innerHTML=shell(info.title,'<p class="muted" style="font-size:17px;margin-top:-10px;margin-bottom:25px">'+esc(info.lead)+'</p><div class="info-layout"><div class="panel info-content">'+(info.photo?'<img class="info-photo" src="assets/'+info.photo+(info.photo==='office'?'.png':'.jpg')+'" alt="'+esc(info.title)+'">':'')+info.sections.map(([t,h])=>'<h2>'+esc(t)+'</h2>'+h).join('')+'</div><aside class="panel"><h2>Информация</h2><nav class="info-nav">'+nav+'</nav><p><a class="btn" href="quote.html">Поискай оферта</a></p></aside></div>');$('#contact-form')?.addEventListener('submit',e=>{e.preventDefault();e.target.reset();toast('Благодарим! Съобщението е прието в демонстрационен режим.')})}
 priceRefresh()
}
const dialog=document.createElement('section');
dialog.className='quick-popover';dialog.id='header-preview';dialog.hidden=true;dialog.tabIndex=-1;
dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','false');dialog.setAttribute('aria-labelledby','quick-title');
dialog.innerHTML='<div class="quick-pointer" aria-hidden="true"></div><div class="quick-surface"><div class="quick-head"><span class="quick-symbol" aria-hidden="true"></span><div class="quick-heading"><h2 id="quick-title"></h2><p id="quick-subtitle"></p></div><button class="dialog-close" type="button" aria-label="Затвори">×</button></div><div class="quick-body"></div></div>';
document.body.append(dialog);
let previewKind=null,previewAnchor=null;
const quickIcon=k=>$('[data-preview="'+k+'"] .action-icon svg').outerHTML;
const smallIcon=(path)=>'<svg class="i" aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg>';
const emptyPreview=(k,title,details)=>'<div class="quick-empty"><span class="quick-empty-icon">'+quickIcon(k)+'</span><h3>'+title+'</h3><p>'+details+'</p></div>';
function positionPreview(){
 if(!previewAnchor||dialog.hidden)return;
 const r=previewAnchor.getBoundingClientRect();
 if(r.bottom<0||r.top>innerHeight){closePreview();return}
 const w=dialog.offsetWidth, gutter=12, center=r.left+r.width/2;
 const left=Math.max(gutter,Math.min(center-w/2,document.documentElement.clientWidth-w-gutter)),top=Math.max(gutter,r.bottom+10);
 dialog.style.left=left+'px';dialog.style.top=top+'px';
 dialog.style.setProperty('--pointer-x',Math.max(20,Math.min(w-20,center-left))+'px');
 dialog.style.setProperty('--quick-max',Math.max(120,innerHeight-top-12)+'px');
}
function closePreview(restore=false){
 if(!previewAnchor)return;
 const a=previewAnchor; a.setAttribute('aria-expanded','false');dialog.hidden=true;previewAnchor=null;previewKind=null;
 if(restore)a.focus();
}
function renderPreview(){
 if(!previewKind)return;
 const k=previewKind,body=$('.quick-body',dialog);
 const saved=CATALOG.filter(p=>favorites.includes(p.id)), signed=read('session',false);
 dialog.dataset.kind=k;
 $('.quick-symbol',dialog).innerHTML=quickIcon(k);
 $('#quick-title',dialog).textContent={cart:'Вашата количка',favorites:'Любими продукти',account:signed?'Моят профил':'Вход'}[k];
 $('#quick-subtitle',dialog).textContent=k==='cart'?(count(cart)===1?'1 продукт':count(cart)+' продукта'):k==='favorites'?(saved.length===1?'1 запазен продукт':saved.length+' запазени продукта'):'Клиентски профил';
 if(k==='cart'){
  body.innerHTML=cart.length?'<div class="quick-list">'+itemRows(cart,'cart')+'</div><div class="quick-footer"><div class="quick-total"><div><strong>Общо '+label()+'</strong><small>Доставка при потвърждение</small></div><strong class="price">'+money(total(cart))+'</strong></div><div class="quick-actions"><a class="btn" href="checkout.html">Продължи към поръчка</a><a class="btn secondary" href="cart.html">Виж количката</a></div></div>':emptyPreview('cart','Количката е празна','Добавете необходимото оборудване от каталога.')+'<div class="quick-footer"><a class="btn" href="category.html?all=1">Към каталога</a><a class="quick-text-link" href="cart.html">Към количката</a></div>';
 }else if(k==='favorites'){
  body.innerHTML=(saved.length?'<div class="quick-list">'+saved.map(p=>'<div class="quick-favorite"><a class="quick-thumb" href="product.html?id='+p.id+'">'+p.image+'</a><div class="quick-product-info"><a href="product.html?id='+p.id+'"><strong>'+esc(p.name)+'</strong></a><span class="quick-stock '+(p.stock?'available':'')+'">'+(p.stock?'В наличност':'По заявка')+'</span><strong class="price">'+money(p.price)+'</strong></div><button class="quick-remove" type="button" data-remove-favorite="'+p.id+'" aria-label="Премахни от любими">'+smallIcon('M6 6l12 12M18 6L6 18')+'</button></div>').join('')+'</div>':emptyPreview('favorites','Нямате запазени продукти','Изберете сърцето до продукт, за да го запазите тук.'))+'<div class="quick-footer"><a class="btn" href="favorites.html">Виж всички любими</a></div>';
 }else if(signed){
  body.innerHTML='<div class="quick-profile"><span class="quick-profile-avatar">'+quickIcon('account')+'</span><div><strong>Моят профил</strong><small>Демонстрационен профил</small></div></div><div class="quick-profile-links"><a href="profile.html">'+quickIcon('account')+'Моят профил</a><a href="favorites.html">'+quickIcon('favorites')+'Любими продукти</a><a href="cart.html">'+quickIcon('cart')+'Количка</a></div><div class="quick-footer"><button type="button" class="btn secondary" data-logout>Изход</button></div>';
 }else{
  body.innerHTML='<div class="quick-account-intro"><strong>Вашето ИТ оборудване на едно място.</strong><p>Влезте за бърз достъп до вашия профил.</p></div><form id="quick-login" class="quick-login-form"><label class="field">Имейл<div class="quick-input">'+smallIcon('M3 5h18v14H3zM3 6l9 7 9-7')+'<input type="email" name="email" required placeholder="name@example.com" autocomplete="off"></div></label><label class="field">Парола<div class="quick-input">'+smallIcon('M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3')+'<input type="password" name="password" required placeholder="Въведете парола" autocomplete="off"></div></label><a class="auth-forgot" href="account.html?reset=1">Забравена парола?</a><button class="btn" type="submit">Вход</button><small class="quick-demo">Демонстрационен вход — използвайте тестови данни.</small></form><div class="quick-footer quick-register"><div><strong>Нямате профил?</strong><p>Създайте личен клиентски профил.</p></div><a class="btn secondary" href="register.html">Регистрация</a><a class="quick-text-link" href="account.html">Към страницата за вход</a></div>';
  $('#quick-login',dialog).addEventListener('submit',e=>{e.preventDefault();loginDemo(e.target)});
 }
 positionPreview();
}
function toggleFavorite(id){favorites=favorites.includes(id)?favorites.filter(x=>x!==id):[...favorites,id];sync();priceRefresh();if(page==='favorites.html'||page==='profile.html')renderDynamic();window.renderBuy?.();if(!dialog.hidden)renderPreview();toast(favorites.includes(id)?'Добавено в любими':'Премахнато от любими')}
function setMenu(open){let trigger=$('.category-trigger');trigger.setAttribute('aria-expanded',String(open));$('#category-menu').hidden=!open;if(open)closePreview()}
$('.category-trigger').addEventListener('click',()=>setMenu($('#category-menu').hidden));
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!dialog.hidden){e.preventDefault();closePreview(true)}else if(!$('#category-menu').hidden){setMenu(false);$('.category-trigger').focus()}}});
dialog.addEventListener('click',e=>{if(e.target.closest('.dialog-close'))closePreview(true)});
$$('[data-preview]').forEach(a=>a.addEventListener('click',e=>{
 if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
 e.preventDefault();setMenu(false);
 if(previewAnchor===a){closePreview(true);return}
 closePreview();previewAnchor=a;previewKind=a.dataset.preview;a.setAttribute('aria-expanded','true');dialog.hidden=false;renderPreview();dialog.focus({preventScroll:true});
}));
document.addEventListener('click',e=>{if(!dialog.hidden&&!dialog.contains(e.target)&&!e.target.closest('[data-preview]'))closePreview()});
window.addEventListener('resize',positionPreview);
window.addEventListener('scroll',positionPreview,{passive:true});
document.addEventListener('click',e=>{
 let b=e.target.closest('button'),a=e.target.closest('a'),article=e.target.closest('article[data-product]');
 if(!e.target.closest('.category-wrap'))setMenu(false);
 if(b){
  if(b.dataset.customerAdd){add('cart',b.dataset.customerAdd);return}
  if(b.dataset.removeFavorite||b.dataset.favoriteMain){toggleFavorite(b.dataset.removeFavorite||b.dataset.favoriteMain);return}
  let t=b.textContent.trim(),aria=b.getAttribute('aria-label')||'';
  if(t==='без ДДС'||t==='с ДДС'){vat=t==='с ДДС';write('vat',vat);priceRefresh();window.renderBuy?.();renderDynamic();return}
  if(b.dataset.pqty){qty=Math.max(1,qty+Number(b.dataset.pqty));window.renderBuy?.();return}
  if(b.dataset.addMain){add(b.dataset.addMain,prod.id,qty,(ram||disk)?(ram?'32 GB':'16 GB')+' / '+(disk?'1 TB SSD':'512 GB SSD'):'',prod.price+(ram?70:0)+(disk?60:0));return}
  if(b.dataset.list){let list=b.dataset.list==='cart'?cart:quote,item=list.find(x=>x.key===b.dataset.key);if(item){if(b.dataset.remove||item.qty+Number(b.dataset.delta)<1)list.splice(list.indexOf(item),1);else item.qty+=Number(b.dataset.delta);sync();renderDynamic();if(!dialog.hidden)renderPreview()}return}
  if(b.hasAttribute('data-logout')){write('session',false);sync();if(page==='profile.html'){location.href='account.html';return}renderDynamic();if(!dialog.hidden)renderPreview();return}
  if(article){let id=article.dataset.product;if(aria==='Добави в любими'){toggleFavorite(id);return}
  if(aria.includes('запитване')||t.includes('запитване')){add('quote',id);return}
  if(t.includes('количката')||aria.includes('количката')){add('cart',id);return}}
  if(t==='Абонирай се'){let input=$('#nl');if(input?.value&&input.checkValidity()){input.value='';toast('Абонаментът е симулиран. Не е изпратен имейл.')}else{input.required=true;input.reportValidity()}return}
  if(t==='Изпрати запитването'){let fields=$$('#w1,#w2,#w3,#w4,#w6');for(let f of fields.slice(0,4)){f.required=true;if(!f.reportValidity())return}fields.forEach(f=>f.value='');toast('Запитването е прието (демонстрация). Не са изпратени данни.');return}
 }
 if(a?.dataset.pack){e.preventDefault();add('quote',a.dataset.pack);location.href='quote.html';return}
 if(a?.dataset.siteType){$('#w5').value=a.dataset.siteType}
 if(!a&&!b&&article&&e.target.closest('[data-image-link]'))location.href='product.html?id='+article.dataset.product;
});
if(params.has('q'))$('#q').value=params.get('q');
$$('.nav-links a').forEach(a=>{let u=new URL(a.href);if(u.pathname===location.pathname&&u.search===location.search)a.setAttribute('aria-current','page')});
$$('main article[data-product]').forEach(a=>{let parent=a.parentElement;if(page==='index.html')parent.classList.add('home-grid');a.firstElementChild.setAttribute('data-image-link',a.dataset.product)});
$$('a[href="#"]').forEach(a=>{a.href='info.html?page=services'});
if(page==='index.html'){$$('a').filter(a=>a.textContent.trim()==='Виж всички продукти').forEach(a=>a.href='category.html?all=1')}
if(page==='category.html')category();if(page==='product.html')product();
renderDynamic();sync();priceRefresh();
})();
