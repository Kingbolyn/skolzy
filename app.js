/* Skolzy: a trading practice demo. Prices are simulated and nothing leaves this browser. */
'use strict';
const COINS=[
  ['btc','Bitcoin',67432.5,1],['eth','Ethereum',3520.75,1.15],['sol','Solana',148.32,1.6],['bnb','BNB',594.2,1.05],
  ['ada','Cardano',.5842,1.5],['dot','Polkadot',7.84,1.4],['avax','Avalanche',42.15,1.7],['link','Chainlink',18.45,1.5],
  ['matic','Polygon',.8923,1.5],['uni','Uniswap',12.34,1.6],['xlm','Stellar',.1234,1.3],['atom','Cosmos',9.82,1.45]
].map(([id,name,base,wild])=>({id,name,base,wild,sym:id.toUpperCase()}));
const C=Object.fromEntries(COINS.map(c=>[c.id,c]));
const EARN=[['btc',4.2,0],['eth',5.8,0],['sol',7.4,7],['bnb',9.1,30],['avax',11.3,14],['usd',6,0]].map(([id,rate,lock])=>({id,rate,lock}));
const TICK=1800,KEEP=170,FEE=.0002,START=25000,KEY='skolzy.v2';

/* ---------- small helpers ---------- */
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const use=n=>`<svg aria-hidden="true"><use href="#${n}"/></svg>`;
const usd=(n,d=2)=>(n<0?'−':'')+'$'+Math.abs(n).toLocaleString('en',{minimumFractionDigits:d,maximumFractionDigits:d});
const px=p=>usd(p,p>=100?2:p>=1?3:4);
const num=n=>n===0?'0':n.toLocaleString('en',{maximumFractionDigits:n>=1000?1:n>=1?4:6});
const pct=v=>(v<0?'▼ −':'▲ +')+Math.abs(v).toFixed(2)+'%';
const dir=v=>v<0?'down':'up';
const css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const nameOf=id=>id==='usd'?'Practice dollars':C[id].name,symOf=id=>id==='usd'?'dollars':C[id].sym;
const icon=id=>id==='usd'?'<span class="ci usd" aria-hidden="true">$</span>':`<img class="ci" src="coins/${id}.svg" alt="" width="34" height="34">`;
const still=matchMedia('(prefers-reduced-motion:reduce)');
const rnd=seed=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const when=t=>new Date(t).toLocaleString([],{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});

/* ---------- what is kept in this browser ---------- */
let S;
const H={};              // recent prices, coin by coin
function fresh(put=START){
  const hold=put===START?{btc:.05,eth:.6,sol:12.5}:{},h={};let used=0;
  for(const id in hold){h[id]={n:hold[id],cost:hold[id]*C[id].base};used+=h[id].cost;}
  return{v:2,put,cash:+(put-used).toFixed(2),hold:h,orders:[],aside:[],log:[],favs:[],worth:[],prices:{},theme:S?.theme,hero:null,id:1};
}
function load(){
  try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&s.v===2&&isFinite(s.cash))S=Object.assign(fresh(),s);}catch{}
  S??=fresh();
}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S));}catch{}};
const price=id=>id==='usd'?1:H[id][H[id].length-1];
const change=id=>(price(id)/C[id].base-1)*100;
const held=id=>id==='usd'?S.cash:S.hold[id]?.n||0;
const total=()=>S.cash+Object.keys(S.hold).reduce((t,id)=>t+held(id)*price(id),0)
  +S.orders.filter(o=>o.state==='open').reduce((t,o)=>t+(o.side==='buy'?o.keep:o.n*price(o.c)),0)
  +S.aside.reduce((t,a)=>t+(a.n+grown(a))*price(a.c),0);
const grown=a=>a.n*a.rate/100*a.days/365;
function step(p,c,r=Math.random){const pull=.004*Math.log(p/c.base);return p*(1+((r()+r()+r()-1.5)*.0034*c.wild)-pull);}
load();
COINS.forEach((c,i)=>{ // a steady run of past prices that ends on the price you last saw
  const r=rnd(i*77+5),a=[c.base];while(a.length<KEEP)a.push(step(a[a.length-1],c,r));
  const end=S.prices[c.id]||c.base*(1+(r()-.42)*.03),k=end/a[a.length-1];
  H[c.id]=a.map((p,j)=>p*(1+(k-1)*j/(KEEP-1)));
});

/* ---------- buying and selling ---------- */
const orderLine=o=>({market:'at the price',limit:'limit',stop:'stop'})[o.type];
function give(id,n,cost){const h=S.hold[id]??={n:0,cost:0};h.n+=n;h.cost+=cost;}
function take(id,n){const h=S.hold[id],cost=h.cost*(n/h.n);h.n-=n;h.cost-=cost;if(h.n*price(id)<.005){delete S.hold[id];}return cost;}
function note(text,amount,id){S.log.unshift({t:Date.now(),text,amount,c:id});S.log.length=Math.min(S.log.length,60);}
/* dollars or coins go in; the finished or waiting order comes back, or a sentence saying why not */
function place({c,side,type,at,dollars,n}){
  const now=price(c);
  if(type==='limit'&&(side==='buy'?at>=now:at<=now))type='market';
  if(type==='stop'&&(side==='buy'?at<=now:at>=now))return`${C[c].name} is already ${side==='buy'?'above':'below'} that price. Pick a stop ${side==='buy'?'above':'below'} ${px(now)}.`;
  const p=type==='market'?now:at;
  if(!(p>0))return'Enter a price above zero.';
  n??=dollars/p;
  if(!(n>0)||n*p<1)return'The smallest order is $1.';
  const worth=n*p,fee=worth*FEE;
  if(side==='buy'&&worth+fee>S.cash+.005)return`That needs ${usd(worth+fee)} and you have ${usd(S.cash)}. Try a smaller amount.`;
  if(side==='sell'&&n>held(c)*1.000001)return`You hold ${num(held(c))} ${C[c].sym}. Try a smaller amount.`;
  if(side==='sell')n=Math.min(n,held(c));
  const o={id:S.id++,c,side,type,at:p,n,t:Date.now(),state:'open',from:now};
  if(side==='buy'){o.keep=Math.min(worth+fee,S.cash);S.cash-=o.keep;}else o.cost=take(c,n);
  S.orders.unshift(o);
  if(type==='market')fill(o,p);
  save();return o;
}
function fill(o,p){
  o.state='done';o.done=Date.now();o.at=p;const worth=o.n*p,fee=worth*FEE;
  if(o.side==='buy'){give(o.c,o.n,o.keep);note(`Bought ${num(o.n)} ${C[o.c].sym}`,-o.keep,o.c);}
  else{S.cash+=worth-fee;o.gain=worth-fee-o.cost;note(`Sold ${num(o.n)} ${C[o.c].sym}`,worth-fee,o.c);}
  S.orders=S.orders.filter((x,i)=>x.state==='open'||i<60);
}
function cancel(id){
  const o=S.orders.find(x=>x.id===id);if(!o||o.state!=='open')return;
  o.state='off';if(o.side==='buy')S.cash+=o.keep;else give(o.c,o.n,o.cost);save();
}
function watch(){
  for(const o of S.orders.filter(o=>o.state==='open')){
    const p=price(o.c),low=(o.type==='limit')===(o.side==='buy');
    if(low?p<=o.at:p>=o.at){fill(o,o.at);say(`Your ${o.type} order went through: ${o.side==='buy'?'bought':'sold'} ${num(o.n)} ${C[o.c].sym} at ${px(o.at)}`);redraw();}
  }
}

/* ---------- the clock ---------- */
let paused=false,last=performance.now();
function tick(){
  if(paused||document.hidden)return;
  last=performance.now();
  COINS.forEach(c=>{const a=H[c.id];a.push(step(a[a.length-1],c));a.shift();S.prices[c.id]=a[a.length-1];});
  sets.forEach(s=>{const k=s[s.length-1],p=price(s.c);k.c=p;k.h=Math.max(k.h,p);k.l=Math.min(k.l,p);});
  if(S.hero&&!S.hero.sold)S.hero.age++;
  S.aside.forEach(a=>a.days=Math.min(365,a.days+TICK/1000));
  watch();S.worth.push(+total().toFixed(2));if(S.worth.length>KEEP)S.worth.shift();
  save();paint();page.tick?.();if(still.matches)frame();
}
setInterval(tick,TICK);
const phase=()=>paused||still.matches?1:Math.min(1,(performance.now()-last)/TICK);
let page={};
function frame(){page.frame?.();ground();}
(function loop(){requestAnimationFrame(loop);if(!document.hidden&&!paused&&!still.matches)page.frame?.();})();

