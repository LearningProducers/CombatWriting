// mail_page_check.js: gmail.html opens the draft that is in its link, to the
// one address that is in its link.
//
// Runs the REAL <script> of gmail.html on a small stand-in page: four
// elements, a location and a window. No mail app, no network, no browser.
// Every address is at example.com.
//
// What it pins:
//   1. The link's form: to, subject and body, each encoded once, after the #.
//      What the buttons hold for an ordinary link.
//   2. When the link in an open tab changes, the page and both buttons hold
//      the new address, subject and text, also when a button is pressed before
//      the page has heard of the change.
//   3. An address is one plain address. Anything else is refused with one
//      line, and no button shows.
//   4. CR LF, CR and LF in the text are one line break each.
//   5. With no address or no draft both buttons are hidden, and the style
//      sheet lets nothing outrank that.
//
// What it does not pin: what a mail app does with the address it is given.
//
// Run from the repo root:   node tests/mail_page_check.js
// Optional first argument: a path to a different gmail.html to measure.
// Exit 0 on pass; exit 1 on any failure.

var fs=require('fs'), path=require('path');
var htmlPath=process.argv[2]||path.join(__dirname,'..','gmail.html');
var html=fs.readFileSync(htmlPath,'utf8');

var failures=[], finished=false;
process.on('exit',function(code){
  if(!finished&&code===0){console.log('mail_page_check: FAIL (stopped before the verdict)');process.exitCode=1;}
});
function expect(label,got,want){
  var ok=JSON.stringify(got)===JSON.stringify(want);
  console.log((ok?'PASS ':'FAIL ')+label+': got '+JSON.stringify(got)+(ok?'':', want '+JSON.stringify(want)));
  if(!ok)failures.push(label);
}
function group(label,fn){
  try{fn();}catch(e){console.log('FAIL '+label+': stopped: '+String(e&&e.message||e));failures.push(label);}
}
// What stands between a tag of the page and the last end tag of its kind.
// The check stops when either is not there.
function inside(tag){
  var from=html.indexOf('<'+tag+'>'), to=html.lastIndexOf('</'+tag+'>');
  if(from<0||to<from)throw new Error('no plain <'+tag+'> in '+htmlPath);
  return html.slice(from+tag.length+2,to);
}
var script=inside('script'), css=inside('style');
// The page with this text after the # of its link.
function open(hash){
  var els={}, heard={};
  html.replace(/<(p|a)\b([^>]*)\bid="([^"]+)"([^>]*)>([^<]*)/g,function(m,tag,before,id,after,text){
    var on={};
    els[id]={hidden:/\bhidden\b/.test(before+after),textContent:text,attrs:{},
      setAttribute:function(k,x){this.attrs[k]=String(x);},removeAttribute:function(k){delete this.attrs[k];},getAttribute:function(k){return k in this.attrs?this.attrs[k]:null;},
      addEventListener:function(type,fn){(on[type]=on[type]||[]).push(fn);},
      // A press: the page's own listeners first, then where the browser would go.
      press:function(){
        var stopped=false; (on.click||[]).forEach(function(fn){fn({preventDefault:function(){stopped=true;}});});
        return stopped||this.hidden?null:this.getAttribute('href');
      }};
    return m;
  });
  var location={hash:hash};
  function listen(type,fn){(heard[type]=heard[type]||[]).push(fn);}
  new Function('document','location','window','addEventListener',script)({getElementById:function(id){return els[id]||null;}},location,{addEventListener:listen,location:location},listen);
  return {els:els,location:location,
    // The person follows another link in the same tab.
    change:function(next,quiet){location.hash=next;if(!quiet)(heard.hashchange||[]).forEach(function(fn){fn({});});}};
}
function link(to,subject,body){var e=encodeURIComponent;return '#to='+e(to)+'&subject='+e(subject)+'&body='+e(body);}
// What a mail app is handed by each button: the address and the fields.
function handed(href){
  if(href===null)return null;
  var at=href.indexOf('?'), q={}, seen=[];
  href.slice(at+1).split('&').forEach(function(p){var i=p.indexOf('=');seen.push(p.slice(0,i));q[p.slice(0,i)]=decodeURIComponent(p.slice(i+1));});
  if(/^mailto:/.test(href)){q.to=decodeURIComponent(href.slice(7,at));seen.unshift('to');}
  return [seen.join(','),q.to,q.subject,q.body];
}
function buttons(p){return ['gmail','mailto'].map(function(id){return handed(p.els[id].press());});}
function shown(p){return Object.keys(p.els).filter(function(id){return !p.els[id].hidden;});}

// 1. An ordinary link.
group('1. an ordinary link',function(){
  var p=open(link('ada@example.com','Hello & welcome?','One line. 50% off + more = good'));
  expect('1. both buttons hold the address, the subject and the text',buttons(p),[['to,subject,body','ada@example.com','Hello & welcome?','One line. 50% off + more = good'],['to,subject,body','ada@example.com','Hello & welcome?','One line. 50% off + more = good']]);
  expect('1. the page shows the address and the subject, and both buttons',[p.els.preview.textContent,shown(p)],['To: ada@example.com / Hello & welcome?',['preview','gmail','mailto']]);
  expect('1. the links themselves are what they were',[p.els.gmail.getAttribute('href'),p.els.mailto.getAttribute('href')],
    ['googlegmail://co?to=ada%40example.com&subject=Hello%20%26%20welcome%3F&body=One%20line.%2050%25%20off%20%2B%20more%20%3D%20good','mailto:ada@example.com?subject=Hello%20%26%20welcome%3F&body=One%20line.%2050%25%20off%20%2B%20more%20%3D%20good']);
  p=open('#to=ada%40example.com&body=Text'); expect('1. a link with no subject opens',buttons(p).map(function(b){return b&&b[1]+'|'+b[3];}),['ada@example.com|Text','ada@example.com|Text']);
  p=open('#to=ada%40example.com&subject=Hi'); expect('1. so does one with no text',buttons(p).map(function(b){return b&&b[1]+'|'+b[2];}),['ada@example.com|Hi','ada@example.com|Hi']);
  expect('1. the page never moves on by itself',/location\s*(\.href)?\s*=[^=]|location\.(assign|replace)/.test(script),false);
});

