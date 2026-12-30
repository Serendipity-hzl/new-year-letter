// 指尖拨沙风痕：鼠标扇风时在轨迹上吹起细碎金粉与风丝，随物理子步确定性积分
import * as THREE from 'three';

const N = 760;

export function createBrushFX() {
  const pos = new Float32Array(N * 3);
  const vel = new Float32Array(N * 3);
  const age = new Float32Array(N);
  const life = new Float32Array(N);
  const alp = new Float32Array(N);
  const sz = new Float32Array(N);

  for (let i = 0; i < N; i++) { age[i] = 99; life[i] = 1; pos[i * 3 + 1] = -999; }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alp, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 120);

  const mat = new THREE.ShaderMaterial({
    uniforms: { uProjScale: { value: 900 } },
    vertexShader: `
      attribute float aAlpha;
      attribute float aSize;
      uniform float uProjScale;
      varying float vAlpha;
      void main() {
        vAlpha = aAlpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uProjScale / max(0.5, -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying float vAlpha;
      void main() {
        vec2 p = (gl_PointCoord - 0.5) * 2.0;
        float d2 = dot(p, p);
        if (d2 > 1.0) discard;
        float glow = exp(-d2 * 3.4);
        gl_FragColor = vec4(vec3(0.98, 0.56, 0.17) * glow * vAlpha, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;

  let head = 0;
  let emitCarry = 0;
  let emitSerial = 0;

  function reset() {
    for (let i = 0; i < N; i++) { age[i] = 99; alp[i] = 0; sz[i] = 0; pos[i * 3 + 1] = -999; }
    head = 0; emitCarry = 0; emitSerial = 0;
  }

  // pointerInfo: { x, y, z, vx, vy, force } 或 null
  function step(dt, pointerInfo, projScale = 900) {
    mat.uniforms.uProjScale.value = projScale;
    if (pointerInfo && pointerInfo.force > 1) {
      const spd = Math.hypot(pointerInfo.vx || 0, pointerInfo.vy || 0);
      // 速度越快撒出的风痕越密
      const rate = Math.min(190, 40 + spd * 10);
      emitCarry += rate * dt;
      const toEmit = Math.floor(emitCarry);
      emitCarry -= toEmit;
      for (let k = 0; k < toEmit; k++) {
        const i = head; head = (head + 1) % N;
        emitSerial++;
        const h = Math.sin((i * 17.13 + emitSerial * 1.6180339887) * 12.9898) * 43758.5453;
        const r1 = h - Math.floor(h);
        // 确定性种子：基于槽位序号 + 已发射总数用累加相位
        const seedA = (head * 0.6180339887) % 1;
        const seedB = ((head * 0.3819660113) + k * 0.137) % 1;
        pos[i * 3] = pointerInfo.x + (seedA - 0.5) * 1.3;
        pos[i * 3 + 1] = pointerInfo.y + (seedB - 0.5) * 1.1;
        pos[i * 3 + 2] = (pointerInfo.z || 0) + (r1 - 0.5) * 0.6;
        vel[i * 3] = (pointerInfo.vx || 0) * 0.32 + (seedB - 0.5) * 1.5;
        vel[i * 3 + 1] = (pointerInfo.vy || 0) * 0.32 + 0.4 + (seedA - 0.3) * 1.3;
        vel[i * 3 + 2] = (r1 - 0.5) * 0.8;
        age[i] = 0;
        life[i] = 0.45 + seedA * 0.4;
        sz[i] = 0.018 + seedB * 0.028;
      }
    }
    for (let i = 0; i < N; i++) {
      if (age[i] >= life[i]) { alp[i] = 0; sz[i] = 0; continue; }
      age[i] += dt;
      const damp = Math.exp(-2.8 * dt);
      vel[i * 3] *= damp; vel[i * 3 + 1] *= damp; vel[i * 3 + 2] *= damp;
      vel[i * 3 + 1] += 0.55 * dt; // 微风托举上升
      pos[i * 3] += vel[i * 3] * dt;
      pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
      pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      const u = age[i] / life[i];
      alp[i] = Math.pow(1 - u, 1.7) * 0.42;
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.aAlpha.needsUpdate = true;
    geo.attributes.aSize.needsUpdate = true;
  }

  return { points, step, reset };
}
