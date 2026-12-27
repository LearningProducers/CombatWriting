// copy_what_shows_check.js: COPY ALL takes what is shown, the printed record
// holds every filled box, and typing is left alone.
//
// Runs the REAL <script> of index.html, whole and unedited, on the stand-in
// page of tests/page_lift.js (lift.whole). No key, no network, no browser.
// Every text is invented.
//
// What it pins:
//   1. COPY ALL copies the boxes the present mode shows. When it leaves out a
//      filled one, a line on the page names it, and that line is not copied.
//   2. The print and the .txt hold every filled box in every mode, and a box
//      the mode hides is marked "(not shown in this mode)". The publish plan,
//      the metrics and the insights are in them at every status.
//   3. A field changes only where the app's own copied text came back encoded.
//      Everything else stays letter for letter.
//   5. The line under the export buttons, word for word, and that the saved
//      key and the key box are in neither the .txt nor the print.
//   6. The line that opens the Sparring part of the print and of the .txt,
//      word for word, and that it is true: an answer pasted by hand, with no
//      round fired, is shown there, and no empty box is.
//
// What it does not pin: a real clipboard, a real phone, and that the style
// sheet hides what hiddenInMode says; section 4 reads the rules it stands on.
//
// Run from the repo root:   node tests/copy_what_shows_check.js
// Optional first argument: a path to a different index.html to measure.
// Exit 0 on pass; exit 1 on any failure.

var fs=require('fs'), path=require('path');
var lift=require('./page_lift');
var htmlPath=process.argv[2]||path.join(__dirname,'..','index.html');
var html=fs.readFileSync(htmlPath,'utf8');

