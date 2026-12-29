// Points are drawn once, softened into a glow, then joined.

const CAMERA = `
uniform vec4 uT, uK; uniform vec2 uOff; uniform float uOpen;
vec4 view(vec3 p){
  p -= uT.xyz;
  float a = cos(uK.x), b = sin(uK.x), c = cos(uK.y), d = sin(uK.y);
  p = vec3(p.x*a + p.z*b, p.y, p.z*a - p.x*b);
  p = vec3(p.x, p.y*c - p.z*d, p.y*d + p.z*c);
  float w = uT.w - p.z;
  return vec4(p.x*uK.z/uK.w + uOff.x*w, p.y*uK.z + uOff.y*w, w*1.004 - 4.008, w);
}
// what moves in the old picture and then in the new one: how far each ring of a vault is turned, and pairs of numbers for units, doors, cars and walkers
uniform vec4 uSpin[6], uUnit[64];
vec3 turned(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(p.x*c + p.z*s, p.y, p.z*c - p.x*s); }
vec2 unitOf(int i){ vec4 v = uUnit[i >> 1]; return (i & 1) == 1 ? v.zw : v.xy; }
vec3 swung(vec3 p, vec2 u){ float c = cos(u.y), s = sin(u.y), x = p.x - u.x; return vec3(u.x + x*c - p.z*s, p.y, x*s + p.z*c); } // a door on its hinge
vec3 driven(vec3 p, int n){ vec2 at = unitOf(n); p = turned(p, unitOf(n + 1).x); return vec3(p.x + at.x, p.y, p.z + at.y); }`;

