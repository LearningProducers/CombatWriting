// page_lift.js: the lifting code the checks and the request builder share.
//
// It takes the REAL code out of index.html, read as text, by a brace walk, and
// runs it against a fixture page: invented elements and an invented
// localStorage. It never holds a copy of a page function. It is not a check
// (its name does not end in _check.js, so the workflow does not run it) and
// it prints nothing.
//
// Used by tests/crew_memory_check.js, tests/build_requests.js,
// tests/build_requests_check.js, tests/replies_stay_check.js and
// tests/saved_means_saved_check.js:
//
//   var lift=require('./page_lift');
//   var from=lift.from(html);                 // html: the text of index.html
//   from.fn('fireGroqBattle')                 // the source of a function, or ''
//   from.variable('VENDOR_BUDGET')            // the source of a top-level var, or ''
//   from.constant('APP_VERSION')              // the source of a one-line const, or ''
//   var el=lift.elements();                   // el(id): an element, made when first asked for
//   lift.storage(store)                       // a localStorage over the plain object store
//   lift.exportsOf(['fireGroqBattle'])        // code that puts each lifted function on out
//   lift.run(page, code)                      // run code with each member of page as a local name
//   var tab=lift.whole(html,store,names)      // the page's whole script, run on a stand-in page
//   lift.whole(html,store,names,session,location)   // the same, in a given tab and at a given address
//   lift.whole(html,store,names,session,location,blocked)   // the same, in a browser that refuses site data

// The index of the brace that closes the one at open.
function braceEnd(src,open){
  var depth=0;
  for(var i=open;i<src.length;i++){
    var ch=src[i];
    if(ch==='{')depth++;
    else if(ch==='}'){depth--;if(depth===0)return i;}
  }
  throw new Error('extract: unbalanced braces');
}

function from(html){
  return {
    // The source of a function, or '' when the page has none by that name.
    fn:function(name){
      var at=html.indexOf('function '+name+'(');
      if(at<0)return '';
      var start=(html.slice(at-6,at)==='async ')?at-6:at;
      return html.slice(start,braceEnd(html,html.indexOf('{',at))+1);
    },
    // The source of a top-level var: its whole object when it opens with a
    // brace, else its line.
    variable:function(name){
      var at=html.indexOf('\nvar '+name+' = ');
      if(at<0)at=html.indexOf('\nvar '+name+'=');
      if(at<0)return '';
      at+=1;
      var eq=html.indexOf('=',at), i=eq+1;
      while(html[i]===' ')i++;
      if(html[i]==='{')return html.slice(at,braceEnd(html,i)+1)+';';
      return html.slice(at,html.indexOf('\n',at));
    },
    // The source of a const that is written on one line.
    constant:function(name){
      var m=new RegExp('\\nconst '+name+'\\s*=[^\\n]*').exec(html);
      return m?m[0].slice(1):'';
    }
  };
}

// The fixture page's elements. el(id) makes an element the first time it is
// asked for and gives the same one after that. dress, when given, is called
// once with each new element and its id.
function elements(dress){
  var els={};
  return function el(id){
    if(!els[id]){
      var set={};
      els[id]={id:id,value:'',textContent:'',innerHTML:'',disabled:false,checked:false,open:true,style:{},className:'',
        classList:{add:function(c){set[c]=true;},remove:function(c){delete set[c];},
                   toggle:function(c,on){if(on===undefined)on=!set[c];if(on)set[c]=true;else delete set[c];return !!on;},
                   contains:function(c){return !!set[c];}}};
      if(dress)dress(els[id],id);
    }
    return els[id];
  };
}

// An invented localStorage that keeps its items in the plain object store.
function storage(store){
  return {getItem:function(k){return Object.prototype.hasOwnProperty.call(store,k)?store[k]:null;},
          setItem:function(k,x){store[k]=String(x);},removeItem:function(k){delete store[k];}};
}

// Code that hands each named function out on `out`. A name the page does not
// define becomes a function that throws when it is called, so a page that
// lacks one fails where it is used and the rest still runs.
function exportsOf(names){
  return names.map(function(n){
    return '\nout.'+n+'=(typeof '+n+'==="function")?'+n+':function(){throw new Error("the page has no function '+n+'");};';
  }).join('');
}

// Run code with each member of page as a local name, and give back what the
// code returns. The lifted source goes in code; what it calls outside itself
// (g, localStorage, fetch and so on) is what page provides, and nothing else.
function run(page,code){
  var names=Object.keys(page);
  return new Function(names.join(','),code).apply(null,names.map(function(n){return page[n];}));
}

