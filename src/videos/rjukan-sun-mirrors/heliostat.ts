import {CanvasTexture, Mesh, MeshStandardMaterial, type Group, type Texture} from "three";
import {placePbrModel, type PbrBundle} from "../../lib/pbr3d";

function sunGlint() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const glow = ctx.createRadialGradient(78, 47, 1, 78, 47, 38);
  glow.addColorStop(0, "#fff");
  glow.addColorStop(0.16, "#ddd");
  glow.addColorStop(0.42, "#525252");
  glow.addColorStop(1, "#000");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 128, 128);
  return new CanvasTexture(canvas);
}

export function mountHeliostat(
  assets: PbrBundle,
  parent: Group,
  x: number,
  z: number,
  yaw: number,
  landscape?: Texture,
  winterLandscape?: Texture,
) {
  const stand = placePbrModel(parent, assets.models, "heliostat", {
    at: [x, -.03, z], rotY: yaw, scale: 1.36, ground: false, centerXZ: false,
  });
  const tilt = stand.getObjectByName("ElevationJoint");
  const glass = stand.getObjectByName("MirrorGlass");
  if (!tilt || !(glass instanceof Mesh)) throw new Error("Heliostat model requires an elevation joint and silvered glass");

  const motor = assets.materials.steel.clone();
  motor.color.set("#526675");
  motor.metalness = 0.45;
  motor.roughness = 0.46;
  const steel = assets.materials.steel.clone();
  steel.color.set("#7c90a1");
  steel.metalness = 0.65;
  steel.roughness = 0.40;
  const concrete = assets.materials.plaster.clone();
  concrete.color.set("#b4bcc6");
  concrete.roughness = 0.88;
  const foundation = assets.materials.plaster.clone();
  foundation.color.set("#677382");
  foundation.roughness = 0.90;
  // Dual-tone antique bronze-gold vs bright sculpted gold ornament so bevels read deeply 3D
  const gold = assets.materials.gold.clone();
  gold.color.set("#b07428");
  gold.metalness = 0.78;
  gold.roughness = 0.39;
  const gilding = assets.materials.gold.clone();
  gilding.color.set("#f7c85c");
  gilding.metalness = 0.76;
  gilding.roughness = 0.23;
  stand.traverse(part => {
    if (!(part instanceof Mesh) || part === glass || Array.isArray(part.material)) return;
    switch (part.material.name) {
      case "Concrete foot": part.material = concrete; break;
      case "Stone foundation": part.material = foundation; break;
      case "Painted motor housing": part.material = motor; break;
      case "Antique gold": part.material = gold; break;
      case "Gold ornament": part.material = gilding; break;
      default: part.material = steel;
    }
  });

  const reflection = new MeshStandardMaterial({
    name: "Silvered glass", color: "#f4f7fb", metalness: 1, roughness: 0.009,
    envMapIntensity: 1.78, emissive: "#fff2cf", emissiveIntensity: 0, emissiveMap: sunGlint(),
  });
  const shaderState = {
    mirrorLandscape: {value: landscape ?? null},
    winterMix: {value: 0},
    winterLandscape: {value: winterLandscape ?? landscape ?? null},
    sunSweep: {value: -1},
    sunCatch: {value: 0},
  };
  if (landscape) {
    reflection.onBeforeCompile = shader => {
      shader.uniforms.mirrorLandscape = shaderState.mirrorLandscape;
      shader.uniforms.winterLandscape = shaderState.winterLandscape;
      shader.uniforms.winterMix = shaderState.winterMix;
      shader.uniforms.sunSweep = shaderState.sunSweep;
      shader.uniforms.sunCatch = shaderState.sunCatch;
      shader.vertexShader = shader.vertexShader.replace("#include <common>", `
        #include <common>
        varying vec3 glassPosition;
        varying vec3 glassNormal;
        varying vec2 glassUv;
      `).replace("#include <worldpos_vertex>", `
        #include <worldpos_vertex>
        glassPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;
        glassNormal = mat3(modelMatrix) * normal;
        glassUv = uv;
      `);
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `
        #include <common>
        uniform samplerCube mirrorLandscape;
        uniform samplerCube winterLandscape;
        uniform float winterMix;
        uniform float sunSweep;
        uniform float sunCatch;
        varying vec3 glassPosition;
        varying vec3 glassNormal;
        varying vec2 glassUv;
      `).replace("#include <opaque_fragment>", `
        float edgeX = abs(glassUv.x * 2.0 - 1.0);
        float edgeY = abs(glassUv.y * 2.0 - 1.0);
        float edge = smoothstep(0.78, 1.0, max(edgeX, edgeY));
        float topLeftShadow = smoothstep(0.84, 0.99, glassUv.y) * 0.28 + smoothstep(0.16, 0.01, glassUv.x) * 0.22;
        vec2 wave = vec2(sin(glassUv.y * 7.2 + glassUv.x * 4.1), sin(glassUv.x * 8.4 - glassUv.y * 3.5));
        vec3 wavyNormal = normalize(glassNormal + vec3(wave * (0.0009 + 0.0014 * edge), 0.0));
        vec3 ray = reflect(normalize(glassPosition - cameraPosition), wavyNormal);
        float mip = 0.48 + edge * 0.55;
        vec3 autumnRefl = textureCube(mirrorLandscape, ray, mip).rgb;
        vec3 winterRefl = textureCube(winterLandscape, ray, mip).rgb;
        vec3 reflectedLandscape = mix(autumnRefl, winterRefl, winterMix);
        // Crisp diagonal illustrated glass sheen bands
        float diag = glassUv.x * 0.85 + glassUv.y * 0.52;
        float sheen1 = smoothstep(0.055, 0.0, abs(diag - 0.78)) * 0.14;
        float sheen2 = smoothstep(0.024, 0.0, abs(diag - 0.90)) * 0.09;
        // Dramatic golden solar sweep + starburst hot core when catching the sun
        float sweepBand = smoothstep(0.32, 0.0, abs(diag - sunSweep)) * sunCatch;
        vec2 glareP = glassUv - vec2(0.56, 0.62);
        float core = exp(-length(glareP) * 5.2) * sunCatch;
        float starH = exp(-abs(glareP.y) * 28.0) * exp(-abs(glareP.x) * 3.5) * sunCatch;
        float starV = exp(-abs(glareP.x) * 28.0) * exp(-abs(glareP.y) * 3.5) * sunCatch;
        float silverFade = edge * 0.14;
        vec3 tinted = mix(reflectedLandscape * vec3(0.95, 0.99, 1.02), vec3(0.16, 0.22, 0.30), silverFade);
        tinted *= (1.0 - topLeftShadow);
        tinted += vec3(0.96, 0.99, 1.04) * (sheen1 + sheen2);
        tinted += vec3(1.25, 0.92, 0.36) * (sweepBand * 0.78 + core * 0.95 + (starH + starV) * 0.65);
        outgoingLight = tinted * (1.02 + 0.12 * sunCatch) + totalEmissiveRadiance;
        #include <opaque_fragment>
      `);
    };
    reflection.customProgramCacheKey = () => "rjukan-cube-mirror-v2";
  }
  glass.material = reflection;
  glass.castShadow = false;
  return {tilt, reflection, shaderState};
}
