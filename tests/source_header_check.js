// source_header_check.js: the top of the source says what is true.
//
// Reads index.html and gmail.html as text. No key, no network, no browser.
//
// What it pins:
//   1. The file map at the top of index.html names its sections and carries
//      no line range. A line range is hand-kept and moves on every change.
//   2. The map is still a map: the sections it names that have a mark in the
//      file stand in the file in the order the map gives them.
//   3. Neither page points at a file that is not in this repository: every
//      .md file a page names stands at the top of this repository, and
//      neither names the private repository.
//   4. Slot C stays in the slot map while its boxes are among the page's
//      saved fields: a project saved long ago may hold text there, and the
//      print and the .txt show it.
//
// What it does not pin: that the map names every section, or what a comment
// says beyond the above.
//
// Run from the repo root:   node tests/source_header_check.js
// Optional first argument: a path to a different index.html to measure.
// Exit 0 on pass; exit 1 on any failure.

var fs=require('fs'), path=require('path');
var lift=require('./page_lift');
var htmlPath=process.argv[2]||path.join(__dirname,'..','index.html');
var html=fs.readFileSync(htmlPath,'utf8');
var mail=fs.readFileSync(path.join(__dirname,'..','gmail.html'),'utf8');

var failures=[], finished=false;
process.on('exit',function(code){
  if(!finished&&code===0){console.log('source_header_check: FAIL (stopped before the verdict)');process.exitCode=1;}
});
function expect(label,got,want){
  var ok=JSON.stringify(got)===JSON.stringify(want);
  console.log((ok?'PASS ':'FAIL ')+label+': got '+JSON.stringify(got)+(ok?'':', want '+JSON.stringify(want)));
  if(!ok)failures.push(label);
}

// The map: the comment that opens with the box and holds FILE MAP.
var mapAt=html.indexOf('COMBAT WRITING — FILE MAP'), mapEnd=html.indexOf('-->',mapAt);
var map=mapAt<0?'':html.slice(mapAt,mapEnd);
var rest=html.slice(mapEnd);

// 1. Section names, and no line range.
expect('1. the file map is in the page',mapAt>=0&&mapEnd>mapAt,true);
expect('1. its four parts',['── HEAD ','── CSS ','── HTML BODY ','── JS '].map(function(p){return map.indexOf(p)>=0;}),[true,true,true,true]);
expect('1. line ranges in the map',(map.match(/\bL\s*\d+\s*[–-]\s*\d+/g)||[]).length,0);
expect('1. the map does not say that its numbers drift or were recomputed',/drift|recomputed/i.test(map),false);

// 2. The map's order is the file's order.
var MARKS=[['OLLAMA SETUP DRAWER','<!-- OLLAMA SETUP DRAWER -->'],['GROQ CONFIG DRAWER','<!-- GROQ CONFIG DRAWER -->'],['STRATEGY card','<div class="stage-card" id="card-STRATEGY">'],
  ['SPARRING card','<div class="stage-card" id="card-SPARRING">'],['BATTLE card','<div class="stage-card" id="card-BATTLE">'],['CHAMPION card','<div class="stage-card" id="card-CHAMPION">'],
  ['APP_VERSION',"\nconst APP_VERSION="],['buildOllamaSystemPrompt','\nfunction buildOllamaSystemPrompt('],['exportAll','\nfunction exportAll('],['downloadApp','\nasync function downloadApp('],
  ['printSummary','\nfunction printSummary('],['INIT','\n//  INIT\n'],['getMaxTokens','\nfunction getMaxTokens('],['fireGroq','\nasync function fireGroq('],['initGroq','\nfunction initGroq(']];
var inMap=MARKS.map(function(m){return map.indexOf(m[0]);}), inFile=MARKS.map(function(m){return rest.indexOf(m[1]);});
expect('2. each of these sections is named in the map',MARKS.filter(function(m,i){return inMap[i]<0;}).map(function(m){return m[0];}),[]);
expect('2. and each has its mark in the file',MARKS.filter(function(m,i){return inFile[i]<0;}).map(function(m){return m[0];}),[]);
function rising(list){return list.every(function(x,i){return i===0||x>list[i-1];});}
expect('2. the map names them in the order they stand in the file',[rising(inMap),rising(inFile)],[true,true]);

// 3. No pointer to a file that is not here.
var here=fs.readdirSync(path.join(__dirname,'..'));
[['index.html',html],['gmail.html',mail]].forEach(function(page){
  var named=(page[1].match(/[\w.\/-]*\w\.md\b/g)||[]).filter(function(f,i,all){return all.indexOf(f)===i;});
  expect('3. '+page[0]+' names a notes file that is not in this repository',named.filter(function(f){return here.indexOf(f)<0;}),[]);
  expect('3. '+page[0]+' names the private repository',/lpi-ops/i.test(page[1]),false);
});

// 4. Slot C stays while its boxes are saved fields.
var from=lift.from(html);
var slots=lift.run({},from.variable('GROQ_FAMILY_A')+'\n'+from.variable('GROQ_FAMILY_B')+'\n'+from.variable('GROQ_SLOT_MAP')+'\n'+from.variable('GROQ_BATTLE_SLOT_MAP')+'\nreturn {sparring:GROQ_SLOT_MAP,battle:GROQ_BATTLE_SLOT_MAP};');
var fieldsAt=html.indexOf('\nconst FIELDS=['), fields=fieldsAt<0?'':html.slice(fieldsAt,html.indexOf('];',fieldsAt));
var boxes=[slots.sparring.c&&slots.sparring.c.outputField,slots.sparring.c&&slots.sparring.c.labelField,slots.battle.c&&slots.battle.c.outputField];
expect('4. slot C is in the slot map, with its boxes',boxes,['r-x3','label-x3','battle-groq-x3']);
expect('4. and each of its boxes is a saved field',boxes.map(function(id){return fields.indexOf("'"+id+"'")>=0;}),[true,true,true]);
expect('4. the map says why slot C stays',/\/\/[^\n]*slot C stays[^\n]*\n(?:\s*\/\/[^\n]*\n)*\s*c:\s*\{/i.test(from.variable('GROQ_SLOT_MAP')),true);

finished=true;
console.log('source_header_check: '+(failures.length?'FAIL ('+failures.length+')':'PASS')+' ('+htmlPath+')');
process.exit(failures.length?1:0);
