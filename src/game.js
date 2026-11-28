/*KFX-BEGIN*/
/* kfx.js v1 - recorded sound effects for the Wilson kids' games.
   One AAC sprite (audio/fx/fx.m4a + fx.json) of CC0 recordings (Kenney, OpenGameArt, Freesound CC0; see CREDITS-AUDIO.md).
   KFX.init({ctx:()=>AudioContext, out:()=>node, base:'audio/fx/', v:'ver', muted:()=>bool, duck:(depth,ms)=>{}})
   KFX.play('coin',{vol,rate})   KFX.bind(SFX,{gameName:'bankName'|['bankName',{opts}]|fn(args)->spec},{ok:fn})
   Keeps polyphony low (global + per-sound caps), gaps repeated triggers, varies pitch a little and never repeats the same take twice. */
(function(W){'use strict';
var K=W.KFX={stats:{play:0,drop:0,steal:0,decoded:0,err:0},ready:false};
var cfg={max:6},C=null,bus=null,ab=null,buf=null,idx=null,idxP=null,fetching=false,decoding=false,live=[],tlast={},lastI={},unlockedOnce=false;
var TONAL={chime:1,bell:1,star:1,correct:1,sparkle:1,magic:1,gem:1,coin:1,coins:1,pickup:1,power:1,shield:1,drip:1};
var JING={win:1,fanfare:1,levelup:1,sting:1,sad:1,fail:1,cheer:1,wow:1,airhorn:1,boom:1,roar:1,firework:1,rumble:1,stomp:1};
function prof(n){
  if(JING[n])return{gap:350,conc:1,jit:n==='boom'||n==='roar'||n==='stomp'?0.04:0,duck:n==='boom'||n==='stomp'||n==='rumble'?0.55:0.45,pri:3};
  if(TONAL[n])return{gap:70,conc:n==='coin'?3:2,jit:0.025,pri:2};
  if(n==='click'||n==='tap'||n==='tick'||n==='back'||n==='toggle'||n==='swipe'||n==='pop'||n==='squeak'||n==='pat'||n==='rustle')return{gap:55,conc:2,jit:0.06,pri:1};
  return{gap:80,conc:2,jit:0.05,pri:2};
}
function getC(){var c=null;try{c=cfg.ctx&&cfg.ctx()}catch(e){}if(c!==C){C=c;bus=null}return C}
function mkBus(){
  if(bus||!C)return bus;
  try{
    bus=C.createGain();bus.gain.value=cfg.gain==null?0.9:cfg.gain;
    var comp=C.createDynamicsCompressor();comp.threshold.value=-14;comp.knee.value=8;comp.ratio.value=6;comp.attack.value=0.003;comp.release.value=0.14;
    bus.connect(comp);var o=typeof cfg.out==='function'?cfg.out():cfg.out;comp.connect(o||C.destination);
  }catch(e){bus=null}
  return bus;
}
function fetchSprite(){
  if(fetching||!cfg.base)return;fetching=true;var q=cfg.v?('?v='+cfg.v):'';
  try{
    fetch(cfg.base+'fx.json'+q).then(function(r){return r.json()}).then(function(j){idx=j}).catch(function(){K.stats.err++});
    fetch(cfg.base+'fx.m4a'+q).then(function(r){return r.arrayBuffer()}).then(function(a){ab=a;K.warm()}).catch(function(){K.stats.err++});
  }catch(e){K.stats.err++}
}
K.warm=function(){
  getC();if(!C||buf||decoding||!ab)return;decoding=true;
  var done=function(b){decoding=false;if(b){buf=b;K.ready=true;K.stats.decoded=1}else K.stats.err++};
  try{var p=C.decodeAudioData(ab.slice(0),done,function(){done(null)});if(p&&p.catch)p.catch(function(){})}catch(e){decoding=false}
};
K.init=function(o){
  for(var k in o)cfg[k]=o[k];
  fetchSprite();
  if(!unlockedOnce){unlockedOnce=true;
    ['pointerdown','touchend','click','keydown'].forEach(function(ev){W.addEventListener(ev,K.kick,{capture:true,passive:true})});
    document.addEventListener('visibilitychange',function(){if(!document.hidden)setTimeout(K.kick,60)});
    W.addEventListener('pageshow',function(){setTimeout(K.kick,60)});
  }
};
/* gesture/visibility: make sure the context is running and the sprite is decoded (iOS needs resume() inside a tap) */
K.kick=function(){getC();if(!C)return;try{if(C.state!=='running'&&!document.hidden){var p=C.resume();p&&p.catch&&p.catch(function(){})}}catch(e){}K.warm()};
function pick(n,len){
  if(len<2)return 0;var i,t=0;do{i=(Math.random()*len)|0}while(i===lastI[n]&&++t<6);lastI[n]=i;return i}
K.play=function(name,o){
  o=o||{};getC();
  if(!C||C.state!=='running'||document.hidden)return false;
  if(cfg.muted&&cfg.muted())return false;
  if(!buf||!idx){K.warm();return false}
  var v=idx[name];if(!v||!v.length){K.stats.miss=(K.stats.miss||0)+1;return false}
  mkBus();if(!bus)return false;
  var P=prof(name),t=C.currentTime;
  if(t-(tlast[name]||-9)<P.gap/1000){K.stats.drop++;return false}
  live=live.filter(function(x){return x.end>t});
  var same=live.filter(function(x){return x.name===name});
  if(same.length>=P.conc)steal(same[0],t);
  if(live.length>=(cfg.max||6)){var lo=live[0];for(var i=1;i<live.length;i++)if(live[i].pri<lo.pri||(live[i].pri===lo.pri&&live[i].t0<lo.t0))lo=live[i];
    if(lo.pri>P.pri){K.stats.drop++;return false}steal(lo,t)}
  var seg=v[pick(name,v.length)],rate=(o.rate||1)*(1+(Math.random()*2-1)*(o.jit==null?P.jit:o.jit));
  var s=C.createBufferSource(),g=C.createGain();s.buffer=buf;s.playbackRate.value=rate;
  g.gain.value=(o.vol==null?1:o.vol);s.connect(g);g.connect(bus);
  try{s.start(t,seg[0],seg[1])}catch(e){return false}
  var rec={name:name,s:s,g:g,t0:t,end:t+seg[1]/rate+0.03,pri:P.pri};live.push(rec);
  s.onended=function(){try{g.disconnect()}catch(e){}};
  tlast[name]=t;K.stats.play++;
  if(P.duck&&cfg.duck&&!o.noduck){try{cfg.duck(P.duck,seg[1]/rate*1000)}catch(e){}}
  return true;
};
function steal(x,t){try{x.g.gain.cancelScheduledValues(t);x.g.gain.setTargetAtTime(0,t,0.008);x.s.stop(t+0.05)}catch(e){}x.end=t;K.stats.steal++}
/* bind(SFX, MAP, {ok}) - replace the game's synth effects with recordings; unmapped names keep their old behavior */
K.bind=function(SFX,MAP,opt){
  opt=opt||{};var bound=[];
  Object.keys(MAP).forEach(function(k){
    if(!(k in SFX))return;var m=MAP[k];
    SFX[k]=function(){
      try{
        if(opt.ok&&!opt.ok())return;
        var spec=typeof m==='function'?m.apply(null,arguments):m;if(!spec)return;
        if(typeof spec==='string')K.play(spec);
        else if(spec instanceof Array)K.play(spec[0],spec[1]);
        else if(spec.n)K.play(spec.n,spec);
      }catch(e){}
    };bound.push(k);
  });
  K.bound=(K.bound||[]).concat(bound);return bound;
};
})(window);

