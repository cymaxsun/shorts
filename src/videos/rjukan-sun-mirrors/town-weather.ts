import * as T from "three";

export function winterProgress(t: number) {
  return T.MathUtils.smoothstep(t,11.55,14.80);
}

const ridgeAzimuth=.90;
const ridgeHeight=36.8;
const ridgeDistance=111.5;
const valleyReference=new T.Vector3(-23,0,8);

function solarPitch(t:number) {
  const shadowRise=.24+1.52*T.MathUtils.smoothstep(t,6.95,11.60)+22*winterProgress(t);
  return (ridgeHeight-shadowRise)/ridgeDistance;
}

function remainingDaylight(t:number) {
  return t>30?0:1-.44*winterProgress(t);
}

export function streetSunlight(t:number,x:number,y:number,z:number) {
  const projection=ridgeAzimuth*(x-valleyReference.x)+(z-valleyReference.z);
  const distance=y+(ridgeDistance+projection)*solarPitch(t)-ridgeHeight;
  return remainingDaylight(t)*T.MathUtils.smoothstep(distance,-.46,.58);
}

export function makeValleySun() {
  const disk=new T.Mesh(new T.PlaneGeometry(60,60),new T.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,
    uniforms:{visibility:{value:1}},
    vertexShader:`
      varying vec2 vDiscUv;
      void main(){
        vDiscUv=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }
    `,
    fragmentShader:`
      varying vec2 vDiscUv;
      uniform float visibility;
      void main(){
        float r=length(2.0*vDiscUv-1.0);
        float disc=1.0-smoothstep(.151,.181,r);
        float halo=exp(-6.5*r)*.36*(1.0-smoothstep(.57,.96,r));
        vec3 color=mix(vec3(1.0,.53,.17),vec3(4.15,2.98,1.62),disc);
        gl_FragColor=vec4(color,max(disc,halo)*visibility);
      }
    `,
  }));
  disk.layers.set(3);
  disk.renderOrder=1;
  const ray=new T.Vector3();
  return {
    disk,
    update:(cam:T.PerspectiveCamera,t:number)=>{
      disk.visible=t<20;
      if(!disk.visible) return;
      ray.set(-ridgeAzimuth,solarPitch(t),-1).normalize();
      disk.position.copy(cam.position).addScaledVector(ray,485);
      disk.quaternion.copy(cam.quaternion);
      disk.material.uniforms.visibility.value=1-.28*winterProgress(t);
    },
  };
}

