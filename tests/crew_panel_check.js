// crew_panel_check.js: the AI crew setup can be found, read to its end, and
// starts a new visitor with two models.
//
// Reads index.html as text for the markup and the stylesheet, and runs the
// REAL updateGroqSlotUI extracted from it by a brace walk (never a
// re-implementation) against a fixture page: an invented localStorage and
// invented slot rows. No key, no network, no browser.
//
// What it pins:
//   1. The rule for #groq-config-drawer.open sets overflow-y:auto and a
//      max-height in viewport units, and no rule in the file gives the open
//      panel a pixel ceiling (comments are stripped first, so a history
//      comment that names an old ceiling does not count).
//   2. The text of #groq-help-btn is "AI CREW".
//   3. Inside #groq-config-drawer there are exactly two <details> elements,
//      each closed and each with a <summary>. The console.groq.com link, the
//      key input and both slot toggles sit outside any <details>.
//   4. Nothing was deleted: five phrases of the old panel are still inside it.
//      The Sparring line of HOW IT WORKS is held word for word, and the two
//      buttons it names, ▶ A and ▶ B, stand beside Human Processing.
//   5. No string in the file tells the reader to use "?" for Groq setup.
//   6. The slot default. With nothing stored, rows a and b are enabled and
//      row c is disabled. With '0' stored for slot b, row b is disabled. The
//      #groq-toggle-b input carries checked.
//   7. On a phone the key row wraps: a rule under max-width:800px gives
//      .groq-key-row flex-wrap:wrap, so REMOVE KEY cannot run off the edge.
//   8. The panel says where a draft goes: one paragraph, outside any
//      <details>, under the key warning, word for word.
//   9. That paragraph stays true. Every fetch in the page, in the script or
//      in a button's own handler, goes to a known address: the Groq chat
//      address, the Groq model list, the Ollama of this computer, or the
//      page's own address without its query (DOWNLOAD). The page has no other
//      road out: no fetch under another name, no script fetched while it
//      runs, no beacon, no XMLHttpRequest, no socket, no event stream, no
//      worker, no form, no frame, and no script, image, media, stylesheet or
//      font from another address. Each known address is fetched as often as
//      today, the word fetch stands only where the page calls it, the two
//      addresses are set once, and a link the script fills leads to a file
//      the page made itself: every url the script sets is such a file or the
//      page's own address, the script clicks a link as often as today, fills
//      no attribute by name and writes no link of its own into the page. No
//      new part of the page's own address, no cookie, no share sheet and no
//      srcset set by the script.
//  11. The first-step line is hidden in offline mode, and so are the lines
//      that open Sparring and Battle.
//  12. A long line beside an answer shows that it scrolls: the line's
//      background holds two covers that move with the text and two edges
//      that stay, top and bottom, over a ground that is not see-through.
//  13. With the crew armed and Sparring in focus, a slot's top row takes its
//      own height, so the buttons of the slot with the shorter line stand
//      under its box and not at the bottom of the taller slot.
//  10. The phone, as the stylesheet states it. Under max-width:800px the key
//      field is 16px, the size under which an iPhone zooms the page on a tap;
//      a button, a header button and a switch are at least 24px high and
//      wide, and so are the small buttons beside a text box, which an older
//      rule held at no width. The tab bar shows that it scrolls: its
//      background holds two covers that move with the tabs and two edges
//      that stay.
//  14. SAVE KEY can be seen on a phone. The button reads SAVE KEY, calls
//      saveGroqKey(), sits inside the panel and outside any <details>, and
//      has no inline style that hides it. No style rule, at any screen width,
//      hides the button, the key field or their row: display:none,
//      visibility:hidden, opacity:0, or a zero height, width, max-height or
//      max-width. It reads every rule whose selector names groq-save-btn,
//      groq-key-input or groq-key-row, and every rule for the bare button
//      element. The rule that dims a disabled button to opacity:0.5 passes.
//      Planted copies of the stylesheet and of the panel, one for each way of
//      hiding and each selector, stay in the check, and it must refuse each.
//  15. The label over the crew's slots in Sparring, word for word. It does not
//      say AUTO-FIRE: each slot waits for its own button.
//
// What group 14 does not see: it reads the stylesheet and not a browser, so a
// button covered by something else passes, and so does a rule that hides the
// whole panel around it. So does a rule that reaches the button by another
// name (*, another class, "#some-panel button"), a rule written inside another
// rule, any way of hiding not listed above, such as a move off the screen, a
// hidden attribute, an inline style on the field or the row, and anything the
// script does while the page runs.
//
// What it does not pin: how the page looks. Nor what a browser's own voice
// does with a text read aloud, or what Groq does with what it receives.
// Group 9 pins where a request goes, never what a round carries, and a road
// built from pieces of text passes it. Sizes, colors and whether the
// last line of the open panel can be scrolled into view are measured in a
// browser, not here.
//
// Run from the repo root:   node tests/crew_panel_check.js
// Optional first argument: a path to a different index.html to measure.
// Exit 0 on pass; exit 1 on any failure.

