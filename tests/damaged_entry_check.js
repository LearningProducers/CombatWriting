// damaged_entry_check.js: one damaged entry shows as damaged and leaves the
// rest of its list working, and the page never writes over it.
//
// Runs the REAL <script> of index.html, whole and unedited, on the stand-in
// page of tests/page_lift.js (lift.whole). No key, no network, no browser.
// Every text is invented.
//
// What it pins:
//   1. Saved projects: a damaged one has a row that says so, the others load,
//      save and delete, and no save, new session or import lands on it
//      unasked. A page that opens on it opens empty and saves elsewhere.
//   2. Vault and Canon: the same, with what the entry holds shown as text.
//   3. A list that cannot be read at all is not written over, and the page
//      says the save failed.
//   4. An export holds what is damaged under a name of its own, so the file
//      opens again and nothing is lost.
//
// Run from the repo root:   node tests/damaged_entry_check.js
// Optional first argument: a path to a different index.html to measure.
// Exit 0 on pass; exit 1 on any failure.

var fs=require('fs'), path=require('path');
var lift=require('./page_lift');
var htmlPath=process.argv[2]||path.join(__dirname,'..','index.html');
var html=fs.readFileSync(htmlPath,'utf8');

var failures=[], finished=false;
process.on('exit',function(code){
  if(!finished&&code===0){console.log('damaged_entry_check: FAIL (stopped before the verdict)');process.exitCode=1;}
});
function fail(label,why){console.log('FAIL '+label+': '+why);failures.push(label);}
function short(x){var s=JSON.stringify(x);return s&&s.length>260?s.slice(0,260)+'...':s;}
function expect(label,got,want){
  var ok=JSON.stringify(got)===JSON.stringify(want);
  console.log((ok?'PASS ':'FAIL ')+label+': got '+short(got)+(ok?'':', want '+short(want)));
  if(!ok)failures.push(label);
}
function group(label,fn){
  try{fn();}catch(e){fail(label,'stopped: '+String(e&&e.message||e));}
}
var NAMES=['onFC','exportAll','importState','loadSlot','newSession','clearSession','deleteSlot','saveToSlotConfirm','openSlotsOverlay','logVault','publishCanon','renderVault','renderCanon','getActiveSlot','delVault','delCanon','svEdVault','svEdCanon'];
var SLOTS='cw_slots_v1', ACTIVE='cw_active_slot_v1', VAULT='cw_vault_v5', CANON='cw_canon_v5', TS='Dec 1, 2026, 9:00 AM';
function good(t){return {state:{sm:t,'project-title-input':t},title:t,ts:TS,u:1};}
function storeOf(slots,active){var s={};s[SLOTS]=JSON.stringify(slots);s[ACTIVE]=String(active||0);return s;}
function open(store,session){return lift.whole(html,store,NAMES,session);}
function type(tab,text){tab.el('sm').value=text;tab.app.onFC();tab.advance(3000);}
function stored(store,key){return JSON.parse(store[key||SLOTS]);}
function rows(tab){return tab.el('slots-list').kids.map(function(k){return k.innerHTML;});}
function bring(tab,file){tab.app.importState({target:{value:'x',files:[{text:typeof file==='string'?file:JSON.stringify(file)}]}});}

var BROKEN=[['a word','word'],['a number',5],['true',true],['an empty text',''],['a zero',0],['a list',['x']],['a record with no state',{title:'Lost',ts:TS}],['a state that is a list',{state:['x'],title:'T',ts:TS}],
  ['a state that is null',{state:null,title:'T',ts:TS}],['a title that is a number',{state:{sm:'x'},title:7,ts:TS}],['a field that is a number',{state:{sm:7},title:'T',ts:TS}],['a field that is a record',{state:{sm:{a:1}},title:'T',ts:TS}]];