// 2. The link changes in an open tab.
[['when the page hears of it',false],['when a button is pressed first',true]].forEach(function(w){
  group('2. '+w[0],function(){
    var p=open(link('ada@example.com','First','First text')); p.change(link('bea@example.com','Second','Second text'),w[1]);
    expect('2. '+w[0]+': both buttons hold the new draft',buttons(p),[['to,subject,body','bea@example.com','Second','Second text'],['to,subject,body','bea@example.com','Second','Second text']]);
    expect('2. '+w[0]+': the page shows it',p.els.preview.textContent,'To: bea@example.com / Second');
    p.change('',w[1]); expect('2. '+w[0]+': an empty link opens nothing',buttons(p),[null,null]);
    expect('2. '+w[0]+': and leaves no address on the page',[shown(p),/example/.test(p.els.preview.textContent)],[['empty'],false]);
    p.change(link('ada@example.com, bea@example.com','x','y'),w[1]); expect('2. '+w[0]+': nor does a refused one',[buttons(p),shown(p).length],[[null,null],1]);
    p.change(link('cy@example.com','Third','Third text'),w[1]); expect('2. '+w[0]+': a good one after it opens',[buttons(p).map(function(b){return b&&b[1];}),shown(p)],[['cy@example.com','cy@example.com'],['preview','gmail','mailto']]);
  });
});

// 3. The address.
['ada@example.com?cc=bea@example.com','ada@example.com&cc=bea@example.com','ada@example.com,bea@example.com','ada@example.com;bea@example.com','ada@example.com bea@example.com','ada@example.com%2Cbea@example.com','ada@example.com%3Fcc=bea@example.com',
 'ada@example.com\r\nBcc: bea@example.com','ada@example.com\nbea@example.com','ada@bea@example.com','Ada <ada@example.com>','"ada,bea"@example.com','ada','ada@','@example.com','ada@example','mailto:ada@example.com','ada@example.com#x','ada@example.com/x',
 'ada\u{1F101}bea@example.com','ada@example\u{1F101}bea.com','ada\u2488@example.com','ada\u00b2@example.com'].forEach(function(to){
  group('3. '+JSON.stringify(to),function(){
    var p=open(link(to,'Hello','Text')), up=shown(p);
    expect('3. '+JSON.stringify(to)+' is refused: no button, no address behind one, and one line',[buttons(p),p.els.gmail.getAttribute('href'),p.els.mailto.getAttribute('href'),up.length,/address/.test((p.els[up[0]]||{}).textContent||'')],[[null,null],null,null,1,true]);
  });
});
['ada.byron+letters@mail.example.com','a_b-c@example.com','o\'hara@example.com','ada=x@example.com','42@example.com','ada#1@example.com','jos\u00e9@example.com','ada\u0663@example.com',' ada@example.com '].forEach(function(to){
  group('3. '+to,function(){expect('3. '+JSON.stringify(to)+' is an address',buttons(open(link(to,'Hello','Text'))).map(function(b){return b&&b[1];}),[to.trim(),to.trim()]);});
});
group('3. a second address field',function(){
  expect('3. a second to in the link adds no one',buttons(open('#to=ada%40example.com&to=bea%40example.com&cc=bea%40example.com&body=x')).map(function(b){return b&&b[0]+' '+b[1];}),['to,subject,body ada@example.com','to,subject,body ada@example.com']);
});

// 4. Line ends.
[['CR LF','a\r\nb\r\n\r\nc'],['CR','a\rb\r\rc'],['LF','a\nb\n\nc'],['all three','a\r\nb\n\rc']].forEach(function(l){
  group('4. '+l[0],function(){
    expect('4. '+l[0]+': one line break each, in both drafts',buttons(open(link('ada@example.com','Hi',l[1]))).map(function(b){return b&&b[3];}),['a\nb\n\nc','a\r\nb\r\n\r\nc']);
  });
});
group('4. the subject',function(){
  expect('4. a line end in the subject is a space',buttons(open(link('ada@example.com','One\r\nTwo','x'))).map(function(b){return b&&b[2];}),['One Two','One Two']);
});

// 5. Hidden is hidden.
[['no link','' ],['no address',link('','Hello','Text')],['no draft',link('ada@example.com','','')],['an address alone','#to=ada%40example.com'],['blanks for a draft',link('ada@example.com',' ',' \n')]].forEach(function(n){
  group('5. '+n[0],function(){var p=open(n[1]);expect('5. '+n[0]+': both buttons are hidden and hold nothing, and the page says why',[p.els.gmail.hidden,p.els.mailto.hidden,p.els.gmail.getAttribute('href'),shown(p)],[true,true,null,['empty']]);});
});
group('5. the style sheet',function(){
  var rule=/\[hidden\]\s*\{([^}]*)\}/.exec(css);
  expect('5. the style sheet lets nothing outrank hidden',[!!rule&&/display:\s*none\s*!important/.test(rule[1]),css.replace(rule?rule[0]:'','').indexOf('!important')],[true,-1]);
});

finished=true;
console.log('mail_page_check: '+(failures.length?'FAIL ('+failures.length+')':'PASS')+' ('+htmlPath+')');
process.exit(failures.length?1:0);
