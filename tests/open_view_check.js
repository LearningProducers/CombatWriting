// open_view_check.js: nothing typed is replaced by a waiting line or a reply,
// or taken by a clear that cannot be undone.
//
// Runs the REAL <script> of index.html, whole and unedited, on the stand-in
// page of tests/page_lift.js (lift.whole). Every request the page makes is
// held open until the check answers it. No key, no network, no browser. The
// key, the models, the replies and every text are invented.
//
// What it pins, on each of the six paths that wait for a model:
//   - While a round runs on an answer box neither the box nor its expanded
//     view can be typed in, and the view shows the box's earlier text.
//   - When the last round on the box ends, with a reply or without, the view
//     shows what the box holds, under the name of the model that gave it, and
//     can be typed in again. What is typed then is saved with the reply.
//   - COPY ALL during a round takes the box's earlier text.
//   - So do 📋 and 🔊 beside the box (v41.35): never the waiting line, and nothing from a box cleared meanwhile.
//   - The six clear buttons ask nothing and offer UNDO (v41.34): lines a to l. A CLEAR that takes nothing ends no UNDO (v41.35): line m.
//   - A CLEAR that storage refuses keeps the UNDO of the CLEAR before it, also over a reload: line n.
//
// What it does not pin: that a real browser refuses the keys. That was
// measured in Chrome.
//
// Run from the repo root:   node tests/open_view_check.js
// Optional first argument: a path to a different index.html to measure.
// Exit 0 on pass; exit 1 on any failure.

var fs=require('fs'), path=require('path');
var lift=require('./page_lift');
var htmlPath=process.argv[2]||path.join(__dirname,'..','index.html');
var html=fs.readFileSync(htmlPath,'utf8');

