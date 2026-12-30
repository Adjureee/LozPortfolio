// Points are drawn once, softened into a glow, then joined.
const vec = (v: number[]) => `vec3(${v.map((n) => n.toFixed(2)).join(", ")})`;
import { PLATES } from "./bank";
import { ACROSS, CUP } from "./letters";
import { LINKS, ROWS } from "./pass";
import { PART, REACH, UNITS } from "./rack";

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
vec3 lifted(vec3 p, int n){ vec4 q = vec4(p, 1.); return vec3(dot(uUnit[n], q), dot(uUnit[n + 1], q), dot(uUnit[n + 2], q)); } // a board of a project, wherever it is held
vec3 driven(vec3 p, int n){ vec2 at = unitOf(n); p = turned(p, unitOf(n + 1).x); return vec3(p.x + at.x, p.y, p.z + at.y); }`;

export const DOTS_VS = `#version 300 es
precision highp float;
layout(location=0) in vec4 a0; layout(location=1) in vec4 a1;
layout(location=2) in vec4 b0; layout(location=3) in vec4 b1;
uniform float uP, uSoft, uMode, uLamp, uTime, uH, uFlat, uFog, uBlur, uSharp, uReplay, uPlayed, uMask, uMost;
uniform vec2 uM, uL, uSweep, uPick, uRest;
uniform vec3 uR, uF;
uniform int uMaskKind;
uniform uint uLit[24];
uniform highp sampler2D uWays;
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

