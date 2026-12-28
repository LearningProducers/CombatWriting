// replies_stay_check.js: a reply, a retry and a key check stay with the
// project, the request and the key they belong to.
//
// Runs the REAL <script> of index.html, whole and unedited, on the stand-in
// page of tests/page_lift.js (lift.whole). Every request the page makes is
// held open until the check answers it. No key, no network, no browser. The
// key, the models, the replies and every text are invented.
//
// What it pins:
//   1. The ordinary round, on each of the six paths that wait for a model
//      (three Groq, three offline): the reply lands, it is saved, and the
//      button comes back.
//   2. A project change while a request is out (new session, clear, import,
//      slot load, delete of the active slot): the reply, an error answer and
//      a lost connection each change nothing on the page and nothing in
//      storage, whether or not the abort reached the request. No button is
//      stuck, and no waiting line is on the page or in storage.
//   3. An old request that ends leaves the buttons of a newer one alone.
//   4. The staggered crew starts: they go out in turn, and none goes out
//      after a project change or a disarm.
//   5. The 404 retry: the ordinary one goes out once on the new model with
//      the first request's draft, brief, question and crew notes, whatever
//      was typed since. None goes out after a disarm, a key removal, a key
//      change, a cancel, a switched-off slot (in this tab or another) or a
//      project change. With no model left, the field says so.
//   6. The key check: an ordinary one stores the key. One whose key was
//      removed or replaced while it waited stores nothing, reports nothing
//      as validated and leaves the catalog alone.
//   7. The waiting line is never saved as an answer, and closing the
//      expanded field does not put it back over a reply.
//   8. A Groq request, Sparring and Battle, that has not been answered whole
//      after two minutes is stopped: the earlier text and the button come
//      back, the line beside the box says so, and an answer that comes later
//      is not used. Each request of a retried round has its own two minutes.
//   9. SAVE KEY has the same two minutes, counted until Groq's model list
//      has been read whole: with no answer at all, and with headers and no
//      body, the request is stopped, the key stays in its box, the button
//      comes on and the line says so. An answer that comes later saves
//      nothing, and a second press works.
//
// What it does not pin: a real browser, the look of the page, and what Groq
// or Ollama really answer.
//
// Run from the repo root:   node tests/replies_stay_check.js
// Optional first argument: a path to a different index.html to measure.
// Exit 0 on pass; exit 1 on any failure.

var fs=require('fs'), path=require('path');
var lift=require('./page_lift');
var htmlPath=process.argv[2]||path.join(__dirname,'..','index.html');
var html=fs.readFileSync(htmlPath,'utf8');

var failures=[], finished=false;
process.on('exit',function(code){
  if(!finished&&code===0){console.log('replies_stay_check: FAIL (stopped before the verdict)');process.exitCode=1;}
});
function fail(label,why){console.log('FAIL '+label+': '+why);failures.push(label);}
function short(x){var s=JSON.stringify(x);return s&&s.length>200?s.slice(0,200)+'...':s;}
function expect(label,got,want){
  var ok=JSON.stringify(got)===JSON.stringify(want);
  console.log((ok?'PASS ':'FAIL ')+label+': got '+short(got)+(ok?'':', want '+short(want)));
  if(!ok)failures.push(label);
}
async function group(label,fn){
  try{await fn();}catch(e){fail(label,'stopped: '+String(e&&e.message||e));}
}
process.on('unhandledRejection',function(e){fail('a promise the page left unhandled',String(e&&e.message||e));});

var NAMES=['fireGroq','fireGroqCustomPrompt','fireGroqAll','fireGroqBattle','fireSparring','fireSparringHP','fireBattle',
  'newSession','clearSession','importState','loadSlot','deleteSlot','exportAll','onFC','armGroq','disarmGroq','abortGroq',
  'saveGroqKey','removeGroqKey','saveGroqSlotEnabled','appendGroqMemory','openFieldOverlay','closeFieldOverlay'];
var KEY='fixture-key-one', KEY_TWO='fixture-key-two';
function model(id,owner,made){return {id:id,object:'model',created:made,owned_by:owner,active:true,context_window:65536,max_completion_tokens:8192};}
var OLD_A=model('openai/gpt-oss-120b','OpenAI',3), NEW_A=model('openai/gpt-oss-20b','OpenAI',2), ONE_B=model('qwen/fixture-9b','Qwen',1);
var MODELS=[OLD_A,NEW_A,ONE_B], MODELS_AFTER=[NEW_A,ONE_B];
var DRAFT='Invented draft: the ferry leaves at dawn.', BRIEF='Invented brief: a notice for riders.', QUESTION='Invented question: does it hold?';
var REPLY='Rating: 4/10. Invented reply.';
var WAITING=/Groq thinking|DOLPHIN3 IS GENERATING/;

