/* Made by summitbrook/app/ull.py, don't edit. ULL Live's engine, line for line; only names and penalties are left out. */
const ULL = (() => {
const ET='America/New_York';let teams=[],games=[],tm={},stats={},statsAt=-1;
const sheet=()=>({pens:[],by:new Proxy({},{get:()=>({who:0})})}),surname=()=>'',penNote=()=>'',boxAt=()=>null,NONE=null;
const PTS={REG:[6,1],OT:[5,3],SO:[4,2]};
const conf=c=>teams.filter(t=>t.conf===c);
const fmt=(z,o)=>{const x=new Intl.DateTimeFormat('en-US',{timeZone:z,...o});return g=>x.format(new Date(g.start))};
const keyFmt=new Intl.DateTimeFormat('en-CA',{timeZone:ET,year:'numeric',month:'2-digit',day:'2-digit'}),dayKey=t=>keyFmt.format(new Date(t));
const dec=g=>PTS[g.dec]?g.dec:'REG';
const rng=t=>{let h=2166136261;for(const c of t)h=Math.imul(h^c.charCodeAt(0),16777619);return()=>{h=h+0x6D2B79F5|0;let x=Math.imul(h^h>>>15,1|h);x=x+Math.imul(x^x>>>7,61|x)^x;return((x^x>>>14)>>>0)/4294967296}};
const DROP=480,PER=1200,BREAKS=[600,900,600],WHY=['Whistle','Whistle','Ball out of play','Ball out of play','Timeout'];
const flows=new Map(),scored=g=>g.as!=null&&g.hs!=null;
const flow=g=>{const key=[g.away,g.home,g.start,g.as,g.hs,g.dec,g.sa,g.sh].join();if(flows.has(key))return flows.get(key);
 const R=rng(`${g.away}|${g.home}|${dayKey(g.start)}`),d=dec(g),fin=[+g.as,+g.hs],W=fin[0]>fin[1]?0:1,low=Math.min(...fin);
 const reg=d==='REG'?fin:[low,low],shots=[g.sa,g.sh].map((v,i)=>Math.max(v??150,fin[i]));
 /* how long overtime lasts, and the shots in it */
 const otLen=d==='OT'?15+Math.floor(Math.min(R(),R())*280):d==='SO'?300:0,ot=shots.map((v,i)=>Math.min(v-reg[i],Math.max(d==='OT'&&i===W?1:0,Math.round(v*otLen/(4*PER)))));
 const n=shots.map((v,i)=>v-ot[i]),N=n[0]+n[1];
 /* momentum: each stretch of play leans one way, and each team runs hot or cold */
 const LEAN=[.45,.6,.8,1,1.25,1.65,2.2],HEAT=[.35,.55,.8,1,1.4,2,2.8],pick=a=>a[Math.floor(R()*a.length)];
 const slots=[];while(slots.length<N){const w=pick(LEAN),hot=[pick(HEAT),pick(HEAT)];for(let k=8+Math.floor(R()*18);k--&&slots.length<N;)slots.push({w,hot,u:R(),v:R(),r:R(),side:1,goal:false,i:slots.length})}
 const least=(a,k,f)=>[...a].sort((x,y)=>f(x)-f(y)||x.i-y.i).slice(0,k);
 for(const x of least(slots,n[0],x=>x.u/x.w))x.side=0;
 for(const q of [0,1])for(const x of least(slots.filter(x=>x.side===q),reg[q],x=>x.v/x.hot[q]))x.goal=true;
 /* game-clock seconds since the opening faceoff; a goal needs a new faceoff before the next shot */
 const base=x=>x&&x.goal?8:3;let fixed=0,loose=0;slots.forEach((x,i)=>{fixed+=base(slots[i-1]);loose+=x.r*x.r});
 const k=Math.max(0,4*PER-8-fixed)/(loose||1),ev=[];let t=0;
 slots.forEach((x,i)=>{t+=base(slots[i-1])+x.r*x.r*k;let c=Math.min(4*PER-1,Math.floor(t));if(c%PER<5)c+=5-c%PER;ev.push({t:c,side:x.side,goal:x.goal})});
 /* the clock runs, and stops for goals, whistles, timeouts and TV */
 const run=(p,len,real,from)=>{const goals=ev.filter(e=>e.goal&&e.t>p*PER&&e.t<p*PER+len).map(e=>({c:e.t-p*PER,w:.7+R()*.6,why:'goal',side:e.side})),st=[...goals],near=c=>st.some(x=>Math.abs(x.c-c)<4);
  const add=(m,f)=>{while(m-->0){const x=f();if(x.c>8&&x.c<len-8&&!near(x.c))st.push(x)}};
  if(len===PER)add(2,()=>({c:Math.floor(len*(R()*.4+(st.some(x=>x.why==='TV timeout')?.55:.12))),w:4+R()*2,why:'TV timeout'}));
  add(len===PER?9+Math.floor(R()*5):Math.floor(len/60),()=>({c:Math.floor(R()*len),w:.6+R()*1.2,why:pick(WHY)}));
  st.sort((a,b)=>a.c-b.c);const sum=st.reduce((a,x)=>a+x.w,0),each=real?(real-len)/sum:20;
  let off=0;for(const x of st){x.at=from+x.c+off;x.dur=x.w*each;off+=x.dur}return{p,len,from,to:from+len+off,st}};
 const segs=[];let at=DROP;
 for(let p=0;p<4;p++){const s=run(p,PER,2055+Math.floor((R()-.5)*180),at);segs.push(s);at=s.to;if(p<3){segs.push({brk:p,from:at,to:at+BREAKS[p]});at+=BREAKS[p]}}
 let so=[];
 if(d!=='REG'){segs.push({brk:3,from:at,to:at+180});at+=180;
  const o=[];ot.forEach((v,q)=>{for(let j=0;j<v-(d==='OT'&&q===W?1:0);j++)o.push({t:4*PER+6+Math.floor(R()*Math.max(1,otLen-8)),side:q,goal:false})});if(d==='OT')o.push({t:4*PER+otLen,side:W,goal:true});
  o.sort((a,b)=>a.t-b.t||a.goal-b.goal);ev.push(...o);const s=run(4,otLen,0,at);segs.push(s);at=s.to;
  if(d==='SO'){segs.push({brk:4,from:at,to:at+180});at+=180;
   for(let tries=0;;tries++){const a=[],c=[0,0];let win=-1;for(let r=0;win<0&&r<12;r++)for(const q of [0,1]){const hit=R()<.38;a.push({side:q,hit});c[q]+=hit;const left=[q?2-r:3-r-1,2-r].map(v=>Math.max(0,v));if(r<3){if(c[0]>c[1]+left[1])win=0;else if(c[1]>c[0]+left[0])win=1}else if(q&&c[0]!==c[1])win=c[0]>c[1]?0:1;if(win>=0)break}if(win===W||tries>400){so=a;break}}
   const from=at;for(const x of so){at+=24+Math.floor(R()*10);x.at=at}segs.push({so:1,from,to:at})}}
 const out={ev,segs,so,end:at,t0:Date.parse(g.start)};flows.set(key,out);return out};
const faceoff=g=>Date.parse(g.start)+DROP*1000,LONG=5*36e5;
const over=g=>{const t=Date.now()-Date.parse(g.start);return t>=0&&(t>=LONG||t>=flow(g).end*1000)};
const live=g=>scored(g)&&Date.now()>=faceoff(g)&&!over(g);
const nick=t=>t.name.replace(/^((?:Las|San|New) \w+|\w+) /,'');
const NTH=['1st','2nd','3rd','4th','OT'],mmss=s=>`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
const ENDOF=['1st intermission','Halftime','3rd intermission','End of 4th','End of OT'],NEXT=['2nd period','3rd period','4th period','Overtime','Shootout'];
const now=g=>{const F=flow(g),e=(Date.now()-F.t0)/1000,s=F.segs.find(x=>e<x.to)||F.segs[F.segs.length-1],who=q=>nick(tm[q?g.home:g.away]);
 let T,per='',clk='',note='',stop=true;
 if(s.brk!=null){T=(s.brk+1)*PER;if(s.brk===4)T=4*PER+300;per=ENDOF[s.brk];clk=mmss(Math.max(0,Math.ceil(s.to-e)));note=`${NEXT[s.brk]} next`}
 else if(s.so){T=4*PER+300;const a=F.so.filter(x=>x.at<=e),c=[0,1].map(q=>a.filter(x=>x.side===q&&x.hit).length);per='Shootout';clk=`${c[0]}-${c[1]}`;const l=a[a.length-1];note=`Round ${Math.floor(a.length/2)+1}. `+(l?`${who(l.side)} ${l.hit?'scored':'stopped'}`:'3 shooters each')}
 else{let c=e-s.from,h=null;for(const x of s.st){if(e<x.at)break;if(e<x.at+x.dur){c=x.c;h=x;break}c-=x.dur}
  c=Math.max(0,Math.min(s.len,Math.floor(c+1e-6)));T=s.p*PER+c;stop=!!h;per=NTH[s.p];clk=mmss((s.p===4?300:PER)-c);if(h&&h.why!=='goal'){note=h.why;const a=h.why==='Whistle'?sheet(g).pens.filter(p=>p.t===T):[];if(a.length)note=penNote(g,a)}}
 const o={as:0,hs:0,sa:0,sh:0};let last=null;for(const x of F.ev)if(x.t<=T){o[x.side?'sh':'sa']++;if(x.goal){o[x.side?'hs':'as']++;last=x}}
 if(!note&&last){const p=Math.min(4,Math.floor((last.t-1)/PER));note=`${stop?'Goal':'Last goal'}, ${who(last.side)}: ${surname(g,last.side,sheet(g).by[F.ev.indexOf(last)].who)}, ${mmss((p===4?300:PER)-(last.t-p*PER))} ${NTH[p]}`}
 const pw=s.so||s.brk===4?NONE:boxAt(g,T);return{...o,per,clk,note:note||'Faceoff',stop,T,pw}};
const done=g=>scored(g)&&over(g);
const REC=['RW','RL','OTW','SOW','OTL','SOL'],RECSAY='Records read RW-RL-OTW-SOW-OTL-SOL: regulation wins and losses, overtime and shootout wins, then overtime and shootout losses.';
const stat=id=>{const n=games.filter(done).length;if(n!==statsAt){statsAt=n;stats=Object.fromEntries(teams.map(t=>[t.id,{t,gp:0,pts:0,diff:0,RW:0,RL:0,OTW:0,SOW:0,OTL:0,SOL:0,last:'',run:0}]));
 for(const g of byStart(games))if(done(g)&&!g.po)for(const [me,us,them] of [[g.home,g.hs,g.as],[g.away,g.as,g.hs]]){const x=stats[me],won=us>them,d=dec(g);x.gp++;x.diff+=us-them;x[(d==='REG'?'R':d)+(won?'W':'L')]++;x.pts+=PTS[d][won?0:1];const l=won?'W':d==='REG'?'L':'OT';x.run=l===x.last?x.run+1:1;x.last=l}}return stats[id]};
const recOf=id=>{const x=stat(id);return REC.map(k=>x[k]).join('-')};
const wins=x=>x.RW+x.OTW+x.SOW,losses=x=>x.RL+x.OTL+x.SOL;
const extra=(x,grp)=>{const id=x.t.id,o=[0,0,0,0,0,0];for(const g of games)if(done(g)&&!g.po&&(g.home===id||g.away===id)){const h=g.home===id,op=h?g.away:g.home,us=h?g.hs:g.as,th=h?g.as:g.hs,p=PTS[dec(g)][us>th?0:1],df=us-th;if(grp.has(op)){o[0]+=p;o[2]+=df}if(tm[op].conf===x.t.conf){o[1]+=p;o[3]+=df}o[4]+=df;o[5]+=us}return o};
const ranked=ts=>{stat(teams[0].id);const k=x=>[x.pts,-x.gp,x.RW,x.OTW,wins(x)],cmp=(p,q)=>{for(let i=0;i<p.length;i++)if(p[i]!==q[i])return q[i]-p[i];return 0},a=ts.map(t=>stats[t.id]).sort((p,q)=>cmp(k(p),k(q))||p.t.name.localeCompare(q.t.name)),out=[];
 for(let i=0,j;i<a.length;i=j){for(j=i+1;j<a.length&&!cmp(k(a[i]),k(a[j]));)j++;const r=a.slice(i,j);if(r.length>1&&r[0].gp){const grp=new Set(r.map(x=>x.t.id)),e=new Map(r.map(x=>[x,extra(x,grp)]));r.sort((p,q)=>cmp(e.get(p),e.get(q))||p.t.name.localeCompare(q.t.name))}out.push(...r)}return out};
const standing=c=>ranked(conf(c));
const nth=n=>n+(['th','st','nd','rd'][n%100>10&&n%100<14?0:n%10]||'th');
const placeOf=id=>{const x=stat(id),r=standing(x.t.conf),n=r.findIndex(y=>y.pts===x.pts)+1;return (r.filter(y=>y.pts===x.pts).length>1?'Tied for ':'')+nth(n)};
const ABBR={'summitbrook-tempest':'SUM','colorado-mastodons':'COL','calgary-rigdrillers':'CGY','las-vegas-dune-jackals':'LV','san-diego-walruses':'SD','saskatchewan-dash':'SAS','vancouver-gladiators':'VAN','edmonton-rush':'EDM','san-jose-stealth':'SJ','portland-lumberjax':'POR','buffalo-marauders':'BUF','georgia-hive':'GA','halifax-stormrocs':'HFX','oshawa-infernowargs':'OSH','rochester-shadowfalcons':'ROC','toronto-bedrock':'TOR','ottawa-black-bears':'OTT','montreal-express':'MTL','philadelphia-wings':'PHI','new-york-riptide':'NY'};
const byStart=a=>[...a].sort((x,y)=>Date.parse(x.start)-Date.parse(y.start));
return {LOGO: "logos/tempest.png", ABBR, REC, flow, now, live, done, dec, nick, nth, stat, recOf, wins, ranked, standing, placeOf, byStart, dayKey,
  get teams() { return teams; }, get games() { return games; }, team: id => tm[id],
  set(t, g) { teams = t; games = g; tm = Object.fromEntries(t.map(x => [x.id, x])); statsAt = -1; flows.clear(); }};
})();
