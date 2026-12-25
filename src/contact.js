import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
// Contact shadows: a half-size depth render, an occlusion estimate, then a small blur multiplied over the picture.
const vs = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class ContactPass extends Pass {
  constructor(scene, cam, skip) {
    super();
    Object.assign(this, { scene, cam, skip });
    this.flat = new THREE.MeshBasicMaterial({ colorWrite: false });
    this.d = new THREE.WebGLRenderTarget(4, 4, {
      depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType),
    });
    this.a = new THREE.WebGLRenderTarget(4, 4);
    this.ao = new THREE.ShaderMaterial({
      uniforms: {
        dep: { value: this.d.depthTexture },
        pi: { value: cam.projectionMatrixInverse },
        pm: { value: cam.projectionMatrix },
      },
      vertexShader: vs,
      fragmentShader: `varying vec2 u;uniform sampler2D dep;uniform mat4 pi,pm;
      vec3 P(vec2 q){vec4 v=pi*vec4(vec3(q,texture2D(dep,q).x)*2.-1.,1.);return v.xyz/v.w;}
      void main(){if(texture2D(dep,u).x>.9999){gl_FragColor=vec4(1.);return;}vec3 p=P(u),n=normalize(cross(dFdx(p),dFdy(p)));float R=.5,r=R*pm[1][1]*.5/-p.z,a=0.,j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283,asp=pm[1][1]/pm[0][0];
      for(int i=0;i<14;i++){float f=(float(i)+.5)/14.,t=j+float(i)*2.4;vec3 d=P(u+vec2(cos(t)/asp,sin(t))*r*f)-p;float l=length(d);a+=max(dot(n,d)/(l+.0001)-.12,0.)*smoothstep(R*1.6,0.,l);}gl_FragColor=vec4(clamp(1.-a/14.*2.3,0.,1.));}`,
    });
    this.mix = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        ao: { value: this.a.texture },
        px: { value: new THREE.Vector2() },
      },
      vertexShader: vs,
      fragmentShader:
        'varying vec2 u;uniform sampler2D tDiffuse,ao;uniform vec2 px;void main(){float a=0.;for(int x=0;x<4;x++)for(int y=0;y<4;y++)a+=texture2D(ao,u+(vec2(x,y)-1.5)*px).r;a/=16.;vec4 c=texture2D(tDiffuse,u);gl_FragColor=vec4(c.rgb*mix(vec3(.25,.215,.2),vec3(1.),a),c.a);}',
    });
    this.q = new FullScreenQuad(this.ao);
  }
  setSize(w, h) {
    w = Math.max(2, w >> 1);
    h = Math.max(2, h >> 1);
    this.d.setSize(w, h);
    this.a.setSize(w, h);
    this.mix.uniforms.px.value.set(1 / w, 1 / h);
  }
  render(r, write, read) {
    const s = this.scene,
      off = this.skip().map(o => [o, o.visible]),
      sh = r.shadowMap.autoUpdate;
    off.forEach(([o]) => (o.visible = false));
    r.shadowMap.autoUpdate = false;
    s.overrideMaterial = this.flat;
    r.setRenderTarget(this.d);
    r.clear();
    r.render(s, this.cam);
    s.overrideMaterial = null;
    r.shadowMap.autoUpdate = sh;
    off.forEach(([o, v]) => (o.visible = v));
    this.q.material = this.ao;
    r.setRenderTarget(this.a);
    this.q.render(r);
    this.mix.uniforms.tDiffuse.value = read.texture;
    this.q.material = this.mix;
    r.setRenderTarget(this.renderToScreen ? null : write);
    this.q.render(r);
  }
}
