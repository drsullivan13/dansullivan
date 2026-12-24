export const QUAD_VS = `#version 300 es
in vec2 p; out vec2 uv;
void main(){ uv = p; gl_Position = vec4(p*2.-1., 0., 1.); }`;

/** Instanced sprites. One draw call for the whole playfield. */
export const SPRITE_VS = `#version 300 es
in vec2 p;
in vec4 a;   // centre x,y and size
in vec4 b;   // atlas rect
in vec4 c;   // tint rgba
in vec4 d;   // rotation, flash, additive, dissolve
uniform vec2 res;
out vec2 uv; flat out vec4 vc; flat out vec4 vd;
void main(){
  vec2 q = (p-.5)*a.zw; float s = sin(d.x), k = cos(d.x);
  vec2 w = a.xy + vec2(q.x*k - q.y*s, q.x*s + q.y*k);
  uv = b.xy + p*b.zw; vc = c; vd = d;
  vec2 n = w/res*2.-1.; gl_Position = vec4(n.x, -n.y, 0., 1.);
}`;
export const SPRITE_FS = `#version 300 es
precision highp float;
in vec2 uv; flat in vec4 vc; flat in vec4 vd;
uniform sampler2D atlas; out vec4 o;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
void main(){
  vec4 t = texelFetch(atlas, ivec2(uv), 0);
  if (t.a < .5) discard;
  if (vd.w > 0. && h(floor(uv)) < vd.w) discard;
  vec3 c = mix(t.rgb*vc.rgb, vec3(1.), vd.y);
  // Premultiplied: additive sprites simply write zero alpha
  o = vec4(c*vc.a, vc.a*(1.-vd.z));
}`;

