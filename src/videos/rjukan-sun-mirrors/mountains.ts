import * as T from "three";
import {placePbrModel, type PbrBundle} from "../../lib/pbr3d";

type MountainLayer = {
  at: [number, number, number];
  yaw?: number;
  size: [number, number, number];
  slopeStart: number;
  forest?: number;
  snowline: number;
  distanceTint: string;
};

function randomGenerator(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

let spruceMap: T.CanvasTexture | undefined;

function paintedSpruce() {
  if (spruceMap) return spruceMap;
  const image = document.createElement("canvas");
  image.width = 96;
  image.height = 176;
  const ink = image.getContext("2d")!;
  const random = randomGenerator(277);
  ink.fillStyle = "#424d3b";
  ink.fillRect(46, 32, 4, 140);
  for (let i = 0; i < 15; i++) {
    const progress = i / 14;
    const top = 4 + progress * 130;
    const spread = 6 + 37 * Math.sin(progress * 1.55);
    const branch = ink.createLinearGradient(48 - spread, 0, 48 + spread, 0);
    branch.addColorStop(0, i % 2 ? "#70916c" : "#61846b");
    branch.addColorStop(.48, "#496c56");
    branch.addColorStop(1, "#2f574a");
    ink.fillStyle = branch;
    ink.beginPath();
    ink.moveTo(48 + random()*4-2, top - (i ? 12 : 0));
    ink.lineTo(48-spread*.47, top+12);
    ink.lineTo(48-spread, top+26+random()*4);
    ink.lineTo(48-spread*.52, top+21);
    ink.lineTo(48-spread*.75, top+30);
    ink.lineTo(47, top+25);
    ink.lineTo(48+spread*.79, top+31);
    ink.lineTo(48+spread*.52, top+22);
    ink.lineTo(48+spread, top+28);
    ink.lineTo(48+spread*.27, top+10);
    ink.closePath();
    ink.fill();
  }
  spruceMap = new T.CanvasTexture(image);
  spruceMap.colorSpace = T.SRGBColorSpace;
  return spruceMap;
}

export function addPaintedTreeline(surface: T.Mesh, candidates: number[], count: number) {
  if (candidates.length===0) return;
  const elevation=surface.geometry.attributes.position;
  const random = randomGenerator(872);
  const geometry = new T.PlaneGeometry(1,1);
  geometry.translate(0,.49,0);
  const trees = new T.InstancedMesh(geometry,new T.MeshStandardMaterial({
    map:paintedSpruce(), roughness:1, side:T.DoubleSide, alphaTest:.49,
    emissive:"#5d785a", emissiveIntensity:.10,
  }),count);
  const dummy = new T.Object3D();
  const shade = new T.Color();
  for (let placed = 0; placed < count; placed++) {
    const i = candidates[Math.floor(random()*candidates.length)];
    const x = elevation.getX(i), y = elevation.getY(i), z = elevation.getZ(i);
    const h = 3.1 + random()*5.1;
    dummy.position.set(x+(random()-.5)*4.5,y-.36,z+(random()-.5)*4.5);
    dummy.rotation.y=(random()-.5)*1.85;
    dummy.scale.set(h*(.37+random()*.21),h,1);
    dummy.updateMatrix();
    trees.setMatrixAt(placed,dummy.matrix);
    shade.setHSL(.33+random()*.13,.13+random()*.15,.40+random()*.27);
    trees.setColorAt(placed,shade);
  }
  surface.add(trees);
}

/** Dress the Vestfjord elevation model with belts of woodland, bare stone, and high snow. */
export function placeMountainLayer(assets: PbrBundle, root: T.Group, layer: MountainLayer) {
  const mountain=placePbrModel(root,assets.models,"terrain",{
    at:layer.at,rotY:layer.yaw??0,ground:false,centerXZ:false,castShadow:false,receiveShadow:false,
  });
  mountain.scale.set(...layer.size);
  mountain.updateMatrixWorld(true);
  const material=assets.materials.valley.clone();
  material.vertexColors=false;
  material.color.set(layer.distanceTint);
  const rock=assets.materials.mountainRock.map;
  const snow=assets.materials.snow.map;
  material.onBeforeCompile = shader => {
    shader.uniforms.rockAlbedo={value:rock};
    shader.uniforms.snowAlbedo={value:snow};
    shader.vertexShader=shader.vertexShader.replace("#include <common>", `
      #include <common>
      attribute vec2 cover;
      varying vec2 terrainCover;
      varying vec3 terrainWorldNormal;
    `).replace("#include <begin_vertex>", `
      #include <begin_vertex>
      terrainCover = cover;
      terrainWorldNormal = normalize(mat3(modelMatrix) * normal);
    `);
    shader.fragmentShader=shader.fragmentShader.replace("#include <common>", `
      #include <common>
      uniform sampler2D rockAlbedo;
      uniform sampler2D snowAlbedo;
      varying vec2 terrainCover;
      varying vec3 terrainWorldNormal;
    `).replace("#include <map_fragment>", `
      vec2 mountainUv = vMapUv;
      vec3 grass = texture2D(map, mountainUv).rgb;
      float shade = texture2D(map, mountainUv * .37 + vec2(.21,.33)).g;
      vec3 canopy = mix(vec3(.045,.080,.054), vec3(.125,.184,.103), smoothstep(.13,.43,shade));
      vec3 stone = mix(vec3(.22,.24,.22), texture2D(rockAlbedo, mountainUv * .74).rgb, .38) * vec3(.54,.67,.71);
      // Faceted alpine snow shading so distant peaks show crisp blue-violet shadow planes instead of flat white cutouts
      float peakSun = clamp(dot(normalize(terrainWorldNormal), normalize(vec3(-0.68, 0.45, 0.56))) * 0.5 + 0.5, 0.0, 1.0);
      vec3 snowShadeCol = mix(vec3(.56, .68, .86), vec3(.92, .96, 1.0), smoothstep(.22, .82, peakSun));
      vec3 frost = mix(vec3(.78,.86,.95), texture2D(snowAlbedo, mountainUv * .67).rgb, .45) * snowShadeCol;
      vec3 albedo = mix(mix(canopy, grass * vec3(.44,.58,.40), .33), stone, terrainCover.x);
      diffuseColor.rgb *= mix(albedo, frost, terrainCover.y);
    `).replace("#include <opaque_fragment>", `
      outgoingLight += diffuseColor.rgb * .22;
      #include <opaque_fragment>
    `);
  };
  material.customProgramCacheKey=()=>"rjukan-woodland-rock-snow";
  const surfaces: T.Mesh[] = [];
  mountain.traverse(object=>{if(object instanceof T.Mesh)surfaces.push(object);});
  const direction=layer.at[2]<0?-1:1;
  const valleyFloor=(-32-layer.at[1])/layer.size[1];
  const world=new T.Vector3();
  for(const object of surfaces) {
    const geo=object.geometry.clone();
    const position=geo.attributes.position;
    const trees:number[]=[];
    for(let i=0;i<position.count;i++) {
      world.fromBufferAttribute(position,i).applyMatrix4(object.matrixWorld);
      const depth=world.z*direction;
      const rise=T.MathUtils.smoothstep(depth,layer.slopeStart,layer.slopeStart+32);
      const y=position.getY(i);
      const slopeHeight=T.MathUtils.lerp(Math.min(y,valleyFloor),y,rise);
      position.setY(i,slopeHeight);
      const grove=Math.sin(world.x*.062+world.z*.091)+.64*Math.cos(world.z*.077-world.x*.04);
      if (rise>.61 && slopeHeight*layer.size[1]+layer.at[1]>-.5 && depth<layer.slopeStart+167
        && Math.abs(world.x)<172 && y>10 && y<62 && grove>-.65) trees.push(i);
    }
    geo.computeVertexNormals();
    const normal=geo.attributes.normal;
    const masks=new Float32Array(position.count*2);
    for(let i=0;i<position.count;i++) {
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
      const folding=Math.sin(x*.055+Math.sin(z*.061)*1.65)*.63 + Math.sin(z*.094+x*.033)*.37;
      const steep=1-normal.getY(i);
      masks[2*i]=T.MathUtils.smoothstep(steep + .18*folding,.20,.56);
      masks[2*i+1]=T.MathUtils.smoothstep(y + folding*7,layer.snowline-5,layer.snowline+8)*(1-steep*.70);
    }
    geo.setAttribute("cover",new T.BufferAttribute(masks,2));
    object.geometry=geo;
    object.material=material;
    if (layer.forest) addPaintedTreeline(object,trees,layer.forest);
  }
  return mountain;
}
