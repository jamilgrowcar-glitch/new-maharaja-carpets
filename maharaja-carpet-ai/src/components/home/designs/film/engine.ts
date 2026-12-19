/*
 * Draws the 3D homepages with WebGL. No library is needed.
 * A whole scene is one list of points (builder.ts); sunlight, shadows and materials are worked out on the graphics chip.
 */
import { Builder, STRIDE, type V3 } from "./builder";
export type { V3 };

/** How a scene looks at one moment. Colours of light are strengths, not screen colours. */
export type Look = {
  /** Background from top to bottom, as screen colours 0 to 1. */
  top: V3; bottom: V3;
  sun: V3; sunCol: V3; sky: V3; ground: V3;
  /** Distance where things start to fade into the background, and where they are gone. */
  fog: [number, number];
  /** The part of the scene that gets shadows. */
  center: V3; radius: number;
  expo?: number;
  /** Houses with a ceiling: one lamp for every room. */
  rooms?: { lamp: V3; glow: number; min: V3; max: V3 }[];
  lampCol?: V3;
  /** Colour of the light that bounces around in every room. */
  tones?: V3[];
  /** The cleaning line: everything right of x = sweep is still dusty. */
  sweep?: number; dust?: number;
  /** Polished floor that shows the things standing on it. */
  mirror?: boolean;
  stars?: number;
  /** 0 to 1: things that wait for their turn move up and out of sight. */
  lift?: number;
};
export type Camera = { pos: V3; tgt: V3; f: number };
export type Key = Camera & { t: number };
/** The free part of the screen, beside or above the words: left, top, width, height from 0 to 1. */
export type Region = [number, number, number, number];
export type SceneDef = {
  build: (b: Builder) => void;
  keys: Key[];
  /** Other camera places for upright screens. */
  tall?: Key[];
  look: (t: number) => Look;
  spin?: (t: number) => number;
  region: { wide: Region; tall: Region };
};

const COMMON = `precision highp float;
uniform float uT,uSpin,uFlip,uLift;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}`;

const PLACE = `attribute vec4 aA,aB,aC,aD,aE;attribute float aF;
vec3 rotY(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(c*v.x+s*v.z,v.y,c*v.z-s*v.x);}
void place(out vec3 p,out vec3 n){p=aA.xyz;n=aB.xyz;float kd=aE.w;vec3 v=aE.xyz;float k=clamp((uT-aD.z)/max(aD.w,1e-4),0.,1.);k=k*k*(3.-2.*k);
 if(kd>.5){
 if(kd<1.5){p+=(v+vec3(0.,uLift*7.,0.))*(1.-k);if(k<=0.&&uLift>.97)p=vec3(0.,-90.,0.);}
 else if(kd<2.5)p=v+(p-v)*k;
 else if(kd<3.5)p.y=v.y+(p.y-v.y)*mix(aF,1.,k);
 else if(kd<4.5){p.x=min(p.x,v.x+aF*k);p.y*=step(.002,k);}
 else if(kd<5.5){float s=sqrt(max(1.-k,0.));p=vec3(v.x+aF*k+(p.x-v.x)*s,v.y+(p.y-v.y)*s,p.z);}
 else if(kd<6.5){p=v+rotY(p-v,aF*k);n=rotY(n,aF*k);}
 else if(kd<7.5){if(k<=0.)p=v;p.y=v.y+(p.y-v.y)*k;float a=aF+uSpin;p=v+rotY(p-v,a);n=rotY(n,a);float fr=pow(max(cos(a),0.),26.);p.z+=fr*.75;}
 else if(kd<8.5)p+=v*k;
 else if(kd<9.5)p.x=v.x+(p.x-v.x)*mix(aF,1.,k);
 else p.z=v.z+(p.z-v.z)*mix(aF,1.,k);}
 p.y*=uFlip;n.y*=uFlip;}`;

