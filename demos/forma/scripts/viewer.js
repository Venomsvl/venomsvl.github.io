(function(){
  function resizeCanvasToDisplaySize(canvas){
    const dpr = window.devicePixelRatio || 1;
    const width = Math.floor(canvas.clientWidth * dpr);
    const height = Math.floor(canvas.clientHeight * dpr);
    if(canvas.width !== width || canvas.height !== height){
      canvas.width = width;
      canvas.height = height;
      return true;
    }
    return false;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const back = document.getElementById('backBtn');
    if(back) back.addEventListener('click', ()=> window.location.href = 'index.html');

    const canvas = document.getElementById('glcanvas');
    if(!canvas){
      console.warn('No canvas found');
      return;
    }

    let gl = canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if(!gl){
      canvas.insertAdjacentHTML('afterend','<p style="color:#f88;">WebGL not supported in this browser.</p>');
      return;
    }

    function onResize(){
      resizeCanvasToDisplaySize(canvas);
      gl.viewport(0,0,canvas.width,canvas.height);
      render();
    }
    window.addEventListener('resize', onResize, false);
    onResize();

    function render(){
      gl.clearColor(0.06,0.07,0.08,1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    }

    function loop(){
      render();
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  });
})();
