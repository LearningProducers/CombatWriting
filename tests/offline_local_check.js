// offline_local_check.js: offline means on this computer.
//
// Runs the REAL <script> of index.html, whole and unedited, on the stand-in
// page of tests/page_lift.js (lift.whole). Ollama, its models and the voices
// are invented. No network, no browser.
//
// What it pins:
//   1. The model. Dolphin3 is used when it is installed, else a model that
//      runs on this computer. A model that Ollama marks as remote
//      (remote_host, remote_model, or a cloud name) is never used: with only
//      those installed the page says so and sends nothing. The README's
//      promise on offline AI leans on Ollama keeping those marks
//      (remote_host, remote_model, or a cloud name).
//   2. The name. The page and the prompt name the model that runs, and only
//      Dolphin3 is called Dolphin3.
//   3. Reading aloud, offline: a voice marked as local comes first. With none,
//      the page asks before another voice reads, and no answer means no sound.
//      Online nothing changes.
//   4. The look for Ollama. On a first visit the page sends nothing to the
//      local Ollama address. It starts to look when the offline setup is
//      opened, once, and keeps looking every four seconds. The first good
//      answer leaves a mark in this browser, and with that mark the page
//      looks at load. A look that fails leaves no mark. While the page is
//      hidden the look rests, and it goes on when the page shows again. The
//      setup tells the person what to answer when the browser asks about the
//      local network.
//   5. The command that starts Ollama. On a site it allows that site alone;
//      in a copy opened from a disk it allows every origin, because a browser
//      names no origin for a file. The five places that give the command
//      give the same one: the note at the switch to offline, the setup, its
//      COPY button, and the two lines shown when Ollama cannot be reached.
//      As written, the page and the README name the site's own address,
//      the one in CNAME. Neither command was run against a real Ollama.
//      The site's command is one long word: the stylesheet lets it break
//      inside its box and keeps the setup's two columns even.
//   6. Where the model runs. The setup and the waiting line say this
//      computer, or a Mac, and neither says CPU: Ollama also uses the
//      graphics chip.
//   7. Sentences that say no more than is true. Where the command lets every
//      site in, and only there, a sentence beside it says so: in the setup,
//      in the note and in the messages that give the command. The setup and
//      the README keep the words the owner gave them.
//   8. The banner at the switch to offline, word for word: one text for
//      Dolphin3, and another for any other model, with that model's name. The
//      name goes in as text, so one that holds markup is shown as it is
//      written. The text follows a change of model, and the banner still shows
//      once for each load, for twelve seconds.
//
// What it does not pin: a real Ollama, a real browser's voices, and whether a
// voice marked as local really is.
//
// Run from the repo root:   node tests/offline_local_check.js
// Optional first argument: a path to a different index.html to measure.
// Exit 0 on pass; exit 1 on any failure.

var fs=require('fs'), path=require('path');
var lift=require('./page_lift');
var htmlPath=process.argv[2]||path.join(__dirname,'..','index.html');
var html=fs.readFileSync(htmlPath,'utf8');