const DEPTH_VS = `${COMMON}
uniform mat4 uVP;varying float vD;${PLACE}
void main(){vec3 p,n;place(p,n);if(aA.w>12.5||aA.w==5.)p.y-=.02;gl_Position=uVP*vec4(p,1.);vD=gl_Position.z*.5+.5;}`;
const DEPTH_FS = `precision highp float;varying float vD;
void main(){vec4 c=fract(vD*vec4(1.,255.,65025.,16581375.));c-=c.yzww*vec4(1./255.,1./255.,1./255.,0.);gl_FragColor=c;}`;

const BACK_VS = `attribute vec2 aP;void main(){gl_Position=vec4(aP,.9999,1.);}`;
const BACK_FS = `precision highp float;uniform vec3 uTop,uBot;uniform vec2 uRes;uniform float uStars;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec2 u=gl_FragCoord.xy/uRes;vec3 c=mix(uBot,uTop,smoothstep(0.,1.,u.y));
 vec2 g=gl_FragCoord.xy/uRes.y*64.;vec2 id=floor(g);vec2 f=fract(g)-.5-(vec2(hash(id+4.),hash(id+9.))-.5)*.7;float s=step(.93,hash(id))*smoothstep(.09*hash(id+2.)+.02,0.,length(f));
 c+=vec3(1.,.93,.82)*s*uStars*smoothstep(.25,.8,u.y)*.8;gl_FragColor=vec4(c+(hash(gl_FragCoord.xy)-.5)/255.,1.);}`;

const ROOMS = 9;
const MAIN_VS = `${COMMON}
uniform mat4 uVP;uniform vec4 uLamp[${ROOMS}];uniform vec3 uTone[${ROOMS}];uniform vec3 uMin[${ROOMS}];uniform vec3 uMax[${ROOMS}];
varying vec4 vP,vN,vC,vLamp;varying vec3 vTone,vMin,vMax;varying vec2 vUv;${PLACE}
void main(){vec3 p,n;place(p,n);int z=int(aB.w+.5);vP=vec4(p,aA.w);vN=vec4(n,aC.w);vC=vec4(aC.rgb,aB.w);vUv=aD.xy;vLamp=uLamp[z];vTone=uTone[z];vMin=uMin[z];vMax=uMax[z];gl_Position=uVP*vec4(p,1.);}`;