/** On the strap: across it and down it, between the ends of its links. It turns with the card at its lower end, and fades out behind the bar of the page. */
vec3 hung(vec3 p, int half_, out float seen){
  vec4 more = uUnit[half_*32 + ${ROWS.twist}]; int n = half_*64 + ${ROWS.strap*2}; float s = clamp(p.y, 0., 1.)*${LINKS}., f = s - min(floor(s), ${LINKS - 1}.); int i = int(s - f + .5);
  vec2 a = unitOf(n + max(i - 1, 0)), b = unitOf(n + i), c = unitOf(n + i + 1), d = unitOf(n + min(i + 2, ${LINKS})), q = 2.*a - 5.*b + 4.*c - d, w = 3.*b - a - 3.*c + d;
  vec2 at = .5*(2.*b + (c - a)*f + q*f*f + w*f*f*f), way = .5*(c - a + 2.*q*f + 3.*w*f*f); way /= max(length(way), 1e-4);
  float t = more.x*p.y*p.y; seen = smoothstep(more.y - .04, more.y + .16, p.y);
  return vec3(at + vec2(-way.y, way.x)*p.x*cos(t), p.z - p.x*sin(t));
}
/** A letter on its way: out of its field in a bow, to its place on the page, which moves like paper in the air, and off along one line past the fingers, out of the picture. */
vec3 carried(vec3 p, float n, int half_, inout float cell, inout float tone){
  vec4 u = uUnit[half_*32], door = uUnit[half_*32 + 1]; const vec3 cup = ${vec(CUP)}; float s = texelFetch(uWays, ivec2(int(n + .5)%${ACROSS}, int(n + .5)/${ACROSS}), 0).r, t = uTime;
  float a = clamp(s, 0., 1.), b = clamp(s - 1., 0., 1.), e = 1. - (1. - a)*(1. - a)*(1. - a), bow = sin(a*3.14159);
  vec2 d = vec2(p.x - cup.x, p.y - cup.y + u.w)*(1. - .1*u.z*(.8 + .2*sin(t*9.)));
  vec3 home = vec3(cup.xy + d + vec2(0., .3*sin(t*.9)), p.z + 1.1*sin(d.x*.11 - t*1.2 + d.y*.06) + u.z*2.5);
  vec3 at = mix(door.xyz, home, e) + vec3(0., 9., 13.)*bow + (vec3(h(n), h(n + 7.), h(n + 13.)) - .5)*vec3(5., 12., 10.)*bow;
  if(b > 0.){ // the line that a message leaves along
    float q = b*(.35 + .65*b), r = 1. - q; vec3 off = (home - cup)*r*r*r;
    at = off + cup*r*r*r + 3.*r*r*q*(cup + vec3(-12., 22., 34.)) + 3.*r*q*q*vec3(52., 26., 58.) + q*q*q*vec3(74., 128., -90.);
    at += vec3(cos(b*17.), sin(b*13.), sin(b*17.))*1.6*sin(b*3.14159);
  }
  float down = exp(-pow((a - .97)*16., 2.))*step(a, .9999); // it flares up as it touches down
  cell *= 1. + .35*bow + .7*down + .3*sin(b*3.14159); tone *= smoothstep(0., .1, a)*(1. - smoothstep(.86, 1., b))*(b > 0. ? 1. : .84 + .16*sin(t*(1.1 + h(n + 3.)*1.7) + n*2.4));
  return at;
}
/** Where a point is right now, and how bright. ice is how much cold signal colour it takes, played how much of its history is lit. */
void place(inout vec4 p, inout vec4 d, float r, float played, int half_, inout float ice){
  float k = d.y, t = uTime; int unit = int(d.z + .5) + half_*64;
  if(k < 39.5) d.x *= half_ == 0 ? uRest.x : uRest.y;
  if(k > 61.5) p.xyz = carried(p.xyz, d.z, half_, p.w, d.x);
  else if(k > 60.5){ vec4 u = uUnit[half_*32 + ${ROWS.logo} + int(d.z + .5)]; p.xyz = turned(p.xyz, sin(t*.7 + d.z*1.9)*.32)*u.z + vec3(u.xy, 0.); p.w *= u.z; d.x *= u.w; } // a logo, which sways a little by itself
  else if(k > 59.5){ float seen; p.xyz = hung(p.xyz, half_, seen); d.x *= seen; }
  else if(k >= 55.5){ // a light of a screen over the street, which comes on in its turn with a short flash, or its mirror image in the wet road
    float on = unitOf(unit).x*1.2 - fract(d.z + .001)*4.; d.x = d.x*smoothstep(0., .16, on) + .3*exp(-pow(on*16. - 1.4, 2.))*step(.02, d.x);
    if(k > 56.5){ float w = sin(p.y*.55 - t*1.3 + p.z)*sin(p.y*1.9 + t*2.3); p.x += w*.8; d.x *= .7 + .3*sin(p.y*.9 + t*1.1 + sin(p.x*.4)*2.); }
  }
  else if(k >= 39.5){ int n = int(k - 39.5); p.xyz = lifted(p.xyz, half_*32 + n*3); d.x *= uSpin[half_*3 + (n >> 2)][n & 3]; } // a board of a project
  else if(k >= 38.5){ vec2 u = unitOf(unit + ${PLATES}); float l = max(u.y - p.y, 0.); p.z += sin(u.x)*l; p.y += (1. - cos(u.x))*l; d.x *= smoothstep(.2, 1.1, unitOf(unit).y); } // a plate that hangs behind its door
  else if(k >= 37.5) p.xy += unitOf(unit); // a bar on its rails, or the head on that bar
  else if(k >= 34.5){ // something that drives or walks; a leg swings from the hip
    if(k > 35.5){ float a = sin(unitOf(unit + 1).y + (k > 36.5 ? 3.14159 : 0.))*unitOf(unit + 2).x, c = cos(a), s = sin(a), y = p.y - 6.8; p.y = 6.8 + y*c - p.z*s; p.z = p.z*c + y*s; }
    p.xyz = driven(p.xyz, unit);
  }
  else if(k >= 33.5) p.xyz = swung(p.xyz, unitOf(unit));
  else if(k >= 10.){ // a ring of the vault; the balls it runs on turn half as far
    int j = int(k + .5) - (k >= 22. ? 22 : 10);
    p.xyz = turned(p.xyz, uSpin[(j >> 2) + half_*3][j & 3]*(k >= 22. ? .5 : 1.));
    if(k < 22. && d.z >= 0.){ // a unit slides out on its rails, and its parts answer
      int n = int(d.z + .5), part = n/${UNITS}; vec2 u = unitOf(n%${UNITS} + half_*64), ahead = vec2(sin(u.x), cos(u.x)), aside = vec2(ahead.y, -ahead.x)*sign(dot(p.xz, vec2(ahead.y, -ahead.x)));
      float o = u.y/${REACH}., free = smoothstep(0., .17, o);
      if(part == 0) p.xz += ahead*u.y;
      else if(part == ${PART.clamp}) p.xz += ahead*(u.y + free*1.1) + aside*free*.9; // a clamp lifts off and goes along
      else if(part == ${PART.bolt}) p.xz += aside*free*2.; // a bolt draws back into its post
      else if(part == ${PART.rail}) p.xz += ahead*u.y*.5; // the middle rail comes half as far
      else if(part == ${PART.inside}) d.x *= smoothstep(.02, .5, o); // light in the opening
    }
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
  float who = k >= 10. && k < 22. && (abs(d.z - 95.5) < 32. || abs(d.z - 223.5) < 32.) ? mod(d.z, 64.) : d.z; // clamps and rails belong to their unit
  if(uPick.y > 0. && abs(who - uPick.x) < .25){ // on a unit of the vault the clamps turn cold, and a little of its metal; the picture and the lamps keep their colours. On a door only its edges and number do
    float all = k >= 10. && k < 22. ? (d.w > .4 ? 0. : who < d.z ? 1. : .42*smoothstep(.5, .8, d.x)) : (k == 0. || k >= 55.5) && d.w >= 2. ? 0. : k == 34. || k == 4. || k == 39. ? smoothstep(.45, .7, d.x) : 1.; ice = max(ice, uPick.y*all); d.x = min(1., d.x + (.1 + .3*all)*uPick.y*smoothstep(.02, .3, d.x)); // what is dark, like a mirror image, stays dark
  }
}

/** The way a point faces: its own, or that of a sheet that bulges a little. */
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
  tone *= smoothstep(9., 34., g.w)*exp(-max(g.w - uSharp, 0.)*uFog); // nothing bursts past the lens, and distance falls into haze

  if(uLamp > 0.){ // the lamp that follows the pointer over a hand
    vec2 lm = (uL - s)*A*uT.w/(uK.z*52.); vec3 nn = normalize(mix(faces(d.w, c), faces(e.w, c), k)); float own = mix(step(d.w, -.5), step(e.w, -.5), k);
    float shine = max(dot(nn, normalize(vec3(lm*1.25, .95))), 0.);
    float q2 = dot(lm, lm), hand = mix(.8 + .36*shine*(.35 + .65*exp(-q2*.6)), .4 + .9*pow(shine, 1.4)*(.5 + .5*exp(-q2*.5)), own);
    // the letters in the palm shine on it, and on the sides of the fingers that face them, and the lamp steps back
    vec4 word = mix(uUnit[0]*step(d.w, -.5), uUnit[32]*step(e.w, -.5), k); tone *= mix(1., mix(hand, .9 + .1*hand, min(word.x*1.6, 1.)), uLamp); vec3 to = ${vec(CUP)} + vec3(0., 0., 9.) - c; float far = length(to), warm = word.y*(.25 + .75*max(dot(nn, to/far), 0.))/(1. + far*far/(420. + 1900.*word.y*word.y));
    vec2 past = max(abs(c.xy - ${vec(CUP)}.xy) - vec2(15., word.w), 0.); float under = exp(-dot(past, past)*.012)*min(word.x*2., 1.); // behind the page the skin stays darker, so that each one can be seen
    tone *= (1. + 3.4*warm)*(1. - .58*under); tint.a = max(tint.a, .85*word.x*warm/(warm + .16));
    tone = mix(tone, min(tone, .62 + .3*(1. - exp(-max(tone - .62, 0.)*2.4))), uLamp); // bright skin keeps its shading
  }
  if(uSweep.y > 0.){ float b = exp(-pow((c.x - uSweep.x)*.11, 2.))*uSweep.y; tone += b*.17*step(.05, tone); ice = max(ice, b*.2); }

  // the pointer pushes the lights a little, and a press sends out one ring
  float near = exp(-L*L*26.)*(1. - uFlat); s += m/L/A*near*.014*(1. - uLamp*.7); tone += near*.08*step(.03, tone)*(1. - uLamp);
  vec2 n = (s - uR.xy)*A; float N = length(n) + 1e-4, ring = exp(-pow((N - uR.z*1.15)*8., 2.))*exp(-uR.z*1.7);
  float stiff = mix(step(39.5, d.y)*step(d.y, 55.4), step(39.5, e.y)*step(e.y, 55.4), k); // a board that carries a photo or words is lit by it and does not bend
  s += n/N/A*ring*.045*(1. - stiff); tone += ring*.35*step(.04, tone);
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
  if(a.w > -1.5) w = a.w < -.5 ? turned(w, b.w) : w;
  else if(a.w > -99.5){ vec2 u = unitOf(int(-a.w - 1.5) + 64); w.z += u.y; w = turned(w, u.x); }
  else if(a.w > -199.5) w = swung(w, unitOf(int(-a.w - 99.5) + 64));
  else if(a.w > -299.5) w = driven(w, int(-a.w - 199.5) + 64);
  else w = lifted(w, 32 + int(-a.w - 299.5)*3);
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
