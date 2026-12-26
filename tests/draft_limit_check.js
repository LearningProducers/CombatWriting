// draft_limit_check.js: a text too long for one round is said before the round.
//
// Runs the REAL <script> of index.html, whole and unedited, on the stand-in
// page of tests/page_lift.js (lift.whole). The catalog and its models are
// invented. No key, no network, no browser.
//
// What it pins:
//   1. Strategy. With the draft and the brief at the limit together, the card
//      says nothing. One character over, a line under the Context Brief
//      names both numbers. The page's own cut (truncateSparringContext)
//      agrees at both sizes: the number shown is the number that cuts.
//   2. With no key the limit shown is the one of the crew a new key brings,
//      not the smaller one the page keeps for a vendor it has not measured.
//   3. With a slot on a model from such a vendor, the smaller limit is shown,
//      and it is that slot's own cut. With that slot switched off the larger
//      limit is back.
//   4. Battle. The same for the Final Draft, under its box, and a real round
//      sent at each size carries the whole draft or the cut one.
//   5. The line follows the text: it shows at load for a saved project that
//      is too long, and goes when the text is shortened.
//   6. In offline mode the lines are hidden: that cut does not apply there.
//
// What it does not pin: how the line looks, and what Groq's own limits are.
// The numbers are the page's.
//
// Run from the repo root:   node tests/draft_limit_check.js
// Optional first argument: a path to a different index.html to measure.
// Exit 0 on pass; exit 1 on any failure.

var fs=require('fs'), path=require('path');
var lift=require('./page_lift');
var htmlPath=process.argv[2]||path.join(__dirname,'..','index.html');
var html=fs.readFileSync(htmlPath,'utf8');