var failures=[], finished=false;
process.on('exit',function(code){
  if(!finished&&code===0){console.log('copy_what_shows_check: FAIL (stopped before the verdict)');process.exitCode=1;}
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
var NAMES=['copyAllCrew','copyAllBattle','downloadTxtSummary','printSummary','armGroq','disarmGroq','toggleOllamaMode','newSession','cwText'];
// Every box a person or a model fills, but for the title and the slot labels.
var BOXES=['sm','context','r-claude','r-grok','r-perp','r-x1','r-x2','r-x3','human-notes','fq','sfq','nav','sn','final-draft','sn-ratio','red-flag','publish','metrics','vault-title','insights',
  'ollama-sparring-resp','ollama-sparring-hp','ollama-sparring-hp-resp','ollama-ext-fq','ollama-resp-fq','ollama-ext-sfq','ollama-resp-sfq','ollama-ext-nav','ollama-resp-nav','ollama-ext-sn','ollama-resp-sn',
  'ollama-ext-snratio','ollama-resp-snratio','ollama-ext-redflag','ollama-resp-redflag','battle-groq-x1','battle-groq-x2','battle-groq-x3'];
var MARK='(not shown in this mode)';
async function open(mode,boxes){
  // The mark of a browser that has found Ollama before: the page looks for it at load.
  var tab=lift.whole(html,{cw_ollama_seen:'1'},NAMES);
  tab.requests.forEach(function(r){r.answer(200,{models:[{name:'dolphin3:latest'}]});}); await tab.settle();
  if(mode==='armed')tab.app.armGroq(); if(mode==='offline')tab.app.toggleOllamaMode();
  (boxes||BOXES).forEach(function(id){tab.el(id).value='text of '+id+'.';});
  return tab;
}
function took(tab,fn){tab.copied=null;tab.app[fn](tab.el('a button'));return BOXES.filter(function(id){return String(tab.copied).indexOf('text of '+id+'.')>=0;});}
// Both files as the two buttons make them.
function files(tab){
  var printed='';
  tab.read('window').open=function(){return {document:{write:function(t){printed+=t;},close:function(){}},focus:function(){},print:function(){}};};
  tab.app.downloadTxtSummary(); tab.app.printSummary();
  return [['the .txt',String(tab.blobs[tab.blobs.length-1])],['the print',printed]];
}
function line(tab,which){return tab.el('reply-note-'+which).textContent;}

(async function(){
  // 1. COPY ALL.
  for(const [mode,want,left] of [['manual',['r-claude','r-grok','r-perp','r-x1','r-x2'],['Slot C']],['armed',['r-x1','r-x2'],['Claude','Grok','Perplexity','Slot C']]])await group('1. Sparring, '+mode,async function(){
    var tab=await open(mode);
    expect('1. COPY ALL in Sparring, '+mode+': the boxes that are shown',took(tab,'copyAllCrew'),want);
    var said=line(tab,'copy-all');
    expect('1. COPY ALL in Sparring, '+mode+': a line names what is left out',left.filter(function(n){return said.indexOf(n)<0;}),[]);
    expect('1. COPY ALL in Sparring, '+mode+': the line is not in the copy',String(tab.copied).indexOf('Left out'),-1);
  });
  await group('1. Battle',async function(){
    var tab=await open('armed');
    expect('1. COPY ALL in Battle: the boxes that are shown, and the line',[took(tab,'copyAllBattle'),/^Left out.*Slot C/.test(line(tab,'copy-all-battle'))],[['battle-groq-x1','battle-groq-x2'],true]);
  });
  await group('1. nothing left out',async function(){
    var tab=await open('armed',['r-x1']);
    expect('1. with nothing left out there is no line',[took(tab,'copyAllCrew'),line(tab,'copy-all')],[['r-x1'],'']);
    tab.el('r-claude').value='text of r-claude.'; took(tab,'copyAllCrew'); var first=line(tab,'copy-all');
    tab.el('r-claude').value=''; took(tab,'copyAllCrew');
    expect('1. the line goes with the next copy that leaves nothing out',[/Claude/.test(first),line(tab,'copy-all')],[true,'']);
    tab=await open('armed',['r-claude']);
    expect('1. with only hidden boxes filled nothing is copied and the line says why',[took(tab,'copyAllCrew'),tab.copied,/Claude/.test(line(tab,'copy-all'))],[[],null,true]);
    tab.app.newSession(); expect('1. another project takes the line away',line(tab,'copy-all'),'');
  });

  // 2. The record.
  var HIDDEN={
    manual:BOXES.filter(function(id){return /^ollama-/.test(id)||/^battle-groq/.test(id)||id==='r-x3';}),
    armed:BOXES.filter(function(id){return /^ollama-/.test(id)||['r-claude','r-grok','r-perp','r-x3','sn-ratio','red-flag','battle-groq-x3'].indexOf(id)>=0;}),
    offline:BOXES.filter(function(id){return /^r-|^battle-groq/.test(id)||['human-notes','sn-ratio','red-flag'].indexOf(id)>=0;})
  };
  for(const mode of ['manual','armed','offline'])await group('2. '+mode,async function(){
    var tab=await open(mode); tab.app.downloadTxtSummary();
    var txt=tab.blobs[0], page=['renderSourceMaterial','renderContextBrief','renderHumanProcessing','renderSparring','renderBattle','renderFinalDraft'].map(function(f){return tab.read(f)().html||'';}).join('\n')+(tab.read('renderChampion')({status:'DRAFT'}).html||'');
    for(const [name,out] of [['the .txt',txt],['the print',page]])expect('2. '+name+', '+mode+': every filled box is in it',BOXES.filter(function(id){return out.indexOf('text of '+id+'.')<0;}),[]);
    // A box is marked when the mark stands between it and the text before it.
    function marked(out){
      return BOXES.filter(function(id){
        var at=out.indexOf('text of '+id+'.'), before=out.slice(0,at), prior=Math.max(before.lastIndexOf('text of '),0);
        return before.indexOf(MARK,prior)>=0;
      }).sort();
    }
    expect('2. the .txt, '+mode+': the boxes this mode hides are marked, and no other',marked(txt),HIDDEN[mode].slice().sort());
    expect('2. the print, '+mode+': the same boxes',marked(page),HIDDEN[mode].slice().sort());
  });

  // 3. Typing.
  await group('3. typing',async function(){
    var tab=await open('manual',[]);
    function field(value,caret){return {tagName:'TEXTAREA',value:value,selectionStart:caret===undefined?value.length:caret,selectionEnd:caret===undefined?value.length:caret,setSelectionRange:function(a){this.selectionStart=this.selectionEnd=a;},dispatchEvent:function(){}};}
    function typed(value,caret){var f=field(value,caret);tab.fire('input',{target:f});return f.value;}
    function pasted(raw){
      var f=field('',0), stopped=tab.fire('paste',{target:f,clipboardData:{getData:function(){return raw;}}}).stopped;
      return stopped?f.value:raw;
    }
    var KEEP=['Note: save 50%20off today','TODO:%20call%20the%20pier','Sale: 100%25 cotton','Key:value%2Fother','https://example.com/a%20b','plain 20%2B text','Path: C%3A%5Cfiles'];
    KEEP.forEach(function(t){expect('3. '+JSON.stringify(t)+' stays as typed and as pasted',[typed(t),pasted(t)],[t,t]);});
    var OWN='FQ:\nDoes the ferry leave at dawn? It costs 50% more, \u00fcber all \u2014 "yes".', sent=encodeURIComponent(OWN), phone=encodeURI(OWN).replace(/^FQ:/,'fq:');
    tab.app.cwText(OWN);
    expect('3. the app\'s own copy that came back encoded is put right, typed or pasted',[typed(sent),typed(phone),pasted(sent),pasted(phone)],[OWN,OWN,OWN,OWN]);
    expect('3. between other text only that stretch changes',typed('Mine: 10%20x '+phone+' and 5%25 after','Mine: 10%20x '.length+phone.length),'Mine: 10%20x '+OWN+' and 5%25 after');
    KEEP.forEach(function(t){expect('3. '+JSON.stringify(t)+' stays also after a copy',[typed(t),pasted(t)],[t,t]);});
    tab.app.cwText('Rate: 50%20off');
    expect('3. a copied text that itself holds %20 comes back as it was',[typed('Rate: 50%20off'),pasted('Rate: 50%20off')],['Rate: 50%20off','Rate: 50%20off']);
  });

  // 4. The style sheet's own rules, as text.
  await group('4. the style sheet',async function(){
    var css=html.slice(html.indexOf('<style>'),html.indexOf('</style>')).replace(/\s+/g,' ');
    function tag(id){var at=html.indexOf('id="'+id+'"');return html.slice(html.lastIndexOf('<',at),html.indexOf('>',at)+1);}
    function row(id){var at=html.indexOf('id="'+id+'"');return html.slice(html.lastIndexOf('<div class="crew-row crew-only',at),at);}
    expect('4. the rules the three modes stand on',[
      /\.ollama-only \{ display:none; \}/.test(css),/body\.ollama-mode \.crew-only \{ display:none !important; \}/.test(css),/#card-SPARRING\.groq-armed \.crew-tier1 \{ display:none !important; \}/.test(css),
      /#card-BATTLE\.groq-armed \.battle-manual-only \{ display:none !important; \}/.test(css),/body\.ollama-mode \.battle-manual-only \{ display:none !important; \}/.test(css),/#groq-slot-row-c,[^{]*#battle-groq-x3-wrap,[^{]*\{ display:none !important; \}/.test(css),
      ['r-claude','r-grok','r-perp'].every(function(id){return /crew-only crew-tier1/.test(row(id));}),/display:none/.test(tag('battle-groq-block'))],[true,true,true,true,true,true,true,true]);
  });

  // 5. The line under the export buttons says what the two files hold.
  await group('5. the export line',async function(){
    var at=html.indexOf('<div class="export-transparency">');
    expect('5. the line under the export buttons, word for word',html.slice(at,html.indexOf('</div>',at)).replace(/^<div[^>]*>/,'').trim(),
      '<strong>PRINT SUMMARY and DOWNLOAD .TXT include every filled text box in the four stages, even one you can\'t see right now.</strong> A box this mode hides is marked (not shown in this mode). Cleared text and the crew\'s memory notes are not included.');
    var KEY='fixture-key-not-real', tab=await open('armed');
    tab.store.cw_groq_key=KEY; tab.el('groq-key-input').value=KEY;
    files(tab).forEach(function(o){
      expect('5. '+o[0]+' holds the draft, and not the key',[o[1].indexOf('text of final-draft.')>=0,o[1].indexOf(KEY)>=0],[true,false]);
    });
  });

  // 6. The line that opens the Sparring part, and that what it says is true.
  var LINE='Crew responses, ratings, and discourse from the Sparring stage. Only boxes with text are shown.', OLD='Only what fired.';
  // The Sparring part of a file: its opening line, and what stands under it.
  function sparring(name,out){
    var print=name==='the print', head=print?'<h2 class="cw-section-head">\u00a7 6 \u2014 SPARRING</h2><p class="cw-section-sub">':'\n\u00a7 6 \u2014 SPARRING\n';
    var at=out.indexOf(head); if(at<0)throw new Error(name+' has no Sparring part');
    var part=out.slice(at+head.length), end=part.indexOf(print?'<div class="cw-section':'\n\u00a7 '), cut;
    if(end<0)throw new Error(name+': the Sparring part has no end');
    part=part.slice(0,end); cut=part.indexOf(print?'</p>':'\n');
    var under=part.slice(cut);
    return {line:part.slice(0,cut),under:under,cards:print?under.split('<div class="cw-resp">').length-1:under.split('\n').filter(Boolean).length/2};
  }
  await group('6. the Sparring line',async function(){
    files(await open('manual')).forEach(function(o){
      expect('6. '+o[0]+': the line that opens Sparring, word for word',sparring(o[0],o[1]).line,LINE);
      expect('6. '+o[0]+': the old line is gone',o[1].indexOf(OLD),-1);
    });
    expect('6. the old line is nowhere in the page',html.indexOf(OLD),-1);
  });
  for(const id of ['r-claude','r-grok','r-perp','r-x1','r-x2'])await group('6. pasted by hand into '+id,async function(){
    var tab=await open('manual',[]), box=tab.el(id), TEXT='The ferry leaves at dawn, pasted by hand.';
    if(!tab.fire('paste',{target:box,clipboardData:{getData:function(){return TEXT;}}}).stopped)box.value=TEXT;
    tab.fire('input',{target:box});
    files(tab).forEach(function(o){
      var part=sparring(o[0],o[1]);
      // The new line, the pasted answer, one answer in all, and no round sent.
      expect('6. '+o[0]+': "Only boxes with text are shown" holds for an answer pasted into '+id+' with no round fired',
        [part.line===LINE,part.under.indexOf(TEXT)>=0,part.cards,tab.requests.filter(function(r){return /chat/.test(r.url);}).length],[true,true,1,0]);
    });
  });

  finished=true;
  console.log('copy_what_shows_check: '+(failures.length?'FAIL ('+failures.length+')':'PASS')+' ('+htmlPath+')');
  process.exit(failures.length?1:0);
})();
