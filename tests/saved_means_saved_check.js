// saved_means_saved_check.js: SAVED shows only when the text is in storage,
// and a save never lands on another project.
//
// Runs the REAL <script> of index.html, whole and unedited, on the stand-in
// page of tests/page_lift.js (lift.whole). Two stand-in pages over one store
// are two tabs of one browser. No key, no network, no browser. Every text is
// invented.
//
// What it pins:
//   1. The ordinary save: SAVED shows, the text is stored, a reload has it.
//   2. No room in storage, for each key in turn: nothing says it was saved,
//      no field is cleared, no project is switched, and an import leaves
//      everything as it was. The warning stays until the text is saved, the
//      page is cleared or another project is open.
//   3. EXPORT ALL within the half second after typing: the session and the
//      open project's slot hold the same text, and it comes back after an
//      import and two reloads. The same holds for a file an older version
//      wrote with the two apart, and for a file that holds a session alone.
//   4. Typing is saved before a slot load, a new session and a page exit, at
//      0, 100 and 400 ms after the last key.
//   5. A delete of each slot, and a clear, while the others are full: no
//      other project is opened or written over.
//   6. Two tabs: each keeps its own project, also over a reload; when both
//      change one project both versions are kept and the person is told; a
//      delete or a clear does not remove what the other tab wrote.
//   7. Vault and Canon in two tabs: an edit, an add, a copy and a delete act
//      on the entry they were pressed on.
//   8. Projects, entries and export files from v41.13 open.
//   9. One label at a time. After a new session or a clear, a label that
//      comes next (IMPORTED) is not written over by the older label's timer,
//      and the label after CLEARED is not written over by the timer of a
//      SAVED before it.
//  10. With the crew armed the page writes the model names into the three
//      crew-name boxes. That is no typing: a second tab that types nothing
//      never splits a project, whatever it writes into those boxes.
//  11. NEW SESSION in a second tab, pressed where the page has it, in the
//      SLOTS list, after the first tab went on with the project. A second
//      tab that typed nothing, whose every text the slot still holds, makes
//      no copy and says nothing: the first tab's text stands. When the slot
//      no longer holds its text (a word changed inside, another project
//      saved over it, the project deleted) the text on its page is kept in
//      a slot. With every slot full, the slot the page asks to overwrite is
//      never the one the other tab wrote, nor the one this tab's project
//      has just gone to.
//  12. With every slot full, IMPORT and NEW SESSION ask with the number and
//      the title of the slot to be written over. In a second tab whose
//      project a save moved, also after a reload of that tab, it is never
//      the slot that holds the first tab's newer text.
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

group('1. a visit with nothing typed',function(){
  var store={}, tab=open(store);
  tab.read('document.hidden=true'); tab.fire('visibilitychange'); tab.fire('pagehide'); tab.app.openSlotsOverlay();
  expect('1. a visit with nothing typed makes no project',[tab.el('label-x1').value,kept(store),saysSaved(tab)],['Gemini',[],false]);
  tab.app.exportAll();
  var other={}, fresh=open(other); imported(fresh,tab.blobs[0]);
  expect('1. nor does its export file',kept(other).filter(function(t){return t!==null;}),[]);
  store=storeOf([null,'Two'],0); tab=open(store); tab.app.loadSlot(1);
  expect('1. nor does a slot load from an empty page',[kept(store),sm(tab)],[[null,'Two'],'Two']);
  tab.app.newSession(); tab.advance(3000);
  var again=open(store,tab.session);
  expect('1. an empty new session is empty after a reload, with no word of a restore',[sm(again),again.el('restore-banner').classList.contains('show')],['',false]);
});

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

group('2. a session file after a failed save',function(){
  // Room for a small file, none for the long text on the page.
  var store=storeOf(['One']), tab=open(store), long=new Array(2000).join('long text ');
  tab.full=function(k,x){return x.length>9000;}; type(tab,long); tab.advance(3000);
  expect('2. a long text with no room says the save failed',/SAVE FAILED/.test(label(tab)),true);
  imported(tab,{session:{sm:'From the file'}});
  expect('2. a small session file does not take its place, and the person is told',[sm(tab)===long,kept(store),saysSaved(tab),tab.alerts.length],[true,['One'],false,1]);
  tab.full=null; imported(tab,{session:{sm:'From the file'}});
  expect('2. with room again the text is saved first',[sm(tab),kept(store)[0]===long,kept(store)[1]],['From the file',true,'From the file']);
});
[['a word','"word"'],['an object','{"a":1}'],['a number','5']].forEach(function(d){
  group('2. a slot list damaged into '+d[0],function(){
    var store={}; store[SLOTS]=d[1]; var tab=open(store);
    type(tab,'Typed text'); tab.advance(500);
    expect('2. a slot list damaged into '+d[0]+': the page says the save failed, writes nothing over it and keeps the text',[/SAVE FAILED/.test(label(tab)),saysSaved(tab),store[SLOTS],sm(tab)],[true,false,d[1],'Typed text']);
    tab.app.exportAll();
    expect('2. a slot list damaged into '+d[0]+': the export still holds the text',JSON.parse(tab.blobs[0]).session.sm,'Typed text');
    tab.app.openSlotsOverlay(); tab.app.newSession();
    expect('2. a slot list damaged into '+d[0]+': the text is not left behind',sm(tab),'Typed text');
  });
});