const MAIN_FS = `#extension GL_OES_standard_derivatives : enable
${COMMON}
varying vec4 vP,vN,vC,vLamp;varying vec3 vTone,vMin,vMax;varying vec2 vUv;
uniform sampler2D uAtlas,uSunMap,uSkyMap;uniform mat4 uSunVP,uSkyVP;
uniform vec3 uEye,uSun,uSunCol,uSky,uGround,uLampCol,uTop,uBot,uCenter;uniform vec2 uRes,uFog;uniform float uBias,uSweep,uDust,uExpo,uFloorA,uIndoor,uTexel,uDepth;
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<3;i++){s+=a*noise(p);p=p*2.07+11.;a*=.5;}return s;}
float unpack(vec4 c){return dot(c,vec4(1.,1./255.,1./65025.,1./16581375.));}
float lit(vec2 u,float z){return step(z,unpack(texture2D(uSunMap,u)));}
float sunlight(vec3 p,vec3 n){vec4 q=uSunVP*vec4(p+n*uBias,1.);vec3 s=q.xyz*.5+.5;if(s.x<.004||s.x>.996||s.y<.004||s.y>.996)return 1.;s.z-=.0016;
 vec2 g=s.xy/uTexel-.5;vec2 f=fract(g);vec2 b=(floor(g)+.5)*uTexel;float o=0.;
 for(int i=-1;i<=2;i++)for(int j=-1;j<=2;j++){vec2 w=vec2(i==-1?1.-f.x:(i==2?f.x:1.),j==-1?1.-f.y:(j==2?f.y:1.));o+=w.x*w.y*lit(b+vec2(float(i),float(j))*uTexel,s.z);}
 return o/9.;}
float opensky(vec3 p,vec3 n){vec4 q=uSkyVP*vec4(p+n*.05,1.);vec3 s=q.xyz*.5+.5;if(s.x<.004||s.x>.996||s.y<.004||s.y>.996)return 1.;float o=0.;float a=hash(gl_FragCoord.xy)*6.28;
 for(int i=0;i<10;i++){float r=(float(i)+.6)/10.;a+=2.4;vec2 d=vec2(cos(a),sin(a))*r*.66/uDepth;float h=(s.z-unpack(texture2D(uSkyMap,s.xy+d)))*uDepth;o+=smoothstep(.015,.16,h)/(1.+max(h-.3,0.)*1.3)*(1.15-r*.5);}
 return 1.-clamp(o/8.6,0.,1.)*.82;}
vec3 cell(float c,vec2 u){vec2 id=vec2(mod(c,4.),floor(c/4.+.01));u=clamp(u,0.,1.)*vec2(.984,.984)+.008;vec3 t=texture2D(uAtlas,vec2((id.x+u.x)/4.,(id.y+1.-u.y)/4.)).rgb;return pow(t,vec3(2.2));}
vec3 tone(vec3 c){c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.84);return pow(clamp(c,0.,1.),vec3(1./2.2));}
void main(){
 vec3 p=vP.xyz;vec3 n=normalize(vN.xyz);vec3 v=normalize(uEye-p);if(dot(n,v)<0.)n=-n;float m=floor(vP.w+.5),ce=floor(vN.w+.5);
 vec3 alb=vC.rgb;float gloss=0.,fuzz=0.,thin=0.;vec2 fw=fwidth(vUv);float fine=max(fw.x,fw.y);
 vec3 bg=mix(uBot,uTop,smoothstep(0.,1.,gl_FragCoord.y/uRes.y));
 if(m==6.){gl_FragColor=vec4(tone(alb*(.35+vLamp.w*3.2)*uExpo),1.);return;}
 if(m==0.){alb*=.96+.08*fbm(vUv*3.);}
 else if(m==1.){float g=fbm(vec2(vUv.x*1.1,vUv.y*19.)+vUv.y);float l=noise(vec2(vUv.x*2.2,vUv.y*130.));alb*=.74+.42*g+.12*(l-.5)*(1.-smoothstep(.002,.008,fine));gloss=.28;}
 else if(m==2.){vec2 w=vUv*260.;float t=sin(w.x)*sin(w.y);alb*=.93+.12*fbm(vUv*9.)+.09*t*(1.-smoothstep(.002,.007,fine));fuzz=1.;}
 else if(m==3.){alb=cell(ce,vUv);gloss=.08;}
 else if(m==4.){gloss=1.;}
 else if(m==5.){float f=pow(1.-abs(dot(n,v)),3.);alb*=.8;gloss=1.;alb+=pow(bg,vec3(2.2))*(.25+.5*f)*.6;}
 else if(m==7.){float a=noise(p.xz*95.),b=noise(p.xz*31.+4.);alb*=.42+.75*a*(1.-smoothstep(.0,.05,fine*.6))+.38*smoothstep(.0,.05,fine*.6)+.34*b;n=normalize(n+vec3(a-.5,0.,b-.5)*.8);fuzz=1.;}
 else if(m==8.){vec2 q=vUv/.6;vec2 g=abs(fract(q)-.5);vec2 k=fwidth(q)+.004;float l=max(smoothstep(.5-k.x*1.5,.5-k.x*.4,g.x),smoothstep(.5-k.y*1.5,.5-k.y*.4,g.y));alb*=(.9+.14*fbm(vUv*2.5+hash(floor(q))*8.)+.05*hash(floor(q)))*(1.-.3*l*(1.-smoothstep(.02,.12,max(k.x,k.y))));gloss=.7;}
 else if(m==9.){vec2 q=vUv/vec2(.46,.62);q.x+=.5*mod(floor(q.y),2.);vec2 f=fract(q)-vec2(.5,.36);float r=length(f*vec2(1.,f.y>0.?1.:0.)*vec2(.46,.62)/.46);float e=fwidth(r)*1.4+.004;float l=0.;for(int i=0;i<3;i++){float R=.43-float(i)*.13;l=max(l,1.-smoothstep(.018,.018+e,abs(r-R)));}alb=mix(alb,alb*1.9+.10,l*.8);}
 else if(m==10.){alb=cell(ce,vUv);float a=noise(p.xz*240.);alb*=.9+.2*a*(1.-smoothstep(.0,.004,fine*.6));fuzz=1.;}
 else if(m==11.){alb*=.78+.4*fbm(vUv*2.2)+.08*noise(vUv*60.);}
 else if(m==12.){thin=1.;alb*=.8+.4*vUv.x;}
 float dusty=0.,line=0.;if(uDust>0.&&m<12.5){dusty=smoothstep(uSweep-.25,uSweep+.1,p.x)*uDust;alb=mix(alb,vec3(.30,.265,.22)*(.7+.5*fbm(p.xz*3.+p.y*2.)),dusty*(.22+.42*max(n.y,0.)));gloss*=1.-dusty;line=exp(-pow((p.x-uSweep)*7.,2.))*uDust*step(m,12.5);}
 float occ=1.,sh=1.;float nl=dot(n,uSun);
 if(uIndoor<.5)occ=opensky(p,n);else if(vC.a>.5){vec3 a=p-vMin,b=vMax-p;occ=(1.-.42*exp(-a.x*4.5))*(1.-.42*exp(-b.x*4.5))*(1.-.42*exp(-a.y*5.))*(1.-.35*exp(-b.y*4.))*(1.-.42*exp(-a.z*4.5));}
 if(uFlip>0.)sh=nl>-.3?sunlight(p,n):0.;else sh=.8;
 nl=mix(max(nl,0.),max((nl+.4)/1.4,0.),max(thin*.8,fuzz*.35));
 vec3 amb=mix(uGround,uSky,n.y*.5+.5)*vTone*occ;vec3 key=uSunCol*nl*sh;if(uIndoor>.5)key*=vC.a>.5?vLamp.w:.16;
 vec3 c=alb*(amb+key);
 if(uIndoor>.5){vec3 l=vLamp.xyz-p;float d=dot(l,l);c+=alb*uLampCol*vLamp.w*occ/(1.+d*.42)*(.3+.7*max(dot(n,normalize(l)),0.))*step(.5,vC.a);}
 if(m==3.)c=alb*mix(1.12,clamp(dot(amb+key,vec3(.42)),0.,1.3),.4);vec3 h=normalize(v+uSun);float fr=pow(1.-max(dot(n,v),0.),4.);
 c+=gloss*(uSunCol*sh*pow(max(dot(n,h),0.),70.)*.22+(uSky*vTone)*occ*(.035+.3*fr));c+=alb*fuzz*pow(1.-max(dot(n,v),0.),3.)*(amb*.9+key*.25);c+=line*vec3(1.,.97,.88)*.55;
 vec3 o=tone(c*uExpo);float f=smoothstep(uFog.x,uFog.y,distance(p.xz,uCenter.xz));if(m==13.)f=max(f,0.);o=mix(o,bg,f);
 gl_FragColor=vec4(o+(hash(gl_FragCoord.xy)-.5)/255.,m==13.?uFloorA+(1.-uFloorA)*max(f,fr*-1.+0.):1.);}`;

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** From metres to the screen. The target lies in the middle of `region`, and `f` is measured against the size of that region. */
function perspective(cam: Camera, region: Region, w: number, h: number) {
  const z = unit(sub(cam.pos, cam.tgt)), x = unit(cross(Math.abs(z[1]) > 0.995 ? [0, 0, -1] : [0, 1, 0], z)), y = cross(z, x);
  const F = cam.f * Math.min(region[2] * w, region[3] * h * 1.45), fx = (2 * F) / w, fy = (2 * F) / h, ox = 2 * (region[0] + region[2] / 2) - 1, oy = 1 - 2 * (region[1] + region[3] / 2);
  const n = 0.08, far = 90, A = (far + n) / (far - n), B = (-2 * far * n) / (far - n), r = [x, y, z].map((a) => [a[0], a[1], a[2], -dot(a, cam.pos)]), m = new Float32Array(16);
  for (let c = 0; c < 4; c++) { const D = -r[2][c]; m[c * 4] = fx * r[0][c] + ox * D; m[c * 4 + 1] = fy * r[1][c] + oy * D; m[c * 4 + 2] = A * D + (c === 3 ? B : 0); m[c * 4 + 3] = D; }
  return m;
}
/** Where the line through a point of the screen meets the upright plane at `plane` metres. */
export function pick(cam: Camera, region: Region, w: number, h: number, px: number, py: number, plane: number): [number, number] {
  const z = unit(sub(cam.pos, cam.tgt)), x = unit(cross([0, 1, 0], z)), y = cross(z, x), F = cam.f * Math.min(region[2] * w, region[3] * h * 1.45);
  const a = (px - (region[0] + region[2] / 2) * w) / F, b = ((region[1] + region[3] / 2) * h - py) / F, d: V3 = [0, 1, 2].map((i) => x[i] * a + y[i] * b - z[i]) as V3, k = (plane - cam.pos[2]) / d[2];
  return [cam.pos[0] + d[0] * k, cam.pos[1] + d[1] * k];
}
/** Parallel view along a direction, for shadows. Moves in whole points, so shadows do not shimmer. */
function parallel(dir: V3, c: V3, r: number, deep: number, size: number) {
  const z = unit(dir), x = unit(cross(Math.abs(z[1]) > 0.98 ? [0, 0, -1] : [0, 1, 0], z)), y = cross(z, x), step = (2 * r) / size;
  const px = Math.round(dot(x, c) / step) * step, py = Math.round(dot(y, c) / step) * step, pz = dot(z, c), m = new Float32Array(16);
  for (let k = 0; k < 3; k++) { m[k * 4] = x[k] / r; m[k * 4 + 1] = y[k] / r; m[k * 4 + 2] = -z[k] / deep; }
  m[12] = -px / r; m[13] = -py / r; m[14] = pz / deep; m[15] = 1;
  return m;
}

