// import_check.js: an imported file is checked before it is written, and the
// stored timestamps reach the page escaped.
//
// Reads index.html as text and runs the REAL functions extracted from it by a
// brace walk (never a re-implementation): importState, exportAll, the three
// renders that show a stored timestamp (renderVault, renderCanon,
// renderSlotsOverlay), the escape function and the storage functions behind
// them. The page's start-up block is lifted the same way and run whole. All of
// it runs against a fixture page: invented elements, an invented
// localStorage, an invented file reader. No key, no network, no browser.
// Every text in it is invented.
//
// What it pins:
//   1. A crafted file. A file whose vault, canon and slot timestamps hold
//      markup imports, and no render puts that markup into the page: each
//      render shows it as text (escaped), and no render's HTML holds a raw
//      <img. The same holds when the crafted entries are already in storage.
//   2. A wrong-type file. A vault title that is a number, a canon entry with
//      no piece, a slot without a state, six slots, an active slot of 7 or
//      1.5, a vault that is not an array: each one reads "Invalid file." and
//      writes nothing (no storage key changes, no field changes).
//   3. An honest file. A file made by the page's own EXPORT ALL, from a vault,
//      a canon and saved slots the page's own code wrote, imports unchanged
//      and renders every entry.
//   4. Start-up. A vault entry and a canon entry of the wrong type already in
//      storage do not stop start-up: the page's start-up block runs to its
//      end without throwing.
//
//   5. Round 2 (the reviewer's stop on feb0935):
//      a. A slot whose stored crew note carries a draft number of one billion
//         imports, and the draft list is not padded to it: not by the import
//         and not by start-up. The note is dropped by the load rule; a note
//         with a small whole draft number beside it is kept. This group runs
//         last: on a page without the cure it runs out of memory.
//      b. A slot with no u (a legacy slot) imports.
//      c. A stored slot list that parses to null does not stop the boot
//         restore of the crew memory.
//      d. A session field that is not a string reads "Invalid file." before
//         any field is written.
//      e. The eight clauses group 2 did not reach: the root as an array, a
//         slot state that is an array, a vault insights, a canon title, a
//         canon ts and a slot title that are not strings, a slot u that is
//         not a number, an active slot of -1.
//      f. More vault entries than VAULT_MAX, or more canon pieces than
//         CANON_MAX, read "Invalid file."; exactly that many import. The two
//         limits are the page's own, the ones logVault and publishCanon stop
//         at.
//
//   6. The open text and the saved project it points at. A file from before
//      v41.15 can hold an open text ("session") that is not the text of the
//      slot "activeSlot" names. No text of the file is lost: rows a to f, two
//      projects with one title, two with none, and a session newer than its
//      slot. The files were made by the real v41.13 page (commit 5cfc694) in
//      Chrome; empty boxes are left out. This group runs the whole page.
//
// What it does not pin: how the page looks (the stylesheet is not applied),
// a real browser's HTML parser (a render is read as the string it assigns to
// innerHTML), the session fields (they are written to field values, never to
// HTML), and every other path that reads storage.
//
// Run from the repo root:   node tests/import_check.js
// Optional first argument: a path to a different index.html to measure.
// Exit 0 on pass; exit 1 on any failure.

var fs=require('fs'), path=require('path');
var lift=require('./page_lift');
var htmlPath=process.argv[2]||path.join(__dirname,'..','index.html');
var html=fs.readFileSync(htmlPath,'utf8');

var failures=[], finished=false;
// A run that stops before its verdict line is a failure, never a pass.
process.on('exit',function(code){
  if(!finished&&code===0){console.log('import_check: FAIL (stopped before the verdict)');process.exitCode=1;}
});
function fail(label,why){console.log('FAIL '+label+': '+why);failures.push(label);}
function expect(label,got,want){
  var ok=JSON.stringify(got)===JSON.stringify(want);
  console.log((ok?'PASS ':'FAIL ')+label+': got '+JSON.stringify(got)+', want '+JSON.stringify(want));
  if(!ok)failures.push(label);
}
// A group of checks. What the page throws inside it is one failure line that
// names the group, and the run goes on to the next group.
function group(label,fn){
  try{fn();}catch(e){fail(label,'stopped: '+String(e&&e.message||e));}
}

var from=lift.from(html);

