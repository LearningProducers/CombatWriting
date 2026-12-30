// reply_record_check.js: a reply is kept with the model that gave it, and an
// error never replaces a reply.
//
// Runs the REAL <script> of index.html, whole and unedited, on the stand-in
// page of tests/page_lift.js (lift.whole). Every request is held open until
// the check answers it. No key, no network, no browser. The key, the models,
// the replies and every text are invented.
//
// What it pins:
//   1. The name. After a change of model, a disarm, a reload, a slot load, an
//      export and an import, the card, the .txt, COPY ALL, the copy button
//      and the expanded view name the model that gave the reply. A small edit
//      keeps the name and says (edited). A box emptied or pasted over, a
//      typed text has no record and shows as before. A project from before
//      v41.18 holds no records: its crew replies keep the model name it was
//      saved with. With no such name, Battle says the model was not recorded.
//   2. A failed, cancelled or refused round leaves the last good reply on the
//      page, in storage and in an export. Its message stands beside the box,
//      names the model and the round, and is stored and exported nowhere.
//   3. MEMORY SENT shows what went out, also when the round failed.
//   4. "Partial document analyzed" shows only when the draft went out and was
//      cut.
//   5. A key inside a provider's error text is shown, stored, exported and
//      copied nowhere.
//   6. A crew note from another model is named as that model's.
//   7. With several requests open on one box, a request that ends with no
//      reply gives back the newest text the box held, with its own record: the
//      last reply that landed, or what a person wrote there since.
//
// What it does not pin: how the line beside the box looks, and a real browser.
//
// Run from the repo root:   node tests/reply_record_check.js
// Optional first argument: a path to a different index.html to measure.
// Exit 0 on pass; exit 1 on any failure.

var fs=require('fs'), path=require('path');
var lift=require('./page_lift');
var htmlPath=process.argv[2]||path.join(__dirname,'..','index.html');
var html=fs.readFileSync(htmlPath,'utf8');

var failures=[], finished=false;
process.on('exit',function(code){
  if(!finished&&code===0){console.log('reply_record_check: FAIL (stopped before the verdict)');process.exitCode=1;}
});
function fail(label,why){console.log('FAIL '+label+': '+why);failures.push(label);}
function short(x){var s=JSON.stringify(x);return s&&s.length>260?s.slice(0,260)+'...':s;}
function expect(label,got,want){
  var ok=JSON.stringify(got)===JSON.stringify(want);
  console.log((ok?'PASS ':'FAIL ')+label+': got '+short(got)+(ok?'':', want '+short(want)));
  if(!ok)failures.push(label);
}
async function group(label,fn){
  try{await fn();}catch(e){fail(label,'stopped: '+String(e&&e.message||e));}
}
process.on('unhandledRejection',function(e){fail('a promise the page left unhandled',String(e&&e.message||e));});

var NAMES=['fireGroq','fireGroqCustomPrompt','fireGroqBattle','fireSparring','fireSparringHP','fireBattle','onFC','exportAll','importState','loadSlot','newSession','clearField',
  'saveGroqSlotModel','disarmGroq','abortGroq','removeGroqKey','saveGroqSlotEnabled','copyAllCrew','copyAllBattle','cpfCrewX','cpf','openFieldOverlay','closeFieldOverlay','downloadTxtSummary'];
