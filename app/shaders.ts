// ─── Trail (Buffer A) shaders ────────────────────────────────────────────────
export const trailVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position, 1.0);
  }
`;

export const trailFragmentShader = /* glsl */ `
  uniform sampler2D uPrevTrail;   // previous trail FBO
  uniform vec2      uMouse;       // normalised [0,1] mouse pos
  uniform float     uRadius;      // base brush radius
  uniform float     uVelocity;    // normalised mouse speed [0..1]
  uniform vec2      uResolution;  // FBO resolution

  varying vec2 vUv;

  void main() {
    vec2 uv = vUv;
    vec2 px = 1.0 / uResolution;

    // ── 9-tap Laplacian diffusion: mask spreads outward as it decays ──
    float c  = texture2D(uPrevTrail, uv).r;
    float n  = texture2D(uPrevTrail, uv + vec2( 0.0,    px.y)).r;
    float s  = texture2D(uPrevTrail, uv + vec2( 0.0,   -px.y)).r;
    float e  = texture2D(uPrevTrail, uv + vec2( px.x,   0.0 )).r;
    float w  = texture2D(uPrevTrail, uv + vec2(-px.x,   0.0 )).r;
    float ne = texture2D(uPrevTrail, uv + vec2( px.x,   px.y)).r;
    float nw = texture2D(uPrevTrail, uv + vec2(-px.x,   px.y)).r;
    float se = texture2D(uPrevTrail, uv + vec2( px.x,  -px.y)).r;
    float sw = texture2D(uPrevTrail, uv + vec2(-px.x,  -px.y)).r;

    // Weighted diffusion kernel (cardinals weighted more than diagonals)
    float blurred = c * 0.36
                  + (n + s + e + w) * 0.10
                  + (ne + nw + se + sw) * 0.06;

    // Expand: blend toward the max of centre vs. blurred → outward spread
    float spread  = max(c, blurred);
    float diffused = mix(c, spread, 0.09);

    // ── Decay (reduced to 0.003 so reveals linger longer) ──
    float decayed = max(0.0, diffused - 0.003);

    // ── No-op until real mouse input arrives (sentinel x < 0) ──
    if (uMouse.x < 0.0) {
      gl_FragColor = vec4(decayed, decayed, decayed, 1.0);
      return;
    }

    // ── Velocity-based radius: slow = pooling ink, fast = thin trailing line ──
    float dynamicRadius = uRadius * mix(1.40, 0.35, clamp(uVelocity, 0.0, 1.0));

    // ── Aspect-ratio-corrected distance so the brush is circular on screen ──
    // Without this, raw UV distance on a 16:9 viewport produces a tall oval.
    // Scaling dx by (W/H) makes 1 unit = 1 screen-height in both axes.
    float aspect = uResolution.x / uResolution.y;
    vec2  diff   = (uv - uMouse) * vec2(aspect, 1.0);
    float dist   = length(diff);

    // ── Wide aqueous softness: full-radius gradient, no hard edge ──
    float brush = smoothstep(dynamicRadius, 0.0, dist);

    float trail = clamp(decayed + brush, 0.0, 1.0);
    gl_FragColor = vec4(trail, trail, trail, 1.0);
  }
`;

// ─── Main (full-screen composite) shaders ────────────────────────────────────
export const mainVertexShader = /* glsl */ `
  uniform vec2 uResolution; // window pixel size
  uniform vec2 uImageRes;   // loaded image pixel size

  varying vec2 vUv;
  varying vec2 vCoverUv;

  void main() {
    vUv = uv;

    // ── "Cover" UV: image fills the viewport without stretching ──
    float winAspect = uResolution.x / uResolution.y;
    float imgAspect = uImageRes.x   / uImageRes.y;
    float ratio     = winAspect / imgAspect;

    // If window is wider than image (ratio > 1): fit width, crop height.
    // If window is taller than image (ratio < 1): fit height, crop width.
    float xScale = (ratio > 1.0) ? 1.0 : (winAspect / imgAspect);
    float yScale = (ratio > 1.0) ? (imgAspect / winAspect) : 1.0;

    vCoverUv = vec2(
      (uv.x - 0.5) * xScale + 0.5,
      (uv.y - 0.5) * yScale + 0.5
    );

    gl_Position = vec4(position, 1.0);
  }
`;

export const mainFragmentShader = /* glsl */ `
  uniform sampler2D uImage1;    // base image
  uniform sampler2D uImage2;    // reveal image
  uniform sampler2D uTrail;     // trail FBO
  uniform float     uTime;
  uniform vec2      uMouse;
  uniform float     uRadius;

  varying vec2 vUv;
  varying vec2 vCoverUv;

  void main() {
    vec2 uv    = vUv;
    float mask = texture2D(uTrail, uv).r;

    // ── Edge distortion: high-freq sine where mask is in boundary band [0.1, 0.9] ──
    float edge = smoothstep(0.1, 0.38, mask) * smoothstep(0.9, 0.62, mask);
    vec2 edgeDisp = vec2(
      sin(uv.y * 46.0 + uTime * 4.3) * 0.0065,
      sin(uv.x * 43.0 + uTime * 3.9) * 0.0065
    ) * edge;

    // ── Aqueous distortion inside the mask interior ──
    float wave = sin(uv.x * 20.0 + uTime * 3.0) * 0.004
               + sin(uv.y * 18.0 + uTime * 2.5) * 0.004;

    vec2 distUv = vCoverUv + vec2(wave) * mask + edgeDisp;

    // ── Base image (no lens effect) ──
    vec4 base = texture2D(uImage1, distUv);

    // ── Lens refraction: magnify image2 toward mouse centre (0.03 warp) ──
    vec2 lensOffset = (uMouse - vCoverUv) * 0.03 * mask;
    vec2 refractUv  = distUv + lensOffset;

    // ── Chromatic aberration: RGB split at the extreme edges of the reveal ──
    float caEdge = smoothstep(0.0, 0.35, mask) * smoothstep(1.0, 0.65, mask);
    float ca     = 0.008 * caEdge;
    float rr     = texture2D(uImage2, refractUv + vec2( ca, 0.0)).r;
    float gg     = texture2D(uImage2, refractUv               ).g;
    float bb     = texture2D(uImage2, refractUv - vec2( ca, 0.0)).b;
    vec4 reveal  = vec4(rr, gg, bb, 1.0);

    // ── Soft internal vignette: magic forest fades darkly at circle edges ──
    float vignette = smoothstep(0.0, 0.5, mask);
    reveal.rgb *= vignette;

    gl_FragColor = mix(base, reveal, mask);
  }
`;