// ── The fixture page. ──
var store={}, alerts=[], blobs=[], made=[];
function node(tag){
  var kids=[];
  var n={tagName:tag,className:'',innerHTML:'',textContent:'',style:{},kids:kids,
    appendChild:function(k){kids.push(k);return k;},
    removeChild:function(k){var i=kids.indexOf(k);if(i>=0)kids.splice(i,1);return k;},
    click:function(){},
    remove:function(){if(n.parent)n.parent.removeChild(n);}};
  made.push(n);
  return n;
}
var el=lift.elements(function(e){
  e.kids=[];
  // innerHTML assigned to a container drops its children, as in a browser.
  var inner='';
  Object.defineProperty(e,'innerHTML',{get:function(){return inner;},set:function(x){inner=String(x);e.kids.length=0;}});
  e.appendChild=function(k){k.parent=e;e.kids.push(k);return k;};
  e.removeChild=function(k){var i=e.kids.indexOf(k);if(i>=0)e.kids.splice(i,1);return k;};
  e.querySelectorAll=function(sel){
    var cls=sel.replace(/^\./,'');
    return e.kids.filter(function(k){return (' '+k.className+' ').indexOf(' '+cls+' ')>=0;});
  };
});
function FakeReader(){}
FakeReader.prototype.readAsText=function(file){this.onload({target:{result:file.text}});};
function FakeBlob(parts){this.text=parts.join('');blobs.push(this);}
var page={
  g:el,
  v:function(id){return el(id).value.trim();},
  localStorage:lift.storage(store),
  alert:function(m){alerts.push(String(m));},
  confirm:function(){return true;},
  document:{createElement:node,body:node('body'),addEventListener:function(){},hidden:false},
  Blob:FakeBlob,
  URL:{createObjectURL:function(){return 'blob:fixture';},revokeObjectURL:function(){}},
  FileReader:FakeReader,
  setTimeout:function(){return 0;},
  setInterval:function(){return 0;},
  clearInterval:function(){},
  FIELDS:['sm','context','final-draft','project-title-input','vault-title','insights'],
  ollamaMode:false, storageBlocked:false,
  battleCounters:{sfq:0,sn:0},
  battleLastCopied:{sfq:null,sn:null},
  // Page functions the import and start-up paths call and this check does
  // not measure.
  ts:function(){return 'Dec 1, 2026, 9:00 AM';},
  checkComplete:function(){}, getFieldsSnapshot:function(){return '';},
  resetGroqMemoryFolds:function(){}, updateMemoryBadges:function(){},
  detectMobile:function(){return true;}, updateOllamaBtn:function(){}, pollOllama:function(){},
  ollamaSeenBefore:function(){return false;}, startOllamaPoll:function(){}, showOllamaCommand:function(){},
  switchTab:function(){}, showCapModal:function(){}
};
var CONSTS=['SLOTS_KEY','ACTIVE_SLOT_KEY','MAX_SLOTS','VAULT_MAX','CANON_MAX','STORAGE_WHY','STORAGE_FULL','TEXT_FIELDS','REPLY_BOXES','CLEARED_KEY'];
var VARS=['GROQ_MEM_MAX_TURNS','GROQ_DRAFT_MAX','modelRuns','replyRecords','replyTexts','cleared','MODEL_CONFIG'];
var FNS=['sanitizeGroqNotes','sanitizeGroqDrafts','loadGroqMemoryFromState','restoreGroqMemoryAtBoot','esc','ldVault','svVault','ldCanon','svCanon','ldSlots','svSlots','getActiveSlot','setActiveSlot',
  'renderVault','renderCanon','renderSlotsOverlay','logVault','publishCanon','saveCurrentToSlot','captureCurrentState',
  'exportAll','importState','settledText','stopModelRuns','leaveProject','failModelRun','endModelRun','showRoundOn','isModelRunOpen','replyRecord','replyReader','captureReplyRecords','loadReplyRecords','showReplyNote','groqDraftHash',
  'putStored','putAllStored','firstEmptySlot','saveFailed','showSaveState','restSaveLabel','endSaveWarning','pageIsSaved','savePending','nothingPending','pageHasText',
  'markSaved','textWaits','noCrewNames','listDamaged','isRecord','isDamagedSlot','nextFullSlot','askFullSlot','isEntry','damagedCard','keepTabSlot','keepTabLeft','showUndo','keepCopy','dropUndo','stateText','standOnSlot','slotChanged','sessionText','dropSession','withIds','newEntryId','ownProjectId','shownById','groqDraftHash','openProject',
  'markImportedNotes'];