/* ---------- drawing ---------- */
function fit(cv){
  const w=cv.clientWidth,h=cv.clientHeight,d=Math.min(2,devicePixelRatio||1);if(!w||!h)return null;
  if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d);}
  const g=cv.getContext('2d');g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);g.font="600 14px 'Mona Sans',system-ui,sans-serif";g.textBaseline='middle';return{g,w,h};
}
function smooth(g,pts){g.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length-1;i++){const a=pts[i],b=pts[i+1];g.quadraticCurveTo(a[0],a[1],(a[0]+b[0])/2,(a[1]+b[1])/2);}const z=pts[pts.length-1];g.lineTo(z[0],z[1]);}
/* everything under the price is one field of colour, so the line reads as a horizon */
function field(g,w,h,pts,top){
  const f=g.createLinearGradient(0,top,0,h);f.addColorStop(0,css('--f1'));f.addColorStop(1,css('--f2'));
  g.beginPath();smooth(g,pts);g.lineTo(w,pts[pts.length-1][1]);g.lineTo(w,h);g.lineTo(0,h);g.closePath();g.fillStyle=f;g.fill();
}
function run(a,w,y0,y1,tipX,step,k){ // points of a moving line, newest at tipX
  const n=a.length,v=a[n-2]+(a[n-1]-a[n-2])*k,pts=[],see=Math.min(n-1,Math.ceil(tipX/step)+3),from=n-1-see;
  let lo=Infinity,hi=-Infinity;for(let i=Math.max(0,from);i<n;i++){lo=Math.min(lo,a[i]);hi=Math.max(hi,a[i]);}
  return{v,lo,hi,pts,from,build(lo,hi){const y=p=>y1-(p-lo)/((hi-lo)||1)*(y1-y0);for(let i=Math.max(0,from);i<n-1;i++)pts.push([tipX-(n-2-i+k)*step,y(a[i])]);pts.push([tipX,y(v)]);return y;}};
}
function candlesFor(id,tf){
  const key=id+tf;let s=sets.find(x=>x.key===key);if(s)return s;
  const m=TF[tf],r=rnd([...key].reduce((a,c)=>a*31+c.charCodeAt(0)|0,7)),wild=.0017*Math.pow(m,.36)*C[id].wild;s=[];let c=price(id);
  for(let i=0;i<110;i++){const o=c*(1-(r()-.48)*2*wild),t=Math.max(o,c),b=Math.min(o,c);s.unshift({o,c,h:t*(1+r()*wild*.8),l:b*(1-r()*wild*.8)});c=o;}
  s.key=key;s.c=id;sets.push(s);return s;
}
const TF={'1m':1,'15m':15,'1H':60,'4H':240,'1D':1440,'1W':10080},sets=[];
const spark=id=>{const a=H[id].filter((_,i)=>i%5===4),lo=Math.min(...a),hi=Math.max(...a);return a.map((p,i)=>`${(i/(a.length-1)*94+1).toFixed(1)},${(30-(p-lo)/((hi-lo)||1)*28).toFixed(1)}`).join(' ');};
const sparkSvg=id=>`<svg class="sp ${dir(change(id))}" data-s="${id}" viewBox="0 0 96 32" preserveAspectRatio="none" aria-hidden="true"><polyline points="${spark(id)}"/></svg>`;

/* numbers on the page are refreshed in place, so focus and scrolling never jump */
function paint(){
  $$('[data-p]').forEach(e=>{const t=px(price(e.dataset.p));if(e.textContent!==t)e.textContent=t;});
  $$('[data-c]').forEach(e=>{const v=change(e.dataset.c);e.textContent=pct(v);e.className='ch '+dir(v);});
  $$('[data-s]').forEach(e=>{e.setAttribute('class','sp '+dir(change(e.dataset.s)));e.firstChild.setAttribute('points',spark(e.dataset.s));});
  $$('[data-hi]').forEach(e=>e.textContent=px(Math.max(...H[e.dataset.hi])));
  $$('[data-lo]').forEach(e=>e.textContent=px(Math.min(...H[e.dataset.lo])));
  $$('[data-total]').forEach(e=>e.textContent=usd(total()));
}
let sayT;
function say(t){const e=$('#say');e.textContent=t;e.classList.add('on');clearTimeout(sayT);sayT=setTimeout(()=>e.classList.remove('on'),4200);}
function sheet(title,html){const d=$('#dlg');d.innerHTML=`<div class="dh"><h2 id="dlgT">${title}</h2><button class="ib" data-close aria-label="Close">${use('x')}</button></div>${html}`;if(!d.open)d.showModal();return d;}
$('#dlg').addEventListener('click',e=>{if(e.target.id==='dlg'||e.target.closest('[data-close]'))$('#dlg').close();});
function chooseCoin(now,then){
  const d=sheet('Choose a coin',`<div class="find">${use('search')}<input type="search" id="cq" aria-label="Search coins" placeholder="Search coins" autocomplete="off"></div><ul class="opts"></ul>`);
  const list=q=>{const m=COINS.filter(c=>(c.name+c.sym).toLowerCase().includes(q.toLowerCase()));
    $('.opts',d).innerHTML=m.map(c=>`<li><button data-coin="${c.id}" ${c.id===now?'aria-current="true"':''}>${icon(c.id)}<span class="nm"><b>${c.name}</b><small>${c.sym}</small></span><span class="pr"><b data-p="${c.id}"></b><span data-c="${c.id}"></span></span></button></li>`).join('')||`<li class="empty">No coin matches that. Try its name or its letters, like BTC.</li>`;paint();};
  list('');$('#cq',d).oninput=e=>list(e.target.value);
  d.onclick=e=>{const b=e.target.closest('[data-coin]');if(b){d.close();then(b.dataset.coin);}};
}

/* ================= pages ================= */
const P={};
let heroC='btc',amount=500;