/** One procedural backdrop per sector, dithered to a five-colour palette at native resolution. */
export const BG_FS = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform float t, scroll, danger, warp; uniform int mode, prev; uniform float blend;
const vec2 R = vec2(240., 360.);
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
float h2(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<4;i++){ v+=a*ns(p); p=p*2.03+7.1; a*=.5; } return v; }
float bayer(vec2 p){ ivec2 i=ivec2(p)&3; int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return float(m[i.y*4+i.x])/16.-.47; }
vec3 pal(float v, vec3 a, vec3 b, vec3 c, vec3 d, vec2 px){
  float q = floor(clamp(v,0.,.999)*4. + bayer(px)*.9 + .5);
  return q<1.?a:q<2.?b:q<3.?c:d;
}
vec3 stars(vec2 px, float speed){
  vec3 c = vec3(0.);
  for(int l=0;l<3;l++){
    float k = float(l), sz = 22.-k*4., sp = (6.+k*16.)*speed;
    vec2 q = vec2(px.x, px.y - scroll*sp/16.);
    float stretch = 1. + warp*(18.+k*14.);
    vec2 g = floor(vec2(q.x, q.y/stretch)/sz), f = vec2(q.x, q.y/stretch) - g*sz;
    float r = h2(g + k*17.); vec2 at = floor(vec2(h1(r*91.), h1(r*37.))*(sz-3.))+1.;
    if (r > .55 && floor(f.x)==at.x && floor(f.y)==at.y) {
      float tw = .6+.4*sin(t*3.+r*60.);
      c += (r>.9?vec3(1.,.72,.4):r>.75?vec3(.5,.72,1.):vec3(.95,.92,.85))*(.3+k*.32)*tw;
    }
  }
  return c;
}
vec3 space(vec2 px){
  vec2 q = floor(px/2.)*2.;
  float n = fbm(vec2(q.x*.013, (q.y-scroll*.25)*.009)+vec2(0.,3.));
  float m = fbm(vec2(q.x*.02+9., (q.y-scroll*.35)*.016));
  return pal(smoothstep(.38,.95,n)*m*1.7, vec3(.032,.024,.065), vec3(.075,.045,.15), vec3(.18,.055,.16), vec3(.32,.09,.17), q/2.) + stars(px, 1.);
}
vec3 pool(vec2 px){
  // Light from above, moving through deep water
  float y = px.y - scroll*.8;
  vec2 q = vec2(px.x, y)*.021;
  float w = 0.; for(int i=0;i<3;i++){ float k=float(i); w += abs(sin(q.x*(2.+k)+sin(q.y*1.7+t*.4+k)*1.6+t*.25)+sin(q.y*(1.6+k*.7)-t*.3+k*2.)); }
  float ca = pow(1.-min(1., w*.32), 2.);
  float ray = pow(ns(vec2(px.x*.03+px.y*.012, t*.15)), 3.)*(1.-px.y/R.y)*1.1;
  vec3 c = pal(ca*.75+ray*.6+(1.-px.y/R.y)*.1, vec3(.012,.035,.075), vec3(.016,.075,.12), vec3(.024,.16,.19), vec3(.06,.31,.3), px);
  for(int l=0;l<2;l++){ float k=float(l); vec2 g=floor(vec2(px.x, px.y+t*(14.+k*18.))/(34.-k*8.)); float r=h2(g+k*9.);
    vec2 f=vec2(px.x, px.y+t*(14.+k*18.))-g*(34.-k*8.)-vec2(10.+r*12.+sin(t+r*20.)*3.,12.+r*8.);
    float d=length(f), br=1.+r*2.2; if(r>.84 && d<br && d>br-1.1) c=vec3(.13,.5,.47); }
  return c;
}
vec3 signal(vec2 px){
  // Stacked traces scrolling toward you, like a pulsar plot
  vec3 c = vec3(.04,.018,.075);
  float s = scroll*.5, row = 17.;
  for(int i=0;i<6;i++){
    float base = floor((px.y - s)/row) + float(i), y0 = base*row + s;
    float env = exp(-pow((px.x-120.)/62.,2.)*1.2);
    float a = ns(vec2(px.x*.075, base*3.7+t*.35))*ns(vec2(px.x*.21+5., base*1.3-t*.5));
    float y = y0 - a*env*64. - ns(vec2(px.x*.3, base+t))*2.;
    float d = px.y - y;
    if (d >= 0. && px.y < y0+row) c = mix(vec3(.05,.02,.09), vec3(.028,.012,.055), clamp(d/26.,0.,1.));
    if (d >= 0. && d < 1.) { float g = a*env*2.4; c = g>.62?vec3(.72,.3,.16):g>.26?vec3(.44,.13,.3):vec3(.2,.075,.27); }
  }
  return c;
}
vec3 filing(vec2 px){
  // Aisles of filing cabinets seen from above, drawers sliding
  vec2 q = vec2(px.x, px.y - scroll*1.1);
  float col = floor(q.x/40.), lane = mod(col, 2.);
  vec2 cell = vec2(40., 26.); vec2 g = floor(vec2(q.x, q.y + lane*13.)/cell), f = vec2(q.x, q.y+lane*13.) - g*cell;
  float r = h2(g), pull = step(.72, r)*(.5+.5*sin(t*.8+r*30.))*7.;
  vec3 a=vec3(.05,.02,.045), b=vec3(.105,.038,.07), c2=vec3(.19,.065,.09), d=vec3(.36,.2,.17);
  float edge = min(min(f.x, cell.x-1.-f.x), min(f.y, cell.y-1.-f.y));
  vec3 c = edge<1.?a:(edge<2.&&(f.y<3.||f.x<3.))?c2:b;
  if(f.x>13.&&f.x<27.&&f.y>8.+pull&&f.y<11.+pull) c = d;
  if(f.x>9.&&f.x<31.&&f.y>14.+pull&&f.y<20.+pull) c = r>.72?vec3(.45,.36,.27):c2;
  float v = fbm(vec2(px.x*.012, (px.y-scroll*.4)*.01)); c *= .42+v*.75;
  // Loose sheets
  for(int l=0;l<2;l++){ float k=float(l), sz=78.; vec2 z=vec2(px.x+sin(t*.6+k)*8., px.y-scroll*(1.7+k*.7)); vec2 e=floor(z/sz); float n=h2(e+k*5.);
    vec2 u=z-e*sz-vec2(20.+n*36.,38.); float an=t*(.5+n)+n*9.; u=mat2(cos(an),-sin(an),sin(an),cos(an))*u; u.x/=max(.25,abs(sin(t*.9+n*7.)));
    if(n>.5&&abs(u.x)<4.&&abs(u.y)<5.5) c = mod(floor(u.y),3.)==0.&&abs(u.x)<3.?vec3(.26,.2,.2):vec3(.42,.36,.31); }
  return c;
}
vec3 dinner(vec2 px){
  // Tablecloth at the edges, sauce simmering down the middle
  vec2 q = vec2(px.x, px.y - scroll);
  float edge = 26. + ns(vec2(q.y*.03, 1.))*16. + sin(q.y*.05+t)*2.;
  float side = min(px.x, 239.-px.x);
  if (side < edge) {
    vec2 g = floor(q/12.); float k = mod(g.x,2.)+mod(g.y,2.);
    vec3 c = k<.5?vec3(.3,.24,.2):k<1.5?vec3(.24,.075,.075):vec3(.17,.028,.05);
    return side > edge-3. ? vec3(.09,.02,.03) : c*.8;
  }
  float v = 0.; for(int i=0;i<9;i++){ float k=float(i), life=fract(t*(.13+h1(k)*.13)+h1(k+3.));
    vec2 at = vec2(48.+h1(k+floor(t*(.13+h1(k)*.13)+h1(k+3.))*7.)*144., mod(h1(k+11.)*400.+scroll, 400.)-20.);
    float rad = life*15., d = length(px-at); if(life<.86) v = max(v, smoothstep(rad, rad*.55, d)*.55 + step(length(px-at+rad*.35),rad*.22)*.5); else v=max(v,step(abs(d-rad*1.15),1.)*.55); }
  float n = fbm(vec2(q.x*.024+sin(q.y*.02+t*.3), q.y*.018));
  return pal(n*.62+v*.55, vec3(.085,.018,.03), vec3(.17,.032,.036), vec3(.31,.07,.035), vec3(.5,.15,.05), px);
}
vec3 prod(vec2 px){
  // Down the cold aisle: racks either side, cable trays below
  vec2 c0 = vec2(120., 96.); vec2 d = px - c0; float side = abs(d.x)/120.;
  float z = 30./max(.02, abs(d.x)/120.), rowy = d.y*z/30.;
  float q = z*2.2 + scroll*.09; vec3 c;
  if (abs(rowy) < 128. && side > .1) {
    vec2 g = floor(vec2(q*1.1, rowy/7.)), f = fract(vec2(q*1.1, rowy/7.));
    float r = h2(g + step(0.,d.x)*31.), on = step(.5, fract(t*(.4+r*2.2)+r*7.));
    c = f.y<.18||f.x<.08 ? vec3(.012,.016,.035) : vec3(.035,.05,.095);
    if (f.y>.42&&f.y<.72&&f.x>.55&&f.x<.82&&r>.4) c = mix(mix(vec3(.08,.36,.3), vec3(.5,.28,.08), step(.86,r)), vec3(.62,.08,.09), danger*step(.55,r))*(.35+.65*on);
    c *= clamp(side*1.7,.12,1.);
  } else {
    float yy = abs(d.y), zz = 128./max(1.,yy)*30.;
    float gx = abs(fract(d.x*zz/30./26.)-.5), gy = fract(zz*.07+scroll*.09*.6);
    c = (gx<.05||gy<.1)?vec3(.05,.075,.15):vec3(.016,.02,.045); c *= clamp(yy/150.,.08,1.);
  }
  return c + vec3(.25,.02,.03)*danger*.35*(.5+.5*sin(t*4.));
}
vec3 scene(int m, vec2 px){ return m==1?pool(px):m==2?signal(px):m==3?filing(px):m==4?dinner(px):m==5?prod(px):space(px); }
void main(){
  vec2 px = floor(vec2(uv.x, 1.-uv.y)*R);
  float w = blend*1.15 - (1.-px.y/R.y)*.15; // wipes in from the top, dithered
  int m = (bayer(px)+.47) < w*1.02 ? mode : prev;
  vec3 c = warp>.45 ? vec3(.032,.024,.065)+stars(px,1.) : scene(m, px);
  if (m!=0 && warp>0.) c = mix(c, vec3(.032,.024,.065)+stars(px,1.), smoothstep(0.,.45,warp));
  c = mix(c, c*vec3(1.35,.6,.62), danger*.35*float(m!=5));
  o = vec4(c, 1.);
}`;

export const BRIGHT_FS = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D src;
void main(){ vec3 c = texture(src, uv).rgb; float l = max(c.r, max(c.g, c.b)); o = vec4(c*smoothstep(.62, 1.05, l), 1.); }`;

