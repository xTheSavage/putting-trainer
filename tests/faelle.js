// Testfälle. basis prüft die Schlagerkennung und läuft vor jedem Fall, außer bei neuer Spieler.
const sim = require('./sim');
const basis = async s => {
 const {p,ok,ev,sl,st,map,grip,hand}=s;
 await ev(()=>{window.tones=[];const o=tone;tone=(...a)=>{tones.push([a[0],performance.now()]);o(...a)}});
 await p.click('#bStart');await sl(300);await ev(()=>{cfg.slope=0;save();newGame()});await p.click('#bMenu');await p.click('#tabTest');await p.click(hand==1?'#handR':'#handL');
 const go=async()=>{await ev(()=>{sim.f=null});await p.click('#bTest');await st('bereit');await sl(200)};
 const tag=[map,grip,hand].join('/');
 if(map=='zxy'){await ev(()=>{sim.t0=performance.now();sim.f=t=>[40*Math.sin(3*t),30*Math.sin(2*t)]});await sl(3000);await ev(()=>{sim.f=null});await sl(200)}
 for(const [A,V,F] of [[10,35,0],[20,80,4],[25,100,-5]]){await go();const n=await ev(()=>swings.length);await ev(a=>swing(...a),[A,V,F]);await sl(3200);
  const h=await ev(n=>swings.length==n+1&&swings[0],n);ok(h&&Math.abs(h.speed/V-1)<.1&&Math.abs(h.face-F)<1&&Math.abs(h.back-A)<2,tag+` soll ${A}/${V}/${F} ist ${h&&[h.back,h.speed,h.face].map(x=>x.toFixed(1))}`);}
 ok(await ev(m=>axis.name==m&&axis.sure,map),tag+' Achsen');ok(await ev(()=>det.state=='aus'),'nach Schlag aus');
 await go();await ev(()=>{swing(20,80,0);const f=sim.f;sim.f=t=>{const[a,b]=f(t);return[-a,b]}});await sl(2500);
 ok(await ev(()=>swings.length==3&&det.state=='aus'&&/vom Loch weg/.test($('reject').textContent)),'falsche Richtung');
 s.go=go;
};
const fall = (opt, f) => async url => {
 const s=await sim(url,opt);
 try { if(!opt.neu)await basis(s); if(f)await f(s); } catch(e) { s.ok(false,'Abbruch: '+String(e.message||e).split('\n')[0]); } finally { await s.close(); }
 return s.log;
};
const F = {};

// Startton, Abbrechen, Haltung, Zeitlimit
F.start = fall({}, async ({p,ok,ev,sl,st,go}) => {
  await ev(()=>{sim.f=null;tones.length=0});await p.click('#bTest');const t0=await ev(()=>performance.now());
  await sl(1200);await ev(()=>$('tabGame').click());ok(await p.isHidden('#vGame'),'Touch gesperrt');await st('bereit');
  const T=await ev(()=>tones);ok(T.length==4&&T[3][0]==880&&Math.abs(T[3][1]-t0-3000)<250,'3 s Startton');
  await p.click('#bTest');ok(await ev(()=>det.state=='aus'),'Abbrechen');
  await go();await ev(()=>{sim.t0=performance.now();sim.f=t=>[-15*Math.min(1,t/.6),0]});await sl(2200);ok(await ev(()=>/fehlt/.test($('reject').textContent)),'kein Durchschwung');
  await ev(()=>{sim.f=null;sim.mode='up'});await sl(300);await p.click('#bTest');await sl(4200);ok(await ev(()=>det.state=='ruhe'&&/Display/.test($('status').textContent)),'Display unten: kein Start');
  await ev(()=>{sim.mode='down'});await st('bereit');ok(true,'nach Umdrehen Start');
  await st('aus',16000);ok(await ev(()=>/Kein Schwung/.test($('reject').textContent)),'Zeitlimit');
});

// Kalibrierung, CSV, Runde mit 18 und 3 Löchern, Serienbonus, Speichern
F.runde = fall({ grip: 'geneigt' }, async ({p,ok,ev,sl,st,go}) => {
  await ev(()=>{sim.f=null});await p.click('#bCalLen');ok(Math.abs(await ev(()=>roll({speed:median(swings.map(h=>h.speed)),face:0}).len)-5)<.1,'Kalibrierung');
  await p.click('#bCsv');await sl(200);ok(/rueck_grad/.test(await ev(()=>navigator.clipboard.readText())),'CSV');await p.click('#bReset');
  await ev(()=>{cfg.gain=10;cfg.offset=0});await p.click('#tabGame');
  await p.click('#bPutt');await st('bereit');await sl(200);await ev(()=>{sim.t0=performance.now();sim.f=t=>[30*Math.sin(Math.min(1,t)*1.5),0]});await p.waitForFunction(()=>G.phase=='idle');ok(await ev(()=>G.results.length==0),'Spiel: Fehlversuch zaehlt nicht');await ev(()=>{sim.f=null});await sl(300);
  const D=await ev(()=>G.dist);await p.click('#bPutt');await st('bereit');await sl(200);const V=Math.sqrt((D+.4)/10)*100;await ev(V=>swing(Math.max(8,V/4),V,0),V);await p.waitForFunction(()=>G.phase=='done',null,{timeout:12000});await sl(150);await ev(()=>{sim.f=null});ok(await ev(()=>G.results[0].holed),'Spielputt '+D+' gelocht');
  for(let i=1;i<18;i++){await p.click('#bPutt');await p.click('#bPutt');await ev(i=>gameHit({speed:Math.sqrt((G.dist+(i%3-1)*.6)/10)*100,face:i%4}),i);await ev(()=>{settle()});}
  await p.click('#bPutt');const e=await ev(()=>[G.results.length,G.results.reduce((s,r)=>s+r.pts+r.bonus,0),$('eSum').textContent]);ok(e[0]==18&&e[2].replace(/\D/g,'')==e[1],'Ende '+e);
  ok(await ev(()=>rounds.length==1&&JSON.parse(localStorage.getItem('putt-rounds'))[0].sum==total(G.results)),'Runde gespeichert');await ev(()=>showEnd());ok(await ev(()=>rounds.length==1),'nicht doppelt');
  ok(await ev(()=>[1,2,3,4,5,6,7].map(bonusFor).join()=='0,20,40,60,80,100,100'&&G.results.every((r,i)=>r.bonus==(r.holed?bonusFor(streakOf(G.results.slice(0,i+1))):0))),'Serienbonus');
  await p.click('#eMap [data-tip]>>nth=0');ok(/^Putt 1 /.test(await p.textContent('#eMap .tip')),'Trefferbild-Detail');
  await p.click('#end [data-lv="2"]');ok(await ev(()=>cfg.hole==5.4&&cfg.dirGain==1&&G.results.length==18),'Profi gewaehlt, Ergebnis bleibt');
await p.click('#bNew');ok(await ev(()=>G.results.length==0&&G.phase=='idle'),'Neue Runde');ok(await ev(()=>G.level==2),'neue Runde auf Profi');await p.click('#bCard');ok(/Profi/.test(await p.textContent('#sHist')),'Scorekarte');await p.click('#bClose');
  p.once('dialog',d=>d.dismiss());await ev(()=>{G.results.push({pts:1,bonus:0,dist:1})});await p.click('#bMenu');await p.click('#tabTest');await p.click('#vTest [data-lv="0"]');ok(await ev(()=>cfg.level==2&&G.results.length==1),'Wechsel abgelehnt');p.once('dialog',d=>d.accept());await p.click('#vTest [data-lv="0"]');ok(await ev(()=>cfg.level==0&&cfg.hole==18&&G.results.length==0),'Wechsel bestaetigt');await p.reload();ok(await ev(()=>cfg.level==0&&rounds.length==1),'nach Neuladen erhalten');await p.click('#vStart [data-n="3"]');ok(await ev(()=>G.n==3&&scene.spec==HOLES[0]),'3 Loecher');await p.click('#bStart');await sl(200);
  for(let i=0;i<3;i++){ok(await ev(i=>scene.spec==HOLES[i],i),'Szene '+(i+1));await ev(()=>{G.phase='armed';gameHit({speed:80,face:0});G.roll.d=G.shot.len;settle()});await p.click('#bPutt');}
  ok(await p.isVisible('#end')&&await ev(()=>rounds.length==2&&rounds[1].n==3&&sameKind(0,3).length==1&&sameKind(0,18).length==0&&document.querySelectorAll('#eCard .sc').length==1),'Runde mit 3 Loechern, eigener Bestwert');
});