P.home=()=>({title:'Practise trading before it costs you',html:`
<section class="hero" aria-label="Try a trade">
  <canvas id="hz" role="img" aria-label="The price, moving"></canvas>
  <div class="sky"><div><h1>Learn the market before it costs you.</h1><p class="lead">Twelve coins, moving prices and practice money. Nothing here is real, so press everything.</p></div>
  <div class="now"><button class="pick" id="hp"></button><div><b data-hp></b><span data-hc></span></div></div></div>
  <div class="deal" id="deal"></div>
</section>
<section class="wrap"><div class="lesson">
  <div><h2>Three ways to buy, one day to try them</h2><p class="lead">Drag your price up or down and see what each order would have done.</p>
    <div class="ways" role="radiogroup" aria-label="Order type">${Object.entries(WAYS).map(([k,w])=>`<label><input type="radio" name="way" value="${k}" ${k==='limit'?'checked':''}><b>${w[0]}</b>${w[1]}</label>`).join('')}</div></div>
  <div class="day"><div class="day-c"><canvas id="dayC" role="img" aria-label="One made-up day of prices"></canvas><div class="lvl" id="dayL" role="slider" tabindex="0" aria-label="Your price" aria-valuemin="94" aria-valuemax="107"><span></span></div></div>
  <div class="day-b"><p id="dayT" aria-live="polite"></p><button class="btn" id="dayB">Run another day</button></div></div>
</div></section>
<section class="wrap" style="padding-top:0"><h2>Twelve coins to practise on</h2>
<ul class="coins">${COINS.map(c=>`<li><a href="#/trade/${c.id}">${icon(c.id)}<span class="nm"><b>${c.name}</b><small>${c.sym}</small></span>${sparkSvg(c.id)}<span class="pr"><b data-p="${c.id}"></b><span data-c="${c.id}"></span></span></a></li>`).join('')}</ul></section>`,
start(){
  let lo,hi;const cv=$('#hz'),deal=$('#deal');
  const coin=()=>{$('#hp').innerHTML=icon(heroC)+C[heroC].name+use('down');$('#hp').setAttribute('aria-label',`${C[heroC].name}. Change coin`);lo=hi=undefined;nums();frame();};
  const nums=()=>{$('[data-hp]').textContent=px(price(heroC));const e=$('[data-hc]');e.textContent=pct(change(heroC));e.className='ch '+dir(change(heroC));
    const h=S.hero;if(h&&!h.sold){const w=h.n*price(h.c),g=w-h.usd;$('#hw')&&($('#hw').textContent=`Worth ${usd(w)} now. ${g<0?'▼ Down':'▲ Up'} ${usd(Math.abs(g))}, sample fee included.`);}};
  const card=()=>{
    const h=S.hero&&held(S.hero.c)>=S.hero.n*.999||S.hero?.sold?S.hero:(S.hero=null);
    if(!h)deal.innerHTML=`<div><h2>Put some practice money on it.</h2><p>You have ${usd(S.cash)} to spend.</p></div><div class="row"><div class="amts" role="radiogroup" aria-label="Amount">${[100,500,2500].map(a=>`<label><input type="radio" name="amt" value="${a}" ${a===amount?'checked':''}><span>${usd(a,0)}</span></label>`).join('')}</div><button class="btn white" data-do="buy">Buy ${C[heroC].name}</button></div>`;
    else if(!h.sold)deal.innerHTML=`<div><h2>You bought ${usd(h.usd)} of ${C[h.c].name} at ${px(h.p)}.</h2><p id="hw"></p></div><div class="row"><button class="btn white" data-do="sell">Sell it back</button><a class="btn clear" href="#/trade/${h.c}">Open the full chart</a></div>`;
    else deal.innerHTML=`<div><h2>${Math.abs(h.gain)<.005?'You came out even.':`You ${h.gain<0?'lost':'made'} ${usd(Math.abs(h.gain))}.`}</h2><p>You paid ${usd(h.usd)} and got ${usd(h.usd+h.gain)} back. That is one whole trade.</p></div><div class="row"><button class="btn white" data-do="again">Try another</button><a class="btn clear" href="#/wallet">See it in your wallet</a></div>`;
    nums();};
  deal.onchange=e=>{amount=+e.target.value;};
  deal.onclick=e=>{const d=e.target.closest('[data-do]')?.dataset.do;if(!d)return;
    if(d==='buy'){const o=place({c:heroC,side:'buy',type:'market',dollars:amount});if(typeof o==='string'){say(o);return;}S.hero={c:heroC,n:o.n,usd:o.keep,p:o.at,age:0};say(`Bought ${num(o.n)} ${C[heroC].sym}`);}
    if(d==='sell'){const h=S.hero,o=place({c:h.c,side:'sell',type:'market',n:Math.min(h.n,held(h.c))});if(typeof o==='string'){say(o);return;}h.gain=o.n*o.at*(1-FEE)-h.usd;h.sold=true;}
    if(d==='again')S.hero=null;
    save();card();paint();frame();$('[data-do]',deal)?.focus({preventScroll:true});};
  $('#hp').onclick=()=>chooseCoin(heroC,id=>{heroC=id;if(S.hero&&S.hero.c!==id)S.hero=null;coin();card();});
  if(S.hero&&!S.hero.sold)heroC=S.hero.c;
  coin();card();lesson();
  this.tick=nums;
  this.frame=()=>{
    const f=fit(cv);if(!f)return;const{g,w,h}=f,ph=w<720,tip=w*(ph?.86:.87),gap=ph?7:w/125,sky=$('.sky').offsetHeight+16,floor=deal.offsetTop-22,top=ph?Math.max(h*.44,sky):h*.45,bot=ph?Math.max(top+50,Math.min(floor,top+h*.18)):Math.min(h*.66,floor);
    const r=run(H[heroC],w,top,bot,tip,gap,phase());
    lo=lo===undefined?r.lo:lo+(r.lo-lo)*.05;hi=hi===undefined?r.hi:hi+(r.hi-hi)*.05;
    const y=r.build(Math.min(lo,r.lo),Math.max(hi,r.hi)),Y=y(r.v);
    field(g,w,h,r.pts,top);
    g.setLineDash([2,7]);g.lineCap='round';g.strokeStyle=css('--mute');g.lineWidth=2;g.beginPath();g.moveTo(tip+14,Y-.5);g.lineTo(w,Y-.5);g.stroke();g.setLineDash([]);
    const b=S.hero;
    if(b&&!b.sold&&b.c===heroC){const x=tip-(b.age+phase()-1)*gap,yb=y(b.p);if(x>-20){
      g.strokeStyle='rgba(255,255,255,.85)';g.lineWidth=1.5;g.setLineDash([5,5]);g.beginPath();g.moveTo(Math.max(0,x),yb);g.lineTo(tip,yb);g.stroke();g.setLineDash([]);
      if(x<tip-20){g.beginPath();g.arc(x,yb,6,0,7);g.fillStyle=css('--bg');g.fill();g.lineWidth=3;g.strokeStyle=css('--ink');g.stroke();}
    }}
    g.beginPath();g.arc(tip,Y,8,0,7);g.fillStyle=css('--f1');g.fill();g.lineWidth=3.5;g.strokeStyle='#fff';g.stroke();
  };
}});

/* the order lesson */
const WAYS={market:['Market order','Buy now, at whatever the price is.'],limit:['Limit order','Name a lower price, and wait for it.'],stop:['Stop order','Buy only once it climbs past a price.']};
function lesson(){
  let way='limit',lvl=98,seed=3,k=1,raf=0,path=[];const cv=$('#dayC'),L=$('#dayL'),T=$('#dayT'),B=$('#dayB'),N=96,lo=93,hi=108;
  const make=()=>{const r=rnd(seed*991);path=[100];let v=0;for(let i=1;i<N;i++){v=v*.86+(r()-.5)*.95;const pull=(100+3.4*Math.sin(i/N*6.6+seed*1.9)*(i/N+.35)-path[i-1])*.09;path.push(Math.min(106.8,Math.max(94.2,path[i-1]+v*.55+pull)));}};
  const Y=(p,h)=>h-34-(p-lo)/(hi-lo)*(h-50);
  const hit=()=>way==='market'?0:path.findIndex(p=>way==='limit'?p<=lvl:p>=lvl);
  const clock=i=>{const m=540+Math.round(i/(N-1)*480);return`${(m/60|0)%12||12}:${String(m%60).padStart(2,'0')} ${m<720?'AM':'PM'}`;};
  const draw=()=>{
    const f=fit(cv);if(!f)return;const{g,w,h}=f,W=w-(w<480?86:96),n=Math.floor(k*(N-1)),x=i=>i/(N-1)*W;
    g.font="500 14px 'Mona Sans',system-ui,sans-serif";g.fillStyle=css('--mute');g.strokeStyle=css('--line');g.lineWidth=1;
    for(const p of[95,100,105]){const y=Math.round(Y(p,h))+.5;g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke();if(way==='market'||Math.abs(p-lvl)>1.4)g.fillText('$'+p,W+12,y);}
    ['9 AM','1 PM','5 PM'].forEach((t,i)=>{g.textAlign=['left','center','right'][i];g.fillText(t,W*i/2,h-9);});g.textAlign='left';
    const pts=path.slice(0,n+1).map((p,i)=>[x(i),Y(p,h)]),at=hit();
    if(pts.length>1){const a=g.createLinearGradient(0,0,0,h);a.addColorStop(0,css('--upw'));a.addColorStop(1,css('--card'));g.beginPath();smooth(g,pts);g.lineTo(pts[n][0],h-30);g.lineTo(0,h-30);g.closePath();g.fillStyle=a;g.fill();g.beginPath();smooth(g,pts);g.strokeStyle=css('--up');g.lineWidth=2.6;g.lineJoin='round';g.stroke();}
    if(way!=='market'){const y=Y(lvl,h);g.setLineDash([6,5]);g.strokeStyle=css('--ink');g.lineWidth=1.6;g.beginPath();g.moveTo(0,y);g.lineTo(W+4,y);g.stroke();g.setLineDash([]);L.style.top=y+'px';}
    if(at>=0&&at<=n&&(k>0||way!=='market')){const X=x(at),y=Y(path[at],h);g.beginPath();g.arc(X,y,8,0,7);g.fillStyle=css('--card');g.fill();g.lineWidth=3.5;g.strokeStyle=css('--ink');g.stroke();g.font="600 15px 'Mona Sans',system-ui,sans-serif";g.fillStyle=css('--ink');g.textAlign=X>W*.72?'right':'left';g.fillText('Bought',X+(X>W*.72?-14:14),y+(way==='stop'?-20:20));g.textAlign='left';}
    else{g.beginPath();g.arc(pts[n][0]||5,pts[n][1],5,0,7);g.fillStyle=css('--up');g.fill();}
  };
  const words=()=>{
    L.hidden=way==='market';$('span',L).textContent=usd(lvl);L.setAttribute('aria-valuenow',lvl);L.setAttribute('aria-valuetext',usd(lvl));
        if(k<1){T.innerHTML=way==='market'?'You buy at 9 AM, at $100.':`You will buy if the price ${way==='limit'?'falls':'rises'} to <b>${usd(lvl)}</b>. `;return;}
    const i=hit(),end=path[N-1];if(i<0){T.innerHTML=`It never reached ${usd(lvl)}, so <b>nothing was bought</b> and your $1,000 stayed with you.`;return;}
    const p=way==='market'?100:lvl,g=1000*(end/p-1);T.innerHTML=`Bought at ${clock(i)} for ${usd(p)}. By the close, $1,000 would be <b>${usd(1000+g)}</b>, ${g<0?'down':'up'} ${usd(Math.abs(g))}.`;
  };
  const reset=()=>{cancelAnimationFrame(raf);k=1;B.disabled=false;words();draw();};
  const set=v=>{const[a,b]=way==='limit'?[94.5,99.5]:[100.5,106.5];lvl=Math.round(Math.min(b,Math.max(a,v))*10)/10;L.setAttribute('aria-valuemin',a);L.setAttribute('aria-valuemax',b);reset();};
  make();reset();
  $$('[name=way]').forEach(r=>r.onchange=()=>{way=r.value;set(way==='limit'?98:102);});
  L.onpointerdown=e=>{L.setPointerCapture(e.pointerId);L.onpointermove=m=>{const b=cv.getBoundingClientRect(),h=b.height;set(lo+(h-34-(m.clientY-b.top))/(h-50)*(hi-lo));};};
  L.onpointerup=L.onpointercancel=()=>L.onpointermove=null;
  L.onkeydown=e=>{const d={ArrowUp:.1,ArrowRight:.1,ArrowDown:-.1,ArrowLeft:-.1,PageUp:1,PageDown:-1}[e.key];if(d){e.preventDefault();set(lvl+d);}};
  B.onclick=()=>{seed++;make();k=0;words();B.disabled=true;
    if(still.matches){k=1;B.disabled=false;words();draw();return;}
    const t0=performance.now();cancelAnimationFrame(raf);(function go(t){if(!cv.isConnected)return;k=Math.min(1,Math.max(0,(t-t0)/3600));draw();if(k<1)raf=requestAnimationFrame(go);else{B.disabled=false;words();}})(t0);};
  page.size=draw;lesson.draw=draw;
}