var SLOTS='cw_slots_v1', KEY='gsk_invented-key-number-1', KEY_TWO='gsk_invented-key-number-2';
function model(id,owner,made){return {id:id,object:'model',created:made,owned_by:owner,active:true,context_window:65536,max_completion_tokens:8192};}
var A=model('openai/gpt-oss-120b','OpenAI',3), A2=model('openai/gpt-oss-20b','OpenAI',2), B=model('qwen/fixture-9b','Qwen',1), MODELS=[A,A2,B];
var GOOD='Invented good reply, long enough to be edited in one small place.';
async function enter(store,session){
  // The mark of a browser that has found Ollama before: the page looks for it at load.
  store.cw_ollama_seen='1';
  var tab=lift.whole(html,store,NAMES,session);
  tab.requests.forEach(function(r){if(/\/models$/.test(r.url))r.answer(200,{data:MODELS});else r.answer(200,{models:[{name:'fixture-offline:8b'}]});});
  await tab.settle(); tab.requests.length=0;
  return tab;
}
async function open(more){
  var tab=await enter(Object.assign({cw_groq_key:KEY,cw_groq_armed:'1',cw_groq_catalog:JSON.stringify(MODELS),
    cw_groq_slot_a_model:A.id,cw_groq_slot_b_model:B.id,cw_groq_slot_a_enabled:'1',cw_groq_slot_b_enabled:'1'},more));
  tab.el('sm').value='Invented draft.'; tab.el('context').value='Invented brief.'; tab.el('final-draft').value='Invented final draft.';
  ['human-notes','fq','sfq','ollama-sparring-hp'].forEach(function(id){tab.el(id).value='Invented question?';});
  tab.app.onFC(); tab.advance(3000); tab.requests.length=0;
  return tab;
}
function calls(tab){return tab.requests.filter(function(r){return /\/chat(\/completions)?$/.test(r.url);});}
function reads(tab){return tab.requests.filter(function(r){return /\/models$/.test(r.url)&&r.open;});}
async function answer(tab,text){calls(tab).pop().answer(200,{choices:[{message:{content:text}}],message:{content:text}});await tab.settle();}
function save(tab){tab.app.onFC();tab.advance(3000);}
function type(tab,text){tab.el('sm').value=text;save(tab);}
function txt(tab){tab.blobs.length=0;tab.app.downloadTxtSummary();return tab.blobs[0];}
function copied(tab,fn){tab.copied=null;fn(tab.el('a button'));return String(tab.copied);}
var LABEL=null, LABEL2=null;

// Each path: the name in the checks, the box, how it is fired, the round's name, where the page shows it.
var PATHS=[
  ['the Sparring rating','r-x1',function(t){return t.app.fireGroq('a');},'Sparring rating round','renderSparring'],
  ['the crew prompt','r-x1',function(t){return t.app.fireGroqCustomPrompt('a');},'Human Processing prompt','renderSparring'],
  ['the Battle round','battle-groq-x1',function(t){return t.app.fireGroqBattle('a','sfq');},'SFQ','renderBattle'],
  ['the offline rating','ollama-sparring-resp',function(t){return t.app.fireSparring();},'Sparring rating round','renderSparring'],
  ['the offline question','ollama-sparring-hp-resp',function(t){return t.app.fireSparringHP();},'Human Processing prompt','renderSparring'],
  ['the offline Battle round','ollama-resp-fq',function(t){return t.app.fireBattle('fq');},'FQ','renderBattle']
];
function offline(name){return /offline/.test(name);}
function beside(tab,box){return tab.el('reply-note-'+box).textContent;}

