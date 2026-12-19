/*
 * The 3D carpet of the "Cinematic carpet" design: a real carpet-shaped surface that rolls and unrolls.
 * The room has the same size and the same camera position as the photo public/design-scenes/room.webp, so the last
 * 3D picture and the photo lie exactly on top of each other. All lengths are in metres.
 */
import { loadImage, type V3 } from "./engine";
import { ease, type Painter } from "./run";

const LENGTH = 3;

/** Place of the camera, and where the middle of the picture lies (sx, sy). */
type Cam = { pos: V3; tgt: V3; f: number; sx: number; sy: number };
type Box = { x: number; y: number; w: number; h: number };
export type CarpetShot = { cam: Cam; box: Box; vw: number; vh: number; unrolled: number; day: number; pile: number; tint?: V3; tintAmount?: number };

/* The camera of the photo, worked out from the four carpet corners in it. */
const PHOTO: Cam = { pos: [0, 1.191, 2.516], tgt: [0, 1.191, -2.95], f: 0.752, sx: 0, sy: 0.1124 };
const COMMON = [
  "precision highp float;",
  "uniform float uD,uDay,uTime;uniform vec3 uEye;uniform vec3 uLight;",
  "const float L=3.0,W=2.0,X0=-1.5,Z0=-2.0,H=0.028,RI=0.034,TH=0.017,PI=3.14159265;",
  "float rollR(){return sqrt(RI*RI+(L-uD)*H/PI);}",
  "float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}",
  "float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}",
  "float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*noise(p);p=p*2.03+17.;a*=.5;}return s;}",
  /* Sun through the tall window on the right. */
  "float beam(vec3 p){float t=(3.4-p.x)/uLight.x;vec2 w=vec2(p.z+uLight.z*t,p.y+uLight.y*t);",
  " float s=.10+.035*t;float open=mix(.62,1.15,uDay);",
  " float m=smoothstep(-.85-open-s,-.85-open+s,w.x)*(1.-smoothstep(-.85+open-s,-.85+open+s,w.x));",
  " float top=mix(3.75,3.05,uDay);m*=smoothstep(.1-s,.1+s,w.y)*(1.-smoothstep(top-s,top+s,w.y));",
  " float bar=.035+.02*t;m*=1.-.5*(1.-smoothstep(0.,bar+s*.55,abs(w.x+.85)));return m;}",
  /* Shadow of the roll. */
  "float rollShadow(vec3 p){float R=rollR();if(uD>=L-.002)return 1.;vec2 c=vec2(X0+uD,R)-p.xy;vec2 l=normalize(uLight.xy);",
  " float along=dot(c,l);float dist=abs(c.x*l.y-c.y*l.x);float tt=along/length(uLight.xy);float z=p.z+uLight.z*tt;",
  " float soft=.02+.10*clamp(along,0.,1.5);float s=1.-smoothstep(R-soft,R+soft*.6,dist);",
  " s*=smoothstep(Z0-soft,Z0+soft,z)*(1.-smoothstep(Z0+W-soft,Z0+W+soft,z))*smoothstep(-R*.2,R*.9,along);return 1.-s;}",
  "float contact(vec3 p){float R=rollR();float a=1.;if(uD<L-.002){float x=(p.x-X0-uD)/R;float z=max(max(Z0-p.z,p.z-Z0-W),0.)/R;a*=1.-.72*exp(-x*x*1.6-z*z*3.);}return a;}",
  "vec3 tone(vec3 c){c*=1.02;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}",
  "vec3 keyCol(){return mix(vec3(2.5,1.75,1.15),vec3(2.35,1.86,1.32),uDay);}",
  "vec3 ambient(vec3 n){vec3 up=mix(vec3(.085,.125,.19),vec3(.40,.385,.36),uDay);vec3 dn=mix(vec3(.03,.04,.06),vec3(.26,.23,.20),uDay);return mix(dn,up,n.y*.5+.5)+vec3(.10,.075,.05)*max(n.x,0.)*(.4+uDay);}",
  "float dither(vec2 f){return (hash(f)-.5)/255.;}"
].join("\n");