var failures=[], finished=false;
process.on('exit',function(code){
  if(!finished&&code===0){console.log('open_view_check: FAIL (stopped before the verdict)');process.exitCode=1;}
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
  'saveGroqKey','removeGroqKey','saveGroqSlotEnabled','appendGroqMemory','openFieldOverlay','closeFieldOverlay','clearFieldOverlay','undoClear','copyAllCrew','copyAllBattle'];
var KEY='fixture-key-one';
function model(id,owner,made){return {id:id,object:'model',created:made,owned_by:owner,active:true,context_window:65536,max_completion_tokens:8192};}
var OLD_A=model('openai/gpt-oss-120b','OpenAI',3), NEW_A=model('openai/gpt-oss-20b','OpenAI',2), ONE_B=model('qwen/fixture-9b','Qwen',1);
var MODELS=[OLD_A,NEW_A,ONE_B];
var DRAFT='Invented draft: the ferry leaves at dawn.', BRIEF='Invented brief: a notice for riders.', QUESTION='Invented question: does it hold?';
var REPLY='Rating: 4/10. Invented reply.';
var WAITING=/Groq thinking|DOLPHIN3 IS GENERATING/;

function slotOf(text){return {state:{sm:text,'project-title-input':text},title:text,ts:'Dec 1, 2026, 9:00 AM',u:1};}
// A tab with a project in slot 1 of 5 and another in slot 3 (or on slots), the crew armed. Or, for a reload or another tab, on the storage as it stands (stored).
async function open(session,slots,blocked,stored){
  var store=stored||{cw_groq_key:KEY,cw_groq_armed:'1',cw_groq_catalog:JSON.stringify(MODELS),
    cw_groq_slot_a_model:OLD_A.id,cw_groq_slot_b_model:ONE_B.id,cw_groq_slot_a_enabled:'1',cw_groq_slot_b_enabled:'1',
    cw_slots_v1:JSON.stringify(slots||[slotOf('Project one'),null,slotOf('Project three')]),cw_active_slot_v1:'0'};
  var tab=lift.whole(html,store,NAMES,session,undefined,blocked);
  for(var i=0;i<tab.requests.length;i++){
    var r=tab.requests[i];
    if(/\/models$/.test(r.url))r.answer(200,{data:MODELS}); else r.fail(new TypeError('fixture: no Ollama'));
  }
  await tab.settle();
  tab.requests.length=0;
  if(stored)return tab;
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
function chats(tab){return tab.requests.filter(function(r){return /\/chat(\/completions)?$/.test(r.url);});}
function good(r){r.answer(200,{choices:[{message:{content:REPLY}}],message:{content:REPLY}});}

(async function(){
  var EARLIER='Invented earlier text.';
  function view(tab){return tab.el('field-overlay-textarea');}
  function typeInView(tab,text){var o=view(tab);if(o.readOnly)return false;o.value=text;o.oninput.call(o);return true;}
  function pair(tab,id){return [view(tab).value,!!view(tab).readOnly,!!tab.el(id).readOnly];}
  for(const p of PATHS)for(const when of ['before the round','during the round']){
    var title=''+p[0]+', the view opened '+when;
    await group(title,async function(){
      var tab=await open(), id=p[1]; tab.el(id).value=EARLIER; tab.app.onFC(); tab.advance(3000);
      if(when==='before the round')tab.app.openFieldOverlay(id,'A');
      p[3](tab); await tab.settle();
      if(when!=='before the round')tab.app.openFieldOverlay(id,'A');
      expect(title+': the view shows the earlier text, and neither it nor the box can be typed in',pair(tab,id),[EARLIER,true,true]);
      tab.app.clearFieldOverlay();
      expect(title+': nor cleared from the view',[view(tab).value,WAITING.test(tab.el(id).value)],[EARLIER,true]);
      good(chats(tab)[0]); await tab.settle();
      expect(title+': the reply shows in the view, and typing works again',pair(tab,id),[REPLY,false,false]);
      var typed=typeInView(tab,REPLY+' And a word.'); tab.advance(3000); tab.app.closeFieldOverlay();
      expect(title+': what is typed then is added to the reply, on the page and in storage',
        [typed,tab.el(id).value,JSON.parse(tab.store.cw_slots_v1)[0].state[id]],[true,REPLY+' And a word.',REPLY+' And a word.']);
    });
  }
  await group('a round that fails',async function(){
    var tab=await open(); tab.el('r-x1').value=EARLIER; tab.app.openFieldOverlay('r-x1','A');
    tab.app.fireGroq('a'); await tab.settle(); chats(tab)[0].fail(new TypeError('invented')); await tab.settle();
    expect('a round that fails gives the view back with the earlier text',pair(tab,'r-x1'),[EARLIER,false,false]);
    tab.app.fireGroq('a'); await tab.settle(); tab.app.newSession(); var open_=pair(tab,'r-x1').slice(1); tab.app.closeFieldOverlay();
    expect('a new session ends the round too, and closing the view puts nothing into it',[open_,tab.el('r-x1').value],[[false,false],'']);
  });
  await group('two rounds on one box',async function(){
    var tab=await open(), id='battle-groq-x1'; tab.el(id).value=EARLIER; tab.app.openFieldOverlay(id,'A');
    tab.app.fireGroqBattle('a','fq'); tab.app.fireGroqBattle('a','snratio'); await tab.settle();
    chats(tab)[0].answer(200,{choices:[{message:{content:'First reply.'}}]}); await tab.settle();
    expect('two rounds on one box: the first reply shows, and it stays closed to typing for the second',pair(tab,id),['First reply.',true,true]);
    chats(tab)[1].answer(200,{choices:[{message:{content:'Second reply.'}}]}); await tab.settle();
    expect('two rounds on one box: after the second it is open',pair(tab,id),['Second reply.',false,false]);
  });
  await group('another box',async function(){
    var tab=await open(); tab.app.openFieldOverlay('r-x2','B'); tab.app.fireGroq('a'); await tab.settle();
    expect('a round on another box leaves the view alone',[!!view(tab).readOnly,typeInView(tab,'Typed for B.'),tab.el('r-x2').value],[false,true,'Typed for B.']);
    good(chats(tab)[0]); await tab.settle();
    expect('and its reply too',[view(tab).value,tab.el('r-x2').value],['Typed for B.','Typed for B.']);
  });
  await group('the name over the view',async function(){
    var tab=await open(); tab.app.openFieldOverlay('r-x1','Old name'); tab.app.fireGroq('a'); await tab.settle(); good(chats(tab)[0]); await tab.settle();
    expect('the view names the model whose reply it shows',tab.el('field-overlay-label').textContent,'GPT-OSS 120B');
  });
  await group('COPY ALL',async function(){
    var tab=await open(), button=tab.el('copy-all-btn');
    tab.el('r-x1').value='Reader A said this.'; tab.el('r-x2').value='Reader B said that.'; tab.el('battle-groq-x1').value='Battle A.'; tab.app.onFC();
    tab.app.fireGroq('a'); tab.app.fireGroqBattle('a','fq'); tab.app.fireGroqBattle('b','fq'); await tab.settle();
    tab.app.copyAllCrew(button); await tab.settle();
    expect('COPY ALL in Sparring during a round takes the earlier text',[WAITING.test(tab.copied),/Reader A said this\./.test(tab.copied),/Reader B said that\./.test(tab.copied)],[false,true,true]);
    tab.copied=''; tab.app.copyAllBattle(button); await tab.settle();
    expect('so does the one in Battle, which leaves an empty box out',tab.copied,'GPT-OSS 120B:\nBattle A.');
  });
  // ── v41.34: a clear asks nothing and can be taken back: lines a to l. Each button is pressed as the markup wires it. ──
  function wired(tab,fn,from){tab.read(new RegExp('onclick="('+fn+'\\([^"]*\\))"').exec(html.slice(from||0))[1]);}   function cross(id){return function(t){wired(t,'clearField',html.indexOf('<textarea id="'+id+'"'));};}
  function note(t){return t.el('cleared-note').textContent;}   function at(t){return t.read('getActiveSlot()');}
  // bar: what the bar says, whether it shows, and whether the tab's storage keeps a copy. slot: a saved project, the open one unless i is given.
  function bar(t){return [note(t),t.el('cleared-bar').classList.contains('show'),t.session.cw_cleared_v1!==undefined];}
  function slot(t,i){var s=JSON.parse(t.store.cw_slots_v1||'[]')[i===undefined?at(t):i];return s?{state:s.state,title:s.title}:null;}
  function texts(t,ids){return ids.map(function(id){return t.el(id).value;});}   function type(t,id,text){t.el(id).value=text;t.app.onFC();t.advance(3000);}
  function tabOn(t,session){return open(session,null,null,t.store);}   // a reload: tabOn(t,t.session). Another tab: tabOn(t).
  var SEEN=['sm','context','final-draft','human-notes','fq','sfq','ollama-sparring-hp','vault-title','insights'], NONE=['',false,false], SAVED=DRAFT+' Saved.', NEW='A new invented draft.', OTHER='The other tab wrote this.', OLD_NAME='GPT-OSS 120B';
  // A saved project with a title, texts, crew notes, round numbers, an id and a reply under its model's name. In a blocked browser: the texts.
  async function project(session,slots,blocked){
    var t=await open(session,slots,blocked); t.el('vault-title').value='Invented vault title'; type(t,'insights','Invented insight.'); if(blocked)return t;
    t.el('project-title-input').value='Pier notice'; t.app.fireGroq('a'); await t.settle(); good(chats(t)[0]); await t.settle(); t.read('battleCounters.sfq=2,battleCounters.sn=3,ownProjectId()'); type(t,'sm',SAVED); t.requests.length=0; return t;
  }
  var CLEARS=[['the ✕ on a box',['human-notes'],cross('human-notes')],['CLEAR ALL in Sparring',['human-notes','ollama-sparring-hp','r-x1'],'clearSparringStage'],
    ['✕ CLEAR in the expanded view',['sm'],function(t){t.app.openFieldOverlay('sm','A');wired(t,'clearFieldOverlay');t.app.closeFieldOverlay();t.app.onFC();}],   // onFC: the stand-in page sends no input event
    ['CLEAR SYNTHESIS ROUNDS',['fq','sfq'],'clearSynthesisRounds'],['CLEAR beside Key Insights',['vault-title','insights'],'clearVaultFields'],['CLEAR in the header',SEEN,'clearSession']];
  function press(t,c){if(typeof c[2]==='string')wired(t,c[2]);else c[2](t);}
  for(const c of CLEARS)await group('a. '+c[0],async function(){
    var tab=await project(), before=texts(tab,SEEN), whole=c[1]===SEEN; press(tab,c); tab.advance(3000);
    expect('a. '+c[0]+' asks nothing, empties its boxes and offers UNDO, with '+(whole?'a':'no')+' copy in the tab',[tab.asked,texts(tab,c[1]).join(''),bar(tab)],[[],'',['Cleared.',true,whole]]);
    tab.app.undoClear(); var again=await tabOn(tab,tab.session);
    expect('a. '+c[0]+', UNDO, reload with no wait: every text is there and the bar is gone',[texts(again,SEEN),bar(again)],[before,NONE]);
    press(again,c); again.advance(3000); if(!whole)press(again,c); var third=await tabOn(again,again.session);
    expect('j. '+c[0]+(whole?'':', and again on empty boxes: one to undo')+'; after a reload '+(whole?'the UNDO is still offered':'the text is gone and no bar shows'),[note(again),texts(third,c[1]).join(''),bar(third)],['Cleared.','',whole?['Cleared.',true,true]:NONE]);
  });
  await group('the bar, b, c',async function(){
    var tab=await open(null,null,null,{}); CLEARS.forEach(function(c){press(tab,c);});
    expect('a clear that took nothing away asks nothing and adds nothing; the bar\'s line is always in the page, as a status line',[tab.asked,bar(tab),/<div id="cleared-bar"><span id="cleared-note" role="status"><\/span><button/.test(html)],[[],NONE,true]);
    tab=await project(); press(tab,CLEARS[0]); press(tab,CLEARS[3]); var two=note(tab); tab.app.undoClear(); var one=[note(tab)].concat(texts(tab,['fq','human-notes'])); wired(tab,'dropUndo'); tab.app.undoClear();
    expect('two clears are counted, each UNDO takes back the newest, and HIDE ends the rest',[two,one,bar(tab),tab.el('human-notes').value],['Cleared. 2 to undo.',['Cleared.',QUESTION,''],NONE,'']);
    tab=await project(); press(tab,CLEARS[1]); tab.el('human-notes').value='Typed since.'; tab.el('sm').value=''; tab.app.undoClear();
    expect('b. UNDO refills only boxes that the clear emptied and that are still empty',texts(tab,['human-notes','ollama-sparring-hp','r-x1','sm']),['Typed since.',QUESTION,REPLY,'']);
    tab=await project(); var before=slot(tab), name=tab.read("replyReader('r-x1')"); tab.app.clearSession(); var gone=slot(tab); tab.app.clearSession(); tab.app.undoClear();
    expect('c. a project with a title, round numbers, crew notes, an id and a reply under its model\'s name: CLEAR empties its slot, a second press at once ends nothing, and after UNDO the saved slot equals the one before',[before.title,before.state.__snCount,before.state.__groqMemoryA.length>0,!!before.state.__project,name,gone,slot(tab),tab.read("replyReader('r-x1')"),bar(tab)],['Pier notice',3,true,true,OLD_NAME,null,before,OLD_NAME,NONE]);
    tab.app.clearSession(); tab.el('sm').value=NEW; tab.app.undoClear();
    expect('c. a draft typed since is saved in its own slot, and the old project opens in a free one',[slot(tab,0).state.sm,slot(tab,1),tab.el('sm').value,at(tab)],[NEW,before,SAVED,1]);
    tab=await project(null,[0,1,2,3,4].map(function(i){return slotOf('Project '+i);})); before=slot(tab); tab.app.clearSession(); tab.el('sm').value=NEW; tab.app.undoClear();
    expect('c. with no free slot the page says so, the draft stays, and so does the UNDO',[tab.alerts,tab.el('sm').value,bar(tab)],[['Every slot is full. Delete a saved project other than this one, then press UNDO again.'],NEW,['Cleared.',true,true]]);
  });
  var ENDS=[['LOAD','Project three',function(t){t.app.loadSlot(2);}],['NEW SESSION','',function(t){t.app.newSession();}],['a delete of the open project','',function(t){t.app.deleteSlot(at(t));}],
    ['an IMPORT that opens a project','Imported invented draft.',function(t){t.app.importState({target:{files:[{text:JSON.stringify({session:{sm:'Imported invented draft.'}})}],value:'x'}});}]];
  for(const e of ENDS)await group('d. '+e[0],async function(){
    var tab=await project(); tab.app.clearSession(); tab.el('human-notes').value=QUESTION; type(tab,'sm',NEW); press(tab,CLEARS[0]); var had=note(tab); e[2](tab); var page=texts(tab,SEEN); tab.app.undoClear();
    expect('d. '+e[0]+' ends every UNDO: no bar, no copy in the tab, and UNDO changes nothing',[had,page[0],bar(tab),texts(tab,SEEN)],['Cleared. 2 to undo.',e[1],NONE,page]);
  });
  await group('d. another CLEAR, and two tabs',async function(){
    var tab=await project(); tab.app.clearSession(); type(tab,'sm',NEW); tab.app.clearSession(); var one=note(tab); tab.app.undoClear();
    expect('d. another CLEAR in the header ends the one before: one to undo, and it is the newer project',[one].concat(texts(tab,['sm','context']),[bar(tab)]),['Cleared.',NEW,'',NONE]);
    var a=await project(), before=slot(a); a.app.clearSession(); var b=await tabOn(a); type(b,'sm',OTHER); a.app.undoClear();
    expect('d. another tab took the slot after the CLEAR: its text stands, and UNDO puts the project in a free slot',[slot(a,0).state.sm,slot(a),at(a),a.alerts],[OTHER,before,1,['Another tab changed slot 1. This project is now in slot 2.']]);
    a=await project(); before=slot(a); b=await tabOn(a); type(b,'sm',OTHER); a.app.clearSession(); a.app.undoClear();
    expect('d. another tab changed the slot before the CLEAR: its text stands, and UNDO puts the project in a free slot',[slot(a,0).state.sm,slot(a),at(a)],[OTHER,before,1]);
  });
  await group('e, f',async function(){
    var tab=await project(), x1=cross('r-x1'); type(tab,'r-x1',EARLIER); x1(tab); tab.app.fireGroq('a'); await tab.settle(); var waits=WAITING.test(tab.el('r-x1').value); tab.app.undoClear();
    var kept=slot(tab).state['r-x1']; chats(tab)[0].fail(new TypeError('invented')); await tab.settle(); var back=tab.el('r-x1').value; tab.app.fireGroq('a'); await tab.settle(); wired(tab,'clearSparringStage'); tab.app.undoClear(); chats(tab)[1].fail(new TypeError('invented')); await tab.settle();
    expect('e. a clear, a round, UNDO while it runs, then the round fails: the older text is saved, never the waiting line, and it is back. A clear during the round: the same',[waits,kept,back,tab.el('r-x1').value],[true,EARLIER,EARLIER,EARLIER]);
    x1(tab); tab.app.fireGroq('a'); await tab.settle(); good(chats(tab)[2]); await tab.settle(); tab.app.undoClear();
    expect('e. a reply that lands before the UNDO stays, under its model\'s name',[tab.el('r-x1').value,tab.read("replyReader('r-x1')")],[REPLY,OLD_NAME]);
    x1(tab); tab.advance(3000); tab.app.fireGroq('b'); await tab.settle(); good(chats(tab)[3]); await tab.settle(); var newer=tab.read("replyReader('r-x2')"); tab.app.undoClear();
    expect('f. the model\'s name comes back with its reply, and the name on a newer reply stays, on the page and in the saved copy',[!!newer,tab.read("replyReader('r-x1')"),tab.read("replyReader('r-x2')"),Object.keys(slot(tab).state.__replies)],[true,OLD_NAME,newer,['r-x1','r-x2']]);
  });
  await group('g, h, i',async function(){
    var tab=await project(); tab.app.openFieldOverlay('sm','A'); wired(tab,'clearFieldOverlay'); var shown=[view(tab).value]; tab.app.undoClear(); shown.push(view(tab).value); tab.app.closeFieldOverlay();
    expect('g. in the expanded view: ✕ CLEAR empties it, UNDO fills it again, and after EXIT the text is in the box and in storage',[shown,tab.el('sm').value,slot(tab).state.sm],[['',SAVED],SAVED,SAVED]);
    wired(tab,'clearSynthesisRounds'); var reset=tab.read('[battleCounters.sfq,battleCounters.sn]'); tab.read('battleCounters.sn=1'); tab.app.undoClear();
    expect('h. after CLEAR SYNTHESIS ROUNDS, UNDO brings back the round numbers that are still at zero, in the saved copy too',[reset,tab.read('[battleCounters.sfq,battleCounters.sn]'),slot(tab).state.__sfqCount],[[0,0],[2,1],2]);
    press(tab,CLEARS[0]); tab.full=function(){return true;}; tab.app.undoClear();
    expect('i. storage full at an UNDO pressed at once: the text is on the page, storage holds the cleared copy, the label says not saved, and closing the page asks',[tab.el('human-notes').value,slot(tab).state['human-notes'],tab.el('save-lbl').textContent,tab.fire('beforeunload').stopped],[QUESTION,'','⚠ SAVE FAILED — STORAGE FULL',true]);
    tab=await project(null,null,'calls'); press(tab,CLEARS[1]); tab.advance(3000); tab.app.undoClear();
    expect('i. in a browser that blocks saving: the text is on the page, the label says not saved, and closing the page asks',[tab.el('human-notes').value,tab.el('save-lbl').textContent,tab.fire('beforeunload').stopped],[QUESTION,'NOT SAVED',true]);
  });
  await group('j, k, l',async function(){
    var tab=await project(), before=slot(tab); tab.app.clearSession(); tab=await tabOn(tab,tab.session); var back=bar(tab); tab.app.undoClear();
    expect('j. CLEAR, reload, UNDO: the bar is there after the reload, the project is back, and the copy is gone',[back,slot(tab),bar(tab)],[['Cleared.',true,true],before,NONE]);
    tab.app.clearSession(); wired(tab,'dropUndo'); var kept=JSON.stringify(tab.session), seen=[]; tab=await tabOn(tab,tab.session);
    expect('j. CLEAR, HIDE, reload: no bar, and nothing of the project in the tab\'s storage',[bar(tab),/Invented|Pier/.test(kept)],[NONE,false]);
    var BAD=['x','null','[]','{"state":[]}','{"state":{"sm":5}}','{"state":{"sm":"Invented."},"title":5}']; for(const bad of BAD)seen.push(bar(await open({cw_cleared_v1:bad},null,null,{})));
    expect('j. a copy that is no project is not offered, and is removed',seen,BAD.map(function(){return NONE;}));
    tab=await project('blocked'); before=slot(tab); tab.confirms=[false]; tab.app.clearSession(); var no=[tab.asked.slice(),slot(tab),tab.el('sm').value]; tab.app.clearSession();
    expect('k. where the tab cannot keep the copy, CLEAR asks first, in the old words: on no nothing changes; on yes it clears, with no bar',[no,tab.asked.length,tab.el('sm').value,slot(tab),bar(tab)],[[['Clear all fields? Cannot be undone.'],before,SAVED],2,'',null,NONE]);
    tab=await project(); tab.read('TEXT_FIELDS').forEach(function(id){tab.el(id).value='';}); tab.app.onFC(); tab.advance(3000); var notes=tab.read('groqMemory.a.length'); tab.app.clearSession(); var after=[tab.asked,tab.read('groqMemory.a.length'),note(tab)]; tab.app.undoClear();
    expect('l. CLEAR offers UNDO when it took crew notes and no text, and UNDO brings the notes back',[notes>0,after,tab.read('groqMemory.a.length')],[true,[[],0,'Cleared.'],notes]);
  });
  await group('m',async function(){
    var tab=await open(null,null,null,{}); type(tab,'sm',DRAFT); beside(tab,'clearField','sm'); tab.advance(3000); wired(tab,'clearSession');
    var stands=bar(tab), empty=tab.el('sm').value; tab.app.undoClear();
    expect('m. a project whose only text is its draft: the ✕ beside it, then CLEAR on the page that is now empty. The bar still stands,'+
      ' and UNDO brings the draft back, on the page and in storage',[empty,stands,tab.el('sm').value,slot(tab)&&slot(tab).state.sm],['',['Cleared.',true,false],DRAFT,DRAFT]);
  });
  await group('n',async function(){
    var tab=await project(), before=slot(tab); tab.app.clearSession(); type(tab,'sm',NEW); tab.full=function(){return true;}; tab.app.clearSession();
    var refused=[tab.alerts,tab.el('sm').value,JSON.parse(tab.session.cw_cleared_v1).state.sm]; tab=await tabOn(tab,tab.session); tab.app.undoClear();
    expect('n. CLEAR, a new draft, storage full, CLEAR again: the page refuses, the draft stays, and the tab\'s copy is the older project again. After a reload UNDO brings it back',
      [refused,slot(tab),slot(tab,0).state.sm],[[['Storage is full. This project is not saved and stays open.'],NEW,SAVED],before,NEW]);
  });
  // ── v41.35: during a round, 📋 and 🔊 beside a box take what it held before, never the waiting line ──
  // Presses the button the markup wires to fn on that box. this: some button of the page.
  function beside(t,fn,id){t.read(new RegExp('onclick="('+fn+"\\('"+id+"'[^\"]*)\"").exec(html)[1].replace('this',"g('copy-all-btn')"));}
  // -> [what 📋 put on the clipboard, what 🔊 read aloud]
  async function taken(t,id){
    t.copied=''; t.spoken.length=0; beside(t,'cpf(?:CrewX)?',id); beside(t,'tts',id); await t.settle(); t.read('ttsStop()');
    return [t.copied,t.spoken.map(function(s){return s.text;}).join(' | ')];
  }
  for(const p of [PATHS[0],PATHS[2],PATHS[3]])await group('📋 and 🔊, '+p[0],async function(){
    var tab=await open(), id=p[1], NEXT='Rating: 9/10. Invented second reply.', named=function(name,text){return (id==='r-x1'?name+':\n':'')+text;};
    p[3](tab); await tab.settle(); var first=await taken(tab,id); good(chats(tab)[0]); await tab.settle();
    tab.read("saveGroqSlotModel('a','"+NEW_A.id+"')"); p[3](tab); await tab.settle(); var second=await taken(tab,id);
    beside(tab,'clearField',id); var emptied=await taken(tab,id);
    chats(tab)[1].answer(200,{choices:[{message:{content:NEXT}}],message:{content:NEXT}}); await tab.settle();
    var want=[['',''],[named(OLD_NAME,REPLY),REPLY],['',''],[named(tab.read("getModelLabel('"+NEW_A.id+"')").toUpperCase(),NEXT),NEXT]];
    expect('📋 and 🔊 during '+p[0]+': nothing from an empty box, then the earlier answer (in Sparring under the name of the model that gave it),'+
      ' and nothing once the box is cleared. After the round, the reply',[first,second,emptied,await taken(tab,id)],want);
  });

  finished=true;
  console.log('open_view_check: '+(failures.length?'FAIL ('+failures.length+')':'PASS')+' ('+htmlPath+')');
  process.exit(failures.length?1:0);
})();