/** A smooth path through all camera places. */
export function path(keys: Key[], t: number): Camera {
  const N = keys.length, flat = (k: Key) => [...k.pos, ...k.tgt, k.f];
  let i = 0; while (i < N - 2 && t > keys[i + 1].t) i++;
  const slope = (k: number) => {
    if (k === 0 || k === N - 1) return flat(keys[k]).map(() => 0);
    const a = keys[k].t - keys[k - 1].t, b = keys[k + 1].t - keys[k].t, p = flat(keys[k - 1]), q = flat(keys[k + 1]);
    return flat(keys[k]).map((v, j) => { const l = (v - p[j]) / a, r = (q[j] - v) / b; return l * r <= 0 ? 0 : (l * b + r * a) / (a + b); });
  };
  const h = keys[i + 1].t - keys[i].t, s = Math.min(1, Math.max(0, (t - keys[i].t) / h)), s2 = s * s, s3 = s2 * s, A = flat(keys[i]), B = flat(keys[i + 1]), a = slope(i), b = slope(i + 1);
  const o = A.map((v, j) => (2 * s3 - 3 * s2 + 1) * v + (s3 - 2 * s2 + s) * h * a[j] + (3 * s2 - 2 * s3) * B[j] + (s3 - s2) * h * b[j]);
  return { pos: [o[0], o[1], o[2]], tgt: [o[3], o[4], o[5]], f: o[6] };
}