const ROOM_VS = "attribute vec3 aP;attribute vec3 aN;uniform mat4 uVP;varying vec3 vP,vN;void main(){vP=aP;vN=aN;gl_Position=uVP*vec4(aP,1.);}";
const ROOM_FS = [
  COMMON,
  "varying vec3 vP,vN;uniform sampler2D uWall;",
  "void main(){vec3 n=normalize(vN);vec3 alb;float gloss=0.;float ao=1.;",
  " if(n.y>.5){vec2 q=vec2(vP.x+.35,vP.z+.05)/vec2(.92,.92);vec2 g=abs(fract(q)-.5);vec2 fw=fwidth(q)+.0022;",
  "  float line=max(smoothstep(.5-fw.x*1.6,.5-fw.x*.3,g.x),smoothstep(.5-fw.y*1.6,.5-fw.y*.3,g.y));",
  "  float tile=hash(floor(q)+3.);float m=fbm(vP.xz*2.6+tile*9.);float v=fbm(vP.xz*vec2(14.,9.)+m*3.);",
  "  alb=mix(vec3(.47,.395,.315),vec3(.56,.485,.395),m)*(.93+.1*v+.05*tile);alb*=1.-.32*line*(1.-smoothstep(.004,.03,max(fw.x,fw.y)));gloss=.5+.5*v;",
  "  vec2 e=vec2(max(max(X0-vP.x,vP.x-X0-uD),0.),max(max(Z0-vP.z,vP.z-Z0-W),0.));float dd=length(e);if(uD>.01)ao*=1.-.55*exp(-dd*26.);ao*=contact(vP);",
  "  ao*=1.-.45*exp(-max(vP.z+2.95,0.)*3.2);ao*=1.-.4*exp(-max(vP.x+2.4,0.)*3.2);",
  " }else{vec2 w=abs(n.z)>.5?vP.xy:vP.zy+vec2(7.,0.);alb=pow(texture2D(uWall,vec2(w.x*.42,.96-w.y*.30)).rgb,vec3(2.2))*mix(1.9,3.9,uDay);",
  "  ao*=1.-.4*exp(-vP.y*3.);ao*=1.-.4*exp(-min(abs(vP.x+2.4)+step(abs(n.z),.5)*9.,abs(vP.z+2.95)+step(.5,abs(n.z))*9.)*3.);}",
  " float b=beam(vP);float sh=n.y>.5?rollShadow(vP):1.;float nl=max(dot(n,uLight),0.);",
  " vec3 c=alb*(ambient(n)*ao+keyCol()*b*sh*nl*mix(.55,1.,uDay));",
  " if(gloss>0.){vec3 v=normalize(uEye-vP);vec3 h=normalize(v+uLight);float fr=pow(1.-max(v.y,0.),4.);",
  "  c+=keyCol()*b*sh*pow(max(h.y,0.),60.)*.10*gloss;c+=mix(vec3(.018,.032,.05),vec3(.06,.08,.10),uDay)*fr*ao*gloss;}",
  " float far=smoothstep(1.6,6.5,distance(uEye,vP));c*=1.-mix(.45,.0,uDay)*far;",
  " gl_FragColor=vec4(tone(c)+dither(gl_FragCoord.xy),1.);}"
].join("\n");

