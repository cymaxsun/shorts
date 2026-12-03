import * as T from "three";
import {NOINK} from "../../../templates/bridge/ink";
import {LIGHTS, LOOK} from "../../../templates/bridge/lights";
import {CHAR, TONE, untone} from "../../../templates/bridge/shade";
import {CARD_K} from "../../../templates/bridge/cardshade";
import {cloudHD} from "../../../templates/bridge/paint";
import {bay, dig, port, ramen, slice, Set} from "./sets";
import {ramp} from "./transit";
import {cameraAt, clamp, FPS, SetName, shotAt} from "./story";

const skyVertex = `varying vec3 direction;
void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`;
const skyFragment = `varying vec3 direction;
uniform vec3 c0,c1,c2,c3,c4;
uniform vec4 e;
uniform vec3 sunDirection;
uniform float sunset;
void main(){
  vec3 v=normalize(direction);
  float y=asin(clamp(v.y,-1.,1.));
  vec3 c=mix(c0,c1,smoothstep(0.,e.x,y));
  c=mix(c,c2,smoothstep(e.x,e.y,y));
  c=mix(c,c3,smoothstep(e.y,e.z,y));
  c=mix(c,c4,smoothstep(e.z,e.w,y));
  float cosSun=dot(v,sunDirection);
  c+=vec3(.38,.16,.05)*pow(max(cosSun,0.),28.)*sunset;
  c+=vec3(3.7,1.9,.75)*smoothstep(.99946,.99967,cosSun)*sunset;
  gl_FragColor=vec4(c,1.);
}`;
const waterVertex = `varying vec3 p;
void main(){
   vec4 w=modelMatrix*vec4(position,1.0);
   p=w.xyz;
   gl_Position=projectionMatrix*viewMatrix*w;
}`;
const waterFragment = `varying vec3 p;
uniform vec3 nearCol, farCol, crestCol, horizon;
uniform float time, gold;
float hash(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){
  vec2 i=floor(p), f=fract(p);
  vec2 s=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),s.x),mix(hash(i+vec2(0,1)),hash(i+1.),s.x),s.y);
}
void main() {
  float d=distance(cameraPosition,p);
  vec2 q=p.xz;
  float x=q.x*.45,z=q.y;
  float warble=noise(q*.24+vec2(time*.05,-time*.13));
  float s1=sin(z*3.05 + sin(x*1.51+time*.38)*.8 + time*1.20 + warble*2.);
  float s2=sin(z*8.0 + sin(x*2.98-time*.53)*.71-time*1.60);
  float s3=sin(q.x*.16+q.y*.17+time*.72)*.36;
  float a=s1*.59+s2*.16+s3;
  float w=noise(vec2(q.x*.65,q.y*.82)+vec2(time*.066,time*.043));
  float wide=noise(q*.11);
  vec3 tone=mix(nearCol,farCol,clamp(d/135.,0.,1.));
  tone*=.84+a*.17+wide*.31;
  float ridge=smoothstep(.65,.85,s1*.69+s2*.31)*smoothstep(.48,.72,w);
  float wash=smoothstep(.52,.85,warble+.08*s1)*.11;
  float reflection=1.-smoothstep(.3,28.,abs(q.x+30.+q.y*.21));
  tone=mix(tone,crestCol,(ridge*.44+wash)*exp(-d*.0045));
  tone+=vec3(.16,.084,.023)*reflection*gold*(.5+max(0.,a)*1.35);
  tone=mix(tone,horizon,smoothstep(99.,400.,d)*.78);
  gl_FragColor=vec4(tone,1.);
}`;
const colors = () => ({value:new T.Color()});

const sets: Record<SetName,()=>Set> = {bay,slice,ramp,port,dig,ramen};

export class World {
  root=new T.Group();
  private sets=new Map<SetName,Set>();
  private activeSet: Set | undefined;
  private underground=untone("#23243b");
  private sun=new T.DirectionalLight("#fff0d6",2.8);
  private hemi=new T.HemisphereLight("#dcecff","#676985",.52);
  private sky=new T.Mesh(new T.SphereGeometry(670,32,20),new T.ShaderMaterial({
    uniforms:{c0:colors(),c1:colors(),c2:colors(),c3:colors(),c4:colors(),e:{value:new T.Vector4()},sunDirection:{value:new T.Vector3()},sunset:{value:0}},
    vertexShader:skyVertex,fragmentShader:skyFragment,side:T.BackSide,depthWrite:false,fog:false,
  }));
  private water=new T.Mesh(new T.PlaneGeometry(1100,1100),new T.ShaderMaterial({
    uniforms:{nearCol:colors(),farCol:colors(),crestCol:colors(),horizon:colors(),time:{value:0},gold:{value:0}},
    vertexShader:waterVertex,fragmentShader:waterFragment,
  }));
  private clouds:T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>[]=[];
  private cloudsByLight={
    day:[1,2,3].map(i=>cloudHD(i,LOOK.day.cloud)),
    golden:[1,2,3].map(i=>cloudHD(i,LOOK.golden.cloud)),
  };
  private fog=new T.Fog("#b9d5ea",26,227);
  private lightKey="";
  private target=new T.Vector3();

