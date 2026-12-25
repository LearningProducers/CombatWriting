// rating_check.js: a rating is the reader's own, from the first line of the
// reply in the form the prompt asks for.
//
// Runs the REAL <script> of index.html, whole and unedited, on the stand-in
// page of tests/page_lift.js (lift.whole). No key, no network, no browser.
// Every reply is invented.
//
// What it pins:
//   1. The card, the .txt and the crew note take a rating only from the first
//      line: Rating: X/10, X a whole number from 1 to 10 and never 7. Any
//      other number is prose.
//   2. No line of a reply is cut from the card or the .txt, but for a line
//      that holds only the rating, which the card shows in its place.
//   3. The app's own notices above a reply are not its first line.
//   4. The S/N rating of a crew note follows the same rule.
//
// Run from the repo root:   node tests/rating_check.js
// Optional first argument: a path to a different index.html to measure.
// Exit 0 on pass; exit 1 on any failure.

var fs=require('fs'), path=require('path');
var lift=require('./page_lift');
var htmlPath=process.argv[2]||path.join(__dirname,'..','index.html');
var html=fs.readFileSync(htmlPath,'utf8');

var failures=[], finished=false;
process.on('exit',function(code){
  if(!finished&&code===0){console.log('rating_check: FAIL (stopped before the verdict)');process.exitCode=1;}
});
function expect(label,got,want){
  var ok=JSON.stringify(got)===JSON.stringify(want);
  console.log((ok?'PASS ':'FAIL ')+label+': got '+JSON.stringify(got)+(ok?'':', want '+JSON.stringify(want)));
  if(!ok)failures.push(label);
}
var tab=lift.whole(html,{},['downloadTxtSummary']);
var card=tab.read('renderResponseCard'), noted=tab.read('groqNoteRating');
function plain(t){return t.replace(/&quot;/g,'"').replace(/&gt;/g,'>').replace(/&lt;/g,'<').replace(/&amp;/g,'&');}
// What the three places make of a reply: the rating each shows, and the card's text.
function read(reply){
  var shown=card('Reader','',reply), chip=/RATING (\S+)\/10</.exec(shown), body=plain(/<pre[^>]*>([\s\S]*)<\/pre>/.exec(shown)[1]);
  tab.el('r-claude').value=reply; tab.blobs.length=0; tab.app.downloadTxtSummary();
  var txt=tab.blobs[0], head=/\nCLAUDE(?:  \[RATING (\S+)\/10\])?\n([\s\S]*?)\n\n\n§/.exec(txt);
  return {ratings:[chip?chip[1]:null,head&&head[1]||null,(noted('sparring-sm',reply)||'').replace('/10','')||null],body:body,txt:head?head[2].trim():null};
}
var PROSE=[
  ['a rating the reply quotes','Your last reader wrote "Rating: 9/10" and was kind.\nThe draft is weak.'],
  ['a quoted rating on the first line','"Rating: 9/10" is what your last reader gave.\nI disagree.'],
  ['a rating in a quoted line','> Rating: 9/10\n\nThat was your last reader.'],
  ['a rating further down','The draft is weak.\n\nRating: 4/10'],
  ['a seven','Rating: 7/10\nThe draft is fair.'],
  ['an eleven','Rating: 11/10\nThe draft is loud.'],
  ['a zero','Rating: 0/10\nThe draft is empty.'],
  ['a half','Rating: 8.5/10\nThe draft is near.'],
  ['a half of a low number','Rating: 3.5/10\nThe draft is weak.'],
  ['a minus','Rating: -3/10\nThe draft is weak.'],
  ['a score out of 100','Rating: 4/100\nThe draft is weak.'],
  ['3/10 in prose','Only 3/10 of your readers will finish this.\nCut it.'],
  ['a bare number on the first line','3/10 of your readers will finish this.'],
  ['a rating that is refused','Rating: 4/10 would be too kind.\nThe draft is weak.'],
  ['a rating someone else gave','Rating: 4/10, said your last reader.\nI disagree.'],
  ['a range','Rating: 4/10-6/10\nThe draft is uneven.'],
  ['a rating with no number','Rating: X/10\nThe draft is weak.'],
  ['no rating at all','The draft is weak.\nCut the second line.']
];
PROSE.forEach(function(p){
  var r=read(p[1]);
  expect('1. '+p[0]+' is no rating',r.ratings,[null,null,null]);
  expect('2. '+p[0]+': the card and the .txt hold every line',[r.body,r.txt],[p[1],p[1]]);
});
[['a true first line','Rating: 4/10\n\nThe draft is weak.\nA quoted "Rating: 9/10" below.','4','The draft is weak.\nA quoted "Rating: 9/10" below.'],
 ['a ten','Rating: 10/10\nNothing to cut.','10','Nothing to cut.'],
 ['a one','RATING: 1/10\nStart again.','1','Start again.'],
 ['a first line in bold','**Rating: 4/10**\n\nThe draft is weak.','4','The draft is weak.'],
 ['a first line with the word in bold','**Rating:** 4/10\n\nThe draft is weak.','4','The draft is weak.'],
 ['a first line with a stop','Rating: 4/10.\nThe draft is weak.','4','The draft is weak.'],
 ['a blank line above it','\n\nRating: 4/10\nThe draft is weak.','4','The draft is weak.'],
 ['a first line that goes on','Rating: 4/10. The draft is weak.\nCut line two.','4','Rating: 4/10. The draft is weak.\nCut line two.'],
 ['a first line that goes on after a dash','Rating: 4/10 — the draft is weak.\nCut line two.','4','Rating: 4/10 — the draft is weak.\nCut line two.'],
 ['a first line that goes on in brackets','Rating: 4/10 (a weak opening)\nCut line two.','4','Rating: 4/10 (a weak opening)\nCut line two.'],
 ['a first line that keeps the brackets of the prompt','Rating: [4]/10\nThe draft is weak.','4','The draft is weak.'],
 ['a rating and nothing else','Rating: 4/10','4','Rating: 4/10']
].forEach(function(p){
  var r=read(p[1]);
  expect('1. '+p[0]+' is the rating',r.ratings,[p[2],p[2],p[2]]);
  expect('2. '+p[0]+': only a line that holds nothing else leaves the text',[r.body,r.txt],[p[3],p[3]]);
});
var CUT='\u26a0 Source Material + Context Brief truncated to fit Slot A (Invented) token limit. Partial context analyzed.\n\n';
var MOVED='Slot A moved: INVENTED ONE left Groq\'s catalog; now firing Invented Two.\n\n';
[['the notice of a cut text',CUT],['the notice of a new model',MOVED],['both notices',MOVED+CUT]].forEach(function(n){
  var r=read(n[1]+'Rating: 4/10\nThe draft is weak.'), none=read(n[1]+'The draft is weak.\nRating: 4/10');
  expect('3. '+n[0]+' above a rating: the rating is taken and the notice stays',[r.ratings.slice(0,2),r.body],[['4','4'],n[1]+'The draft is weak.']);
  expect('3. '+n[0]+' above prose: no rating',[none.ratings.slice(0,2),none.body],[[null,null],n[1]+'The draft is weak.\nRating: 4/10']);
});
[['S/N RATIO: 62%\nMostly signal.','62%'],['**S/N RATIO: 62%**\nMostly signal.','62%'],['S/N RATIO: 100%','100%'],['S/N RATIO: 162%\nx',null],['S/N RATIO: 62.5%\nx',null],
 ['Your last reader wrote S/N RATIO: 90%.\nI disagree.',null],['Mostly signal.\nS/N RATIO: 62%',null]].forEach(function(p){
  expect('4. the S/N rating of '+JSON.stringify(p[0]),noted('battle-snratio',p[0]),p[1]);
});
finished=true;
console.log('rating_check: '+(failures.length?'FAIL ('+failures.length+')':'PASS')+' ('+htmlPath+')');
process.exit(failures.length?1:0);
