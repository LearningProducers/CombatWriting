// verdict_check.js: the offline Red Flag round shows a verdict only when the
// model gave one.
//
// Runs the REAL <script> of index.html, whole and unedited, on the stand-in
// page of tests/page_lift.js (lift.whole), and fires the round the way the
// page does. The offline model is invented. No network, no browser.
//
// What it pins:
//   1. An answer with no verdict in the form the prompt asks for reads
//      VERDICT UNAVAILABLE. READ THE ANSWER. with the whole answer below it.
//      A clean verdict under another line is none: that line may be the
//      objection.
//   2. A clean verdict and a count in that form show as they are.
//   3. The S/N round shows its answer as the model gave it.
//
// Run from the repo root:   node tests/verdict_check.js
// Optional first argument: a path to a different index.html to measure.
// Exit 0 on pass; exit 1 on any failure.

var fs=require('fs'), path=require('path');
var lift=require('./page_lift');
var htmlPath=process.argv[2]||path.join(__dirname,'..','index.html');
var html=fs.readFileSync(htmlPath,'utf8');

var failures=[], finished=false;
process.on('exit',function(code){
  if(!finished&&code===0){console.log('verdict_check: FAIL (stopped before the verdict)');process.exitCode=1;}
});
function expect(label,got,want){
  var ok=JSON.stringify(got)===JSON.stringify(want);
  console.log((ok?'PASS ':'FAIL ')+label+': got '+JSON.stringify(got)+(ok?'':', want '+JSON.stringify(want)));
  if(!ok)failures.push(label);
}
async function round(field,answer){
  var tab=lift.whole(html,{},['fireBattle']);
  tab.requests.forEach(function(r){r.fail(new TypeError('fixture: no Ollama'));}); await tab.settle(); tab.requests.length=0;
  tab.el('final-draft').value='Invented final draft.';
  tab.app.fireBattle(field); await tab.settle();
  tab.requests[0].answer(200,{message:{content:answer}}); await tab.settle();
  return tab.el('ollama-resp-'+field).value||'BESIDE THE BOX: '+tab.el('reply-note-ollama-resp-'+field).textContent;
}
var UNAVAILABLE='VERDICT UNAVAILABLE. READ THE ANSWER.';
var NONE=[
  ['prose that names a contradiction','Line two says the ferry leaves at dawn and line nine says noon. These contradict each other.'],
  ['prose that says it contains no evidence for a claim','The draft contains no evidence for the sailing time, which contradicts the notice.'],
  ['prose with "no real" in it','There is no real source for the 40% figure. It is false.'],
  ['a warning with no number','RED FLAGS FOUND\n\nThe date in line 3 is wrong.'],
  ['a count that is a word','RED FLAGS FOUND: two\n\nThe date in line 3 is wrong.'],
  ['a count left as X','RED FLAGS FOUND: X\n\nThe date in line 3 is wrong.'],
  ['an echo of the instructions','NO RED FLAGS or RED FLAGS FOUND: X'],
  ['an echo with an answer below it','NO RED FLAGS or RED FLAGS FOUND: X\n\nThe date in line 3 contradicts line 9.'],
  ['an echo over three lines','NO RED FLAGS\nor\nRED FLAGS FOUND: X'],
  ['an echo with the prompt around it','Your first line must be exactly: NO RED FLAGS or RED FLAGS FOUND: X'],
  ['a verdict with an exception','NO RED FLAGS except the date in line 3, which is wrong.'],
  ['a verdict put as a question','NO RED FLAGS?\n\nThe date in line 3 is wrong.'],
  ['a broken verdict','NO RED FLA'],
  ['a verdict inside a sentence','I would not say there are no red flags here. The date is wrong.'],
  ['both verdicts','NO RED FLAGS\n\nRED FLAGS FOUND: 2\n1. The date.\n2. The pier.'],
  ['two counts that differ','RED FLAGS FOUND: 1\n\nRED FLAGS FOUND: 2'],
  ['a numbered list and no verdict','1. The date in line 3 is wrong.\n2. The pier is not named.'],
  ['a clean verdict under an objection','The date in line 3 contradicts line 9.\nNO RED FLAGS'],
  ['a clean verdict two lines under an objection','The date in line 3 is wrong.\n\nNO RED FLAGS'],
  ['a clean verdict under an echo and an objection','NO RED FLAGS or RED FLAGS FOUND: X\nThe date is wrong.\nNO RED FLAGS'],
  ['a count of zero under an objection','The date in line 3 is wrong.\nRED FLAGS FOUND: 0'],
  ['a clean verdict under any other line','Here is my check.\nNO RED FLAGS'],
  ['a clean verdict under two objections','The date contradicts line 9.\nThe pier is wrong.\nNO RED FLAGS'],
  ['a clean verdict inside a refusal','I cannot say\nNO RED FLAGS\nbecause the date is wrong'],
  ['a line of the draft the model quotes','> NO RED FLAGS\n\nThat line of your draft is false.'],
  ['a line of the draft in quote marks','"NO RED FLAGS"\n\nThat line of your draft is false.'],
  ['a clean verdict under an echo of the instructions','NO RED FLAGS or RED FLAGS FOUND: X\n\nNO RED FLAGS'],
  ['a clean verdict with words after FOUND','NO RED FLAGS FOUND except the date in line 3.'],
  ['a verdict far down the answer','One.\nTwo.\nThree.\nFour.\nNO RED FLAGS']
];
(async function(){
  for(const [name,answer] of NONE)expect('1. '+name,await round('redflag',answer),UNAVAILABLE+'\n\n'+answer);
  var empty=await round('redflag','');
  expect('1. an empty answer is no reply: the page says so beside the box',[/^BESIDE THE BOX: .*No response received/.test(empty),/NO RED FLAGS/.test(empty)],[true,false]);
  expect('1. so is an answer of blanks',await round('redflag','  \n '),empty);
  for(const [name,answer,want] of [
    ['a clean verdict','NO RED FLAGS','NO RED FLAGS'],
    ['a clean verdict with a remark below','NO RED FLAGS\n\nThe dates agree.','NO RED FLAGS\n\nThe dates agree.'],
    ['a clean verdict in small letters','No red flags.\n\nThe dates agree.','No red flags.\n\nThe dates agree.'],
    ['a clean verdict in bold','**NO RED FLAGS**\n\nThe dates agree.','**NO RED FLAGS**\n\nThe dates agree.'],
    ['a count','RED FLAGS FOUND: 2\n\n1. The date.\n2. The pier.','RED FLAGS FOUND: 2\n\n1. The date.\n2. The pier.'],
    ['a count of zero','RED FLAGS FOUND: 0','RED FLAGS FOUND: 0'],
    ['a verdict under an opening line','Here is my check.\nRED FLAGS FOUND: 1\n\n1. The date.','RED FLAGS FOUND: 1\n\nHere is my check.\n\n1. The date.'],
    ['a clean verdict that says found','NO RED FLAGS FOUND','NO RED FLAGS FOUND'],
    ['a clean verdict that says found, with a remark below','**No red flags found.**\n\nThe dates agree.','**No red flags found.**\n\nThe dates agree.'],
    ['a verdict under an echo of the instructions','NO RED FLAGS or RED FLAGS FOUND: X\n\nRED FLAGS FOUND: 1\n1. The date.','RED FLAGS FOUND: 1\n\nNO RED FLAGS or RED FLAGS FOUND: X\n\n1. The date.']
  ])expect('2. '+name,await round('redflag',answer),want);
  expect('3. an S/N answer with no ratio is shown as given',await round('snratio','Mostly signal, I think.'),'Mostly signal, I think.');
  finished=true;
  console.log('verdict_check: '+(failures.length?'FAIL ('+failures.length+')':'PASS')+' ('+htmlPath+')');
  process.exit(failures.length?1:0);
})();