// Zwei Spieler: Werte getrennt, Reihenfolge, Linkshänder, Bilanz
F.duell = fall({}, async ({p,ok,ev,sl,st,go}) => {
  await ev(()=>{sim.f=null});await p.click('#vTest [data-pl="2"]');await p.click('#vTest [data-n="3"]');
  await p.fill('#vTest [data-name="0"]','Anna');await p.fill('#vTest [data-name="1"]','<b>Ben');await p.click('#vTest [data-hand="1"]');
  ok(await ev(()=>document.querySelector('#vStart [data-name="1"]').value=='<b>Ben'&&players[1].name=='<b>Ben'&&players[1].hand==-1&&players[0].hand==1&&G.pl==2&&G.n==3),'Namen, Hand');
  await p.click('[data-ed="1"]');ok(await ev(()=>cfg.hand==-1&&cfg.offset==0&&swings.length==0),'Werte Spieler 2');await ev(()=>{cfg.gain=10;save();refresh()});
  await p.click('#tabGame');ok(await ev(()=>cur==0&&cfg.hand==1&&cfg.gain==1.45&&cfg.offset==-4.6&&players[1].gain==10),'Werte getrennt');
  const seq=[],D=[];
  for(let k=0;k<6;k++){seq.push(await ev(()=>G.p));D.push(await ev(()=>G.dist));
   if(k==1){ // echter Linkshaender-Schlag: Spiegelung des Rechtshaender-Simulators
    await p.click('#bPutt');await st('bereit');await sl(200);const d=await ev(()=>G.dist);const V=Math.sqrt((d+.4)/10)*100;await ev(V=>{swing(Math.max(8,V/4),V,0);const f=sim.f;sim.f=t=>{const[a,b]=f(t);return[-a,b]}},V);await p.waitForFunction(()=>G.phase=='done',null,{timeout:12000});await ev(()=>{sim.f=null});ok(await ev(()=>G.all[1].length==1&&G.all[1][0].holed),'Linkshaender Spieler 2 locht');
   }else await ev(k=>{G.phase='armed';const g=Math.sqrt((G.dist+(k==0?-1:.3))/cfg.gain)*100;gameHit({speed:g,face:cfg.offset});G.roll.d=G.shot.len;settle()},k);
   if(k==0){ok(/Weiter an <b>Ben/.test(await p.textContent('#bPutt')),'Uebergabe');}
   await p.click('#bPutt');if(k==0)ok(await ev(()=>G.ghost&&G.ghost.along<G.dist&&/<b>Ben ist dran, gleiche/.test($('gStatus').textContent)),'Gegnerball');}
  ok(seq.join('')=='011001'&&D[0]==D[1]&&D[2]==D[3]&&D[4]==D[5],'Reihenfolge '+seq+' '+D);
  ok(await p.isVisible('#eDuel')&&/<b>Ben gewinnt/.test(await p.textContent('#eDuel'))&&/Anna 0 : 1 <b>Ben/.test(await p.textContent('#eDuel')),'Sieger und Bilanz');
  ok(await ev(()=>rounds.length==0&&duels.length==1&&document.querySelectorAll('#end .sc').length==2),'Duell getrennt gespeichert');
  await p.click('#bNew');await p.click('#bCard');ok(/Bilanz/.test(await p.textContent('#sHist')),'Karte');await p.click('#bClose');
  await p.reload();ok(await ev(()=>players[0].name=='Anna'&&cfg.players==2&&cfg.hand==1&&players[1].hand==-1),'Neuladen');await p.click('#vStart [data-pl="1"]');ok(await ev(()=>G.pl==1&&cur==0),'zurueck auf 1 Spieler');
});

