export const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform vec2 uPointer;
  uniform bool uOrbit;
  uniform bool uMark;
  varying vec3 vTint;
  varying vec3 vSurface;
  varying float vDepth;

  const float TAU = 6.28318530718;
  mat2 turn(float angle) {
    return mat2(cos(angle), sin(angle), -sin(angle), cos(angle));
  }

  vec3 pose(vec3 p) {
    p.yz = turn(.10*sin(.43*uTime) + .16*uPointer.y) * p.yz;
    p.xz = turn(.09*cos(.34*uTime) - .18*uPointer.x) * p.xz;
    p.xy = turn(.10 + .16*sin(.26*uTime) + .11*uPointer.x) * p.xy;
    return p;
  }

  void main() {
    int id = gl_InstanceID;
    int channel = id % 3;
    vTint = channel == 0 ? vec3(.07,.84,1.) :
            channel == 1 ? vec3(.98,.33,.95) : vec3(.48,.42,1.);
    vec3 p;
    if (uMark) {
      // KEL's isometric cube. The three small faces line the missing corner.
      bool inner = id >= 3;
      p = inner ? vec3(uv/3.+1./6.,1./6.) : vec3(uv-.5,.5);
      if (channel == 1) p = p.zxy;
      if (channel == 2) p = p.yzx;
      vTint = channel == 0 ? vec3(.91,.47,.98) :
              channel == 1 ? vec3(.55,.36,.96) : vec3(.13,.83,.93);
      vSurface = vec3(uv, inner ? 1. : 0.);
      p.xz = turn(TAU/8. + .12*sin(.62*uTime) - .20*uPointer.x) * p.xz;
      p.yz = turn(.61548 + .06*sin(.53*uTime) + .10*uPointer.y) * p.yz;
      p *= .86;
    } else if (uOrbit && id == 6) {
      p = vec3((uv-.5)*3.4,0.);
      vTint = vec3(.45,.31,1.);
      vSurface = vec3(uv*2.-1.,1.);
    } else {
      // The trail and the electron share the same tilted plane and phase.
      float i = float(channel);
      float phase = uTime * (1.14 - .17*i) + .38 + i*2.13 + (channel == 2 ? 1.33 : 0.);
      float angle = uOrbit && id < 3 ? phase - uv.x*TAU : phase;
      vec3 a = pose(vec3(2.38*turn(i*TAU/3.)*vec2(1.,0.),0.));
      vec3 b = pose(vec3(.94*turn(i*TAU/3.)*vec2(0.,1.),1.63));
      p = a*cos(angle) + b*sin(angle);
      if (uOrbit && id >= 3) {
        p.xy += (uv-.5)*1.23;
        vSurface = vec3(uv*2.-1.,1.);
      } else if (uOrbit) {
        vec3 along = b*cos(angle) - a*sin(angle);
        vec2 side = normalize(vec2(-along.y,along.x));
        float across = uv.y*2.-1.;
        p.xy += side*across*.19;
        vSurface = vec3(across, uv.x, 0.);
      } else {
        p += position*.135;
        vSurface = normal;
      }
    }
    vDepth = smoothstep(-1.8, 1.8, p.z);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
  }
`;

export const fragmentShader = /* glsl */ `
  uniform bool uOrbit;
  uniform bool uMark;
  varying vec3 vTint;
  varying vec3 vSurface;
  varying float vDepth;

  void main() {
    if (uMark) {
      vec2 face = vSurface.xy;
      bool inner = vSurface.z > .5;
      float corner = min(face.x,face.y) - 2./3.;
      if (!inner && corner > 0.) discard;
      vec2 border = min(face,1.-face);
      float edge = min(border.x,border.y);
      if (!inner) edge = min(edge,-corner);
      float bevel = 1.-smoothstep(0.,inner ? .055 : .022,edge);
      float light = inner ? .62+.36*max(face.x,face.y) : .78+.28*face.y;
      gl_FragColor = vec4(vTint*light + bevel*.30,1.);
    } else if (uOrbit && vSurface.z > .5) {
      float d = dot(vSurface.xy,vSurface.xy);
      gl_FragColor = vec4(vTint, .65*exp(-6.*d));
    } else if (uOrbit) {
      float x = abs(vSurface.x);
      float tail = exp(-9.*vSurface.y);
      float head = exp(-160.*min(vSurface.y,1.-vSurface.y));
      float width = .055 + .048*vDepth + .11*tail;
      float aa = fwidth(x)*.6;
      float line = 1.-smoothstep(width-aa,width+aa,x);
      float glow = exp(-6.*x*x) * (.10 + .35*tail + .52*head);
      float alpha = (.32 + .48*vDepth + .56*tail)*line + glow;
      vec3 light = mix(vTint, vec3(1.), (.15+.75*tail)*line);
      gl_FragColor = vec4(light, min(1.,alpha));
    } else {
      vec3 n = normalize(vSurface);
      vec3 r = reflect(vec3(0.,0.,-1.),n);
      float rim = pow(1.-max(0.,n.z), 2.);
      float top = max(0., dot(n,vec3(-.42,.75,.48)));
      float shine = max(0., dot(n,normalize(vec3(-.34,.49,.84))));
      vec3 color = vec3(.034,.036,.13) + vTint*(.14+.76*top);
      color += vec3(.24,.37,.94) * smoothstep(.32,.99,r.x);
      color += mix(vTint,vec3(.96,.84,1.),.6) * rim;
      color += vec3(.94,.52,1.) * smoothstep(.64,1.,-r.y)*.78;
      color += vec3(1.)*(.48*pow(shine,12.) + .95*pow(shine,90.));
      gl_FragColor = vec4(color*(.78+.36*vDepth),1.);
    }
  }
`;
