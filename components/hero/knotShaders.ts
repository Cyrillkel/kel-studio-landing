export const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform vec2 uPointer;
  uniform float uFocus;
  varying vec3 vNormal;
  varying vec3 vPoint;
  varying vec3 vSection;
  varying float vShadow;
  varying float vPhase;

  const float TAU = 6.28318530718;

  mat2 rotate2(float a) {
    return mat2(cos(a), sin(a), -sin(a), cos(a));
  }

  vec3 path(float t, float r) {
    float s = 3.04 - r;
    return vec3(s*cos(2.*t) + r*cos(t), s*sin(2.*t) - r*sin(t), 1.16*sin(3.*t));
  }

  // Sweep a rounded rectangular profile along a trefoil. Three half-turns
  // join each sheet to its opposite on the next lap.
  vec3 sweep(float t, float r, float phase, vec2 section, vec2 face, float layer, out vec3 normal) {
    float s = 3.04 - r;
    vec3 tangent = normalize(vec3(-2.*s*sin(2.*t) - r*sin(t), 2.*s*cos(2.*t) - r*cos(t), 3.48*cos(3.*t)));
    vec3 across = normalize(vec3(tangent.y, -tangent.x, 0.));
    vec3 up = cross(across, tangent);
    float spacing = .203 + .022*cos(3.*t - phase) + .053*uFocus;
    mat2 twist = rotate2(1.5*t + .32*sin(3.*t + phase) + .15*uTime + .96 + .35*uPointer.x);
    vec2 offset = twist * (section + vec2(0., layer*spacing));
    vec2 n = twist * face;
    normal = across*n.x + up*n.y;
    return path(t, r) + across*offset.x + up*offset.y;
  }

  vec3 pose(vec3 p) {
    p.xy = rotate2(1.22 + .16*sin(.21*uTime) - .12*uPointer.x) * p.xy;
    p.yz = rotate2(.06 + .14*sin(.25*uTime) + .38*uPointer.y) * p.yz;
    p.xz = rotate2(.065*cos(.19*uTime) - .46*uPointer.x) * p.xz;
    return p;
  }

  void main() {
    float t = uv.x * TAU;
    float phase = uTime*.38;
    float r = .94 + .04*sin(phase);
    float layer = float(gl_InstanceID) - 2.;
    float edge = uv.y * 4.;
    mat2 quadrant = rotate2(floor(edge) * TAU * .25);
    float bend = fract(edge)*2.;
    vec2 face = quadrant * rotate2(min(bend, 1.) * TAU * .25) * vec2(1., 0.);
    vec2 corner = quadrant * vec2(1. - 2.*max(0., bend-1.), 1.);
    vec2 size = vec2(.60, .072);
    vec2 section = corner * (size - .034) + face * .034;
    vSection = vec3(section / size, layer);

    // Correct the normal for the changing tilt of the ribbon so reflections
    // follow the twist all the way across a broad face.
    vec3 normal, unused;
    vec3 p = sweep(t, r, phase, section, face, layer, normal);
    vec3 along = normalize(sweep(t + .002, r, phase, section, face, layer, unused) - p);
    vNormal = pose(normal - along * dot(normal, along));
    vPoint = pose(p);

    // Approximate the shadow of the crossing strand in light space.
    float other = t + TAU*.5;
    vec3 opposite = path(other, r);
    vec3 gap = pose(opposite) - vPoint;
    vec3 dir = pose(path(other + .01, r) - opposite) * 100.;
    other -= clamp(dot(gap.xy, dir.xy) / max(dot(dir.xy,dir.xy), .1), -.65, .65);
    gap = pose(path(other, r)) - vPoint;
    float separation = length(gap.xy - vec2(-.12,.24)*gap.z);
    vShadow = smoothstep(.1, 1.3, gap.z) * (1. - smoothstep(.54,2.05,separation));
    vPhase = 3.*t - uTime*1.1;
    vPoint.xy += vec2(.10, -.165 + .065*sin(phase)) + vec2(.12,-.1)*uPointer;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vPoint, 1.);
  }
`;

export const fragmentShader = /* glsl */ `
  uniform vec2 uPointer;
  uniform float uFocus;
  varying vec3 vNormal;
  varying vec3 vPoint;
  varying vec3 vSection;
  varying float vShadow;
  varying float vPhase;

  float band(float x, float center, float width) {
    // Spread subpixel reflections over a pixel while preserving their energy.
    float footprint = .67 * fwidth(x);
    float spread = sqrt(width*width + footprint*footprint);
    return (1. - smoothstep(0., spread, abs(x-center))) * width / spread;
  }

  void main() {
    vec3 view = normalize(cameraPosition - vPoint);
    vec3 n = normalize(vNormal);
    vec3 r = reflect(-view, n);
    float rim = pow(1. - clamp(dot(n,view), 0., 1.), 3.);
    float depth = smoothstep(-1.75, 1.5, vPoint.z);
    float hue = smoothstep(-2.5, 2.15, vPoint.x - .4*vPoint.y + .65*n.x);
    vec3 tint = mix(vec3(.03,.68,1.), vec3(.53,.20,1.), hue);

    // Coloured studio reflections and a narrow white strip on the bevels.
    float key = dot(r,vec3(.32,.85,-.42));
    vec3 color = vec3(.032,.045,.105) + tint*(.34 + .19*n.y + .27*r.x);
    color += vec3(.77,.88,1.) * (.62*band(key,.56,.45) + .54*band(key,.65,.065));
    color += vec3(.18,.56,1.) * (.65*band(r.x,-.72,.26) + .56*band(r.x,-.83,.055));
    color += vec3(.92,.53,1.) * (.54*band(r.y,-.76,.28) + .58*band(r.y,-.68,.056));
    color += mix(vec3(.33,.9,1.),vec3(1.,.58,.97),hue)*rim;

    // At grazing angles a single pixel can span most of the rounded edge.
    // Blend toward the average studio light there to prevent sparkling.
    float curvature = smoothstep(.09, .44, length(fwidth(n)));
    color = mix(color, vec3(.38,.42,.58) + .38*tint, .93*curvature);

    float x = abs(vSection.x);
    float edge = smoothstep(.94,.995,x);
    float exposed = smoothstep(1.,1.95,vSection.z*vSection.y);
    float grain = vSection.x*8.;
    float aa = fwidth(grain);
    float groove = 1. - smoothstep(.025-aa*.5, .095+aa*.5, abs(fract(grain+.5)-.5));
    color *= 1. - .28*groove*(1.-smoothstep(.16,.5,aa))*(1.-edge);
    color *= mix(.29,1.,max(edge,exposed));
    color *= (.49 + .55*depth) * (1. - .84*vShadow);

    // Thin moving highlights run the full length of the lamination.
    float wave = pow(.5 + .5*cos(vPhase), 12.);
    vec2 delta = vPoint.xy - uPointer*vec2(3.,-3.);
    float spot = uFocus * exp(-.42*dot(delta,delta));
    float trim = band(x,.894,.022) * exposed;
    color += (tint + vec3(.38,.31,.43)) * (.13 + .64*wave + .53*spot) * (trim + edge*.44);
    color += (tint + .22) * spot * (.15 + .42*rim);

    color = min(color,.8) + .20*(1. - exp(-max(color-.8,0.)*5.));
    gl_FragColor = vec4(color,1.);
  }
`;