export const DOTS_VS = `#version 300 es
precision highp float;
layout(location=0) in vec4 a0; layout(location=1) in vec4 a1;
layout(location=2) in vec4 b0; layout(location=3) in vec4 b1;
uniform float uP, uSoft, uMode, uLamp, uTime, uH, uFlat, uVeil, uFog, uBlur, uSharp, uReplay, uPlayed, uMask, uMost;
uniform vec2 uM, uL, uSweep, uPick;
uniform vec3 uR, uF;
uniform int uMaskKind;
uniform uint uLit[24];
${CAMERA}
out vec3 vC; out vec3 vS;

const vec3 ICE = vec3(.30, .88, 1.);
float h(float n){ return fract(sin(n*12.9898)*43758.5453); }

/** 0 to 1.5 is an amount of amber, 2 and up is a packed colour. */
vec4 hue(float w){
  if(w < 1.5) return vec4(1., .62, .26, max(w, 0.));
  w -= 2.;
  return vec4(floor(w/4096.), floor(mod(w, 4096.)/64.), mod(w, 64.), 63.)/63.;
}
/** Is this file or commit part of what is being pointed at in the text? */
bool lit(float id){
  if(uMaskKind == 2) return id >= 2000. && id < 5000.;
  if(id < 0. || id >= 768.) return false;
  uint i = uint(id + .5);
  return ((uLit[i >> 5u] >> (i & 31u)) & 1u) == 1u;
}

/** Where a point is right now, and how bright. ice is how much cold signal colour it takes, played how much of its history is lit. */
void place(inout vec4 p, inout vec4 d, float r, float played, int half_, inout float ice){
  float k = d.y, t = uTime; int unit = int(d.z + .5) + half_*64;
  if(k >= 40.) p.y += (k - 40.)*uOpen; // a layer of a project, lifted as it is pulled apart
  else if(k >= 37.5) p.xy += unitOf(unit); // a bar on its rails, or the head on that bar
  else if(k >= 34.5){ // something that drives or walks; a leg swings from the hip
    if(k > 35.5){ float a = sin(unitOf(unit + 1).y + (k > 36.5 ? 3.14159 : 0.))*unitOf(unit + 2).x, c = cos(a), s = sin(a), y = p.y - 6.8; p.y = 6.8 + y*c - p.z*s; p.z = p.z*c + y*s; }
    p.xyz = driven(p.xyz, unit);
  }
  else if(k >= 33.5) p.xyz = swung(p.xyz, unitOf(unit));
  else if(k >= 10.){ // a ring of the vault; the balls it runs on turn half as far
    int j = int(k + .5) - (k >= 22. ? 22 : 10);
    p.xyz = turned(p.xyz, uSpin[(j >> 2) + half_*3][j & 3]*(k >= 22. ? .5 : 1.));
    if(k < 22. && d.z >= 0. && d.z < 64.){ vec2 u = unitOf(unit); p.xz += vec2(sin(u.x), cos(u.x))*u.y; }
  }
  else if(k == 1.){ p.y = mod(p.y - t*92., 112.); p.x += p.y*.05; } // rain
  else if(k == 4.) d.x *= smoothstep(.2, 1.1, unitOf(unit).y); // light that comes on as its door opens
  else if(k == 6.) p.xz += unitOf(unit); // the card in front of its reader
  else if(k == 9.){ // a drop in a puddle: a ring that grows, each time somewhere else
    float q = t*.62 + h(-d.z), n = floor(q); q -= n;
    p.xz += (vec2(h(n + d.z), h(n*1.7 + d.z)) - .5)*7. + vec2(cos(r*6.2832), sin(r*6.2832))*(.2 + q*2.7); d.x *= (1. - q)*(1. - q);
  }
  else if(k == 2.){ p.x += sin(p.y*.9 + p.z*.21 + t*1.9)*.3; d.x *= .72 + .28*sin(t*2.6 + r*40. + p.x*.5); }
  else if(k == 3.) d.x *= .62 + .38*sin(t*(.6 + r*1.6) + r*60.);
  else if(k == 5.) p.xyz += vec3(sin(t*.17 + r*50.), cos(t*.13 + r*90.), sin(t*.11 + r*70.))*4.;
  else if(k == 7.){ // a cable between layers: stretches with them, and light runs along it
    float s = h(-d.z*3.1), q = fract(p.y*.023 - t*(.12 + .1*s) + s);
    p.y *= 1. + uOpen/9.; d.x *= .3 + .7*pow(q, 7.);
  }
  else if(k == 8.){ // a commit: lights up in its turn when the history is played
    float order = floor(p.w/10.)/999.; p.w = mod(p.w, 10.);
    float since = played*1.12 - order;
    d.x *= smoothstep(0., .02, since); d.x += .5*exp(-pow(since*26., 2.))*step(.001, since)*step(played, .999);
  }
  if(uMask > 0. && d.z >= 0.){ if(lit(d.z)) d.x = min(1., d.x*(1. + .5*uMask) + .06*uMask); else d.x *= 1. - .74*uMask; }
  if(uPick.y > 0. && abs(d.z - uPick.x) < .25){ // on a unit of the vault the picture keeps its colours, only what is around it turns cold; on a door only its edges and number do
    float all = k >= 10. && k < 22. && d.w >= 2. ? 0. : k == 0. && d.w >= 2. ? 0. : k == 34. || k == 4. ? smoothstep(.45, .7, d.x) : 1.; ice = max(ice, uPick.y*all); d.x = min(1., d.x + (.1 + .3*all)*uPick.y);
  }
}

/** A face's bright edges carry their strength and which way they face in the id, between -1 and -2. */
vec2 rim(float id){ float x = -1. - id; return x < .001 || x > .999 ? vec2(0.) : vec2(x < .5 ? -1. : 1., fract(x*2.)); }

/** The way a point faces: its own, or that of a head. */
vec3 faces(float w, vec3 c){ if(w > -.5) return normalize(vec3(c.x*.034, c.y*.028, 1.)); w = -w - 1.; vec2 v = vec2(floor(w/64.), mod(w, 64.))/31.5 - 1.; return vec3(v, sqrt(max(.02, 1. - dot(v, v)))); }

void main(){
  float ia = 0., ib = 0., r = h(float(gl_VertexID % 7919) + .37), r2 = h(float(gl_VertexID % 6947) + 3.1);
  vec4 p = a0, d = a1, q = b0, e = b1;
  place(p, d, r, uPlayed, 0, ia); place(q, e, r, uReplay, 1, ib);
  p.z *= 1. - uFlat; q.z *= 1. - uFlat;

  // how far this point has come from the old picture to the new one
  float away = uMode == 1. ? clamp((q.y + 14.)/90., 0., 1.) : min(length(p.xy - uF.xy)/110., 1.);
  float k = clamp(uP*(1. + (1. - uSoft)*.95) - (r*.35 + away*.6)*(1. - uSoft), 0., 1.); k = k*k*(3. - 2.*k);
  float mid = sin(k*3.14159), ice = mix(ia, ib, k);
  vec3 c = mix(p.xyz, q.xyz, k);
  c += vec3(sin(c.y*.055 + r*5. + uP*3.), cos(c.x*.05 + r2*5. - uP*2.), sin(c.x*.04 + c.y*.04 + r*6.))*mid*(9. + 26.*r2)*(1. - uSoft*.93);
  float cell = mix(p.w, q.w, k), tone = mix(d.x, e.x, k);
  vec4 tint = mix(hue(d.w), hue(e.w), k);
  tone = max(tone, mid*.4*r2*(1. - uSoft)); cell = max(cell, mid*.6*r2*(1. - uSoft));
  tone *= 1. + .05*sin(c.x*.11 + uTime*.7)*sin(c.y*.13 - uTime*.5);

  vec4 g = view(c); vec2 s = g.xy/g.w, A = vec2(uK.w, 1.), m = (s - uM)*A; float L = length(m) + 1e-4;
  tone *= 1. - uVeil; // the photo itself lies here
  tone *= smoothstep(9., 34., g.w)*exp(-max(g.w - uSharp, 0.)*uFog); // nothing bursts past the lens, and distance falls into haze

  if(uLamp > 0.){ // the lamp that follows the pointer over a face
    vec2 lm = (uL - s)*A*uT.w/(uK.z*52.); vec3 nn = normalize(mix(faces(d.w, c), faces(e.w, c), k)); float own = mix(step(d.w, -.5), step(e.w, -.5), k);
    float shine = max(dot(nn, normalize(vec3(lm*1.25, .95))), 0.);
    tone *= mix(1., mix(.8 + .36*shine*(.35 + .65*exp(-dot(lm, lm)*.6)), .4 + .9*pow(shine, 1.4)*(.5 + .5*exp(-dot(lm, lm)*.5)), own), uLamp);
    vec2 e0 = mix(rim(d.z), rim(e.z), k);
    float cold = e0.y*(.18 + .82*max(0., sign(e0.x)*lm.x/(length(lm) + .12)))*exp(-dot(lm, lm)*.55)*uLamp;
    ice = max(ice, cold*.62); tone += cold*.12;
    tone = mix(tone, min(tone, .62 + .3*(1. - exp(-max(tone - .62, 0.)*2.4))), uLamp); // bright skin keeps its shading
  }
  if(uSweep.y > 0.){ float b = exp(-pow((c.x - uSweep.x)*.11, 2.))*uSweep.y; tone += b*.17*step(.05, tone); ice = max(ice, b*.2); }

  // the pointer pushes the lights a little, and a press sends out one ring
  float near = exp(-L*L*26.)*(1. - uFlat); s += m/L/A*near*.014*(1. - uLamp*.7); tone += near*.08*step(.03, tone)*(1. - uLamp);
  vec2 n = (s - uR.xy)*A; float N = length(n) + 1e-4, ring = exp(-pow((N - uR.z*1.15)*8., 2.))*exp(-uR.z*1.7);
  s += n/N/A*ring*.045; tone += ring*.35*step(.04, tone);
  g.xy = s*g.w;

  tone = clamp(tone, 0., 1.);
  float scale = uK.z*uH*.5/g.w, px = min(cell*.94*tone*scale, uMost*uH*min(uK.w, 1.)); // what comes close stays made of dots
  // away from the focus a point opens into a soft, fainter disc
  float coc = min(uBlur*max(abs(g.w - uSharp) - 14., 0.)/g.w*uH*.07, uH*.016), wide = px + coc, soft = coc/(wide + .001);
  float small = min(px, 1.); px = max(px, 1.);
  float fade = small*mix(1., clamp(px*px/(wide*wide + 1e-3)*1.6 + .1, 0., 1.), soft);
  wide = max(wide, 1.);
  gl_Position = g; gl_Position.z -= 2.0/g.w; gl_PointSize = min(wide + 2., 96.); vS = vec3(wide, gl_PointSize, soft);
  if(g.w < 6. || tone < .012) gl_Position = vec4(2., 2., 2., 1.);

  // cold steel, slate, then a tungsten peak
  vec3 col = tone < .33 ? mix(vec3(.10,.13,.175), vec3(.28,.33,.395), tone*3.)
    : tone < .66 ? mix(vec3(.28,.33,.395), vec3(.62,.67,.73), tone*3. - 1.)
    : mix(vec3(.62,.67,.73), vec3(.985,.975,.945), min(1., tone*3. - 2.));
  col = mix(col, tint.rgb*(.2 + .86*tone), tint.a*.94);
  col = mix(col, ICE*(.24 + .84*tone), ice);
  vC = col*fade;
}`;