/*KFX-END*/
'use strict';
// ================= audio (WebAudio, pre-recorded Piper clips; never speechSynthesis) =================
const AUD=(()=>{let C=null,M,mus,sfx,vox,clips={},un=false,cur=null,muted=localStorage.getItem('zpc_mute')==='1',song=null,nextT=0,step=0,silentEl=null;
  const mtof=m=>440*Math.pow(2,(m-69)/12),R=Math.random;
  function build(){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;C=new AC();M=C.createGain();M.gain.value=muted?0:1;try{var lim=C.createDynamicsCompressor();lim.threshold.value=-2;lim.knee.value=0;lim.ratio.value=20;lim.attack.value=0.002;lim.release.value=0.12;lim.connect(C.destination);M.connect(lim)}catch(e){M.connect(C.destination)}
    const b=v=>{const g=C.createGain();g.gain.value=v;g.connect(M);return g};mus=b(.22);sfx=b(.5);vox=b(1.1);try{KFX.init({ctx:()=>C,out:()=>sfx,muted:()=>muted,base:'audio/fx/',v:'20261128audio',gain:1.5,duck:(d,ms)=>{try{if(window.BGM&&BGM.duck)BGM.duck(d,ms)}catch(e){}}})}catch(e){}/* synth disabled */0}
  function unlock(){try{if(!C)build();if(!C)return;if(C.state!=='running')C.resume().catch(()=>{});
    if(!silentEl){silentEl=document.createElement('audio');silentEl.setAttribute('playsinline','');silentEl.loop=true;silentEl.src=DATA.silent;silentEl.volume=.01}
    if(silentEl.paused){const p=silentEl.play();p&&p.catch&&p.catch(()=>{})}
    if(!un){un=true;queue=DATA.ck.slice();for(let i=0;i<4;i++)pump()}}catch(e){}}
  let queue=[];const loading={};
  function loadClip(k,cb){if(clips[k]){cb&&cb();return}if(loading[k]){if(cb)loading[k].push(cb);return}if(!C)return;loading[k]=cb?[cb]:[];
    const fin=ok=>{const l=loading[k]||[];loading[k]=0;l.forEach(f=>f())};
    fetch('assets/c/'+k+'.mp3').then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(b=>{const p=C.decodeAudioData(b,x=>{clips[k]=x;fin(1)},()=>fin(0));p&&p.catch&&p.catch(()=>{})}).catch(()=>fin(0))}
  function pump(){while(queue.length&&clips[queue[0]])queue.shift();const k=queue.shift();if(!k)return;loadClip(k,pump);setTimeout(()=>{if(loading[k])pump()},4000)}
  ['pointerdown','touchend','click'].forEach(e=>addEventListener(e,unlock,{capture:true,passive:true}));
  ['pageshow','focus'].forEach(e=>addEventListener(e,()=>{if(C&&un&&!document.hidden&&C.state!=='running')C.resume().catch(()=>{})}));addEventListener('touchstart',unlock,{capture:true,passive:true});
  document.addEventListener('visibilitychange',()=>{if(!C)return;if(document.hidden){C.suspend().catch(()=>{});silentEl&&silentEl.pause()}else if(un){C.resume().catch(()=>{})}});
  const ok=()=>C&&C.state==='running';
  let _vk='',_vt=0,_ve=0,_sx=[];function sfxOK(){const n=Date.now();_sx=_sx.filter(x=>n-x<350);if(_sx.length>=3)return false;_sx.push(n);return true}
  let _nk='',_np=0,_se=0;function say(k,tries){if(!C){return}const isN=/^n\d+$/.test(k);if(isN){if(!tries)_nk=k;else if(k!==_nk)return;if(!_np){_np=1;for(let i=1;i<=30;i++)loadClip('n'+i)}const nn=+k.slice(1);if(nn<30){loadClip('n'+(nn+1));loadClip('n'+Math.min(nn+2,100))}}if(!clips[k]){loadClip(k);if((tries||0)<20)setTimeout(()=>say(k,(tries||0)+1),150);return}if(!ok())return;if(!isN&&!/^(ln_|wd_|nm_|lf_|num)/.test(k)){const n=Date.now();if(k===_vk&&n-_vt<4000)return;if(n<_ve&&n-_vt<1200)return;_vk=k;_vt=n;_ve=n+clips[k].duration*1000}
    try{if(cur)cur.stop()}catch(e){}const s=C.createBufferSource();s.buffer=clips[k];s.connect(vox);s.start();cur=s;_se=C.currentTime+clips[k].duration;
    mus.gain.setTargetAtTime(.08,C.currentTime,.05);mus.gain.setTargetAtTime(.22,C.currentTime+clips[k].duration,.2)}
  function tone(m,t,v,d,type,out){const g=C.createGain(),o=C.createOscillator();o.type=type||'sine';o.frequency.value=mtof(m);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+.005);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(out||sfx);o.start(t);o.stop(t+d+.05);
    if(!type||type==='sine'){const g2=C.createGain(),o2=C.createOscillator();o2.frequency.value=mtof(m)*2.76;g2.gain.setValueAtTime(v*.25,t);g2.gain.exponentialRampToValueAtTime(.0001,t+d*.3);o2.connect(g2);g2.connect(out||sfx);o2.start(t);o2.stop(t+d)}}
  const S={chime(){const t=C.currentTime;[88,95,100].forEach((m,i)=>tone(m,t+i*.06,.18,.6))},
    meow(){const t=C.currentTime;const g=C.createGain(),o=C.createOscillator();o.type='triangle';o.frequency.setValueAtTime(700,t);o.frequency.linearRampToValueAtTime(1100,t+.12);o.frequency.exponentialRampToValueAtTime(520,t+.45);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.22,t+.05);g.gain.exponentialRampToValueAtTime(.0001,t+.5);o.connect(g);g.connect(sfx);o.start(t);o.stop(t+.55)},
    blow(){const t=C.currentTime,n=C.createBufferSource(),b=C.createBuffer(1,C.sampleRate*.4,C.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length);n.buffer=b;const f=C.createBiquadFilter();f.type='bandpass';f.frequency.value=900;const g=C.createGain();g.gain.value=.5;n.connect(f);f.connect(g);g.connect(sfx);n.start(t)},
    shaker(){const t=C.currentTime;for(let k=0;k<2;k++){const n=C.createBufferSource(),b=C.createBuffer(1,C.sampleRate*.12,C.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length);n.buffer=b;const f=C.createBiquadFilter();f.type='highpass';f.frequency.value=4000;const g=C.createGain();g.gain.value=.4;n.connect(f);f.connect(g);g.connect(sfx);n.start(t+k*.14)}},
    drum(){const t=C.currentTime;const g=C.createGain(),o=C.createOscillator();o.frequency.setValueAtTime(180,t);o.frequency.exponentialRampToValueAtTime(55,t+.2);g.gain.setValueAtTime(.7,t);g.gain.exponentialRampToValueAtTime(.0001,t+.3);o.connect(g);g.connect(sfx);o.start(t);o.stop(t+.35)},
    bell(){const t=C.currentTime;[84,91,96].forEach((m,i)=>tone(m,t,.14,1.2))},
    honk(){const t=C.currentTime;[0,.22].forEach(d=>{[58,62].forEach(m=>tone(m,t+d,.18,.18,'square'))})},
    sparkle(){const t=C.currentTime;for(let i=0;i<6;i++)tone([96,98,100,103,105,108][(R()*6)|0],t+i*.05,.07,.4)},
    pop(){const t=C.currentTime;const g=C.createGain(),o=C.createOscillator();o.frequency.setValueAtTime(500,t);o.frequency.exponentialRampToValueAtTime(1400,t+.08);g.gain.setValueAtTime(.3,t);g.gain.exponentialRampToValueAtTime(.0001,t+.15);o.connect(g);g.connect(sfx);o.start(t);o.stop(t+.2)},
    jump(){const t=C.currentTime;const g=C.createGain(),o=C.createOscillator();o.type='triangle';o.frequency.setValueAtTime(400,t);o.frequency.exponentialRampToValueAtTime(900,t+.18);g.gain.setValueAtTime(.25,t);g.gain.exponentialRampToValueAtTime(.0001,t+.25);o.connect(g);g.connect(sfx);o.start(t);o.stop(t+.3)},
    magic(){const t=C.currentTime;[72,76,79,84,88,91,96,100].forEach((m,i)=>tone(m,t+i*.05,.12,.7))},
    yum(){const t=C.currentTime;[72,79,84].forEach((m,i)=>tone(m,t+i*.1,.2,.25,'triangle'))},
    snore(){const t=C.currentTime;const n=C.createBufferSource(),b=C.createBuffer(1,C.sampleRate*1.2,C.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.sin(Math.PI*i/d.length);n.buffer=b;const f=C.createBiquadFilter();f.type='lowpass';f.frequency.value=380;const g=C.createGain();g.gain.value=.5;n.connect(f);f.connect(g);g.connect(sfx);n.start(t)},
    chirp(){const t=C.currentTime;[0,.18,.5].forEach(d=>{const g=C.createGain(),o=C.createOscillator();o.frequency.setValueAtTime(2600,t+d);o.frequency.exponentialRampToValueAtTime(4200,t+d+.08);g.gain.setValueAtTime(.0001,t+d);g.gain.linearRampToValueAtTime(.12,t+d+.02);g.gain.exponentialRampToValueAtTime(.0001,t+d+.12);o.connect(g);g.connect(sfx);o.start(t+d);o.stop(t+d+.15)})},
    squeak(){const t=C.currentTime;const g=C.createGain(),o=C.createOscillator();o.type='square';o.frequency.setValueAtTime(1300,t);o.frequency.linearRampToValueAtTime(1800,t+.08);o.frequency.linearRampToValueAtTime(1100,t+.2);g.gain.setValueAtTime(.08,t);g.gain.exponentialRampToValueAtTime(.0001,t+.22);o.connect(g);g.connect(sfx);o.start(t);o.stop(t+.25)},
    neigh(){const t=C.currentTime;const g=C.createGain(),o=C.createOscillator(),l=C.createOscillator(),lg=C.createGain();o.type='sawtooth';o.frequency.setValueAtTime(900,t);o.frequency.exponentialRampToValueAtTime(420,t+.8);l.frequency.value=18;lg.gain.value=60;l.connect(lg);lg.connect(o.frequency);const f=C.createBiquadFilter();f.type='bandpass';f.frequency.value=1200;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.18,t+.05);g.gain.exponentialRampToValueAtTime(.0001,t+.85);o.connect(f);f.connect(g);g.connect(sfx);o.start(t);l.start(t);o.stop(t+.9);l.stop(t+.9)},
    splash(){const t=C.currentTime,n=C.createBufferSource(),b=C.createBuffer(1,C.sampleRate*.5,C.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,2);n.buffer=b;const f=C.createBiquadFilter();f.type='bandpass';f.frequency.value=1800;const g=C.createGain();g.gain.value=.5;n.connect(f);f.connect(g);g.connect(sfx);n.start(t)},
    fanfare(){const t=C.currentTime;[[72,0],[76,.15],[79,.3],[84,.45],[79,.7],[84,.85]].forEach(([m,d])=>{tone(m,t+d,.18,.5,'triangle');tone(m+12,t+d,.1,.6)})}};
  /*KFX-BIND*/try{KFX.bind(S,{chime:'chime',meow:'meow',blow:['whoosh',{vol:.8}],shaker:'rustle',drum:'drum',bell:'bell',honk:'honk',sparkle:'sparkle',pop:'pop',jump:'jump',magic:'magic',yum:'yum',snore:['purr',{rate:.7}],chirp:['squeak',{rate:1.8,vol:.8}],squeak:'squeak',neigh:'whistle',splash:'splash',fanfare:'fanfare'},{ok:()=>C&&!muted&&C.state==='running'&&sfxOK()})}catch(e){console.warn('kfx',e)}
  // original little tunes (pentatonic, composed here) -- [melody notes per 8th, bass per bar]
  const SONGS={home:{bpm:100,mel:[76,79,81,79,76,74,72,74, 76,79,84,81,79,76,79,0, 81,84,86,84,81,79,76,79, 81,79,76,74,72,0,72,0],bass:[48,53,55,48],wave:'sine'},
    ball:{bpm:126,mel:[72,72,79,79,81,84,81,79, 77,77,76,76,74,79,72,0, 76,79,84,79,76,79,84,86, 84,81,79,76,74,76,72,0],bass:[48,45,41,43],wave:'triangle',beat:1},
    bday:{bpm:150,mel:[67,67,69,0,67,0,72,0,71,0,0,0, 67,67,69,0,67,0,74,0,72,0,0,0, 67,67,79,0,76,0,72,0,71,0,69,0,0,0, 77,77,76,0,72,0,74,0,72,0,0,0,0,0,0,0],bass:[48,43,43,48,48,53,48],wave:'triangle'},
    wheels:{bpm:150,mel:[72,0,77,0,77,77,77,0,81,0,84,0,81,0,77,0, 79,0,79,0,79,0,0,0,76,0,74,0,72,0,0,0, 72,0,77,0,77,77,77,0,81,0,84,0,81,0,77,0, 79,0,0,0,72,0,0,0,77,0,0,0,0,0,0,0],bass:[41,41,48,48,41,41,48,41],wave:'triangle',beat:1},
    abc:{bpm:120,mel:[72,0,72,0,79,0,79,0,81,0,81,0,79,0,0,0, 77,0,77,0,76,0,76,0,74,74,74,74,72,0,0,0, 79,0,79,0,77,0,0,0,76,0,76,0,74,0,0,0, 79,0,79,0,77,0,0,0,76,0,76,0,74,0,0,0],bass:[48,53,48,43,48,43,48,43],wave:'sine'},
    lull:{bpm:66,mel:[79,0,76,0,72,0,76,79, 81,0,79,0,76,0,0,0, 74,0,76,0,79,0,76,74, 72,0,0,0,0,0,0,0],bass:[48,53,48,43],wave:'sine'}};
  function sched(){return;if(!song||!ok())return;const s=SONGS[song],e=60/s.bpm/2;if(nextT<C.currentTime)nextT=C.currentTime+.05;
    while(nextT<C.currentTime+.25){const m=s.mel[step%s.mel.length];if(m)tone(m,nextT,.22,e*2.2,s.wave==='sine'?undefined:s.wave,mus);
      if(step%8===0){tone(s.bass[(step/8|0)%s.bass.length],nextT,.3,e*7,'triangle',mus)}
      if(s.beat&&step%2===0){const g=C.createGain(),o=C.createOscillator();o.frequency.setValueAtTime(140,nextT);o.frequency.exponentialRampToValueAtTime(50,nextT+.12);g.gain.setValueAtTime(step%4===0?.5:.15,nextT);g.gain.exponentialRampToValueAtTime(.0001,nextT+.15);o.connect(g);g.connect(mus);o.start(nextT);o.stop(nextT+.2)}
      nextT+=e;step++}}
  const _rs={};function rec(k,tries){if(!C)return;if(!clips[k]){loadClip(k);if((tries||0)<20)setTimeout(()=>rec(k,(tries||0)+1),150);return}if(!ok())return;const gk=/^meow/.test(k)?'meow':k;if(_rs[gk]){try{_rs[gk].stop()}catch(e){}}else if(!sfxOK())return;const s=C.createBufferSource();s.buffer=clips[k];s.connect(sfx);s.start();_rs[gk]=s;s.onended=()=>{if(_rs[gk]===s)_rs[gk]=null};return s}
  // counting rule (Brett, 2026-10-24): speak numbers only while counting a small set (<=20); never repeat a number already said this round;
  // taps <0.35 s apart are shown, not spoken, and the final total is said once after the burst; numbers cut each other (never stack)
  const CR={said:new Set(),lastT:-9,pend:0,tm:0,max:20};
  function count(n,reset){if(reset||n<=1)CR.said.clear();const t=performance.now()/1000,fast=t-CR.lastT<0.35;CR.lastT=t;clearTimeout(CR.tm);
    if(!(n>=1&&n<=CR.max))return false;
    if(fast){CR.pend=n;CR.tm=setTimeout(()=>{const p=CR.pend;CR.pend=0;if(p&&!CR.said.has(p)&&numSay(p))CR.said.add(p)},450);return true}
    if(CR.said.has(n))return true;const ok=numSay(n);if(ok)CR.said.add(n);return ok}
  count.reset=()=>{CR.said.clear();CR.pend=0;clearTimeout(CR.tm)};
  function numSay(n){say('n'+n);return true}
  return {say,count,rec,dur:k=>clips[k]?clips[k].duration:2.5,load:loadClip,note:(m,d,v,w)=>{if(ok())tone(m,C.currentTime+.02,v||.2,d||.5,w)},sfx:k=>{try{ok()&&sfxOK()&&S[k]()}catch(e){}},music:k=>{if(song!==k){song=k;step=0}},
    get song(){return song},get speaking(){return !!C&&C.currentTime<_se},get muted(){return muted},toggle(){muted=!muted;localStorage.setItem('zpc_mute',muted?'1':'0');if(M)M.gain.value=muted?0:1;return muted},unlock}})();

