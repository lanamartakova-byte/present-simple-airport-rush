/* Focused transition model using the existing fake DOM. No rendering claims. */
const fs=require('fs'),cp=require('child_process');
let helper=fs.readFileSync('scripts/test-reliability.cjs','utf8');
helper=helper.slice(0,helper.indexOf('(async()=>{await resources();'));
helper=helper.replace("get isConnected(){return !!this.parentElement || this.tagName==='BODY';}","get isConnected(){return this.tagName==='BODY'||!!this.parentElement?.isConnected;}");
eval(helper+String.raw`
const source=(rev,file)=>rev?cp.execFileSync('git',['show',rev+':'+file],{encoding:'utf8'}):fs.readFileSync(file,'utf8');
async function model(rev,mode,latency=100){
 clock.timers.clear();clock.now=100000;
 const ctx=environment();let requests=0,decodes=0,overlays=0;const fetched=new Set();
 const oldSet=Element.prototype.setAttribute,oldSrc=Object.getOwnPropertyDescriptor(Element.prototype,'src'),oldDecode=Element.prototype.decode,oldAnimate=Element.prototype.animate;
 Object.defineProperty(Element.prototype,'src',{configurable:true,get(){return this.attrs.src;},set(url){this.attrs.src=url;this.complete=false;this.naturalWidth=0;const key=new URL(url,ctx.location.href).href;const cached=fetched.has(key);if(!cached){requests++;fetched.add(key);}clock.set(()=>{this.complete=true;this.naturalWidth=100;this.emit('load');if(this.onload)this.onload();},cached?0:latency);}});
 Element.prototype.setAttribute=function(k,v){if(k==='src')this.src=v;else oldSet.call(this,k,v);};
 Element.prototype.decode=function(){decodes++;return new Promise(resolve=>clock.set(resolve,8));};
 Element.prototype.animate=function(frames,options){const a={cancel(){}};clock.set(()=>a.onfinish?.(),options.duration);return a;};
 ctx.requestAnimationFrame=fn=>clock.set(fn,16);
 const append=ctx.document.body.append.bind(ctx.document.body);ctx.document.body.append=(...nodes)=>{overlays+=nodes.filter(n=>n.className==='resource-recovery').length;append(...nodes);};
 for(const name of ['data','security-data','questions-data'])runCode(ctx,source(rev,'js/'+name+'.js'));
 const app=ctx.AirportRush;app.audio={playEffect(){},unlock(){}};app.router={show(){}};
 const startupBegin=clock.now;
 if(rev==='281276d'){
  const appSource=source(rev,'js/app.js');const preload=appSource.slice(appSource.indexOf('  // Use the same literal'),appSource.indexOf('  const screens ='));
  runCode(ctx,preload+"\npreloadScene('"+mode+"').then(()=>{window.scenePrepared=true;requestAnimationFrame(()=>requestAnimationFrame(()=>laterImages['"+mode+"'].forEach(url=>preloadImage(url).catch(()=>{}))));}); ");
  while(!ctx.scenePrepared&&clock.now-startupBegin<13000)await clock.tick(1);
 }else runCode(ctx,source(rev,'js/resources.js'));
 runCode(ctx,source(rev,'js/ui.js'));runCode(ctx,source(rev,'js/'+mode+'.js'));
 const shell=new Element();shell.className='app-shell';ctx.document.body.append(shell);const hud=new Element();hud.setAttribute('id','screen-hud');const screen=new Element();shell.append(hud,screen);
 const begin=clock.now;const cleanup=app[mode].render(screen);if(mode==='questions'){
 await clock.tick(1000);let panels=[];
 for(let i=0;i<6;i++){
  const before=overlays,q=app.data.gateQuestions[i],form=screen.querySelector('form');
  if(q.type==='build'){
   const pieces=q.cards.map((text,id)=>({text,id}));let answer=q.answer;
   while(pieces.length){const p=pieces.filter(p=>answer.startsWith(p.text)).sort((a,b)=>b.text.length-a.text.length)[0];assert(p);form.emit('click',form.querySelector('[data-card=\"'+p.id+'\"]'));answer=answer.slice(p.text.length).trim();pieces.splice(pieces.indexOf(p),1);}
  }else if(q.type==='choose')form.emit('click',form.querySelector('[data-choice=\"'+q.choices.indexOf(q.answer)+'\"]'));
  else screen.querySelector('input').value=q.answer;
  if(q.type!=='choose')form.emit('submit');await clock.tick(4500);panels.push(overlays-before);
 }
 cleanup();const finalCleanup=app.questions.render(screen,15);await clock.tick(1000);const form=screen.querySelector('form');screen.querySelector('input').value=app.data.gateQuestions[14].answer;form.emit('submit');await clock.tick(4500);assert.equal(screen.querySelector('.questions-complete').hidden,false);finalCleanup();
 clock.timers.clear();Element.prototype.setAttribute=oldSet;Object.defineProperty(Element.prototype,'src',oldSrc);Element.prototype.decode=oldDecode;Element.prototype.animate=oldAnimate;
 console.log(JSON.stringify({version:rev||'candidate',mode,overlayActivations:panels,finalCompletion:true}));if(!rev)assert(panels.every(n=>n===0));return;
 }
 const options=()=>screen.querySelector(mode==='checkin'?'.checkin-baggage':'.security-options');
 const ready=()=>options().querySelectorAll('button').every(b=>!b.disabled)&&options().querySelectorAll('img').every(i=>i.complete&&i.naturalWidth);
 while(!ready()&&clock.now-begin<13000)await clock.tick(1);
 const startup=clock.now-startupBegin;await clock.tick(1000);
 const data=app.data[mode==='checkin'?'checkinQuestions':'securityQuestions'];const times=[],panels=[],counts=[];
 for(let i=0;i<6;i++){
  const before=overlays,req=requests,start=clock.now;
  const b=options().querySelectorAll('button').find(b=>data[i].options[Number(b.dataset[mode==='checkin'?'option':'answer'])]===data[i].answer);
  options().emit('click',b);
  if(mode==='checkin')clock.set(()=>{const g=options().querySelector('.suitcase-group');g.emit('animationend',g,{animationName:'baggage-group-depart'});},2650);
  await clock.tick(mode==='checkin'?2650:3050);
  while(!ready()&&clock.now-start<15000)await clock.tick(1);
  times.push(clock.now-start);panels.push(overlays-before);counts.push(requests-req);
 }
 cleanup();clock.timers.clear();
 Element.prototype.setAttribute=oldSet;Object.defineProperty(Element.prototype,'src',oldSrc);Element.prototype.decode=oldDecode;Element.prototype.animate=oldAnimate;
 console.log(JSON.stringify({version:rev||'candidate',mode,latency,startupModelMs:startup,answerToArtworkReadyModelMs:times,overlayActivations:panels,networkRequestsPerTransition:counts,totalImageRequests:requests,decodeCalls:decodes}));
 if(!rev){assert(panels.every(n=>n===0));assert(counts.every(n=>n===0));}
}
async function recoveryRegression(){
 clock.timers.clear();const ctx=environment();ctx.requestAnimationFrame=fn=>clock.set(fn,16);runCode(ctx,fs.readFileSync('js/resources.js','utf8'));
 const r=ctx.AirportRush.resources;let decodeCount=0;const actual=new Element('img');actual.src='actual';actual.decode=()=>{decodeCount++;return Promise.resolve();};ctx.document.body.append(actual);
 await r.displayed(actual);await r.displayed(actual);assert.equal(decodeCount,1);
 actual.src='changed';await r.displayed(actual);assert.equal(decodeCount,2);
 const a=r.load('same');const b=r.load('http://localhost/same');assert.equal(a,b);await a;
 const warm=r.artwork('same');assert.equal(warm,r.artwork('same'));ctx.document.body.append(warm);assert.notEqual(warm,r.artwork('same'));warm.remove();assert.equal(warm,r.artwork('same'));
 let release;const waiting=r.guard('slow',()=>new Promise(resolve=>release=resolve));await clock.tick(749);assert.equal(ctx.document.body.querySelector('.resource-recovery'),null);await clock.tick(1);assert(ctx.document.body.querySelector('.resource-recovery'));release();assert.equal(await waiting,true);assert.equal(ctx.document.body.querySelector('.resource-recovery'),null);
 let networkOK=false,earned=1;const failure=r.guard('failure',()=>networkOK?Promise.resolve():Promise.reject(Error()));await flush();const panel=ctx.document.body.querySelector('.resource-recovery');assert(panel);assert.equal(panel.querySelector('button').hidden,false);networkOK=true;panel.emit('click',panel.querySelector('button'));assert.equal(await failure,true);assert.equal(earned,1);
 console.log('PASS stable-element decode reuse, changed-src validation, canonical cache, decoded baggage element reuse, delayed feedback, genuine failure Retry with retained result');
}
(async()=>{await recoveryRegression();for(const rev of ['281276d','b665f9d',null])for(const mode of ['checkin','security','questions'])await model(rev,mode);})().catch(error=>{console.error(error);process.exitCode=1;});
`);