/* ---------- trade ---------- */
let tf='1H',T={side:'buy',type:'market',amt:'',at:0},tab='open';
P.trade=id=>{const c=C[id]?id:'btc';return{title:`Trade ${C[c].name}`,html:`
<div class="trade"><section aria-label="Chart">
  <div class="thead"><button class="pick" id="tp" aria-label="${C[c].name}. Change coin">${icon(c)}<h1>${C[c].name}</h1>${use('down')}</button><span class="big" data-p="${c}"></span><span data-c="${c}"></span>
    <div class="stats"><div>High<b data-hi="${c}"></b></div><div>Low<b data-lo="${c}"></b></div><div>You hold<b id="yh"></b></div></div></div>
  <div class="chart"><div class="chart-c"><canvas id="cc" role="img" aria-label="${C[c].name} price chart"></canvas><div class="lvl" id="cl" role="slider" tabindex="0" aria-label="Order price" hidden><span></span></div></div>
    <div class="chart-b"><div class="seg" role="group" aria-label="Time in each candle">${Object.keys(TF).map(t=>`<button data-tf="${t}" aria-pressed="${t===tf}">${t}</button>`).join('')}</div><div class="key"><span><i></i>Closed higher</span><span class="d"><i></i>Closed lower</span></div></div></div>
  </section>
  <aside><form class="ticket" id="tk" novalidate aria-label="Place an order"></form>
  <section class="book" aria-label="Order book"><h2>Order book</h2><div class="h"><span>Price</span><span>${C[c].sym}</span></div><ol class="ask"></ol><div class="mid"><span data-p="${c}"></span><span class="hint">Price now</span></div><ol class="bid"></ol></section></aside>
  <section class="acts" id="acts"></section></div>`,
start(){
  const cv=$('#cc'),L=$('#cl'),tk=$('#tk'),sym=C[c].sym;let hover=null,map=null,done=null;
  const r=rnd(c.length*91+c.charCodeAt(0)),depth=Array.from({length:12},()=>({w:.2+r()*.8,g:.5+r()}));
  const round=p=>+p.toFixed(p>=100?2:p>=1?3:4);
  if(T.c!==c)T={side:'buy',type:'market',amt:'',c,at:round(price(c)*.99)};
  const free=()=>T.side==='buy'?S.cash/(1+FEE):held(c)*(T.type==='market'?price(c):T.at);
  const hint=()=>({market:`${T.side==='buy'?'Buys':'Sells'} straight away, at the price now.`,
    limit:T.side==='buy'?'Waits for the price to fall to yours.':'Waits for the price to rise to yours.',
    stop:T.side==='buy'?'Buys only if the price climbs to yours.':'Sells if the price drops to yours, to limit a loss.'})[T.type];
  const form=()=>{
    tk.innerHTML=`<div class="sides" role="group" aria-label="Buy or sell"><button type="button" class="b" data-side="buy" aria-pressed="${T.side==='buy'}">Buy</button><button type="button" class="s" data-side="sell" aria-pressed="${T.side==='sell'}">Sell</button></div>
    <div><div class="seg full" role="group" aria-label="Order type">${['market','limit','stop'].map(t=>`<button type="button" data-type="${t}" aria-pressed="${t===T.type}">${t[0].toUpperCase()+t.slice(1)}</button>`).join('')}</div><p class="hint" style="margin-top:9px">${hint()}</p></div>
    ${T.type==='market'?'':`<label class="fld"><span>Your price<span id="off"></span></span><div><em>$</em><input id="at" inputmode="decimal" autocomplete="off" value="${T.at}"></div></label>`}
    <label class="fld"><span>Amount<span id="fr"></span></span><div><em>$</em><input id="am" inputmode="decimal" autocomplete="off" placeholder="0" value="${T.amt}"><em id="ce"></em></div></label>
    <div class="pcts" role="group" aria-label="Share of what you have">${[25,50,75,100].map(p=>`<button type="button" data-pct="${p}">${p===100?'All':p+'%'}</button>`).join('')}</div>
    <dl class="sum" id="su"></dl><p class="err" id="er" role="alert" hidden></p>
    <button class="btn ${T.side==='sell'?'s':''}" id="go">${T.side==='buy'?'Buy':'Sell'} ${C[c].name}</button><div id="dn"></div>`;
    calc();receipt();};
  const receipt=()=>{const d=$('#dn');if(!done){d.innerHTML='';return;}d.innerHTML=`<div class="done"><b>${done.state==='open'?'Your order is waiting':`${done.side==='buy'?'Bought':'Sold'} ${num(done.n)} ${sym} at ${px(done.at)}`}</b>${done.state==='open'?`It ${done.side==='buy'?'buys':'sells'} at ${px(done.at)}. You can cancel it below the chart.`:done.side==='sell'?`You ${done.gain<0?'lost':'made'} ${usd(Math.abs(done.gain))} on what you paid.`:'It is in your wallet now.'}</div>`;};
  const val=()=>parseFloat(String(T.amt).replace(/[^\d.]/g,''))||0;
  const calc=()=>{
    const p=T.type==='market'?price(c):T.at,v=val(),n=v/p||0,fee=v*FEE;
    $('#fr').textContent=T.side==='buy'?`${usd(S.cash)} free`:`${num(held(c))} ${sym} held`;$('#ce').textContent=v?`${num(n)} ${sym}`:sym;
    if($('#off')){const o=(T.at/price(c)-1)*100;$('#off').textContent=`${Math.abs(o).toFixed(2)}% ${o<0?'below':'above'} now`;}
    $('#su').innerHTML=`<div><dt>Sample fee, 0.02%</dt><dd>${usd(fee)}</dd></div><div><dt>${T.side==='buy'?'You pay':'You get'}</dt><dd>${usd(T.side==='buy'?v+fee:v-fee)}</dd></div>`;
    $('#yh').textContent=`${num(held(c))} ${sym}`;};
  tk.onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
    if(d.side){T.side=d.side;T.amt='';T.max=false;done=null;suggest();form();$(`[data-side=${d.side}]`,tk).focus();draw();}
    if(d.type){T.type=d.type;done=null;suggest();form();$(`[data-type=${d.type}]`,tk).focus();draw();}
    if(d.pct){const f=free()*d.pct/100;T.amt=(Math.floor(f*100)/100).toFixed(2);T.max=d.pct==='100';$('#am').value=T.amt;calc();fail('');}};
  const suggest=()=>{const low=(T.type==='limit')===(T.side==='buy');T.at=round(price(c)*(low?.99:1.01));};
  const fail=t=>{const e=$('#er');e.textContent=t;e.hidden=!t;};
  tk.oninput=e=>{if(e.target.id==='am'){T.amt=e.target.value;T.max=false;}if(e.target.id==='at'){T.at=parseFloat(e.target.value.replace(/[^\d.]/g,''))||0;draw();}fail('');calc();};
  tk.onsubmit=e=>{e.preventDefault();const v=val();if(!v){fail('Enter an amount first.');$('#am').focus();return;}
    const o=place({c,side:T.side,type:T.type,at:T.at,...(T.side==='sell'&&T.max?{n:held(c)}:{dollars:v})});
    if(typeof o==='string'){fail(o);return;}
    done=o;T.amt='';T.max=false;tab=o.state==='open'?'open':'done';form();acts();paint();draw();say(o.state==='open'?'Your order is waiting':`${o.side==='buy'?'Bought':'Sold'} ${num(o.n)} ${sym}`);};
  const acts=()=>{const open=S.orders.filter(o=>o.state==='open'),past=S.orders.filter(o=>o.state!=='open'),list=tab==='open'?open:past;
    $('#acts').innerHTML=`<div class="acts-h"><h2>Your orders</h2><div class="seg" role="group" aria-label="Which orders"><button data-tab="open" aria-pressed="${tab==='open'}">Waiting ${open.length||''}</button><button data-tab="done" aria-pressed="${tab==='done'}">Finished ${past.length||''}</button></div></div>`+
    (list.length?`<table class="tb"><thead><tr><th>Order</th><th>Price</th><th>Amount</th><th>Value</th><th>${tab==='open'?'':'Result'}</th></tr></thead><tbody>${list.slice(0,20).map(o=>`<tr><td><div class="cn">${icon(o.c)}<span class="nm"><b>${o.side==='buy'?'Buy':'Sell'} ${C[o.c].name}</b><small>${o.type[0].toUpperCase()+o.type.slice(1)}, ${when(o.t)}</small></span></div></td><td data-l="At">${px(o.at)}</td><td data-l="">${num(o.n)} ${C[o.c].sym}</td><td class="wide" data-l="Value">${usd(o.n*o.at)}</td><td>${o.state==='open'?`<button class="txt" data-cancel="${o.id}">Cancel<span style="position:absolute;clip-path:inset(50%)"> ${o.side} ${C[o.c].name}</span></button>`:o.state==='off'?'Cancelled':o.side==='sell'?`<span class="ch ${dir(o.gain)}">${o.gain<0?'▼':'▲'} ${usd(Math.abs(o.gain))}</span>`:'Bought'}</td></tr>`).join('')}</tbody></table>`:`<p class="empty">${tab==='open'?'No orders waiting. Pick Limit or Stop, set a price, and it waits here.':'Nothing yet. Your first trade will show here.'}</p>`);};
  $('#acts').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.tab){tab=b.dataset.tab;acts();$(`[data-tab=${tab}]`).focus();}if(b.dataset.cancel){cancel(+b.dataset.cancel);if(done?.id===+b.dataset.cancel)done=null;acts();form();draw();paint();say('Order cancelled');$('[data-tab=open]').focus();}};
  $('#tp').onclick=()=>chooseCoin(c,id=>location.hash='#/trade/'+id);
  $('.chart-b').onclick=e=>{const b=e.target.closest('[data-tf]');if(!b)return;tf=b.dataset.tf;$$('[data-tf]').forEach(x=>x.setAttribute('aria-pressed',x===b));draw();};
  const move=p=>{T.at=round(p);const i=$('#at');if(i)i.value=T.at;fail('');calc();draw();};
  L.onpointerdown=e=>{L.setPointerCapture(e.pointerId);L.onpointermove=m=>map&&move(map.p(m.clientY-cv.getBoundingClientRect().top));};L.onpointerup=L.onpointercancel=()=>L.onpointermove=null;
  L.onkeydown=e=>{const d={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1,PageUp:10,PageDown:-10}[e.key];if(d){e.preventDefault();move(T.at*(1+d*.0005));}};
  cv.onpointermove=e=>{hover=e.offsetX;draw();};cv.onpointerleave=()=>{hover=null;draw();};
  const draw=()=>{
    const f=fit(cv);if(!f)return;const{g,w,h}=f,R=w<520?88:104,W=w-R,B=h-30,all=candlesFor(c,tf),n=Math.min(all.length,Math.floor(W/(w<520?9:12))),a=all.slice(-n),s=W/n,now=price(c),lvl=T.type!=='market';
    let lo=Math.min(...a.map(k=>k.l)),hi=Math.max(...a.map(k=>k.h));if(lvl&&T.at>lo*.9&&T.at<hi*1.1){lo=Math.min(lo,T.at);hi=Math.max(hi,T.at);}const pad=(hi-lo)*.07;lo-=pad;hi+=pad;
    const y=p=>8+(hi-p)/(hi-lo)*(B-8);map={p:q=>hi-(Math.min(B,Math.max(8,q))-8)/(B-8)*(hi-lo)};
    g.font="500 13px 'Mona Sans',system-ui,sans-serif";g.fillStyle=css('--mute');g.strokeStyle=css('--line');g.lineWidth=1;
    for(let i=0;i<5;i++){const p=lo+pad+(hi-lo-2*pad)*i/4,Y=Math.round(y(p))+.5;g.globalAlpha=.7;g.beginPath();g.moveTo(0,Y);g.lineTo(W,Y);g.stroke();g.globalAlpha=1;if(Math.abs(Y-y(now))>19&&(!lvl||Math.abs(Y-y(T.at))>21))g.fillText(px(p),W+10,Y);}
    const at=i=>{const t=new Date(Date.now()-(n-1-i)*TF[tf]*6e4);return TF[tf]>=240?t.toLocaleDateString([],{day:'numeric',month:'short'}):t.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});};
    g.textAlign='center';const ev=Math.ceil(104/s);for(let i=Math.floor(ev/2);i<n;i+=ev)g.fillText(at(i),(i+.5)*s,h-9);g.textAlign='left';
    const up=css('--up'),dn=css('--down'),cd=css('--card'),bw=Math.max(4,s*.6);
    a.forEach((k,i)=>{const x=(i+.5)*s,hiUp=k.c>=k.o,t=y(Math.max(k.o,k.c)),q=Math.max(2,Math.abs(y(k.o)-y(k.c)));g.strokeStyle=hiUp?up:dn;g.lineWidth=1.5;g.beginPath();g.moveTo(x,y(k.h));g.lineTo(x,y(k.l));g.stroke();g.fillStyle=hiUp?cd:dn;g.beginPath();g.roundRect(x-bw/2,t,bw,q,1.5);g.fill();g.stroke();});
    const Y=y(now);g.setLineDash([2,5]);g.strokeStyle=css('--act');g.beginPath();g.moveTo(0,Y);g.lineTo(W,Y);g.stroke();g.setLineDash([]);
    g.font="600 13px 'Mona Sans',system-ui,sans-serif";const tw=g.measureText(px(now)).width+16;g.fillStyle=css('--act');g.beginPath();g.roundRect(W+2,Y-13,tw,26,7);g.fill();g.fillStyle=css('--on');g.fillText(px(now),W+10,Y);
    L.hidden=!lvl;if(lvl){const q=Math.min(B-6,Math.max(12,y(T.at)));L.style.top=q+'px';$('span',L).textContent=px(T.at);L.setAttribute('aria-valuenow',T.at);L.setAttribute('aria-valuetext',px(T.at));g.strokeStyle=css('--ink');g.lineWidth=1.6;g.setLineDash([7,5]);g.beginPath();g.moveTo(0,q);g.lineTo(W,q);g.stroke();g.setLineDash([]);g.fillStyle=css('--ink');const t=`${T.side==='buy'?'Buy':'Sell'} here`,m=g.measureText(t).width;g.fillStyle=cd;g.fillRect(6,q-24,m+10,19);g.fillStyle=css('--ink');g.fillText(t,11,q-14);}
    if(hover!==null&&hover<W&&!L.onpointermove){const i=Math.min(n-1,Math.max(0,Math.floor(hover/s))),k=a[i],x=(i+.5)*s;g.strokeStyle=css('--edge');g.lineWidth=1;g.beginPath();g.moveTo(x,8);g.lineTo(x,B);g.stroke();
      const rows=[['Open',k.o],['High',k.h],['Low',k.l],['Close',k.c]],bx=x+190>W?x-186:x+12;g.fillStyle=css('--ink');g.beginPath();g.roundRect(bx,14,174,122,10);g.fill();g.fillStyle=css('--bg');g.font="600 13px 'Mona Sans',system-ui,sans-serif";g.fillText(at(i),bx+13,32);g.font="500 13px 'Mona Sans',system-ui,sans-serif";rows.forEach(([t,p],j)=>{g.textAlign='left';g.fillText(t,bx+13,56+j*20);g.textAlign='right';g.fillText(px(p),bx+161,56+j*20);});g.textAlign='left';}
  };
  const book=()=>{const p=price(c),row=(i,s)=>{const d=depth[i+(s>0?0:6)],q=p*(1+s*.00035*(i+d.g)),n=d.w*(1+.16*Math.sin(last/4000+i*2+s))*22000/C[c].base;return`<li style="--w:${Math.min(100,n*C[c].base/270)}%"><span>${px(q)}</span><span>${num(+n.toPrecision(4))}</span></li>`;};
    $('.ask').innerHTML=[5,4,3,2,1,0].map(i=>row(i,1)).join('');$('.bid').innerHTML=[0,1,2,3,4,5].map(i=>row(i,-1)).join('');};
  form();acts();book();draw();
  this.tick=()=>{calc();book();draw();};this.size=draw;this.redraw=()=>{acts();if(done)receipt();calc();};
}};};

