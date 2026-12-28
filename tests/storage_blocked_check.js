// storage_blocked_check.js: a browser that blocks saving says so, and a key
// that could not be saved is never called saved.
//
// Runs the REAL <script> of index.html, whole and unedited, on the stand-in
// page of tests/page_lift.js (lift.whole). No key, no network, no browser.
// Every text is invented.
//
// What it pins:
//   1. Site data blocked, in the two ways a browser refuses it (as soon as
//      storage is named, and at every read and write): one line at the top
//      says so and stays, the save label says NOT SAVED at load and after, no
//      alert speaks of corruption or of a full storage, SET UP THE CREW opens
//      the setup, EXPORT ALL holds the text, and SAVE KEY ends and says the
//      key could not be saved.
//   2. Storage that is full is not blocked: the saved projects open, no line
//      stands at the top, and SAVE KEY says the key could not be saved.
//   3. An ordinary visit shows no line, and the test leaves nothing behind.
//
// What it does not pin: that the line is seen. That was measured in Chrome.
//
// Run from the repo root:   node tests/storage_blocked_check.js
// Optional first argument: a path to a different index.html to measure.
// Exit 0 on pass; exit 1 on any failure.

var fs=require('fs'), path=require('path');
var lift=require('./page_lift');
var htmlPath=process.argv[2]||path.join(__dirname,'..','index.html');
var html=fs.readFileSync(htmlPath,'utf8');

var failures=[], finished=false;
process.on('exit',function(code){
  if(!finished&&code===0){console.log('storage_blocked_check: FAIL (stopped before the verdict)');process.exitCode=1;}
});
function fail(label,why){console.log('FAIL '+label+': '+why);failures.push(label);}
function short(x){var s=JSON.stringify(x);return s&&s.length>260?s.slice(0,260)+'...':s;}
function expect(label,got,want){
  var ok=JSON.stringify(got)===JSON.stringify(want);
  console.log((ok?'PASS ':'FAIL ')+label+': got '+short(got)+(ok?'':', want '+short(want)));
  if(!ok)failures.push(label);
}
async function group(label,fn){try{await fn();}catch(e){fail(label,'stopped: '+String(e&&e.message||e));}}
process.on('unhandledRejection',function(e){fail('a promise the page left unhandled',String(e&&e.message||e));});

var NAMES=['onFC','exportAll','importState','clearSession','newSession','openSlotsOverlay','firstStepGo','saveGroqKey','toggleGroqDrawer','loadSlot'];
var KEY='fixture-key-not-real', NOT_KEPT='Your key works, but this browser could not save it.';
var LINE='THIS BROWSER BLOCKS SAVING. What you type here is gone when you close the page. Allow site data for this page, or open it in another browser.';
var CATALOG=[{id:'openai/gpt-oss-120b',object:'model',created:2,owned_by:'OpenAI',active:true,context_window:65536,max_completion_tokens:8192},
  {id:'qwen/fixture-9b',object:'model',created:1,owned_by:'Qwen',active:true,context_window:65536,max_completion_tokens:8192}];
function label(tab){return tab.el('save-lbl').textContent;}
function red(tab){return tab.el('save-lbl').style.color==='var(--red)';}
function lineShows(tab){return tab.el('storage-blocked').classList.contains('show');}
function status(tab){return [tab.el('groq-key-status').textContent,tab.el('groq-key-status').className];}
async function saveKey(tab){
  tab.el('groq-key-input').value=KEY;
  tab.app.saveGroqKey().catch(function(e){fail('SAVE KEY','it threw: '+e.message);});
  var asked=tab.requests.filter(function(r){return /\/models$/.test(r.url);});
  asked[asked.length-1].answer(200,{data:CATALOG}); await tab.settle();
}
function slotOf(text){return {state:{sm:text,'project-title-input':text},title:text,ts:'Dec 1, 2026, 9:00 AM',u:1};}

