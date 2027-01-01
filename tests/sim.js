// Öffnet das Spiel in einem simulierten iPhone und erzeugt Sensordaten wie bei echten Schlägen.
const { chromium, devices } = require('playwright');
// Ein Spieler, der schon kalibriert hat. Ohne diese Daten startet die geführte Kalibrierung.
const SPIELER = [{ name: 'Spieler 1', hand: 1, gain: 1.45, offset: -4.6, cal: true }, { name: 'Spieler 2', hand: 1, gain: 1.45, offset: 0, cal: true }];

// map: Achsenbelegung der Drehraten (xyz oder zxy), grip: Haltung (flach, angehoben, geneigt), hand: 1 rechts, -1 links, sprache: Sprache des Handys
module.exports = async (url, { map = 'xyz', grip = 'flach', hand = 1, neu = false, sprache = 'de-DE' } = {}) => {
 const b=await chromium.launch(),log=[];const ok=(c,m)=>log.push([!!c,m]);
 const c=await b.newContext({...devices['iPhone 13'],locale:sprache,permissions:['clipboard-write','clipboard-read']});const p=await c.newPage();p.on('pageerror',e=>ok(false,'JS '+e));
 await p.addInitScript(()=>{for(const E of [DeviceMotionEvent,DeviceOrientationEvent])E.requestPermission=async()=>'granted'});
 if(!neu)await p.addInitScript(s=>{if(!localStorage.getItem('putt-players'))localStorage.setItem('putt-players',s)},JSON.stringify(SPIELER));
 await p.goto(url);
 await p.evaluate(({map,grip,hand})=>{
  // R: Gerät->Welt; Welt: z oben, x Ziel, y vom Spieler aus (Rechtshänder blickt +y)
  const mul=(A,B)=>A.map(r=>B[0].map((_,j)=>r.reduce((s,v,k)=>s+v*B[k][j],0)));
  const T=A=>A[0].map((_,j)=>A.map(r=>r[j]));const D=Math.PI/180;
  const rot=(ax,d)=>{const c=Math.cos(d*D),s=Math.sin(d*D);return ax=='x'?[[1,0,0],[0,c,-s],[0,s,c]]:ax=='y'?[[c,0,s],[0,1,0],[-s,0,c]]:[[c,-s,0],[s,c,0],[0,0,1]]};
  // Geräte-y nach unten; Display-z zum Spieler (-y) oder zum Ziel (+x)
  const base=rot('x',{flach:0,angehoben:30,geneigt:-45}[grip]);
  window.sim={mode:'down',ang:0,face:0,f:null};
  // Pendel: +ang = Durchschwung Richtung +x
  const pose=(a0,f,up,a=-a0*hand)=>up?rot('x',180):mul(rot('z',f),mul(rot('y',-a),base));
  let prev=null,pt=0;
  const tick=()=>{const t=performance.now();let a=0,f=0;if(sim.f)[a,f]=sim.f((t-sim.t0)/1000);
   const R=pose(a,f,sim.mode=='up');
   if(prev){const dt=(t-pt)/1000,M=mul(T(prev),R);const n=()=> (Math.random()-.5)*2;
    const w=[(M[2][1]-M[1][2])/2/dt/D+n(),(M[0][2]-M[2][0])/2/dt/D+n(),(M[1][0]-M[0][1])/2/dt/D+n()];
    const r=map=='xyz'?{alpha:w[0],beta:w[1],gamma:w[2]}:{alpha:w[2],beta:w[0],gamma:w[1]};
    const u=R[2];let be=Math.asin(Math.max(-1,Math.min(1,u[1]))),ga=Math.atan2(-u[0],u[2]);if(Math.abs(ga)>Math.PI/2){be=Math.PI-be;ga=Math.atan2(u[0],-u[2])}
    dispatchEvent(new DeviceOrientationEvent('deviceorientation',{alpha:0,beta:be/D,gamma:ga/D}));
    dispatchEvent(new DeviceMotionEvent('devicemotion',{rotationRate:r,acceleration:{x:0,y:0,z:0},accelerationIncludingGravity:{x:-9.81*u[0],y:-9.81*u[1],z:-9.81*u[2]},interval:16}));}
   prev=R;pt=t};setInterval(tick,16);
  // zurück A Grad in .7 s, durch mit Nulldurchgangstempo V, face am Treffpunkt F
  window.swing=(A,V,F)=>{const om=V/A,Tq=Math.PI/2/om;sim.t0=performance.now();sim.f=t=>{
    if(t<.7)return[-A*(1-Math.cos(Math.PI*t/.7))/2,0];t-=.7;
    if(t<2*Tq)return[-A*Math.cos(om*t),F*Math.min(1,t/Tq)];t-=2*Tq;
    return t<1?[A*(1+Math.cos(Math.PI*t))/2,F*(1-t)]:[0,0]};};
 },{map,grip,hand});
 const ev=(f,a)=>p.evaluate(f,a),sl=ms=>p.waitForTimeout(ms),st=(s,ms=6000)=>p.waitForFunction(s=>det.state==s,s,{timeout:ms,polling:16});
 return {p,ok,ev,sl,st,log,map,grip,hand,close:()=>b.close()};
};