/* ---------- markets ---------- */
let M={q:'',show:'all',by:'',up:false};
P.markets=()=>({title:'Markets',html:`<div class="wrap"><h1>Markets</h1><p class="lead">Twelve coins at simulated prices. Star the ones you want to follow.</p>
<div class="tools"><div class="find">${use('search')}<input type="search" id="mq" aria-label="Search coins" placeholder="Search coins" value="${M.q}" autocomplete="off"></div>
<div class="seg" role="group" aria-label="Show">${[['all','All'],['favs','Starred'],['up','Rising'],['down','Falling']].map(([k,t])=>`<button data-show="${k}" aria-pressed="${k===M.show}">${t}</button>`).join('')}</div>
<label class="sortp"><span class="mute">Sort </span><select class="sel" id="ms"><option value="">As listed</option><option value="price">Price</option><option value="ch">Change</option><option value="name">Name</option></select></label></div>
<div id="mt"></div></div>`,
start(){
  const cols=[['name','Coin'],['','This session'],['price','Price'],['ch','Change'],['hi','High'],['lo','Low']],get={name:c=>c.name,price:c=>price(c.id),ch:c=>change(c.id),hi:c=>Math.max(...H[c.id]),lo:c=>Math.min(...H[c.id])};
  const list=()=>{
    let a=COINS.filter(c=>(c.name+c.sym).toLowerCase().includes(M.q.toLowerCase())&&(M.show==='all'||M.show==='favs'&&S.favs.includes(c.id)||M.show==='up'&&change(c.id)>=0||M.show==='down'&&change(c.id)<0));
    if(M.by)a.sort((x,y)=>{const p=get[M.by](x),q=get[M.by](y);return(p>q?1:p<q?-1:0)*(M.up?1:-1);});
    $('#mt').innerHTML=a.length?`<table class="tb mk"><thead><tr>${cols.map(([k,t])=>`<th class="${k&&'c-'+k}" ${k&&k===M.by?`aria-sort="${M.up?'ascending':'descending'}"`:''}>${k?`<button data-by="${k}">${t}${k===M.by?(M.up?' ↑':' ↓'):''}</button>`:t}</th>`).join('')}<th></th></tr></thead><tbody>${a.map(c=>`<tr><td><div class="cn"><button class="fv" data-fav="${c.id}" aria-pressed="${S.favs.includes(c.id)}" aria-label="Star ${c.name}">${use('star')}</button>${icon(c.id)}<a class="nm" href="#/trade/${c.id}" style="text-decoration:none"><b>${c.name}</b><small>${c.sym}</small></a></div></td><td>${sparkSvg(c.id).replace('class="sp','style="margin-left:auto" class="sp')}</td><td><b data-p="${c.id}" style="font-weight:600"></b></td><td><span data-c="${c.id}"></span></td><td class="c-hi" data-hi="${c.id}"></td><td class="c-lo" data-lo="${c.id}"></td><td class="c-go"><a class="btn line small" href="#/trade/${c.id}" aria-label="Trade ${c.name}">Trade</a></td></tr>`).join('')}</tbody></table>`
    :`<p class="empty">${M.show==='favs'&&!M.q?'No starred coins yet. Press the star beside a coin to keep it here.':M.q?'No coin matches that. Try its name or its letters, like BTC.':`Nothing is ${M.show==='up'?'rising':'falling'} right now.`}</p>`;paint();};
  list();$('#ms').value=M.by;
  $('#mq').oninput=e=>{M.q=e.target.value;list();};$('#ms').onchange=e=>{M.by=e.target.value;M.up=M.by==='name';list();};
  $('.wrap').onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
    if(d.show){M.show=d.show;$$('[data-show]').forEach(x=>x.setAttribute('aria-pressed',x===b));list();}
    if(d.by){if(M.by===d.by)M.up=!M.up;else{M.by=d.by;M.up=d.by==='name';}list();$(`[data-by=${d.by}]`)?.focus();}
    if(d.fav){S.favs=S.favs.includes(d.fav)?S.favs.filter(x=>x!==d.fav):[...S.favs,d.fav];save();if(M.show==='favs')list();else b.setAttribute('aria-pressed',S.favs.includes(d.fav));}};
}});

