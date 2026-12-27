import * as THREE from 'three';
import { extend, STUDIO } from '../lib/glsl.js';

/** Optical crystal. `foot` is the height of the solid glass base. */
export function crystal({ foot, shoulder, thickness }) {
  const material = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    transmission: 0.96,
    ior: 1.52,
    thickness,
    roughness: 0.04,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
  });
  return extend(material, {
    key: 'crystal',
    uniforms: { uFoot: { value: foot }, uShoulder: { value: shoulder } },
    pars: `uniform float uFoot, uShoulder;\n${STUDIO}`,
    after: {
      transmission_fragment: /* glsl */ `
        vec3 toEye = normalize(vViewPosition);
        float facing = saturate(abs(dot(normal, toEye)));
        // Glass is outlined by what it bends away: this keeps the edge readable on bright sets.
        totalDiffuse *= mix(vec3(1.0), vec3(0.34, 0.29, 0.25), pow(1.0 - facing, 2.2) * 0.85);
        // Solid glass in the foot and shoulders gathers the studio and throws it back as glints.
        float solid = 1.0 - smoothstep(uFoot * 0.75, uFoot * 1.15, vObj.y);
        solid = max(solid, 0.55 * smoothstep(uShoulder, uShoulder + 0.12, vObj.y));
        vec3 bent = normalize(normal + 0.4 * vec3(0.0, sin(vObj.y * 34.0), 0.0));
        vec3 inside = refract(-toEye, bent, 0.66);
        inside = normalize((vec4(inside, 0.0) * viewMatrix).xyz);
        totalSpecular += solid * studioLight(inside, 0.12) * vec3(0.30, 0.28, 0.25);
      `,
    },
  });
}

/**
 * Perfume seen through a round bottle. The view ray is bent into the liquid, coloured by the distance it
 * travels, bent out again, and picks up whatever light lies behind.
 */
export function perfume({ radius, tube, shared }) {
  const material = new THREE.MeshPhysicalMaterial({ color: '#000000', roughness: 0.08, specularIntensity: 0.35 });
  return extend(material, {
    key: 'perfume',
    uniforms: { ...shared, uRadius: { value: radius }, uTube: { value: tube } },
    vertexPars: 'varying vec3 vEye; varying vec3 vNorm; varying vec4 vSeen;',
    vertex: 'vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; vNorm = normal; vSeen = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
    pars: /* glsl */ `
      uniform mat4 modelMatrix;
      uniform sampler2D uBehind;
      uniform vec3 uGlow, uAbsorb;
      varying vec4 vSeen;
      uniform float uRadius, uTube;
      varying vec3 vEye, vNorm;
      ${STUDIO}
    `,
    after: {
      emissivemap_fragment: /* glsl */ `
        vec3 ray = normalize(vObj - vEye);
        vec3 wall = normalize(vNorm);
        float top = smoothstep(0.5, 0.9, wall.y);
        vec3 inRay = refract(ray, wall, 0.735);
        float flatLen = max(length(inRay.xz), 1e-3);
        float run = max(0.0, -2.0 * uRadius * dot(inRay.xz / flatLen, normalize(vObj.xz + 1e-4))) / flatLen;
        run = mix(run, uRadius, top);
        vec3 leave = vObj + inRay * run;
        vec3 farWall = normalize(vec3(leave.x, 0.0, leave.z) + 1e-4);
        vec3 outRay = refract(inRay, -farWall, 1.2);
        // Rays that cannot escape at the rim reflect inside and stay dim.
        float escapes = step(0.01, dot(outRay, outRay));
        outRay = mix(reflect(inRay, -farWall), outRay, escapes);

        vec3 behind = normalize(mat3(modelMatrix) * outRay);
        float straight = dot(outRay, normalize(vec3(-vEye.x, 0.0, -vEye.z)));
        // The set behind, turned about by the liquid as a round lens would.
        vec2 seen = vSeen.xy / vSeen.w * 0.5 + 0.5 - behind.xy * vec2(-0.09, 0.05);
        vec3 light = texture2D(uBehind, seen).rgb * (0.55 + 0.45 * escapes)
          + uGlow * (smoothstep(0.35, 1.0, straight) + 0.12)
          + studioLight(behind, 0.25) * 0.22;
        vec3 dye = exp(-uAbsorb * run / (2.0 * uRadius));

        // The dip tube, found where the bent ray passes closest to the bottle's axis.
        vec2 dir = inRay.xz / flatLen;
        float miss = abs(vObj.x * dir.y - vObj.z * dir.x) / uTube;
        float aa = fwidth(miss);
        float inTube = (1.0 - smoothstep(1.0 - aa, 1.0 + aa, miss)) * (1.0 - top);
        light *= 1.0 - inTube * mix(0.12, 0.5, smoothstep(0.3, 1.0, miss));

        // A bright meniscus where the surface meets the glass.
        totalEmissiveRadiance += light * dye * (1.0 + 0.35 * top);
      `,
    },
  });
}

export const obsidian = () =>
  new THREE.MeshPhysicalMaterial({ color: '#040303', roughness: 0.07, clearcoat: 1, clearcoatRoughness: 0.03 });

export const steel = () => new THREE.MeshStandardMaterial({ color: '#B9B4AC', metalness: 1, roughness: 0.25 });

/**
 * Printed cotton paper: the maps carry which parts are paper, ink or metallic foil. `name` adds a label's
 * changing name, written over from left to right.
 */
export function paper({ map, finish, grain, name }) {
  const material = new THREE.MeshStandardMaterial({
    map,
    roughnessMap: finish,
    metalnessMap: finish,
    roughness: 1,
    metalness: 1,
    bumpMap: grain,
    bumpScale: 0.35,
  });
  if (!name) return material;
  return extend(material, {
    key: 'named-paper',
    uniforms: name,
    pars: /* glsl */ `
      uniform sampler2D uNamePrev, uNameNext; uniform float uNameMix; uniform vec4 uNameBox; uniform vec3 uNameInk;
      // Four samples inside each pixel, each one mip sharper: small print stays crisp instead of smearing.
      vec4 crisp(sampler2D image, vec2 uv, vec2 dx, vec2 dy) {
        return 0.25 * (
          textureGrad(image, uv + 0.125 * dx + 0.375 * dy, dx * 0.5, dy * 0.5) + textureGrad(image, uv - 0.125 * dx - 0.375 * dy, dx * 0.5, dy * 0.5) +
          textureGrad(image, uv + 0.375 * dx - 0.125 * dy, dx * 0.5, dy * 0.5) + textureGrad(image, uv - 0.375 * dx + 0.125 * dy, dx * 0.5, dy * 0.5));
      }
    `,
    after: {
      map_fragment: /* glsl */ `
        diffuseColor.rgb = diffuse * crisp(map, vMapUv, dFdx(vMapUv), dFdy(vMapUv)).rgb;
        vec2 nameUv = (vMapUv - uNameBox.xy) / uNameBox.zw;
        vec2 within = step(vec2(0.0), nameUv) * step(nameUv, vec2(1.0));
        float written = smoothstep(0.0, 1.0, (uNameMix * 1.5 - nameUv.x) * 2.0);
        vec2 nameDx = dFdx(nameUv), nameDy = dFdy(nameUv);
        float ink = mix(crisp(uNamePrev, nameUv, nameDx, nameDy).r, crisp(uNameNext, nameUv, nameDx, nameDy).r, written);
        diffuseColor.rgb = mix(diffuseColor.rgb, uNameInk, ink * within.x * within.y);
      `,
    },
  });
}