function slotOf(text){return {state:{sm:text,'project-title-input':text},title:text,ts:'Dec 1, 2026, 9:00 AM',u:1};}
// A tab with a project in slot 1 of 5 and another in slot 3, the crew armed.
async function open(){
  var store={cw_groq_key:KEY,cw_groq_armed:'1',cw_groq_catalog:JSON.stringify(MODELS),
    cw_groq_slot_a_model:OLD_A.id,cw_groq_slot_b_model:ONE_B.id,cw_groq_slot_a_enabled:'1',cw_groq_slot_b_enabled:'1',
    cw_slots_v1:JSON.stringify([slotOf('Project one'),null,slotOf('Project three')]),cw_active_slot_v1:'0'};
  var tab=lift.whole(html,store,NAMES);
  for(var i=0;i<tab.requests.length;i++){
    var r=tab.requests[i];
    if(/\/models$/.test(r.url))r.answer(200,{data:MODELS}); else r.fail(new TypeError('fixture: no Ollama'));
  }
  await tab.settle();
  tab.requests.length=0;
  fill(tab);
  tab.app.onFC(); tab.advance(3000);
  tab.requests.length=0;
  return tab;
}
function fill(tab){
  tab.el('sm').value=DRAFT; tab.el('context').value=BRIEF; tab.el('final-draft').value=DRAFT;
  ['human-notes','fq','sfq','ollama-sparring-hp'].forEach(function(id){tab.el(id).value=QUESTION;});
}
var PATHS=[
  ['the Sparring rating','r-x1','groq-fire-a',function(t){return t.app.fireGroq('a');}],
  ['the crew prompt','r-x1','groq-fire-a',function(t){return t.app.fireGroqCustomPrompt('a');}],
  ['the Battle round','battle-groq-x1','gbb-a-fq',function(t){return t.app.fireGroqBattle('a','fq');}],
  ['the offline rating','ollama-sparring-resp','ollama-sparring-btn',function(t){return t.app.fireSparring();}],
  ['the offline question','ollama-sparring-hp-resp','ollama-sparring-hp-btn',function(t){return t.app.fireSparringHP();}],
  ['the offline Battle round','ollama-resp-fq','ollama-fire-fq',function(t){return t.app.fireBattle('fq');}]
];
var CHANGES=[
  ['a new session',function(t){t.app.newSession();}],
  ['a clear',function(t){t.app.clearSession();}],
  ['an import',function(t){t.app.importState({target:{value:'x',files:[{text:JSON.stringify({session:{sm:'Imported draft'},slots:[slotOf('Imported draft')],activeSlot:0})}]}});}],
  ['a slot load',function(t){t.app.loadSlot(2);}],
  ['a delete of the active slot',function(t){t.app.deleteSlot(0);}]
];
var ENDINGS=[
  ['a reply',function(r){r.answer(200,{choices:[{message:{content:REPLY}}],message:{content:REPLY}});}],
  ['an error answer',function(r){r.answer(500,{error:{message:'invented error'}});}],
  ['a 404',function(r){r.answer(404,{error:{message:'invented error'}});}],
  ['a lost connection',function(r){r.fail(new TypeError('invented'));}]
];
function chats(tab){return tab.requests.filter(function(r){return /\/chat(\/completions)?$/.test(r.url);});}
function catalogs(tab){return tab.requests.filter(function(r){return /\/models$/.test(r.url);});}
function sent(r){return JSON.parse(r.opts.body);}
function said(r){return sent(r).messages.map(function(m){return m.content;}).join('\n');}
function auth(r){return r.opts.headers.Authorization;}
function picture(tab){
  var fields=tab.read('FIELDS');
  return JSON.stringify([fields.map(function(id){return tab.el(id).value;}),tab.store,tab.read('groqMemory'),tab.read('groqDrafts'),chats(tab).length+catalogs(tab).length]);
}
function busy(tab,id){return !!tab.el(id).disabled;}
function waitingLeft(tab){
  return tab.read('FIELDS').filter(function(id){return WAITING.test(tab.el(id).value);}).length+
    Object.keys(tab.store).filter(function(k){return WAITING.test(tab.store[k]);}).length;
}
function good(r){r.answer(200,{choices:[{message:{content:REPLY}}],message:{content:REPLY}});}