// The start-up block: the page's one immediately run function that restores
// the session and renders the vault and the canon.
var bootAt=html.indexOf('(function(){\n  isRestoring=true;');
var boot=bootAt<0?'':html.slice(bootAt,lift.braceEnd(html,html.indexOf('{',bootAt))+1)+')()';
var source=CONSTS.map(from.constant).concat(VARS.map(from.variable)).concat(FNS.map(from.fn)).filter(Boolean).join('\n');
var app=lift.run(page,
  'var isRestoring=false, isMobile=false, pollTimer=null, lastSavedSnapshot="", lastSavedText="", projectId="", saveTimer=null, saveStateTimer=null, saveWarning="", tabSlot=null, tabSeen=null, slotsShown=null, saveProblem="", vaultShown={}, canonShown={};'+
  'var groqMemory={a:[],b:[]}, groqDrafts={a:[],b:[]};\n'+source+
  '\nvar out={};'+lift.exportsOf(FNS)+
  '\nout.boot=function(){'+(boot?boot+';':'throw new Error("the page has no start-up block");')+'};'+
  '\nout.restoring=function(){return isRestoring;};'+
  '\nout.setOllama=function(on){ollamaMode=!!on;};'+
  '\nout.drafts=function(){return groqDrafts;};'+
  '\nout.memory=function(){return groqMemory;};'+
  '\nout.VAULT_MAX=typeof VAULT_MAX==="undefined"?undefined:VAULT_MAX;'+
  '\nout.CANON_MAX=typeof CANON_MAX==="undefined"?undefined:CANON_MAX;'+
  '\nreturn out;'
);

// ── Invented data. ──
var PROBE='<img src=x onerror="MADE_PROBE">';
var PROBE_ESCAPED='&lt;img src=x onerror=&quot;MADE_PROBE&quot;&gt;';
var FIELD_IDS=page.FIELDS;
function reset(){
  Object.keys(store).forEach(function(k){delete store[k];});
  alerts.length=0; blobs.length=0;
  FIELD_IDS.forEach(function(id){el(id).value='';});
  ['vault-entries','canon-entries','slots-list'].forEach(function(id){el(id).kids.length=0;el(id).innerHTML='';});
  el('vault-search').value='';
}
function importText(text){app.importState({target:{files:[{text:text}],value:'x'}});}
// Every HTML string the three renders put into the page.
function rendered(){
  var out=[];
  el('vault-entries').kids.forEach(function(k){out.push(k.innerHTML);});
  el('canon-entries').kids.forEach(function(k){out.push(k.innerHTML);});
  el('slots-list').kids.forEach(function(k){out.push(k.innerHTML);});
  return out;
}
function renderAll(){app.renderVault();app.renderCanon();app.renderSlotsOverlay();}
function crafted(){
  return {
    session:{sm:'Invented draft.'},
    vault:[{title:'Invented vault entry',insights:'Invented insight.',ts:PROBE,offline:false}],
    canon:[{title:'Invented canon piece',piece:'Invented piece text.',ts:PROBE}],
    slots:[{state:{sm:'Invented draft.'},title:'Invented slot',ts:PROBE,u:1}],
    activeSlot:0,
    exportedAt:'Dec 1, 2026, 9:00 AM'
  };
}
function snapshot(){
  return JSON.stringify([store,FIELD_IDS.map(function(id){return el(id).value;})]);
}

// ── 1. A crafted file. ──
group('1. a crafted file',function(){
  reset();
  importText(JSON.stringify(crafted()));
  renderAll();
  var htmls=rendered();
  expect('1. the crafted file imports without an alert',alerts,[]);
  expect('1. three renders show an entry (vault, canon, slot list)',
    [el('vault-entries').kids.length,el('canon-entries').kids.length,el('slots-list').kids.length],[1,1,5]);
  expect('1. no render holds the markup raw',htmls.filter(function(h){return h.indexOf('<img')>=0;}).length,0);
  expect('1. the vault shows the timestamp as text',el('vault-entries').kids[0].innerHTML.indexOf(PROBE_ESCAPED)>=0,true);
  expect('1. the canon shows the timestamp as text',el('canon-entries').kids[0].innerHTML.indexOf(PROBE_ESCAPED)>=0,true);
  expect('1. the slot list shows the timestamp as text',
    htmls.some(function(h){return h.indexOf('<div class="slot-ts">'+PROBE_ESCAPED+'</div>')>=0;}),true);
});
group('1. crafted entries already in storage',function(){
  reset();
  var c=crafted();
  store.cw_vault_v5=JSON.stringify(c.vault);
  store.cw_canon_v5=JSON.stringify(c.canon);
  store.cw_slots_v1=JSON.stringify(c.slots);
  store.cw_active_slot_v1='0';
  renderAll();
  expect('1. from storage, no render holds the markup raw',rendered().filter(function(h){return h.indexOf('<img')>=0;}).length,0);
});

