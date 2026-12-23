(function(){
  var s='2026-12-23T08:52:16Z';
  var b=document.createElement('div');
  b.setAttribute('role','status');
  b.style.cssText='position:fixed;left:0;right:0;bottom:0;z-index:99999;background:#12335c;color:#fff;font:14px/1.4 system-ui,sans-serif;padding:8px 14px;text-align:center';
  b.textContent='Notfall-Spiegel der ESG Bonn \u2013 Stand: '+s+'. Formulare, Suche und Anmeldung sind nur auf der Live-Seite verf\u00fcgbar.';
  document.addEventListener('DOMContentLoaded',function(){document.body.appendChild(b);});
  document.addEventListener('submit',function(e){e.preventDefault();e.stopPropagation();alert('Diese Funktion ist im Notfall-Spiegel nicht verf\u00fcgbar.');},true);
})();
