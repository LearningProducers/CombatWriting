// lists_open_check.js: published means this project, the number shown is the
// number loaded, a download is the app, and clearing the rounds clears their
// answer.
//
// Runs the REAL <script> of index.html, whole and unedited, on the stand-in
// page of tests/page_lift.js (lift.whole). No key, no network, no browser.
// Every text is invented.
//
// What it pins:
//   1. A project shows as published by its own identity, saved with it, and
//      while the entry's title or text is still the project's. An
//      entry from before v41.23 counts only when its text is the project's
//      too, never by a title alone.
//   2. The number beside a saved project is the number the page loads.
//   3. DOWNLOAD saves a file only when what came back is the app.
//   4. CLEAR SYNTHESIS ROUNDS takes the rounds' answer with it, stops one that
//      is still out, and leaves an S/N or Red Flag answer and typed text.
//
// Run from the repo root:   node tests/lists_open_check.js
// Optional first argument: a path to a different index.html to measure.
// Exit 0 on pass; exit 1 on any failure.

var fs=require('fs'), path=require('path');
var lift=require('./page_lift');
var htmlPath=process.argv[2]||path.join(__dirname,'..','index.html');
var html=fs.readFileSync(htmlPath,'utf8');

var failures=[], finished=false;
process.on('exit',function(code){
  if(!finished&&code===0){console.log('lists_open_check: FAIL (stopped before the verdict)');process.exitCode=1;}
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

var NAMES=['onFC','exportAll','importState','loadSlot','newSession','clearSession','deleteSlot','openSlotsOverlay','logVault','publishCanon','clearSynthesisRounds','downloadApp','saveToSlotConfirm','downloadTxtSummary','fireGroqBattle','fireBattle'];
var SLOTS='cw_slots_v1', VAULT='cw_vault_v5', CANON='cw_canon_v5', TS='Dec 1, 2026, 9:00 AM';
function open(store,session){return lift.whole(html,store||{},NAMES,session);}
function fill(tab,fields){Object.keys(fields).forEach(function(id){tab.el(id).value=fields[id];});tab.app.onFC();}
function status(tab){var s=tab.read('getCWStatus')();return [s.status==='CHAMPION',s.inVault,s.inCanon];}
var ONE={sm:'Draft one','project-title-input':'Shared title','vault-title':'Shared entry',insights:'Insight one','final-draft':'Final one'};
var TWO={sm:'Draft two','project-title-input':'Shared title','vault-title':'Shared entry',insights:'Insight two','final-draft':'Final two'};

(async function(){
  // 1. Published.
  await group('1. its own identity',async function(){
    var tab=open(); fill(tab,ONE); tab.app.logVault(); tab.app.publishCanon(); tab.advance(3000);
    expect('1. a project that was logged and published shows so',status(tab),[true,true,true]);
    expect('1. also after a reload',status(open(tab.store,tab.session)),[true,true,true]);
    tab.app.exportAll(); var other=open(); other.app.importState({target:{value:'x',files:[{text:tab.blobs[0]}]}});
    expect('1. and after an export and an import',status(other),[true,true,true]);
    tab.app.newSession(); fill(tab,TWO); tab.advance(3000);
    expect('1. another project with the same titles does not',status(tab),[false,false,false]);
    tab.app.loadSlot(0); expect('1. and the first still does',status(tab),[true,true,true]);
    fill(tab,{'vault-title':'A new name for the entry'}); expect('1. a new entry title does not undo it',status(tab)[1],true);
    fill(tab,{'final-draft':'Final one, changed since'}); expect('1. a final draft changed since is not the published one',status(tab)[2],false);
    tab.app.clearSession(); fill(tab,ONE); expect('1. a project typed anew after a clear is another one',status(tab)[1],false);
  });
  for(const [road,go] of [['typed over in its own slot',function(){}],['typed over in a second slot',function(t){t.app.saveToSlotConfirm(1);}]])await group('1. another piece '+road,async function(){
    var tab=open(); fill(tab,ONE); tab.app.logVault(); tab.advance(3000); go(tab);
    fill(tab,{sm:'Draft three','project-title-input':'New title','vault-title':'New entry',insights:'Insight three','final-draft':'Final three'}); tab.advance(3000);
    tab.blobs.length=0; tab.app.downloadTxtSummary();
    expect('1. another piece '+road+' and never logged does not show as published, nor in the .txt',[status(tab),/PUBLISHED TO/.test(tab.blobs[0])],[[false,false,false],false]);
    var again=open(tab.store,tab.session); expect('1. another piece '+road+': nor after a reload',status(again),[false,false,false]);
  });
  await group('1. edits after logging',async function(){
    var tab=open(); fill(tab,ONE); tab.app.logVault(); fill(tab,{insights:'Insight one, edited since'});
    expect('1. an insight edited after logging still counts',status(tab),[true,true,false]);
    fill(tab,{'vault-title':'New entry'}); expect('1. with a new title as well it is another entry',status(tab),[false,false,false]);
  });
  await group('1. a reload right after',async function(){
    var tab=open(); fill(tab,ONE); tab.advance(3000); tab.app.logVault();
    expect('1. logged and reloaded at once: it still shows',status(open(tab.store,tab.session))[1],true);
  });
  await group('1. older entries',async function(){
    var store={}; store[VAULT]=JSON.stringify([{title:'Shared entry',insights:'Someone else\'s insight',ts:TS,offline:false}]); store[CANON]=JSON.stringify([{title:'Shared title',piece:'Another piece',ts:TS}]);
    var tab=open(store); fill(tab,ONE);
    expect('1. an older entry that shares only a title does not count',status(tab),[false,false,false]);
    store={}; store[VAULT]=JSON.stringify([{title:'Shared entry',insights:'Insight one',ts:TS,offline:false}]); store[CANON]=JSON.stringify([{title:'Shared title',piece:'Final one',ts:TS}]);
    tab=open(store); fill(tab,ONE);
    expect('1. an older entry that holds the project\'s own text still counts',status(tab),[true,true,true]);
  });

  // 2. The number.
  await group('2. the number',async function(){
    var store={}; function s(t,u){return {state:{sm:t},title:t,ts:TS,u:u};}
    store[SLOTS]=JSON.stringify([s('Oldest',1),null,s('Newest',9),s('Middle',5),null]); store.cw_active_slot_v1='0';
    var tab=open(store); tab.app.openSlotsOverlay();
    var rows=tab.el('slots-list').kids.map(function(k){return [Number(/slot-num">(\d+)</.exec(k.innerHTML)[1]),Number(/\((\d+)\)/.exec(k.innerHTML)[1])+1];});
    expect('2. each row shows the number its buttons act on',rows.filter(function(r){return r[0]!==r[1];}),[]);
    expect('2. the newest still comes first',rows.map(function(r){return r[1];}),[3,4,1,2,5]);
    tab.app.loadSlot(2);
    expect('2. the page says the same number when it loads',/SLOT 3 LOADED — Newest/.test(tab.el('restore-banner').textContent),true);
  });

  // 3. The download.
  async function download(end){
    var tab=open(); tab.requests.length=0; tab.app.downloadApp(); await tab.settle();
    end(tab.requests[0]); await tab.settle(); return tab;
  }
  function gives(text,status){return function(r){r.text(status||200,text);};}
  for(const [name,end] of [['a 404 page',gives('<html><title>Not found</title></html>',404)],['a 500 with the app\'s text',gives(html,500)],['a sign-in page',gives('<html><title>Sign in</title></html>')],
    ['an empty answer',gives('')],['half of the app',gives(html.slice(0,Math.floor(html.length/2)))],['a lost connection',function(r){r.fail(new TypeError('x'));}]])await group('3. '+name,async function(){
    var tab=await download(end);
    expect('3. '+name+' is not saved, and the page says the download failed',[tab.blobs.length,tab.alerts.length,/Download failed/.test(tab.alerts[0]||'')],[0,1,true]);
  });
  await group('3. the app',async function(){
    var tab=await download(gives(html));
    expect('3. the app is saved whole',[tab.blobs.length,tab.blobs[0]===html,tab.alerts],[1,true,[]]);
  });

  // 4. Clearing the rounds.
  var A={id:'openai/gpt-oss-120b',object:'model',created:3,owned_by:'OpenAI',active:true,context_window:65536,max_completion_tokens:8192};
  async function crew(){
    var tab=open({cw_groq_key:'fixture-key',cw_groq_armed:'1',cw_groq_catalog:JSON.stringify([A]),cw_groq_slot_a_model:A.id,cw_groq_slot_a_enabled:'1'});
    tab.requests.forEach(function(r){r.answer(200,/api\.groq/.test(r.url)?{data:[A]}:{models:[{name:'dolphin3:latest'}]});}); await tab.settle(); tab.requests.length=0;
    fill(tab,{'final-draft':'Final.',fq:'Q?',sfq:'Q?',nav:'Q?',sn:'Q?'}); return tab;
  }
  async function land(tab){tab.requests.filter(function(r){return r.open;}).forEach(function(r){r.answer(200,{choices:[{message:{content:'Invented answer.'}}],message:{content:'Invented answer.'}});});await tab.settle();}
  for(const f of ['fq','sfq','nav','sn'])await group('4. '+f,async function(){
    var tab=await crew(); tab.app.fireGroqBattle('a',f); await tab.settle(); await land(tab);
    tab.app.clearSynthesisRounds(); tab.advance(3000);
    expect('4. '+f+': the question and its answer are gone, also in storage',[tab.el(f).value,tab.el('battle-groq-x1').value,JSON.parse(tab.store[SLOTS])[0].state['battle-groq-x1'],tab.asked],['','','',['Clear FQ, SFQ, N, and SN fields? Cannot be undone.']]);
  });
  for(const f of ['snratio','redflag'])await group('4. '+f,async function(){
    var tab=await crew(); tab.app.fireGroqBattle('a',f); await tab.settle(); await land(tab); tab.app.clearSynthesisRounds();
    expect('4. '+f+': an answer that is not theirs stays',tab.el('battle-groq-x1').value,'Invented answer.');
  });
  await group('4. typed text',async function(){
    var tab=await crew(); fill(tab,{'battle-groq-x1':'Typed by hand.'}); tab.app.clearSynthesisRounds();
    expect('4. typed text in the answer box stays',tab.el('battle-groq-x1').value,'Typed by hand.');
    tab=await crew(); tab.confirms=[false]; tab.app.fireGroqBattle('a','fq'); await tab.settle(); await land(tab); tab.app.clearSynthesisRounds();
    expect('4. a no clears nothing',[tab.el('fq').value,tab.el('battle-groq-x1').value],['Q?','Invented answer.']);
  });
  await group('4. a round still out',async function(){
    var tab=await crew(); tab.deaf=true; tab.app.fireGroqBattle('a','fq'); tab.app.fireBattle('sfq'); await tab.settle();
    tab.app.clearSynthesisRounds(); await land(tab); tab.advance(3000);
    expect('4. a round still out is stopped, and its answer does not come in',[tab.el('battle-groq-x1').value,tab.el('ollama-resp-sfq').value,!!tab.el('gbb-a-fq').disabled,tab.el('reply-note-battle-groq-x1').textContent],['','',false,'']);
    tab=await crew(); tab.app.fireGroqBattle('a','snratio'); await tab.settle(); tab.app.clearSynthesisRounds(); await land(tab);
    expect('4. an S/N round still out goes on',tab.el('battle-groq-x1').value,'Invented answer.');
  });

  finished=true;
  console.log('lists_open_check: '+(failures.length?'FAIL ('+failures.length+')':'PASS')+' ('+htmlPath+')');
  process.exit(failures.length?1:0);
})();
