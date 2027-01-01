import * as THREE from 'three';
const VS = 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }';
const quad = fs => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vU; uniform sampler2D tA,tB; uniform vec2 px;\n' + fs, uniforms: { tA: { value: null }, tB: { value: null }, px: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false });
// Chaîne HDR maison : halo multi-échelle, flou radial de vitesse, étalonnage
export class Post {
  constructor(r) {
    this.r = r; this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.scene.add(this.q);
    this.bright = quad('void main(){ vec3 c=min(texture2D(tA,vU).rgb,vec3(12.)); float l=max(c.r,max(c.g,c.b)); c*=smoothstep(1.02,1.9,l); gl_FragColor=vec4(c/(1.+l*.12),1.); }');
    this.down = quad('void main(){ vec3 c=texture2D(tA,vU).rgb*4.; c+=texture2D(tA,vU+px).rgb+texture2D(tA,vU-px).rgb+texture2D(tA,vU+vec2(px.x,-px.y)).rgb+texture2D(tA,vU+vec2(-px.x,px.y)).rgb; gl_FragColor=vec4(c/8.,1.); }');
    this.up = quad('void main(){ vec2 h=px; vec3 c=(texture2D(tA,vU+vec2(-h.x*2.,0.)).rgb+texture2D(tA,vU+vec2(h.x*2.,0.)).rgb+texture2D(tA,vU+vec2(0.,h.y*2.)).rgb+texture2D(tA,vU+vec2(0.,-h.y*2.)).rgb+2.*(texture2D(tA,vU+h).rgb+texture2D(tA,vU-h).rgb+texture2D(tA,vU+vec2(h.x,-h.y)).rgb+texture2D(tA,vU+vec2(-h.x,h.y)).rgb))/12.; gl_FragColor=vec4(c*.85+texture2D(tB,vU).rgb,1.); }');
    this.final = quad(`uniform float uBloom,uBlur,uCa,uVig,uFade,uAsp,uT; uniform vec2 uB; uniform vec3 uTint;
    vec3 neutral(vec3 c){ float s=.8-.04,d=.15; float x=min(c.r,min(c.g,c.b)); float o=x<.08?x-6.25*x*x:.04; c-=o; float p=max(c.r,max(c.g,c.b)); if(p<s) return c; float k=1.-s; float n=1.-k*k/(p+k-s); c*=n/p; float g=1.-1./(d*(p-n)+1.); return mix(c,vec3(n),g); }
    void main(){ vec2 d=vU-vec2(.5,.52); vec3 c; float r=dot(d,d); float mk=smoothstep(.10,.34,length((vU-uB)*vec2(uAsp,.85)));
      if(uBlur>.002){ c=vec3(0.); float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453); for(int i=0;i<12;i++){ float t=(float(i)+j)/12.; c+=texture2D(tA,vU-d*t*uBlur*mk*smoothstep(.015,.3,r)).rgb; } c/=12.; } else c=texture2D(tA,vU).rgb;
      if(uCa>.001){ vec2 o=d*r*uCa; c.r=mix(c.r,texture2D(tA,vU+o).r,.8); c.b=mix(c.b,texture2D(tA,vU-o).b,.8); }
      c+=texture2D(tB,vU).rgb*uBloom; c*=uTint; c=neutral(c*1.02);
      float l=dot(c,vec3(.3,.6,.1)); c=mix(vec3(l),c,1.10); c=mix(c,vec3(.10,.05,.30),smoothstep(.16,.62,r)*uVig); c=mix(c,vec3(.42,.17,1.),uFade);
      c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c)); c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5)-.5)/255.; gl_FragColor=vec4(c,1.); }`);
    Object.assign(this.final.uniforms, { uBloom: { value: .5 }, uBlur: { value: 0 }, uCa: { value: 0 }, uVig: { value: .5 }, uFade: { value: 0 }, uB: { value: new THREE.Vector2(.5, .25) }, uAsp: { value: 1 }, uT: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) } });
    this.f = this.final.uniforms;
  }
  size(w, h, samples) {
    this.dispose(); const o = { type: THREE.HalfFloatType, depthBuffer: false }; this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples }); this.mips = []; this.ups = []; let a = w >> 1, b = h >> 1;
    for (let i = 0; i < 6 && (i < 1 || b > 6 && a > 6); i++) { a = Math.max(1, a); b = Math.max(1, b); this.mips.push(new THREE.WebGLRenderTarget(a, b, o)); this.ups.push(new THREE.WebGLRenderTarget(a, b, o)); a >>= 1; b >>= 1; }
  }
  dispose() { this.main?.dispose(); (this.mips || []).concat(this.ups || []).forEach(t => t.dispose()); }
  pass(m, a, b, to) { m.uniforms.tA.value = a.texture; m.uniforms.tB.value = b ? b.texture : null; m.uniforms.px.value.set(1 / a.width, 1 / a.height); this.q.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  render() {
    const M = this.mips, P = this.ups, n = M.length; this.pass(this.bright, this.main, null, M[0]); for (let i = 1; i < n; i++) this.pass(this.down, M[i - 1], null, M[i]);
    let s = M[n - 1]; for (let i = n - 2; i >= 0; i--) { this.pass(this.up, s, M[i], P[i]); s = P[i]; } this.pass(this.final, this.main, s, null);
  }
}