export function loadImage(src: string) {
  return new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
}

type Program = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null>; a: Record<string, number> };
export type Frame = { t: number; spin: number; cam: Camera; region: Region; w: number; h: number; scale: number };
export type Engine = { draw: (f: Frame) => void; stop: () => void };

/** Prepares a scene on a canvas. Rejects when the browser cannot draw 3D; the page then shows the picture. */
export async function start(canvas: HTMLCanvasElement, def: SceneDef, atlas: string): Promise<Engine> {
  const gl = canvas.getContext("webgl", { antialias: true, alpha: false, powerPreference: "high-performance" });
  if (!gl || !gl.getExtension("OES_standard_derivatives") || !gl.getExtension("OES_element_index_uint")) throw new Error("no 3D");
  const image = await loadImage(atlas);
  const prepared = ([[DEPTH_VS, DEPTH_FS], [BACK_VS, BACK_FS], [MAIN_VS, MAIN_FS]] as const).map(([vs, fs]) => {
    const p = gl.createProgram()!, shaders = ([[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const).map(([type, src]) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s; });
    gl.linkProgram(p);
    return { p, shaders };
  });
  // The graphics chip prepares the drawing programs beside the page, so scrolling never stops for it.
  const beside = gl.getExtension("KHR_parallel_shader_compile");
  if (beside) while (!gl.isContextLost() && prepared.some(({ p }) => !gl.getProgramParameter(p, beside.COMPLETION_STATUS_KHR))) await new Promise((r) => setTimeout(r, 40));
  const [depth, back, main] = prepared.map(({ p, shaders }): Program => {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(shaders.map((s) => gl.getShaderInfoLog(s)).join(" ") + gl.getProgramInfoLog(p));
    const u: Program["u"] = {}, a: Program["a"] = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i)!.name; u[n.replace("[0]", "")] = gl.getUniformLocation(p, n); }
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i++) { const n = gl.getActiveAttrib(p, i)!.name; a[n] = gl.getAttribLocation(p, n); }
    return { p, u, a };
  });
  const b = new Builder(); def.build(b);
  const count = b.i.length, floor = b.floorFrom < 0 ? count : b.floorFrom;
  const buffer = (type: number, data: BufferSource) => { const x = gl.createBuffer(); gl.bindBuffer(type, x); gl.bufferData(type, data, gl.STATIC_DRAW); return x; };
  const points = buffer(gl.ARRAY_BUFFER, new Float32Array(b.v)), order = buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(b.i)), full = buffer(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]));
  b.v = []; b.i = [];

  const small = Math.min(window.innerWidth, window.innerHeight) < 600, size = small ? 1024 : 2048, aniso = gl.getExtension("EXT_texture_filter_anisotropic");
  const photo = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, photo); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  const maps = [0, 1].map(() => {
    const t = gl.createTexture(), f = gl.createFramebuffer(), d = gl.createRenderbuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, size, size); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
    return { t, f };
  });
  [photo, maps[0].t, maps[1].t].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });

  const attach = (pr: Program) => {
    gl.useProgram(pr.p); gl.bindBuffer(gl.ARRAY_BUFFER, points); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order);
    ([["aA", 4, 0], ["aB", 4, 4], ["aC", 4, 8], ["aD", 4, 12], ["aE", 4, 16], ["aF", 1, 20]] as const).forEach(([n, c, o]) => { const l = pr.a[n]; if (l !== undefined && l >= 0) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, c, gl.FLOAT, false, STRIDE * 4, o * 4); } });
  };
  const detach = (pr: Program) => Object.values(pr.a).forEach((l) => l >= 0 && gl.disableVertexAttribArray(l));
  const flatOf = (list: V3[], fill: V3) => { const o = new Float32Array(ROOMS * 3); for (let i = 0; i < ROOMS; i++) o.set(list[i] ?? fill, i * 3); return o; };

  return {
    draw({ t, spin, cam, region, w, h, scale }) {
      if (gl.isContextLost()) return;
      const W = Math.max(1, Math.round(w * scale)), H = Math.max(1, Math.round(h * scale)); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      const l = def.look(t), sun = unit(l.sun), deep = l.radius * 2.2, views = [parallel(sun, l.center, l.radius, deep, size), parallel([0, 1, 0], l.center, l.radius, deep, size)];
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); attach(depth); gl.uniform1f(depth.u.uT, t); gl.uniform1f(depth.u.uSpin, spin); gl.uniform1f(depth.u.uFlip, 1); gl.uniform1f(depth.u.uLift, l.lift ?? 0); gl.clearColor(1, 1, 1, 1); gl.viewport(0, 0, size, size);
      maps.forEach((m, i) => { if (i === 1 && l.rooms) return; gl.bindFramebuffer(gl.FRAMEBUFFER, m.f); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(depth.u.uVP, false, views[i]); gl.drawElements(gl.TRIANGLES, floor, gl.UNSIGNED_INT, 0); });
      detach(depth); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      gl.disable(gl.DEPTH_TEST); gl.useProgram(back.p); gl.bindBuffer(gl.ARRAY_BUFFER, full); gl.enableVertexAttribArray(back.a.aP); gl.vertexAttribPointer(back.a.aP, 2, gl.FLOAT, false, 0, 0);
      gl.uniform3fv(back.u.uTop, l.top); gl.uniform3fv(back.u.uBot, l.bottom); gl.uniform2f(back.u.uRes, W, H); gl.uniform1f(back.u.uStars, l.stars ?? 0); gl.drawArrays(gl.TRIANGLES, 0, 3); detach(back); gl.enable(gl.DEPTH_TEST);

      attach(main); const u = main.u;
      gl.uniform1i(u.uAtlas, 0); gl.uniform1i(u.uSunMap, 1); gl.uniform1i(u.uSkyMap, 2); gl.uniformMatrix4fv(u.uSunVP, false, views[0]); gl.uniformMatrix4fv(u.uSkyVP, false, views[1]); gl.uniformMatrix4fv(u.uVP, false, perspective(cam, region, w, h));
      gl.uniform1f(u.uT, t); gl.uniform1f(u.uSpin, spin); gl.uniform3fv(u.uEye, cam.pos); gl.uniform3fv(u.uSun, sun); gl.uniform3fv(u.uSunCol, l.sunCol); gl.uniform3fv(u.uSky, l.sky); gl.uniform3fv(u.uGround, l.ground); gl.uniform3fv(u.uLampCol, l.lampCol ?? [0, 0, 0]);
      gl.uniform3fv(u.uTop, l.top); gl.uniform3fv(u.uBot, l.bottom); gl.uniform3fv(u.uCenter, l.center); gl.uniform2f(u.uRes, W, H); gl.uniform2fv(u.uFog, l.fog); gl.uniform1f(u.uSweep, l.sweep ?? 99); gl.uniform1f(u.uDust, l.dust ?? 0); gl.uniform1f(u.uExpo, l.expo ?? 1);
      gl.uniform1f(u.uIndoor, l.rooms ? 1 : 0); gl.uniform1f(u.uTexel, 1 / size); gl.uniform1f(u.uBias, (l.radius / size) * 8); gl.uniform1f(u.uDepth, deep * 2);
      const lamps = new Float32Array(ROOMS * 4); for (let i = 1; i < ROOMS; i++) { const r = l.rooms?.[i - 1]; lamps.set(r ? [...r.lamp, r.glow] : [0, 0, 0, 1], i * 4); } lamps[3] = 1; gl.uniform4fv(u.uLamp, lamps);
      gl.uniform3fv(u.uTone, flatOf(l.tones ?? [], [1, 1, 1])); gl.uniform3fv(u.uMin, flatOf([[-99, -99, -99], ...(l.rooms ?? []).map((r) => r.min)], [-99, -99, -99])); gl.uniform3fv(u.uMax, flatOf([[99, 99, 99], ...(l.rooms ?? []).map((r) => r.max)], [99, 99, 99]));
      gl.uniform1f(u.uFloorA, 1); gl.uniform1f(u.uLift, l.lift ?? 0);
      if (l.mirror) {
        gl.uniform1f(u.uFlip, -1); gl.drawElements(gl.TRIANGLES, floor, gl.UNSIGNED_INT, 0); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniform1f(u.uFlip, 1);
        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1f(u.uFloorA, 0.8); gl.drawElements(gl.TRIANGLES, count - floor, gl.UNSIGNED_INT, floor * 4); gl.disable(gl.BLEND); gl.uniform1f(u.uFloorA, 1);
        gl.drawElements(gl.TRIANGLES, floor, gl.UNSIGNED_INT, 0);
      } else { gl.uniform1f(u.uFlip, 1); gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0); }
      detach(main);
    },
    stop() { gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}
