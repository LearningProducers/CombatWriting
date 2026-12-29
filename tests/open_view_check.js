// open_view_check.js: nothing typed is replaced by a waiting line or a reply,
// or wiped by a ✕ that did not ask.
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
//   - The ✕ on a box and the ✕ of its expanded view ask before they wipe
//     text: once, by the box's name. On no, the page and the saved copy stay
//     as they were. A box with no text asks nothing.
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
  'saveGroqKey','removeGroqKey','saveGroqSlotEnabled','appendGroqMemory','openFieldOverlay','closeFieldOverlay','clearFieldOverlay','clearField','copyAllCrew','copyAllBattle'];
var KEY='fixture-key-one';
function model(id,owner,made){return {id:id,object:'model',created:made,owned_by:owner,active:true,context_window:65536,max_completion_tokens:8192};}
var OLD_A=model('openai/gpt-oss-120b','OpenAI',3), NEW_A=model('openai/gpt-oss-20b','OpenAI',2), ONE_B=model('qwen/fixture-9b','Qwen',1);
var MODELS=[OLD_A,NEW_A,ONE_B];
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
  // The ✕ asks before it wipes text. Each ✕ is pressed as the markup wires it. The
  // stand-in page sends no input event, so onFC stands in for the one the view's clear sends.
  var WIPES={'human-notes':'Human Processing','r-claude':'the Claude response','r-x1':'the GPT-OSS 120B response','battle-groq-x2':'the Slot B Battle response','ollama-resp-fq':'the offline AI FQ response'};
  function wired(tab,fn,from){tab.read(new RegExp('onclick="('+fn+'\\([^"]*\\))"').exec(html.slice(from))[1]);}
  var WAYS=[['the ✕ on the box',function(t,id){wired(t,'clearField',html.indexOf('<textarea id="'+id+'"'));}],
    ['the ✕ of the expanded view',function(t,id){t.app.openFieldOverlay(id,'A');wired(t,'clearFieldOverlay',0);t.app.closeFieldOverlay();t.app.onFC();}]];
  for(const x of WAYS)for(const id of Object.keys(WIPES))await group(x[0]+', '+id,async function(){
    var tab=await open(), TEXT='Mina Okafor wrote this by hand.', ask='Clear '+WIPES[id]+'? This cannot be undone.';
    function both(){return [tab.el(id).value,JSON.parse(tab.store.cw_slots_v1)[0].state[id]];}
    tab.el(id).value=TEXT; tab.app.onFC(); tab.advance(3000); tab.confirms=[false]; x[1](tab,id); tab.advance(3000);
    expect(x[0]+', '+id+', and the answer is no: one question, by name, and the text stays on the page and in storage',[tab.asked].concat(both()),[[ask],TEXT,TEXT]);
    x[1](tab,id); tab.advance(3000);
    expect(x[0]+', '+id+', and the answer is yes: one question again, and the text is gone from both',[tab.asked].concat(both()),[[ask,ask],'','']);
    x[1](tab,id); tab.el(id).value=' \n '; x[1](tab,id);
    expect(x[0]+', '+id+': an empty box, and one that holds only spaces, ask nothing',tab.asked.length,2);
  });
  await group('every ✕',async function(){
    var ids=[], tab=await open();
    html.replace(/(?:clearField|openFieldOverlay)\('([^']+)'/g,function(m,id){if(ids.indexOf(id)<0)ids.push(id);return m;});
    ids.forEach(function(id){tab.el(id).value='Text.';tab.confirms=[false];tab.app.openFieldOverlay(id,'A');tab.app.clearFieldOverlay();tab.app.closeFieldOverlay();});
    expect('each of the '+ids.length+' boxes with a ✕ or an expanded view is asked about by a name of its own',
      [tab.asked.length,tab.asked.filter(function(q,i){return /this box/.test(q)||tab.asked.indexOf(q)!==i;})],[ids.length,[]]);
  });

  finished=true;
  console.log('open_view_check: '+(failures.length?'FAIL ('+failures.length+')':'PASS')+' ('+htmlPath+')');
  process.exit(failures.length?1:0);
})();