export function addTownWeather(root:T.Group, yard:T.MeshStandardMaterial) {
  const pitch={value:solarPitch(0)};
  const towardSun={value:new T.Vector3()};
  const snow={value:0};
  const daylight={value:1};
  const shadowTint={value:1};
  const winterMaterials=new Map<T.Material,T.Material>();

  function withWeather(material:T.Material) {
    if (!(material instanceof T.MeshStandardMaterial)) return material;
    const cached=winterMaterials.get(material);
    if(cached) return cached;
    const winterMaterial=material.clone();
    const exposedYard=material===yard;
    winterMaterial.onBeforeCompile=(shader,renderer)=>{
      material.onBeforeCompile(shader,renderer);
      shader.uniforms.solarPitch=pitch;
      shader.uniforms.ridgeHeight={value:ridgeHeight};
      shader.uniforms.ridgeDistance={value:ridgeDistance};
      shader.uniforms.ridgeAzimuth={value:ridgeAzimuth};
      shader.uniforms.towardSun=towardSun;
      shader.uniforms.snowDepth=snow;
      shader.uniforms.streetDaylight=daylight;
      shader.uniforms.valleyReference={value:valleyReference};
      shader.uniforms.shadowTint=shadowTint;
      shader.uniforms.exposedYard={value:exposedYard?1:0};
      shader.vertexShader=shader.vertexShader.replace("#include <common>",`
        #include <common>
        varying vec3 weatherPosition;
      `).replace("#include <worldpos_vertex>",`
        #include <worldpos_vertex>
        vec4 weatherVertex = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          weatherVertex = instanceMatrix * weatherVertex;
        #endif
        weatherPosition = (modelMatrix * weatherVertex).xyz;
      `);
      shader.fragmentShader=shader.fragmentShader.replace("#include <common>",`
        #include <common>
        varying vec3 weatherPosition;
        uniform float solarPitch;
        uniform float ridgeHeight, ridgeDistance, ridgeAzimuth;
        uniform vec3 towardSun;
        uniform float snowDepth;
        uniform float streetDaylight;
        uniform vec3 valleyReference;
        uniform float shadowTint;
        uniform float exposedYard;
      `).replace("#include <normal_fragment_maps>",`
        #include <normal_fragment_maps>
        vec3 earthNormal = inverseTransformDirection(normal, viewMatrix);
        vec3 valley = weatherPosition-valleyReference;
        float border = valley.y + (ridgeDistance + ridgeAzimuth*valley.x + valley.z)*solarPitch - ridgeHeight;
        float reachesSnow = smoothstep(.40,.75,earthNormal.y);
        float drift = sin(weatherPosition.x*.72+sin(weatherPosition.z*.59))*.32
          + cos(weatherPosition.z*.85+weatherPosition.x*.25)*.25;
        float onRoof = smoothstep(2.1,4.2,weatherPosition.y);
        float settling = snowDepth * mix(1.0-smoothstep(-4.0,1.0,border),1.0,smoothstep(.74,1.0,snowDepth));
        float accumulation = reachesSnow * settling * (.18 + onRoof*.70 + exposedYard*.55)
          * smoothstep(-.46,.21,drift+snowDepth*.34);
        diffuseColor.rgb *= mix(vec3(1.0),vec3(.65,.77,.52),exposedYard*(1.0-snowDepth));
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.64,.73,.80),accumulation);
      `).replace("#include <opaque_fragment>",`
        float direct = smoothstep(-.46,.58,border) * streetDaylight;
        float incidence = max(0.0,dot(earthNormal,towardSun));
        outgoingLight *= mix(vec3(1.0),vec3(.64,.80,.98),shadowTint*(1.0-direct));
        outgoingLight += diffuseColor.rgb*vec3(2.72,1.90,.99)*direct*(.38+.62*incidence);
        #include <opaque_fragment>
      `);
    };
    const sourceProgram=material.customProgramCacheKey();
    winterMaterial.customProgramCacheKey=()=>sourceProgram+"rjukan-valley-sun";
    winterMaterials.set(material,winterMaterial);
    return winterMaterial;
  }

  root.traverse(object=>{
    if (!(object instanceof T.Mesh)) return;
    object.material=Array.isArray(object.material) ? object.material.map(withWeather) : withWeather(object.material);
  });

  const count=1480;
  const dimensions=new Float32Array(count*3);
  const offsets=new Float32Array(count*4);
  let seed=2711;
  const rand=()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
  for(let i=0;i<count;i++) {
    offsets[i*4]=rand();
    offsets[i*4+1]=rand();
    offsets[i*4+2]=rand();
    offsets[i*4+3]=rand();
  }
  const snowGeometry = new T.BufferGeometry();
  const position = new T.BufferAttribute(dimensions,3).setUsage(T.DynamicDrawUsage);
  snowGeometry.setAttribute("position",position);
  const snowMaterial = new T.ShaderMaterial({
    uniforms:{visibility:{value:0},gust:{value:0},time:{value:0}},
    transparent:true, depthWrite:false,
    vertexShader:`
      uniform float gust;
      varying float leaf;
      varying float phase;
      void main(){
        leaf = step(0.86,fract(float(gl_VertexID)*.6180339)) * gust;
        phase = float(gl_VertexID)*.284;
        vec4 eye=modelViewMatrix*vec4(position,1.0);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp((53.0+leaf*51.0)/max(1.0,-eye.z),1.5,13.0);
      }
    `,
    fragmentShader:`
      uniform float visibility;
      uniform float time;
      varying float leaf;
      varying float phase;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float spin=phase+time*5.3;
        vec2 rotated=mat2(cos(spin),-sin(spin),sin(spin),cos(spin))*p;
        float d=mix(length(p)*2.0,length(rotated*vec2(3.6,2.1)),leaf);
        float feather=1.0-smoothstep(.14,.98,d);
        vec3 copper=mix(vec3(.91,.33,.065),vec3(1.0,.67,.18),.5+.5*cos(phase));
        gl_FragColor=vec4(mix(vec3(.83,.91,1.0),copper,leaf),feather*visibility);
      }
    `,
  });
  const flakes=new T.Points(snowGeometry,snowMaterial);
  flakes.frustumCulled=false;
  flakes.layers.set(3);
  flakes.renderOrder=2;
  root.add(flakes);

  return (t:number)=>{
    const winter=winterProgress(t);
    pitch.value=solarPitch(t);
    towardSun.value.set(-ridgeAzimuth,pitch.value,-1).normalize();
    snow.value=winter;
    daylight.value=remainingDaylight(t);
    shadowTint.value=t>30?.56:1;
    const wind=T.MathUtils.smoothstep(t,11.45,12.32)*(1-T.MathUtils.smoothstep(t,15.55,17.75));
    flakes.visible=wind>0;
    if (!flakes.visible) return;
    const fall=t+2.85*winter;
    for(let i=0;i<count;i++) {
      const x=offsets[i*4], y=offsets[i*4+1], z=offsets[i*4+2], pace=offsets[i*4+3];
      dimensions[3*i]=T.MathUtils.euclideanModulo(x*70+fall*(1.35+pace*.94),70)-41;
      dimensions[3*i+1]=T.MathUtils.euclideanModulo(y*11-fall*(.83+pace*1.02),11);
      dimensions[3*i+2]=z*42-25+Math.sin(fall*1.4+x*22)*(.35+pace*.65);
    }
    position.needsUpdate=true;
    snowMaterial.uniforms.visibility.value=.82*wind;
    snowMaterial.uniforms.gust.value=1-T.MathUtils.smoothstep(t,12.3,13.5);
    snowMaterial.uniforms.time.value=t;
  };
}