// ── 2. Wrong-type files. ──
var WRONG=[
  ['a vault title that is a number',function(f){f.vault[0].title=5;}],
  ['a vault entry whose offline is not true or false',function(f){f.vault[0].offline='yes';}],
  ['a vault ts that is a number',function(f){f.vault[0].ts=7;}],
  ['a canon entry with no piece',function(f){delete f.canon[0].piece;}],
  ['a canon that is not an array',function(f){f.canon={title:'x'};}],
  ['a vault that is not an array',function(f){f.vault='Invented';}],
  ['a slot with no state',function(f){delete f.slots[0].state;}],
  ['a slot whose ts is an object',function(f){f.slots[0].ts={x:1};}],
  ['six slots',function(f){f.slots=[null,null,null,null,null,null];}],
  ['an active slot of 7',function(f){f.activeSlot=7;}],
  ['an active slot of 1.5',function(f){f.activeSlot=1.5;}],
  ['an active slot that is a string',function(f){f.activeSlot='0';}],
  // 5e. The clauses the list above did not reach.
  ['a root that is an array',function(f){return [f];}],
  ['a slot state that is an array',function(f){f.slots[0].state=[];}],
  ['a vault insights that is not a string',function(f){f.vault[0].insights=3;}],
  ['a canon title that is not a string',function(f){f.canon[0].title=3;}],
  ['a canon ts that is not a string',function(f){f.canon[0].ts=3;}],
  ['a slot title that is not a string',function(f){f.slots[0].title=3;}],
  ['a slot u that is not a number',function(f){f.slots[0].u='1';}],
  ['an active slot of -1',function(f){f.activeSlot=-1;}],
  // 5d. A session field that is not a string, after one that is.
  ['a session field that is not a string',function(f){f.session.context={toString:null,valueOf:null};}],
  // 5f. One over each of the page's own limits.
  ['one vault entry over VAULT_MAX',function(f){f.vault=entries(f.vault[0],need(app.VAULT_MAX,'VAULT_MAX')+1);}],
  ['one canon piece over CANON_MAX',function(f){f.canon=entries(f.canon[0],need(app.CANON_MAX,'CANON_MAX')+1);}]
];
function need(n,name){if(typeof n!=='number')throw new Error('the page names no '+name);return n;}
function entries(one,count){var out=[];for(var i=0;i<count;i++)out.push(Object.assign({},one));return out;}
WRONG.forEach(function(w){
  group('2. '+w[0],function(){
    reset();
    store.cw_vault_v5='[]'; store.cw_canon_v5='[]'; store.cw_slots_v1='[]'; store.cw_active_slot_v1='0';
    el('sm').value='Invented draft already on the page.';
    var before=snapshot();
    var file=crafted(); file.vault[0].ts=file.canon[0].ts=file.slots[0].ts='Dec 1, 2026, 9:00 AM';
    file.session.sm='Invented draft from the file.';
    var threw=null;
    try{var swap=w[1](file);if(swap!==undefined)file=swap;}catch(e){threw=String(e&&e.message||e);}
    try{importText(JSON.stringify(file));renderAll();}catch(e){threw=String(e&&e.message||e);}
    expect('2. '+w[0]+': nothing throws',threw,null);
    expect('2. '+w[0]+': the page says "Invalid file."',alerts,['Invalid file.']);
    expect('2. '+w[0]+': nothing is written',snapshot()===before,true);
  });
});

// ── 3. An honest file, made by the page's own export. ──
group('3. an honest file',function(){
  reset();
  // The page's own code writes the vault, the canon and two saved slots.
  el('vault-title').value='Invented vault title'; el('insights').value='Invented insight <b>with</b> "quotes".';
  app.logVault();
  app.setOllama(true); el('vault-title').value='Invented offline entry'; app.logVault(); app.setOllama(false);
  el('project-title-input').value='Invented project'; el('final-draft').value='Invented final draft.';
  app.publishCanon();
  el('sm').value='Invented strategy text.';
  app.saveCurrentToSlot(0);
  app.saveCurrentToSlot(2);
  app.exportAll();
  var text=blobs.length?blobs[blobs.length-1].text:'';
  var exported=JSON.parse(text||'null');
  expect('3. EXPORT ALL wrote a file',!!exported,true);
  var heldVault=store.cw_vault_v5, heldCanon=store.cw_canon_v5, heldSlots=store.cw_slots_v1;
  // A fresh browser imports it.
  reset();
  importText(text);
  expect('3. the honest file imports without an alert',alerts,[]);
  expect('3. the vault comes back unchanged',store.cw_vault_v5,heldVault);
  expect('3. the canon comes back unchanged',store.cw_canon_v5,heldCanon);
  expect('3. the saved slots come back unchanged',store.cw_slots_v1,heldSlots);
  expect('3. the active slot comes back',store.cw_active_slot_v1,String(exported&&exported.activeSlot));
  expect('3. the session comes back',el('sm').value,'Invented strategy text.');
  renderAll();
  expect('3. it renders: two vault entries, one canon piece, two saved slots',
    [el('vault-entries').kids.length,el('canon-entries').kids.length,
     rendered().filter(function(h){return h.indexOf('slot-ts">Dec 1, 2026, 9:00 AM<')>=0;}).length],[2,1,2]);
});