(async function(){
  // 1. The ordinary round.
  for(const [name,field,btn,fire] of PATHS)await group('1. '+name,async function(){
    var tab=await open();
    fire(tab); await tab.settle();
    expect('1. '+name+': one request is out, the field waits, the button is off',[chats(tab).length,WAITING.test(tab.el(field).value),busy(tab,btn)],[1,true,true]);
    expect('1. '+name+': the request carries the text',said(chats(tab)[0]).indexOf(/Battle/.test(name)?QUESTION:DRAFT)>=0,true);
    good(chats(tab)[0]); await tab.settle(); tab.advance(3000);
    expect('1. '+name+': the reply lands and the button is back',[tab.el(field).value,busy(tab,btn)],[REPLY,false]);
    expect('1. '+name+': the reply is saved with its project',JSON.parse(tab.store.cw_slots_v1)[0].state[field],REPLY);
  });

  // 2. A project change while the request is out.
  for(const [name,field,btn,fire] of PATHS)for(const [change,go] of CHANGES)await group('2. '+name+', '+change,async function(){
    var left=[], stuck=[], moved=[];
    for(const deaf of [true,false])for(const [ending,end] of ENDINGS){
      var tab=await open(); tab.deaf=deaf;
      var label=tab.el(btn).textContent;
      fire(tab); await tab.settle();
      go(tab); await tab.settle(); tab.advance(3000); await tab.settle();
      if(waitingLeft(tab))left.push(ending);
      if(busy(tab,btn)||tab.el(btn).textContent!==label||tab.el('groq-abort-a').style.display==='inline-flex')stuck.push(ending);
      var before=picture(tab), r=chats(tab)[0];
      if(r.open)end(r);
      await tab.settle();
      catalogs(tab).forEach(function(c){if(c.open)c.answer(200,{data:MODELS_AFTER});});
      await tab.settle(); tab.advance(3000); await tab.settle();
      if(picture(tab)!==before)moved.push(ending+(deaf?'':' (aborted)'));
    }
    expect('2. '+name+', '+change+': no waiting line on the page or in storage',left,[]);
    expect('2. '+name+', '+change+': no button is stuck',stuck,[]);
    expect('2. '+name+', '+change+': the late ending changes nothing',moved,[]);
  });
  await group('2. the project that was left',async function(){
    var tab=await open();
    tab.el('r-x1').value='Invented earlier answer.'; tab.app.onFC(); tab.advance(3000);
    tab.app.fireGroq('a'); await tab.settle();
    tab.app.newSession();
    expect('2. the project that was left keeps the answer it had',JSON.parse(tab.store.cw_slots_v1)[0].state['r-x1'],'Invented earlier answer.');
  });

  // 3. An old request and a newer one in the same slot.
  for(const [name,field,btn,fire] of PATHS)await group('3. '+name,async function(){
    var tab=await open(); tab.deaf=true;
    fire(tab); await tab.settle();
    tab.app.newSession(); fill(tab);
    fire(tab); await tab.settle();
    var old=chats(tab)[0], fresh=chats(tab)[1];
    good(old); await tab.settle();
    expect('3. '+name+': the newer request still waits',[WAITING.test(tab.el(field).value),busy(tab,btn)],[true,true]);
    fresh.answer(200,{choices:[{message:{content:'Invented newer reply.'}}],message:{content:'Invented newer reply.'}}); await tab.settle();
    expect('3. '+name+': and gets its own reply',[tab.el(field).value,busy(tab,btn)],['Invented newer reply.',false]);
  });
  await group('3. two rounds of one project on one button',async function(){
    var tab=await open();
    tab.app.fireGroq('a'); tab.app.fireGroqCustomPrompt('a'); await tab.settle();
    good(chats(tab)[0]); await tab.settle();
    expect('3. two rounds on one button: it stays off until the last one ends',[busy(tab,'groq-fire-a'),tab.el('groq-abort-a').style.display],[true,'inline-flex']);
    good(chats(tab)[1]); await tab.settle();
    expect('3. two rounds on one button: then it is back',[busy(tab,'groq-fire-a'),tab.el('groq-fire-a').textContent,tab.el('groq-abort-a').style.display],[false,'▶ A','none']);
  });

  // 4. The staggered starts.
  await group('4. the crew goes out in turn',async function(){
    var tab=await open();
    tab.app.fireGroqAll(); tab.advance(0); await tab.settle();
    expect('4. slot A goes out first',chats(tab).length,1);
    tab.advance(2000); await tab.settle();
    expect('4. slot B goes out two seconds later',chats(tab).map(function(r){return sent(r).model;}),[OLD_A.id,ONE_B.id]);
  });
  for(const [change,go] of CHANGES.concat([['a disarm',function(t){t.app.disarmGroq();}],['a disarm and a new arm',function(t){t.app.disarmGroq();t.app.armGroq();}]]))await group('4. '+change,async function(){
    var tab=await open();
    tab.app.fireGroqAll(); tab.advance(1000); await tab.settle();
    go(tab); tab.advance(5000); await tab.settle();
    expect('4. after '+change+' the waiting start does not go out',chats(tab).length,1);
  });

  // 5. The 404 retry.
  var GROQ=PATHS.slice(0,3);
  async function dead(tab,fire){
    fire(tab); await tab.settle();
    chats(tab)[0].answer(404,{error:{message:'invented: no such model'}}); await tab.settle();
  }
  function heal(tab){catalogs(tab).forEach(function(c){if(c.open)c.answer(200,{data:MODELS_AFTER});});return tab.settle();}
  for(const [name,field,btn,fire] of GROQ)await group('5. '+name+', the ordinary retry',async function(){
    var tab=await open();
    if(/Battle/.test(name))tab.read('synthFdEnabled=true');
    await dead(tab,fire);
    expect('5. '+name+': the button waits while the catalog is read',busy(tab,btn),true);
    ['sm','context','final-draft','human-notes','fq'].forEach(function(id){tab.el(id).value='Edited since.';});
    tab.app.appendGroqMemory('a','Invented note from another round.','sparring-sm','Edited since.');
    await heal(tab);
    var both=chats(tab);
    expect('5. '+name+': one retry goes out, on the new model',both.map(function(r){return sent(r).model;}),[OLD_A.id,NEW_A.id]);
    var name1=tab.read('getModelLabel("'+OLD_A.id+'")'), name2=tab.read('getModelLabel("'+NEW_A.id+'")');
    expect('5. '+name+': with the texts of the first request',both[1]&&said(both[1]).split(name2).join(name1)===said(both[0]),true);
    good(both[1]); await tab.settle();
    expect('5. '+name+': its reply lands under the notice and the button is back',[/^Slot A moved: /.test(tab.el(field).value),tab.el(field).value.slice(-REPLY.length),busy(tab,btn)],[true,REPLY,false]);
  });
  for(const [name,field,btn,fire] of GROQ)await group('5. '+name+', no model left',async function(){
    var tab=await open();
    await dead(tab,fire);
    catalogs(tab).forEach(function(c){if(c.open)c.answer(200,{data:[ONE_B]});}); await tab.settle();
    expect('5. '+name+', no model left for the slot: the line beside the field says so and the button is back',
      [/no second voice remains/.test(tab.el('reply-note-'+field).textContent),busy(tab,btn),chats(tab).length],[true,false,1]);
  });
  // Both slots lose their model and the new catalog has one for only one of them.
  var NEW_B=model('qwen/fixture-10b','Qwen',4);
  var BOTH=[
    ['the Sparring rating',{a:'r-x1',b:'r-x2'},function(s){return 'groq-fire-'+s;},function(t,s){t.app.fireGroq(s);}],
    ['the crew prompt',{a:'r-x1',b:'r-x2'},function(s){return 'groq-fire-'+s;},function(t,s){t.app.fireGroqCustomPrompt(s);}],
    ['the Battle round',{a:'battle-groq-x1',b:'battle-groq-x2'},function(s){return 'gbb-'+s+'-fq';},function(t,s){t.app.fireGroqBattle(s,'fq');}]
  ];
  for(const [name,field,btn,fire] of BOTH)for(const [stays,goes,fresh] of [['a','b',NEW_A],['b','a',NEW_B]])for(const order of [[0,1],[1,0]])await group('5. '+name+', a model for slot '+stays+' only, order '+order,async function(){
    var tab=await open();
    fire(tab,'a'); fire(tab,'b'); await tab.settle();
    chats(tab).forEach(function(r){r.answer(404,{error:{message:'invented'}});}); await tab.settle();
    var reads=catalogs(tab);
    for(const i of order){reads[i].answer(200,{data:[fresh]});await tab.settle();}
    expect('5. '+name+', a model for slot '+stays+' only, order '+order+': that slot goes out again, the other says no voice remains',
      [chats(tab).slice(2).map(function(r){return sent(r).model;}),/no second voice remains/.test(tab.el('reply-note-'+field[goes]).textContent),busy(tab,btn(goes)),WAITING.test(tab.el(field[stays]).value)],[[fresh.id],true,false,true]);
  });
  await group('5. a long draft on the retry',async function(){
    var tab=await open(), long=new Array(9000).join('word ')+'end';
    tab.el('sm').value=long; tab.el('human-notes').value=QUESTION;
    await dead(tab,function(t){t.app.fireGroqCustomPrompt('a');});
    await heal(tab);
    var both=chats(tab);
    expect('5. a long draft is trimmed once, from the whole text',both.map(function(r){return said(r).split('[...SM truncated').length-1;}),[1,1]);
    good(both[1]); await tab.settle();
    expect('5. and its note is about the whole draft',tab.read('groqDrafts.a'),[tab.read('groqDraftHash')(long)]);
  });
  var ENDS=[
    ['a disarm',function(t){t.app.disarmGroq();}],
    ['a disarm and a new arm',function(t){t.app.disarmGroq();t.app.armGroq();}],
    ['a key removal',function(t){t.app.removeGroqKey();}],
    ['a key removal with the crew not armed',function(t){t.read('groqArmed=false');t.app.removeGroqKey();}],
    ['a new key',function(t){t.store.cw_groq_key=KEY_TWO;}],
    ['a cancel',function(t){t.app.abortGroq('a');}],
    ['the slot switched off',function(t){t.app.saveGroqSlotEnabled('a',false);}],
    ['the slot switched off in another tab',function(t){t.store.cw_groq_slot_a_enabled='0';}]
  ].concat(CHANGES);
  for(const [name,field,btn,fire] of GROQ)for(const [change,go] of ENDS)for(const when of ['before the 404','while the catalog is read'])await group('5. '+name+', '+change+' '+when,async function(){
    var tab=await open(); tab.deaf=true;
    if(when==='before the 404'){
      fire(tab); await tab.settle(); go(tab);
      chats(tab)[0].answer(404,{error:{message:'invented'}}); await tab.settle();
    } else { await dead(tab,fire); go(tab); }
    var held=tab.store.cw_groq_catalog;
    await heal(tab); tab.advance(3000); await tab.settle();
    expect('5. '+name+', '+change+' '+when+': no second request, no stuck button, no waiting line, the catalog as it was',
      [chats(tab).length,busy(tab,btn),waitingLeft(tab),tab.store.cw_groq_catalog===held],[1,false,0,true]);
  });
  await group('5. two rounds on one slot, disarmed',async function(){
    var tab=await open(); tab.deaf=true;
    tab.app.fireGroq('a'); tab.app.fireGroqBattle('a','fq'); await tab.settle();
    tab.app.disarmGroq();
    chats(tab).forEach(good); await tab.settle(); tab.advance(3000);
    expect('5. a disarm ends both rounds of one slot',[tab.el('r-x1').value,tab.el('battle-groq-x1').value,busy(tab,'groq-fire-a'),busy(tab,'gbb-a-fq')],['','',false,false]);
  });

  // 6. The key check.
  function check(tab,key){tab.el('groq-key-input').value=key;tab.app.saveGroqKey();return tab.settle();}
  function status(tab){return tab.el('groq-key-status').textContent;}
  await group('6. the ordinary key check',async function(){
    var tab=await open();
    await check(tab,KEY_TWO);
    expect('6. the check is out and the button is off',[catalogs(tab).length,auth(catalogs(tab)[0]),busy(tab,'groq-save-btn')],[1,'Bearer '+KEY_TWO,true]);
    await heal(tab);
    expect('6. the key is stored, reported and the button is back',[tab.store.cw_groq_key,/^Key validated/.test(status(tab)),busy(tab,'groq-save-btn'),tab.el('groq-save-btn').textContent],[KEY_TWO,true,false,'SAVE KEY']);
  });
  await group('6. a refused key',async function(){
    var tab=await open();
    await check(tab,KEY_TWO);
    catalogs(tab)[0].answer(401,{}); await tab.settle();
    expect('6. a refused key is not stored',[tab.store.cw_groq_key,/^Invalid key/.test(status(tab)),busy(tab,'groq-save-btn')],[KEY,true,false]);
  });
  for(const code of [200,401])await group('6. the key removed during its check, '+code,async function(){
    var tab=await open(), held=tab.store.cw_groq_catalog;
    await check(tab,KEY_TWO);
    tab.app.removeGroqKey();
    expect('6. removed: the button is back at once',[busy(tab,'groq-save-btn'),tab.el('groq-save-btn').textContent],[false,'SAVE KEY']);
    catalogs(tab)[0].answer(code,{data:MODELS_AFTER}); await tab.settle();
    expect('6. removed ('+code+'): nothing is stored or reported',[tab.store.cw_groq_key,status(tab),tab.store.cw_groq_catalog===held],[undefined,'Key removed',true]);
  });
  for(const code of [200,401])await group('6. a newer key typed during the check, '+code,async function(){
    var tab=await open(), held=tab.store.cw_groq_catalog;
    await check(tab,KEY_TWO);
    tab.el('groq-key-input').value='fixture-key-three';
    catalogs(tab)[0].answer(code,{data:MODELS_AFTER}); await tab.settle();
    expect('6. typed ('+code+'): nothing is stored or reported, the typed key stays and can be saved',
      [tab.store.cw_groq_key,status(tab),tab.store.cw_groq_catalog===held,tab.el('groq-key-input').value,busy(tab,'groq-save-btn')],[KEY,'',true,'fixture-key-three',false]);
  });
  await group('6. two checks out at once',async function(){
    var tab=await open();
    await check(tab,KEY_TWO); await check(tab,'fixture-key-three');
    var c=catalogs(tab);
    c[0].answer(200,{data:MODELS}); await tab.settle();
    expect('6. the older check stores nothing and leaves the button to the newer one',[tab.store.cw_groq_key,/validated/.test(status(tab)),busy(tab,'groq-save-btn')],[KEY,false,true]);
    c[1].answer(200,{data:MODELS}); await tab.settle();
    expect('6. the newer check stores its key',[tab.store.cw_groq_key,/^Key validated/.test(status(tab)),busy(tab,'groq-save-btn')],['fixture-key-three',true,false]);
  });
  for(const [change,go] of CHANGES)await group('6. '+change+' during a key check',async function(){
    var tab=await open();
    await check(tab,KEY_TWO); go(tab); await heal(tab);
    expect('6. '+change+' does not lose the key being checked',[tab.store.cw_groq_key,busy(tab,'groq-save-btn')],[KEY_TWO,false]);
  });
  await group('6. the catalog read at start-up',async function(){
    var store={cw_groq_key:KEY,cw_groq_catalog:JSON.stringify(MODELS)}, tab=lift.whole(html,store,NAMES);
    await tab.settle();
    tab.app.removeGroqKey();
    var held=store.cw_groq_catalog;
    await heal(tab);
    expect('6. the start-up read of a key removed since changes nothing',[store.cw_groq_catalog===held,status(tab)],[true,'Key removed']);
  });

  // 7. The waiting line is never an answer.
  await group('7. a save while a request is out',async function(){
    var tab=await open();
    tab.app.fireGroq('a'); tab.app.fireGroqBattle('b','fq'); await tab.settle();
    tab.el('context').value=BRIEF+' More.'; tab.app.onFC(); tab.advance(3000);
    good(chats(tab)[0]); await tab.settle();
    tab.app.exportAll();
    var file=tab.blobs[0]||'';
    expect('7. autosave, the save of another reply and the export hold no waiting line',
      [Object.keys(tab.store).filter(function(k){return WAITING.test(tab.store[k]);}),WAITING.test(file),file.indexOf(' More.')>0],[[],false,true]);
    expect('7. and the field on the page still waits',WAITING.test(tab.el('battle-groq-x2').value),true);
  });
  await group('7. the expanded field',async function(){
    var tab=await open();
    tab.app.fireGroq('a'); await tab.settle();
    tab.app.openFieldOverlay('r-x1','A');
    good(chats(tab)[0]); await tab.settle();
    tab.app.closeFieldOverlay();
    expect('7. closing the expanded field leaves the reply in place',tab.el('r-x1').value,REPLY);
    tab.app.openFieldOverlay('r-x1','A');
    tab.el('field-overlay-textarea').value='Typed in the expanded field.';
    tab.app.closeFieldOverlay();
    expect('7. what is typed in the expanded field is kept',tab.el('r-x1').value,'Typed in the expanded field.');
  });

  // 8. A round that gets no answer ends after two minutes.
  var LATE='Groq did not answer in 2 minutes. Your text is safe. Press the button to try again.';
  var EARLIER='Invented earlier text.', TWO=120000;
  var GROQ_PATHS=PATHS.slice(0,3);
  function note(tab,id){return tab.el('reply-note-'+id).textContent;}
  function late(tab,id){return note(tab,id).slice(-LATE.length)===LATE;}
  for(const p of GROQ_PATHS)for(const stuck of ['no answer at all','headers and no body'])for(const deaf of [false,true]){
    var name='8. '+p[0]+', '+stuck+(deaf?', and the answer in after all':'');
    await group(name,async function(){
      var tab=await open(), id=p[1], button=tab.el(p[2]), was=button.textContent;
      tab.el(id).value=EARLIER; tab.app.onFC(); tab.advance(3000); tab.deaf=deaf;
      p[3](tab); await tab.settle(); var r=chats(tab)[0];
      if(stuck!=='no answer at all'){r.headers(200);await tab.settle();}
      tab.advance(TWO-1000); await tab.settle();
      expect(name+': it still waits a second before the limit',[WAITING.test(tab.el(id).value),button.disabled,r.aborted===true],[true,true,false]);
      tab.advance(1000); await tab.settle();
      expect(name+': at the limit the request is stopped, the earlier text and the button are back, and the line says so',
        [r.aborted===true,tab.el(id).value,button.disabled,button.textContent===was,late(tab,id)],[true,EARLIER,false,true,true]);
      if(deaf){
        var saved=JSON.stringify([tab.read('groqMemory'),tab.store.cw_slots_v1]);
        if(r.body)r.body({choices:[{message:{content:REPLY}}]}); else good(r);
        await tab.settle(); tab.advance(3000);
        expect(name+': an answer that comes later is not used',[tab.el(id).value,JSON.stringify([tab.read('groqMemory'),tab.store.cw_slots_v1])===saved,late(tab,id)],[EARLIER,true,true]);
      }
      tab.deaf=false; p[3](tab); await tab.settle(); good(chats(tab)[1]); await tab.settle(); tab.advance(TWO*2);
      expect(name+': pressed again it works, and nothing stops it later',[tab.el(id).value,button.disabled,note(tab,id)],[REPLY,false,'']);
    });
  }
  await group('8. a 404 on the way',async function(){
    var tab=await open(); tab.el('r-x1').value=EARLIER;
    tab.app.fireGroq('a'); await tab.settle(); tab.advance(TWO-1000);
    chats(tab)[0].answer(404,{error:{message:'invented error'}}); await tab.settle();
    tab.advance(TWO-1000); await tab.settle();
    expect('8. after a 404 the read of the model list has two minutes of its own',WAITING.test(tab.el('r-x1').value),true);
    tab.advance(1000); await tab.settle();
    expect('8. and then the round ends too',[tab.el('r-x1').value,tab.el('groq-fire-a').disabled,late(tab,'r-x1')],[EARLIER,false,true]);
    tab=await open(); tab.app.fireGroq('a'); await tab.settle(); tab.advance(TWO-1000);
    chats(tab)[0].answer(404,{error:{message:'invented error'}}); await tab.settle();
    catalogs(tab)[0].answer(200,{data:MODELS_AFTER}); await tab.settle(); tab.advance(TWO-1000);
    expect('8. so has the second request, on the next model',[chats(tab).length,WAITING.test(tab.el('r-x1').value)],[2,true]);
    tab.advance(1000); await tab.settle();
    expect('8. which ends at its own limit',[tab.el('r-x1').value,tab.el('groq-fire-a').disabled,late(tab,'r-x1')],['',false,true]);
  });
  await group('8. a person cancels, or the project changes',async function(){
    var tab=await open(); tab.app.fireGroq('a'); await tab.settle(); tab.app.abortGroq('a'); await tab.settle();
    var said=note(tab,'r-x1'); tab.advance(TWO*2); await tab.settle();
    expect('8. a cancelled round is not said to be late',[note(tab,'r-x1')===said,late(tab,'r-x1')],[true,false]);
    tab=await open(); tab.app.fireGroq('a'); await tab.settle(); tab.app.newSession(); tab.advance(TWO*2); await tab.settle();
    expect('8. nor does a round of another project speak in the new one',[tab.el('r-x1').value,note(tab,'r-x1')],['','']);
  });
  await group('8. the offline model has no such limit',async function(){
    var tab=await open(); tab.app.fireSparring(); await tab.settle(); tab.advance(TWO*5); await tab.settle();
    expect('8. an offline round, which takes minutes, is not stopped',WAITING.test(tab.el('ollama-sparring-resp').value),true);
  });

  // 9. A key check that gets no answer ends after two minutes.
  var LATE_KEY='Groq did not answer in 2 minutes. Press SAVE KEY to try again.';
  // The line, the button, the key box and the saved key.
  function keyCheck(tab){return [status(tab),busy(tab,'groq-save-btn'),tab.el('groq-save-btn').textContent,tab.el('groq-key-input').value,tab.store.cw_groq_key];}
  for(const stuck of ['no answer at all','headers and no body'])for(const deaf of [false,true]){
    var name='9. SAVE KEY, '+stuck+(deaf?', and the answer in after all':'');
    await group(name,async function(){
      var tab=await open(), held=tab.store.cw_groq_catalog;
      await check(tab,KEY_TWO); tab.deaf=deaf; var r=catalogs(tab)[0];
      if(stuck!=='no answer at all'){r.headers(200);await tab.settle();}
      tab.advance(TWO-1000); await tab.settle();
      expect(name+': it still waits a second before the limit',[keyCheck(tab),r.aborted===true],[['Connecting to Groq...',true,'VALIDATING...',KEY_TWO,KEY],false]);
      tab.advance(1000); await tab.settle();
      expect(name+': at the limit the request is stopped, the line says so, the button is on, the key is in its box and is not saved',
        [r.aborted===true,keyCheck(tab),tab.el('groq-key-status').className],[true,[LATE_KEY,false,'SAVE KEY',KEY_TWO,KEY],'groq-key-status err']);
      if(deaf){
        if(r.body)r.body({data:MODELS_AFTER}); else r.answer(200,{data:MODELS_AFTER});
        await tab.settle(); tab.advance(3000); await tab.settle();
        expect(name+': an answer that comes later saves nothing',[keyCheck(tab),tab.store.cw_groq_catalog===held],[[LATE_KEY,false,'SAVE KEY',KEY_TWO,KEY],true]);
      }
      tab.deaf=false; tab.app.saveGroqKey(); await tab.settle();
      expect(name+': pressed again, a new check goes out with the key from the box',[catalogs(tab).length,auth(catalogs(tab)[1]),busy(tab,'groq-save-btn')],[2,'Bearer '+KEY_TWO,true]);
      catalogs(tab)[1].answer(200,{data:MODELS}); await tab.settle();
      expect(name+': and it works',[tab.store.cw_groq_key,/^Key validated/.test(status(tab)),busy(tab,'groq-save-btn'),tab.el('groq-key-input').value],[KEY_TWO,true,false,'']);
      tab.advance(TWO*2); await tab.settle();
      expect(name+': and nothing stops it later',[tab.store.cw_groq_key,status(tab)===LATE_KEY,busy(tab,'groq-save-btn')],[KEY_TWO,false,false]);
    });
  }
  await group('9. a first key',async function(){
    var store={}, tab=lift.whole(html,store,NAMES); await tab.settle();
    await check(tab,KEY); tab.advance(TWO); await tab.settle();
    expect('9. a first key, no answer: at the limit nothing is saved and the key is in its box',[keyCheck(tab),store.cw_groq_catalog],[[LATE_KEY,false,'SAVE KEY',KEY,undefined],undefined]);
    tab.app.saveGroqKey(); await tab.settle(); catalogs(tab)[1].answer(200,{data:MODELS}); await tab.settle();
    expect('9. a first key: pressed again it is saved',[store.cw_groq_key,/^Key validated/.test(status(tab))],[KEY,true]);
  });
  await group('9. the key removed, or a newer check, during the wait',async function(){
    var tab=await open();
    await check(tab,KEY_TWO); tab.advance(60000); tab.app.removeGroqKey(); tab.advance(60000); await tab.settle();
    expect('9. a check whose key was removed is stopped at its limit and says nothing',[catalogs(tab)[0].aborted===true,status(tab),busy(tab,'groq-save-btn')],[true,'',false]);
    tab=await open();
    await check(tab,KEY_TWO); tab.advance(60000); await check(tab,'fixture-key-three'); tab.advance(60000); await tab.settle();
    expect('9. an older check is stopped at its limit and leaves the line and the button to the newer one',
      [catalogs(tab)[0].aborted===true,catalogs(tab)[1].aborted===true,keyCheck(tab)],[true,false,['Connecting to Groq...',true,'VALIDATING...','fixture-key-three',KEY]]);
    tab.advance(60000); await tab.settle();
    expect('9. the newer check ends at its own limit',[catalogs(tab)[1].aborted===true,keyCheck(tab)],[true,[LATE_KEY,false,'SAVE KEY','fixture-key-three',KEY]]);
  });

  finished=true;
  console.log('replies_stay_check: '+(failures.length?'FAIL ('+failures.length+')':'PASS')+' ('+htmlPath+')');
  process.exit(failures.length?1:0);
})();