(async function(){
  var probe=await open(); LABEL=probe.read('getModelLabel')(A.id); LABEL2=probe.read('getModelLabel')(A2.id);

  // 1. The name.
  for(const [name,box,fire,round,render] of PATHS)await group('1. '+name,async function(){
    var tab=await open(), who=offline(name)?'fixture-offline:8b':LABEL, other=offline(name)?'fixture-later:1b':LABEL2;
    fire(tab); await tab.settle(); await answer(tab,GOOD);
    if(name!=='the offline question')tab.el('ollama-sparring-hp').value='';
    save(tab);
    function change(t){ if(offline(name))t.read("ollamaModel='fixture-later:1b'"); else t.app.saveGroqSlotModel('a',A2.id); }
    function names(t){
      // The .txt writes a name in capitals in some places.
      var card=t.read(render)().html, text=txt(t), at=text.indexOf(GOOD), up=text.toUpperCase();
      return [card.indexOf(who)>=0,card.indexOf(other)>=0,up.slice(0,at).indexOf(who.toUpperCase())>=0,up.indexOf(other.toUpperCase())>=0];
    }
    change(tab);
    expect('1. '+name+': the card and the .txt keep the name after a change of model',names(tab),[true,false,true,false]);
    if(!offline(name)){tab.app.disarmGroq();expect('1. '+name+': after a disarm',names(tab),[true,false,true,false]);}
    save(tab);
    var again=await enter(tab.store,tab.session); change(again);
    expect('1. '+name+': after a reload',[again.el(box).value,names(again)],[GOOD,[true,false,true,false]]);
    again.app.newSession(); again.app.loadSlot(0); change(again);
    expect('1. '+name+': after a new session and a slot load',names(again),[true,false,true,false]);
    again.blobs.length=0; again.app.exportAll(); var file=again.blobs[0];
    var fresh=await enter({}); fresh.app.importState({target:{value:'x',files:[{text:file}]}}); change(fresh);
    expect('1. '+name+': after an export and an import',names(fresh),[true,false,true,false]);
  });
  await group('1. the copies and the expanded view',async function(){
    var tab=await open();
    tab.app.fireGroq('a'); await tab.settle(); await answer(tab,GOOD);
    tab.app.fireGroqBattle('a','sfq'); await tab.settle(); await answer(tab,GOOD);
    tab.app.saveGroqSlotModel('a',A2.id);
    var up=LABEL.toUpperCase();
    // Its button is on the page only while the crew is armed.
    expect('1. COPY ALL in Battle',copied(tab,tab.app.copyAllBattle),up+':\n'+GOOD);
    tab.app.disarmGroq();
    expect('1. COPY ALL in Sparring',copied(tab,tab.app.copyAllCrew),up+':\n'+GOOD);
    expect('1. the copy button',copied(tab,function(b){tab.app.cpfCrewX('r-x1','label-x1',b);}),up+':\n'+GOOD);
    tab.app.openFieldOverlay('r-x1','Gemini');
    expect('1. the expanded view',tab.el('field-overlay-label').textContent,LABEL); tab.app.closeFieldOverlay();
    tab.app.openFieldOverlay('battle-groq-x1',LABEL2+' — BATTLE');
    expect('1. the expanded view in Battle',tab.el('field-overlay-label').textContent,up+' — BATTLE');
  });
  await group('1. the record itself',async function(){
    var tab=await open();
    tab.app.fireGroqBattle('a','sfq'); await tab.settle(); await answer(tab,GOOD); save(tab);
    var r=(JSON.parse(tab.store[SLOTS])[0].state.__replies||{})['battle-groq-x1']||{};
    expect('1. a record holds the model id, its label, the stage, the draft version and that it is a reply',[r.model,r.label,r.stage,r.draft,r.reply],[A.id,LABEL,'battle-sfq',null,true]);
    tab.app.fireGroqBattle('a','snratio'); await tab.settle(); await answer(tab,GOOD); save(tab);
    r=(JSON.parse(tab.store[SLOTS])[0].state.__replies||{})['battle-groq-x1']||{};
    expect('1. a round that reads the draft keeps its version',[r.stage,r.draft],['battle-snratio',1]);
  });
  await group('1. edits',async function(){
    var tab=await open(), before=txt(tab);
    tab.app.fireGroq('a'); await tab.settle(); await answer(tab,GOOD);
    var recorded=tab.read('renderSparring')().html;
    tab.el('r-x1').value=GOOD.replace('small','tiny'); save(tab); tab.app.saveGroqSlotModel('a',A2.id);
    expect('1. a small edit keeps the name and says so',[tab.read('renderSparring')().html.indexOf(LABEL+' (edited)')>=0,txt(tab).indexOf(LABEL.toUpperCase()+' (EDITED)')>=0],[true,true]);
    var again=await enter(tab.store,tab.session);
    expect('1. also after a reload',again.read('renderSparring')().html.indexOf(LABEL+' (edited)')>=0,true);
    tab.el('r-x1').value=GOOD; tab.app.onFC();
    expect('1. put back as it was, it is the reply again',tab.read('renderSparring')().html===recorded,true);
    for(const [how,act] of [['pasted over',function(){tab.el('r-x1').value='Something a person pasted from somewhere else.';tab.app.onFC();}],
      ['emptied and typed anew',function(){tab.el('r-x1').value='';tab.app.onFC();tab.el('r-x1').value=GOOD;tab.app.onFC();}],
      ['cleared',function(){tab.app.clearField('r-x1');tab.el('r-x1').value=GOOD;tab.app.onFC();}]]){
      tab=await open(); tab.app.fireGroq('a'); await tab.settle(); await answer(tab,GOOD);
      act(); tab.app.saveGroqSlotModel('a',A2.id); save(tab);
      var html1=tab.read('renderSparring')().html;
      expect('1. a box '+how+' has no record and shows today\'s label',[html1.indexOf(LABEL)>=0,html1.indexOf(LABEL2)>=0],[false,true]);
    }
  });
  await group('1. line ends',async function(){
    var tab=await open(), reply=[1,2,3,4,5,6,7,8,9].map(function(n){return 'Invented line '+n+'.';}).join('\r\n');
    tab.app.fireGroq('a'); await tab.settle(); await answer(tab,reply); save(tab); tab.app.saveGroqSlotModel('a',A2.id);
    var card=tab.read('renderSparring')().html;
    expect('1. a reply with other line ends is still the reply as given',[card.indexOf(LABEL)>=0,/edited/.test(card)],[true,false]);
  });
  await group('1. an older project',async function(){
    var state={sm:'Old draft','r-x1':'Old reply.','label-x1':'My own label','battle-groq-x1':'Old battle reply.','ollama-sparring-resp':'Old offline reply.'};
    var store={}; store[SLOTS]=JSON.stringify([{state:state,title:'Old',ts:'Dec 1, 2026, 9:00 AM',u:1}]);
    var tab=await enter(Object.assign(store,{cw_groq_catalog:JSON.stringify(MODELS),cw_groq_slot_a_model:A2.id}));
    var card=tab.read('renderSparring')().html;
    expect('1. an older project with no record shows as before',[card.indexOf('My own label')>=0,card.indexOf(LABEL2)>=0,card.indexOf('Old reply.')>=0,copied(tab,tab.app.copyAllCrew)],[true,true,true,'MY OWN LABEL:\nOld reply.']);
    state.__replies={'r-x1':{model:'x',label:'<img src=x>',stage:5,reply:'yes'},'sm':{model:'x',label:'Nobody',stage:'x',draft:1,reply:true}};
    store[SLOTS]=JSON.stringify([{state:state,title:'Old',ts:'Dec 1, 2026, 9:00 AM',u:1}]);
    tab=await enter(Object.assign({},store));
    expect('1. a record of the wrong shape is no record',[tab.read('renderSparring')().html.indexOf('My own label')>=0,/Nobody|<img/.test(tab.read('renderSparring')().html)],[true,false]);
  });
  // A project saved before v41.18, with the name its slot A had then, opened with slot A on A2.
  async function older(name,armed,more){
    var state=Object.assign({sm:'Old draft','r-x1':'Old reply.','label-x1':name,'battle-groq-x1':'Old battle reply.','r-x2':'Old reply of B.','label-x2':'QWEN-OLD 9B'},more), store={};
    store[SLOTS]=JSON.stringify([{state:state,title:'Old',ts:'Dec 1, 2026, 9:00 AM',u:1}]);
    return enter(Object.assign(store,{cw_groq_key:KEY,cw_groq_armed:armed,cw_groq_catalog:JSON.stringify(MODELS),cw_groq_slot_a_model:A2.id}));
  }
  // The name on each copy: the copy button, COPY ALL in Sparring, COPY ALL in Battle.
  function namesOn(tab){
    var button=function(b){tab.app.cpfCrewX('r-x1','label-x1',b);};
    return [button,tab.app.copyAllCrew,tab.app.copyAllBattle].map(function(fn){return copied(tab,fn).split(':\n')[0];});
  }
  await group('1. a project from before v41.18',async function(){
    for(const name of [LABEL,'LLAMA 3.3 70B','LLAMA-3.3-70B-VERSATILE']){
      var tab=await older(name,'1'), first=namesOn(tab), card=tab.read('renderSparring')().html; type(tab,'Old draft, and a word.'); var again=namesOn(await enter(tab.store,tab.session));
      expect('1. a reply saved under '+name+' keeps that name on every copy and on the card, also after a save and a reload',
        [first,card.indexOf(name)>=0,card.indexOf(LABEL2)>=0,again],[[name,name,name],true,false,[name,name,name]]);
    }
    expect('1. with a name that is no model\'s, Battle says the model was not recorded, and Sparring shows its label as before',
      [namesOn(await older('My reader','1')),namesOn(await older('My reader','0')).slice(0,2)],[[LABEL2,LABEL2,'MODEL NOT RECORDED'],['MY READER','MY READER']]);
    for(const [name,says] of [['My reader','Model not recorded'],['LLAMA 3.3 70B','LLAMA 3.3 70B']]){
      var old=await older(name,'1'), print=['renderSparring','renderBattle'].map(function(r){return JSON.stringify(old.read(r)());}).join(''), file=txt(old);
      expect('1. '+name+', in the .txt and the print: the name, with no dot and empty place behind it where the model has no id',
        [file.indexOf('\n'+says+':\nOld battle reply.')>=0,/ · *[:(\n]/.test(file),print.indexOf('>'+says+'<')>=0,/ · *["(<]/.test(print)],[true,false,true,false]);
    }
    expect('1. each slot takes its own saved name, and an empty box none',['r-x2','r-x3'].map(old.read('replyReader')),['QWEN-OLD 9B','']);
    expect('1. a project from v41.18 or later with no record on a box holds typed text: today\'s label, as before',namesOn(await older(LABEL,'1',{__replies:{}})),[LABEL2,LABEL2,LABEL2]);
  });

  // 2. The failures.
  var FAILS=[
    ['a 400',function(r){r.answer(400,{error:{message:'invented bad request'}});},/invented bad request/],
    ['a 401',function(r){r.answer(401,{error:{message:'invented'}});},/Invalid API key|HTTP 401/],
    ['a 404',function(r){r.answer(404,{error:{message:'invented'}});},/no second voice remains|not found|left Groq's catalog/],
    ['a 413',function(r){r.answer(413,{error:{message:'invented too large'}});},/invented too large/],
    ['a 429',function(r){r.answer(429,{error:{message:'invented'}});},/rate limit|HTTP 429/],
    ['a 500',function(r){r.answer(500,{error:{message:'invented server fault'}});},/invented server fault/],
    ['a lost connection',function(r){r.fail(new TypeError('invented'));},/Connection failed|Cannot reach Ollama/],
    ['an answer that is not JSON',function(r){r.garble(200);},/could not be read/],
    ['a 500 that is not JSON',function(r){r.garble(500);},/Groq Error 500|HTTP 500/],
    ['an empty answer',function(r){r.answer(200,{choices:[{message:{content:''}}],message:{content:''}});},/mpty response|No response received/],
    ['an answer with no reply in it',function(r){r.answer(200,{});},/No response/]
  ];
  for(const [name,box,fire,round] of PATHS)await group('2. '+name,async function(){
    var lost=[], silent=[], kept=[];
    for(const [what,end,says] of FAILS){
      var tab=await open();
      fire(tab); await tab.settle(); await answer(tab,GOOD); save(tab);
      var before=tab.store[SLOTS];
      fire(tab); await tab.settle(); end(calls(tab).pop()); await tab.settle();
      reads(tab).forEach(function(r){r.answer(200,{data:[B]});}); await tab.settle();
      var note=beside(tab,box); save(tab); tab.blobs.length=0; tab.app.exportAll();
      var stored=JSON.parse(tab.store[SLOTS])[0].state[box], file=tab.blobs[0], out=txt(tab);
      if(tab.el(box).value!==GOOD||stored!==GOOD||JSON.parse(file).session[box]!==GOOD)lost.push(what);
      if(!says.test(note)||note.indexOf(round)<0||note.indexOf(offline(name)?'fixture-offline:8b':LABEL)<0)silent.push(what+': '+note);
      if([file,out,JSON.stringify(tab.store)].some(function(t){return says.test(t);}))kept.push(what);
      if(tab.read('groqMemory.a').length>1)kept.push(what+' (a note)');
    }
    expect('2. '+name+': the last good reply stays on the page, in storage and in the export',lost,[]);
    expect('2. '+name+': the message stands beside the box and names the model and the round',silent,[]);
    expect('2. '+name+': it is stored and exported nowhere, and makes no crew note',kept,[]);
  });
  for(const [name,box,fire,round] of PATHS.slice(0,3))await group('2. '+name+', stopped',async function(){
    for(const [what,stop] of [['a cancel',function(t){t.app.abortGroq('a');}],['a disarm',function(t){t.app.disarmGroq();}],['a key removal',function(t){t.app.removeGroqKey();}],['the slot switched off',function(t){t.app.saveGroqSlotEnabled('a',false);}]]){
      var tab=await open();
      fire(tab); await tab.settle(); await answer(tab,GOOD); save(tab);
      fire(tab); await tab.settle(); stop(tab); await tab.settle();
      var note=beside(tab,box); save(tab);
      expect('2. '+name+', '+what+': the reply stays and the line says it was cancelled',[tab.el(box).value,JSON.parse(tab.store[SLOTS])[0].state[box],/cancelled/i.test(note),note.indexOf(round)>=0],[GOOD,GOOD,true,true]);
    }
  });
  await group('2. refused before it goes out',async function(){
    var tab=await open();
    tab.app.fireGroq('a'); await tab.settle(); await answer(tab,GOOD);
    tab.app.fireGroqBattle('a','fq'); await tab.settle(); await answer(tab,GOOD);
    tab.el('human-notes').value=tab.el('fq').value=new Array(60000).join('word '); var sent=calls(tab).length;
    tab.app.fireGroqCustomPrompt('a'); tab.app.fireGroqBattle('a','fq'); await tab.settle();
    expect('2. a round too long to send leaves the reply',[calls(tab).length-sent,tab.el('r-x1').value,tab.el('battle-groq-x1').value,/Too long to send/.test(beside(tab,'r-x1')),/Too long to send/.test(beside(tab,'battle-groq-x1'))],[0,GOOD,GOOD,true,true]);
    tab.el('sm').value=tab.el('context').value=''; tab.app.fireGroq('a');
    expect('2. so does a round with nothing to read',[tab.el('r-x1').value,/Add Source Material/.test(beside(tab,'r-x1'))],[GOOD,true]);
    tab.read("MODEL_CONFIG={}"); tab.el('sm').value='x'; tab.app.fireGroq('a'); tab.app.fireGroqBattle('a','fq');
    expect('2. and a slot with no model',[tab.el('r-x1').value,tab.el('battle-groq-x1').value,/has no model/.test(beside(tab,'r-x1')),/has no model/.test(beside(tab,'battle-groq-x1'))],[GOOD,GOOD,true,true]);
  });
  await group('2. the line goes away',async function(){
    var tab=await open();
    function fail1(){tab.app.fireGroq('a');return tab.settle().then(function(){calls(tab).pop().answer(500,{error:{message:'invented'}});return tab.settle();});}
    await fail1(); expect('2. with no earlier reply the box is empty and the line stands',[tab.el('r-x1').value,/invented/.test(beside(tab,'r-x1'))],['',true]);
    tab.app.fireGroq('a'); await tab.settle(); expect('2. a new round takes the line away',beside(tab,'r-x1'),''); await answer(tab,GOOD);
    await fail1(); tab.app.clearField('r-x1'); expect('2. so does clearing the box',beside(tab,'r-x1'),'');
    await fail1(); tab.app.newSession(); expect('2. so does another project',beside(tab,'r-x1'),'');
  });
  await group('2. the retry',async function(){
    var tab=await open();
    tab.app.fireGroq('a'); await tab.settle(); calls(tab).pop().answer(404,{error:{message:'invented'}}); await tab.settle();
    reads(tab).forEach(function(r){r.answer(200,{data:[A2,B]});}); await tab.settle(); await answer(tab,GOOD); save(tab);
    var card=tab.read('renderSparring')().html;
    expect('2. a reply that came on the slot\'s new model is that model\'s',(JSON.parse(tab.store[SLOTS])[0].state.__replies||{})['r-x1'].model,A2.id);
  });

  await group('2. a fault in the page itself',async function(){
    var tab=await open();
    tab.app.fireBattle('redflag'); await tab.settle(); await answer(tab,'NO RED FLAGS'); save(tab);
    tab.read("cleanRedFlagOutput=function(){throw new Error('invented page fault');}");
    tab.app.fireBattle('redflag'); await tab.settle(); await answer(tab,'RED FLAGS FOUND: 1'); save(tab);
    expect('2. a fault while the answer is written leaves no waiting line, keeps the last reply and says so',[tab.el('ollama-resp-redflag').value,/invented page fault/.test(beside(tab,'ollama-resp-redflag')),!!tab.el('ollama-fire-redflag').disabled],['NO RED FLAGS',true,false]);
  });

  // 3. MEMORY SENT.
  await group('3. MEMORY SENT',async function(){
    var tab=await open();
    tab.app.fireGroq('a'); await tab.settle(); await answer(tab,GOOD);
    tab.app.fireGroqBattle('a','sfq'); await tab.settle();
    var system=JSON.parse(calls(tab).pop().opts.body).messages[0].content, block=system.slice(system.indexOf('CREW MEMORY'));
    expect('3. it shows what went out while the round is out',tab.el('mem-sent-battle-a').textContent,block);
    calls(tab).pop().answer(500,{error:{message:'invented'}}); await tab.settle();
    expect('3. and when it failed',tab.el('mem-sent-battle-a').textContent,block);
    tab.app.fireGroqBattle('a','fq'); await tab.settle(); calls(tab).pop().fail(new TypeError('x')); await tab.settle();
    expect('3. a failed fresh read says none was sent, and claims no stored note',[/no memory was sent/i.test(tab.el('mem-sent-battle-a').textContent),/was stored/.test(tab.el('mem-sent-battle-a').textContent)],[true,false]);
    tab.app.fireGroqBattle('a','fq'); await tab.settle(); await answer(tab,GOOD);
    expect('3. one that landed says its note was stored',/Its own note was stored\./.test(tab.el('mem-sent-battle-a').textContent),true);
  });

  // 4. The cut draft.
  await group('4. a cut draft',async function(){
    var tab=await open(); tab.el('final-draft').value=new Array(9000).join('word ');
    tab.app.fireGroqBattle('a','sfq'); await tab.settle(); await answer(tab,GOOD);
    expect('4. a round that was sent no draft says nothing of a cut one',tab.el('battle-groq-x1').value,GOOD);
    tab.read('synthFdEnabled=true'); tab.app.fireGroqBattle('a','sfq'); await tab.settle(); await answer(tab,GOOD);
    expect('4. a round whose draft was cut says so',/Partial document analyzed\.\n\nInvented good reply/.test(tab.el('battle-groq-x1').value),true);
    tab.el('final-draft').value='Short.'; tab.app.fireGroqBattle('a','snratio'); await tab.settle(); await answer(tab,GOOD);
    expect('4. a round whose draft went out whole does not',tab.el('battle-groq-x1').value,GOOD);
  });

  // 5. The key.
  for(const [name,box,fire] of PATHS)await group('5. '+name,async function(){
    var tab=await open();
    fire(tab); await tab.settle();
    var text='invented: key '+KEY+' and ('+KEY+') and '+KEY_TWO+' and gsk_another-invented-key refused';
    tab.store.cw_groq_key=KEY_TWO;
    calls(tab).pop().answer(400,{error:{message:text}}); await tab.settle(); save(tab);
    tab.blobs.length=0; tab.app.exportAll();
    var places=[beside(tab,box),tab.el(box).value,tab.blobs[0],txt(tab),JSON.stringify(Object.assign({},tab.store,{cw_groq_key:''})),copied(tab,function(b){tab.app.cpf(box,b);})];
    expect('5. '+name+': no key in the line, the box, the export, the .txt, the storage or a copy',places.map(function(t){return /gsk_/.test(t);}),[false,false,false,false,false,false]);
    expect('5. '+name+': the rest of the message is there',/invented: key .* refused|Ollama returned an error/.test(places[0]),true);
  });

  // 6. The notes.
  await group('6. a note from another model',async function(){
    var tab=await open();
    function system(){return JSON.parse(calls(tab).pop().opts.body).messages[0].content;}
    tab.app.fireGroq('a'); await tab.settle(); await answer(tab,GOOD);
    tab.app.fireGroqBattle('a','sfq'); await tab.settle(); var same=system();
    expect('6. the same model is told of its own rounds, as before',[/notes on your own earlier rounds in this session/.test(same),/read by/.test(same)],[true,false]);
    await answer(tab,GOOD); tab.app.saveGroqSlotModel('a',A2.id); save(tab);
    tab.app.fireGroqBattle('a','sfq'); await tab.settle(); var next=system();
    expect('6. another model is told whose they were',[/your own earlier rounds/.test(next),next.split('read by '+LABEL+', not by you').length-1],[false,2]);
    tab=await enter(tab.store,tab.session); tab.app.fireGroqBattle('a','sfq'); await tab.settle();
    expect('6. also after a reload',system().split('read by '+LABEL+', not by you').length-1,2);
  });

  // 7. Several requests on one box.
  var SECOND={'the Sparring rating':PATHS[1][2],'the crew prompt':PATHS[0][2],'the Battle round':function(t){return t.app.fireGroqBattle('a','fq');}};
  var NEWER=GOOD.replace('small','other'), EDITED=NEWER.replace('one','just one'), TYPED='A whole new text that a person wrote here.';
  function refuse(r){r.answer(400,{error:{message:'invented bad request'}});}
  function cut(r){r.fail(new TypeError('invented'));}
  function gone(r){r.answer(404,{error:{message:'invented'}});}
  for(const [name,box,fire,round,render] of PATHS)await group('7. '+name,async function(){
    var off=offline(name), second=SECOND[name]||fire, mine=off?'fixture-later:1b':LABEL2;
    function use(t,later){if(off)t.read("ollamaModel='"+(later?'fixture-later:1b':'fixture-offline:8b')+"'");else t.app.saveGroqSlotModel('a',later?A2.id:A.id);}
    function shown(t){
      var card=t.read(render)().html, rec=t.read('replyRecord')(box);
      return [t.el(box).value,JSON.parse(t.store[SLOTS])[0].state[box],card.indexOf(mine)>=0,t.read('replyReader')(box),rec&&rec.model];
    }
    // A reply, a request that waits, a second whose reply lands, and a third
    // that waits, with the slot's model changed around the second.
    async function pressed(change){
      var t=await open();
      fire(t); await t.settle(); await answer(t,GOOD);
      fire(t); await t.settle();
      use(t,true); second(t); await t.settle(); await answer(t,NEWER); use(t,false);
      if(change!==undefined){t.el(box).value=change;t.app.onFC();}
      second(t); await t.settle(); save(t);
      return t;
    }
    var id=off?mine:A2.id;
    var tab=await pressed();
    expect('7. '+name+': while a later request waits, the newest reply is the one saved',JSON.parse(tab.store[SLOTS])[0].state[box],NEWER);
    var ends=[['the first is refused',function(t,first){refuse(first);}],['the first is cut off',function(t,first){cut(first);}],
      ['both are refused',function(t,first,last){refuse(first);refuse(last);}],['both are cut off, the last one first',function(t,first,last){cut(last);cut(first);}]];
    if(!off)ends.push(['a cancel',function(t){t.app.abortGroq('a');}],['the slot is switched off',function(t){t.app.saveGroqSlotEnabled('a',false);}]);
    for(const [what,end] of ends){
      tab=await pressed(); var out=calls(tab);
      end(tab,out[1],out[3]); await tab.settle(); save(tab);
      expect('7. '+name+', '+what+': the newest reply comes back with its own record',shown(tab),[NEWER,NEWER,true,mine,id]);
      tab=await pressed(EDITED); out=calls(tab);
      end(tab,out[1],out[3]); await tab.settle(); save(tab);
      expect('7. '+name+', '+what+': so does the newest reply as a person edited it',shown(tab),[EDITED,EDITED,true,mine+' (edited)',id]);
      tab=await pressed(TYPED); out=calls(tab);
      end(tab,out[1],out[3]); await tab.settle(); save(tab);
      expect('7. '+name+', '+what+': so does a text a person wrote in its place, and it is no model\'s',[tab.el(box).value,JSON.parse(tab.store[SLOTS])[0].state[box],tab.read('replyReader')(box)],[TYPED,TYPED,'']);
    }
    // Written over the waiting line, with no reply in between.
    tab=await open(); fire(tab); await tab.settle(); await answer(tab,GOOD);
    fire(tab); await tab.settle(); tab.el(box).value=TYPED; tab.app.onFC();
    second(tab); await tab.settle(); refuse(calls(tab)[1]); await tab.settle(); save(tab);
    expect('7. '+name+': a text written while a request waits comes back too',[tab.el(box).value,JSON.parse(tab.store[SLOTS])[0].state[box]],[TYPED,TYPED]);
    tab=await pressed(); tab.app.newSession(); tab.app.loadSlot(0);
    expect('7. '+name+': another project and back',shown(tab),[NEWER,NEWER,true,mine,id]);
    tab=await pressed(); await answer(tab,TYPED); refuse(calls(tab)[1]); await tab.settle(); save(tab);
    expect('7. '+name+': a reply that lands last stays when an earlier request ends',[tab.el(box).value,tab.read('replyReader')(box)],[TYPED,off?'fixture-offline:8b':LABEL]);
    if(off)return;
    // The first goes out once more on the slot's new model, over a newer reply.
    tab=await open(); fire(tab); await tab.settle(); await answer(tab,GOOD);
    fire(tab); await tab.settle(); second(tab); await tab.settle(); await answer(tab,NEWER);
    gone(calls(tab)[1]); await tab.settle(); reads(tab).forEach(function(r){r.answer(200,{data:[A2,B]});}); await tab.settle();
    var count=calls(tab).length; refuse(calls(tab).pop()); await tab.settle(); save(tab);
    expect('7. '+name+': a request sent again on another model and refused leaves the newest reply',[count,tab.el(box).value,tab.read('replyReader')(box)],[4,NEWER,LABEL]);
  });

  finished=true;
  console.log('reply_record_check: '+(failures.length?'FAIL ('+failures.length+')':'PASS')+' ('+htmlPath+')');
  process.exit(failures.length?1:0);
})();