// ================= characters (original SVG art) =================
const SKIN={l:'#ffe0cc',m:'#f3c4a0',t:'#d9a07a',d:'#a8704e'};
function person(o){const sk=o.skin||SKIN.l,h=o.hair||'#7a4a2a',d=o.dress||'#ff8fc8',d2=o.dress2||'#ffd1ea',hs=o.hs||'long';let s='';
  const kid=o.kid,sc=kid?.82:1;
  s+=`<g transform="translate(100 320) scale(${sc}) translate(-100 -320)">`;
  // back hair
  if(hs==='long'||hs==='swoop')s+=`<path d="M48 90 Q50 30 100 32 Q150 30 152 90 L158 200 Q100 215 42 200Z" fill="${h}"/>`;
  if(hs==='curly')s+=`<path d="M48 90 Q50 36 100 34 Q150 36 152 90 L156 190 Q100 210 44 190Z" fill="${h}"/>`+[[42,120,16],[40,150,15],[48,175,14],[158,120,16],[160,150,15],[152,175,14],[70,200,13],[130,200,13],[100,208,14],[36,100,13],[164,100,13]].map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${h}"/>`).join('');
  if(hs==='pony')s+=`<path d="M140 70 Q185 90 165 170 Q150 140 140 110Z" fill="${h}"/>`;
  if(hs==='short'&&!o.boy)s+=`<path d="M50 90 Q50 32 100 32 Q150 32 150 90 L152 135 Q100 145 48 135Z" fill="${h}"/>`;
  // body
  if(o.gown!==false){s+=`<path d="M78 160 L122 160 L172 312 Q100 326 28 312Z" fill="${d}"/><path d="M60 250 Q100 266 140 250 L160 300 Q100 316 40 300Z" fill="${d2}" opacity=".7"/>`;
    if(o.star)s+=`<g fill="#fff8b0">${[[60,280],[100,240],[140,285],[90,300]].map(([x,y])=>`<path transform="translate(${x} ${y}) scale(.9)" d="M0-8 2-2 8-2 3 2 5 8 0 4-5 8-3 2-8-2-2-2Z"/>`).join('')}</g>`;
    if(o.snow)s+=`<g stroke="#fff" stroke-width="3" opacity=".9">${[[65,270],[110,250],[135,295],[85,300]].map(([x,y])=>`<path transform="translate(${x} ${y})" d="M-8 0H8M0-8V8M-6-6 6 6M6-6-6 6"/>`).join('')}</g>`;}
  else if(o.boy){const pn=o.pants||'#3f6fb5';s+=`<rect x="80" y="196" width="19" height="112" rx="8" fill="${pn}"/><rect x="101" y="196" width="19" height="112" rx="8" fill="${pn}"/><ellipse cx="88" cy="312" rx="15" ry="8" fill="${o.shoe||'#444'}"/><ellipse cx="112" cy="312" rx="15" ry="8" fill="${o.shoe||'#444'}"/><path d="M76 156 L124 156 L128 214 Q100 220 72 214Z" fill="${d}"/>`}
  else{s+=`<rect x="84" y="250" width="12" height="62" rx="6" fill="${sk}"/><rect x="104" y="250" width="12" height="62" rx="6" fill="${sk}"/><ellipse cx="88" cy="312" rx="14" ry="7" fill="${o.shoe||'#c2378f'}"/><ellipse cx="112" cy="312" rx="14" ry="7" fill="${o.shoe||'#c2378f'}"/><path d="M76 158 L124 158 L142 262 Q100 272 58 262Z" fill="${d}"/>`}
  s+=`<rect x="78" y="150" width="44" height="50" rx="16" fill="${d}"/><path d="M78 168 Q100 180 122 168" stroke="${d2}" stroke-width="6" fill="none"/>`;
  if(o.gown!==false){s+=`<g fill="${d2}">${[36,52,68,84,100,116,132,148,164].map(x=>`<circle cx="${x}" cy="${311-Math.abs(x-100)*.03}" r="9"/>`).join('')}</g><path d="M86 152 Q92 200 70 300" stroke="#fff" stroke-width="5" opacity=".25" fill="none" stroke-linecap="round"/>`;
    s+=`<path d="M100 198 l-16 -9 v18z M100 198 l16 -9 v18z" fill="${d2}" stroke="rgba(0,0,0,.12)" stroke-width="1.5"/><circle cx="100" cy="198" r="5" fill="#fff" opacity=".8"/>`;}
  if(o.pj)s+=`<g fill="#fff" opacity=".7">${[[88,175],[110,170],[100,215],[84,240],[116,238],[96,190]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="4"/>`).join('')}</g>`;
  s+=`<path d="M80 160 Q55 190 62 225" stroke="${sk}" stroke-width="13" fill="none" stroke-linecap="round"/><path d="M120 160 Q145 190 138 225" stroke="${sk}" stroke-width="13" fill="none" stroke-linecap="round"/>`;
  if(o.wand)s+=`<line x1="140" y1="225" x2="160" y2="160" stroke="#ffd34d" stroke-width="6" stroke-linecap="round"/><path transform="translate(162 152) scale(2.2)" d="M0-8 2-2 8-2 3 2 5 8 0 4-5 8-3 2-8-2-2-2Z" fill="#fff36b" stroke="#f4b400" stroke-width="1"/>`;
  s+=`<rect x="92" y="135" width="16" height="20" fill="${sk}"/>`;
  if(o.gown!==false&&!o.pj)s+=`<ellipse cx="76" cy="160" rx="13" ry="11" fill="${d2}"/><ellipse cx="124" cy="160" rx="13" ry="11" fill="${d2}"/>`;
  // head
  s+=`<circle cx="100" cy="95" r="48" fill="${sk}"/>`;
  if(o.sleep)s+=`<path d="M73 99 Q82 106 91 99 M109 99 Q118 106 127 99" stroke="#3a2340" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M74 101 l-4 4 M126 101 l4 4" stroke="#3a2340" stroke-width="2.5" stroke-linecap="round"/>`;
  else s+=`<ellipse cx="82" cy="98" rx="8" ry="10.5" fill="#3a2340"/><ellipse cx="118" cy="98" rx="8" ry="10.5" fill="#3a2340"/><ellipse cx="82" cy="102" rx="5.5" ry="5" fill="${o.eye||'#7a4fb0'}" opacity=".85"/><ellipse cx="118" cy="102" rx="5.5" ry="5" fill="${o.eye||'#7a4fb0'}" opacity=".85"/><circle cx="85" cy="94" r="3.2" fill="#fff"/><circle cx="121" cy="94" r="3.2" fill="#fff"/><circle cx="79.5" cy="103" r="1.5" fill="#fff"/><circle cx="115.5" cy="103" r="1.5" fill="#fff"/><path d="M73 92 l-5 -4 M75 89 l-3 -5 M127 92 l5 -4 M125 89 l3 -5" stroke="#3a2340" stroke-width="2.4" stroke-linecap="round"/>`;
  s+=`<path d="M98 108 q2 3 4 0" stroke="#e0a080" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  s+=`<ellipse cx="72" cy="115" rx="9" ry="6" fill="#ff8fb0" opacity=".5"/><ellipse cx="128" cy="115" rx="9" ry="6" fill="#ff8fb0" opacity=".5"/>${o.sleep?'<ellipse cx="100" cy="121" rx="4" ry="3" fill="#c0446d"/>':'<path d="M88 117 Q100 131 112 117 Q100 124 88 117Z" fill="#e0557f" stroke="#c0446d" stroke-width="2.5" stroke-linejoin="round"/>'}`;
  if(o.freck)s+=`<g fill="#c98a5a"><circle cx="76" cy="108" r="1.8"/><circle cx="82" cy="111" r="1.8"/><circle cx="124" cy="108" r="1.8"/><circle cx="118" cy="111" r="1.8"/></g>`;
  if(o.glasses)s+=`<g stroke="#8a4fa0" stroke-width="3" fill="none"><circle cx="82" cy="98" r="12"/><circle cx="118" cy="98" r="12"/><path d="M94 98h12"/></g>`;
  // front hair
  if(hs==='swoop')s+=`<path d="M52 92 Q52 40 100 40 Q150 40 148 80 Q120 60 95 100 Q80 120 60 125Z" fill="${h}"/>`;
  else if(hs==='bun')s+=`<circle cx="100" cy="40" r="22" fill="${h}"/><path d="M52 92 Q55 42 100 44 Q145 42 148 92 Q130 62 100 62 Q70 62 52 92Z" fill="${h}"/>`;
  else if(hs==='curly')s+=`<path d="M52 92 Q55 40 100 42 Q145 40 148 92 Q130 62 100 58 Q70 62 52 92Z" fill="${h}"/>`+[[62,58,14],[100,46,16],[138,58,14],[78,50,12],[122,50,12],[50,78,11],[150,78,11]].map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${h}"/>`).join('');
  else s+=`<path d="M52 92 Q55 40 100 42 Q145 40 148 92 Q135 66 115 70 Q100 56 85 70 Q65 66 52 92Z" fill="${h}"/>`;
  s+=`<path d="M70 66 Q84 52 100 52" stroke="#fff" stroke-width="5" opacity=".3" fill="none" stroke-linecap="round"/>`;
  if(hs==='braid')s+=`<g fill="${h}">${[0,1,2,3,4,5].map(i=>`<ellipse cx="${64-i*1.5}" cy="${132+i*22}" rx="${15-i}" ry="14"/>`).join('')}</g><path d="M60 100 Q55 120 64 132" stroke="${h}" stroke-width="16" fill="none"/>`;
  if(hs==='braids2')s+=`<g fill="${h}">${[0,1,2,3].map(i=>`<ellipse cx="55" cy="${120+i*20}" rx="12" ry="12"/><ellipse cx="145" cy="${120+i*20}" rx="12" ry="12"/>`).join('')}</g>`;
  // crown
  const c=o.crown;
  if(c==='crown')s+=`<path d="M70 52 L74 22 L88 40 L100 14 L112 40 L126 22 L130 52Z" fill="#ffd34d" stroke="#e0a800" stroke-width="3"/><circle cx="100" cy="40" r="5" fill="#ff5fa2"/>`;
  if(c==='tiara')s+=`<path d="M74 52 Q100 20 126 52 Q100 42 74 52Z" fill="#e9f3ff" stroke="#9cc3ff" stroke-width="3"/><circle cx="100" cy="33" r="5" fill="#7fd0ff"/>`;
  if(c==='star')s+=`<path transform="translate(100 34) scale(2.6)" d="M0-8 2-2 8-2 3 2 5 8 0 4-5 8-3 2-8-2-2-2Z" fill="#fff36b" stroke="#f4b400" stroke-width=".8"/>`;
  if(c==='flower')s+=`<g transform="translate(130 52)">${[0,72,144,216,288].map(a=>`<circle cx="${10*Math.cos(a*Math.PI/180)}" cy="${10*Math.sin(a*Math.PI/180)}" r="8" fill="#ff8fc8"/>`).join('')}<circle r="6" fill="#ffd34d"/></g>`;
  if(c==='heart')s+=`<path transform="translate(100 30) scale(1.6)" d="M0 8 C-14-2-8-14 0-6 C8-14 14-2 0 8Z" fill="#ff4f9a" stroke="#fff" stroke-width="1.5"/>`;
  if(c==='bow'||(hs==='curly'&&c!=='bow'))s+=`<path d="M100 38 l18-12 v24z M100 38 l-18-12 v24z" fill="#ff4f9a"/><circle cx="100" cy="38" r="6" fill="#d8327d"/>`;
  if(c==='snowtiara')s+=`<g stroke="#bfe6ff" stroke-width="4" stroke-linecap="round"><path d="M88 48 L100 26 L112 48"/></g><path transform="translate(100 34)" d="M-8 0H8M0-8V8M-6-6 6 6M6-6-6 6" stroke="#fff" stroke-width="3"/>`;
  s+='</g>';return `<svg viewBox="0 0 200 330" xmlns="http://www.w3.org/2000/svg">${s}</svg>`}