// 1. Saved projects.
BROKEN.forEach(function(b){
  group('1. '+b[0],function(){
    var store=storeOf([good('One'),b[1],good('Three')]), tab=open(store);
    tab.app.openSlotsOverlay(); var r=rows(tab), mine=r.filter(function(h){return /slot-num">2</.test(h);})[0]||'';
    expect('1. '+b[0]+': five rows, and the damaged one says so and offers no load and no save',[r.length,/DAMAGED/.test(mine),/loadSlot|saveToSlot/.test(mine)],[5,true,false]);
    tab.app.loadSlot(2); expect('1. '+b[0]+': another project loads',[tab.el('sm').value,tab.alerts],['Three',[]]);
    type(tab,'Three, edited'); tab.app.newSession(); type(tab,'A new one');
    expect('1. '+b[0]+': saves and a new session leave it as it was',[stored(store)[1],stored(store)[2].state.sm,stored(store)[3].state.sm],[b[1],'Three, edited','A new one']);
    tab.app.loadSlot(1); expect('1. '+b[0]+': a load of it changes nothing',[tab.el('sm').value,stored(store)[1]],['A new one',b[1]]);
    tab.app.openSlotsOverlay(); tab.app.deleteSlot(0); expect('1. '+b[0]+': a delete of another works',[stored(store)[0],stored(store)[1]],[null,b[1]]);
  });
  group('1. open on '+b[0],function(){
    var store=storeOf([good('One'),b[1]],1), tab=open(store);
    expect('1. a page that opens on '+b[0]+' is empty',tab.el('sm').value,'');
    type(tab,'Typed here');
    expect('1. a page that opens on '+b[0]+' saves elsewhere, and a reload has it',[stored(store)[1],stored(store)[2]&&stored(store)[2].state.sm,open(store,tab.session).el('sm').value],[b[1],'Typed here','Typed here']);
  });
});
group('1. every other slot full',function(){
  var store=storeOf([good('One'),'damaged',good('Three'),good('Four'),good('Five')]), tab=open(store);
  tab.app.newSession();
  expect('1. with every other slot full a new session asks for a slot that is not the damaged one',[/slot 3 — "Three"\?/.test(tab.asked[1]||''),tab.app.getActiveSlot()],[true,2]);
  store=storeOf([good('One'),'damaged',good('Three'),good('Four'),good('Five')]); tab=open(store); bring(tab,{session:{sm:'From a file'}});
  expect('1. so does a session file',[/slot 3 — "Three"\?/.test(tab.asked[0]||''),stored(store)[1],stored(store)[2].state.sm],[true,'damaged','From a file']);
  store=storeOf(['damaged',good('Two'),good('Three'),good('Four'),good('Five')]); tab=open(store); type(tab,'Typed here');
  expect('1. a page on the damaged one with no slot free writes nothing, and says it is not saved',[stored(store)[0],/NOT SAVED/.test(tab.el('save-lbl').textContent),tab.el('sm').value,tab.alerts.length,/damaged/i.test(tab.alerts[0]||'')],['damaged',true,'Typed here',1,true]);
});
group('1. a delete of it',function(){
  var store=storeOf([good('One'),'damaged']), tab=open(store); tab.app.openSlotsOverlay(); tab.confirms=[false]; tab.app.deleteSlot(1);
  expect('1. the person can delete it, and is asked',[tab.asked.length,stored(store)[1]],[1,'damaged']);
  tab.app.deleteSlot(1); expect('1. and then it is gone',stored(store)[1],null);
});

// 2. Vault and Canon.
[['vault',VAULT,'insights','insights','logVault','renderVault'],['canon',CANON,'piece','final-draft','publishCanon','renderCanon']].forEach(function(k){
  function entry(t){var e={title:t,ts:TS,id:'id'+t};e[k[2]]='text of '+t;if(k[0]==='vault')e.offline=false;return e;}
  function cards(tab){return tab.el(k[0]+'-entries').kids.map(function(x){return x.innerHTML;});}
  function press(tab,fn,t){var h=cards(tab).filter(function(x){return x.indexOf('text of '+t)>=0;})[0],m=new RegExp('onclick="('+fn+'\\([^"]*\\))"').exec(h);tab.read(m[1]);return h;}
  var V=k[0]==='vault'?'Vault':'Canon', lost={title:'Lost <b>words</b>',note:'kept words'}, num={title:7,ts:TS}; num[k[2]]='x';
  [['null',null],['a word','word'],['a number',5],['a list',['x']],['a record with no text',lost],['a title that is a number',num]].forEach(function(b){
    group('2. '+k[0]+', '+b[0],function(){
      var store={}; store[k[1]]=JSON.stringify([entry('A'),b[1],entry('B')]); var tab=open(store), c=cards(tab);
      expect('2. '+k[0]+', '+b[0]+': three cards, one says damaged and has no buttons',[c.length,c.filter(function(h){return /DAMAGED/.test(h);}).length,/onclick/.test(c.filter(function(h){return /DAMAGED/.test(h);})[0]||'onclick')],[3,1,false]);
      tab.el(k[3]).value='text of C'; tab.app[k[4]]();
      press(tab,'del'+V,'A');
      var h=press(tab,'ed'+V,'B'), box=/<textarea[^>]*id="([^"]+)"/.exec(h)[1]; tab.el(box).value='text of B, edited'; press(tab,'svEd'+V,'B');
      expect('2. '+k[0]+', '+b[0]+': an add, a delete and an edit of others leave it as it was',stored(store,k[1]).map(function(e){return e&&typeof e==='object'&&e[k[2]]&&typeof e.title==='string'?e[k[2]]:e;}),['text of C',b[1],'text of B, edited']);
    });
  });
  group('2. '+k[0]+', what it holds',function(){
    var store={}; store[k[1]]=JSON.stringify([lost]); var tab=open(store), h=cards(tab)[0];
    expect('2. '+k[0]+': what a damaged entry holds is shown, as text',[h.indexOf('kept words')>=0,h.indexOf('<b>words')],[true,-1]);
    if(k[0]==='vault'){tab.el('vault-search').value='a'; tab.app.renderVault(); expect('2. vault: a search does not stop on it',tab.el('vault-entries').kids.length,0);}
  });
});