// ── 4. Start-up with a bad entry already in storage. ──
group('4. start-up',function(){
  reset();
  store.cw_vault_v5=JSON.stringify([{title:5,insights:'Invented insight.',ts:'Dec 1, 2026, 9:00 AM',offline:false}]);
  store.cw_canon_v5=JSON.stringify([{title:'Invented canon piece',ts:'Dec 1, 2026, 9:00 AM'}]);
  var threw=null;
  try{app.boot();}catch(e){threw=String(e&&e.message||e);}
  expect('4. a bad stored vault entry and a bad stored canon entry do not stop start-up',threw,null);
  expect('4. start-up runs to its end',app.restoring(),false);
});

// ── 5. Round 2. ──
group('5b. a slot with no u',function(){
  reset();
  var file=crafted(); file.slots[0].ts='Dec 1, 2026, 9:00 AM'; delete file.slots[0].u;
  file.vault[0].ts=file.canon[0].ts='Dec 1, 2026, 9:00 AM';
  importText(JSON.stringify(file));
  expect('5b. a legacy slot with no u imports without an alert',alerts,[]);
  expect('5b. the slot is stored as the file holds it',JSON.parse(store.cw_slots_v1||'null'),file.slots);
  var threw=null;
  try{app.renderSlotsOverlay();}catch(e){threw=String(e&&e.message||e);}
  expect('5b. the slot list renders it',threw,null);
});
group('5c. a stored slot list that parses to null',function(){
  reset();
  store.cw_slots_v1='null'; store.cw_active_slot_v1='0';
  var threw=null;
  try{app.restoreGroqMemoryAtBoot();}catch(e){threw=String(e&&e.message||e);}
  expect('5c. the boot restore of the crew memory does not throw',threw,null);
  expect('5c. the crew memory is empty',[app.memory().a,app.memory().b],[[],[]]);
});
group('5f. exactly the page\'s limits',function(){
  reset();
  var file=crafted(); file.vault[0].ts=file.canon[0].ts=file.slots[0].ts='Dec 1, 2026, 9:00 AM';
  file.vault=entries(file.vault[0],need(app.VAULT_MAX,'VAULT_MAX'));
  file.canon=entries(file.canon[0],need(app.CANON_MAX,'CANON_MAX'));
  importText(JSON.stringify(file));
  expect('5f. VAULT_MAX vault entries and CANON_MAX canon pieces import without an alert',alerts,[]);
  expect('5f. all of them are stored',[JSON.parse(store.cw_vault_v5||'[]').length,JSON.parse(store.cw_canon_v5||'[]').length],[app.VAULT_MAX,app.CANON_MAX]);
  expect('5f. logVault stops at VAULT_MAX and publishCanon at CANON_MAX',
    [/e\.length>=VAULT_MAX\b/.test(from.fn('logVault')),/e\.length>=CANON_MAX\b/.test(from.fn('publishCanon'))],[true,true]);
});