var failures=[], finished=false;
process.on('exit',function(code){
  if(!finished&&code===0){console.log('offline_local_check: FAIL (stopped before the verdict)');process.exitCode=1;}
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

var NAMES=['fireSparring','fireSparringHP','fireBattle','toggleOllamaMode','tts','ttsOverlay','openFieldOverlay','toggleSetupDrawer','copyCmd'];
// This browser has found Ollama before, so the page looks for it at load.
var SEEN='cw_ollama_seen';
function seen(){var store={};store[SEEN]='1';return store;}
function looks(tab){return tab.requests.filter(function(r){return /^http:\/\/localhost:11434\/api\/tags$/.test(r.url);});}
function local(name,more){return Object.assign({name:name,model:name,size:4000000000,digest:'x'},more);}
var DOLPHIN=local('dolphin3:latest'), LLAMA=local('llama3.2:3b'), GEMMA=local('gemma3:4b');
var REMOTE=local('invented-big:480b',{remote_host:'https://ollama.example.com:443',remote_model:'invented-big:480b',size:380});
var EMBED=local('invented-embed:latest',{capabilities:['embedding']});
async function open(models,at){
  var tab=lift.whole(html,seen(),NAMES,undefined,at);
  tab.requests.forEach(function(r){r.answer(200,{models:models});}); await tab.settle();
  tab.requests.length=0;
  tab.app.toggleOllamaMode();
  tab.el('sm').value='Invented draft.'; tab.el('final-draft').value='Invented final draft.';
  tab.el('ollama-sparring-hp').value=tab.el('fq').value='Invented question?';
  return tab;
}
// The next look at Ollama's list, four seconds later.
async function lists(tab,models){
  tab.advance(4000); tab.requests.filter(function(r){return /\/api\/tags$/.test(r.url)&&r.open;}).forEach(function(r){r.answer(200,{models:models});}); await tab.settle();
}
var FIRES=[['the rating','ollama-sparring-resp',function(t){return t.app.fireSparring();}],['the question','ollama-sparring-hp-resp',function(t){return t.app.fireSparringHP();}],
  ['the Battle round','ollama-resp-fq',function(t){return t.app.fireBattle('fq');}],['the Red Flag round','ollama-resp-redflag',function(t){return t.app.fireBattle('redflag');}]];
function chats(tab){return tab.requests.filter(function(r){return /\/api\/chat$/.test(r.url);});}
async function used(models){var t=await open(models);t.app.fireSparring();await t.settle();var c=chats(t);return c.length?JSON.parse(c[0].opts.body).model:null;}

(async function(){
  // 1. The model.
  for(const [name,models,want] of [
    ['Dolphin3 first in the list',[DOLPHIN,LLAMA],'dolphin3:latest'],
    ['Dolphin3 last in the list',[LLAMA,GEMMA,DOLPHIN],'dolphin3:latest'],
    ['Dolphin3 behind a cloud model',[REMOTE,DOLPHIN],'dolphin3:latest'],
    ['a tag of Dolphin3',[LLAMA,local('dolphin3:8b')],'dolphin3:8b'],
    ['no Dolphin3',[LLAMA,GEMMA],'llama3.2:3b'],
    ['a cloud model first',[REMOTE,GEMMA],'gemma3:4b'],
    ['a model marked by remote_host alone',[local('a:1b',{remote_host:'https://ollama.example.com'}),GEMMA],'gemma3:4b'],
    ['a model marked by remote_model alone',[local('a:1b',{remote_model:'b'}),GEMMA],'gemma3:4b'],
    ['a cloud name with no mark',[local('invented:cloud'),local('invented:480b-cloud'),GEMMA],'gemma3:4b'],
    ['a Dolphin3 that is a cloud model',[local('dolphin3:cloud'),GEMMA],'gemma3:4b'],
    ['a model that cannot chat',[EMBED,GEMMA],'gemma3:4b'],
    ['a name that only starts like Dolphin3',[GEMMA,local('dolphin3000:1b')],'gemma3:4b']
  ])await group('1. '+name,async function(){expect('1. '+name+': the model used',await used(models),want);});
  for(const [name,box,fire] of FIRES)await group('1. only cloud models, '+name,async function(){
    var tab=await open([REMOTE,local('invented:cloud')]);
    fire(tab); await tab.settle();
    var note=tab.el('reply-note-'+box).textContent;
    expect('1. only cloud models, '+name+': nothing is sent and the page says so',[chats(tab).length,/cloud/i.test(note),tab.el(box).value],[0,true,'']);
  });
  await group('1. no model at all',async function(){
    var tab=await open([]); tab.app.fireSparring(); await tab.settle();
    expect('1. no model at all: nothing is sent and the page says so',[chats(tab).length,/ollama pull dolphin3/.test(tab.el('reply-note-ollama-sparring-resp').textContent)],[0,true]);
  });
  await group('1. only a model that cannot chat',async function(){
    var tab=await open([EMBED]); tab.app.fireSparring(); await tab.settle();
    expect('1. only a model that cannot chat: nothing is sent, and no word of a cloud',[chats(tab).length,/cloud/i.test(tab.el('reply-note-ollama-sparring-resp').textContent)],[0,false]);
  });
  await group('1. the list changes',async function(){
    var tab=await open([LLAMA]);
    await lists(tab,[LLAMA,DOLPHIN]); tab.app.fireSparring(); await tab.settle();
    expect('1. Dolphin3 installed later is used from then on',JSON.parse(chats(tab)[0].opts.body).model,'dolphin3:latest');
    tab=await open([LLAMA]); await lists(tab,[GEMMA,LLAMA]); tab.app.fireSparring(); await tab.settle();
    expect('1. a model in use stays when the list is in another order',JSON.parse(chats(tab)[0].opts.body).model,'llama3.2:3b');
    tab=await open([LLAMA]); await lists(tab,[REMOTE]); tab.app.fireSparring(); await tab.settle();
    expect('1. with the last local model gone nothing is sent',chats(tab).length,0);
    await lists(tab,[REMOTE,GEMMA]); tab.app.fireSparring(); await tab.settle();
    expect('1. and a local one installed again is used',JSON.parse(chats(tab)[0].opts.body).model,'gemma3:4b');
  });

  // 2. The name.
  for(const [name,box,fire] of FIRES)await group('2. '+name,async function(){
    var tab=await open([LLAMA]); fire(tab); await tab.settle();
    var body=chats(tab)[0].opts.body, waiting=tab.el(box).value;
    expect('2. '+name+' with another model: the prompt and the waiting line do not say Dolphin3',[/dolphin/i.test(body),/dolphin/i.test(waiting),/LLAMA3\.2:3B IS GENERATING/.test(waiting)],[false,false,true]);
    chats(tab)[0].answer(404,{error:'invented: not found'}); await tab.settle();
    expect('2. '+name+' with another model: nor does the line when it is not found',[/dolphin3 model not found/i.test(tab.el('reply-note-'+box).textContent),/llama3\.2:3b not found/.test(tab.el('reply-note-'+box).textContent),/ollama pull llama3\.2:3b/.test(tab.el('reply-note-'+box).textContent)],[false,true,true]);
  });
  await group('2. the names in the prompt',async function(){
    var tab=await open([LLAMA]); tab.app.fireBattle('fq'); await tab.settle();
    expect('2. the prompt tells the model its own name',/You are llama3\.2:3b\. This is your name/.test(JSON.parse(chats(tab)[0].opts.body).messages[0].content),true);
    expect('2. the note at the switch to offline names it too',tab.el('ollama-cors-name').textContent,'llama3.2:3b');
    tab=await open([DOLPHIN]); tab.app.fireBattle('fq'); tab.app.fireSparringHP(); await tab.settle();
    var one=JSON.parse(chats(tab)[0].opts.body).messages, two=JSON.parse(chats(tab)[1].opts.body).messages;
    expect('2. with Dolphin3 the prompts and the waiting line are what they were',[/You are Dolphin3\. This is your name/.test(one[0].content),/ACTIVE DIRECTIVE — DOLPHIN3 EXECUTION CONTRACT/.test(two[1].content),/DOLPHIN3 IS GENERATING/.test(tab.el('ollama-resp-fq').value),tab.el('ollama-cors-name').textContent],[true,true,true,'Dolphin3']);
  });

  // 3. Reading aloud.
  var NEAR={name:'Invented Near',lang:'en-US',localService:true}, SAM={name:'Samantha',lang:'en-US',localService:true}, FAR={name:'Google US English',lang:'en-US',localService:false};
  function speak(tab,how){
    if(how==='the box'){tab.el('sm').value='Read this.';tab.app.tts('sm',tab.el('a button'));}
    else {tab.app.openFieldOverlay('sm','x');tab.el('field-overlay-textarea').value='Read this.';tab.app.ttsOverlay(tab.el('overlay-tts-btn'));}
    return tab.spoken.map(function(s){return s.voice;});
  }
  for(const how of ['the box','the expanded view'])await group('3. '+how,async function(){
    var tab=await open([DOLPHIN]); tab.voices=[FAR,NEAR];
    expect('3. '+how+', offline: a local voice reads, with no question',[speak(tab,how),tab.asked.length],[['Invented Near'],0]);
    tab=await open([DOLPHIN]); tab.voices=[FAR,NEAR,SAM];
    expect('3. '+how+', offline: the better local voice comes first',speak(tab,how),['Samantha']);
    tab=await open([DOLPHIN]); tab.voices=[FAR]; tab.confirms=[false];
    expect('3. '+how+', offline with no local voice: it asks, and a no is silence',[speak(tab,how),tab.asked.length,/Google US English/.test(tab.asked[0]||'')],[[],1,true]);
    tab.confirms=[true]; expect('3. '+how+', offline with no local voice: a yes reads',speak(tab,how),['Google US English']);
    tab=await open([DOLPHIN]); tab.voices=[]; tab.confirms=[false];
    expect('3. '+how+', offline with no voice listed: it asks too',[speak(tab,how),tab.asked.length],[[],1]);
    tab=await open([DOLPHIN]); tab.voices=[{name:'Samantha',lang:'en-US'}]; tab.confirms=[false];
    expect('3. '+how+', offline: a voice with no mark is not taken for a local one',[speak(tab,how),tab.asked.length],[[],1]);
    tab=await open([DOLPHIN]); tab.app.toggleOllamaMode(); tab.voices=[FAR];
    expect('3. '+how+', online: as before, with no question',[speak(tab,how),tab.asked.length],[['Google US English'],0]);
    tab.app.toggleOllamaMode(); tab.spoken.length=0; tab.voices=[FAR,NEAR];
    expect('3. '+how+': a voice used online is not carried into offline',speak(tab,how),['Invented Near']);
  });

  // 4. The look for Ollama.
  await group('4. a first visit',async function(){
    var tab=lift.whole(html,{},NAMES);
    tab.advance(12000); await tab.settle();
    expect('4. a first visit: nothing goes to the local Ollama address, at load or after',looks(tab).length,0);
    tab.app.toggleSetupDrawer();
    expect('4. opening the offline setup starts the look',looks(tab).length,1);
    expect('4. no mark before Ollama answers',tab.store[SEEN],undefined);
    looks(tab)[0].answer(200,{models:[DOLPHIN]}); await tab.settle();
    expect('4. the first good answer leaves the mark',tab.store[SEEN],'1');
    tab.advance(4000);
    expect('4. the page keeps looking, every four seconds',looks(tab).length,2);
    tab.app.toggleSetupDrawer(); tab.app.toggleSetupDrawer(); tab.advance(4000);
    expect('4. closing and opening the setup again starts no second look',looks(tab).length,3);
  });
  await group('4. a hidden page',async function(){
    var tab=lift.whole(html,seen(),NAMES);
    looks(tab)[0].answer(200,{models:[DOLPHIN]}); await tab.settle();
    var page=tab.read('document');
    page.hidden=true; tab.fire('visibilitychange'); tab.advance(12000);
    expect('4. while the page is hidden the look rests',looks(tab).length,1);
    page.hidden=false; tab.fire('visibilitychange');
    expect('4. it looks again when the page shows',looks(tab).length,2);
    tab.fire('visibilitychange'); tab.advance(4000);
    expect('4. and a second "shown" starts no second look',looks(tab).length,3);
  });
  await group('4. a look that fails',async function(){
    var tab=lift.whole(html,{},NAMES);
    tab.app.toggleSetupDrawer(); looks(tab)[0].fail(new TypeError('invented: refused')); await tab.settle();
    expect('4. a look that fails leaves no mark',tab.store[SEEN],undefined);
    tab=lift.whole(html,{},NAMES);
    tab.app.toggleSetupDrawer(); looks(tab)[0].answer(500,{}); await tab.settle();
    expect('4. nor does an answer that is not a good one',tab.store[SEEN],undefined);
  });
  await group('4. a browser that has found Ollama before',async function(){
    var tab=lift.whole(html,seen(),NAMES);
    expect('4. with the mark, the page looks at load',looks(tab).length,1);
    tab.app.toggleSetupDrawer(); tab.advance(4000);
    expect('4. and opening the setup starts no second look',looks(tab).length,2);
  });
  var setup=html.slice(html.indexOf('<div id="ollama-setup-drawer"'),html.indexOf('<!-- GROQ CONFIG DRAWER -->')).replace(/<[^>]*>/g,' ').replace(/\s+/g,' ');
  expect('4. the offline setup says what to answer when the browser asks about the local network',
    setup.indexOf('If your browser asks whether this site may reach your local network, allow it. That is how the page finds Ollama.')>=0,true);

  // 5. The command that starts Ollama.
  // The note and the setup are read as the page left them at load.
  async function commands(tab){
    tab.app.copyCmd(tab.el('a button')); await tab.settle();
    tab.app.fireSparring(); await tab.settle(); chats(tab)[0].fail(new TypeError('invented: refused')); await tab.settle();
    var lines=tab.el('reply-note-ollama-sparring-resp').textContent.match(/OLLAMA_ORIGINS=\S+ ollama serve/g)||[];
    return [tab.el('ollama-cors-cmd').textContent,tab.el('ollama-serve-cmd').textContent,tab.copied].concat(lines);
  }
  await group('5. the command',async function(){
    var ON_SITE='OLLAMA_ORIGINS=https://fixture.invalid ollama serve', FROM_FILE='OLLAMA_ORIGINS=* ollama serve';
    var tab=await open([DOLPHIN]);
    expect('5. on a site, the five places allow that site alone',await commands(tab),[ON_SITE,ON_SITE,ON_SITE,ON_SITE,ON_SITE]);
    tab=await open([DOLPHIN],{protocol:'file:',origin:'null',href:'file:///invented/CombatWriting.html'});
    expect('5. in a copy opened from a disk, the five places allow every origin',await commands(tab),[FROM_FILE,FROM_FILE,FROM_FILE,FROM_FILE,FROM_FILE]);
  });
  var site=fs.readFileSync(path.join(__dirname,'..','CNAME'),'utf8').trim(), readme=fs.readFileSync(path.join(__dirname,'..','README.md'),'utf8');
  var OURS='OLLAMA_ORIGINS=https://'+site+' ollama serve';
  expect('5. the address in CNAME',site,'combatwriting.learningproducers.com');
  expect('5. as written, the page gives the star nowhere',html.split('OLLAMA_ORIGINS=*').length-1,0);
  expect('5. as written, the note and the setup name the site\'s own address',
    [/<strong id="ollama-cors-cmd">([^<]*)</.exec(html),/<span class="setup-cmd" id="ollama-serve-cmd">([^<]*)</.exec(html)].map(function(m){return m?m[1]:null;}),[OURS,OURS]);
  expect('5. the README names that command, and the one of a copy on a disk',[readme.indexOf('`'+OURS+'`')>=0,readme.indexOf('`OLLAMA_ORIGINS=* ollama serve`')>=0],[true,true]);

  // 7. Sentences that say no more than is true.
  var STAR='While this window is open, any website you visit may be able to use your local model. Close it when you are done.';
  function besides(tab){return [tab.el('ollama-star-setup').textContent,tab.el('ollama-star-note').textContent,tab.el('reply-note-ollama-sparring-resp').textContent.split(STAR).length-1];}
  await group('7. the command that lets every site in',async function(){
    var tab=await open([DOLPHIN],{protocol:'file:',origin:'null',href:'file:///invented/CombatWriting.html'}); await commands(tab);
    expect('7. in a copy opened from a disk, the sentence stands beside the command: in the setup, in the note and once in the message',besides(tab),[STAR,STAR,1]);
    tab.app.fireSparring(); await tab.settle(); chats(tab)[1].answer(500,{error:'invented'}); await tab.settle();
    expect('7. and in a message that gives the command for another fault',besides(tab)[2],1);
    tab=await open([DOLPHIN]); await commands(tab);
    expect('7. on a site it stands nowhere',besides(tab),['','',0]);
  });
  function says(where,text,yes,no){
    expect('7. '+where,[yes.every(function(x){return text.indexOf(x)>=0;}),no.filter(function(x){return text.indexOf(x)>=0;})],[true,[]]);
  }
  says('the setup\'s footer',setup,['Security: this command runs only while its Terminal window is open. The Ollama app is separate: it starts again when you log in, unless you turn that off.'],['no background exposure','only active while Terminal is open']);
  says('the last step of the setup',setup,['Close the Terminal window when done. That stops this server. The Ollama app itself may start again the next time you log in. The Ollama button'],['stops the server completely','Nothing runs in the background']);
  says('the README',readme.replace(/\s+/g,' '),['which lets this site reach your Ollama. Pages served from your own computer can reach it too; a copy opened from your disk shows',
    'The key is kept in your browser\'s storage, goes only to Groq, and is never exported with a session.'],['reach your Ollama and no other','The key stays in your browser']);

  var sheet=(html.match(/<style[^>]*>[\s\S]*?<\/style>/)||[''])[0].replace(/\/\*[\s\S]*?\*\//g,'');
  function rule(selector){var m=new RegExp('(?:^|\\n|\\})\\s*'+selector.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\s*\\{([^}]*)\\}').exec(sheet);return m?m[1].replace(/\s+/g,''):null;}
  expect('5. the long command may break inside its box',/overflow-wrap:anywhere/.test(rule('.setup-cmd')||''),true);
  expect('5. and it cannot push the setup\'s two columns apart',/grid-template-columns:minmax\(0,1fr\)minmax\(0,1fr\)/.test(rule('.setup-steps')||''),true);

  // 6. Where the model runs.
  await group('6. where the model runs',async function(){
    var tab=await open([DOLPHIN]); tab.app.fireSparring(); await tab.settle();
    var waiting=tab.el('ollama-sparring-resp').value;
    expect('6. the waiting line says a Mac, and no CPU',[/Typical: 2–5 minutes on a Mac\./.test(waiting),/CPU/.test(waiting)],[true,false]);
    expect('6. the setup says this computer, and no CPU',[setup.indexOf('the model runs on this computer')>=0,/CPU/.test(setup)],[true,false]);
  });

  // 8. The banner at the switch to offline.
  var DOLPHIN_SAYS='⚠ <strong>Dolphin3 (8B local model)</strong> is reliable for structural critique, S/N analysis, red flag checks, and gauntlet decisions. For factual claims, named entities, and substantive content production, verify against the Groq crew or external sources.';
  function otherSays(name){return '⚠ <strong id="ollama-cap-name">'+name+'</strong> is running because Dolphin3 was not found. We have not tested this model with Combat Writing. Verify what it says against the Groq crew or external sources.';}
  // The banner's markup as written, tags and all, less the part the page
  // hides, with the name the page put in. null when it is not up.
  function banner(tab){
    if(!tab.el('ollama-capability-disclosure').classList.contains('show'))return null;
    var text=(/<div id="ollama-capability-disclosure">([\s\S]*?)<\/div>/.exec(html)||['',''])[1];
    text=text.replace(/<span id="([^"]+)"[^>]*>([\s\S]*?)<\/span>/g,function(m,id,inner){return tab.el(id).style.display==='none'?'':inner;});
    return text.replace('<strong id="ollama-cap-name"></strong>',function(){return '<strong id="ollama-cap-name">'+tab.el('ollama-cap-name').textContent+'</strong>';});
  }
  await group('8. the banner',async function(){
    expect('8. with Dolphin3, the banner word for word',banner(await open([LLAMA,DOLPHIN])),DOLPHIN_SAYS);
    expect('8. with a tag of Dolphin3, the same',banner(await open([local('dolphin3:8b')])),DOLPHIN_SAYS);
    expect('8. with another model, the banner word for word',banner(await open([LLAMA])),otherSays('llama3.2:3b'));
  });
  await group('8. a name that holds markup',async function(){
    var odd='<img src=x onerror=alert(1)>&amp;:1b', tab=await open([local(odd)]);
    expect('8. a name that holds markup is shown as it is written',banner(tab),otherSays(odd));
    expect('8. and none of it goes in as markup',['ollama-cap-name','ollama-cap-other','ollama-cap-dolphin3','ollama-capability-disclosure'].map(function(id){return tab.el(id).innerHTML;}),['','','','']);
  });
  await group('8. another model, then Dolphin3',async function(){
    var tab=await open([LLAMA]); await lists(tab,[LLAMA,DOLPHIN]);
    expect('8. Dolphin3 found while the banner is up: the text follows',banner(tab),DOLPHIN_SAYS);
    tab=await open([DOLPHIN]); await lists(tab,[LLAMA]);
    expect('8. Dolphin3 gone while the banner is up: the text follows',banner(tab),otherSays('llama3.2:3b'));
    expect('8. the page loaded again with Dolphin3 there: the Dolphin3 text',banner(await open([LLAMA,DOLPHIN])),DOLPHIN_SAYS);
  });
  await group('8. once for each load',async function(){
    var tab=await open([LLAMA]); tab.advance(11999); var last=banner(tab)!==null; tab.advance(1);
    expect('8. the banner is up for twelve seconds',[last,banner(tab)],[true,null]);
    tab.app.toggleOllamaMode(); tab.app.toggleOllamaMode();
    expect('8. and a second switch to offline does not bring it back',banner(tab),null);
  });

  finished=true;
  console.log('offline_local_check: '+(failures.length?'FAIL ('+failures.length+')':'PASS')+' ('+htmlPath+')');
  process.exit(failures.length?1:0);
})();