export const DOTS_FS = `#version 300 es
precision highp float; in vec3 vC; in vec3 vS; out vec4 o;
void main(){
  vec2 d = abs(gl_PointCoord - .5)*vS.y, c = clamp(vS.x*.5 - d + .5, 0., 1.);
  float disc = 1. - smoothstep(.62, 1., length(d)/(vS.x*.5 + .5));
  o = vec4(vC*mix(c.x*c.y, disc, smoothstep(.25, .6, vS.z)), 1.);
}`;

// Solid boxes go into depth only, so walls hide what stands behind them.
export const SOLID_VS = `#version 300 es
precision highp float; layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform float uGrow, uReplay; ${CAMERA}
void main(){
  int i = gl_VertexID, f = i/6, k = i%6;
  vec2 c = k == 0 ? vec2(0, 0) : k == 1 || k == 3 ? vec2(1, 0) : k == 2 || k == 5 ? vec2(0, 1) : vec2(1, 1);
  float s = float(f%2); vec3 p = f < 2 ? vec3(c, s) : f < 4 ? vec3(c.x, s, c.y) : vec3(s, c);
  vec3 w = mix(a.xyz, mix(a.xyz, b.xyz, uGrow), p);
  if(a.w >= 0.) w.y += a.w*uOpen;
  else if(a.w > -1.5) w = turned(w, b.w);
  else if(a.w > -99.5){ vec2 u = unitOf(int(-a.w - 1.5) + 64); w.z += u.y; w = turned(w, u.x); }
  else if(a.w > -199.5) w = swung(w, unitOf(int(-a.w - 99.5) + 64));
  else w = driven(w, int(-a.w - 199.5) + 64);
  gl_Position = view(w);
  if(a.w >= 0. && b.w > uReplay*1.12) gl_Position = vec4(2., 2., 2., 1.); // a commit that has not lit up yet hides nothing
}`;
export const SOLID_FS = `#version 300 es
precision highp float; out vec4 o; void main(){ o = vec4(0.); }`;