// 2. The warning stays while the text is in no saved project.
var WARNS=/NOT SAVED|SAVE FAILED/;
function red(tab){return tab.el('save-lbl').style.color==='var(--red)';}
function unsaved(kind){
  var store, tab;
  if(kind==='a full storage'){store=storeOf(['One',null,'Three']);tab=open(store);tab.full=function(k){return k===SLOTS;};type(tab,'One, edited');tab.advance(500);}
  else {store=storeOf(FIVE);var a=open(store);tab=open(store);type(a,'One, by A');a.advance(3000);type(tab,'One, by B');tab.advance(500);}
  return tab;
}
['a full storage','two tabs with every slot full'].forEach(function(kind){
  group('2. the warning, '+kind,function(){
    var tab=unsaved(kind), first=label(tab), seen=[WARNS.test(first)];
    [6100,4000,60000,3600000].forEach(function(ms){tab.advance(ms);seen.push(label(tab)===first&&red(tab));});
    expect('2. the warning, '+kind+': it stays, past ten seconds and past an hour',seen,[true,true,true,true,true]);
    tab.read('ollamaAvailable=true'); tab.read('toggleOllamaMode()'); var on=label(tab); tab.read('toggleOllamaMode()'); tab.advance(10000);
    expect('2. the warning, '+kind+': the offline switch does not take it away',[WARNS.test(on),WARNS.test(label(tab)),saysSaved(tab)],[true,true,false]);
    imported(tab,{vault:[]}); var during=label(tab); tab.advance(10000);
    expect('2. the warning, '+kind+': a file that leaves the project shows its own label, then the warning is back',[during,label(tab)===first,red(tab)],['IMPORTED',true,true]);
    type(tab,'Edited once more'); tab.advance(20000);
    expect('2. the warning, '+kind+': the next save that fails keeps it',WARNS.test(label(tab)),true);
  });
  group('2. the warning goes, '+kind,function(){
    var tab=unsaved(kind); tab.advance(20000); tab.full=null; if(kind!=='a full storage')tab.app.deleteSlot(4);
    type(tab,'Saved now'); tab.advance(500); var now=label(tab); tab.advance(10000);
    expect('2. '+kind+': the next save that works takes it away',[now,label(tab),red(tab)],['SAVED','AUTO',false]);
    tab=unsaved(kind); tab.advance(20000); tab.full=null; tab.app.clearSession(); var cleared=label(tab); tab.advance(10000);
    expect('2. '+kind+': so does a clear',[cleared,label(tab),red(tab)],['CLEARED','READY',false]);
    tab=unsaved(kind); tab.advance(20000); tab.full=null; imported(tab,{session:{sm:'x'},slots:[slotOf('x')],activeSlot:0}); tab.advance(10000);
    expect('2. '+kind+': so does another project',[label(tab),red(tab)],['AUTO',false]);
  });
});
group('2. the warning and a refused copy',function(){
  var store=storeOf(['One']), tab=open(store); tab.full=function(k){return k===SLOTS;};
  tab.app.saveToSlotConfirm(2); var said=label(tab); tab.advance(60000); var later=label(tab);
  expect('2. a copy into another slot that is refused leaves the saved project open, and its label goes with its timer',[WARNS.test(said),tab.app.getActiveSlot(),later,red(tab)],[true,0,'AUTO',false]);
  tab.full=null; tab.advance(60000); tab.app.onFC(); tab.advance(3000);
  expect('2. nor is there a warning once there is room again',[label(tab),red(tab)],['AUTO',false]);
  tab.full=function(k){return k===SLOTS;}; type(tab,'One, edited'); tab.advance(500); tab.app.saveToSlotConfirm(2); tab.advance(60000);
  expect('2. a refused copy of text that is not saved keeps the warning',[WARNS.test(label(tab)),red(tab)],[true,true]);
});
group('2. the warning and the saved text',function(){
  var tab=unsaved('a full storage'); tab.advance(20000); type(tab,'One'); 
  tab.full=null; tab.advance(20000);
  expect('2. typed back to what is saved, there is nothing to warn of',[WARNS.test(label(tab)),red(tab)],[false,false]);
  tab=open(storeOf(['One'])); tab.full=function(k){return k===SLOTS;}; imported(tab,{session:{sm:'x'},slots:[slotOf('x')],activeSlot:0}); var said=label(tab); tab.advance(10000);
  expect('2. a failed import of a file leaves saved text saved, so its label goes with its timer',[WARNS.test(said),label(tab)],[true,'AUTO']);
  tab=open(storeOf(['One'])); tab.app.newSession(); tab.advance(1500); tab.full=function(k){return k===SLOTS;}; type(tab,'New text'); tab.advance(10000);
  expect('2. a label that was still on its way does not cover the warning',[WARNS.test(label(tab)),red(tab)],[true,true]);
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
  expect('3. an older file whose session is empty: the saved project keeps its text and opens',[sm(tab),kept(store),label(tab)],['Older text',['Older text'],'IMPORTED']);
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

// 9. One label at a time.
group('9. a new session, then an import',function(){
  var tab=open(storeOf(['One',null,null]));
  tab.app.newSession(); var first=label(tab);
  tab.advance(1000); imported(tab,{vault:[]}); var second=label(tab);
  tab.advance(1600);
  expect('9. a new session, an import one second later: the labels, and the label 2.6 seconds after the new session',[first,second,label(tab)],['NEW SESSION','IMPORTED','IMPORTED']);
  tab.advance(1500);
  expect('9. and IMPORTED gives way after its own three seconds',label(tab)==='IMPORTED',false);
});
group('9. a clear, then an import',function(){
  var tab=open(storeOf(['One',null,null]));
  tab.app.clearSession(); var first=label(tab);
  tab.advance(500); imported(tab,{vault:[]}); var second=label(tab);
  tab.advance(1600);
  expect('9. a clear, an import half a second later: the labels, and the label 2.1 seconds after the clear',[first,second,label(tab)],['CLEARED','IMPORTED','IMPORTED']);
});
group('9. a save, then a clear',function(){
  var tab=open(storeOf(['One',null,null]));
  type(tab,'One, edited'); tab.advance(500); var first=label(tab);
  tab.app.clearSession(); var second=label(tab);
  tab.advance(1900);
  expect('9. a save, then a clear at once: the labels, and the label 1.9 seconds after the clear',[first,second,label(tab)],['SAVED','CLEARED','CLEARED']);
  tab.advance(200);
  expect('9. and CLEARED gives way after its own two seconds',label(tab),'READY');
  tab.advance(1000);
  expect('9. the timer of the SAVED before it writes nothing over that',label(tab),'READY');
});

finishTabs();
function finishTabs(){
  if(typeof twoTabs==='function')twoTabs();
  finished=true;
  console.log('saved_means_saved_check: '+(failures.length?'FAIL ('+failures.length+')':'PASS')+' ('+htmlPath+')');
  process.exit(failures.length?1:0);
}

// 6, 7 and 8. Two tabs over one store.
function twoTabs(){
  group('6. each tab keeps its project',function(){
    var store=storeOf(['One',null,'Three']), a=open(store), b=open(store);
    b.app.loadSlot(2);
    type(a,'One, by A'); a.advance(3000); type(b,'Three, by B'); b.advance(3000);
    expect('6. each tab saves to its own project',[kept(store),a.alerts.concat(b.alerts)],[['One, by A',null,'Three, by B'],[]]);
    expect('6. and opens it again after a reload',[sm(open(store,a.session)),sm(open(store,b.session))],['One, by A','Three, by B']);
  });
  group('6. a browser that refuses tab storage',function(){
    var store=storeOf(['One',null,'Three']), a=open(store,'blocked'), b=open(store,'blocked');
    b.app.loadSlot(2);
    type(a,'One, by A'); a.advance(3000); type(b,'Three, by B'); b.advance(3000);
    expect('6. where the browser refuses tab storage, each open tab still saves to its own project',[kept(store),a.alerts.concat(b.alerts)],[['One, by A',null,'Three, by B'],[]]);
  });
  group('6. one project in two tabs',function(){
    var store=storeOf(['One']), a=open(store), b=open(store);
    type(a,'One, by A'); a.advance(3000); type(b,'One, by B'); b.advance(3000);
    expect('6. both versions are kept and the person is told once',[kept(store),b.alerts.length,/another tab/i.test(b.alerts[0]||''),label(b)],[['One, by A','One, by B'],1,true,'AUTO']);
    type(b,'One, by B again'); b.advance(3000); type(a,'One, by A again'); a.advance(3000);
    expect('6. from then on each tab has its own',[kept(store),a.alerts.length,b.alerts.length],[['One, by A again','One, by B again'],0,1]);
    expect('6. also after a reload',[sm(open(store,a.session)),sm(open(store,b.session))],['One, by A again','One, by B again']);
  });
  group('6. one project in two tabs, every slot full',function(){
    var store=storeOf(FIVE), a=open(store), b=open(store);
    type(a,'One, by A'); a.advance(3000); type(b,'One, by B'); b.advance(3000);
    var after=['One, by A'].concat(FIVE.slice(1));
    expect('6. every slot full: nothing is written over, the text stays, it does not say saved, the person is told',[kept(store),sm(b),saysSaved(b),b.alerts.length],[after,'One, by B',false,1]);
    b.app.loadSlot(2);
    expect('6. every slot full: the tab does not leave the unsaved text',[sm(b),b.app.getActiveSlot(),b.alerts.length],['One, by B',0,2]);
    imported(b,{session:{sm:'From the file'}});
    expect('6. every slot full: nor does a session file take its place',[sm(b),kept(store),b.alerts.length],['One, by B',after,3]);
    b.app.deleteSlot(4); type(b,'One, by B again'); b.advance(3000);
    expect('6. with a slot free again it is saved there',[kept(store)[0],kept(store)[4]],['One, by A','One, by B again']);
  });
  group('6. two first visits',function(){
    var store={}, a=open(store), b=open(store);
    type(a,'By A'); a.advance(3000); type(b,'By B'); b.advance(3000);
    expect('6. two new tabs make two projects',[kept(store),b.alerts.length],[['By A','By B'],1]);
  });
  group('6. the same change in both',function(){
    var store=storeOf(['One']), a=open(store), b=open(store);
    type(a,'Same words'); a.advance(3000); type(b,'Same words'); b.advance(3000);
    expect('6. the same text in both tabs is one project',[kept(store),b.alerts.length],[['Same words'],0]);
  });
  group('6. a delete in one tab',function(){
    var store=storeOf(['One','Two']), a=open(store), b=open(store);
    b.app.loadSlot(1); b.app.openSlotsOverlay(); b.app.deleteSlot(0);
    expect('6. deleted in B: gone, and B keeps its project',[kept(store),sm(b)],[[null,'Two'],'Two']);
    expect('6. a reload of A does not bring it back',sm(open(copy(store),Object.assign({},a.session))),'');
    type(a,'One, by A'); a.advance(3000);
    expect('6. what A types later is saved, on no other project, and A is told',[kept(store),a.alerts.length],[['One, by A','Two'],1]);
  });
  group('6. a delete or a clear of what the other tab wrote',function(){
    var store=storeOf(['One','Two']), a=open(store), b=open(store);
    b.app.loadSlot(1); b.app.openSlotsOverlay();
    type(a,'One, by A'); a.advance(3000);
    b.app.deleteSlot(0);
    expect('6. a delete from an older list leaves the new version and says so',[kept(store),b.alerts.length],[['One, by A','Two'],1]);
    b.app.deleteSlot(0);
    expect('6. pressed again on the new list it deletes',kept(store),[null,'Two']);
    store=storeOf(['One']); a=open(store); b=open(store);
    type(a,'One, by A'); a.advance(3000);
    b.app.deleteSlot(0);
    expect('6. a delete of the open project another tab changed leaves it and says so',[kept(store),sm(b),b.alerts.length],[['One, by A'],'One',1]);
    b.app.clearSession(); type(b,'New in B'); b.advance(3000);
    expect('6. a clear empties the page and leaves the other tab\'s version',kept(store),['One, by A','New in B']);
  });
  group('6. a new session in each tab',function(){
    var store=storeOf(['One']), a=open(store), b=open(store);
    b.app.newSession(); a.app.newSession();
    type(a,'New in A'); a.advance(3000); type(b,'New in B'); b.advance(3000);
    expect('6. two new sessions are two projects',kept(store).filter(Boolean).sort(),['New in A','New in B','One']);
  });
  group('6. a slot saved by the other tab meanwhile',function(){
    var store=storeOf(['One',null]), a=open(store), b=open(store);
    b.app.openSlotsOverlay(); a.app.saveToSlotConfirm(1); b.confirms=[false]; b.app.saveToSlotConfirm(1);
    expect('6. SAVE HERE on a slot another tab has filled asks first',b.asked.length,1);
  });

  [['vault',VAULT,'insights','logVault','svEdVault','delVault','cpVault'],['canon',CANON,'final-draft','publishCanon','svEdCanon','delCanon','cpCanon']].forEach(function(k){
    var list=k[0], key=k[1];
    function add(tab,text){tab.el(k[2]).value=text;tab.app[k[3]]();}
    function two(){
      var store={}, a=open(store); add(a,'Alpha text'); add(a,'Beta text');
      return {store:store,a:a,b:open(store)};
    }
    group('7. '+list+', an add elsewhere',function(){
      var t=two(), c=card(t.b,list,'Beta text'); add(t.a,'Gamma text');
      editBox(t.b,c).value='Beta edited'; press(t.b,c,k[4]);
      expect('7. '+list+': an edit lands on its own entry after an add in another tab',[entries(t.store,key),t.b.alerts],[['Gamma text','Beta edited','Alpha text'],[]]);
      t=two(); c=card(t.b,list,'Beta text'); add(t.a,'Gamma text'); press(t.b,c,k[5]);
      expect('7. '+list+': so does a delete',entries(t.store,key),['Gamma text','Alpha text']);
      t=two(); add(t.a,'Gamma text'); add(t.b,'Delta text');
      expect('7. '+list+': two adds are both kept',entries(t.store,key),['Delta text','Gamma text','Beta text','Alpha text']);
    });
    group('7. '+list+', a delete elsewhere',function(){
      var t=two(), c=card(t.b,list,'Alpha text'); press(t.a,card(t.a,list,'Beta text'),k[5]);
      editBox(t.b,c).value='Alpha edited'; press(t.b,c,k[4]);
      expect('7. '+list+': an edit lands on its own entry after a delete in another tab',[entries(t.store,key),t.b.alerts],[['Alpha edited'],[]]);
      t=two(); c=card(t.b,list,'Alpha text'); press(t.a,card(t.a,list,'Alpha text'),k[5]);
      editBox(t.b,c).value='Alpha edited'; press(t.b,c,k[4]);
      expect('7. '+list+': an edit of an entry deleted elsewhere is kept as a new one, and the person is told',[entries(t.store,key).sort(),t.b.alerts.length],[['Alpha edited','Beta text'],1]);
      t=two(); c=card(t.b,list,'Alpha text'); press(t.a,card(t.a,list,'Alpha text'),k[5]); press(t.b,c,k[5]);
      expect('7. '+list+': a delete of an entry already deleted takes no other',entries(t.store,key),['Beta text']);
    });
    group('7. '+list+', an edit elsewhere',function(){
      var t=two(), ca=card(t.a,list,'Beta text'), cb=card(t.b,list,'Beta text');
      editBox(t.a,ca).value='Beta by A'; press(t.a,ca,k[4]);
      editBox(t.b,cb).value='Beta by B'; press(t.b,cb,k[4]);
      expect('7. '+list+': two edits of one entry are both kept, and the person is told',[entries(t.store,key).sort(),t.b.alerts.length],[['Alpha text','Beta by A','Beta by B'],1]);
      t=two(); ca=card(t.a,list,'Beta text'); cb=card(t.b,list,'Beta text');
      editBox(t.a,ca).value='Beta by A'; press(t.a,ca,k[4]); press(t.b,cb,k[5]);
      expect('7. '+list+': a delete leaves what another tab wrote since, and says so',[entries(t.store,key).sort(),t.b.alerts.length],[['Alpha text','Beta by A'],1]);
      press(t.b,card(t.b,list,'Beta by A'),k[5]);
      expect('7. '+list+': pressed again on the new text it deletes',entries(t.store,key),['Alpha text']);
    });
    group('8. '+list+' from v41.13',function(){
      var store={}, field=list==='vault'?'insights':'piece';
      function old(text){var e={title:'T',ts:TS};e[field]=text;if(list==='vault')e.offline=false;return e;}
      store[key]=JSON.stringify([old('Twin'),old('Twin'),old('Old entry')]);
      var a=open(store), b=open(store);
      expect('8. '+list+': entries from v41.13 all show',a.el(list+'-entries').kids.length,3);
      press(a,a.el(list+'-entries').kids[1].innerHTML,k[5]);
      var c=card(b,list,'Old entry'); editBox(b,c).value='Old entry, edited'; press(b,c,k[4]);
      expect('8. '+list+': one of two equal entries is deleted, and the other tab still finds its own',[entries(store,key),b.alerts],[['Twin','Old entry, edited'],[]]);
      store[key]=JSON.stringify([old('Twin'),old('Twin')]);
      var one=open(store), boxes=one.el(list+'-entries').kids.map(function(k){return editBox(one,k.innerHTML);});
      boxes[0].value='First box'; boxes[1].value='Second box'; press(one,one.el(list+'-entries').kids[1].innerHTML,k[4]);
      expect('8. '+list+': an edit in the second of two equal entries is the one that is saved, in its place',entries(store,key),['Twin','Second box']);
      var crafted=[old('Crafted')]; crafted[0].id="x');MADE_PROBE('";
      var file={}; file[list]=crafted; imported(a,file);
      expect('8. '+list+': an identity from a file never reaches the page as code',a.el(list+'-entries').kids.map(function(x){return x.innerHTML.indexOf('MADE_PROBE');}),[-1]);
    });
  });

  group('8. a project from v41.13',function(){
    var state={sm:'Old project',context:'Old brief',__ollamaMode:false,__sfqCount:2,__snCount:0,__sfqLastCopied:'x',__snLastCopied:null,__groqMemoryA:[],__groqMemoryB:[],__groqDraftsA:[],__groqDraftsB:[]};
    var store={}; store[SLOTS]=JSON.stringify([null,{state:state,title:'(untitled)',ts:TS,u:1}]); store[ACTIVE]='1'; store[SESSION]=JSON.stringify(state);
    var tab=open(store);
    type(tab,'Old project, edited'); tab.advance(3000);
    expect('8. a project from v41.13 opens and saves in place',[tab.el('context').value,kept(store),tab.alerts,tab.read('battleCounters.sfq')],['Old brief',[null,'Old project, edited'],[],2]);
    store={}; store[SESSION]=JSON.stringify({sm:'A session with no slot'});
    expect('8. a stored session with no slot opens',sm(open(store)),'A session with no slot');
    store=storeOf(['One',null],1); store[SESSION]=JSON.stringify({sm:'A session with no slot'});
    expect('8. also beside another project',sm(open(store)),'A session with no slot');
  });

  // 10. A second tab that types nothing, with the crew armed.
  var MODEL_KEYS={a:'cw_groq_slot_a_model',b:'cw_groq_slot_b_model'};
  function model(id,made){return {id:id,object:'model',created:made,owned_by:'Fixture',active:true,context_window:65536,max_completion_tokens:8192};}
  var LIST=[model('openai/gpt-oss-120b',3),model('openai/gpt-oss-20b',2),model('qwen/fixture-9b',1)], LATER=[model('openai/gpt-oss-20b',2),model('qwen/fixture-10b',4)];
  function armed(store){
    store.cw_groq_key='fixture-key-not-real'; store.cw_groq_armed='1'; store.cw_groq_catalog=JSON.stringify(LIST);
    store[MODEL_KEYS.a]=LIST[0].id; store[MODEL_KEYS.b]=LIST[2].id; store.cw_groq_slot_a_enabled='1'; store.cw_groq_slot_b_enabled='1';
    return store;
  }
  function close(tab){tab.fire('beforeunload');tab.read('document.hidden=true');tab.fire('visibilitychange');tab.fire('pagehide');}
  function names(tab){return [tab.el('label-x1').value,tab.el('label-x2').value];}
  var STARTS=[
    ['NEW SESSION',function(t){t.app.openSlotsOverlay();t.app.newSession();}],
    ['CLEAR',function(t){t.app.clearSession();}],
    ['DELETE',function(t){t.app.openSlotsOverlay();t.app.deleteSlot(t.app.getActiveSlot());}]
  ];
  // What the second tab does between its opening and its close. first is the other tab.
  var SECONDS=[
    ['closes',function(){}],
    ['reads another model list',function(b,first,store){store.cw_groq_catalog=JSON.stringify(LATER);}],
    ['picks another model',function(b){b.read('saveGroqSlotModel("a","openai/gpt-oss-20b")');}],
    ['picks another model and waits',function(b){b.read('saveGroqSlotModel("a","openai/gpt-oss-20b")');b.advance(3000);}],
    ['stays open while the first types',function(b,first){type(first,'A sentence. Then one more.');first.advance(3000);b.advance(3000);}],
    ['picks another model after the first has typed',function(b,first){type(first,'A sentence. Then one more.');first.advance(3000);b.read('saveGroqSlotModel("a","openai/gpt-oss-20b")');b.advance(3000);}],
    ['disarms the crew after the first has typed',function(b,first){type(first,'A sentence. Then one more.');first.advance(3000);b.read('disarmGroq()');b.advance(3000);}]
  ];
  [['with free slots',['One','Two']],['with five projects',FIVE]].forEach(function(room){
    STARTS.forEach(function(start){
      // A new session is itself the fifth project.
      var texts=room[1]===FIVE&&start[0]==='NEW SESSION'?FIVE.slice(0,4):room[1];
      SECONDS.forEach(function(second){
        var name='10. '+start[0]+', '+room[0]+', then a second tab that '+second[0];
        group(name,function(){
          var store=armed(storeOf(texts)), a=open(store);
          start[1](a); a.advance(3000);
          type(a,'A title','project-title-input'); type(a,'A sentence.'); a.advance(3000);
          var at=a.app.getActiveSlot(), projects=kept(store).filter(function(t){return t!==null;}).length;
          if(second[0]==='reads another model list')second[1](null,a,store);
          var b=open(store,{}), shown=sm(b);
          if(second[0]!=='reads another model list')second[1](b,a,store);
          close(b);
          type(a,'A sentence. Then a word.'); a.advance(3000);
          expect(name+': one project, in its slot, saved, and nobody is told otherwise',
            [shown,kept(store)[at],kept(store).filter(function(t){return t!==null;}).length-projects,a.app.getActiveSlot()-at,a.alerts.concat(b.alerts),label(a)],
            ['A sentence.','A sentence. Then a word.',0,0,[],'AUTO']);
        });
      });
    });
  });
  STARTS.forEach(function(start){
    group('10. '+start[0]+', a second tab before the first word',function(){
      var store=armed(storeOf(FIVE.slice(0,4))), a=open(store);
      start[1](a); a.advance(3000);
      var at=a.app.getActiveSlot(), b=open(store,{}), wrote=names(b); close(b);
      type(a,'A first word.'); a.advance(3000);
      expect('10. '+start[0]+', a second tab opened and closed before the first word: the word is saved where the page stands',
        [wrote,kept(store)[at],a.app.getActiveSlot()-at,a.alerts.concat(b.alerts)],[['GPT-OSS 120B','FIXTURE 9B'],'A first word.',0,[]]);
    });
  });
  group('10. a second tab that really typed',function(){
    var store=armed(storeOf(['One','Two'])), a=open(store);
    a.app.newSession(); type(a,'A sentence.'); a.advance(3000);
    var b=open(store,{}); type(b,'A sentence by B.'); close(b);
    type(a,'A sentence by A.'); a.advance(3000);
    expect('10. a second tab that really typed: both texts are kept and the person is told',[kept(store),a.alerts.length,/another tab/i.test(a.alerts[0]||'')],[['One','Two','A sentence by B.','A sentence by A.'],1,true]);
  });
  group('10. a project deleted in the second tab',function(){
    var store=armed(storeOf(['One','Two'])), a=open(store);
    a.app.newSession(); type(a,'A sentence.'); a.advance(3000);
    var b=open(store,{}); b.app.openSlotsOverlay(); b.app.deleteSlot(2); close(b);
    expect('10. a project deleted in the second tab is gone from the list',kept(store),['One','Two',null]);
    type(a,'A sentence. Then a word.'); a.advance(3000);
    expect('10. and the first tab keeps its text',[kept(store),a.alerts.length],[['One','Two','A sentence. Then a word.'],1]);
  });
  group('10. a crew name a person types',function(){
    var store=storeOf(['One']), tab=open(store);
    type(tab,'My third reader','label-x1'); close(tab);
    expect('10. a crew name typed by hand is still saved, also on a close at once',JSON.parse(store[SLOTS])[0].state['label-x1'],'My third reader');
  });

  // 11. NEW SESSION in a second tab, after the first tab went on.
  var ASK='Save current session to active slot and start a new session?';
  function over(n,title){return 'All slots full. Overwrite slot '+n+': "'+title+'"?';}
  function count(store){return kept(store).filter(function(t){return t!==null;}).length;}
  group('11. SAVE over a saved project',function(){
    var tab=open(storeOf(['One','Two'])); tab.app.saveToSlotConfirm(1);
    expect('11. SAVE over another saved project asks by its number and title',tab.asked,['Overwrite slot 2: "Two"?']);
  });
  // NEW SESSION stands in the SLOTS list: the list is opened, then it is pressed.
  function pressNew(t){t.app.openSlotsOverlay();t.app.newSession();}
  function told(tab){return tab.alerts.map(function(m){return /another tab/i.test(m);});}
  [['',function(s){return s;}],[', the crew armed',armed]].forEach(function(crew){
    function start(texts,active){return crew[1](storeOf(texts,active));}
    [1,3,4,5].forEach(function(n){
      var name='11. '+n+' of five slots taken'+crew[0]+', the first tab added text to the end, NEW SESSION in a second tab that typed nothing';
      group(name,function(){
        var store=start(FIVE.slice(0,n)), a=open(store), b=open(store,{});
        type(a,'One, and more by A.'); a.advance(3000); b.advance(3000);
        var projects=count(store);
        pressNew(b);
        expect(name+': the first tab\'s text stands, no copy is made, nothing is said about another tab, and the questions are these',
          [kept(store)[0],count(store)-projects,a.alerts.concat(b.alerts),b.asked,sm(b),sm(open(copy(store),Object.assign({},a.session)))],
          ['One, and more by A.',0,[],n<5?[ASK]:[ASK,over(2,'Two')],'','One, and more by A.']);
        type(b,'New in B'); b.advance(3000); type(a,'One, and more by A. And more.'); a.advance(3000);
        var after=FIVE.slice(0,n); after[0]='One, and more by A. And more.'; after[n<5?n:1]='New in B';
        expect(name+': then each tab saves to its own project',[kept(store),a.alerts.concat(b.alerts)],[after,[]]);
      });
    });
    // The second tab typed. Its text is saved when the list opens, or half a
    // second after the last key, so the project has moved before NEW SESSION.
    [['presses NEW SESSION at once',0],['presses NEW SESSION after its save',3000]].forEach(function(when){
      var name='11. four of five slots taken'+crew[0]+', a second tab that really typed and '+when[0];
      group(name,function(){
        var store=start(FIVE.slice(0,4)), a=open(store), b=open(store,{});
        type(a,'One, by A'); a.advance(3000); type(b,'One, by B'); b.advance(when[1]);
        pressNew(b); type(b,'New in B'); b.advance(3000);
        expect(name+': both texts are kept, the person is told once, and the question names slot 2',
          [kept(store),told(b),b.asked],[['One, by A','New in B','Three','Four','One, by B'],[true],[ASK,over(2,'Two')]]);
      });
    });
    group('11. four of five slots taken'+crew[0]+', both tabs on project 4, a second tab that really typed',function(){
      var store=start(FIVE.slice(0,4),3), a=open(store), b=open(store,{});
      type(a,'Four, by A'); a.advance(3000); type(b,'Four, by B');
      pressNew(b); type(b,'New in B'); b.advance(3000);
      expect('11. four of five slots taken'+crew[0]+', both tabs on project 4, a second tab that really typed: both texts are kept, and the question names neither slot 4 nor slot 5',
        [kept(store),told(b),b.asked],[['New in B','Two','Three','Four, by A','Four, by B'],[true],[ASK,over(1,'One')]]);
    });
    group('11. four of five slots taken'+crew[0]+', both tabs on project 4, the first tab changed a word inside',function(){
      var store=start(['One','Two','Three','A red boat.'],3), a=open(store), b=open(store,{});
      type(a,'A blue boat.'); a.advance(3000); b.advance(3000);
      pressNew(b); type(b,'New in B'); b.advance(3000);
      expect('11. four of five slots taken'+crew[0]+', both tabs on project 4, the first tab changed a word inside, NEW SESSION in a second tab that typed nothing: both texts are kept, and the question names neither slot 4 nor slot 5',
        [kept(store),told(b),b.asked],[['New in B','Two','Three','A blue boat.','A red boat.'],[true],[ASK,over(1,'One')]]);
    });
    group('11. another project saved over the slot'+crew[0],function(){
      var store=start(['One','Two']), a=open(store), b=open(store,{});
      a.app.loadSlot(1); a.app.openSlotsOverlay(); a.app.saveToSlotConfirm(0);
      pressNew(b);
      expect('11. the first tab saved another project over the slot'+crew[0]+', NEW SESSION in a second tab that typed nothing: the text on its page is kept in a slot, and it is told',
        [kept(store),told(b),sm(b)],[['Two','Two','One'],[true],'']);
    });
    group('11. the project deleted in the first tab'+crew[0],function(){
      var store=start(['One','Two']), a=open(store), b=open(store,{});
      a.app.openSlotsOverlay(); a.app.deleteSlot(0);
      pressNew(b);
      expect('11. the first tab deleted the project'+crew[0]+', NEW SESSION in a second tab that typed nothing: the text on its page is kept in a slot, and it is told',
        [kept(store),told(b),sm(b)],[['One','Two'],[true],'']);
    });
    [1,4].forEach(function(n){
      var name='11. '+n+' of five slots taken'+crew[0]+', the first tab changed a word inside, NEW SESSION in a second tab that typed nothing';
      group(name,function(){
        var texts=['A red boat.'].concat(FIVE.slice(1,n)), store=start(texts), a=open(store), b=open(store,{});
        type(a,'A blue boat.'); a.advance(3000); b.advance(3000);
        pressNew(b); type(b,'New in B'); b.advance(3000);
        expect(name+': both texts are kept, the person is told once'+(n===4?', and the question names slot 2':''),
          [kept(store),told(b),b.asked],
          n===4?[['A blue boat.','New in B','Three','Four','A red boat.'],[true],[ASK,over(2,'Two')]]:[['A blue boat.','A red boat.','New in B'],[true],[ASK]]);
      });
    });
  });

  // 12. Every slot is full and one must be written over: the question names it,
  // and it is never the slot that holds the other tab's newer text.
  [['an IMPORT of a file that holds one session',{},false,function(t){imported(t,{session:{sm:'New in B'}});},[]],
   ['NEW SESSION after a reload of the tab',{},true,function(t){pressNew(t);if(!sm(t))type(t,'New in B');},[ASK]],
   ['NEW SESSION where the browser keeps nothing for the tab','blocked',false,function(t){pressNew(t);if(!sm(t))type(t,'New in B');},[ASK]]].forEach(function(w){
    group('12. '+w[0],function(){
      var store=storeOf(FIVE.slice(0,4)), a=open(store), b=open(store,w[1]), asks=w[4].concat(over(2,'Two'));
      type(a,'One, by A'); a.advance(3000); type(b,'One, by B'); b.advance(3000);
      if(w[2])b=open(store,b.session);
      b.asked.length=0; b.confirms=w[4].map(function(){return true;}).concat(false); w[3](b); b.advance(3000);
      expect('12. '+w[0]+', in a second tab whose project a save moved to slot 5, and the answer is no: the question names slot 2 and its title, and nothing changes',
        [b.asked,kept(store),sm(b)],[asks,['One, by A','Two','Three','Four','One, by B'],'One, by B']);
      var left=b.session.cw_tab_left_v1; b.asked.length=0; w[3](b); b.advance(3000);
      expect('12. '+w[0]+', and the answer is yes: slot 2 is the one written, and slot 1 keeps the first tab\'s text',
        [b.asked,kept(store)],[asks,['One, by A','New in B','Three','Four','One, by B']]);
      expect('12. '+w[0]+': the slot number the tab kept is gone from its storage after the yes',[left,b.session.cw_tab_left_v1],[w[1]==='blocked'?undefined:'0',undefined]);
    });
  });
  group('12. one tab, five projects',function(){
    var store=storeOf(FIVE), list=JSON.parse(store[SLOTS]); delete list[1].title; store[SLOTS]=JSON.stringify(list);
    var asked=['2','7','-1','2.5','3x',' 3',''].map(function(left){var t=open(copy(store),{cw_tab_left_v1:left});t.confirms=[true,false];pressNew(t);return t.asked[1];});
    expect('12. one tab with five projects: a project with no title is called Untitled, and a value kept for the tab is used only when it is a whole number from 0 to 4',
      asked,[over(4,'Four'),over(2,'Untitled'),over(2,'Untitled'),over(2,'Untitled'),over(2,'Untitled'),over(2,'Untitled'),over(2,'Untitled')]);
  });
}