var fs=require('fs'), path=require('path');
var htmlPath=process.argv[2]||path.join(__dirname,'..','index.html');
var html=fs.readFileSync(htmlPath,'utf8');

var failures=[], finished=false;
// A run that stops before its verdict line is a failure, never a pass.
process.on('exit',function(code){
  if(!finished&&code===0){console.log('crew_panel_check: FAIL (stopped before the verdict)');process.exitCode=1;}
});
function expect(label,got,want){
  var ok=JSON.stringify(got)===JSON.stringify(want);
  console.log((ok?'PASS ':'FAIL ')+label+': got '+JSON.stringify(got)+', want '+JSON.stringify(want));
  if(!ok)failures.push(label);
}

function braceEnd(src,open){
  var depth=0;
  for(var i=open;i<src.length;i++){
    var ch=src[i];
    if(ch==='{')depth++;
    else if(ch==='}'){depth--;if(depth===0)return i;}
  }
  throw new Error('extract: unbalanced braces');
}
function extractFn(name){
  var at=html.indexOf('function '+name+'(');
  if(at<0)throw new Error('extract: function '+name+' not found in '+htmlPath);
  var start=(html.slice(at-6,at)==='async ')?at-6:at;
  return html.slice(start,braceEnd(html,html.indexOf('{',at))+1);
}
function extractVar(name){
  var at=html.indexOf('\nvar '+name+' = ');
  if(at<0)at=html.indexOf('\nvar '+name+'=');
  if(at<0)throw new Error('extract: var '+name+' not found in '+htmlPath);
  at+=1;
  var eq=html.indexOf('=',at), i=eq+1;
  while(html[i]===' ')i++;
  if(html[i]==='{')return html.slice(at,braceEnd(html,i)+1)+';';
  return html.slice(at,html.indexOf('\n',at));
}

