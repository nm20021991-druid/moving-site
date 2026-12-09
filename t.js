// Swift Haulers — tiny visit counter. No cookies, no names or phone numbers.
// Sends page views, button taps and how far people scroll to the Google Apps Script
// that also receives booking requests; the numbers show up on /stats/.
(function(){
  var HOOK='https://script.google.com/macros/s/AKfycbw5bleyPH0YFa5OQSIW-O-9nn7M8tkcbv8AIOvcCvq-s6QOR2ksMX16DieHfzFCPcxr/exec';
  var ua=navigator.userAgent||'';
  var off=navigator.webdriver||/bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit/i.test(ua)
    ||location.protocol==='file:';
  try{ if(localStorage.getItem('sh_admin')==='1') off=true; }catch(_){}
  // local test servers (localhost) record nothing unless ?track=1
  if(/^(localhost|127\.|\[::1\])/.test(location.hostname)&&!/[?&]track=1/.test(location.search)) off=true;
  function rid(){return Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-4);}
  function store(s,k,make){try{var v=s.getItem(k);if(!v){v=make();s.setItem(k,v);}return v;}catch(_){return make();}}
  var vid=store(localStorage,'sh_vid',rid);
  var sid=store(sessionStorage,'sh_sid',rid);
  // where this visit came from: ?utm_source=… or the site that linked here, kept for the whole visit
  var src=store(sessionStorage,'sh_src',function(){
    var q=new URLSearchParams(location.search), u=q.get('utm_source')||(q.get('gclid')?'google-ads':'')||(q.get('fbclid')?'facebook':'');
    if(u) return u.toLowerCase().slice(0,40);
    try{var h=new URL(document.referrer).hostname.replace(/^www\./,''); if(h&&h!==location.hostname.replace(/^www\./,'')) return h;}catch(_){}
    return 'direct';
  });
  var w=Math.min(screen.width,innerWidth||screen.width);
  var dev=/iPad|Tablet/i.test(ua)||(w>=700&&w<1024&&'ontouchstart' in window)?'tablet':(w<700?'mobile':'desktop');
  var lang=(document.documentElement.lang||'en').slice(0,2);
  var tz='';try{tz=Intl.DateTimeFormat().resolvedOptions().timeZone||'';}catch(_){}
  var page=location.pathname.replace(/index\.html$/,'')||'/';
  var q=[], t0=Date.now(), maxScroll=0, seen={};

  function send(now){
    if(off||!q.length) return;
    var body=new URLSearchParams({k:'ev',d:JSON.stringify(q.splice(0,q.length))});
    if(navigator.sendBeacon&&navigator.sendBeacon(HOOK,body)) return;
    try{fetch(HOOK,{method:'POST',mode:'no-cors',body:body,keepalive:true});}catch(_){}
  }
  var timer=null;
  function ev(type,label,value,extra){
    q.push([type,page,String(label||'').slice(0,80),value==null?'':value,src,dev,lang,tz,String(extra||'').slice(0,200),vid,sid]);
    clearTimeout(timer); timer=setTimeout(send,2500);
  }
  window.shT=function(type,label,value){ev(type,label,value);if(type==='lead')send();};

  // which part of the page a tap happened in
  function secOf(el){
    var s=el.closest('[data-sec],section[id],header,nav,footer,dialog');
    if(!s) return '';
    return s.getAttribute('data-sec')||s.id||s.tagName.toLowerCase();
  }
  function txt(el){return (el.getAttribute('aria-label')||el.textContent||'').replace(/\s+/g,' ').trim().slice(0,60);}

  document.addEventListener('click',function(e){
    var el=e.target.closest('a,button,summary,[data-track]'); if(!el) return;
    var href=el.getAttribute('href')||'', where=secOf(el), t=txt(el);
    if(el.hasAttribute('data-track')) ev('click',el.getAttribute('data-track'),'',where);
    else if(/^tel:/.test(href)) {ev('call',where||'page');send();}
    else if(/^sms:/.test(href)) {ev('text',where||'page');send();}
    else if(el.hasAttribute('data-book')) ev('book',t,'',where);
    else if(el.tagName==='SUMMARY') {if(!el.parentNode.open) ev('faq',t);}
    else if(el.closest('#sizes,#truckmode')) ev('calc',t);
    else ev('click',t||href,'',where+(href&&href[0]!=='#'?' → '+href:''));
    if(href&&!/^(#|tel:|sms:|mailto:|javascript)/.test(href)) send(); // leaving for another page
  },true);
  document.addEventListener('change',function(e){
    if(e.target.matches('#from,#to')) ev('calc',(e.target.id==='from'?'From: ':'To: ')+e.target.value);
  },true);

  // how far down people get, and which sections they actually see
  addEventListener('scroll',function(){
    var h=document.documentElement.scrollHeight-innerHeight;
    if(h>0) maxScroll=Math.max(maxScroll,Math.round(Math.min(1,scrollY/h)*100));
  },{passive:true});
  if('IntersectionObserver' in window) addEventListener('DOMContentLoaded',function(){
    var io=new IntersectionObserver(function(es){es.forEach(function(x){
      if(x.isIntersecting){seen[x.target.getAttribute('data-sec')||x.target.id]=1;io.unobserve(x.target);}
    });},{threshold:.35});
    document.querySelectorAll('[data-sec],section[id]').forEach(function(s){io.observe(s);});
  });
  function leave(){
    ev('leave',Object.keys(seen).join(','),Math.round((Date.now()-t0)/1000),maxScroll);
    send();
  }
  document.addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden')leave();});

  ev('pv',document.title.slice(0,80),'',w+'px');
  send();
})();