/* ---------- earn ---------- */
let G={id:'eth',amt:1000,mo:12};
P.earn=()=>({title:'Earn',html:`<div class="wrap"><div class="grow"><div><h1>See what waiting could add.</h1><p class="lead">Set practice coins aside and they grow at a sample rate. The rates are made up for this demo, not offers.</p>
<label class="rg"><span>Coin</span><select class="sel" id="gc" style="width:100%;margin-top:6px">${EARN.map(e=>`<option value="${e.id}">${nameOf(e.id)}, ${e.rate}% a year</option>`).join('')}</select></label>
<label class="rg"><span>Amount<b id="ga"></b></span><input type="range" id="gr" min="100" max="10000" step="100"></label><label class="rg" style="margin-top:8px"><span>Time<b id="gt"></b></span><input type="range" id="gm" min="1" max="24"></label></div>
<div class="day"><p class="mute">It would grow to</p><div class="res" id="gv"></div><p id="gs" style="margin:4px 0 14px"></p><div class="day-c"><canvas id="gg" role="img" aria-label="Growth over time"></canvas></div></div></div>
<h2>Set some aside</h2><p class="lead">Here, one second counts as one day, so you can watch it grow.</p><div id="el" style="margin-top:18px"></div><div id="ep" style="margin-top:44px"></div></div>`,
start(){
  const calc=()=>{const e=EARN.find(x=>x.id===G.id),add=G.amt*e.rate/100*G.mo/12;$('#ga').textContent=usd(G.amt,0);$('#gt').textContent=G.mo===1?'1 month':G.mo===12?'1 year':G.mo===24?'2 years':G.mo+' months';$('#gv').textContent=usd(G.amt+add);$('#gs').innerHTML=`That is <b>${usd(add)}</b> more, if the price of ${G.id==='usd'?'a dollar':C[G.id].name} stayed the same.`;
    $('#gr').style.setProperty('--v',(G.amt-100)/99+'%');$('#gm').style.setProperty('--v',(G.mo-1)/.23+'%');draw(e);};
  const draw=(e=EARN.find(x=>x.id===G.id))=>{const f=fit($('#gg'));if(!f)return;const{g,w,h}=f,s=w/G.mo,gap=Math.min(8,s*.24),max=G.amt*(1+.113*2),b=h-28;g.font="500 14px 'Mona Sans',system-ui,sans-serif";
    for(let i=0;i<G.mo;i++){const x=i*s+gap/2,v=G.amt*(1+e.rate/100*(i+1)/12),base=b*.62*G.amt/G.amt,add=(v-G.amt)/(max-G.amt)*b*.36;g.fillStyle=css('--upw');g.beginPath();g.roundRect(x,b-base,s-gap,base,[0,0,4,4]);g.fill();g.fillStyle=css('--act');g.beginPath();g.roundRect(x,b-base-add-2,s-gap,add,[4,4,0,0]);g.fill();}
    g.fillStyle=css('--mute');g.textAlign='left';g.fillText('Month 1',0,h-9);if(G.mo>2){g.textAlign='right';g.fillText('Month '+G.mo,w,h-9);}g.textAlign='left';};
  const list=()=>{$('#el').innerHTML=`<table class="tb"><thead><tr><th>Coin</th><th>Sample rate</th><th>Locked for</th><th>You have</th><th></th></tr></thead><tbody>${EARN.map(e=>`<tr><td><div class="cn">${icon(e.id)}<span class="nm"><b>${nameOf(e.id)}</b><small>${e.id==='usd'?'Not a coin':C[e.id].sym}</small></span></div></td><td><b style="font-weight:600">${e.rate}% a year</b></td><td class="lk" data-l="">${e.lock?e.lock+' days':'Not locked'}</td><td class="wide" data-l="You have">${e.id==='usd'?usd(S.cash):`${num(held(e.id))} ${C[e.id].sym}`}</td><td class="wide">${held(e.id)*price(e.id)>=1?`<button class="btn small" data-set="${e.id}">Set aside</button>`:`<a class="btn line small" href="#/trade/${e.id}">Buy some first</a>`}</td></tr>`).join('')}</tbody></table>`;};
  const pos=()=>{$('#ep').innerHTML=`<h2 style="font-size:26px">What you have set aside</h2>`+(S.aside.length?`<table class="tb"><thead><tr><th>Coin</th><th>Set aside</th><th>Grown by</th><th>Days</th><th></th></tr></thead><tbody>${S.aside.map(a=>`<tr data-pos="${a.id}"><td><div class="cn">${icon(a.c)}<span class="nm"><b>${nameOf(a.c)}</b><small>${a.rate}% a year</small></span></div></td><td data-l="">${a.c==='usd'?usd(a.n):`${num(a.n)} ${C[a.c].sym}`}</td><td><span class="ch up gr"></span></td><td class="wide dy" data-l="Day"></td><td class="wide"><button class="btn line small" data-back="${a.id}"></button></td></tr>`).join('')}</tbody></table>`:'<p class="empty">Nothing yet. Choose a coin above and set some aside.</p>');grow();};
  const grow=()=>S.aside.forEach(a=>{const r=$(`[data-pos="${a.id}"]`);if(!r)return;$('.gr',r).textContent='▲ '+usd(grown(a)*price(a.c));$('.dy',r).textContent=Math.floor(a.days);const b=$('button',r),left=Math.ceil(a.lock-a.days);b.disabled=left>0;const t=left>0?`Locked, ${left} ${left===1?'day':'days'} left`:'Take it back';if(b.textContent!==t)b.textContent=t;});
  $('#gc').value=G.id;$('#gr').value=G.amt;$('#gm').value=G.mo;calc();list();pos();
  $('#gc').onchange=e=>{G.id=e.target.value;calc();};$('#gr').oninput=e=>{G.amt=+e.target.value;calc();};$('#gm').oninput=e=>{G.mo=+e.target.value;calc();};
  $('#el').onclick=e=>{const id=e.target.closest('[data-set]')?.dataset.set;if(!id)return;const E=EARN.find(x=>x.id===id),max=held(id)*price(id);
    const d=sheet(`Set ${id==='usd'?'dollars':C[id].name} aside`,`<form class="stack" method="dialog"><label class="rg" style="margin:0"><span>How much<b id="sv"></b></span><input type="range" id="sr" min="1" max="100" value="50"></label><dl class="sum"><div><dt>Sample rate</dt><dd>${E.rate}% a year</dd></div><div><dt>In one year it adds</dt><dd id="sy"></dd></div><div><dt>Locked for</dt><dd>${E.lock?E.lock+' days, about '+E.lock+' seconds here':'Not locked'}</dd></div></dl><button class="btn">Set it aside</button></form>`);
    const show=()=>{const v=$('#sr').value/100;$('#sr').style.setProperty('--v',(v*100-1)/.99+'%');$('#sv').textContent=`${usd(max*v)}${id==='usd'?'':`, ${num(held(id)*v)} ${C[id].sym}`}`;$('#sy').textContent=usd(max*v*E.rate/100);};show();$('#sr').oninput=show;
    $('form',d).onsubmit=()=>{const n=held(id)*$('#sr').value/100;let cost=n;if(id==='usd')S.cash-=n;else cost=take(id,n);S.aside.unshift({id:S.id++,c:id,n,cost,rate:E.rate,lock:E.lock,days:0});note(`Set aside ${id==='usd'?usd(n):`${num(n)} ${C[id].sym}`}`,null,id);save();list();pos();paint();say('Set aside. Watch it grow below.');};};
  $('#ep').onclick=e=>{const id=+e.target.closest('[data-back]')?.dataset.back;if(!id)return;const a=S.aside.find(x=>x.id===id),g=grown(a);S.aside=S.aside.filter(x=>x!==a);if(a.c==='usd')S.cash+=a.n+g;else give(a.c,a.n+g,a.cost);note(`Took back ${a.c==='usd'?usd(a.n+g):`${num(a.n+g)} ${C[a.c].sym}`}`,null,a.c);save();list();pos();paint();say(`Back in your wallet, with ${usd(g*price(a.c))} added`);};
  this.tick=grow;this.size=()=>draw();
}});