const RUG_VS = [
  COMMON,
  "attribute vec3 aS;attribute float aK;uniform mat4 uVP;uniform float uShell,uPile;varying vec3 vP,vN;varying vec2 vUv;varying float vK,vRoll;",
  "void main(){float s=aS.x*L;float o=aS.z*TH+uShell*uPile;float a=s-uD;float R=rollR();vec2 p,n;vRoll=0.;",
  " if(a<=0.){p=vec2(X0+s,o);n=vec2(0.,1.);}",
  " else{float r=sqrt(max(R*R-H*a/PI,1e-5));float th=(R-r)*2.*PI/H;vec2 e=vec2(sin(th),-cos(th));p=vec2(X0+uD,R)+e*(r-o);n=-e;vRoll=th;}",
  " vK=aK;vec3 nn=vec3(n,0.);if(aK<.5)nn=-nn;if(aK>1.5&&aK<2.5)nn=vec3(0.,0.,aS.y*2.-1.);if(aK>2.5){vec3 t=vec3(n.y,-n.x,0.);nn=t*(aS.x*2.-1.);}",
  " vP=vec3(p,Z0+aS.y*W);vN=nn;vUv=vec2(aS.y,aS.x);gl_Position=uVP*vec4(vP,1.);}"
].join("\n");
const RUG_FS = [
  COMMON,
  "varying vec3 vP,vN;varying vec2 vUv;varying float vK,vRoll;uniform sampler2D uTex;uniform float uShell,uPile,uTint;uniform vec3 uTintCol;",
  "vec3 dye(vec3 c){float m=max(c.r,1e-3);float red=(c.r-max(c.g,c.b))/m;float w=smoothstep(.34,.62,red)*uTint;float l=dot(c,vec3(.45,.4,.15));return mix(c,uTintCol*l*5.2+c.g*.25,w);}",
  "vec3 tex(vec2 uv){return dye(pow(texture2D(uTex,.002+uv*.996).rgb,vec3(2.2)));}",
  "void main(){vec3 n=normalize(vN);vec3 alb;float occ=1.;float fuzz=0.;vec2 m=vec2(vUv.y*L,vUv.x*W);",
  " if(vK<.5){vec3 c=tex(vUv);vec2 k=m*260.;float fw=max(fwidth(k.x),fwidth(k.y));float kn=(.5+.5*sin(k.x*3.14159))*(.6+.4*sin(k.y*3.14159));kn=mix(kn,.5,smoothstep(.5,1.6,fw));",
  "  alb=mix(vec3(dot(c,vec3(.33))),c,.78);alb=mix(alb,vec3(.50,.40,.28),.34)*(.72+.42*kn)*.92;alb*=.92+.16*noise(m*vec2(3.,40.));}",
  " else if(vK<1.5){float N=520.;vec2 g=m*N;vec2 id=floor(g);float r1=hash(id),r2=hash(id+71.);",
  "  if(uShell>0.){vec2 lean=vec2(sin(m.x*11.+m.y*5.),sin(m.y*9.-m.x*7.+1.7))*.3+vec2(r1-.5,r2-.5)*.5;vec2 f=fract(g)-.5-lean*uShell*.55;",
  "   float top=.55+.45*hash(id+13.);float rad=.62*(1.-.62*uShell/top);if(uShell>top||dot(f,f)>rad*rad)discard;occ=mix(.34,1.14,uShell*uShell);",
  "   alb=tex(vec2((id.y+.5)/N/W,(id.x+.5)/N/L));alb*=.70+.52*r2;alb*=.86+.28*noise(m*38.);n=normalize(n+vec3(f.x,0.,f.y)*.9+vec3(r1-.5,0.,r2-.5)*.5);}",
  "  else{alb=tex(vUv);float fw=fwidth(g.x)+fwidth(g.y);float t=mix(noise(g*.9),.5,smoothstep(.9,2.6,fw));occ=.84+.32*t;occ*=mix(1.,.55,smoothstep(0.,.004,uPile));alb*=.95+.1*noise(m*5.);}",
  "  fuzz=1.;}",
  " else{float k=vK<2.5?m.x:m.y;alb=vec3(.60,.50,.36)*(.7+.3*smoothstep(-.6,.6,sin(k*900.)));}",
  " vec3 v=normalize(uEye-vP);if(dot(n,v)<0.&&vK>1.5)n=-n;",
  " float b=beam(vP);float sh=1.,ao=1.;",
  " if(vRoll<.35){sh=rollShadow(vP);float R=rollR();float x=(vP.x-X0-uD)/R;if(uD<L-.002)ao=1.-.62*exp(-x*x*2.2);}",
  " else{float R=rollR();float turns=vRoll/(2.*PI);if(turns>1.&&vK<1.5)ao=.12;if(vK>1.5)ao=mix(.95,.5,clamp(turns/5.,0.,1.));ao*=mix(.35,1.,smoothstep(-.05,.9,vP.y/R));if(vK>.5&&vK<1.5)ao*=.4;}",
  " float nl=max(dot(n,uLight),0.);float wrap=max((dot(n,uLight)+.25)/1.25,0.);nl=mix(nl,wrap,.5);",
  " alb*=mix(1.,.86,uDay);vec3 c=alb*(ambient(n)*ao*occ+keyCol()*b*sh*nl*occ*mix(.62,1.,uDay));",
  " float rim=pow(1.-max(dot(n,v),0.),3.);c+=alb*rim*fuzz*(ambient(n)*.8+keyCol()*b*sh*.12)*ao;",
  " gl_FragColor=vec4(tone(c)+dither(gl_FragCoord.xy),1.);}"
].join("\n");

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** From room to screen. `box` is where the 16:9 picture lies on the screen; the photo uses the same box, which is why both match. */
function viewProjection({ cam, box, vw, vh }: CarpetShot) {
  const z = unit(sub(cam.pos, cam.tgt)), x = unit(cross(Math.abs(z[1]) > 0.995 ? [0, 0, -1] : [0, 1, 0], z)), y = cross(z, x);
  const fx = (2 * cam.f * box.w) / vw, fy = (2 * cam.f * box.w) / vh, ox = (2 * (box.x + box.w / 2 + cam.sx * box.w)) / vw - 1, oy = 1 - (2 * (box.y + box.h / 2 - cam.sy * box.w)) / vh;
  const n = 0.02, f = 30, A = (f + n) / (f - n), B = (-2 * f * n) / (f - n), r = [x, y, z].map((a) => [a[0], a[1], a[2], -dot(a, cam.pos)]), m = new Float32Array(16);
  for (let c = 0; c < 4; c++) { const D = -r[2][c]; m[c * 4] = fx * r[0][c] + ox * D; m[c * 4 + 1] = fy * r[1][c] + oy * D; m[c * 4 + 2] = A * D + (c === 3 ? B : 0); m[c * 4 + 3] = D; }
  return m;
}

