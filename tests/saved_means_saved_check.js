// saved_means_saved_check.js: SAVED shows only when the text is in storage,
// and a save never lands on another project.
//
// Runs the REAL <script> of index.html, whole and unedited, on the stand-in
// page of tests/page_lift.js (lift.whole). No key, no network, no browser. Every text is
// invented.
//
// What it pins:
//   1. The ordinary save: SAVED shows, the text is stored, a reload has it.
//   2. No room in storage, for each key in turn: nothing says it was saved,
//      no field is cleared, no project is switched, and an import leaves
//      everything as it was.
//   3. EXPORT ALL within the half second after typing: the session and the
//      open project's slot hold the same text, and it comes back after an
//      import and two reloads. The same holds for a file an older version
//      wrote with the two apart, and for a file that holds a session alone.
//   4. Typing is saved before a slot load, a new session and a page exit, at
//      0, 100 and 400 ms after the last key.
//   5. A delete of each slot, and a clear, while the others are full: no
//      other project is opened or written over.
//
// What it does not pin: a real browser, its real storage limit, and two tabs
// that write at the very same instant.
//
// Run from the repo root:   node tests/saved_means_saved_check.js
// Optional first argument: a path to a different index.html to measure.
// Exit 0 on pass; exit 1 on any failure.

var fs=require('fs'), path=require('path');
var lift=require('./page_lift');
var htmlPath=process.argv[2]||path.join(__dirname,'..','index.html');
var html=fs.readFileSync(htmlPath,'utf8');

var failures=[], finished=false;
process.on('exit',function(code){
  if(!finished&&code===0){console.log('saved_means_saved_check: FAIL (stopped before the verdict)');process.exitCode=1;}
});
function fail(label,why){console.log('FAIL '+label+': '+why);failures.push(label);}
function short(x){var s=JSON.stringify(x);return s&&s.length>220?s.slice(0,220)+'...':s;}
function expect(label,got,want){
  var ok=JSON.stringify(got)===JSON.stringify(want);
  console.log((ok?'PASS ':'FAIL ')+label+': got '+short(got)+(ok?'':', want '+short(want)));
  if(!ok)failures.push(label);
}
function group(label,fn){
  try{fn();}catch(e){fail(label,'stopped: '+String(e&&e.message||e));}
}

var NAMES=['onFC','exportAll','importState','clearSession','clearField','loadSlot','deleteSlot','saveToSlotConfirm','newSession',
  'openSlotsOverlay','logVault','publishCanon','renderVault','renderCanon','getActiveSlot'];