/* ---------- wallet ---------- */
const TINT=['#2340C8','#A8430A','#14171F','#6C84EE','#D98A4B','#7C8696','#AEBBF7','#EBC19C'],NIGHT=['#9DB4FF','#F0A673','#ECEEF3','#5C78DB','#B9703C','#7F889A','#3E55AE','#8A5A36'];
P.wallet=()=>({title:'Wallet',html:`<div class="wrap" style="padding-top:18px"><section class="wal"><canvas id="wc" aria-hidden="true"></canvas><div class="wal-t"><h1 style="font-size:17px;font-stretch:100%;letter-spacing:0" class="mute">Your practice balance</h1><b data-total></b><span id="wg"></span></div>
<div class="wal-b row"><button class="btn white" data-cash="1000">Add $1,000</button><button class="btn clear" data-cash="-1000">Take out $1,000</button><button class="btn clear" data-cash="0">Start over</button></div></section>
<div id="wa"></div><div class="two"><section><h2>Waiting orders</h2><div id="wo"></div></section><section><h2>What you have done</h2><div id="wl"></div></section></div></div>`,
start(){
  const rows=()=>{const m={usd:S.cash};for(const id in S.hold)m[id]=held(id);return Object.entries(m).filter(([id,n])=>id==='usd'||n*price(id)>=.005).map(([id,n])=>({id,n,w:n*price(id)})).sort((a,b)=>b.w-a.w);};
  const assets=()=>{const a=rows(),aside=S.aside.reduce((t,x)=>t+(x.n+grown(x))*price(x.c),0),wait=S.orders.filter(o=>o.state==='open').reduce((t,o)=>t+(o.side==='buy'?o.keep:o.n*price(o.c)),0),all=total()||1,tint=document.documentElement.dataset.theme==='night'?NIGHT:TINT;
    const parts=[...a.map(x=>[nameOf(x.id),x.w]),...(aside?[['Set aside',aside]]:[]),...(wait?[['Held for orders',wait]]:[])];
    $('#wa').innerHTML=`<div class="split" aria-hidden="true">${parts.map(([,w],i)=>`<i style="flex:${w/all} 1 0;background:${tint[i%8]}"></i>`).join('')}</div><ul class="keys">${parts.map(([t,w],i)=>`<li><i style="background:${tint[i%8]}"></i>${t} <b>${(w/all*100).toFixed(w/all<.1?1:0)}%</b></li>`).join('')}</ul>
    <table class="tb" style="margin-top:26px"><thead><tr><th>What you hold</th><th>Amount</th><th>Worth</th><th>You paid</th><th>Gain or loss</th></tr></thead><tbody>${a.map(x=>{const h=S.hold[x.id],g=h?x.w-h.cost:0;return`<tr data-as="${x.id}"><td><div class="cn">${icon(x.id)}${x.id==='usd'?'<span class="nm"><b>Practice dollars</b><small>Free to spend</small></span>':`<a class="nm" href="#/trade/${x.id}" style="text-decoration:none"><b>${C[x.id].name}</b><small data-p="${x.id}"></small></a>`}</div></td><td class="am" data-l="">${x.id==='usd'?'':`${num(x.n)} ${C[x.id].sym}`}</td><td class="wo" style="font-weight:600">${usd(x.w)}</td><td class="wide" ${h?'data-l="Paid"':''}>${h?usd(h.cost):''}</td><td class="wide gl">${h?`<span class="ch ${dir(g)}">${g<0?'▼':'▲'} ${usd(Math.abs(g))}</span>`:''}</td></tr>`;}).join('')}</tbody></table>`;paint();};
  const live=()=>{const g=total()-S.put;$('#wg').textContent=`${g<0?'▼ Down':'▲ Up'} ${usd(Math.abs(g))} on the ${usd(S.put,0)} you put in`;$('#wg').className='ch '+dir(g);
    rows().forEach(x=>{const r=$(`[data-as=${x.id}]`);if(!r)return;$('.wo',r).textContent=usd(x.w);const h=S.hold[x.id];if(h){const g=x.w-h.cost,e=$('.gl span',r);e.textContent=`${g<0?'▼':'▲'} ${usd(Math.abs(g))}`;e.className='ch '+dir(g);}});};
  const lists=()=>{const o=S.orders.filter(x=>x.state==='open');
    $('#wo').innerHTML=o.length?`<ul class="log">${o.map(x=>`<li><span>${x.side==='buy'?'Buy':'Sell'} ${num(x.n)} ${C[x.c].sym} at ${px(x.at)}<small>${x.type==='limit'?'Limit':'Stop'} order, ${when(x.t)}</small></span><button class="txt" data-cancel="${x.id}">Cancel</button></li>`).join('')}</ul>`:'<p class="empty">Nothing is waiting. Limit and stop orders sit here until their price comes.</p>';
    $('#wl').innerHTML=S.log.length?`<ul class="log">${S.log.slice(0,8).map(l=>`<li><span>${l.text}<small>${when(l.t)}</small></span><span>${l.amount==null?'':(l.amount>0?'+':'')+usd(l.amount)}</span></li>`).join('')}</ul>`:'<p class="empty">Nothing yet. <a href="#/trade">Make your first trade</a>.</p>';};
  const draw=()=>{const f=fit($('#wc'));if(!f)return;const{g,w,h}=f,a=S.worth.length>12?S.worth:mix(),lo=Math.min(...a),hi=Math.max(...a),t=h*(w<720?.46:.44),b=h*(w<720?.62:.66),pts=a.map((v,i)=>[i/(a.length-1)*w,b-(v-lo)/((hi-lo)||1)*(b-t)]);field(g,w,h,pts,t);};
  const all=()=>{assets();live();lists();draw();paint();};all();
  $('.wrap').onclick=e=>{const b=e.target.closest('button');if(!b)return;
    if(b.dataset.cancel){cancel(+b.dataset.cancel);all();say('Order cancelled');}
    const n=b.dataset.cash;if(n===undefined)return;
    if(+n){if(S.cash+ +n<0){say('You have less than $1,000 free to take out.');return;}S.cash+=+n;S.put+=+n;note(+n>0?'Added practice dollars':'Took out practice dollars',+n,'usd');save();all();say(+n>0?'$1,000 added':'$1,000 taken out');}
    else{const d=sheet('Start over',`<p class="mute" style="margin-bottom:16px">This clears your trades, orders and coins in this browser. Choose what to begin with.</p><div class="stack"><button class="btn line" data-put="1000">$1,000 in dollars</button><button class="btn line" data-put="10000">$10,000 in dollars</button><button class="btn" data-put="25000">$25,000 in dollars and coins</button></div>`);
      d.onclick=e=>{const p=+e.target.closest('[data-put]')?.dataset.put;if(!p)return;const favs=S.favs,prices=S.prices;S=fresh(p);S.favs=favs;S.prices=prices;
        if(p===START){let used=0;for(const id in S.hold){S.hold[id].cost=S.hold[id].n*price(id);used+=S.hold[id].cost;}S.cash=+(p-used).toFixed(2);}
        S.put=p;save();d.close();all();say(`You are starting again with ${usd(p,0)}`);};}};
  this.tick=()=>{live();draw();};this.size=draw;this.redraw=all;this.theme=all;
}});
/* before there is a history of your own, show how today's coins would have moved */
const mix=()=>H.btc.map((_,i)=>S.cash+Object.keys(S.hold).reduce((t,id)=>t+held(id)*H[id][i],0)+(Object.keys(S.hold).length?0:H.btc[i]/100));