function rugMesh(ns: number, nu: number) {
  const v: number[] = [], idx: number[] = [];
  const grid = (a: number, b: number, at: (i: number, j: number) => V3, kind: number) => {
    const base = v.length / 4;
    for (let i = 0; i <= a; i++) for (let j = 0; j <= b; j++) v.push(...at(i / a, j / b), kind);
    for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { const k = base + i * (b + 1) + j; idx.push(k, k + 1, k + b + 1, k + 1, k + b + 2, k + b + 1); }
  };
  grid(ns, nu, (s, u) => [s, u, 1], 1);
  const top = idx.length;
  grid(ns, nu, (s, u) => [s, u, 0], 0);
  for (const u of [0, 1]) grid(ns, 1, (s, o) => [s, u, o], 2);
  for (const s of [0, 1]) grid(1, nu, (o, u) => [s, u, o], 3);
  return { v: new Float32Array(v), i: new Uint32Array(idx), top };
}
function roomMesh() {
  const v: number[] = [], quad = (a: V3, b: V3, c: V3, d: V3, n: V3) => { for (const p of [a, b, c, a, c, d]) v.push(...p, ...n); };
  const xl = -2.4, xr = 4.2, zb = -2.95, zf = 7, h = 14;
  quad([xl, 0, zb], [xr, 0, zb], [xr, 0, zf], [xl, 0, zf], [0, 1, 0]); quad([xl, 0, zb], [xr, 0, zb], [xr, h, zb], [xl, h, zb], [0, 0, 1]);
  quad([xl, 0, zf], [xl, 0, zb], [xl, h, zb], [xl, h, zf], [1, 0, 0]); quad([xr, 0, zf], [xr, 0, zb], [xr, h, zb], [xr, h, zf], [-1, 0, 0]);
  return new Float32Array(v);
}

export type Carpet = { resize: (w: number, h: number, scale: number) => void; draw: (s: CarpetShot) => void; stop: () => void };