  constructor() {
    this.sky.layers.set(NOINK);
    this.sky.renderOrder=-4;
    this.sky.frustumCulled=false;
    this.water.rotation.x=-Math.PI/2;
    this.water.position.y=-.027;
    this.water.layers.set(NOINK);
    this.root.add(this.sky,this.water,this.sun,this.sun.target,this.hemi);
    for(let i=0;i<15;i++){
      const angle=(i/15)*Math.PI*2;
      const m=new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({transparent:true,depthWrite:false,fog:false,map:this.cloudsByLight.day[i%3],opacity:.92}));
      m.layers.set(NOINK);
      m.position.set(Math.cos(angle)*224,22+(i*37%46),Math.sin(angle)*224);
      m.scale.set(58+i%4*15,29+i%4*7.5,1);
      m.lookAt(0,m.position.y,0);
      this.clouds.push(m);
      this.root.add(m);
    }
  }

  update(shot:ReturnType<typeof shotAt>,frame:number,camera:T.PerspectiveCamera,scene:T.Scene,pixelScale:number) {
    const path=cameraAt(shot,frame);
    camera.position.set(...path.pos);
    this.target.set(...path.look);
    camera.fov=path.fov;
    camera.lookAt(this.target);
    camera.rotateZ(T.MathUtils.degToRad(path.roll));
    camera.layers.enable(NOINK);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    let stage=this.sets.get(shot.set);
    if (!stage) {
      stage=sets[shot.set]();
      this.sets.set(shot.set,stage);
      this.root.add(stage.root);
    }
    if (this.activeSet && this.activeSet !== stage) this.activeSet.root.visible=false;
    this.activeSet=stage;
    stage.root.visible=true;
    const phase=clamp((frame-shot.a)/(shot.b-shot.a));
    stage.pose(frame/FPS,shot.id,camera,phase);
    const outdoors=shot.set!=="dig";
    this.water.visible=outdoors && shot.set!=="ramp";
    this.water.position.z=shot.set==="slice"?-547.91:0;
    this.sky.position.copy(camera.position);
    this.sky.visible=outdoors;
    this.clouds.forEach((cloud)=>{cloud.visible=outdoors;});
    scene.fog=outdoors?this.fog:null;
    scene.background=outdoors?null:this.underground;

    const light=LIGHTS[shot.light], look=LOOK[shot.light];
    const isTunnel=shot.set==="dig";
    const isGolden=shot.light==="golden";
    const lit: [number,number,number] = isTunnel ? [1.53,1.19,.89] : isGolden ? [1.54,1.11,.75] : light.lit;
    const shade: [number,number,number] = isTunnel ? [.30,.34,.53] : isGolden ? [.27,.25,.42] : light.shade;
    const lift: [number,number,number] = isTunnel ? [.055,.038,.070] : light.lift;
    TONE.uLitCol.value.set(...lit);
    TONE.uShadeCol.value.set(...shade);
    TONE.uShadeLift.value.set(...lift);
    TONE.uLambert.value=light.lambert;
    TONE.uSideK.value=light.sideK;
    TONE.uTerm.value=light.term;
    TONE.uBounce.value.set(...look.bounce);
    TONE.uSat.value=look.sat;
    const actorTint: [number,number,number] = isTunnel ? [1.0,.86,.79] : light.charTint;
    CHAR.uCharTint.value.set(...actorTint);
    CHAR.uCharShade.value=light.charShade;
    CHAR.uGrad.value=light.charGrad;
    CHAR.uBodyGrad.value=light.bodyGrad;
    CHAR.uSideTint.value.set(...light.sideTint);
    CARD_K.uPx.value=pixelScale;

    const az=Math.atan2(shot.lightAnchor.look[0]-shot.lightAnchor.pos[0],shot.lightAnchor.look[2]-shot.lightAnchor.pos[2])+T.MathUtils.degToRad(isTunnel?68:shot.light==="day"?102:32);
    const el=T.MathUtils.degToRad(isTunnel?40:light.el);
    this.sun.position.set(Math.cos(el)*Math.sin(az),Math.sin(el),Math.cos(el)*Math.cos(az)).multiplyScalar(75);
    this.sun.target.position.set(0,0,0);
    this.sun.color.set(light.sunCol);
    this.sun.intensity=light.sunI;
    this.fog.color.copy(untone(look.sky.c[0]));
    this.fog.near=shot.set==="ramen"?12:27;
    this.fog.far=shot.set==="ramen"?160:317;
    this.water.material.uniforms.time.value=frame/FPS;
    if(this.lightKey!==shot.light) {
      this.lightKey=shot.light;
      const sky=this.sky.material.uniforms,w=this.water.material.uniforms;
      look.sky.c.forEach((c,i)=>untone(c,sky["c"+i].value));
      sky.e.value.set(...look.sky.e.slice(1).map(T.MathUtils.degToRad) as [number,number,number,number]);
      sky.sunDirection.value.set(-.57,.125,-.812).normalize();
      sky.sunset.value=isGolden?1:0;
      for(const [name,c] of [["nearCol",look.water.near],["farCol",look.water.far],["crestCol",look.water.crest],["horizon",look.sky.c[0]]]){
        untone(c,w[name].value);
      }
      w.gold.value=isGolden?1:0;
      this.clouds.forEach((m,i)=>{m.material.map=this.cloudsByLight[shot.light][i%3];});
    }
    return this.target;
  }
}