// The page's whole script, unedited, run on a stand-in page over the plain
// object store. Two calls with one store are two tabs of one browser.
//   tab.app[name]    each page function named in names
//   tab.read(code)   the value of an expression inside the page's script
//   tab.el(id)       an element; an id the markup does not have gives null to the page
//   tab.requests     each fetch, held open: {url,opts,open,answer(status,data),headers(status) then body(data),text(status,text),garble(status),fail(error)}
//   tab.voices       the voices the browser offers; tab.spoken what was read aloud, and by which
//   tab.copied       the last text the page put on the clipboard
//   tab.advance(ms)  moves the clock; a timer runs only then
//   tab.fire(type,more)   runs the window and document listeners of that type
//   tab.location     the page's address: protocol, origin and href
// tab.deaf=true makes fetch ignore an abort, as when the answer is already in.
// tab.full, a function, says which keys localStorage has no room for.
// session is the tab's own storage: pass tab.session again to reload that tab.
// The session 'blocked' stands for a browser that refuses tab storage.
// tab.confirms holds the answers the next confirm boxes get; none left is yes.
// blocked stands for a browser that refuses site data: 'access' refuses as soon
// as localStorage is named, 'calls' at every read and write.
function whole(html,store,names,session,location,blocked){
  var tab={session:session||{},full:null,requests:[],alerts:[],asked:[],confirms:[],voices:[],spoken:[],blobs:[],deaf:false,store:store};
  // Where the page stands, from its start when location is given. A copy opened
  // from a disk is protocol 'file:' and origin 'null'.
  tab.location=location||{protocol:'https:',origin:'https://fixture.invalid',href:'https://fixture.invalid/'};
  var now=0,timers=[],seq=0,listeners={};
  var texts={}, values={}, written={};
  html.replace(/<button\b[^>]*\bid="([^"]+)"[^>]*>([^<]*)</g,function(m,id,text){texts[id]=text;return m;});
  html.replace(/<input\b[^>]*>/g,function(m){
    var id=/\bid="([^"]+)"/.exec(m), value=/\bvalue="([^"]*)"/.exec(m);
    if(id&&value)values[id[1]]=value[1];
    return m;
  });
  var areas={};
  html.replace(/<textarea\b[^>]*\bid="([^"]+)"/g,function(m,id){areas[id]=true;return m;});
  function dress(e,id){
    e.kids=[]; e.open=false;
    // A text box keeps one kind of line end, as in a browser.
    if(areas[id]){
      var held='';
      Object.defineProperty(e,'value',{get:function(){return held;},set:function(x){held=String(x).replace(/\r\n?/g,'\n');}});
    }
    if(texts[id])e.textContent=texts[id];
    if(values[id])e.value=values[id];
    var inner='';
    Object.defineProperty(e,'innerHTML',{get:function(){return inner;},set:function(x){
      inner=String(x);e.kids.length=0;
      inner.replace(/\bid="([^"]+)"/g,function(m,made){written[made]=true;return m;});
    }});
    Object.defineProperty(e,'firstChild',{get:function(){return e.kids[0]||null;}});
    e.appendChild=function(k){k.parent=e;e.kids.push(k);return k;};
    e.removeChild=function(k){var i=e.kids.indexOf(k);if(i>=0)e.kids.splice(i,1);return k;};
    e.remove=function(){if(e.parent)e.parent.removeChild(e);};
    e.querySelector=function(){return null;};
    e.querySelectorAll=function(sel){return e.kids.filter(function(k){return (' '+k.className+' ').indexOf(' '+sel.replace(/^\./,'')+' ')>=0;});};
    e.dispatchEvent=function(){return true;}; e.setAttribute=function(){}; e.click=function(){}; e.focus=function(){};
  }
  var el=tab.el=elements(dress), made=0;
  function has(id){return written[id]||html.indexOf(' id="'+id+'"')>=0;}
  function listen(type,fn){(listeners[type]=listeners[type]||[]).push(fn);}
  function timer(fn,ms,every){timers.push({id:++seq,at:now+(Number(ms)||0),fn:fn,every:every?Math.max(1,Number(ms)||0):0});return seq;}
  function drop(id){timers=timers.filter(function(t){return t.id!==id;});}
  tab.advance=function(ms){
    var until=now+ms,due;
    while((due=timers.filter(function(t){return t.at<=until;}).sort(function(a,b){return a.at-b.at||a.id-b.id;})[0])){
      now=due.at;
      if(due.every)due.at+=due.every;else drop(due.id);
      due.fn();
    }
    now=until;
  };
  tab.fire=function(type,more){
    var event=Object.assign({type:type,stopped:false,preventDefault:function(){event.stopped=true;}},more);
    (listeners[type]||[]).forEach(function(fn){fn(event);});
    return event;
  };
  // The page's awaits finish; the clock does not move.
  tab.settle=async function(){for(var i=0;i<5;i++)await new Promise(function(done){setImmediate(done);});};
  function FakeReader(){}
  FakeReader.prototype.readAsText=function(file){this.onload({target:{result:file.text}});};
  var document={
    body:el('fixture body'),hidden:false,visibilityState:'visible',
    getElementById:function(id){return has(id)?el(id):null;},
    querySelector:function(){return null;},querySelectorAll:function(){return [];},
    createElement:function(){return el('fixture made '+(++made));},
    addEventListener:listen,removeEventListener:function(){}
  };
  var held=storage(store), put=held.setItem;
  function refused(){throw new Error('fixture: storage is blocked');}
  held.setItem=function(k,x){
    if(tab.full&&tab.full(k))throw new Error('fixture: storage is full');
    put(k,x);
  };
  // The bare name localStorage is window.localStorage, whatever stands there now.
  function current(){return page.window.localStorage;}
  var page={
    document:document,
    localStorage:{getItem:function(k){return current().getItem(k);},setItem:function(k,x){current().setItem(k,x);},removeItem:function(k){current().removeItem(k);}},
    sessionStorage:tab.session==='blocked'?{getItem:refused,setItem:refused,removeItem:refused}:storage(tab.session),
    navigator:{userAgent:'fixture (desktop)',clipboard:{writeText:function(t){tab.copied=t;return Promise.resolve();}}},
    fetch:function(url,opts){
      return new Promise(function(done,fail){
        var r={url:String(url),opts:opts||{},open:true};
        r.answer=function(status,data){
          r.open=false;
          done({status:status,ok:status>=200&&status<300,json:function(){return Promise.resolve(data);},text:function(){return Promise.resolve(JSON.stringify(data));}});
        };
        // An answer whose body is this text.
        r.text=function(status,text){
          r.open=false;
          done({status:status,ok:status>=200&&status<300,json:function(){return Promise.resolve().then(function(){return JSON.parse(text);});},text:function(){return Promise.resolve(text);}});
        };
        // An answer whose body is not JSON.
        r.garble=function(status){
          r.open=false;
          done({status:status,ok:status>=200&&status<300,json:function(){return Promise.reject(new SyntaxError('fixture: not JSON'));},text:function(){return Promise.resolve('<html>fixture</html>');}});
        };
        // The headers arrive and the body does not, until r.body(data).
        r.headers=function(status){
          r.open=false;
          var stuck=new Promise(function(ok,no){r.body=function(data){ok(data);};r.cut=no;});
          stuck.catch(function(){});
          done({status:status,ok:status>=200&&status<300,json:function(){return stuck;},text:function(){return stuck.then(JSON.stringify);}});
        };
        r.fail=function(e){r.open=false;fail(e);};
        var signal=r.opts.signal;
        if(signal)signal.addEventListener('abort',function(){
          r.aborted=true;
          var e=new Error('fixture: aborted');e.name='AbortError';
          if(!tab.deaf&&r.cut)r.cut(e);
          if(tab.deaf||!r.open)return;
          r.fail(e);
        });
        tab.requests.push(r);
      });
    },
    alert:function(m){tab.alerts.push(String(m));},
    confirm:function(m){tab.asked.push(String(m));return tab.confirms.length?tab.confirms.shift():true;},
    setTimeout:function(fn,ms){return timer(fn,ms,false);},
    setInterval:function(fn,ms){return timer(fn,ms,true);},
    clearTimeout:drop,clearInterval:drop,
    console:{log:function(){},info:function(){},warn:function(){},error:function(){}},
    AbortController:AbortController,
    Event:function(type){this.type=type;},
    FileReader:FakeReader,
    Blob:function(parts){this.text=parts.join('');tab.blobs.push(this.text);},
    URL:{createObjectURL:function(){return 'blob:fixture';},revokeObjectURL:function(){}}
  };
  var speech={cancel:function(){},pause:function(){},resume:function(){},getVoices:function(){return tab.voices;},speak:function(u){tab.spoken.push({text:u.text,voice:u.voice?u.voice.name:null});},addEventListener:function(){}};
  page.SpeechSynthesisUtterance=function(text){this.text=text;};
  page.speechSynthesis=speech;
  page.window={document:document,speechSynthesis:speech,innerWidth:1280,location:tab.location,addEventListener:listen,removeEventListener:function(){},scrollTo:function(){},
    sessionStorage:page.sessionStorage};
  var none={getItem:refused,setItem:refused,removeItem:refused};
  Object.defineProperty(page.window,'localStorage',{configurable:true,get:blocked==='access'?refused:function(){return blocked?none:held;}});
  page.addEventListener=listen;
  var script=html.slice(html.indexOf('<script>')+8,html.lastIndexOf('</script>'));
  tab.app=run(page,script+'\nvar out={};'+exportsOf(names)+'\nout.read=function(code){return eval(code);};\nreturn out;');
  tab.read=tab.app.read;
  return tab;
}

module.exports={whole:whole,braceEnd:braceEnd,from:from,elements:elements,storage:storage,exportsOf:exportsOf,run:run};