/* ---------- footer ground ---------- */
function ground(){const f=fit($('#ground canvas'));if(!f)return;const{g,w,h}=f,a=H.eth.filter((_,i)=>i%2),lo=Math.min(...a),hi=Math.max(...a),t=Math.min(26,h*.1),b=w<720?84:Math.min(130,w*.09),pts=a.map((v,i)=>[i/(a.length-1)*w,b-(v-lo)/((hi-lo)||1)*(b-t)]);field(g,w,h,pts,t);}

/* ---------- going round ---------- */
function redraw(){page.redraw?.();paint();}
function go(){
  let[,name,arg]=location.hash.split('/');name=name==='wallet-sec'?'wallet':name;if(!P[name])name='home';
  if($('#dlg').open)$('#dlg').close();
  page=P[name](arg);document.title=`${page.title} | Skolzy`;document.body.dataset.page=name;
  $('#main').innerHTML=page.html;page.start?.();
  $$('.links a,.tabs a').forEach(a=>a.hash==='#/'+name?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  scrollTo(0,0);paint();frame();
  if(go.been)$('#main').focus({preventScroll:true});go.been=true;
}
addEventListener('hashchange',go);
let rz;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{page.size?.();frame();lesson.draw?.();},60);});
document.addEventListener('visibilitychange',()=>{last=performance.now();});
still.addEventListener('change',frame);
function dress(){
  const n=document.documentElement.dataset.theme==='night',t=$('#themeBtn'),p=$('#pauseBtn');
  t.innerHTML=use(n?'sun':'moon');t.setAttribute('aria-label',n?'Switch to the light look':'Switch to the dark look');t.title=n?'Light':'Dark';
  p.innerHTML=use(paused?'play':'pause');p.setAttribute('aria-label',paused?'Let prices move':'Pause the prices');p.title=paused?'Let prices move':'Pause the prices';
  $('meta[name=theme-color]').content=css('--bg');
}
$('#themeBtn').onclick=()=>{const n=document.documentElement.dataset.theme==='night'?'day':'night';document.documentElement.dataset.theme=n;S.theme=n;save();dress();page.theme?.();page.size?.();lesson.draw?.();frame();};
$('#pauseBtn').onclick=()=>{paused=!paused;last=performance.now();dress();frame();say(paused?'Prices are paused':'Prices are moving again');};
$('main').addEventListener('click',e=>{const r=e.target.closest('[role=radio]');if(r)r.click?.();});
history.scrollRestoration='manual';
dress();go();
document.fonts?.ready.then(()=>{page.size?.();lesson.draw?.();frame();});
