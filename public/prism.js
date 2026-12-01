/* Prism effect adapted from React Bits (MIT): https://reactbits.dev/backgrounds/prism */
(() => {
  const canvas = document.getElementById('prism-bg');
  const gl = canvas.getContext('webgl2', {alpha:true, premultipliedAlpha:true, antialias:false, depth:false, stencil:false});
  if (!gl) return; // The CSS background remains available without WebGL.
  const vertex = `#version 300 es
    void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.0-1.0,0.0,1.0);}`;
  const fragment = `#version 300 es
    precision highp float;
    uniform vec2 resolution;
    uniform mat3 ray;
    uniform float lightMode;
    out vec4 outColor;
    float pyramid(vec3 p){vec3 q=vec3(abs(p.x)/2.75,abs(p.y)/3.5,abs(p.z)/2.75);return max((q.x+q.y+q.z-1.0)*2.75*0.5773502692,-p.y);}
    void main(){
      vec2 f=(gl_FragCoord.xy-0.5*resolution)/(resolution.y*0.36);
      vec3 origin=ray*vec3(f,0.0);vec3 axis=ray[2];float z=5.0;vec4 o=vec4(0.0);
      for(int i=0;i<100;i++){
        vec3 p=origin+axis*z;float d=0.1+0.2*abs(pyramid(p+vec3(0.0,0.875,0.0)));z-=d;
        float phase=p.y+z;vec4 band=sin(phase+vec4(0.0,1.0,2.0,3.0))+1.0;o+=band/d;
      }
      vec4 raw=o*o/1e5;vec4 e=exp(2.0*raw);vec4 mapped=(e-1.0)/(e+1.0);
      vec3 col=clamp(mix(vec3(dot(mapped.rgb,vec3(.2126,.7152,.0722))),mapped.rgb,1.5),0.0,1.0);
      if(lightMode>0.5){float peak=max(raw.r,max(raw.g,raw.b));vec3 hue=clamp(raw.rgb/max(peak,0.000001),0.0,1.0);float lum=dot(hue,vec3(.2126,.7152,.0722));hue=clamp(mix(vec3(lum),hue,1.5),0.0,1.0);float strength=max(mapped.r,max(mapped.g,mapped.b))*mapped.a;float cover=clamp(strength*.95,0.0,1.0);outColor=vec4(pow(hue,vec3(1.5))*.86*cover,cover);}
      else outColor=vec4(col*mapped.a,mapped.a);
    }`;
  function compile(type,source){const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){gl.deleteShader(shader);return null;}return shader;}
  const vs=compile(gl.VERTEX_SHADER,vertex), fs=compile(gl.FRAGMENT_SHADER,fragment);
  if(!vs||!fs)return;
  const program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))return;
  const resolution=gl.getUniformLocation(program,'resolution'), ray=gl.getUniformLocation(program,'ray'), light=gl.getUniformLocation(program,'lightMode');
  const vao=gl.createVertexArray();const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
  let raf=0, last=0, time=0;
  function draw(){
    const t=time*.28,c0=Math.cos(t),c1=Math.cos(t+33),c2=Math.cos(t+11);
    gl.viewport(0,0,canvas.width,canvas.height);gl.useProgram(program);gl.bindVertexArray(vao);
    gl.uniform2f(resolution,canvas.width,canvas.height);gl.uniformMatrix3fv(ray,false,[c0,0,c2,0,1,0,c1,0,c0]);
    gl.uniform1f(light,document.documentElement.dataset.theme==='light'?1:0);gl.drawArrays(gl.TRIANGLES,0,3);
  }
  function resize(){const scale=Math.min(window.devicePixelRatio||1,2)*.5;canvas.width=Math.max(1,Math.round(innerWidth*scale));canvas.height=Math.max(1,Math.round(innerHeight*scale));draw();}
  function tick(now){if(!last)last=now;if(now-last>=33){time+=Math.min((now-last)/1000,.08);last=now;draw();}raf=requestAnimationFrame(tick);}
  function update(){cancelAnimationFrame(raf);last=0;draw();if(!reduce.matches&&!document.hidden)raf=requestAnimationFrame(tick);}
  window.addEventListener('resize',resize,{passive:true});document.addEventListener('visibilitychange',update);reduce.addEventListener('change',update);
  new MutationObserver(draw).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});resize();update();
})();