(async function(){
  expect('1. the line stands first on the page',(/<body>\s*<div id="storage-blocked">([^<]*)<\/div>/.exec(html)||[])[1],LINE);
  for(const how of ['access','calls']){
    var name='1. storage refused at '+how;
    await group(name,async function(){
      var tab=lift.whole(html,{},NAMES,'blocked',null,how);
      await group(name+', at load',function(){
        expect(name+': at load no alert, the line shows, the label says NOT SAVED',[tab.alerts,lineShows(tab),label(tab),red(tab)],[[],true,'NOT SAVED',true]);
      });
      tab.alerts.length=0;
      await group(name+', typing',function(){
        tab.el('sm').value='A draft that matters.'; tab.app.onFC(); tab.advance(700); var soon=label(tab); tab.advance(60000);
        expect(name+': after typing, and a minute later',[soon,label(tab),red(tab),lineShows(tab),tab.el('sm').value,tab.alerts],['NOT SAVED','NOT SAVED',true,true,'A draft that matters.',[]]);
        expect(name+': the browser asks before the text is lost',tab.fire('beforeunload').stopped,true);
      });
      await group(name+', SET UP THE CREW',function(){
        tab.app.firstStepGo();
        expect(name+': SET UP THE CREW opens the setup',tab.el('groq-config-drawer').classList.contains('open'),true);
      });
      await group(name+', EXPORT ALL',function(){
        tab.alerts.length=0; tab.app.exportAll();
        expect(name+': EXPORT ALL holds the text',[tab.blobs.length?JSON.parse(tab.blobs[0]).session.sm:null,tab.alerts],['A draft that matters.',[]]);
      });
      await group(name+', SAVE KEY',async function(){
        await saveKey(tab);
        expect(name+': SAVE KEY ends and says what happened',[status(tab),tab.el('groq-save-btn').disabled,tab.el('groq-save-btn').textContent],[[NOT_KEPT,'groq-key-status err'],false,'SAVE KEY']);
      });
      await group(name+', the other buttons',function(){
        tab.alerts.length=0; tab.app.newSession();
        tab.app.importState({target:{value:'x',files:[{text:JSON.stringify({session:{sm:'From a file'},slots:[slotOf('From a file')],activeSlot:0})}]}});
        expect(name+': NEW SESSION and IMPORT keep the text and give the true reason',
          [tab.el('sm').value,tab.alerts],['A draft that matters.',['This browser blocks saving. This project is not saved and stays open.','This browser blocks saving. Nothing was imported.']]);
        tab.alerts.length=0; tab.app.clearSession();
        expect(name+': CLEAR clears the page, as the person asked: nothing is stored that could come back',[tab.el('sm').value,tab.alerts,label(tab)],['',[],'CLEARED']);
        tab.advance(60000);
        expect(name+': the label and the line still stand',[label(tab),lineShows(tab)],['NOT SAVED',true]);
      });
    });
  }
  await group('2. storage is full',async function(){
    var store={cw_slots_v1:JSON.stringify([slotOf('One'),slotOf('Two')]),cw_active_slot_v1:'1'}, tab=lift.whole(html,store,NAMES);
    tab.full=function(){return true;};
    expect('2. a full storage is not a blocked one: the project opens, no line',[tab.el('sm').value,lineShows(tab),tab.alerts],['Two',false,[]]);
    await group('2. SAVE KEY',async function(){
      tab.app.toggleGroqDrawer(); await saveKey(tab);
      expect('2. SAVE KEY with no room says the key was not saved',[status(tab),store.cw_groq_key===undefined,tab.el('groq-save-btn').disabled],[[NOT_KEPT,'groq-key-status err'],true,false]);
      tab.advance(5000);
      expect('2. and that stays to be read, with the setup open',[status(tab)[0],tab.el('groq-config-drawer').classList.contains('open')],[NOT_KEPT,true]);
      tab.app.toggleGroqDrawer(); tab.app.toggleGroqDrawer();
      expect('2. opened again, the setup claims no saved key',status(tab)[0],'');
    });
    tab.full=null; await saveKey(tab);
    expect('2. with room again the key is saved',[store.cw_groq_key,/validated/.test(status(tab)[0])],[KEY,true]);
  });
  await group('3. an ordinary visit',async function(){
    var store={}, tab=lift.whole(html,store,NAMES);
    expect('3. an ordinary visit: no line, no warning, nothing left behind',[lineShows(tab),label(tab)==='NOT SAVED',Object.keys(store)],[false,false,[]]);
    tab.el('sm').value='Typed'; tab.app.onFC(); tab.advance(500);
    expect('3. and it saves',[label(tab),JSON.parse(store.cw_slots_v1)[0].state.sm],['SAVED','Typed']);
  });

  finished=true;
  console.log('storage_blocked_check: '+(failures.length?'FAIL ('+failures.length+')':'PASS')+' ('+htmlPath+')');
  process.exit(failures.length?1:0);
})();