/** Makes a carpet on a canvas. Rejects when the browser has no 3D; the page then shows a picture. */
export async function carpet(canvas: HTMLCanvasElement): Promise<Carpet> {
  const gl = canvas.getContext("webgl", { antialias: true, alpha: false, powerPreference: "high-performance" });
  if (!gl || !gl.getExtension("OES_standard_derivatives") || !gl.getExtension("OES_element_index_uint")) throw new Error("no 3D");
  const pictures = await Promise.all(["carpet", "wall"].map((n) => loadImage(`/design-scenes/${n}.webp`)));
  const prepared = [[ROOM_VS, ROOM_FS], [RUG_VS, RUG_FS]].map(([vs, fs]) => {
    const p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, "#extension GL_OES_standard_derivatives : enable\n" + fs]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p);
    return p;
  });
  const beside = gl.getExtension("KHR_parallel_shader_compile");
  if (beside) while (!gl.isContextLost() && prepared.some((p) => !gl.getProgramParameter(p, beside.COMPLETION_STATUS_KHR))) await new Promise((r) => setTimeout(r, 40));
  const [room, rug] = prepared.map((p) => {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "program");
    const u: Record<string, WebGLUniformLocation | null> = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i)!.name; u[n] = gl.getUniformLocation(p, n); }
    return { p, u };
  });
  const mesh = rugMesh(420, 24), buffer = (type: number, data: BufferSource) => { const b = gl.createBuffer(); gl.bindBuffer(type, b); gl.bufferData(type, data, gl.STATIC_DRAW); return b; };
  const rb = buffer(gl.ARRAY_BUFFER, roomMesh()), vb = buffer(gl.ARRAY_BUFFER, mesh.v), ib = buffer(gl.ELEMENT_ARRAY_BUFFER, mesh.i), aniso = gl.getExtension("EXT_texture_filter_anisotropic");
  pictures.forEach((im, i) => {
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const wrap = i ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  });
  gl.enable(gl.DEPTH_TEST);
  const light = unit([0.8, 0.52, 0.1]);
  const shared = ({ p, u }: typeof room, s: CarpetShot, vp: Float32Array) => { gl.useProgram(p); gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform1f(u.uD, s.unrolled * LENGTH); gl.uniform1f(u.uDay, s.day); gl.uniform3fv(u.uEye, s.cam.pos); gl.uniform3fv(u.uLight, light); };
  const point = (p: WebGLProgram, name: string, n: number, stride: number, from: number) => { const l = gl.getAttribLocation(p, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, stride, from); };
  return {
    resize(w, h, scale) { const a = Math.round(w * scale), b = Math.round(h * scale); if (canvas.width !== a || canvas.height !== b) { canvas.width = a; canvas.height = b; } },
    draw(s) {
      if (gl.isContextLost()) return;
      const vp = viewProjection(s); gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.DEPTH_BUFFER_BIT);
      shared(room, s, vp); gl.uniform1i(room.u.uWall, 1); gl.bindBuffer(gl.ARRAY_BUFFER, rb); point(room.p, "aP", 3, 24, 0); point(room.p, "aN", 3, 24, 12); gl.drawArrays(gl.TRIANGLES, 0, 24);
      shared(rug, s, vp); gl.uniform1i(rug.u.uTex, 0); gl.uniform1f(rug.u.uTint, s.tintAmount ?? 0); gl.uniform3fv(rug.u.uTintCol, s.tint ?? [1, 1, 1]);
      const pile = s.pile * 0.0075; gl.uniform1f(rug.u.uPile, pile); gl.uniform1f(rug.u.uShell, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); point(rug.p, "aS", 3, 16, 0); point(rug.p, "aK", 1, 16, 12);
      // The wool is drawn as thin layers, the highest first: what it hides is then skipped by the graphics chip.
      if (pile > 0.0002) for (let k = 10; k > 0; k--) { gl.uniform1f(rug.u.uShell, k / 10); gl.drawElements(gl.TRIANGLES, mesh.top, gl.UNSIGNED_INT, 0); }
      gl.uniform1f(rug.u.uShell, 0); gl.drawElements(gl.TRIANGLES, mesh.i.length, gl.UNSIGNED_INT, 0);
    },
    stop() { gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}