export const BLUR_FS = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D src; uniform vec2 dir;
void main(){ vec3 c = texture(src, uv).rgb*.227; 
  c += (texture(src, uv+dir*1.385).rgb+texture(src, uv-dir*1.385).rgb)*.316;
  c += (texture(src, uv+dir*3.231).rgb+texture(src, uv-dir*3.231).rgb)*.0703; o = vec4(c, 1.); }`;

/** Final pass: upscale, shockwaves, tape damage while rewinding, then the tube itself. */
export const CRT_FS = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D src, glow; uniform vec2 outRes, shake; uniform float t, crt, tape, hit, flash, fade; uniform vec4 wave[4];
const vec2 R = vec2(240., 360.);
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
vec3 smp(vec2 u){ // sharp-bilinear: crisp pixels at any scale, no shimmer
  vec2 px = u*R, s = max(vec2(1.), floor(outRes/R)), f = fract(px)-.5, k = .5-.5/s;
  vec2 q = floor(px)+.5 + (f - clamp(f, -k, k))*s;
  return texture(src, q/R).rgb;
}
void main(){
  vec2 u = uv;
  vec2 c = u-.5;
  u = .5 + c*(1. + crt*.028*dot(c.yx*c.yx, vec2(1.)) );
  u += shake/R;
  for(int i=0;i<4;i++){ vec4 w = wave[i]; if(w.w<=0.) continue; vec2 d = (u - vec2(w.x, 1.-w.y))*R; float l = length(d), e = l-w.z; 
    if (abs(e)<16.) u -= d/max(l,1.)*cos(e/16.*1.57)*w.w*5./R; }
  float line = floor((1.-u.y)*R.y), track = 0.;
  if (tape>0.) {
    float band = smoothstep(.12,0.,abs(fract(u.y*.8+t*1.7)-.5)-.02);
    u.x += tape*(h(vec2(floor(line/2.), floor(t*30.)))-.5)*(.012+band*.09);
    u.x += tape*sin(u.y*9.+t*20.)*.004; track = band*tape;
  }
  if (u.x<0.||u.x>1.||u.y<0.||u.y>1.) { o = vec4(0.,0.,0.,1.); return; }
  float ab = hit*.007 + tape*.006;
  vec3 col = ab>0. ? vec3(smp(u+vec2(ab,0.)).r, smp(u).g, smp(u-vec2(ab,0.)).b) : smp(u);
  col += texture(glow, u).rgb*(.55+.25*crt);
  if (tape>0.) {
    float g = dot(col, vec3(.3,.59,.11)); col = mix(col, vec3(g*.82,g*.98,g*1.25), tape*.72);
    col += track*step(.72, h(vec2(floor(u.x*90.), line+floor(t*60.))))*.6;
  }
  float scale = outRes.y/R.y;
  if (crt>0. && scale>=2.) {
    float s = sin(fract((1.-u.y)*R.y)*3.14159), lum = max(col.r,max(col.g,col.b));
    col *= mix(1., mix(.66+.34*s, 1., lum*.55), crt);
    int m = int(gl_FragCoord.x)%3; vec3 k = m==0?vec3(1.07,.95,.95):m==1?vec3(.95,1.07,.95):vec3(.95,.95,1.07);
    col *= mix(vec3(1.), k, crt*.8)*1.1;
    vec2 v = u*(1.-u); col *= mix(1., clamp(pow(v.x*v.y*22., .16), 0., 1.), crt);
  }
  col = mix(col, vec3(1.,.96,.88), flash); col *= 1.-fade;
  o = vec4(col, 1.);
}`;