// ── 6. The open text and the saved project it points at. ──
var MADE_BY_V41_13={
  same:{"session":{"project-title-input":"FIRST","sm":"weeks of work","label-x1":"Gemini","label-x2":"ChatGPT","label-x3":"Dolphin3","final-draft":"the final"},"vault":[],"canon":[],"slots":[{"state":{"project-title-input":"FIRST","sm":"weeks of work","label-x1":"Gemini","label-x2":"ChatGPT","label-x3":"Dolphin3","final-draft":"the final"},"title":"FIRST","ts":"Dec 28, 2026, 8:27 PM","u":1798489652054}],"activeSlot":0,"exportedAt":"Dec 28, 2026, 8:27 PM"},
  blank:{"session":{"label-x1":"Gemini","label-x2":"ChatGPT","label-x3":"Dolphin3"},"vault":[],"canon":[],"slots":[{"state":{"project-title-input":"FIRST","sm":"weeks of work","label-x1":"Gemini","label-x2":"ChatGPT","label-x3":"Dolphin3","final-draft":"the final"},"title":"FIRST","ts":"Dec 28, 2026, 8:27 PM","u":1798489652065}],"activeSlot":0,"exportedAt":"Dec 28, 2026, 8:27 PM"},
  other:{"session":{"project-title-input":"FIRST","sm":"weeks of work","label-x1":"Gemini","label-x2":"ChatGPT","label-x3":"Dolphin3"},"vault":[],"canon":[],"slots":[{"state":{"project-title-input":"FIRST","sm":"weeks of work","label-x1":"Gemini","label-x2":"ChatGPT","label-x3":"Dolphin3"},"title":"FIRST","ts":"Dec 28, 2026, 8:27 PM","u":1798489652386},{"state":{"project-title-input":"SECOND","sm":"another piece"},"title":"SECOND","ts":"Dec 28, 2026, 8:27 PM","u":1798489653016}],"activeSlot":1,"exportedAt":"Dec 28, 2026, 8:27 PM"},
  newer:{"session":{"project-title-input":"FIRST","sm":"weeks of work and one more line","label-x1":"Gemini","label-x2":"ChatGPT","label-x3":"Dolphin3","final-draft":"the final"},"vault":[],"canon":[],"slots":[{"state":{"project-title-input":"FIRST","sm":"weeks of work","label-x1":"Gemini","label-x2":"ChatGPT","label-x3":"Dolphin3"},"title":"FIRST","ts":"Dec 28, 2026, 8:27 PM","u":1798489653342}],"activeSlot":0,"exportedAt":"Dec 28, 2026, 8:27 PM"},
  emptySlot:{"session":{"project-title-input":"NEW","sm":"just typed"},"vault":[],"canon":[],"slots":[{"state":{"project-title-input":"FIRST","sm":"weeks of work","label-x1":"Gemini","label-x2":"ChatGPT","label-x3":"Dolphin3"},"title":"FIRST","ts":"Dec 28, 2026, 8:27 PM","u":1798489653492}],"activeSlot":1,"exportedAt":"Dec 28, 2026, 8:27 PM"},
  differs:{"session":{"project-title-input":"SECOND","sm":"a different piece","label-x1":"Gemini","label-x2":"ChatGPT","label-x3":"Dolphin3"},"vault":[],"canon":[],"slots":[{"state":{"project-title-input":"FIRST","sm":"weeks of work","label-x1":"Gemini","label-x2":"ChatGPT","label-x3":"Dolphin3","final-draft":"the final"},"title":"FIRST","ts":"Dec 28, 2026, 8:27 PM","u":1798489654624}],"activeSlot":0,"exportedAt":"Dec 28, 2026, 8:27 PM"},
  noTitle:{"session":{"sm":"weeks of work, edited","label-x1":"Gemini","label-x2":"ChatGPT","label-x3":"Dolphin3"},"vault":[],"canon":[],"slots":[{"state":{"sm":"weeks of work","label-x1":"Gemini","label-x2":"ChatGPT","label-x3":"Dolphin3"},"title":"Untitled","ts":"Dec 28, 2026, 8:27 PM","u":1798489654976},{"state":{"sm":"another piece"},"title":"(untitled)","ts":"Dec 28, 2026, 8:27 PM","u":1798489655536}],"activeSlot":1,"exportedAt":"Dec 28, 2026, 8:27 PM"},
  sameTitle:{"session":{"project-title-input":"TWIN","sm":"weeks of work, edited","label-x1":"Gemini","label-x2":"ChatGPT","label-x3":"Dolphin3"},"vault":[],"canon":[],"slots":[{"state":{"project-title-input":"TWIN","sm":"weeks of work","label-x1":"Gemini","label-x2":"ChatGPT","label-x3":"Dolphin3"},"title":"TWIN","ts":"Dec 28, 2026, 8:27 PM","u":1798489654950},{"state":{"project-title-input":"TWIN","sm":"another piece"},"title":"TWIN","ts":"Dec 28, 2026, 8:27 PM","u":1798489655551}],"activeSlot":1,"exportedAt":"Dec 28, 2026, 8:27 PM"},
  full:{"session":{"project-title-input":"SIXTH","sm":"a piece of its own"},"vault":[],"canon":[],"slots":[{"state":{"project-title-input":"One","sm":"One text","label-x1":"Gemini","label-x2":"ChatGPT","label-x3":"Dolphin3"},"title":"One","ts":"Dec 28, 2026, 8:27 PM","u":1798489655982},{"state":{"project-title-input":"Two","sm":"Two text"},"title":"Two","ts":"Dec 28, 2026, 8:27 PM","u":1798489656667},{"state":{"project-title-input":"Three","sm":"Three text"},"title":"Three","ts":"Dec 28, 2026, 8:27 PM","u":1798489657345},{"state":{"project-title-input":"Four","sm":"Four text"},"title":"Four","ts":"Dec 28, 2026, 8:27 PM","u":1798489658027},{"state":{"project-title-input":"Five","sm":"Five text"},"title":"Five","ts":"Dec 28, 2026, 8:27 PM","u":1798489658549}],"activeSlot":4,"exportedAt":"Dec 28, 2026, 8:27 PM"}
};
var TEXTS=['project-title-input','sm','final-draft'];
function three(state){return TEXTS.map(function(id){return state[id]||'';});}
function copyOf(x){return JSON.parse(JSON.stringify(x));}
function changed(name,fn){var f=copyOf(MADE_BY_V41_13[name]);fn(f);return f;}
// Imports a file into a whole page over a store. -> what is on the page, the
// list (title, then the three texts), the open slot, what the page said and
// asked, its label, and the same page after a reload.
function bring(file,before,answers){
  var held=before||{}, tab=lift.whole(html,held,['importState','getActiveSlot']);
  if(answers)tab.confirms=answers;
  tab.app.importState({target:{value:'x',files:[{text:JSON.stringify(file)}]}});
  var again=lift.whole(html,held,[],tab.session);
  function shown(t){return TEXTS.map(function(id){return t.el(id).value;});}
  return {page:shown(tab),list:JSON.parse(held.cw_slots_v1||'[]').map(function(x){return x&&[x.title].concat(three(x.state));}),
    at:tab.app.getActiveSlot(),said:tab.alerts,asked:tab.asked,label:tab.el('save-lbl').textContent,again:shown(again),store:held};
}
function apart(name,slot){return ['The text that was open, "'+name+'", differed from its saved project. Both are kept: it is now in slot '+slot+'.'];}
function noRoom(name){return ['This file also holds the text that was open, "'+name+'", and all five slots are full. Import the five saved projects without it? The file keeps it. Cancel imports nothing.'];}
var FIRST=['FIRST','weeks of work','the final'], FIRST_ROW=['FIRST'].concat(FIRST);
// [row, the file, what is on the page, the open slot, the list, what the page says, what it asks]
var ROWS=[
  ['a. the open text is empty: the saved project opens as it is',MADE_BY_V41_13.blank,FIRST,0,[FIRST_ROW],[],[]],
  ['a. the file of the report',{session:{'project-title-input':'',sm:'','final-draft':''},slots:[{state:{'project-title-input':'FIRST',sm:'weeks of work','final-draft':'the final'},title:'FIRST',ts:'x',u:1}],activeSlot:0},FIRST,0,[FIRST_ROW],[],[]],
  ['b. the open text is the saved project',MADE_BY_V41_13.same,FIRST,0,[FIRST_ROW],[],[]],
  ['b. the open text is another project of the file: that one opens',MADE_BY_V41_13.other,['FIRST','weeks of work',''],0,[['FIRST','FIRST','weeks of work',''],['SECOND','SECOND','another piece','']],[],[]],
  ['c. the slot it points at is empty: the open text goes there',MADE_BY_V41_13.emptySlot,['NEW','just typed',''],1,[['FIRST','FIRST','weeks of work',''],['NEW','NEW','just typed','']],[],[]],
  ['d. a session newer than its slot takes the slot',MADE_BY_V41_13.newer,['FIRST','weeks of work and one more line','the final'],0,[['FIRST','FIRST','weeks of work and one more line','the final']],[],[]],
  ['d. and the title in the list follows its text',changed('newer',function(f){f.session['project-title-input']='FIRST, renamed';}),['FIRST, renamed','weeks of work and one more line','the final'],0,[['FIRST, renamed','FIRST, renamed','weeks of work and one more line','the final']],[],[]],
  ['e. the two differ: both are kept',MADE_BY_V41_13.differs,['SECOND','a different piece',''],1,[FIRST_ROW,['SECOND','SECOND','a different piece','']],apart('SECOND',2),[]],
  ['e. only the final draft was emptied: the saved one is kept too',changed('same',function(f){delete f.session['final-draft'];}),['FIRST','weeks of work',''],1,[FIRST_ROW,['FIRST','FIRST','weeks of work','']],apart('FIRST',2),[]],
  ['e. the title was changed: both are kept',changed('same',function(f){f.session['project-title-input']='OTHER';}),['OTHER','weeks of work','the final'],1,[FIRST_ROW,['OTHER','OTHER','weeks of work','the final']],apart('OTHER',2),[]],
  ['e. two projects with the same title',MADE_BY_V41_13.sameTitle,['TWIN','weeks of work, edited',''],2,[['TWIN','TWIN','weeks of work',''],['TWIN','TWIN','another piece',''],['TWIN','TWIN','weeks of work, edited','']],apart('TWIN',3),[]],
  ['e. two projects with no title',MADE_BY_V41_13.noTitle,['','weeks of work, edited',''],2,[['Untitled','','weeks of work',''],['(untitled)','','another piece',''],['Untitled','','weeks of work, edited','']],apart('Untitled',3),[]]
];
ROWS.forEach(function(r){
  group('6. '+r[0],function(){
    var got=bring(copyOf(r[1]));
    expect('6'+r[0]+': the page, the open slot and the list',[got.page,got.at,got.list],[r[2],r[3],r[4]]);
    expect('6'+r[0]+': what it says and asks, the label, and a reload',[got.said,got.asked,got.label,got.again],[r[5],r[6],'IMPORTED',r[2]]);
  });
});
group('6b. an equal project keeps what the open text does not hold',function(){
  var file=copyOf(MADE_BY_V41_13.same);
  file.slots[0].state.__groqDraftsA=['invented-hash']; file.slots[0].title='A name of its own';
  var got=bring(file);
  expect('6b. an equal project is stored as the file holds it',JSON.parse(got.store.cw_slots_v1)[0],file.slots[0]);
});
group('6f. every slot is full',function(){
  var full=MADE_BY_V41_13.full, five=['One','Two','Three','Four','Five'].map(function(n){return [n,n,n+' text',''];});
  var yes=bring(copyOf(full));
  expect('6f. no free slot, and the person goes on: it asks, and the five projects stand as saved',[yes.asked,yes.said,yes.list,yes.at,yes.page,yes.label],[noRoom('SIXTH'),[],five,4,['Five','Five text',''],'IMPORTED']);
  var no=bring(copyOf(full),{cw_probe_left_alone:'1'},[false]);
  expect('6f. Cancel imports nothing',[no.asked,no.list,no.page,Object.keys(no.store),no.label==='IMPORTED'],[noRoom('SIXTH'),[],['','',''],['cw_probe_left_alone'],false]);
  var untitled=copyOf(full); delete untitled.session['project-title-input'];
  expect('6f. with no title it is called Untitled',bring(untitled).asked,noRoom('Untitled'));
  var one=copyOf(full); one.session=copyOf(one.slots[1].state);
  var b=bring(one);
  expect('6f. five full slots and an open text that is one of them: nothing is asked, and that one opens',[b.asked,b.said,b.at,b.list],[[],[],1,five]);
});