// ── The stylesheet: every rule, with the rules inside @media blocks. Each
//    rule carries the condition of the block it stands in ('' for none). ──
function cssRules(css,within){
  var out=[], i=0;
  within=within||'';
  while(i<css.length){
    var open=css.indexOf('{',i);
    if(open<0)break;
    var prelude=css.slice(i,open).trim(), close=braceEnd(css,open), body=css.slice(open+1,close);
    if(/^@(media|supports|layer|container)\b/.test(prelude))out=out.concat(cssRules(body,(within+' '+prelude).trim()));
    else if(prelude[0]!=='@')out.push({selectors:prelude.split(',').map(function(s){return s.trim();}),body:body,within:within});
    i=close+1;
  }
  return out;
}
function declarations(body,prop){
  return body.split(';').map(function(d){
    var c=d.indexOf(':');
    return c<0?null:{prop:d.slice(0,c).trim().toLowerCase(),value:d.slice(c+1).trim().toLowerCase()};
  }).filter(function(d){return d&&d.prop===prop;}).map(function(d){return d.value.replace(/\s*!important$/,'');});
}
var css=(html.match(/<style[^>]*>[\s\S]*?<\/style>/g)||[]).map(function(b){
  return b.replace(/^<style[^>]*>/,'').replace(/<\/style>$/,'');
}).join('\n').replace(/\/\*[\s\S]*?\*\//g,'');
var OPEN='#groq-config-drawer.open';
var rules=cssRules(css);
var openRules=rules.filter(function(r){return r.selectors.indexOf(OPEN)>=0;});
var ceilings=[], heights=[], overflowY=[];
openRules.forEach(function(r){
  ceilings=ceilings.concat(declarations(r.body,'max-height'));
  heights=heights.concat(declarations(r.body,'height'));
  overflowY=overflowY.concat(declarations(r.body,'overflow-y'));
});
var VIEWPORT=/^\d+(\.\d+)?[sld]?vh$/;
// What the phone rules (those under max-width:800px) say for one property of one selector.
function phoneValues(selector,prop){
  var out=[];
  rules.forEach(function(r){
    if(/max-width:\s*800px/.test(r.within)&&r.selectors.indexOf(selector)>=0)out=out.concat(declarations(r.body,prop));
  });
  return out;
}

// What every rule says for one property of one selector, phone rules and all.
function values(selector,prop){
  var out=[];
  rules.forEach(function(r){if(r.selectors.indexOf(selector)>=0)out=out.concat(declarations(r.body,prop));});
  return out;
}

// ── The panel: #groq-config-drawer, from its opening tag to its own </div>. ──
function panelSource(){
  var at=html.indexOf('<div id="groq-config-drawer"');
  if(at<0)throw new Error('panel: #groq-config-drawer not found in '+htmlPath);
  var re=/<div\b|<\/div>/g, depth=0, m;
  re.lastIndex=at;
  while((m=re.exec(html))){
    if(m[0]==='</div>'){depth--;if(depth===0)return html.slice(at,m.index+6);}
    else depth++;
  }
  throw new Error('panel: #groq-config-drawer is never closed');
}
var panel=panelSource();
var folds=[], dre=/<details\b[^>]*>/g, dm;
while((dm=dre.exec(panel))){
  var end=panel.indexOf('</details>',dm.index);
  folds.push({tag:dm[0],start:dm.index,end:end<0?panel.length:end+10,inner:panel.slice(dm.index+dm[0].length,end<0?panel.length:end)});
}
// 'outside', 'inside a <details>', or 'missing' for a piece of the panel.
function placeOf(needle){
  var at=panel.search(needle);
  if(at<0)return 'missing';
  return folds.some(function(f){return at>=f.start&&at<f.end;})?'inside a <details>':'outside';
}
var panelText=panel.replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ');

// ── The slot default: the real updateGroqSlotUI on a fixture page. ──
var store={}, rows={};
function row(id){
  if(!rows[id]){
    var set={};
    rows[id]={classList:{
      toggle:function(c,on){ if(on===undefined)on=!set[c]; if(on)set[c]=true; else delete set[c]; return !!on; },
      contains:function(c){return !!set[c];}
    }};
  }
  return rows[id];
}
var page={
  g:row,
  localStorage:{getItem:function(k){return Object.prototype.hasOwnProperty.call(store,k)?store[k]:null;},
                setItem:function(k,x){store[k]=String(x);},removeItem:function(k){delete store[k];}}
};
var names=Object.keys(page);
var source=['GROQ_FAMILY_A','GROQ_FAMILY_B','GROQ_SLOT_MAP'].map(extractVar)
  .concat(['updateGroqSlotUI'].map(extractFn)).join('\n');
var app=new Function(names.join(','),source+'\nreturn {update:updateGroqSlotUI,map:GROQ_SLOT_MAP};')
  .apply(null,names.map(function(n){return page[n];}));
// Each row starts in the state the function must undo, so a function that
// does nothing cannot pass: a and b start disabled, c starts enabled.
function slotStates(){
  var out={};
  ['a','b','c'].forEach(function(slot){
    var r=row(app.map[slot].rowId);
    r.classList.toggle('groq-slot-disabled',slot!=='c');
    app.update(slot);
    out[slot]=r.classList.contains('groq-slot-disabled')?'disabled':'enabled';
  });
  return out;
}

// 1. The open panel scrolls and has no pixel ceiling.
expect('1. a rule for #groq-config-drawer.open exists',openRules.length>0,true);
expect('1. the open panel sets overflow-y:auto',overflowY.indexOf('auto')>=0,true);
expect('1. the open panel has a max-height',ceilings.length>0,true);
expect('1. every max-height of the open panel is in viewport units',
  ceilings.filter(function(x){return !VIEWPORT.test(x);}),[]);
expect('1. no rule gives the open panel a pixel ceiling',
  ceilings.concat(heights).filter(function(x){return /px/.test(x);}),[]);
expect('1. the panel tag carries no inline ceiling',
  /max-height|[^-]height/.test((html.match(/<div id="groq-config-drawer"[^>]*>/)||[''])[0]),false);

// 2. The button says what it opens.
var btn=html.match(/<button\b[^>]*\bid="groq-help-btn"[^>]*>([\s\S]*?)<\/button>/);
expect('2. the text of #groq-help-btn',btn?btn[1].replace(/<[^>]*>/g,'').trim():null,'AI CREW');

// 3. The detail is folded; the setup itself is not.
expect('3. <details> elements inside the panel',folds.length,2);
expect('3. each <details> has a <summary>',
  folds.map(function(f){return /^\s*<summary\b[^>]*>[\s\S]*?<\/summary>/.test(f.inner);}),[true,true]);
expect('3. each <details> is closed',
  folds.map(function(f){return /\sopen\b/.test(f.tag);}),[false,false]);
expect('3. the console.groq.com link',placeOf(/<a\b[^>]*href="https:\/\/console\.groq\.com\/?"/),'outside');
expect('3. the key input',placeOf(/id="groq-key-input"/),'outside');
expect('3. the Slot A toggle',placeOf(/id="groq-toggle-a"/),'outside');
expect('3. the Slot B toggle',placeOf(/id="groq-toggle-b"/),'outside');

// 4. Nothing was deleted.
['One key covers both slots','Per-slot memory','The roster is read live','413','Never share your API key'].forEach(function(p){
  expect('4. the panel still says "'+p+'"',panelText.indexOf(p)>=0,true);
});

// The Sparring line names two buttons, and both are on the page.
var sparringLine=(/<div\b[^>]*>⚔️ (<strong\b[^>]*>Sparring:<\/strong>[\s\S]*?)<\/div>/.exec(panel)||['',''])[1];
expect('4. the Sparring line, word for word',sparringLine,
  '<strong style="color:#ffffff;">Sparring:</strong> Groq Crew automatically reads your Source Material and Context Brief. Fire individual slots, or write a prompt in Human Processing and press <em style="color:#ffffff;">▶ A</em> or <em style="color:#ffffff;">▶ B</em> beside it for a custom round.');
var hpAt=html.indexOf('<textarea id="human-notes"'), hpRow=hpAt<0?'':html.slice(hpAt,html.indexOf('</div>',hpAt));
expect('4. the buttons beside Human Processing that read ▶ A and ▶ B, and what each calls',
  (hpRow.match(/<button\b[^>]*>▶ [AB]<\/button>/g)||[]).map(function(b){return [(/>(▶ [AB])</.exec(b)||[])[1],(/onclick="([^"]*)"/.exec(b)||[])[1]];}),
  [['▶ A',"fireGroqCustomPrompt('a')"],['▶ B',"fireGroqCustomPrompt('b')"]]);

// 5. Nothing points the reader at a "?".
expect('5. occurrences of "click ?" in the file',html.split('click ?').length-1,0);
expect('5. occurrences of "Groq ?" in the file',html.split('Groq ?').length-1,0);

// 6. A new visitor has two models; a stored switch still wins.
store={};
expect('6. nothing stored',slotStates(),{a:'enabled',b:'enabled',c:'disabled'});
store={}; store[app.map.b.enabledKey]='0';
expect('6. \'0\' stored for slot b',slotStates(),{a:'enabled',b:'disabled',c:'disabled'});
var toggleB=html.match(/<input\b[^>]*\bid="groq-toggle-b"[^>]*>/);
expect('6. the #groq-toggle-b input carries checked',toggleB?/\schecked\b/.test(toggleB[0]):null,true);

// 7. The key row wraps on a phone.
expect('7. under max-width:800px, flex-wrap of .groq-key-row',phoneValues('.groq-key-row','flex-wrap'),['wrap']);

// 8. The panel says where a draft goes.
var WHERE='Where your draft goes: a crew round can send Groq your draft, your brief and your question together, under your own key. '+
  'With SESSION MEMORY on, a follow-up round also sends the crew\'s short notes from earlier rounds. '+
  'With OFFLINE AI on, no round goes to Groq. '+
  'Read aloud uses your browser\'s voice, and some voices send the text to their maker. '+
  'Learning Producers receives none of it.';
expect('8. the panel says where a draft goes, word for word',panelText.indexOf(WHERE)>=0,true);
expect('8. that paragraph',placeOf(/class="groq-where-note"/),'outside');
expect('8. it stands under the key warning and above the key row',
  [panel.indexOf('class="groq-key-warning"')<panel.indexOf('class="groq-where-note"'),panel.indexOf('class="groq-where-note"')<panel.indexOf('class="groq-key-row"')],[true,true]);

// 9. The paragraph stays true: every road out of the page is a known one.
var script=html.slice(html.indexOf('<script>')+8,html.lastIndexOf('</script>'));
var targets=[], fre=/\bfetch\s*\(\s*([^,)]+)/g, fm;
while((fm=fre.exec(html)))targets.push(fm[1].trim());
var KNOWN=['`${OLLAMA_BASE}/api/tags`','`${OLLAMA_BASE}/api/chat`','GROQ_CATALOG_URL',"'https://api.groq.com/openai/v1/chat/completions'",'url'];
expect('9. the page fetches',targets.length>0,true);
expect('9. fetch targets that are not known ones',targets.filter(function(t){return KNOWN.indexOf(t)<0;}),[]);
expect('9. the Ollama address is this computer',(/\nconst OLLAMA_BASE=[^\n]*/.exec(script)||[''])[0].trim(),"const OLLAMA_BASE='http://localhost:11434';");
expect('9. the model list is Groq\'s',(/\nvar GROQ_CATALOG_URL\s*=[^\n]*/.exec(script)||[''])[0].trim().replace(/\s*=\s*/,'='),"var GROQ_CATALOG_URL='https://api.groq.com/openai/v1/models';");
var download=extractFn('downloadApp');
expect('9. the one fetch(url) is DOWNLOAD, and its address is the page\'s own without its query',
  [targets.filter(function(t){return t==='url';}).length,download.indexOf("const url=window.location.href.split('?')[0].split('#')[0];")>=0,/\bfetch\(url\)/.test(download)],[1,true,true]);
var ROADS=[['a script fetched while it runs',/\bimport\s*\(/],['fetch under another name',/[=(,:]\s*(?:(?:window|self|globalThis)\.)?fetch\s*[;,)]|\[\s*['"]fetch/],
  ['a beacon',/sendBeacon/],['XMLHttpRequest',/XMLHttpRequest/],['a socket',/WebSocket|RTCPeerConnection|RTCDataChannel/],['an event stream',/EventSource/],
  ['a worker',/importScripts|new\s+(Shared)?Worker|serviceWorker/],['a form',/<form\b|\.submit\s*\(|\bformaction=/i],['a frame',/<i?frame\b|<object\b|<embed\b/i],
  ['a script from an address',/<script\b[^>]*\bsrc\s*=/i],['an image or media element',/<(img|picture|video|audio|source|track)\b/i],['a src set by the script',/\.src\s*=|setAttribute\(\s*['"]src['"]/],
  ['a link element that is not the page\'s own icon',/<link\b(?![^>]*\bhref="data:)/i],['an imported stylesheet',/@import/i],['a style that names an address',/url\(\s*['"]?(https?:)?\/\//i],
  ['a window opened on an address',/window\.open\(\s*(?!''\s*,)/],['a move to another address',/location\.(assign|replace)\s*\(|location(\.href)?\s*=[^=]/]];
expect('9. other roads out of the page',ROADS.filter(function(r){return r[1].test(html);}).map(function(r){return r[0];}),[]);
// The known calls are the only ones. Each known address is fetched as often as
// today, the word fetch stands in the code only where the page calls it, the
// two addresses are set once, and a link the script fills leads to a file the
// page made itself.
expect('9. each known address is fetched as often as before',targets.slice().sort(),
  ['GROQ_CATALOG_URL',"'https://api.groq.com/openai/v1/chat/completions'","'https://api.groq.com/openai/v1/chat/completions'","'https://api.groq.com/openai/v1/chat/completions'",'`${OLLAMA_BASE}/api/chat`','`${OLLAMA_BASE}/api/tags`','url'].sort());
expect('9. the word fetch outside a call and outside a comment line',
  (html.split('\n').filter(function(l){return !/^\s*\/\//.test(l);}).join('\n').match(/\bfetch\b(?!\s*\()/g)||[]).length,0);
expect('9. the Groq list address and the Ollama address are each set once',
  [(html.match(/\bGROQ_CATALOG_URL\s*=[^=]/g)||[]).length,(html.match(/\bOLLAMA_BASE\s*=[^=]/g)||[]).length],[1,1]);
var hrefs=[], hre=/\.href\s*=\s*([^;\n]+)/g, hm;
while((hm=hre.exec(script)))hrefs.push(hm[1].trim());
expect('9. a link the script fills leads to a file the page made',hrefs.filter(function(h){return h!=='url'&&h!=='blobUrl';}),[]);
var MORE=[['a window opened without the word window',/(^|[^.\w])open\s*\(/],['a transport',/WebTransport/],['a request object',/\bnew\s+Request\b/],['a link that pings',/\bping\s*=/i]];
expect('9. more roads out of the page',MORE.filter(function(r){return r[1].test(html);}).map(function(r){return r[0];}),[]);
// A link's address: a name is no proof. Every url or blobUrl the script sets is a file the page made
// (URL.createObjectURL) or DOWNLOAD's own address, as often as today.
// Red on: a variable named url or blobUrl that holds a mail or web address; DOWNLOAD's address given the draft.
var urlSets=(script.match(/\b(?:blobUrl|url)\s*=[^=][^;,\n]*/g)||[]).map(function(s){return s.replace(/\s+/g,'');}).sort();
expect('9. every url the script sets is a file the page made, or the page\'s own address',urlSets,
  ['blobUrl=URL.createObjectURL(blob)','url=URL.createObjectURL(blob)','url=URL.createObjectURL(blob)',"url=window.location.href.split('?')[0].split('#')[0]"].sort());
// The script clicks a link for the person three times, each a file it made: the session file, DOWNLOAD, the text file.
// Red on: any new link the script fills and clicks, however it was filled.
expect('9. the script clicks a link as often as before',(script.match(/\.click\s*\(\s*\)/g)||[]).length,3);
// The page fills no attribute by name. gmail.html in this repository fills its links with setAttribute("href", ...).
// Red on: a link filled with setAttribute('href', ...), single or double quotes.
expect('9. attributes filled by name',(html.match(/\bsetAttribute\s*\(/g)||[]).length,0);
// The script writes no link of its own into the page: no <a in its text, and href= only in the three known lines.
// Red on: a link in markup the script writes, with the draft in its address.
expect('9. links the script writes into the page',[(script.match(/<a[\s>]/g)||[]).length,(script.match(/\bhref\s*=/g)||[]).length],[0,3]);
// Four more refused forms. The first two reach the page's own host, which stands under Learning Producers' name.
var LAST=[['the page\'s own address given a new part',/location\.(search|hash|pathname|host|hostname|port|protocol)\s*=[^=]/],['a cookie',/document\.cookie/],
  ['the share sheet',/navigator\.(share|canShare)/],['a srcset set by the script',/\.srcset\s*=|['"]srcset['"]/]];
expect('9. last roads out of the page',LAST.filter(function(r){return r[1].test(html);}).map(function(r){return r[0];}),[]);

// 10. The phone.
expect('10. under max-width:800px, font-size of .groq-key-input',phoneValues('.groq-key-input','font-size'),['16px']);
['button','.hbtn','.groq-toggle'].forEach(function(sel){
  expect('10. under max-width:800px, min-height and min-width of '+sel,[phoneValues(sel,'min-height'),phoneValues(sel,'min-width')],[['24px'],['24px']]);
});
expect('10. under max-width:800px, min-width of a small button beside a text box',phoneValues('.stage-card .fa > .btn-icon','min-width'),['24px']);
var barLayers=values('#tab-nav','background').filter(function(b){return /gradient/.test(b);}).join(',').split(/,\s*(?=linear-gradient)/);
expect('10. the tab bar: covers that move with the tabs, and edges that stay',
  [barLayers.filter(function(l){return /\blocal\b/.test(l);}).length,barLayers.filter(function(l){return /\bscroll\b/.test(l);}).length],[2,2]);

// 11. The first step is the crew's: offline mode hides it.
expect('11. in offline mode, display of the first-step line',values('body.ollama-mode #first-step','display'),['none']);
expect('11. and of the lines that open Sparring and Battle',values('body.ollama-mode .crew-step','display'),['none']);

// 12. A long line beside an answer shows that it scrolls.
var noteLayers=values('.reply-note','background').filter(function(b){return /gradient/.test(b);}).join(',').split(/,\s*(?=linear-gradient)/);
expect('12. the line beside an answer: covers that move with the text, and edges that stay',
  [noteLayers.filter(function(l){return /\blocal\b/.test(l);}).length,noteLayers.filter(function(l){return /\bscroll\b/.test(l);}).length],[2,2]);
expect('12. top and bottom, two of each',[noteLayers.filter(function(l){return /\)\s*top\//.test(l);}).length,noteLayers.filter(function(l){return /\)\s*bottom\//.test(l);}).length],[2,2]);
expect('12. the last layer is a ground with no see-through part',/,\s*#[0-9a-f]{6}$/.test(values('.reply-note','background').join('')),true);

// 13. The armed, focused Sparring row takes its own height.
expect('13. flex of a slot\'s top row, armed and in focus',
  values('#grid.focus-mode #card-SPARRING.focused.groq-armed .extra-crew-body.open .crew-row .crew-row-top','flex'),['0 0 auto']);

// 14. SAVE KEY can be seen on a phone.
// The ways of hiding that one block of declarations holds, each as 'property:value'.
function hidings(body){
  var out=[];
  [['display',function(x){return x==='none';}],['visibility',function(x){return x==='hidden';}],['opacity',function(x){return parseFloat(x)<=0;}]]
    .concat(['height','width','max-height','max-width'].map(function(p){return [p,function(x){return parseFloat(x)===0;}];}))
    .forEach(function(way){
      declarations(body,way[0]).forEach(function(d){
        var value=d.split('!')[0].trim();
        if(way[1](value))out.push(way[0]+':'+value);
      });
    });
  return out;
}
// The rules group 14 reads: those that name the button, the field or the row, and those for the bare button element.
var KEY_NAMES=/groq-(save-btn|key-input|key-row)(?![\w-])/, BARE_BUTTON=/^button(?![\w-])[^\s>+~.#]*$/i;
function keyRules(sheet){
  return cssRules(sheet).filter(function(r){
    return r.selectors.some(function(s){return KEY_NAMES.test(s)||BARE_BUTTON.test(s);});
  });
}
function hidingRules(sheet){
  var out=[];
  keyRules(sheet).forEach(function(r){
    hidings(r.body).forEach(function(h){out.push((r.within+' '+r.selectors.join(',')+' '+h).trim());});
  });
  return out;
}
// The button as a piece of markup holds it: its text, what it calls, where it sits, and what its inline style hides.
function saveKeyButton(source){
  var m=/<button\b[^>]*\bid="groq-save-btn"[^>]*>([\s\S]*?)<\/button>/.exec(source);
  if(!m)return 'missing';
  var before=source.slice(0,m.index), tag=m[0].slice(0,m[0].indexOf('>')+1);
  var count=function(re){return (before.match(re)||[]).length;};
  var style=/\sstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag);
  return {text:m[1].trim(),calls:(/\sonclick="([^"]*)"/.exec(tag)||[])[1],
    place:before.lastIndexOf('<!--')>before.lastIndexOf('-->')?'inside a comment':
      count(/<details\b/g)>count(/<\/details>/g)?'inside a <details>':'outside',
    hiddenBy:style?hidings(style[1]||style[2]||''):[]};
}
var SAVE_KEY={text:'SAVE KEY',calls:'saveGroqKey()',place:'outside',hiddenBy:[]};
expect('14. the SAVE KEY button inside the panel',saveKeyButton(panel),SAVE_KEY);
expect('14. rules that hide the button, the key field or their row',hidingRules(css),[]);
expect('14. the rule that dims a disabled button is read, and passes',
  keyRules(css).filter(function(r){return r.selectors.indexOf('.groq-save-btn:disabled')>=0;}).map(function(r){return [declarations(r.body,'opacity'),hidings(r.body)];}),
  [[['0.5'],[]]]);

// Planted faults: the page's own stylesheet with one rule added. The check must name that rule and no other.
[['@media(max-width:430px){.groq-save-btn{display:none}}','@media(max-width:430px) .groq-save-btn display:none'],
 // each other way of hiding
 ['@media(max-width:430px){.groq-save-btn{visibility:hidden}}','@media(max-width:430px) .groq-save-btn visibility:hidden'],
 ['@media(max-width:430px){.groq-save-btn{opacity:0}}','@media(max-width:430px) .groq-save-btn opacity:0'],
 ['@media(max-width:430px){.groq-save-btn{height:0}}','@media(max-width:430px) .groq-save-btn height:0'],
 ['@media(max-width:430px){.groq-save-btn{width:0px}}','@media(max-width:430px) .groq-save-btn width:0px'],
 ['@media(max-width:430px){.groq-save-btn{max-height:0 !important}}','@media(max-width:430px) .groq-save-btn max-height:0'],
 ['@media(max-width:430px){.groq-save-btn{max-width:0}}','@media(max-width:430px) .groq-save-btn max-width:0'],
 // each other selector, by class and by id, and one rule at every width
 ['#groq-save-btn{display:none}','#groq-save-btn display:none'],
 ['@media(max-width:430px){.groq-key-input{display:none}}','@media(max-width:430px) .groq-key-input display:none'],
 ['@media(max-width:430px){#groq-key-input{display:none}}','@media(max-width:430px) #groq-key-input display:none'],
 ['@media(max-width:430px){.groq-key-row{display:none}}','@media(max-width:430px) .groq-key-row display:none'],
 ['@media(max-width:430px){button{display:none}}','@media(max-width:430px) button display:none']
].forEach(function(plant){
  expect('14. refused, planted in the stylesheet: '+plant[0],hidingRules(css+'\n'+plant[0]),[plant[1]]);
});

// Planted faults in the panel: the button moved into its first <details>, and the button with a hiding inline style.
var saveTag=(/<button\b[^>]*\bid="groq-save-btn"[^>]*>[\s\S]*?<\/button>/.exec(panel)||[''])[0];
var folded=panel.split(saveTag).join('').replace('</details>',function(end){return saveTag+end;});
expect('14. refused, planted in the panel: the button inside a <details>',saveKeyButton(folded).place,'inside a <details>');
var styled=panel.replace('id="groq-save-btn"','id="groq-save-btn" style="display:none"');
expect('14. refused, planted in the panel: the button with style="display:none"',saveKeyButton(styled).hiddenBy,['display:none']);

// 15. The label over the crew's slots.
expect('15. the label over the slots, word for word',html.match(/<div class="groq-crew-label[^"]*">[\s\S]*?<\/div>/g),['<div class="groq-crew-label crew-only">GROQ CREW <span>· FREE TIER</span></div>']);
expect('15. AUTO-FIRE in the file',html.split('AUTO-FIRE').length-1,0);

finished=true;
if(failures.length){
  console.log('crew_panel_check: FAIL ('+failures.length+' failure(s)) ('+htmlPath+')');
  process.exit(1);
}
console.log('crew_panel_check: PASS ('+htmlPath+')');