var failures=[], finished=false;
process.on('exit',function(code){
  if(!finished&&code===0){console.log('draft_limit_check: FAIL (stopped before the verdict)');process.exitCode=1;}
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

var NAMES=['onFC','saveGroqSlotEnabled','truncateSparringContext','fireGroqBattle','armGroq'];
function model(id,owner,made){return {id:id,object:'model',created:made,owned_by:owner,active:true,context_window:65536,max_completion_tokens:8192};}
var A=model('openai/gpt-oss-120b','OpenAI',3), B=model('qwen/fixture-9b','Qwen',2), OTHER=model('invented/other-1b','Invented (not measured)',1);
var KEY='fixture-key-not-real';
function chars(n){return new Array(n+1).join('x');}
// A visit. With models, a key is stored and the catalog is read at start-up.
async function visit(models,more){
  var tab=lift.whole(html,Object.assign(models?{cw_groq_key:KEY}:{},more),NAMES);
  tab.requests.forEach(function(r){if(/\/models$/.test(r.url))r.answer(200,{data:models});else r.fail(new TypeError('x'));});
  await tab.settle(); tab.requests.length=0;
  return tab;
}
function type(tab,id,text){tab.el(id).value=text;tab.app.onFC();}
// What the line under a box says, or null when it is not shown.
function line(tab,where){var e=tab.el('draft-limit-'+where);return e.style.display==='none'?null:e.textContent;}
function strategy(over,limit){return 'Too long for one round: the draft and the brief hold '+over+' characters together, and the crew reads '+limit+'. Each is cut at its end.';}
function battle(over,limit){return 'Too long for one round: the Final Draft holds '+over+' characters, and the crew reads the first '+limit+'.';}
function cut(tab,slot,sm,ctx){return tab.app.truncateSparringContext(slot,sm,ctx).wasTruncated;}

(async function(){
  expect('0. both lines are in the page, and start hidden',
    ['strategy','battle'].map(function(w){return /<div class="draft-limit" id="draft-limit-\w+" style="display:none"><\/div>/.test((html.match(new RegExp('<div[^>]*id="draft-limit-'+w+'"[^>]*></div>'))||[''])[0]);}),[true,true]);

  // 1. Strategy.
  await group('1. Strategy',async function(){
    var tab=await visit([A,B]);
    type(tab,'sm',chars(9000)); type(tab,'context',chars(3000));
    expect('1. at 12,000 together the card says nothing, and the page cuts nothing',[line(tab,'strategy'),cut(tab,'a',chars(9000),chars(3000)),cut(tab,'b',chars(9000),chars(3000))],[null,false,false]);
    type(tab,'context',chars(3001));
    expect('1. at 12,001 the line names both numbers',line(tab,'strategy'),strategy('12,001','12,000'));
    expect('1. and the page cuts at that size',[cut(tab,'a',chars(9000),chars(3001)),cut(tab,'b',chars(9000),chars(3001))],[true,true]);
    type(tab,'sm',chars(18000)); type(tab,'context','');
    expect('1. a draft alone over the limit shows the line too',line(tab,'strategy'),strategy('18,000','12,000'));
    type(tab,'sm','  '+chars(12000)+'\n\n');
    expect('1. spaces around the text do not count, as they are not sent',line(tab,'strategy'),null);
    expect('1. the Final Draft line is not touched by Strategy',line(tab,'battle'),null);
  });

  // 2. No key.
  await group('2. no key',async function(){
    var tab=await visit(null);
    type(tab,'sm',chars(12000));
    expect('2. with no key, 12,000 says nothing',line(tab,'strategy'),null);
    type(tab,'sm',chars(12001));
    expect('2. with no key, the limit shown is 12,000',line(tab,'strategy'),strategy('12,001','12,000'));
    type(tab,'final-draft',chars(12001));
    expect('2. and so for the Final Draft',line(tab,'battle'),battle('12,001','12,000'));
  });

  // 3. A slot on a vendor the page has not measured.
  await group('3. another vendor',async function(){
    var tab=await visit([A,OTHER]);
    expect('3. slot B runs the model from the other vendor',tab.el('groq-model-b').value,OTHER.id);
    type(tab,'sm',chars(8000));
    expect('3. at 8,000 nothing',line(tab,'strategy'),null);
    type(tab,'sm',chars(8001));
    expect('3. at 8,001 the smaller limit is shown',line(tab,'strategy'),strategy('8,001','8,000'));
    expect('3. it is that slot\'s own cut, and not slot A\'s',[cut(tab,'b',chars(8001),''),cut(tab,'a',chars(8001),'')],[true,false]);
    tab.app.saveGroqSlotEnabled('b',false);
    expect('3. with that slot switched off the line is gone',line(tab,'strategy'),null);
    tab.app.saveGroqSlotEnabled('b',true);
    expect('3. and back when it is switched on',line(tab,'strategy'),strategy('8,001','8,000'));
  });

  // 4. Battle.
  function fdSent(tab){
    var r=tab.requests.filter(function(q){return /chat\/completions$/.test(q.url);})[0];
    var said=JSON.parse(r.opts.body).messages.map(function(m){return String(m.content);}).join('\n');
    return [said.indexOf(chars(12000))>=0,said.indexOf(chars(12001))>=0,/\[\.\.\.truncated/.test(said)];
  }
  await group('4. Battle',async function(){
    var tab=await visit([A,B]); tab.app.armGroq();
    type(tab,'final-draft',chars(12000));
    expect('4. at 12,000 the Battle card says nothing',line(tab,'battle'),null);
    tab.app.fireGroqBattle('a','snratio'); await tab.settle();
    expect('4. and the round carries the whole draft (12,000 sent, more, a cut mark)',fdSent(tab),[true,false,false]);
    tab=await visit([A,B]); tab.app.armGroq();
    type(tab,'final-draft',chars(12001));
    expect('4. at 12,001 the line names both numbers',line(tab,'battle'),battle('12,001','12,000'));
    tab.app.fireGroqBattle('a','snratio'); await tab.settle();
    expect('4. and the round carries the first 12,000 with the cut mark',fdSent(tab),[true,false,true]);
    expect('4. the Strategy line is not touched by Battle',line(tab,'strategy'),null);
  });

  // 5. The line follows the text.
  await group('5. the line follows the text',async function(){
    var long={state:{sm:chars(12500),context:chars(500)},title:'Invented project',ts:'Dec 1, 2026, 9:00 AM',u:1};
    var tab=await visit([A,B],{cw_slots_v1:JSON.stringify([long,null,null]),cw_active_slot_v1:'0'});
    expect('5. a saved project that is too long shows the line at load',line(tab,'strategy'),strategy('13,000','12,000'));
    tab=await visit(null,{cw_slots_v1:JSON.stringify([long,null,null]),cw_active_slot_v1:'0'});
    expect('5. and so with no key',line(tab,'strategy'),strategy('13,000','12,000'));
    type(tab,'sm',chars(100));
    expect('5. the line goes when the text is shortened',line(tab,'strategy'),null);
  });

  // 6. Offline.
  var css=(html.match(/<style[^>]*>[\s\S]*?<\/style>/)||[''])[0].replace(/\/\*[\s\S]*?\*\//g,'');
  expect('6. in offline mode the lines are hidden',/body\.ollama-mode \.draft-limit\s*\{[^}]*display:\s*none\s*!important/.test(css),true);

  finished=true;
  console.log('draft_limit_check: '+(failures.length?'FAIL ('+failures.length+')':'PASS')+' ('+htmlPath+')');
  process.exit(failures.length?1:0);
})();