function unicorn(m){const rb=['#ff6b8b','#ffb347','#ffe66d','#7ee08a','#6cc6ff','#b28dff'];const mane=m==='rainbow'?rb:[m,m,'#fff',m,m,'#fff'];const body=m==='rainbow'?'#fff':'#fff';
  let s=`<g>`;s+=`<path d="M40 120 Q-5 120 8 175 Q25 150 40 140Z" fill="${mane[0]}"/><path d="M40 125 Q5 140 15 185 Q30 160 42 145Z" fill="${mane[3]}"/>`;
  [[62,'#f1e6ff'],[82,'#fff'],[130,'#f1e6ff'],[150,'#fff']].forEach(([x,c])=>s+=`<rect x="${x}" y="150" width="16" height="62" rx="8" fill="${c}"/><rect x="${x}" y="200" width="16" height="12" rx="4" fill="#d9a7ff"/>`);
  s+=`<ellipse cx="108" cy="140" rx="70" ry="40" fill="${body}" stroke="#eadcff" stroke-width="3"/>`;
  s+=`<path d="M150 125 Q160 70 180 55 L205 70 Q195 100 175 140Z" fill="${body}"/><ellipse cx="200" cy="72" rx="34" ry="24" fill="${body}" stroke="#eadcff" stroke-width="3"/>`;
  s+=`<path d="M196 50 L212 4 L214 52Z" fill="#ffd34d" stroke="#f0b400" stroke-width="2"/><path d="M200 38 L212 34 M203 26 L213 22" stroke="#f0b400" stroke-width="2"/>`;
  s+=`<circle cx="208" cy="68" r="5" fill="#3a2340"/><circle cx="209.5" cy="66.5" r="1.6" fill="#fff"/><ellipse cx="218" cy="82" rx="6" ry="4" fill="#ffb3cf"/><path d="M180 50 l8-14 6 16z" fill="#fff" stroke="#eadcff"/>`;
  mane.forEach((c,i)=>s+=`<circle cx="${178-i*6}" cy="${52+i*14}" r="13" fill="${c}"/>`);s+='</g>';
  return `<svg viewBox="-10 0 250 220" xmlns="http://www.w3.org/2000/svg">${s}</svg>`}

