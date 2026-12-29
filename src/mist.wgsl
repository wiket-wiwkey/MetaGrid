// Low-resolution premultiplied mist layer. Coordinates are normalized by height.
@group(0) @binding(0) var<uniform> frame: vec4f;

@vertex fn vertex(@builtin(vertex_index) n: u32) -> @builtin(position) vec4f {
  let pos=array<vec2f,3>(vec2f(-1.,-1.),vec2f(-1.,3.),vec2f(3.,-1.));
  return vec4f(pos[n],0.,1.);
}

fn hash(p:vec2f) -> f32 {
  var a=fract(vec3f(p.xyx)*vec3f(.1031,.1030,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}

fn noise(p:vec2f) -> f32{
  let cell=floor(p);
  let f=fract(p);
  let d=f*f*(3.-2.*f);
  return mix(mix(hash(cell),hash(cell+vec2f(1,0)),d.x),
             mix(hash(cell+vec2f(0,1)),hash(cell+1.),d.x),d.y);
}

fn cloud(pos:vec2f) -> f32{
  let turn=mat2x2f(1.69,1.14,-1.14,1.69);
  var p=pos;
  var strength=.53;
  var f=0.;
  for(var i=0;i<4;i++){
    f+=noise(p)*strength;
    p=turn*p+8.13;
    strength*=.49;
  }
  return f;
}

// One speck of ice per cell. Slow and fast layers have independent parallax.
fn ice(p:vec2f,t:f32)->f32{
  let k=p+vec2f(t*.135,-t*.07);
  let id=floor(k);
  let seed=hash(id);
  let center=.17+.66*vec2f(seed,hash(id+1.9));
  let q=fract(k)-center;
  let d=length(vec2f(.54*q.x-.27*q.y,.55*q.x+q.y));
  let light=.6+.4*sin(28.*seed+t*.59);
  let size=.009+seed*.009;
  return light*(1.-smoothstep(.0,size,d)+.12*(1.-smoothstep(.0,.052,d)));
}

@fragment fn fragment(@builtin(position) xy:vec4f) -> @location(0) vec4f{
  let t=frame.z;
  let uv=xy.xy/frame.xy;
  let p=xy.xy/frame.y;
  let skew=vec2f(p.x*.87+.28*p.y,p.y*.98+.31*p.x);
  let n=cloud(skew*2.35+vec2f(t*.017,-.011*t));
  let f=cloud(skew*vec2f(3.,5.8)+vec2f(n*.7+.019*t,n*1.35));
  let light=smoothstep(.35,.8,f);
  let ridge=skew.y+(.34*n+.12*f)+.034*sin(.15*t+skew.x*2.);
  let veil=exp(-19.*abs(ridge-1.04))+.49*exp(-37.*abs(ridge-1.13));
  let beam=pow(.5+.5*sin(skew.x*10.+2.*n-.055*t),6.);
  let side=pow(abs(uv.x*2.-1.),3.);
  let level=(.045*light+.056*veil+.018*beam)*(.5+side*.9);
  let flecks=(ice(p*9.,t)*.48+ice(p*5.7+49.,t*1.27)*.42)*(1.-.55*uv.y);
  let color=mix(vec3f(.44,.55,.92),vec3f(.86,.64,1.),n);
  return vec4f(color*level+vec3f(.86,.88,1.)*flecks,level+flecks);
}