// Last: on a page without the cure, this pads a list to a billion entries.
group('5a. a crew note with a huge draft number',function(){
  reset();
  var file=crafted(); file.vault[0].ts=file.canon[0].ts=file.slots[0].ts='Dec 1, 2026, 9:00 AM';
  file.slots[0].state.__groqMemoryA=[
    {v:2,stage:'sparring-sm',rating:null,points:'Invented point, kept.',draft:2,ts:1},
    {v:2,stage:'battle-sfq',rating:null,points:'Invented point, crafted.',draft:1e9,ts:2}
  ];
  file.slots[0].state.__groqDraftsA=['invented-hash-one','invented-hash-two'];
  importText(JSON.stringify(file));
  expect('5a. the file imports without an alert',alerts,[]);
  expect('5a. the import does not pad the draft list',app.drafts().a.length,2);
  expect('5a. the load rule drops the crafted note and keeps the other',app.memory().a.map(function(n){return [n.points,n.draft];}),[['Invented point, kept.',2]]);
  var threw=null;
  try{app.boot();app.restoreGroqMemoryAtBoot();}catch(e){threw=String(e&&e.message||e);}
  expect('5a. the page still starts',threw,null);
  expect('5a. start-up does not pad the draft list',app.drafts().a.length,2);
});

finished=true;
console.log('import_check: '+(failures.length?'FAIL ('+failures.length+')':'PASS')+' ('+htmlPath+')');
process.exit(failures.length?1:0);
