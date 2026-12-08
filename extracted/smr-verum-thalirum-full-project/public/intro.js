/* Controls the intro overlay without delaying app initialization. */
(function(){
  function startIntro(){
    var splash=document.getElementById('lvSplash');
    if(!splash)return;
    var reduced=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var duration=reduced?1200:6900;
    var finished=false;
    function finish(){
      if(finished)return;finished=true;
      splash.classList.add('out');
      window.setTimeout(function(){if(splash.parentNode)splash.parentNode.removeChild(splash);},1000);
    }
    window.setTimeout(finish,duration);
    splash.addEventListener('click',function(){/* no skip action: keep the intro consistent */},{passive:true});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',startIntro,{once:true});
  else startIntro();
})();