const _person=person;person=function(o){let s=_person(o);if(o.boy)s=s.replace(/<path d="M73 92[^>]*\/>/,'').replace('<circle cx="100" cy="95" r="48"','<path d="M52 88 Q50 60 60 50 L148 50 Q152 62 148 88Z" fill="'+(o.hair||'#6b4a2a')+'"/><circle cx="100" cy="95" r="48"');return s};
const SAVE=JSON.parse(localStorage.getItem('zpc')||'{}');SAVE.dress=SAVE.dress||'#ff8fc8';SAVE.crown=SAVE.crown||'crown';SAVE.hair=SAVE.hair||'#7a4a2a';SAVE.uni=SAVE.uni||'rainbow';SAVE.stk=SAVE.stk||0;SAVE.party=SAVE.party||['peach','elsa','anna'];
const save=()=>localStorage.setItem('zpc',JSON.stringify(SAVE));
const zoe=()=>({kid:1,skin:SKIN.l,hair:SAVE.hair||'#7a4a28',hs:'curly',dress:SAVE.dress,dress2:'#fff3fb',crown:SAVE.crown,eye:'#6b3a1a'});
const FR={peach:{n:'Princess Peach',o:{skin:SKIN.l,hair:'#ffd560',hs:'long',dress:'#ff9cc9',dress2:'#ff6fae',crown:'crown'},v:'f_peach',fx:'💗'},
  rosa:{n:'Princess Rosalina',o:{skin:SKIN.l,hair:'#f6efc8',hs:'swoop',dress:'#7fd6e8',dress2:'#b6eef7',crown:'star',wand:1,star:1},v:'f_rosa',fx:'⭐'},
  elsa:{n:'Elsa',o:{skin:SKIN.l,hair:'#f3f1ea',hs:'braid',dress:'#9fd8ff',dress2:'#e3f6ff',crown:'snowtiara',snow:1},v:'f_elsa',fx:'❄️'},
  anna:{n:'Anna',o:{skin:SKIN.l,hair:'#c8572a',hs:'braids2',dress:'#3f6fb5',dress2:'#e85d8a',crown:'flower',freck:1},v:'f_anna',fx:'🌸'},
  dad:{n:'Daddy',o:{skin:SKIN.l,hair:'#6b4a2a',hs:'short',boy:1,dress:'#57c785',dress2:'#c8f7d0',gown:false,pants:'#3f6fb5',shoe:'#5a3a22'},v:'f_dad',fx:'💚'},
  alex:{n:'Alex',o:{kid:1,skin:SKIN.l,hair:'#3a2416',hs:'short',boy:1,dress:'#1e8a96',dress2:'#e8b84a',gown:false,pants:'#2c4a7a',shoe:'#8b5a2e'},v:'f_alex',fx:'⚽'},
  mom:{n:'Mommy',o:{skin:SKIN.l,hair:'#5a3a22',hs:'long',dress:'#b28dff',dress2:'#e0d0ff',gown:false,shoe:'#7a52c7'},v:'f_mom',fx:'💜'},
  gail:{n:'Grandma Gail',o:{skin:SKIN.l,hair:'#d8d8de',hs:'bun',dress:'#5fc3a8',dress2:'#bff0e2',gown:false,glasses:1,shoe:'#2f8f77'},v:'f_gail',fx:'🌷'},
  gammy:{n:'Gammy',o:{skin:SKIN.l,hair:'#e8d4a8',hs:'short',dress:'#ff9a76',dress2:'#ffd6c6',gown:false,shoe:'#e0663a'},v:'f_gammy',fx:'🌺'},
  amanda:{n:'Teacher Amanda',o:{skin:SKIN.m,hair:'#3b2a20',hs:'pony',dress:'#ffcf4d',dress2:'#fff0b8',gown:false,glasses:1,shoe:'#c48d00'},v:'f_amanda',fx:'🍎'},
  kids:{n:'KiddieKlub friends',grp:[{kid:1,skin:SKIN.t,hair:'#2a1a12',hs:'pony',dress:'#6cc6ff',dress2:'#c9ecff',gown:false,crown:'bow'},{kid:1,skin:SKIN.d,hair:'#1a1210',hs:'short',dress:'#7ee08a',dress2:'#d2f7d8',gown:false}],v:'f_kids',fx:'🎈'}};
const FRK=Object.keys(FR);

// ================= stage =================
const st=document.getElementById('stage'),bgEl=document.getElementById('bg');let W=1200,H=800;
function fit(){const a=innerWidth/innerHeight;if(a>=1.3){H=800;W=Math.round(800*a)}else{W=1040;H=Math.round(1040/a)}const k=innerWidth/W;st.style.width=W+'px';st.style.height=H+'px';st.style.transform=`scale(${k})`;if(cur&&SCR[cur].fit)SCR[cur].fit()}
const el=(t,p,css,html)=>{const e=document.createElement(t);if(css)e.style.cssText=css;if(html!=null)e.innerHTML=html;(p||st).appendChild(e);return e};
const tap=(e,fn)=>{e.addEventListener('pointerdown',ev=>{ev.preventDefault();ev.stopPropagation();e.classList.add('pr');setTimeout(()=>e.classList.remove('pr'),140);fn(ev)})};
function btn(p,html,css,fn){const b=el('div',p,css,html);b.className='btn';tap(b,()=>{AUD.sfx('pop');fn()});return b}
function chr(p,o,x,y,h,cls){const d=el('div',p,`left:${x-h*.3}px;top:${y-h}px;width:${h*.6}px;height:${h}px`,person(o));d.className='ch '+(cls||'');return d}
function grpChr(p,k,x,y,h,cls){const f=FR[k];if(f.grp){const w=el('div',p,`position:absolute;left:${x-h*.45}px;top:${y-h}px;width:${h*.9}px;height:${h}px`);w.className='ch '+(cls||'');
  f.grp.forEach((o,i)=>{const c=el('div',w,`position:absolute;left:${i*h*.36}px;top:${h*.12}px;width:${h*.54}px;height:${h*.88}px`,person(o))});return w}return chr(p,f.o,x,y,h,cls)}
function stagePt(ev){const r=st.getBoundingClientRect(),k=r.width/W;return [(ev.clientX-r.left)/k,(ev.clientY-r.top)/k]}
function burst(p,x,y,chars,n){for(let i=0;i<(n||8);i++){const a=Math.random()*6.28,r=80+Math.random()*120;const f=el('div',p,`left:${x-28}px;top:${y-28}px;--dx:${Math.cos(a)*r}px;--dy:${Math.sin(a)*r-60}px;animation-delay:${i*.03}s`,chars[i%chars.length]);f.className='fx';setTimeout(()=>f.remove(),1300)}}
function anim(e,c){e.classList.remove(c);void e.offsetWidth;e.classList.add(c);setTimeout(()=>e.classList.remove(c),900)}
function stickerUp(p){SAVE.stk++;save();updStk();AUD.sfx('fanfare');setTimeout(()=>AUD.say('sticker'),300);burst(p,W/2,H/2,['🌟','💖','✨','🦄','👑'],20)}
let stkEl;function updStk(){if(stkEl)stkEl.innerHTML='🌟 '+SAVE.stk}

// ================= screens =================
const SCR={};let cur=null,timers=[];
let prevScr=null;function go(k){if(k!=='title'){SAVE.scr=k;try{save()}catch(e){}}timers.forEach(clearInterval);timers=[];if(cur&&SCR[cur].leave)SCR[cur].leave();prevScr=cur;cur=k;bgEl.style.background='';st.innerHTML='';const s=SCR[k];bgEl.style.backgroundImage=`url(${DATA.bg[s.bg]})`;
  const root=el('div',st,'position:absolute;top:0;right:0;bottom:0;left:0');s.show(root);if(k!=='title'){stkEl=el('div',root);stkEl.id='stk';updStk()}
  if(k!=='title'&&k!=='hub')btn(root,'🏰','',()=>go('hub')).classList.add('back');}
addEventListener('pointerdown',ev=>{if(!cur)return;const [x,y]=stagePt(ev);if(cur!=='ride')burst(st,x,y,['✨'],3)},{passive:true});

SCR.title={bg:'castle',show(r){AUD.music('home');const t=el('div',r,'','Zoe\'s Princess Castle');t.id='ttl';t.style.whiteSpace='nowrap';t.style.fontSize=Math.min(110,W/13|0)+'px';
  const u=el('div',r,`position:absolute;left:${W*.08}px;top:${H-470}px;width:500px;height:440px`,unicorn(SAVE.uni));u.className='bob';
  el('div',u,'position:absolute;left:150px;top:-40px;width:160px;height:260px',person(zoe()));
  chr(r,FR.peach.o,W*.62,H-40,330,'bob');chr(r,FR.elsa.o,W*.76,H-30,330,'bob').style.animationDelay='.4s';chr(r,FR.anna.o,W*.9,H-36,320,'bob').style.animationDelay='.8s';
  const p=btn(r,'▶️',`left:${W/2-110}px;top:180px;width:220px;height:150px;font-size:110px;z-index:20`,()=>{AUD.say('hizoe');go(SAVE.scr&&SCR[SAVE.scr]&&SAVE.scr!=='title'?SAVE.scr:'hub')});p.classList.add('pulse')}};

SCR.hub={bg:'castle',show(r){AUD.music('home');
  chr(r,zoe(),W*.12,H-40,400,'bob');
  const items=[['🎂','bday','bd'],['🦄','ride','ride'],['🏇','race','race'],['🚌','bus','bus'],['🏫','school','school'],['🐱','kitty','kit'],['💃','ball','ball'],['🫖','tea','tea'],['👗','dress','dress'],['🛏️','bed','bed'],['💌','friends','friends']];
  const cols=4,bw=200,bh=172,gx=24,gy=26,x0=Math.max(W*.24,W-30-(cols*bw+(cols-1)*gx)),tw=cols*bw+(cols-1)*gx,x1=x0+((W-30-x0)-tw)/2,y0=(H-(3*bh+2*gy))/2+50;
  items.forEach(([e,k,v],i)=>{const b=btn(r,e,`left:${x1+(i%cols)*(bw+gx)}px;top:${y0+(i/cols|0)*(bh+gy)}px`,()=>{AUD.say(v);go(k)});b.classList.add('hub');b.style.width=bw+'px';b.style.height=bh+'px';b.style.fontSize='96px';b.dataset.k=k;if(k==='bday'&&!(SAVE.bd&&SAVE.bd.day===TODAY&&SAVE.bd.open.length===3))b.classList.add('pulse')});
  const m=btn(r,AUD.muted?'🔇':'🔊','left:24px;top:22px;width:110px;height:100px;font-size:56px',()=>{m.innerHTML=AUD.toggle()?'🔇':'🔊'})}};

SCR.friends={bg:'castle',show(r){AUD.music('home');setTimeout(()=>AUD.say('friends'),200);
  const cols=6,rows=Math.ceil(FRK.length/cols),cw=Math.min(210,(W-200)/cols),ch=Math.min(300,(H-170)/rows-20),x0=(W-cols*cw)/2,y0=150;
  FRK.forEach((k,i)=>{const x=x0+(i%cols)*cw+cw/2,y=y0+(i/cols|0)*(ch+20)+ch;
    const card=el('div',r,`position:absolute;left:${x-cw/2+6}px;top:${y-ch}px;width:${cw-12}px;height:${ch}px;border-radius:30px;background:rgba(255,255,255,.75);box-shadow:0 6px 16px rgba(0,0,0,.15)`);
    const c=grpChr(r,k,x,y-28,ch-58);const badge=el('div',r,`position:absolute;left:${x+cw/2-60}px;top:${y-ch+6}px;font-size:46px`,SAVE.party.includes(k)?'💖':'');
    el('i',card,`position:absolute;left:4px;right:4px;bottom:8px;text-align:center;font-style:normal;font-weight:800;font-size:${Math.max(13,cw*.1|0)}px;line-height:1.1;color:#7b3fa0`,FR[k].n);
    const hit=el('div',r,`position:absolute;left:${x-cw/2+6}px;top:${y-ch}px;width:${cw-12}px;height:${ch}px;cursor:pointer`);
    tap(hit,()=>{AUD.say(FR[k].v);timers.push(setTimeout(()=>{if(cur==='friends')AUD.say('fl_'+k)},AUD.dur(FR[k].v)*1000+300));AUD.sfx('sparkle');anim(c,'hop');burst(r,x,y-ch*.6,[FR[k].fx,'✨','💖'],10);
      if(!SAVE.party.includes(k)){SAVE.party.push(k);if(SAVE.party.length>5)SAVE.party.shift();save();r.innerHTML='';SCR.friends.redraw(r)}})});},
  redraw(r){go('friends')}};
SCR.friends.redraw=function(){const keep=AUD.say;AUD.say=()=>{};go('friends');AUD.say=keep};

SCR.ball={bg:'ballroom',show(r){AUD.music('ball');const lights=el('div',r,'position:absolute;top:0;right:0;bottom:0;left:0;pointer-events:none;mix-blend-mode:screen;opacity:0;transition:opacity .4s');let on=false,hue=0;
  timers.push(setInterval(()=>{hue=(hue+40)%360;lights.style.background=`radial-gradient(circle at 30% 30%,hsla(${hue},90%,70%,.45),transparent 40%),radial-gradient(circle at 70% 40%,hsla(${hue+120},90%,70%,.45),transparent 40%)`},400));
  const crew=[['zoe',zoe()]].concat(sceneParty().map(k=>[k,null]));const kits=dressedKits().slice(0,2);const n=crew.length+kits.length,sp=(W-160)/n;
  kits.forEach((k,j)=>{const x=80+sp*(crew.length+j+.5);kitChr(r,k,x,H-20,230,'dance').style.animationDelay=(j*.2)+'s'});
  crew.forEach(([k,o],i)=>{const x=80+sp*(i+.5),y=H-30-(i%2)*30,h=k==='zoe'?380:340;const c=o?chr(r,o,x,y,h,'dance'):grpChr(r,k,x,y,h,'dance');c.style.animationDelay=(i*.15)+'s';
    tap(c,()=>{AUD.sfx('magic');c.classList.remove('dance');anim(c,'spin');setTimeout(()=>c.classList.add('dance'),850);burst(r,x,y-h*.6,[k==='zoe'?'👑':FR[k].fx,'✨'],10)})});
  btn(r,'🪩',`left:${W-150}px;top:130px;width:120px;height:110px;font-size:70px`,()=>{on=!on;lights.style.opacity=on?1:0;AUD.sfx('sparkle')});
  let taps=0;r.addEventListener('pointerdown',()=>{if(++taps===12)stickerUp(r)})}};

SCR.tea={bg:'tea',show(r){AUD.music('home');
  const guests=sceneParty().slice(0,4);const pos=[[W*.14,H-20],[W*.86,H-20],[W*.27,H*.63],[W*.73,H*.63]];
  const cs=guests.map((k,i)=>grpChr(r,k,pos[i][0],pos[i][1],i<2?360:250));
  dressedKits().slice(0,2).forEach((k,j)=>cs.push(kitChr(r,k,[W*.38,W*.62][j],H*.62,150)));const z=chr(r,zoe(),W*.5,H*.55,200);
  const tray=el('div',r,`position:absolute;left:${W/2-390}px;bottom:16px;width:780px;height:130px;border-radius:65px;background:rgba(255,255,255,.85);box-shadow:0 6px 16px rgba(0,0,0,.2);display:flex;justify-content:space-around;align-items:center;font-size:84px;z-index:20`);
  let placed=0,served=0;const spots=[[.36,.66],[.44,.70],[.52,.68],[.60,.70],[.66,.65],[.40,.60],[.56,.61],[.48,.63]];
  ['🧁','🍰','🍪','🫖','🍓','🍩'].forEach(f=>{const b=el('div',tray,'cursor:pointer;padding:0 6px',f);tap(b,()=>{AUD.sfx('pop');const s=spots[placed%spots.length];placed++;
    const it=el('div',r,`left:${W*s[0]-45}px;top:${H*s[1]-50}px;transition:transform .2s`,f);it.className='item';anim(it,'hop');
    tap(it,()=>{const gi=served%Math.max(1,cs.length);const g=cs[gi]||z;AUD.sfx('yum');if(served%2===0)AUD.say('yum');anim(g,'hop');const gr=g.getBoundingClientRect(),sr=st.getBoundingClientRect(),k=sr.width/W;
      burst(r,(gr.left-sr.left+gr.width/2)/k,(gr.top-sr.top+gr.height*.3)/k,['💖','😋','✨'],8);it.remove();served++;if(served===6)stickerUp(r)})})})}};

SCR.dress={bg:'castle',show(r){AUD.music('home');let z;const draw=()=>{if(z)z.remove();z=chr(r,zoe(),W/2,H-20,560);z.classList.add('bob')};draw();
  const dresses=['#ff8fc8','#b28dff','#7fd6e8','#ffd34d','#ff6b6b','#7ee08a','#ffffff','#3f6fb5'];
  dresses.forEach((c,i)=>{const s=el('div',r,`left:${W*.08+(i%2)*120}px;top:${150+(i/2|0)*125}px;background:${c}`);s.className='sw'+(SAVE.dress===c?' sel':'');
    tap(s,()=>{SAVE.dress=c;save();r.querySelectorAll('.sw.d').forEach(x=>x.classList.remove('sel'));s.classList.add('sel');draw();AUD.sfx('sparkle');burst(r,W/2,H/2,['✨','💖'],8)});s.classList.add('d')});
  const crowns=['crown','tiara','star','heart','flower','bow'];
  crowns.forEach((c,i)=>{const b=el('div',r,`position:absolute;left:${W*.92-230+(i%2)*120}px;top:${130+(i/2|0)*150}px;width:110px;height:140px;border-radius:24px;background:rgba(255,255,255,.85);cursor:pointer;overflow:hidden;${SAVE.crown===c?'outline:8px solid #ff5fb4':''}`,`<div style="width:110px;height:180px;margin-top:-6px">${person({kid:0,hair:SAVE.hair,crown:c,dress:'transparent',dress2:'transparent'}).replace('viewBox="0 0 200 330"','viewBox="40 0 120 150"')}</div>`);
    tap(b,()=>{SAVE.crown=c;save();AUD.sfx('magic');go('dress')})});
  ['#7a4a2a','#2a1a12','#ffd560','#c8572a'].forEach((c,i)=>{const s=el('div',r,`left:${W*.08+i*80}px;top:${H-120}px;width:70px;height:70px;background:${c}`);s.className='sw'+(SAVE.hair===c?' sel':'');tap(s,()=>{SAVE.hair=c;save();go('dress')})});
  const tw=btn(r,'💫',`left:${W/2+170}px;top:${H-190}px;width:150px;height:140px;font-size:84px`,()=>{anim(z,'spin');AUD.say('pretty');burst(r,W/2,H/2,['💖','✨','👑','🌸'],16);if(!SAVE.tw){SAVE.tw=1;save();stickerUp(r)}})}};

SCR.bed={bg:'bedroom',show(r){AUD.music('home');const crew=[['zoe',zoe()]].concat(sceneParty().slice(0,3).map(k=>[k,null]));
  const cs=crew.map(([k,o],i)=>{const x=W*.12+i*W*.13,y=H-30;return o?chr(r,o,x,y,320):grpChr(r,k,x,y,300)});
  const night=el('div',r,'opacity:0');night.className='night';const zz=[];let dark=false;
  const b=btn(r,'🌙',`left:${W-170}px;top:130px;width:140px;height:130px;font-size:80px;z-index:30`,()=>{dark=!dark;night.style.opacity=dark?1:0;b.innerHTML=dark?'☀️':'🌙';
    AUD.music(dark?'lull':'home');if(dark){AUD.say('bed');cs.forEach((c,i)=>{c.style.transition='transform .8s';c.style.transform='rotate(-6deg)';const z=el('div',r,`position:absolute;left:${parseFloat(c.style.left)+40}px;top:${parseFloat(c.style.top)-20}px;font-size:56px;z-index:25`,'💤');z.className='bob';zz.push(z)});
      for(let i=0;i<14;i++){const s=el('div',r,`position:absolute;left:${Math.random()*W}px;top:${Math.random()*H*.5}px;font-size:${30+Math.random()*30}px;z-index:25`,'⭐');s.className='pulse';s.style.animationDelay=Math.random()+'s';zz.push(s)}
      if(!SAVE.bed){SAVE.bed=1;save();setTimeout(()=>stickerUp(r),2500)}}
    else{cs.forEach(c=>c.style.transform='');zz.splice(0).forEach(z=>z.remove());AUD.sfx('chime')}});
  cs.forEach(c=>tap(c,()=>{anim(c,'hop');AUD.sfx('chime');const rr=c.getBoundingClientRect(),sr=st.getBoundingClientRect(),k=sr.width/W;burst(r,(rr.left-sr.left+rr.width/2)/k,(rr.top-sr.top)/k+60,['💖','🤗'],6)}))},
  leave(){}};

// ---- unicorn ride ----
SCR.ride={bg:'meadow',show(r){AUD.music('home');setTimeout(()=>AUD.say('pickuni'),900);
  const cols=['rainbow','#ff8fc8','#b28dff','#6cc6ff','#7ee08a','#ffd34d'];const cw=Math.min(300,(W-200)/3);
  cols.forEach((c,i)=>{const x=(W-3*cw)/2+(i%3)*cw,y=150+(i/3|0)*300;const card=el('div',r,`position:absolute;left:${x+10}px;top:${y}px;width:${cw-20}px;height:270px;border-radius:36px;background:rgba(255,255,255,.8);cursor:pointer;box-shadow:0 8px 0 #e58cc4;${SAVE.uni===c?'outline:8px solid #ff5fb4':''}`,`<div style="width:100%;height:100%;padding:16px">${unicorn(c)}</div>`);card.firstChild.firstChild.style.cssText='width:100%;height:100%';
    tap(card,()=>{SAVE.uni=c;save();AUD.sfx('magic');ride(r)})})}};
function ride(r){r.innerHTML='';const back=btn(r,'🏰','',()=>go('hub'));back.classList.add('back');stkEl=el('div',r);stkEl.id='stk';updStk();
  AUD.say('tapjump');const cv=el('canvas',r);r.insertBefore(cv,r.firstChild);const dpr=Math.min(2,devicePixelRatio||1);
  const g=cv.getContext('2d');const bg=new Image();bg.src=DATA.bg.meadow;bgEl.style.backgroundImage='none';bgEl.style.background='#a8dcf7';
  const ui=new Image();ui.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(unicorn(SAVE.uni));const zi=new Image();zi.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(person(zoe()));
  let rect,cw,ch;const size=()=>{rect=cv.getBoundingClientRect();cw=cv.width=Math.round(rect.width*dpr);ch=cv.height=Math.round(rect.height*dpr)};size();
  const GY=H-110,ux=W*.22;let y=0,vy=0,jumps=0,sc=0,got=0,goal=15,items=[],trail=[],done=false,t0=performance.now(),last=t0,spawn=0;
  const cnt=el('div',r,`position:absolute;left:${W/2-150}px;top:24px;width:300px;height:90px;border-radius:45px;background:rgba(255,255,255,.85);font-size:52px;color:#c2378f;display:flex;align-items:center;justify-content:center`,'');
  const upd=()=>{cnt.innerHTML='⭐'.repeat(0)+got+' / '+goal};upd();
  r.addEventListener('pointerdown',()=>{if(done)return;if(jumps<2){vy=-1250+(jumps*150);jumps++;AUD.sfx('jump')}});
  function frame(now){if(cur!=='ride'||!cv.isConnected)return;const dt=Math.min(.04,(now-last)/1000);last=now;sc+=dt*260;
    vy+=2600*dt;y+=vy*dt;if(y>0){y=0;vy=0;jumps=0}
    spawn-=dt;if(spawn<=0&&!done){spawn=.9+Math.random()*.6;const hi=Math.random();items.push({x:W+80,y:GY-120-hi*380,k:Math.random()<.6?'⭐':'💖',ph:Math.random()*6})}
    const k=cw/W;g.setTransform(k,0,0,k,0,0);
    if(bg.complete&&bg.naturalWidth){const bh=H,bw=bh*bg.naturalWidth/bg.naturalHeight;let ox=-(sc*.5)%(bw*2);for(let x=ox;x<W;x+=bw*2){g.drawImage(bg,x,0,bw,bh);g.save();g.translate(x+bw*2,0);g.scale(-1,1);g.drawImage(bg,0,0,bw,bh);g.restore()}}
    const uy=GY+y;trail.push([ux-40,uy-130]);if(trail.length>26)trail.shift();
    const rb=['#ff6b8b','#ffb347','#ffe66d','#7ee08a','#6cc6ff','#b28dff'];rb.forEach((c,j)=>{g.strokeStyle=c;g.lineWidth=9;g.globalAlpha=.75;g.beginPath();trail.forEach((p,i)=>{const px=p[0]-(trail.length-i)*14,py=p[1]+j*9-20;i?g.lineTo(px,py):g.moveTo(px,py)});g.stroke()});g.globalAlpha=1;
    const bob=y===0?Math.sin(now/90)*5:0;
    if(zi.complete)g.drawImage(zi,ux-50,uy-300+bob,130,215);if(ui.complete)g.drawImage(ui,ux-130,uy-210+bob,250,220);
    g.font='80px sans-serif';g.textAlign='center';g.textBaseline='middle';
    items=items.filter(it=>{it.x-=dt*330;const iy=it.y+Math.sin(now/300+it.ph)*14;
      if(Math.hypot(it.x-(ux+20),iy-(uy-140))<130){got++;upd();AUD.sfx('chime');if(!AUD.count(got,got===1)&&got%3===0)AUD.say(it.k==='⭐'?'star':'heart');burst(r,it.x,iy,[it.k,'✨'],6);if(got>=goal)finish();return false}
      g.fillText(it.k,it.x,iy);return it.x>-100});
    requestAnimationFrame(frame)}
  function finish(){if(done)return;done=true;AUD.music('ball');setTimeout(()=>AUD.say('great'),200);stickerUp(r);
    setTimeout(()=>{const again=btn(r,'🔁',`left:${W/2-280}px;top:${H/2-90}px;width:230px;height:190px;font-size:110px`,()=>go('ride'));again.classList.add('pulse');btn(r,'🏰',`left:${W/2+50}px;top:${H/2-90}px;width:230px;height:190px;font-size:110px`,()=>go('hub'))},1500)}
  SCR.ride.fit=size;requestAnimationFrame(frame)}
SCR.ride.leave=()=>{bgEl.style.background='';SCR.ride.fit=null};

addEventListener('resize',fit);addEventListener('orientationchange',()=>setTimeout(fit,200));
document.addEventListener('gesturestart',e=>e.preventDefault());
fit();go(new URLSearchParams(location.search).get('s')||'title');
window.__Z={go,SAVE};

window.hubSave=function(){try{save()}catch(e){}};addEventListener('pagehide',window.hubSave);
