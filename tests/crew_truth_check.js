// crew_truth_check.js: the crew's models and the key say what is true.
//
// Runs the REAL <script> of index.html, whole and unedited, on the stand-in
// page of tests/page_lift.js (lift.whole). No key, no network, no browser. The
// key, the models and the answers are invented.
//
// What it pins:
//   1. The drawer names the model each slot runs, also after a choice in a
//      slot. When both slots run one model, or only one is left, the drawer
//      and both slots say so, and stop saying so when it is no longer true.
//   2. A slot the page switched off because it had no model comes back on with
//      a model. One the person switched off stays off.
//   3. The key check: only a 401 is a bad key. No connection, 403, 429, a 500,
//      an empty list and an answer that cannot be read each say what they are.
//      Nothing is stored, and a stored key and what was typed are kept.
//   4. While offline shows, no crew round goes out, called straight, as a
//      staggered start or as a retry, and none leaves a button off.
//   5. A key removed in another tab: each of the three ways to fire a round
//      says so beside its answer box, brings that line into view, and brings
//      the set-up line back. Nothing
//      is sent, and the box and its button stay as they were.
//   6. Storage full: ARM GROQ arms the crew for the visit. DISARM takes it
//      away, stops a running round and holds through a reload. A slot's switch
//      or model that could not be saved stays as stored, and the page says so
//      once. In a browser that blocks saving the sentence names that cause.
//
// Run from the repo root:   node tests/crew_truth_check.js
// Optional first argument: a path to a different index.html to measure.
// Exit 0 on pass; exit 1 on any failure.

var fs=require('fs'), path=require('path');
var lift=require('./page_lift');
var htmlPath=process.argv[2]||path.join(__dirname,'..','index.html');
var html=fs.readFileSync(htmlPath,'utf8');

var failures=[], finished=false;
process.on('exit',function(code){
  if(!finished&&code===0){console.log('crew_truth_check: FAIL (stopped before the verdict)');process.exitCode=1;}
});
function fail(label,why){console.log('FAIL '+label+': '+why);failures.push(label);}
function expect(label,got,want){
  var ok=JSON.stringify(got)===JSON.stringify(want);
  console.log((ok?'PASS ':'FAIL ')+label+': got '+JSON.stringify(got)+(ok?'':', want '+JSON.stringify(want)));
  if(!ok)failures.push(label);
}
async function group(label,fn){
  try{await fn();}catch(e){fail(label,'stopped: '+String(e&&e.message||e));}
}
process.on('unhandledRejection',function(e){fail('a promise the page left unhandled',String(e&&e.message||e));});

var NAMES=['saveGroqKey','saveGroqSlotModel','saveGroqSlotEnabled','armGroq','fireGroq','fireGroqCustom','fireGroqCustomPrompt','fireGroqAll','fireGroqBattle','toggleOllamaMode','exitOllamaMode'];
function model(id,owner,made){return {id:id,object:'model',created:made,owned_by:owner,active:true,context_window:65536,max_completion_tokens:8192};}
var A=model('openai/gpt-oss-120b','OpenAI',3), B=model('qwen/fixture-9b','Qwen',2), A2=model('openai/gpt-oss-20b','OpenAI',1);
var KEY='gsk_invented-key-1', KEY_TWO='gsk_invented-key-2';
var PLACES=['slot-note-drawer','slot-note-a','slot-note-b','slot-note-battle-a','slot-note-battle-b'];
// A visit with a stored key: the page reads the catalog at start-up.
async function visit(store,models,blocked){
  var tab=lift.whole(html,store,NAMES,undefined,undefined,blocked);
  tab.requests.forEach(function(r){if(/api\.groq/.test(r.url)){if(models)r.answer(200,{data:models});else r.fail(new TypeError('x'));}else r.fail(new TypeError('x'));});
  await tab.settle(); tab.requests.length=0;
  return tab;
}
function on(tab,slot){return tab.store['cw_groq_slot_'+slot+'_enabled']!=='0';}
function lines(tab){return PLACES.map(function(id){return tab.el(id).textContent;});}
function drawer(tab,slot){return tab.el('groq-drawer-model-'+slot).textContent;}

