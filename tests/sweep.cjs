// What must always be true of what the card works out and draws, whatever the time, the window, the
// values: thousands of cases drawn at random (always the same ones: a seed), not a few examples —
// a curve's points, its silences, its statistics, the bars', the timelines' and the arrows' against
// a reference worked out apart; then every kind of graph with every fill and color, on its pixels
const { openCard } = require('./lib.cjs');

module.exports = async function()
{
    let passed = 0, failed = 0;
    const card = graphs => ({ type: 'custom:history-explorer-card', defaultTimeRange: '24h', lineMode: 'smart', statistics: { enabled: false }, graphs });
    const verdict = r => { const { bad, ex, cnt } = JSON.parse(r); return Object.keys(cnt).length && !Object.keys(bad).length ? true : JSON.stringify({ bad, ex }).slice(0, 1500); };
    const run = async (name, graphs, timezone, js) => {
        const t = await openCard(card(graphs), { mock: { series: true }, height: 900, timezone });
        await t.step(name, async () => verdict(await t.E(js)));
        const r = await t.close(); passed += r.passed; failed += r.failed;
    };
    const POWER = { type: 'line', entities: [{ entity: 'sensor.power' }] };

    await run('smart mode, silences at random, any window at any time: each one its dashed plateau, whole, at the last value; the points in order, no extreme lost', [POWER], 'UTC',
        `(()=>{ const I=el.instance, g=I.graphs[0], e=g.entities[0]; let sd=1*7919; const R=()=>{ sd=(sd*1103515245+12345)%2147483648; return sd/2147483648; };
 const H=36e5, T0=Date.UTC(2026,11,25), bad={}, ex={}; let cnt=0; const fail=(k,x)=>{ bad[k]=(bad[k]||0)+1; (ex[k]??=[]).length<2&&ex[k].push(x); };
 for(let n=0;n<400;n++){
  const step=[10e3,60e3,5*60e3,H][Math.floor(R()*4)], days=[0.25,1,7,30,180][Math.floor(R()*5)], cols=[100,300,925][Math.floor(R()*3)];
  const range=days*24*H; if(range/step>60000) continue;
  const now=T0+Math.floor(R()*24*H), start=now-range, w={start,end:now,until:now,column:range/cols}, W=range/cols;
  // series, silences
  let x=start-40*step-R()*step; const raw=[], sil=[]; let next=60+Math.floor(R()*200), i=0;
  while(x<now){ const y=Math.round((100+50*Math.sin(i/9)+R()*20)*10)/10; raw.push({t:Math.round(x),y}); i++; let d=step*(0.9+0.2*R()); if(i>=next){ d=Math.max(12*step, step*(12+R()*200), R()<0.6?W*(3+20*R()):0); next=i+60+Math.floor(R()*300); if(x+d<now) sil.push([raw.length-1]); } x+=d; }
  if(raw.length<80) continue;
  const rows=raw.map(p=>({last_changed:p.t,state:String(p.y)}));
  I.knownHistory=()=>raw.map(p=>({t:p.t,state:String(p.y)}));
  const held=I._heldValues(e,I.internalRows(e,rows,true),now), s=I._lineSamples(e,held,w);
  const id={n,step:step/60e3,days,cols,now:new Date(now).toISOString()};
  const X=p=>+p.x;
  for(let k=1;k<s.length;k++) if(X(s[k])<X(s[k-1])) { fail('order',{...id,k}); break; }
  if(X(s.at(-1))!==now) fail('end',{...id,last:X(s.at(-1))-now});
  for(const p of s) if(p.y===null||p.y===undefined||isNaN(p.y)) { fail('nan',id); break; }
  // extremes kept
  const inW=raw.filter(p=>p.t>=start&&p.t<=now); const lo=Math.min(...s.map(p=>p.columnMin??p.y)), hi=Math.max(...s.map(p=>p.columnMax??p.y));
  if(inW.some(p=>p.y<lo-1e-9||p.y>hi+1e-9)) fail('extremes',id);
  for(const [a] of sil){ const A=raw[a],B=raw[a+1]; if(A.t<start+W||B.t>now-2*W) continue; const len=B.t-A.t; if(len<3*W+2*step) continue;
    cnt++; const pe=s.filter(p=>p.hecPlateauEnd&&p.hecVirtual&&X(p)>A.t&&X(p)<=B.t); if(pe.length!==1) { fail('plateau',{...id,ends:pe.length,colsLong:+(len/W).toFixed(1),steps:+(len/step).toFixed(1),phase:+((B.t%W)/W).toFixed(3)}); continue; }
    const k=s.indexOf(pe[0]); if(s[k+1]?.hecPlateauEnd!=='dotted') fail('its end not dotted to the next value',id); if(pe[0].y!==A.y||s[k-1].y!==A.y) fail('height',{...id,held:A.y,got:[s[k-1].y,pe[0].y]});
    if(X(s[k-1])>A.t+1.01*W) fail('late start',{...id,by:(X(s[k-1])-A.t)/W});
    if(B.t-X(pe[0])>1.6*step+1.01*W) fail('early end',{...id,by:(B.t-X(pe[0]))/W, st:(B.t-X(pe[0]))/step});
    if(s.some(p=>!p.hecVirtual&&X(p)>A.t+1.01*W&&X(p)<B.t-W-1.6*step)) fail('point in silence',id); }
 }
  return JSON.stringify({ cnt: { silences: cnt }, bad, ex }); })()`);
    await run('a curve crossing the window\'s edges: its nearest points outside, on each side, those a wider window draws there — columns, an hour, a day, half an hour; means, maximums', [POWER], 'Europe/Paris',
        `(()=>{ const I=el.instance, e=I.graphs[0].entities[0]; e.lineMode='curves'; let sd=5*7919; const R=()=>{ sd=(sd*1103515245+12345)%2147483648; return sd/2147483648; }; const pick=l=>l[Math.floor(R()*l.length)];
 const H=36e5, bad={}, ex={}, cnt={};
 for(let n=0;n<300;n++){
  const agg=pick([{},{},{groupBy:'hour'},{groupBy:'date'},{pointsPerHour:2}]), func=pick(['avg','max']), days=agg.groupBy==='date'?10:pick([1,7]), range=days*24*H, column=range/300, step=pick([20e3,60e3,5*60e3]);
  const start=Date.UTC(2026,8,1)+Math.floor(R()*60*24*H), end=start+range, D=range/2, raw=[]; let x=start-D-R()*step;
  while(x<end+D){ raw.push({last_changed:Math.round(x),state:String(R()<0.02?5000:Math.round(100+R()*50))}); x+=step*(0.5+R()); }
  delete e.groupBy; delete e.pointsPerHour; Object.assign(e,agg); if(agg.groupBy||agg.pointsPerHour) e.aggregateFunc=func; else delete e.aggregateFunc;
  const G=I._groupsOf(I.resolveAggregation(e),column);
  // (the rows the card reads for a window: rowsSpan's, one more on each side)
  const drawn=(a,b)=>{ const [A,B]=I._groupsRead(G,a,b), i=raw.findIndex(r=>r.last_changed>=A), j=raw.findIndex(r=>r.last_changed>B), rows=raw.slice(Math.max(0,i-1),j<0?undefined:j+1); return I._lineSamples(e,I._heldValues(e,I.internalRows(e,rows,true),b),{start:a,end:b,until:b,column}); };
  const s=drawn(start,end), wide=drawn(start-D*0.8,end+D*0.8), near=l=>[l.filter(p=>+p.x<start).pop(), l.find(p=>+p.x>end)];
  const [L,Q]=near(s), [l,_q]=near(wide), q=Q?.columnFrom!=null&&I.resolveAggregation(e).explicit?wide.find(p=>p.columnFrom===Q.columnFrom):_q, name=(agg.groupBy??agg.pointsPerHour??'column')+(e.aggregateFunc??''), same=(p,o)=>!p&&!o||p&&o&&Math.abs(p.y-o.y)<1e-6*Math.max(1,Math.abs(o.y));
  for(const [k,p,o] of [['left',L,l],['right',Q,q]]){ cnt[k+name]=(cnt[k+name]||0)+1; if(!same(p,o)){ bad[k+name]=(bad[k+name]||0)+1; (ex[k+name]??=[]).length<2&&ex[k+name].push({n,step,got:p&&[p.x,p.y],want:o&&[o.x,o.y]}); } }
 }
  return JSON.stringify({ cnt, bad, ex }); })()`);
    for( const [k, tz] of ['Europe/Paris', 'America/New_York', 'Asia/Kolkata'].entries() )
        await run(`${tz}: every interval holds its times, the nights the clocks change too; bars, meters, columns, timelines, arrows: as a reference worked out apart`,
            [POWER, { type: 'bar', entities: [{ entity: 'sensor.power', type: 'bar' }] }, { type: 'timeline', entities: [{ entity: 'sensor.clim_mode' }] }, { type: 'arrowline', entities: [{ entity: 'sensor.wind' }] }], tz,
            `(()=>{ const I=el.instance; let sd=${k + 1}*104729; const R=()=>{ sd=(sd*1103515245+12345)%2147483648; return sd/2147483648; }; const pick=l=>l[Math.floor(R()*l.length)];
 const H=36e5, bad={}, ex={}, cnt={}; const ok=(k,c,x)=>{ cnt[k]=(cnt[k]||0)+1; if(!c){ bad[k]=(bad[k]||0)+1; (ex[k]??=[]).length<2&&ex[k].push(x()); } }; const iso=x=>mm(x).format();
 const dst=[Date.UTC(2026,9,25,1),Date.UTC(2026,2,29,1),Date.UTC(2026,10,1,6),Date.UTC(2026,2,8,7),Date.UTC(2026,11,31,23)];
 const T=()=>Math.floor(R()<0.5? pick(dst)+(R()-0.5)*60*H : Date.UTC(2026,0,1)+R()*365*24*H);
 const bars=[0,6,1,2,5,3], Gs=[...bars.map(c=>['bar'+c,I._barGroups({interval:c})]), ...[['date',{groupBy:'date'}],['hour',{groupBy:'hour'}],...[0.25,0.5,1,2,4,12].map(p=>['pph'+p,{pointsPerHour:p}])].map(([n,a])=>[n,I._groupsOf(a,1000)])];
 for(const [n,G] of Gs) for(let k=0;k<1500;k++){ const x=T(), a=G.start(x), b=G.next(a); ok('contract '+n,a<=x&&x<b,()=>({t:iso(x),from:iso(a),to:iso(b)})); if(!/pph0/.test(n)) ok('start of start '+n,G.start(a)===a,()=>({a:iso(a),again:iso(G.start(a))})); if(!/pph0/.test(n)) ok('contiguous '+n,G.start(b)===b,()=>({from:iso(a),to:iso(b),nextStart:iso(G.start(b))})); }
 // (an interval that doesn't hold its time: its groups could never end — nothing worked out with it)
 if(Object.keys(bad).length) return JSON.stringify({ cnt, bad, ex });
 // values against an independent reference
 const eb=I.graphs[1].entities[0], el0=I.graphs[0].entities[0], gb=I.graphs[1];
 const series=(start,end,step,gaps)=>{ const rows=[]; let x=start-R()*3*step+(R()<0.2?R()*(end-start)/3:0), y=100; while(x<end){ if(gaps&&R()<0.03) rows.push({last_changed:Math.round(x),state:'unavailable'}); else { y=R()<0.15?Math.round(R()*20):y+Math.round(R()*10); rows.push({last_changed:Math.round(x),state:String(y)}); } x+=step*(R()<0.05?30:0.2+1.6*R()); } return rows.filter((r,i)=>!i||r.last_changed>rows[i-1].last_changed); };
 // reference: the value in force, piece by piece
 const pieces=(rows,until,gaps)=>{ const out=[]; let cur=null; rows.forEach((r,i)=>{ const v=Number(r.state), n=rows[i+1]?.last_changed??until; if(!isNaN(v)) cur=v; else if(gaps) cur=null; if(cur!==null) out.push({a:r.last_changed,b:n,y:cur,own:!isNaN(v)}); }); return out; };
 const ref=(P,a,b,until)=>{ let s=0,w=0,lo=Infinity,hi=-Infinity; for(const p of P){ const x=Math.max(a,p.a), z=Math.min(b,p.b,until); if(z>x){ s+=p.y*(z-x); w+=z-x; lo=Math.min(lo,p.y); hi=Math.max(hi,p.y); } } return w?{avg:s/w,lo,hi}:null; };
 for(let n=0;n<250;n++){ const gaps=R()<0.5; for( const x of [eb,I.graphs[3].entities[0]] ) x.showUnavailable=gaps; const code=pick(bars), days={0:0.5,6:1,1:2,2:20,5:90,3:300}[code], range=days*24*H, end=T(), start=end-Math.floor(range), step=range/pick([60,300,1500]); const now=R()<0.7?end:end-Math.floor(R()*range*0.3);
  const rows=series(start,Math.min(now,end),step,gaps); if(rows.length<5) continue; const U=Math.min(now,end), w={start,end,until:U,column:1};
  const func=pick(['avg','min','max']); eb.aggregateFunc=func; gb.interval=code; const held=I._heldValues(eb,I.internalRows(eb,rows,true),U); const s=I._barSamples(gb,eb,held.values,w), P=pieces(rows,U,gaps);
  for(const p of s){ const f=ref(P,p.columnFrom,p.columnTo,U); if(!f) continue; const want=func==='avg'?f.avg:func==='min'?f.lo:f.hi; ok('bar '+func,Math.abs(p.y-want)<1e-6*Math.max(1,Math.abs(want)),()=>({n,code,gaps,from:iso(p.columnFrom),to:iso(p.columnTo),got:p.y,want})); }
  delete eb.aggregateFunc; const s2=I._barSamples(gb,eb,held.values,w); const xs=s2.map(p=>p.columnFrom); ok('bars in order',xs.every((x,i)=>!i||x===s2[i-1].columnTo),()=>({n,code,i:xs.findIndex((x,i)=>i&&x!==s2[i-1].columnTo)}));
  // a meter: all its rises, once
  const vals=rows.map(r=>[r.last_changed,Number(r.state)]).filter(v=>!isNaN(v[1])); let want=0; const f0=s2[0]?.columnFrom, f1=s2.at(-1)?.columnTo; vals.forEach(([x,y],i)=>{ if(i&&x>=f0&&x<f1&&y>vals[i-1][1]) want+=y-vals[i-1][1]; }); const got=s2.reduce((a,p)=>a+(p.y||0),0); ok('meter total',Math.abs(got-want)<1e-6*Math.max(1,want),()=>({n,code,gaps,got,want}));
  // a curve
  const cols=pick([100,300,925]); w.column=(end-start)/cols; el0.lineMode='curves'; const c=I._lineSamples(el0,held,w); ok('curve order',c.every((p,i)=>!i||+p.x>=+c[i-1].x),()=>({n}));
  for(const p of c) if(p.columnFrom!=null&&p.y!==null&&!p.hecVirtual){ const f=ref(P,p.columnFrom,p.columnTo,U); if(f) { ok('column mean',Math.abs(p.y-f.avg)<1e-6*Math.max(1,Math.abs(f.avg)),()=>({n,gaps,cols,from:iso(p.columnFrom),to:iso(p.columnTo),got:p.y,want:f.avg})); ok('column extremes',p.columnMin<=f.lo+1e-9&&p.columnMax>=f.hi-1e-9,()=>({n,got:[p.columnMin,p.columnMax],want:[f.lo,f.hi]})); } const m=rows.filter(r=>r.last_changed>=p.columnFrom&&r.last_changed<p.columnTo&&!isNaN(Number(r.state))).map(r=>Number(r.state)); ok('extremes measured in the column',m.includes(p.columnMin)&&m.includes(p.columnMax),()=>({n,from:iso(p.columnFrom),got:[p.columnMin,p.columnMax],m:m.slice(0,6)})); }
  if(gaps){ const nulls=c.filter(p=>p.y===null).length, u=rows.filter((r,i)=>r.state==='unavailable'&&r.last_changed>=start&&!(rows[i-1]?.state==='unavailable')&&i).length; ok('curve gaps',nulls>=u,()=>({n,nulls,u})); }
  // a timeline
  const TR=rows.map(r=>({...r,state:r.state==='unavailable'?r.state:'s'+(Number(r.state)%4)})); const hv=[]; TR.forEach((r,i)=>{ hv.push({t:r.last_changed,end:TR[i+1]?.last_changed??U,y:r.state}); }); const b=I._timelineRows(hv,w);
  const at=x=>{ let y; for(const v of hv) if(v.t<=x) y=v.y; else break; return y; }; ok('timeline joined',b.every((q,i)=>!i||+q[0]===+b[i-1][1]),()=>({n})); for(let k=0;k<20;k++){ const x=start+R()*(U-start), q=b.find(q=>q[0]<=x&&x<q[1]), y=at(x); if(y===undefined) continue; ok('timeline state',!!q&&(q[2]===y||q[2]==='multiple'),()=>({n,x:iso(x),got:q?.[2],want:y})); }
  // arrows: a circular mean by unit vectors
  const g4=I.graphs[3], e4=g4.entities[0]; const AR=rows.map(r=>r.state==='unavailable'?r:({...r,state:String((Number(r.state)*7)%360)})), ha=I._heldValues(e4,I.internalRows(e4,AR,true),U), ar=I._arrowColumns(e4,ha.values,w), PA=pieces(AR,U,gaps);
  for(const q of ar){ let sx=0,sy=0; for(const p of PA){ const x=Math.max(q[4].since,p.a), z=Math.min(q[1],p.b,U); if(z>x){ sx+=(z-x)*Math.cos(p.y*Math.PI/180); sy+=(z-x)*Math.sin(p.y*Math.PI/180); } } if(Math.hypot(sx,sy)<1e-3*(q[1]-q[0])) continue; const wn=(Math.atan2(sy,sx)*180/Math.PI+360)%360, d=Math.abs(((q[2]-wn+540)%360)-180); ok('arrow mean',d<1e-3,()=>({n,got:q[2],want:wn,from:iso(q[0]),to:iso(q[1])})); }
 }
  return JSON.stringify({ cnt, bad, ex }); })()`);
    await run('statistics at random, their runs held and their holes, then the history: the points in order, in their extremes, nothing lost, a run held one plateau', [POWER], 'Europe/Paris',
        `(()=>{ const I=el.instance; let sd=1*15485863%2147483648; const R=()=>{ sd=(sd*1103515245+12345)%2147483648; return sd/2147483648; }; const pick=l=>l[Math.floor(R()*l.length)];
 const H=36e5, bad={}, ex={}, cnt={}; const ok=(k,c,x)=>{ cnt[k]=(cnt[k]||0)+1; if(!c){ bad[k]=(bad[k]||0)+1; (ex[k]??=[]).length<3&&ex[k].push(x()); } };
 const e=I.graphs[0].entities[0], DST=[Date.UTC(2026,9,25,12),Date.UTC(2026,2,29,12)];
 for(let n=0;n<900;n++){ const per=pick([H/12,H,24*H]), days=per===H/12?pick([1,3]):per===H?pick([7,30,90,365]):pick([365,3650]), cols=pick([100,300,925]), range=days*24*H, W=range/cols, end=Math.floor(pick(DST)+(R()-0.5)*20*24*H), start=end-range, now=end, w={start,end,until:now,column:W};
  // statistics up to S (runs held, holes), history after
  const S=Math.floor((end-pick([0,1,3,20])*24*H*R())/per)*per, rows=[], held=[], P=[]; let x=Math.floor(start/per)*per-3*per, y=100;
  while(x<S&&rows.length<20000){ if(R()<0.004){ const L=Math.floor(3+R()*pick([5,60,300])), z=Math.min(S,x+L*per); if(z>x+2*per){ const v=Math.round(y); rows.push({last_changed:x,state:String(v),statistics:{end:z,min:v,mean:v,max:v,period:per,held:true}}); held.push({a:x,b:z,y:v}); P.push([v,v]); x=z; continue; } }
   if(R()<0.004){ x+=per*Math.floor(1+R()*30); continue; } y=100+50*Math.sin(x/per/9)+R()*20; const lo=y-R()*5, hi=y+R()*5; rows.push({last_changed:x,state:String(y),statistics:{end:x+per,min:lo,mean:y,max:hi,period:per}}); P.push([lo,hi]); x+=per; }
  const hist=[]; let u=S+R()*6e5; while(u<now&&hist.length<4000){ const v=100+R()*40; hist.push({last_changed:Math.round(u),state:String(v)}); u+=Math.max(6e4,(now-S)/1500)*(0.5+R())*(R()<0.01?60:1); } rows.push(...hist); if(rows.length<10) continue;
  I.knownHistory=()=>hist.map((r,i)=>({t:r.last_changed,state:r.state,afterGap:i===0}));
  e.lineMode=pick(['smart','curves','stepped']); e.showMinMax=pick([undefined,'all','statistics','history']); const sm=e.lineMode==='smart';
  const hv=I._heldValues(e,I.internalRows(e,rows,true),now), s=I._lineSamples(e,hv,w), id=()=>({n,per:per/H,days,cols,mode:e.lineMode,S:(end-S)/H}), X=p=>+p.x;
  ok('order',s.every((p,i)=>!i||X(p)>=X(s[i-1])),()=>({...id(),i:s.findIndex((p,i)=>i&&X(p)<X(s[i-1])),v:s.slice(Math.max(0,s.findIndex((p,i)=>i&&X(p)<X(s[i-1]))-2)).slice(0,4).map(p=>[(X(p)-start)/W,p.y,p.hecVirtual,p.hecPlateauEnd,p.columnFrom&&(p.columnFrom-start)/W,p.columnTo&&(p.columnTo-start)/W])}));
  ok('numbers',s.every(p=>p.y!==undefined&&!Number.isNaN(p.y)),id);
  ok('mean within extremes',s.every(p=>p.columnMin===undefined||(p.y>=p.columnMin-1e-9&&p.y<=p.columnMax+1e-9)),id);
  ok('band',s.every(p=>p.yMin===undefined||(p.yMin<=p.yMax+1e-9&&p.xMin<=p.xMax)),id);
  const lo=Math.min(...s.map(p=>p.columnMin??p.y)), hi=Math.max(...s.map(p=>p.columnMax??p.y)); const vis=rows.filter(r=>r.last_changed>=start&&r.last_changed<end); ok('nothing lost',vis.every(r=>Number(r.statistics?.min??r.state)>=lo-1e-9&&Number(r.statistics?.max??r.state)<=hi+1e-9),id);
  if(sm) for(const h of held){ if(h.a<start+2*W||h.b>end-2*W||h.b-h.a<4*W+2*per) continue; const pe=s.filter(p=>p.hecPlateauEnd&&p.hecVirtual&&X(p)>h.a&&X(p)<=h.b+W); ok('held run: one plateau',pe.length===1&&pe[0].y===h.y,()=>({...id(),ends:pe.length,y:[h.y,pe[0]?.y],len:(h.b-h.a)/W,phase:(h.b%W)/W})); if(pe.length===1) ok('held run: whole',h.b-X(pe[0])<=1.01*W+per,()=>({...id(),short:(h.b-X(pe[0]))/W})); ok('held run: flat',!s.some(p=>!p.hecVirtual&&X(p)>h.a+1.01*W+per&&X(p)<h.b-1.01*W-per),id); }
 }
  return JSON.stringify({ cnt, bad, ex }); })()`);

    // ── Every kind of graph, every fill, every color: what is painted ──
    const FILLS={ none:false, fade:'fade', light:'light', solid:'solid', own:'#00800080', thr:{0:'light',400:'solid'}, thrf:{0:'fade',400:false}, ent:{entity:'sensor.power',0:'solid',400:'fade'} };
const COLORS={ fixed:'#0000ff', trans:'#0000ff80', hard:{0:'#0000ff',400:'#ff0000'}, smooth:{0:'#0000ff',800:'#ff0000'}, ent:{entity:'sensor.power2',0:'#0000ff',300:'#ff0000'} };
const KINDS=[['line','curves'],['line','lines'],['line','stepped'],['line','smart'],['bar'],['arrowline'],['timeline']];
const all=[]; for(const [type,mode] of KINDS) for(const f in FILLS) for(const c in COLORS) for(const agg of type==='line'?[0,1]:[0]) { if(agg&&(mode!=='curves')) continue; all.push({type,mode,f,c,agg}); }

    const parts = 6, results = await Promise.all(Array.from({ length: 3 }, (_, w) => ( async () => {
        const mine = all.filter((x, i) => i % parts === w * 2 || i % parts === w * 2 + 1), out = []; let bad = 0, n = 0;
        for(let k=0;k<mine.length;k+=20){ const L=mine.slice(k,k+20);
 const graphs=L.map(x=>({type:x.type,options:{showTimeLabels:false,showGrid:false,labelsLeft:false,legendVisible:false,...(x.type==='bar'?{interval:'hourly'}:{})},entities:[{entity:x.type==='arrowline'?'sensor.wind':'sensor.power',type:x.type,...(x.mode?{lineMode:x.mode}:{}),color:COLORS[x.c],...(x.c==='smooth'?{colorTransition:'smooth'}:{}),fill:FILLS[x.f],...(x.type==='bar'?{aggregateFunc:'avg'}:{}),...(x.agg?{groupBy:'hour'}:{})}]}));
 const t=await openCard({type:'custom:history-explorer-card',defaultTimeRange:'24h',statistics:{enabled:false},labelsVisible:false,graphs},{mock:{series:true},height:9000}); await t.wait(1200);
 const r=await t.E(`(()=>{ const I=el.instance; return I.graphs.map(g=>{ const c=g.chart,A=c.chartArea,r=c.canvas.width/c.width,ds=c.data.datasets[0],m=c.getDatasetMeta(0),cx=c.canvas.getContext('2d'); const px=(x,y)=>[...cx.getImageData(Math.round(x*r),Math.round(y*r),1,1).data]; const res=[];
  if(g.type==='line'||g.type==='bar'){ const pts=m.data.map((p,i)=>({x:p._view.x,y:p._view.y,v:ds.data[i].y,t:+ds.data[i].x,k:p._view.skip,vv:ds.data[i].hecVirtual})).filter(p=>!p.k&&!p.vv&&p.x>A.left+15&&p.x<A.right-15&&p.v!=null); for(const p of [pts.reduce((a,b)=>b.v>a.v?b:a), /* (where the curve goes up, its pixels taken before the next point: going down, steep, its own line is under the point; a step's is at it) */ pts.filter((p,i)=>p.v<395&&p.v>300&&pts[i+1]?.v>p.v)[0]]) if(p) res.push({v:p.v,/* (another entity's value: at the point's time, not the mean shown) */ at:valueAt('sensor.power',Math.floor(p.t/6e5)*600),h:[(A.bottom-p.y-10)/(A.bottom-A.top),(12)/(A.bottom-A.top)],px:[px(p.x+3,p.y+10),px(p.x+3,A.bottom-12)],room:A.bottom-p.y}); }
  else if(g.type==='timeline'){ const b=m.data.map(e=>e._view).filter(v=>v.width>6); const v=b[Math.floor(b.length/2)]; if(v) res.push({v:Number(v.text)||0,txt:v.text,px:[px(v.x+3,v.y+4),px(v.x+3,v.y+v.height-3)]}); }
  else { const y0=m.data[0]?._view?.y??(A.top+A.bottom)/2; /* (the band between two arrows, which move with the time: the column the least painted) */ const col=x=>{ const ys=[]; for(let y=Math.ceil(A.top);y<A.bottom;y++) ys.push(px(x,y)); return ys.filter(p=>p[3]>0); }, sum=l=>l.reduce((a,p)=>a+p[3],0); const f=Array.from({length:40},(_,k)=>col(A.left+1+k)).reduce((a,b)=>sum(b)<sum(a)?b:a); res.push({n:f.length,px:[f[0]??[0,0,0,0],f.at(-2)??[0,0,0,0]]}); }
  return res; }); })()`);
 const errs=t.errors.slice(); await t.close(); if(errs.length) out.push('PAGE ERRORS '+errs.join('|').slice(0,300));
 L.forEach((x,i)=>{ for(const q of r[i]??[]){ n++; let f=x.f, v=q.v; if(f==='thr') f=v>=400?'solid':'light'; if(f==='thrf') f=v>=400?'none':'fade'; if(f==='ent') f=q.at>=400?'fade':'solid';
  const [a,b]=q.px.map(p=>p[3]), rgb=q.px[0].slice(0,3), line=x.type==='line'||x.type==='bar'; let ok=true, want='';
  if(x.type==='arrowline'){ if(/thr|ent/.test(x.f)) return; ok= f==='none'?a===0: f==='light'?Math.abs(a-26)<5: f==='solid'?Math.abs(a-51)<5: f==='own'?Math.abs(a-128)<6: f==='fade'?Math.abs(a-102)<8&&b<10:true; want=f; }
  else if(x.type==='timeline'){ if(/thr|ent/.test(x.f)) return; if(f==='own') f='solid'; ok= f==='none'?a===0: f==='light'?Math.abs(a-38)<8: f==='solid'?a>250: a>b+60; want=f; }
  else { if(q.room<40) return; const w=f==='none'?[0,0]:f==='light'?[38,38]:f==='solid'?(x.c==='trans'?[128,128]:[255,255]):f==='own'?[128,128]:[102*q.h[0],102*q.h[1]]; ok=Math.abs(a-w[0])<=8&&Math.abs(b-w[1])<=8; want=f+' '+w.map(Math.round);
   if(ok&&f!=='none'&&a>20){ const red=x.c==='fixed'||x.c==='trans'?0:x.c==='hard'?(v>=400?1:0):null; const wc= x.f==='own'&&(x.c==='fixed'||x.c==='trans')?[0,128,0]:red===null?null:red?[255,0,0]:[0,0,255]; if(wc&&rgb.some((z,j)=>Math.abs(z-wc[j])>14)) { ok=false; want+=' color '+wc; } } }
  if(!ok){ bad++; out.push([x.type,x.mode??'',x.agg?'grouped':'',"fill="+x.f,"color="+x.c,'v='+Math.round(v),'got',JSON.stringify(q.px),'want',want].join(' ')); } } if(!(r[i]??[]).length) out.push('NOTHING '+JSON.stringify(x)); });
}

        return { n, bad, out };
    } )()));
    const faults = results.flatMap(r => r.out), checked = results.reduce((a, r) => a + r.n, 0), ok = checked > 400 && !faults.length;
    if( ok ) passed++; else failed++;
    console.log(`  ${ok ? '✓' : '✗'} every kind of graph, every fill, every way to give the color: its pixels under a high and a low point (${checked} checked)${ok ? '' : '  -> ' + faults.slice(0, 12).join(' | ')}`);

    return { passed, failed };
};