// Ballphysik, Gefälle, Zielhilfe
F.gefaelle = fall({}, async ({p,ok,ev,sl,st,go}) => {
  const near=(a,b,e)=>Math.abs(a-b)<e;
  const flat=await ev(()=>[[5,5.5,0],[5,6.5,0],[5,4.5,0],[5,4.9,0],[5,5.2,5],[8,8.3,.5]].map(a=>{const q=evaluate(...a);return[q.holed,q.along,q.lat,q.rest]}));
  ok(flat.map(f=>+f[0]).join('')=='100101'&&near(flat[1][1],6.5,.02)&&near(flat[2][3],.5,.02)&&near(flat[4][2],5.2*Math.sin(5*Math.PI/180),.02),'eben wie bisher '+JSON.stringify(flat.map(f=>f.map(x=>+(+x).toFixed(2)))));
  ok(await ev(()=>{const alt=[G.shot,G.roll];G.shot=evaluate(1,0,0);G.roll={t:0,d:0,drop:0};try{return ballPos().slice(0,2).join()}catch(e){return ''+e}finally{[G.shot,G.roll]=alt}})=='0,0','Putt ohne Tempo');
  const sg=await ev(()=>{const e=(x,y)=>{const q=evaluate(5,5.3,0,{x,y});return[q.lat,q.along]};return[e(.01,0),e(-.01,0),e(0,.01),e(0,-.01)]});
  ok(sg[0][0]<-.1&&near(sg[0][0],-sg[1][0],1e-6)&&sg[2][1]>5.6&&sg[3][1]<5,'Gefaellerichtung '+JSON.stringify(sg.map(f=>f.map(x=>+x.toFixed(2)))));
  const so=await ev(()=>{let bad=0,mx=0,lim=0;for(let l=0;l<3;l++)for(let i=0;i<400;i++){cfg.level=l;G.level=l;G.sl=1;G.dist=Math.round(10+Math.random()*90)/10;newSlope();const d=Math.atan(G.ideal.aim/G.dist)/RAD;if(!evaluate(G.dist,G.ideal.len,d,G.slope).holed)bad++;mx=Math.max(mx,Math.abs(G.ideal.aim));setAim(G.ideal.aim);if(Math.abs(G.aim-G.ideal.aim)>1e-9)lim++}return[bad,mx,lim]});ok(so[0]==0&&so[2]==0,'Ideallinie locht immer, max. Vorhalt m / ausserhalb: '+so);
  await p.click('#vTest [data-lv="1"]').catch(()=>{});await ev(()=>{sim.f=null});await p.click('#vTest [data-sl="1"]');await p.click('#tabGame');await sl(1500);
  await p.click('#aimL');await p.click('#aimL');ok(await ev(()=>G.sl==1&&Math.abs(G.aim-.1)<1e-9),'Pfeile');
  const a0=await ev(()=>G.aim);await p.mouse.move(200,300);await p.mouse.down();await p.mouse.move(240,300);await p.mouse.up();ok(await ev(a=>G.aim<a,a0),'Wischen nach rechts');
  await ev(()=>{cfg.gain=10;cfg.offset=0;G.dist=4;G.slope={x:.012,y:-.008};G.ideal=solve(4,G.slope);setAim(G.ideal.aim);window.V=100*Math.sqrt(G.ideal.len/10)});
  await p.click('#bPutt');await st('bereit');await sl(200);await ev(()=>swing(Math.max(8,V/4),V,0));await p.waitForFunction(()=>G.phase=='done',null,{timeout:12000});ok(await ev(()=>G.shot.holed),'Schlag mit Vorhalt gelocht: '+await p.textContent('#cText'));
  await ev(()=>{sim.f=null});await p.click('#bPutt');ok(await ev(()=>G.aim==0),'Ziel zurueckgesetzt');
});

// 900 zufällige Wellengrüns lochbar, Duell auf Wellen
F.wellen = fall({}, async ({p,ok,ev,sl,st,go}) => {
  await ev(()=>{cfg.slope=2;save();newGame()});
  const w=await ev(()=>{const t0=performance.now();let bad=0,fb=0,lim=0,mx=0,stuck=0,sw=0,gmax=0,err=0,slow=0;for(let l=0;l<3;l++)for(let i=0;i<300;i++){cfg.level=l;cfg.hole=LEVELS[l].hole;G.level=l;G.sl=2;G.dist=Math.round(10+Math.random()*90)/10;const a=performance.now();newSlope();slow=Math.max(slow,performance.now()-a);if(!G.slope.w){fb++;continue}
    const d=Math.atan(G.ideal.aim/G.dist)/RAD,q=evaluate(G.dist,G.ideal.len,d,G.slope);if(!q.holed)bad++;setAim(G.ideal.aim);if(Math.abs(G.aim-G.ideal.aim)>1e-9)lim++;mx=Math.max(mx,Math.abs(G.aim));
    for(const f of[.6,1.5]){const p=simulate(G.dist*f,(Math.random()-.5)*20,G.slope);if(p.length>=2000)stuck++}
    for(const[x,y]of q.path){const g=slopeAt(G.slope,x,y);gmax=Math.max(gmax,Math.hypot(g.x,g.y))}
    const s=[.25,.75].map(f=>slopeAt(G.slope,0,G.dist*f).x);if(s[0]*s[1]<0)sw++;
    const x=.3,y=G.dist*.6,e=1e-4,g=slopeAt({x:0,y:0,w:G.slope.w},x,y);err=Math.max(err,Math.abs(g.x+(Z(x+e,y)-Z(x-e,y))/8/e),Math.abs(g.y+(Z(x,y+e)-Z(x,y-e))/8/e))}
    return{bad,fb,lim,mx,stuck,sw,gmax,err,slow,ms:performance.now()-t0}});
  ok(w.bad==0&&w.lim==0&&w.stuck==0&&w.gmax<=.0501&&w.err<1e-6&&w.fb<9,'900 Wellengruens lochbar, Bild=Physik '+JSON.stringify(w));ok(w.sw>450,'Gefaelle wechselt unterwegs: '+w.sw+'/900');
  await ev(()=>{sim.f=null;setLevel(1)});await p.click('#vTest [data-sl="2"]').catch(()=>{});await p.click('#tabGame');await sl(1500);await ev(()=>newGame());
  await ev(()=>{cfg.gain=10;cfg.offset=0;G.dist=4;newSlope();buildScene();setAim(G.ideal.aim);window.V=100*Math.sqrt(G.ideal.len/10)});
  await p.click('#bPutt');await st('bereit');await sl(200);await ev(()=>swing(Math.max(8,V/4),V,0));await p.waitForFunction(()=>G.phase=='done',null,{timeout:12000});ok(await ev(()=>G.shot.holed),'Schlag ueber Wellen gelocht: '+await p.textContent('#cText'));
  await ev(()=>{sim.f=null;cfg.players=2;newGame();gameHit({speed:20,face:0})});await p.waitForFunction(()=>G.phase=='done',null,{timeout:9000});
  const w1=await ev(()=>JSON.stringify(G.slope.w)+G.dist),t1=await p.textContent('#cText');await p.click('#bPutt');ok(w1==await ev(()=>JSON.stringify(G.slope.w)+G.dist)&&!/ideal/.test(t1),'Duell: gleiche Wellen, Ideal verdeckt: '+t1);
  await ev(()=>gameHit({speed:20,face:0}));await p.waitForFunction(()=>G.phase=='done',null,{timeout:9000});ok(/ideal/.test(await p.textContent('#cText')),'danach aufgeloest');
  const vor=await ev(()=>localStorage.getItem("putt-cfg-2"));await p.reload();const nach=await ev(()=>[cfg.slope,localStorage.length,localStorage.getItem("putt-cfg-2")]);ok(nach[0]==2,"Wellen nach Neuladen"+(nach[0]==2?"":" VOR "+vor+" NACH "+nach));
});

