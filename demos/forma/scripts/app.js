(function(){
  let glContext = null;

  function showView(viewId){
    document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
    document.getElementById(viewId).classList.remove('hidden');
  }

  function initWebGL(){
    const canvas = document.getElementById('glcanvas');
    if(!canvas) return;

    if(glContext) return; // Already initialized

    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if(!gl){
      canvas.insertAdjacentHTML('afterend','<p style="color:#f88;">WebGL not supported in this browser.</p>');
      return;
    }
    glContext = gl;

    function resizeCanvasToDisplaySize(){
      const dpr = window.devicePixelRatio || 1;
      const width = Math.floor(canvas.clientWidth * dpr);
      const height = Math.floor(canvas.clientHeight * dpr);
      if(canvas.width !== width || canvas.height !== height){
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0,0,canvas.width,canvas.height);
        return true;
      }
      return false;
    }

    function render(){
      resizeCanvasToDisplaySize();
      gl.clearColor(0.06,0.07,0.08,1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    }

    function loop(){
      render();
      requestAnimationFrame(loop);
    }
    
    window.addEventListener('resize', () => resizeCanvasToDisplaySize(), false);
    requestAnimationFrame(loop);
  }

  document.addEventListener('DOMContentLoaded', () => {
    const startBtn = document.getElementById('startBtn');
    const backBtn = document.getElementById('backBtn');

    if(startBtn){
      startBtn.addEventListener('click', () => {
        showView('viewerView');
        initWebGL();
      });
    }

    if(backBtn){
      backBtn.addEventListener('click', () => {
        showView('homeView');
      });
    }

    // Initialize home view
    showView('homeView');
  });
})();