(async function(){
  // 1. What the slots run.
  await group('1. two models',async function(){
    var tab=await visit({cw_groq_key:KEY},[A,B]), la=tab.read('getModelConfig')(A.id).slotBlurb, lb=tab.read('getModelConfig')(B.id).slotBlurb;
    expect('1. two models: the drawer names both and no line speaks of one',[drawer(tab,'a'),drawer(tab,'b'),lines(tab).join('')],[la,lb,'']);
    tab.app.saveGroqSlotModel('b',A.id);
    var name=tab.read('getModelLabel')(A.id);
    expect('1. one model picked for both: the drawer names what runs',[drawer(tab,'a'),drawer(tab,'b')],[la,la]);
    expect('1. one model picked for both: the drawer and both slots say so',lines(tab).map(function(t){return t.indexOf(name)>=0&&/both/.test(t)&&/no second voice/i.test(t);}),[true,true,true,true,true]);
    tab.app.saveGroqSlotModel('b',B.id);
    expect('1. two models again: the lines are gone and the drawer names both',[lines(tab).join(''),drawer(tab,'b')],['',lb]);
  });
  await group('1. one model left',async function(){
    var tab=await visit({cw_groq_key:KEY},[A]), name=tab.read('getModelLabel')(A.id);
    expect('1. one model left: the drawer and both slots say so',lines(tab).map(function(t){return t.indexOf(name)>=0&&/only one model/i.test(t);}),[true,true,true,true,true]);
    tab.app.saveGroqSlotModel('b',A.id);
    expect('1. one model left and picked for both: they say that',lines(tab).map(function(t){return /both/.test(t);}),[true,true,true,true,true]);
  });
  await group('1. no catalog',async function(){
    var tab=await visit({},null);
    expect('1. with no catalog read yet there is no such line',lines(tab).join(''),'');
  });

  // 2. The switch.
  await group('2. switched off by the page',async function(){
    var store={cw_groq_key:KEY}; await visit(store,[A,B]);
    var tab=await visit(store,[A]);
    expect('2. a slot with no model is off',[on(tab,'a'),on(tab,'b')],[true,false]);
    tab=await visit(store,[A,B]);
    expect('2. it comes back on when a model for it is back',[on(tab,'a'),on(tab,'b'),tab.el('groq-slot-row-b').classList.contains('groq-slot-disabled')],[true,true,false]);
    tab=await visit(store,[A]); tab=await visit(store,[A]); tab=await visit(store,[A,B]);
    expect('2. also after two visits without one',on(tab,'b'),true);
    tab=await visit(store,[A]); tab.app.saveGroqSlotModel('b',A.id);
    expect('2. and when the person picks a model for it',on(tab,'b'),true);
  });
  await group('2. switched off by the person',async function(){
    var store={cw_groq_key:KEY}, tab=await visit(store,[A,B]);
    tab.app.saveGroqSlotEnabled('b',false);
    await visit(store,[A]); tab=await visit(store,[A,B]);
    expect('2. a slot the person switched off stays off when its model leaves and returns',on(tab,'b'),false);
    store={cw_groq_key:KEY}; await visit(store,[A,B]); tab=await visit(store,[A]);
    tab.app.saveGroqSlotEnabled('b',true); tab.app.saveGroqSlotEnabled('b',false);
    tab=await visit(store,[A,B]);
    expect('2. so does one the person switched off while it had no model',on(tab,'b'),false);
    tab.app.saveGroqSlotModel('b',A2.id);
    expect('2. and picking a model does not switch it on',on(tab,'b'),false);
    expect('2. slot C, off from the start, is not switched on',store.cw_groq_slot_c_enabled==='1',false);
  });

  // 3. The key check.
  var ENDS=[
    ['a 401',function(r){r.answer(401,{error:{message:'invented'}});},/^Invalid key/],
    ['no connection',function(r){r.fail(new TypeError('invented'));},/connection/i],
    ['a 403',function(r){r.answer(403,{error:{message:'invented'}});},/403/],
    ['a 429',function(r){r.answer(429,{error:{message:'invented'}});},/429/],
    ['a 500',function(r){r.answer(500,{error:{message:'invented'}});},/500/],
    ['a 503',function(r){r.answer(503,{});},/503/],
    ['a 418',function(r){r.answer(418,{});},/418/],
    ['an empty list',function(r){r.answer(200,{data:[]});},/no model/i],
    ['a list with nothing for this app',function(r){r.answer(200,{data:[model('whisper-invented','X',1)]});},/no model/i],
    ['an answer that is not JSON',function(r){r.garble(200);},/could not be read/i]
  ];
  for(const stored of [KEY,undefined])for(const [name,end,says] of ENDS)await group('3. '+name,async function(){
    var tab=await visit(stored?{cw_groq_key:stored}:{},stored?[A,B]:null), held=tab.store.cw_groq_catalog;
    tab.el('groq-key-input').value=KEY_TWO; tab.app.saveGroqKey(); await tab.settle();
    end(tab.requests.filter(function(r){return /\/models$/.test(r.url);})[0]); await tab.settle();
    var status=tab.el('groq-key-status').textContent, with1=stored?', with a key stored':'';
    expect('3. '+name+with1+': the page says what it is, and only a 401 is a bad key',[says.test(status),/invalid/i.test(status),/err/.test(tab.el('groq-key-status').className)],[true,name==='a 401',true]);
    expect('3. '+name+with1+': the stored key, the typed one and the catalog are kept, and the button is back',
      [tab.store.cw_groq_key,tab.el('groq-key-input').value,tab.store.cw_groq_catalog===held,!!tab.el('groq-save-btn').disabled,/saved key/.test(status)],[stored,KEY_TWO,true,false,!!stored]);
    expect('3. '+name+with1+': no key stands in the line',/gsk_/.test(status),false);
  });
  await group('3. a good key',async function(){
    var tab=await visit({},null);
    tab.el('groq-key-input').value=KEY; tab.app.saveGroqKey(); await tab.settle();
    tab.requests[0].answer(200,{data:[A,B]}); await tab.settle();
    expect('3. a good key is stored as before',[tab.store.cw_groq_key,/^Key validated/.test(tab.el('groq-key-status').textContent)],[KEY,true]);
  });

  // 4. Offline.
  async function offline(){
    // The mark of a browser that has found Ollama before: the page looks for it at load.
    var tab=lift.whole(html,{cw_groq_key:KEY,cw_ollama_seen:'1'},NAMES);
    tab.requests.forEach(function(r){r.answer(200,/api\.groq/.test(r.url)?{data:[A,B]}:{models:[{name:'dolphin3:latest'}]});}); await tab.settle(); tab.requests.length=0;
    return fill(tab);
  }
  function fill(tab){['sm','context','final-draft','human-notes','fq','sfq','nav','sn'].forEach(function(id){tab.el(id).value='Invented text.';});return tab;}
  function crew(tab){return tab.requests.filter(function(r){return /api\.groq/.test(r.url);});}
  for(const [name,fire] of [['the rating round',function(t){t.app.fireGroq('a');}],['the crew prompt',function(t){t.app.fireGroqCustom('a','Q?','Draft.','Brief.',false);}],['the crew prompt from its button',function(t){t.app.fireGroqCustomPrompt('a');}],
    ['the whole crew',function(t){t.app.fireGroqAll();t.advance(5000);}],['a Battle round',function(t){t.app.fireGroqBattle('a','sfq');}],['the S/N round',function(t){t.app.fireGroqBattle('b','snratio');}]])await group('4. '+name,async function(){
    var tab=await offline(); tab.app.toggleOllamaMode(); fire(tab); await tab.settle();
    expect('4. '+name+', offline: nothing is sent, no waiting line, no button off',[crew(tab).length,tab.el('r-x1').value,tab.el('battle-groq-x1').value,!!tab.el('groq-fire-a').disabled],[0,'','',false]);
    tab.app.exitOllamaMode(); fire(tab); await tab.settle();
    expect('4. '+name+', online again: it goes out',crew(tab).length>0,true);
  });
  await group('4. a staggered start',async function(){
    var tab=await offline(); tab.app.fireGroqAll(); tab.advance(500); await tab.settle(); var before=crew(tab).length;
    tab.app.toggleOllamaMode(); tab.advance(9000); await tab.settle();
    expect('4. a start still waiting does not go out once offline shows',[before,crew(tab).length],[1,1]);
  });
  // The three ways to fire a round: its name, its answer box, its button.
  var ROUNDS=[['the rating round','r-x1','groq-fire-a',function(t){t.app.fireGroq('a');}],
    ['the crew prompt','r-x1','groq-fire-a',function(t){t.app.fireGroqCustomPrompt('a');}],['a Battle round','battle-groq-x1','gbb-a-fq',function(t){t.app.fireGroqBattle('a','fq');}]];
  for(const [name,box,btn,fire] of ROUNDS)for(const armed of [true,false])await group('4. a retry, '+name,async function(){
    var tab=await offline(); if(armed)tab.app.armGroq(); tab.deaf=true;
    fire(tab); await tab.settle(); crew(tab)[0].answer(404,{error:{message:'invented'}}); await tab.settle();
    tab.app.toggleOllamaMode();
    crew(tab).forEach(function(r){if(r.open)r.answer(200,{data:[A2,B]});}); await tab.settle();
    expect('4. a retry of '+name+(armed?'':', crew not armed')+': none goes out once offline shows, and nothing is stuck',
      [crew(tab).filter(function(r){return /completions/.test(r.url);}).length,tab.el(box).value,!!tab.el(btn).disabled],[1,'',false]);
  });

  // 5. The key was removed in another tab.
  var NO_KEY='No Groq key is saved in this browser. It may have been removed in another tab. Open AI CREW to add it again.';
  for(const [name,box,btn,fire] of ROUNDS)await group('5. '+name,async function(){
    var store={cw_groq_key:KEY,cw_groq_armed:'1'}, tab=fill(await visit(store,[A,B])), other=await visit(store,[A,B]);
    var steps=function(){return ['sparring','battle'].map(function(stage){return tab.el('crew-step-'+stage).style.display;});};
    tab.el(box).value='An invented earlier answer.'; var label=tab.el(btn).textContent, hidden=steps();
    var line=tab.el('reply-note-'+box), views=[]; line.scrollIntoView=function(how){views.push([line.textContent,steps(),how]);};
    other.read('removeGroqKey()'); fire(tab); await tab.settle();
    expect('5. '+name+': once the page has its new lines, the line is brought into view by the nearest edge',views,[[NO_KEY,['',''],{block:'nearest'}]]);
    expect('5. '+name+', the key removed in another tab: the line beside the box says so, and both set-up lines are back',
      [tab.el('reply-note-'+box).textContent,hidden,steps()],[NO_KEY,['none','none'],['','']]);
    expect('5. '+name+': nothing is sent, the crew stays armed, and the box and its button are as they were',
      [crew(tab).length,tab.read('groqArmed'),tab.el(box).value,tab.el(btn).textContent,!!tab.el(btn).disabled],[0,true,'An invented earlier answer.',label,false]);
    store.cw_groq_key=KEY; fire(tab); await tab.settle();
    expect('5. '+name+', with a key stored again: the round goes out and the line is gone',[crew(tab).length,tab.el('reply-note-'+box).textContent],[1,'']);
  });
  await group('5. a box with no line beside it',async function(){
    var tab=await visit({cw_groq_key:KEY,cw_groq_armed:'1'},[A,B]); delete tab.store.cw_groq_key; tab.read("noGroqKey('no such box')");
    expect('5. a box with no line beside it: nothing is thrown, and the set-up line comes back',tab.el('crew-step-sparring').style.display,'');
  });

  // 6. Storage full. press: a crew control is pressed -> what the page threw, or '' when it ran to its end.
  function press(tab,code){try{tab.read(code);return '';}catch(e){return String(e&&e.message||e);}}
  function full(tab){tab.full=function(){return true;};return tab;}
  function cards(tab){return ['card-SPARRING','card-BATTLE'].map(function(id){return tab.el(id).classList.contains('groq-armed');});}
  await group('6. ARM GROQ and DISARM',async function(){
    var store={cw_groq_key:KEY}, tab=full(fill(await visit(store,[A,B])));
    expect('6. storage full, ARM GROQ: nothing is thrown, both cards are armed, and no mark is stored',
      [press(tab,'armGroq()'),cards(tab),tab.read('groqArmed'),'cw_groq_armed' in store],['',[true,true],true,false]);
    store.cw_groq_armed='1'; tab=full(fill(await visit(store,[A,B]))); tab.app.fireGroq('a'); await tab.settle();
    var threw=press(tab,'disarmGroq()'), after=[cards(tab),!!crew(tab)[0].aborted,tab.el('r-x1').value,'cw_groq_armed' in store];
    expect('6. storage full, DISARM: nothing is thrown, the crew is gone from both cards, the running round is stopped, and the mark is gone',
      [threw,after],['',[[false,false],true,'',false]]);
    expect('6. and after a reload the crew is not armed',cards(full(await visit(store,[A,B]))),[false,false]);
    tab.full=null; tab.read('armGroq()'); var stored=store.cw_groq_armed, armed=cards(await visit(store,[A,B])); tab.read('disarmGroq()');
    expect('6. with room again ARM GROQ and DISARM hold through a reload',[stored,armed,cards(await visit(store,[A,B]))],['1',[true,true],[false,false]]);
    // As in Chromium: a full storage takes no new entry, and still takes 0 or 1 over the other.
    tab.read('armGroq()'); tab.full=function(k){return !(k in store);}; tab.read('disarmGroq()'); var off=cards(await visit(store,[A,B])); tab.read('armGroq()');
    expect('6. storage full with a mark stored: DISARM holds through a reload, and so does an ARM GROQ after it',[off,cards(await visit(store,[A,B]))],[[false,false],[true,true]]);
    tab.full=null; tab.read('armGroq()'); full(tab).read("window.localStorage.removeItem=function(){throw new Error('fixture: refused');}");
    expect('6. a DISARM whose mark cannot be taken away still takes the crew away',[press(tab,'disarmGroq()'),cards(tab)],['',[false,false]]);
  });
  await group('6. the switch and the model of a slot',async function(){
    var LIST=[A,B,A2], store={cw_groq_key:KEY,cw_groq_armed:'1'}, tab=full(fill(await visit(store,LIST))), toggle=tab.el('groq-toggle-b');
    var STAYS=' Slot B stays as it was.', shown=function(t){return ['groq-model-b','groq-battle-model-b'].map(function(id){return t.el(id).value;});};
    toggle.checked=false; var threw=press(tab,"saveGroqSlotEnabled('b',false)"); tab.app.fireGroqCustomPrompt('b'); await tab.settle();
    expect('6. storage full, slot B switched off: the page says once that it stays, the switch shows on again, and its round still goes out',
      [threw,tab.alerts,toggle.checked,on(tab,'b'),crew(tab).length],['',['Storage is full.'+STAYS],true,true,1]);
    tab.alerts.length=0; tab.el('groq-model-b').value=A2.id; threw=press(tab,"saveGroqSlotModel('b','"+A2.id+"')"); tab.app.fireGroq('b'); await tab.settle();
    expect('6. storage full, another model picked for slot B: the page says once that it stays, Sparring and Battle show the stored model,'+
      ' and the next round runs it',[threw,tab.alerts,shown(tab),JSON.parse(crew(tab)[1].opts.body).model],['',['Storage is full.'+STAYS],[B.id,B.id],B.id]);
    tab.full=null; tab.alerts.length=0; tab.app.saveGroqSlotEnabled('b',false); tab.app.saveGroqSlotModel('b',A2.id); var again=await visit(store,LIST);
    expect('6. with room again both are stored with nothing said, and hold through a reload',[tab.alerts,on(again,'b'),shown(again)],[[],false,[A2.id,A2.id]]);
    tab=await visit({},null,'calls'); tab.alerts.length=0; tab.el('groq-toggle-b').checked=false; threw=press(tab,"saveGroqSlotEnabled('b',false)");
    expect('6. in a browser that blocks saving the switch says so and shows on again',
      [threw,tab.alerts,tab.el('groq-toggle-b').checked],['',['This browser blocks saving.'+STAYS],true]);
  });

  finished=true;
  console.log('crew_truth_check: '+(failures.length?'FAIL ('+failures.length+')':'PASS')+' ('+htmlPath+')');
  process.exit(failures.length?1:0);
})();