var SLOTS='cw_slots_v1', ACTIVE='cw_active_slot_v1', SESSION='cw_session_v6', VAULT='cw_vault_v5', CANON='cw_canon_v5';
var TS='Dec 1, 2026, 9:00 AM';
function slotOf(text){return {state:{sm:text,'project-title-input':text},title:text,ts:TS,u:1};}
function storeOf(texts,active){
  var s={};
  s[SLOTS]=JSON.stringify(texts.map(function(t){return t?slotOf(t):null;})); s[ACTIVE]=String(active||0);
  return s;
}
function open(store,session){return lift.whole(html,store,NAMES,session);}
function type(tab,text,id){tab.el(id||'sm').value=text;tab.app.onFC();}
function sm(tab){return tab.el('sm').value;}
function kept(store){return JSON.parse(store[SLOTS]||'[]').map(function(s){return s?s.state.sm:null;});}
function label(tab){return tab.el('save-lbl').textContent;}
function saysSaved(tab){return /SAVED|IMPORTED|CLEARED|NEW SESSION/.test(label(tab).replace('NOT SAVED',''))||/\bsaved\b/.test(tab.el('save-dot').className);}
function imported(tab,file){tab.app.importState({target:{value:'x',files:[{text:typeof file==='string'?file:JSON.stringify(file)}]}});}
function copy(store){return Object.assign({},store);}
var FIVE=['One','Two','Three','Four','Five'];
// The buttons of the entry whose card shows text, pressed as the page wires them.
function card(tab,list,text){
  var found=tab.el(list+'-entries').kids.filter(function(k){return k.innerHTML.indexOf(text)>=0;})[0];
  if(!found)throw new Error('no '+list+' entry shows '+text);
  return found.innerHTML;
}
function press(tab,markup,fn){
  var m=new RegExp('onclick="('+fn+'\\([^"]*\\))"').exec(markup);
  if(!m)throw new Error('no button calls '+fn);
  tab.read(m[1].replace(/\bthis\b/,'{textContent:""}').replace(/&#39;|&quot;/g,"'"));
}
function editBox(tab,markup){return tab.el(/<textarea[^>]*id="([^"]+)"/.exec(markup)[1]);}
function entries(store,key){return JSON.parse(store[key]||'[]').map(function(e){return e.insights||e.piece;});}

// 1. The ordinary save.
group('1. the ordinary save',function(){
  var store={}, tab=open(store);
  type(tab,'Typed text'); tab.advance(499);
  expect('1. not saved yet, and it does not say so',[kept(store),saysSaved(tab)],[[],false]);
  tab.advance(1);
  expect('1. saved after half a second',[kept(store),label(tab)],[['Typed text'],'SAVED']);
  tab.advance(3000);
  expect('1. then the label rests',label(tab),'AUTO');
  expect('1. a reload has the text',sm(open(store,tab.session)),'Typed text');
  type(tab,''); FIELDSBLANK(tab); tab.advance(3000);
  expect('1. a project emptied by hand stays empty after a reload',sm(open(store,tab.session)),'');
});
function FIELDSBLANK(tab){tab.read('FIELDS').forEach(function(id){tab.el(id).value='';});tab.app.onFC();}

// 2. No room in storage.
[SLOTS,ACTIVE,SESSION].forEach(function(key){
  function full(tab){tab.full=function(k){return k===key;};}
  group('2. '+key+' has no room, autosave',function(){
    var store=storeOf(['One',null,'Three']), tab=open(store);
    full(tab); type(tab,'One, edited'); tab.advance(500);
    expect('2. '+key+', autosave: it does not say saved, and the text stays',[saysSaved(tab),/FAILED/.test(label(tab)),sm(tab)],[false,true,'One, edited']);
    tab.advance(10000);
    expect('2. '+key+', autosave: nor later',saysSaved(tab),false);
    tab.full=null; type(tab,'One, edited again'); tab.advance(500);
    expect('2. '+key+', autosave: with room again it saves',[label(tab),kept(store)[0]],['SAVED','One, edited again']);
  });
  [['a slot load',function(t){t.app.loadSlot(2);}],['a new session',function(t){t.app.newSession();}]].forEach(function(s){
    group('2. '+key+' has no room, '+s[0],function(){
      var store=storeOf(['One',null,'Three']), tab=open(store);
      full(tab); type(tab,'One, edited'); s[1](tab); tab.advance(3000);
      expect('2. '+key+', '+s[0]+': the project and its text stay, and the person is told',
        [sm(tab),tab.app.getActiveSlot(),kept(store).slice(1),saysSaved(tab),tab.alerts.length],['One, edited',0,[null,'Three'],false,1]);
    });
  });
  group('2. '+key+' has no room, save to a slot',function(){
    var store=storeOf(['One',null,'Three']), tab=open(store);
    full(tab); tab.app.saveToSlotConfirm(1);
    expect('2. '+key+', save to a slot: it does not say saved, and no project is switched',[saysSaved(tab),tab.app.getActiveSlot(),tab.alerts.length],[false,0,1]);
  });
  group('2. '+key+' has no room, a field clear',function(){
    var store=storeOf(['One']), tab=open(store);
    full(tab); tab.app.clearField('sm');
    expect('2. '+key+', a field clear: the field keeps its text',[sm(tab),saysSaved(tab)],['One',false]);
  });
});
[['a clear',function(t){t.app.clearSession();}],['a delete of the active slot',function(t){t.app.deleteSlot(0);}]].forEach(function(s){
  group('2. '+s[0],function(){
    var store=storeOf(['One',null,'Three']), tab=open(store);
    tab.full=function(k){return k===SLOTS;}; s[1](tab); tab.full=null; tab.fire('pagehide');
    if(/clear/.test(s[0])){
      var held=storeOf(['One',null,'Three']), page=open(held);
      page.full=function(k){return k===ACTIVE;}; s[1](page);
      expect('2. a clear with no room for the active slot clears nothing',[sm(page),kept(held),page.alerts.length],['One',['One',null,'Three'],1]);
    }
    expect('2. '+s[0]+' that cannot be stored clears nothing',[sm(tab),kept(store),saysSaved(tab),tab.alerts.length],['One',['One',null,'Three'],false,1]);
  });
});
[VAULT,CANON,SLOTS,ACTIVE,SESSION].forEach(function(key){
  group('2. an import, '+key,function(){
    var store=storeOf(['One']);
    store[VAULT]=JSON.stringify([{title:'V',insights:'Kept insight',ts:TS,offline:false}]); store[CANON]=JSON.stringify([{title:'C',piece:'Kept piece',ts:TS}]);
    var tab=open(store), before=copy(store);
    tab.full=function(k){return k===key;};
    imported(tab,{session:{sm:'From the file'},vault:[],canon:[],slots:[null,slotOf('From the file')],activeSlot:1});
    expect('2. an import with no room for '+key+' changes nothing and says so',[sm(tab),JSON.stringify(store)===JSON.stringify(before),saysSaved(tab),tab.alerts.length],['One',true,false,1]);
  });
});
[[VAULT,'vault','insights',function(t){t.app.logVault();},'svEdVault'],[CANON,'canon','final-draft',function(t){t.app.publishCanon();},'svEdCanon']].forEach(function(s){
  group('2. '+s[1]+' has no room',function(){
    var store={}, tab=open(store);
    tab.el(s[2]).value='First entry'; s[3](tab);
    tab.full=function(k){return k===s[0];};
    tab.el(s[2]).value='Second entry'; s[3](tab);
    expect('2. '+s[1]+': an add with no room says so, and keeps the field',[entries(store,s[0]),tab.alerts.length,tab.el(s[2]).value],[['First entry'],1,'Second entry']);
    var c=card(tab,s[1],'First entry'), box=editBox(tab,c);
    box.value='First entry, edited'; press(tab,c,s[4]);
    expect('2. '+s[1]+': an edit with no room says so, and the box stays open',[entries(store,s[0]),tab.alerts.length,box.value,card(tab,s[1],'First entry')===c],[['First entry'],2,'First entry, edited',true]);
  });
});

// 3. The export.
[0,100,400].forEach(function(ms){
  group('3. an export at '+ms,function(){
    var store=storeOf(['One','Two'],1), tab=open(store);
    type(tab,'Two, edited'); tab.advance(ms); tab.app.exportAll();
    var file=JSON.parse(tab.blobs[0]);
    expect('3. an export '+ms+' ms after typing: the session and the slot hold the same text',[file.session.sm,file.slots[file.activeSlot].state.sm,file.slots[0].state.sm],['Two, edited','Two, edited','One']);
    var other={}, fresh=open(other);
    imported(fresh,tab.blobs[0]);
    var once=open(other,fresh.session), twice=open(other,once.session);
    expect('3. '+ms+' ms: imported and reloaded twice',[sm(fresh),sm(once),sm(twice),twice.alerts],['Two, edited','Two, edited','Two, edited',[]]);
  });
});
group('3. an export with no room',function(){
  var tab=open(storeOf(['One']));
  tab.full=function(){return true;}; type(tab,'One, edited'); tab.app.exportAll();
  var file=JSON.parse(tab.blobs[0]);
  expect('3. an export works with no room in storage',[file.session.sm,file.slots[0].state.sm],['One, edited','One, edited']);
});
group('3. an older file',function(){
  var store={}, tab=open(store);
  imported(tab,{session:{sm:'Newer text'},vault:[],canon:[],slots:[null,slotOf('Older text')],activeSlot:1,exportedAt:TS});
  var once=open(store,tab.session), twice=open(store,once.session);
  expect('3. an older file whose session is newer than its slot: the session text stays',[sm(tab),sm(once),sm(twice)],['Newer text','Newer text','Newer text']);
});
group('3. a session alone',function(){
  var store=storeOf(['One']), tab=open(store);
  imported(tab,{session:{sm:'A session alone'}}); type(tab,'A session alone, edited'); tab.advance(3000);
  expect('3. a file that holds a session alone does not write over a project',[kept(store),sm(open(store,tab.session))],[['One','A session alone, edited'],'A session alone, edited']);
  store=storeOf(FIVE); tab=open(store); tab.confirms=[false];
  imported(tab,{session:{sm:'A session alone'}});
  expect('3. and asks first when every slot is full',[sm(tab),kept(store),tab.asked.length],['One',FIVE,1]);
});

group('3. a blank session',function(){
  var store={}, tab=open(store), blank={sm:'','project-title-input':''};
  imported(tab,{session:blank,vault:[],canon:[],slots:[slotOf('Older text')],activeSlot:0,exportedAt:TS});
  expect('3. an older file whose session was emptied: page and slot are both empty',[sm(tab),kept(store)],['',['']]);
});

// 4. Pending typing.
group('4. a session with no slot',function(){
  var store=storeOf([null,'Two'],0); store[SESSION]=JSON.stringify({sm:'A session with no slot'});
  var tab=open(store);
  tab.app.loadSlot(1);
  expect('4. text that has no slot yet is saved before a slot load',[kept(store),sm(tab)],[['A session with no slot','Two'],'Two']);
});
[0,100,400].forEach(function(ms){
  group('4. at '+ms,function(){
    var store=storeOf(['One',null,'Three']), tab=open(store);
    type(tab,'One, edited'); tab.advance(ms); tab.app.loadSlot(2); tab.advance(3000);
    expect('4. a slot load '+ms+' ms after typing saves it first',[kept(store),sm(tab),tab.app.getActiveSlot()],[['One, edited',null,'Three'],'Three',2]);
    tab.app.loadSlot(0);
    expect('4. '+ms+' ms: and it is there on the way back',sm(tab),'One, edited');
    type(tab,'One, edited twice'); tab.advance(ms); tab.app.newSession(); tab.advance(3000);
    expect('4. a new session '+ms+' ms after typing saves it first',[kept(store)[0],kept(store)[2],sm(tab)],['One, edited twice','Three','']);
    ['pagehide','beforeunload'].forEach(function(how){
      var held=storeOf(['One']), page=open(held);
      type(page,'One, last words'); page.advance(ms); var event=page.fire(how);
      expect('4. a page exit ('+how+') '+ms+' ms after typing saves it',[sm(open(held,page.session)),event.stopped],['One, last words',false]);
    });
  });
});
group('4. an exit with no room',function(){
  var tab=open(storeOf(['One']));
  expect('4. an exit with nothing to save asks nothing',tab.fire('beforeunload').stopped,false);
  tab.full=function(){return true;}; type(tab,'One, edited');
  expect('4. an exit whose save fails asks before the page closes',[tab.fire('beforeunload').stopped,sm(tab)],[true,'One, edited']);
});

// 5. Deletes and clears while the others are full.
[0,1,2,3,4].forEach(function(i){
  [['a delete',function(t){t.app.deleteSlot(i);}],['a clear',function(t){t.app.clearSession();}]].forEach(function(s){
    group('5. '+s[0]+' of slot '+(i+1),function(){
      var store=storeOf(FIVE,i), tab=open(store), want=FIVE.slice(); want[i]=null;
      s[1](tab); tab.advance(3000);
      expect('5. '+s[0]+' of slot '+(i+1)+': the page is empty and stands on the empty slot',[sm(tab),tab.app.getActiveSlot(),kept(store)],['',i,want]);
      type(tab,'Something new'); tab.advance(3000); want[i]='Something new';
      expect('5. '+s[0]+' of slot '+(i+1)+': what is typed next is written over no other project',kept(store),want);
    });
  });
  group('5. a delete of slot '+(i+1)+' that is not open',function(){
    var at=(i+1)%5, store=storeOf(FIVE,at), tab=open(store), want=FIVE.slice(); want[i]=null;
    tab.app.openSlotsOverlay(); tab.app.deleteSlot(i);
    expect('5. a delete of slot '+(i+1)+', not open: the open project stays',[sm(tab),tab.app.getActiveSlot(),kept(store)],[FIVE[at],at,want]);
  });
});

finished=true;
console.log('saved_means_saved_check: '+(failures.length?'FAIL ('+failures.length+')':'PASS')+' ('+htmlPath+')');
process.exit(failures.length?1:0);