// 3. A list that cannot be read at all.
[['cut text','[{"state":'],['a bare word','word'],['a record','{"a":1}']].forEach(function(d){
  group('3. saved projects, '+d[0],function(){
    var store={}; store[SLOTS]=d[1]; var tab=open(store); type(tab,'Typed here');
    expect('3. saved projects, '+d[0]+': the save writes nothing over it and says it failed',[store[SLOTS],/SAVE FAILED/.test(tab.el('save-lbl').textContent),tab.el('sm').value],[d[1],true,'Typed here']);
    tab.app.clearSession(); expect('3. saved projects, '+d[0]+': nor does a clear',[store[SLOTS],tab.el('sm').value],[d[1],'']);
    tab.confirms=[false]; tab.asked.length=0; bring(tab,{session:{sm:'x'},slots:[good('x')],activeSlot:0});
    expect('3. saved projects, '+d[0]+': an import asks before it replaces it',[tab.asked.length,/cannot be read now, 1 in the file/.test(tab.asked[0]||''),store[SLOTS]],[1,true,d[1]]);
  });
  [['Vault',VAULT,'insights','logVault'],['Canon',CANON,'final-draft','publishCanon']].forEach(function(k){
    group('3. '+k[0]+', '+d[0],function(){
      var store={}; store[k[1]]=d[1]; var tab=open(store); tab.alerts.length=0; tab.el(k[2]).value='New text'; tab.app[k[3]]();
      expect('3. '+k[0]+', '+d[0]+': an add writes nothing over it and says so',[store[k[1]],tab.alerts.length>0,tab.el(k[2]).value],[d[1],true,'New text']);
      tab.confirms=[false]; tab.asked.length=0; bring(tab,k[0]==='Vault'?{vault:[]}:{canon:[]});
      expect('3. '+k[0]+', '+d[0]+': an import asks before it replaces it',[tab.asked.length,store[k[1]]],[1,d[1]]);
    });
  });
});

// 4. The export.
group('4. the export',function(){
  var store=storeOf([good('One'),{title:'Lost',ts:TS},good('Three')]);
  store[VAULT]=JSON.stringify([{title:'V',insights:'v',ts:TS,offline:false,id:'v1'},'lost vault entry']); store[CANON]=JSON.stringify([5,{title:'C',piece:'c',ts:TS,id:'c1'}]);
  var tab=open(store); tab.app.exportAll(); var file=JSON.parse(tab.blobs[0]);
  expect('4. an export holds what is damaged under its own name',file.damaged,{slots:[{slot:2,entry:{title:'Lost',ts:TS}}],vault:['lost vault entry'],canon:[5]});
  var other=open({}); bring(other,tab.blobs[0]);
  expect('4. and the file opens again',[other.alerts,other.el('sm').value,stored(other.store).map(function(s){return s&&s.title;}),stored(other.store,VAULT).length,stored(other.store,CANON).length],[[],'One',['One',null,'Three'],1,1]);
  tab=open(storeOf([good('One')])); tab.app.exportAll();
  expect('4. with nothing damaged the file is as before','damaged' in JSON.parse(tab.blobs[0]),false);
});

finished=true;
console.log('damaged_entry_check: '+(failures.length?'FAIL ('+failures.length+')':'PASS')+' ('+htmlPath+')');
process.exit(failures.length?1:0);