/* ───────────── The film: from the rolled carpet, through the wool, to the finished room ───────────── */
/** The place in the film for every chapter of the page. */
const AT = [0, 0.235, 0.43, 0.645, 1];
const KEYS: (Cam & { p: number })[] = [
  { p: 0, pos: [-0.35, 0.42, 1.25], tgt: [-2.05, 0.2, -1.2], f: 0.95, sx: 0.15, sy: -0.04 }, { p: 0.12, pos: [-0.1, 0.46, 1.3], tgt: [-1.75, 0.14, -1.15], f: 0.92, sx: 0.12, sy: -0.05 },
  { p: 0.26, pos: [0.95, 0.72, 1.35], tgt: [-0.85, 0, -1.0], f: 0.84, sx: 0.1, sy: -0.11 }, { p: 0.42, pos: [-1.35, 0.86, 1.15], tgt: [0.15, 0, -1.1], f: 0.78, sx: 0.1, sy: -0.13 },
  { p: 0.53, pos: [-1.15, 0.6, 0.1], tgt: [0.1, 0, -1.0], f: 0.85, sx: 0, sy: -0.02 }, { p: 0.6, pos: [-0.18, 0.17, -0.58], tgt: [-0.06, 0, -0.98], f: 0.98, sx: 0, sy: 0 },
  { p: 0.7, pos: [0.2, 0.17, -0.66], tgt: [0.3, 0, -1.06], f: 0.98, sx: 0, sy: 0 }, { p: 0.81, pos: [0, 2.95, -0.55], tgt: [0, 0, -1.0], f: 0.78, sx: 0, sy: 0 }, { p: 0.915, ...PHOTO }, { p: 1, ...PHOTO },
];
const V = KEYS.map((k) => [...k.pos, ...k.tgt, k.f, k.sx, k.sy]);
// A smooth path through all places; it only comes to rest at the start and in the photo.
const M = V.map((v, i) => {
  if (i === 0 || i >= KEYS.length - 2) return v.map(() => 0);
  const a = KEYS[i].p - KEYS[i - 1].p, b = KEYS[i + 1].p - KEYS[i].p;
  return v.map((x, j) => { const l = (x - V[i - 1][j]) / a, r = (V[i + 1][j] - x) / b; return l * r <= 0 ? 0 : (l * b + r * a) / (a + b); });
});
function camera(p: number, tall: boolean): Cam {
  let i = 0; while (i < KEYS.length - 2 && p > KEYS[i + 1].p) i++;
  const h = KEYS[i + 1].p - KEYS[i].p, t = Math.min(1, Math.max(0, (p - KEYS[i].p) / h)), t2 = t * t, t3 = t2 * t;
  const o = V[i].map((v, j) => (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * h * M[i][j] + (3 * t2 - 2 * t3) * V[i + 1][j] + (t3 - t2) * h * M[i + 1][j]);
  const c: Cam = { pos: [o[0], o[1], o[2]], tgt: [o[3], o[4], o[5]], f: o[6], sx: o[7], sy: o[8] };
  if (tall) { const w = 1 - ease(0.8, 0.915, p), m = ease(0.54, 0.6, p) * (1 - ease(0.7, 0.78, p)); c.sx *= 1 - w; c.f *= 1 - 0.2 * w * (1 - ease(0.5, 0.58, p) * (1 - ease(0.72, 0.8, p))); c.sy += 0.06 * w * (1 - m); c.pos[1] += 0.2 * m; c.pos[2] -= 0.08 * m; }
  return c;
}
const pile = (p: number) => ease(0.53, 0.585, p) * (1 - ease(0.72, 0.765, p));
const filmAt = (t: number) => { const i = Math.min(AT.length - 2, Math.floor(t)); return AT[i] + (AT[i + 1] - AT[i]) * (t - i); };

/** Draws the film and lays the photo over the last picture. */
export async function carpetPainter(canvas: HTMLCanvasElement, photo: HTMLElement): Promise<Painter> {
  const c = await carpet(canvas);
  return {
    turn: 0,
    part: (t) => (pile(filmAt(t)) > 0.02 ? "wool" : "room"),
    stop: () => { photo.removeAttribute("style"); c.stop(); },
    draw({ t, w, h, tall, scale }) {
      const p = filmAt(t), W = tall ? (Math.max(h * 0.5, (w * 9) / 16) * 16) / 9 : Math.max(w, (h * 16) / 9), H = (W * 9) / 16, box = { x: (w - W) / 2, y: tall ? 0 : (h - H) * 0.75, w: W, h: H };
      const o = Math.round(ease(0.905, 0.95, p) * 200) / 200, mask = tall ? "linear-gradient(#000 72%, transparent)" : "none";
      Object.assign(photo.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${W}px`, height: `${H}px`, opacity: String(o), maskImage: mask, webkitMaskImage: mask });
      if (o === 1 && !tall) return;
      const u = Math.min(1, Math.max(0, (p - 0.05) / 0.45));
      c.resize(w, h, scale);
      c.draw({ cam: camera(p, tall), box, vw: w, vh: h, unrolled: u * 0.55 + 0.45 * u * u * (3 - 2 * u), day: ease(0.04, 0.88, p), pile: pile(p) });
    },
  };
}