// Andere Achsenbelegung der Sensoren
F.achsen = fall({ map: 'zxy', grip: 'angehoben' });

// Alle Schlüssel von T`…` und T('…') im Quelltext, auch verschachtelte Vorlagen
const schluessel = q => {
 const k=new Set();for(const m of q.matchAll(/(?<![\w$])T\('([^']*)'\)/g))k.add(m[1]);
 for(const m of q.matchAll(/(?<![\w$])T`/g)){let i=m.index+2,s='';while(q[i]!='`'){if(q[i]=='$'&&q[i+1]=='{'){let d=1,j=i+2;for(let b=false;d;j++){if(q[j]=='`')b=!b;if(q[j]=='{')d++;if(q[j]=='}')d--}s+='{}';i=j}else s+=q[i++]}k.add(s)}
 return[...k];
};
// Englisch: Erkennung, Flagge, Speichern, Wörterbuch vollständig, kein deutscher Text auf den Bildschirmen
F.sprache = fall({ neu: true, sprache: 'en-GB' }, async ({p,ok,ev,sl}) => {
 const text=()=>ev(()=>{const a=[];for(const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);w.nextNode();){const n=w.currentNode,e=n.parentElement;if(e.tagName!='SCRIPT'&&e.checkVisibility())a.push(n.data.trim())}document.querySelectorAll('[aria-label]').forEach(e=>{if(!e.dataset.flag&&!e.hasAttribute('data-flag'))a.push(e.getAttribute('aria-label'))});return a.join('\n')});
 const deutsch=async wo=>{const f=(await text()).split('\n').filter(z=>/[äöüÄÖÜß]|\b(der|die|das|und|nicht|dein|Loch|Löcher|Punkte|Schlag|links|rechts|gelocht|Spieler|Runde|zu|nach|Ziel|Karte|Zurück)\b/.test(z));ok(!f.length,'nur Englisch: '+wo+(f.length?' → '+f.join(' | '):''))};
 const q=require('fs').readFileSync(process.env.SPIEL||require('path').join(__dirname,'..','index.html'),'utf8').split('<script>')[1],keys=schluessel(q);
 const tab=await ev(()=>[...DEFS.map(d=>d[1]),REF[1],...LEVELS.flatMap(l=>[l.name,l.text]),...HOLES.map(h=>h.t)]);
 const fehlt=await ev(k=>k.filter(x=>!(x in EN)),[...keys,...tab]);ok(keys.length>100&&!fehlt.length,keys.length+' Texte, ohne Übersetzung: '+fehlt.join(' | '));
 const platz=await ev(()=>Object.entries(EN).filter(([d,e])=>(d.match(/\{\d?\}/g)||[]).length!=(e.match(/\{\d?\}/g)||[]).length).map(x=>x[0]));ok(!platz.length,'Platzhalter vollständig '+platz);
 ok(await ev(()=>lang=='en'&&document.documentElement.lang=='en'&&players[0].name=='Player 1'),'Handy auf Englisch → Spiel Englisch');
 await p.click('#vStart [data-pl="2"]');await deutsch('Start');
 await p.click('#vStart [data-flag]');ok(await ev(()=>lang=='de'&&players[0].name=='Spieler 1'&&/Los geht/.test($('bStart').textContent)&&$('bStart').isConnected),'Flagge → Deutsch');
 await p.reload();ok(await ev(()=>lang=='de'),'Auswahl gespeichert');
 // Flagge Schwarz-Rot-Gold, gezeichnet statt als SVG, und die Seite lehnt einen erzwungenen Dunkelmodus ab
 const gold=await ev(()=>{const x=document.querySelector('#vStart [data-flag] canvas').getContext('2d');return[15,45,75].map(y=>[...x.getImageData(60,y,1,1).data].slice(0,3).join()).join(' ')+' '+getComputedStyle(document.documentElement).colorScheme});ok(/^0,0,0 221,0,0 255,206,0 (light only|only light)$/.test(gold),'Flagge Deutschland '+gold);
 const sm=()=>ev(()=>$('sensorMsg').textContent),sd=await sm();await p.click('#vStart [data-flag]');ok(/Keine Sensordaten/.test(sd)&&/No sensor data/.test(await sm()),'Sensorhinweis wechselt sofort mit');ok(await ev(()=>lang=='en'&&$('bStart').textContent=='Let’s go'),'Flagge → Englisch');
 await p.click('#vStart [data-pl="1"]');await p.click('#vStart [data-n="3"]');await p.click('#vStart [data-sl="2"]');await p.click('#bStart');await sl(300);await deutsch('Kalibrierung');
 await ev(()=>{cal.hits=[1,2,3,4,5].map(i=>({speed:180+i,face:-4}));renderCal()});await deutsch('Kalibrierung fertig');await p.click('#calGo');await deutsch('Putt');
 await ev(()=>gameHit({speed:60,face:0}));await p.waitForFunction(()=>G.phase=='done',null,{timeout:12000});await deutsch('Ergebniskarte');
 // Wechsel mitten in der Runde: Karte wechselt mit, Punkte bleiben
 const vor=await ev(()=>JSON.stringify([total(G.results),G.dist,G.slope]));await ev(()=>{G.phase='done'});await ev(()=>$('tabTest').click());await deutsch('Einstellungen');
 await p.click('#vTest [data-flag]');ok(await ev(()=>/Tempo/.test($('cText').textContent)&&G.phase=='done'),'Karte nach Wechsel deutsch');await p.click('#vTest [data-flag]');await p.click('#tabGame');ok(vor==await ev(()=>JSON.stringify([total(G.results),G.dist,G.slope]))&&/Speed/.test(await p.textContent('#cText')),'Wechsel mitten in der Runde');
 for(const l of [0,1,2])for(const s of [1,2]){await ev(([l,s])=>{cfg.slope=s;setLevel(l);newGame()},[l,s]);await deutsch('Hinweise Stufe '+l+' Grün '+s)}
 await p.click('#bCard');await deutsch('Scorekarte leer');await p.click('#bClose');
 for(let i=0;i<3;i++){await ev(()=>{G.phase='armed';gameHit({speed:90,face:0});settle()});await p.click('#bPutt')}
 await deutsch('Ergebnis');ok(await ev(()=>fmt(1234.5)=='1,234.5'),'Zahlenformat');
 await ev(()=>{cfg.players=2;newGame()});for(let i=0;i<6;i++)await ev(()=>{G.phase='armed';gameHit({speed:90+played(),face:0});settle();finished()?showEnd():nextPutt()});
 await deutsch('Duell');
 await ev(()=>{newGame();lastRun=null;openBoard()});await sl(300);await deutsch('Bestenliste');await ev(()=>{me={key:'a'.repeat(32),name:'Tim',queue:[]};renderJoin();$('bdMsg').textContent=rankText({rank:2,total:9,sum:1200})});await deutsch('Bestenliste dabei');await p.click('#bdClose');
 ok(await ev(()=>{duels=[{names:['Spieler 1','Spieler 2'],sums:[5,3]},{names:['Player 2','Player 1'],sums:[9,3]}];return tally()=='Head to head: Player 1 1 : 1 Player 2'}),'Bilanz über beide Sprachen');
});

// Punkte: länger und schwerer bringt mehr, auch weiter weg gibt es noch welche, Distanzen gleichmäßig gemischt
F.punkte = fall({}, async ({p,ok,ev}) => {
  const w=await ev(()=>[[2,0],[5,0],[10,0],[5,.2],[5,-.2],[5,.9]].map(a=>worthFor(...a)).join());ok(w=='120,150,200,170,170,200','gelocht '+w);
  const m=await ev(()=>[[2,.5],[5,1],[10,.5],[10,2.5],[5,2.75],[5,4]].map(([D,rest])=>ptsFor({rest},D,0)).join());ok(m=='68,76,142,72,0,0','daneben '+m);
  const d=await ev(()=>[3,6,9,18].map(n=>{for(let k=0;k<200;k++){const a=mixDists(n).sort((x,y)=>x-y);if(a.length!=n||a.some((x,i)=>x<1+3*Math.floor(i/(n/3))||x>4+3*Math.floor(i/(n/3))))return n+': '+a}return''}).join(''));ok(!d,'Distanzen gemischt '+d);
  const g=await ev(()=>{const o=[];for(const pl of [1,2]){cfg.players=pl;cfg.holes=6;newGame();while(!finished()){G.phase='armed';gameHit({speed:90,face:0});settle();if(finished())break;nextPutt()}o.push(G.all.slice(0,pl).every(R=>R.length==6&&R.every((r,i)=>r.dist==G.dists[i]&&r.pts%2==0&&r.pts<=r.worth&&r.worth<=250)))}return o.join()});ok(g=='true,true','Runde und Duell '+g);
  // gelochter Putt nennt den Zuschlag, alte Runden bleiben gespeichert, zählen aber nicht als Bestwert
  const c=await ev(()=>{cfg.players=1;cfg.holes=3;cfg.slope=1;setLevel(1);newGame();G.phase='armed';G.dist=5;G.slope={x:.012,y:0};G.ideal=solve(5,G.slope);setAim(G.ideal.aim);gameHit({speed:100*Math.sqrt(G.ideal.len/cfg.gain),face:cfg.offset});settle();return[G.shot.holed,G.shot.pts,hardFor(G.ideal.aim),$('cText').textContent]});ok(c[0]&&c[2]>0&&c[1]==150+c[2]&&c[3].startsWith(c[1]+' Punkte, davon '+c[2]+' für'),'Zuschlag '+c);
  await ev(()=>localStorage.setItem('putt-rounds',JSON.stringify([{t:1,level:1,n:3,slope:1,sum:375,holed:3,rest:0}])));await p.reload();ok(await ev(()=>{cfg.holes=3;cfg.slope=1;setLevel(1);newGame();return rounds.length==1&&!sameKind(1,3).length}),'alte Runden');
});

// Hell und dunkel: Automatik, feste Wahl, und jeder sichtbare Text hebt sich in allen Ansichten genug vom Hintergrund ab
F.dunkel = fall({}, async ({p,ok,ev,sl}) => {
  const an=()=>ev(()=>document.documentElement.hasAttribute('data-dark')+' '+getComputedStyle(document.documentElement).colorScheme);
  await p.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});await sl(150);ok(await an()=='true dark','folgt dem Handy: dunkel');await p.emulateMedia({colorScheme:'light',reducedMotion:'reduce'});await sl(150);ok(/^false (only light|light only)$/.test(await an()),'folgt dem Handy: hell '+await an());
  const schwach=()=>ev(()=>{
    const C=document.createElement('canvas').getContext('2d',{willReadFrequently:true}),rgb=s=>{C.clearRect(0,0,1,1);C.fillStyle=s;C.fillRect(0,0,1,1);const d=C.getImageData(0,0,1,1).data;return[d[0],d[1],d[2],d[3]/255]};
    const lum=c=>c.slice(0,3).map(v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0),o=new Set;
    for(const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);w.nextNode();){const e=w.currentNode.parentElement,t=w.currentNode.data.trim();if(!t||/SCRIPT|STYLE/.test(e.tagName)||!e.checkVisibility({visibilityProperty:true,opacityProperty:true})||e.closest('h1,button:disabled'))continue;
      const f=getComputedStyle(e),svg=e instanceof SVGElement,lay=[];let bild=false;for(let q=e;q;q=q.parentElement){const g=getComputedStyle(q);if(g.backgroundImage!='none'){bild=true;break}const c=rgb(g.backgroundColor);lay.push(c);if(c[3]>.99)break}if(bild)continue;
      let b=[18,53,36];for(const c of lay.reverse())b=b.map((v,i)=>v*(1-c[3])+c[i]*c[3]);const x=lum(rgb(svg?f.fill:f.color)),y=lum(b),k=(Math.max(x,y)+.05)/(Math.min(x,y)+.05),gross=parseFloat(f.fontSize)>=18.6&&f.fontWeight>=700;
      if(k<(gross?3:4.5))o.add(t.slice(0,24)+' '+k.toFixed(1))}
    return[...o].join(' | ')});
  for(const th of ['hell','dunkel']){await ev(t=>{$('sensorMsg').style.display='none';document.querySelector('[data-theme="'+t+'"]').click()},th);const pr=async wo=>{const f=await schwach();ok(!f,th+' '+wo+(f?': '+f:''))};
    await ev(()=>{$('vStart').hidden=false;$('how').open=true;cfg.players=2;setLevel(1)});await pr('Start');
    await ev(()=>{$('vStart').hidden=true;$('vGame').hidden=false;cfg.players=1;cfg.holes=3;cfg.slope=1;setLevel(1);newGame()});await pr('Putt');await ev(()=>$('bMenu').click());await pr('Spielmenü');await ev(()=>$('mGo').click());
    await ev(()=>{G.phase='armed';setAim(G.ideal.aim);gameHit({speed:100*Math.sqrt(G.ideal.len/cfg.gain),face:cfg.offset});settle()});await pr('Ergebniskarte');await ev(()=>$('bCard').click());await pr('Scorekarte');await ev(()=>$('bClose').click());
    await ev(()=>{for(let i=0;i<2;i++){nextPutt();G.phase='armed';gameHit({speed:90,face:0});settle()}showEnd();rounds=[...rounds,...rounds];showEnd()});await pr('Ergebnis');
    await ev(()=>{openBoard();bdSeq++;$('bdMsg').textContent='Platz 1';$('bdErr').textContent='Fehler';$('bdList').innerHTML='<table><tr class="me"><td>1</td><td>Tim</td><td>9</td></tr><tr><td>2</td><td>Ben</td><td>8</td></tr></table>';me.key='x';renderJoin();me.key=''});await pr('Bestenliste');await ev(()=>$('bdClose').click());
    await ev(()=>{cfg.players=2;newGame()});await pr('Duell-Putt');await ev(()=>{while(!finished()){G.phase='armed';gameHit({speed:90+played(),face:0});settle();finished()?showEnd():nextPutt()}});await pr('Duell');
    await ev(()=>{cfg.players=1;newGame();openCal(0)});await pr('Kalibrierung');await ev(()=>{cal.hits=[1,2,3,4,5].map(i=>({speed:180+i,face:-4}));renderCal()});await pr('Kalibrierung fertig');await ev(()=>closeCal());
    await ev(()=>{$('vGame').hidden=false;$('tabTest').click()});await pr('Einstellungen');await ev(()=>$('tabGame').click());await ev(()=>{G.phase='armed';gameHit({speed:90,face:0});settle();goHome()});await pr('Hauptmenü');await ev(()=>{$('app').hidden=false})}
  await p.reload();ok(await an()=='true dark'&&await ev(()=>document.querySelector('[data-theme="dunkel"]').getAttribute('aria-pressed')=='true'),'Wahl gespeichert');
});

// Spielmenü, Neustart, Hauptmenü und Einstellungen von beiden Seiten aus
F.menue = fall({ neu: true }, async ({p,ok,ev,sl}) => {
  const da=s=>p.isVisible(s),schlag=()=>ev(()=>{G.phase='armed';gameHit({speed:90,face:0});settle()}),frage=ja=>new Promise(r=>p.once('dialog',d=>{r(d.message());ja?d.accept():d.dismiss()}));
  await ev(()=>{players[0].cal=players[1].cal=true;cfg.holes=3;setLevel(1,3);newGame()});
  // Einstellungen vom Hauptmenü, noch ohne Sensorfreigabe; der Testschlag holt sie nach
  await p.click('#bSettings');ok(await da('#vTest')&&!await da('#vStart')&&await da('#backHome')&&!await da('#backGame'),'Einstellungen vom Hauptmenü');ok(await ev(()=>!started),'keine Freigabe nötig');
  await p.click('#bTest');ok(await ev(()=>started&&det.state!='aus'),'Testschlag fragt Sensoren');await p.click('#bTest');await p.click('#tabGame');ok(await da('#vStart')&&!await da('#vTest')&&await da('#bStart')&&!await da('#askHint'),'zurück ins Hauptmenü');
  await p.click('#bStart');ok(await da('#vGame')&&!await da('#menu'),'Spiel gestartet');
  await p.click('#bMenu');ok(await da('#menu')&&(await p.locator('#menu button').allTextContents()).join()=='Hauptmenü,Neustart ab Loch 1,Einstellungen + Info,Weiterspielen','Spielmenü');await p.click('#mGo');ok(!await da('#menu'),'weiterspielen');
  await p.click('#bMenu');await p.mouse.click(8,300);ok(!await da('#menu'),'Tipp daneben schließt');
  // Einstellungen und zurück, der Putt bleibt
  await schlag();const vor=await ev(()=>JSON.stringify([G.results.length,total(G.results),G.dist]));await p.click('#bMenu');await p.click('#tabTest');ok(await da('#vTest')&&await da('#backGame')&&!await da('#backHome'),'Einstellungen aus dem Spiel');await p.click('#tabGame');ok(await da('#card')&&vor==await ev(()=>JSON.stringify([G.results.length,total(G.results),G.dist])),'zurück zum Putt');
  // Hauptmenü und Runde fortsetzen
  await p.click('#bMenu');await p.click('#mHome');ok(await da('#bResume')&&await da('#bFresh')&&!await da('#bStart')&&!await da('#vGame'),'Hauptmenü mit laufender Runde');await p.click('#bResume');ok(await da('#card')&&vor==await ev(()=>JSON.stringify([G.results.length,total(G.results),G.dist])),'Runde fortgesetzt');
  // Neustart mit Rückfrage
  await p.click('#bMenu');let f=frage(false);await p.click('#mNew');ok(/verwerfen/.test(await f)&&await ev(()=>G.results.length==1),'Neustart abgelehnt');f=frage(true);await p.click('#mNew');await f;ok(await ev(()=>G.results.length==0&&$('gNo').textContent=='1/3')&&!await da('#menu'),'Neustart ab Loch 1');
  let gefragt=0;const z=d=>{gefragt++;d.accept()};p.on('dialog',z);await p.click('#bMenu');await p.click('#mNew');ok(!gefragt,'ohne Putt keine Rückfrage');p.off('dialog',z);
  await schlag();await p.click('#bMenu');await p.click('#mHome');f=frage(true);await p.click('#bFresh');await f;await sl(100);ok(await ev(()=>G.results.length==0)&&await da('#vGame'),'neue Runde aus dem Hauptmenü');
  // letzter Putt gespielt, Ergebnis noch nicht gesehen: nichts geht verloren
  for(let i=0;i<3;i++){await schlag();if(i<2)await p.click('#bPutt')}await p.click('#bMenu');await p.click('#mHome');await p.click('#bResume');await p.click('#bPutt');ok(await da('#end')&&await ev(()=>rounds.length==1),'Ergebnis nach Umweg gespeichert');
  await p.click('#bHome');ok(await da('#bStart')&&!await da('#bResume'),'vom Ergebnis ins Hauptmenü');await p.click('#bStart');await sl(100);ok(await ev(()=>G.results.length==0)&&await da('#play')&&!await da('#end'),'danach neue Runde');
  // während der Ball rollt, bleibt das Menü zu
  await ev(()=>{G.phase='armed';gameHit({speed:90,face:0});$('bMenu').click()});ok(!await da('#menu'),'beim Rollen kein Menü');
});

// Online-Bestenliste mit dem echten Tabellen-Skript: Regeln, Teilnahme, Nachreichen ohne Netz, Löschen
F.liste = async url => {
 const t=await require('./tabelle')(),K=c=>c.repeat(32),run=(o={})=>({level:1,n:3,slope:1,sum:250,holed:2,rest:.4,...o}),B={level:1,n:3,slope:1};
 const log=await fall({}, async ({p,ok,ev,sl}) => {
  const R=q=>t.ruf({board:B,...q});let a=R({key:K('a'),name:'Anna',runs:[run()]});ok(a.ok&&a.rank==1&&a.total==1&&a.sum==250,'Skript: Eintrag');
  a=R({key:K('a'),name:'Anna',runs:[run({sum:210}),run({sum:270}),run({n:18,sum:900,holed:5})]});ok(a.sum==270&&a.total==1&&t.zeilen().length==3,'nur beste Runde je Liste');
  const vor=t.zeilen().length;R({key:K('b'),name:'Boese',runs:[run({sum:9999}),run({sum:376,holed:3}),run({sum:100,holed:2}),run({n:5}),run({level:7}),run({sum:250.5}),run({sum:'250'}),run({holed:-1}),run({rest:-1}),null]});ok(t.zeilen().length==vor,'unmögliche Werte abgewiesen');
  a=R({key:K('c'),name:'Max',runs:[run({sum:375,holed:3,rest:0})]});ok(a.rank==1&&a.sum==375,'Höchstwert erlaubt');
  a=R({key:K('d'),name:'=HYPERLINK("x")<b>',runs:[run({sum:80,holed:0})]});ok(a.top.some(x=>x[0]=='HYPERLINKxb')&&!JSON.stringify(t.zeilen()).includes('#FORMEL'),'Name ohne Formel und HTML');
  ok(!R({key:K('e'),name:'🙂'}).ok&&!R({key:'kurz',name:'X',runs:[run()]}).ok&&!R({del:true}).ok&&!t.ruf('kaputt').ok,'falsche Anfragen abgewiesen');
  ok(!/[0-9a-f]{24}/.test(JSON.stringify(R({}))),'Spieler-Code bleibt geheim');
  R({key:K('a'),name:'Anna B'});ok(R({}).top.some(x=>x[0]=='Anna B')&&!R({}).top.some(x=>x[0]=='Anna'),'Umbenennen');
  ok(await ev(()=>$('eBoard').hidden&&[...document.querySelectorAll('#vStart [data-board]')].every(b=>b.hidden)),'ohne Adresse ausgeblendet');
  // Jede erreichbare Punktzahl muss halbiert durch die Prüfung des Skripts passen
  const gr=await ev(()=>[3,6,9,18].flatMap(n=>{let b=0;for(let i=1;i<=n;i++)b+=bonusFor(i);const o=[];for(let s=0;s<=220*n+b;s+=2)for(const holed of [0,n>>1,n])o.push(toBoard({level:1,n,slope:1,sum:s,holed,rest:1}));return o}));ok(gr.length>5000&&gr.every(t.gueltig),gr.length+' Punktzahlen passen zum Skript');
  // im Spiel
  await p.goto(url+'?b='+encodeURIComponent(t.url));const runde=async v=>{await ev(()=>{cfg.holes=3;cfg.slope=1;setLevel(1);newGame()});for(const s of v)await ev(s=>{G.phase='armed';gameHit({speed:80,face:0});Object.assign(G.shot,{holed:s>=100,pts:s,rest:.5});settle();finished()?showEnd():nextPutt()},s)};
  const da=(sel,re)=>p.waitForFunction(([s,r])=>new RegExp(r).test(document.querySelector(s).textContent),[sel,re],{timeout:8000}).then(()=>true,()=>false);
  await p.click('#vStart [data-board]');ok(await da('#bdMsg','Noch keine Einträge|Spieler in dieser'),'öffnet von der Startseite');await p.click('#bdClose');await p.click('#bStart');await sl(300);
  const n0=t.zeilen().length;await runde([100,50,100]);ok(await p.isVisible('#eBoard')&&t.zeilen().length==n0&&await ev(()=>!localStorage.getItem('putt-board')),'ohne Zustimmung wird nichts gesendet');
  await p.click('#eBoard button');ok(await da('#bdMsg','3 Spieler'),'Liste geladen');await p.fill('#bdName','!!!');await p.click('#bdJoin');ok(/Buchstaben/.test(await p.textContent('#bdErr')),'leerer Name');
  await p.fill('#bdName','Tim');await p.click('#bdJoin');ok(await da('#bdMsg','Platz 3 von 4 mit 250')&&/Tim/.test(await p.textContent('#bdList tr.me')),'eingetragen, Platz markiert: '+await p.textContent('#bdMsg'));
  ok(/Verantwortlich: Test/.test(await p.textContent('#bdInfo')),'Datenschutzhinweis');
  await p.click('[data-bd="slope"] [data-v="2"]');ok(await da('#bdMsg','Noch keine Einträge'),'andere Liste leer');await p.click('#bdClose');
  await runde([250,250,100]);ok(await da('#ebText','Platz 2 von 4 mit 660'),'nächste Runde zählt automatisch: '+await p.textContent('#ebText'));
  t.offline=true;await runde([250,250,160]);ok(await da('#ebText','später')&&await ev(()=>me.queue.length==1),'ohne Netz gemerkt');
  t.offline=false;await p.reload();await p.waitForFunction(()=>!me.queue.length,null,{timeout:8000}).catch(()=>{});ok(t.zeilen().some(z=>z[1]=='Tim'&&z[5]==360),'nach Neuladen nachgereicht');
  await ev(()=>{cfg.players=2;newGame()});const q=await ev(()=>me.queue.length);for(let i=0;i<6;i++)await ev(()=>{G.phase='armed';gameHit({speed:80,face:0});settle();finished()?showEnd():nextPutt()});ok(await ev(q=>me.queue.length==q&&$('eBoard').hidden,q),'Duell zählt nicht');
  await ev(()=>{cfg.players=1;newGame();openBoard()});p.once('dialog',d=>d.accept());await p.click('#bdDel');ok(await da('#bdHead','Mitmachen')&&!t.zeilen().some(z=>z[1]=='Tim')&&t.zeilen().length==n0&&await ev(()=>!JSON.parse(localStorage.getItem('putt-board')).key),'Löschen');
  ok(t.vorab==0,'keine Vorab-Anfrage');
 })(url);
 t.close();return log;
};

// Geführte Kalibrierung beim ersten Start, alte Spielstände bleiben erhalten
F.neu = fall({ neu: true }, async ({p,ok,ev,sl,st}) => {
 const vis=()=>p.isVisible('#vCal');
 ok(await ev(()=>cfg.offset==0&&!players[0].cal),'neu: Richtung 0');
 await p.click('#vStart [data-pl="2"]');await p.click('#vStart [data-n="3"]');await p.fill('#vStart [data-name="0"]','Anna');await p.click('#bStart');await sl(400);ok(await vis(),'Einrichtung oeffnet: '+await p.textContent('#calHead'));
 const hit=async(V,F,h=1)=>{await ev(()=>{sim.f=null});await p.click('#calGo');await st('bereit');await sl(150);await ev(a=>{swing(...a);if(a[3]<0){const f=sim.f;sim.f=t=>{const[x,y]=f(t);return[-x,y]}}},[30,V,F,h]);await sl(1700)};
 await p.click('#calGo');await sl(300);ok(await p.isHidden('#calAlt'),'waehrend Schlag nur Abbrechen');await p.click('#calGo');ok(await ev(()=>det.state=='aus'&&cal.hits.length==0),'Abbrechen');
 await hit(150,0,-1);ok(await ev(()=>cal.hits.length==0&&/vom Loch weg/.test($('calBig').textContent)),'falscher Schlag zaehlt nicht');
 for(const [V,F] of [[180,-5],[235,-4],[230,-6],[225,-5],[260,8]])await hit(V,F);
 ok(await ev(()=>cal.hits.length==5),'5 erfasst');const txt=await p.textContent('#calText');await p.click('#calGo');
 const v=await ev(()=>[cfg.gain,cfg.offset,players[0].cal,!$('vGame').hidden,G.phase]);ok(Math.abs(v[0]-5/2.3**2)<.15&&Math.abs(v[1]+5)<1&&v[2]&&v[3]&&v[4]=='idle'&&!await vis(),'uebernommen '+v+' | '+txt);
 await ev(()=>{sim.f=null});await p.click('#bPutt');ok(await ev(()=>G.phase=='armed'),'danach normaler Putt');await p.click('#bPutt');
 await ev(()=>gameHit({speed:100,face:0}));await p.waitForFunction(()=>G.phase=='done',null,{timeout:12000});await p.click('#bPutt');await p.click('#bPutt');ok(await vis()&&/Spieler 2/.test(await p.textContent('#calHead')),'Spieler 2 wird gefuehrt');
 await p.click('[data-ch="-1"]');ok(await ev(()=>cfg.hand==-1&&players[0].hand==1),'Hand Spieler 2');await p.click('#calAlt');ok(await ev(()=>players[1].cal&&cfg.offset==0&&cfg.gain==1.45&&G.phase=='idle'&&players[0].gain!=1.45),'Ueberspringen behaelt Startwerte');
 await p.click('#bMenu');await p.click('#tabTest');await p.click('#bGuide');ok(await vis(),'aus Einstellungen');await p.click('#calAlt');ok(await p.isVisible('#vTest')&&!await vis(),'zurueck in Einstellungen');
 await p.reload();await p.click('#bStart');await sl(300);ok(!await vis()&&await ev(()=>players[0].cal&&cfg.offset<-3),'nach Neuladen keine Einrichtung');
 // Bestandsspieler mit alten Daten ohne Merker
 await ev(()=>{localStorage.clear();localStorage.setItem('putt-cfg-2',JSON.stringify({gain:1.45,offset:-4.6,hand:1}));localStorage.setItem('putt-players',JSON.stringify([{name:'Alt',hand:1,gain:1.45,offset:-4.6}]));localStorage.setItem('putt-rounds',JSON.stringify([{t:1,level:1,n:18,sum:500,holed:3,rest:.5}]))});
 await p.reload();await p.click('#bStart');await sl(300);ok(!await vis()&&await ev(()=>cfg.offset==-4.6&&cfg.gain==1.45),'alter Spieler behaelt Werte');
 await p.setViewportSize({width:375,height:553});await p.click('#bMenu');await p.click('#tabTest');await p.click('#bGuide');await sl(200);ok(await ev(()=>$('calAlt').getBoundingClientRect().bottom<=innerHeight&&$('calHead').getBoundingClientRect().top>=0),'passt auf kleines iPhone');
});

module.exports = F;