export const SCREEN_VS = `#version 300 es
out vec2 v; void main(){ v = vec2(gl_VertexID & 1, gl_VertexID >> 1)*2.; gl_Position = vec4(v*2. - 1., 0., 1.); }`;
export const SHRINK_FS = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uS; uniform vec2 uD; uniform float uCut;
void main(){ vec3 c = vec3(0.); for(int i = 0; i < 4; i++) c += texture(uS, v + uD*vec2(i & 1, i >> 1)*2. - uD).rgb; c *= .25; o = vec4(max(c - uCut, 0.)*(1. + uCut), 1.); }`;
export const BLUR_FS = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uS; uniform vec2 uD;
void main(){
  vec3 c = texture(uS, v).rgb*.227;
  c += (texture(uS, v + uD*1.385).rgb + texture(uS, v - uD*1.385).rgb)*.316 + (texture(uS, v + uD*3.231).rgb + texture(uS, v - uD*3.231).rgb)*.07;
  o = vec4(c, 1.);
}`;
export const JOIN_FS = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uS, uG, uW; uniform float uGlow, uSplit;
void main(){
  vec3 c = texture(uS, v).rgb;
  if(uSplit > 0.){ // the colours part only while something moves
    vec2 d = v*2. - 1.; d *= uSplit/max(1., length(d))/vec2(textureSize(uS, 0));
    c.r = texture(uS, v + d).r; c.b = texture(uS, v - d).b;
  }
  vec3 g = texture(uG, v).rgb*1.05 + texture(uW, v).rgb*.6;
  c = c + g*uGlow*(1. - c*.6);
  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)))*43758.5453) - .5;
  o = vec4(c + n/160., 1.);
}`;
