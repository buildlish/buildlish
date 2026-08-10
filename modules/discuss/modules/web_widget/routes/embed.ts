/**
 * renderWidgetScript — generates the self-contained embeddable
 * widget loader. A site adds:
 *
 *   <script src="https://app.example.com/api/widget/<token>/widget.js" async></script>
 *
 * The script injects a launcher button + panel, persists a visitor
 * `session` id in localStorage, posts messages to the widget API,
 * and polls for replies. Intentionally dependency-free vanilla JS
 * so it drops into any page. Heavier UX (websocket, typing, file
 * upload) can layer on later; this is a correct, minimal baseline.
 */
export function renderWidgetScript(conn: any, baseUrl: string): string {
  const cfg = {
    token: conn.websiteToken,
    base: baseUrl,
    color: conn.widgetColor || '#7C3AED',
    title: conn.welcomeTitle || 'Chat with us',
    tagline: conn.welcomeTagline || '',
    launcher: conn.launcherTitle || 'Chat',
    position: conn.position === 'left' ? 'left' : 'right',
    greeting: conn.greeting || '',
  }
  // The IIFE below is the client runtime. cfg is injected as JSON.
  return `(function(){
  var CFG = ${JSON.stringify(cfg)};
  if (window.__discussWidgetLoaded) return; window.__discussWidgetLoaded = true;
  var SKEY = 'discuss_widget_session_' + CFG.token;
  var session = localStorage.getItem(SKEY);
  if (!session) { session = 'w_' + Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem(SKEY, session); }
  var open = false, lastIds = {};

  var btn = document.createElement('button');
  btn.textContent = CFG.launcher;
  btn.style.cssText = 'position:fixed;bottom:20px;'+CFG.position+':20px;z-index:2147483000;background:'+CFG.color+';color:#fff;border:none;border-radius:24px;padding:12px 20px;font:600 14px system-ui;box-shadow:0 4px 14px rgba(0,0,0,.2);cursor:pointer';

  var panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;bottom:76px;'+CFG.position+':20px;z-index:2147483000;width:340px;max-width:92vw;height:460px;max-height:70vh;background:#fff;border-radius:12px;box-shadow:0 12px 40px rgba(0,0,0,.25);display:none;flex-direction:column;overflow:hidden;font:14px system-ui';
  panel.innerHTML =
    '<div style="background:'+CFG.color+';color:#fff;padding:14px 16px"><div style="font-weight:700">'+esc(CFG.title)+'</div>'+(CFG.tagline?'<div style="opacity:.85;font-size:12px">'+esc(CFG.tagline)+'</div>':'')+'</div>'+
    '<div id="dw-msgs" style="flex:1;overflow-y:auto;padding:12px;background:#f8fafc"></div>'+
    '<form id="dw-form" style="display:flex;border-top:1px solid #e2e8f0"><input id="dw-in" placeholder="Type a message…" style="flex:1;border:none;padding:12px;outline:none;font:14px system-ui"/><button style="border:none;background:'+CFG.color+';color:#fff;padding:0 16px;cursor:pointer">Send</button></form>';

  document.body.appendChild(btn); document.body.appendChild(panel);
  var msgsEl = panel.querySelector('#dw-msgs');
  if (CFG.greeting) addMsg('in', CFG.greeting);

  btn.onclick = function(){ open = !open; panel.style.display = open ? 'flex' : 'none'; if (open) poll(); };
  panel.querySelector('#dw-form').onsubmit = function(e){
    e.preventDefault();
    var input = panel.querySelector('#dw-in'); var text = input.value.trim(); if (!text) return;
    input.value=''; addMsg('out', text);
    fetch(CFG.base+'/api/widget/'+CFG.token+'/messages',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({session:session,body:text})}).then(poll).catch(function(){});
  };

  function poll(){
    fetch(CFG.base+'/api/widget/'+CFG.token+'/messages?session='+encodeURIComponent(session)).then(function(r){return r.json();}).then(function(d){
      if(!d||!d.messages)return;
      d.messages.forEach(function(m){ if(lastIds[m.id])return; lastIds[m.id]=1; if(m.direction==='out') addMsg('in', m.body); });
    }).catch(function(){});
  }
  setInterval(function(){ if(open) poll(); }, 4000);

  function addMsg(dir, body){
    var b = document.createElement('div');
    var mine = dir==='out';
    b.style.cssText='margin:6px 0;display:flex;justify-content:'+(mine?'flex-end':'flex-start');
    b.innerHTML='<div style="max-width:78%;padding:8px 12px;border-radius:12px;white-space:pre-wrap;'+(mine?'background:'+CFG.color+';color:#fff':'background:#fff;border:1px solid #e2e8f0;color:#0f172a')+'">'+esc(body)+'</div>';
    msgsEl.appendChild(b); msgsEl.scrollTop = msgsEl.scrollHeight;
  }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
})();`
}
