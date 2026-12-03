import * as T from "three";
import {NOINK} from "../../../templates/bridge/ink";
import {LIGHTING} from "./lighting";
import {cartSet, checkoutSet, deskSet, receiptSet, rewardSet, streetSet} from "./sets";
import {clamp,CUES,DONATION_AT,ease,FPS,mix,rewardClose,shotAt} from "./story";

type Shot=ReturnType<typeof shotAt>;

export class World {
  readonly root=new T.Group();
  private readonly cartRoot=new T.Group();
  private readonly deskRoot=new T.Group();
  private readonly checkoutRoot=new T.Group();
  private readonly receiptRoot=new T.Group();
  private readonly streetRoot=new T.Group();
  private readonly rewardRoot=new T.Group();
  private readonly sets={
    cart:this.cartRoot,desk:this.deskRoot,checkout:this.checkoutRoot,
    receipt:this.receiptRoot,street:this.streetRoot,reward:this.rewardRoot,
  };
  private readonly cart=cartSet(this.cartRoot);
  private readonly desk=deskSet(this.deskRoot);
  private readonly checkout=checkoutSet(this.checkoutRoot);
  private readonly receipt=receiptSet(this.receiptRoot);
  private readonly street=streetSet(this.streetRoot);
  private readonly reward=rewardSet(this.rewardRoot);
  private readonly hemi=new T.HemisphereLight();
  private readonly key=new T.DirectionalLight();
  private readonly fill=new T.DirectionalLight();
  private readonly fog=new T.Fog("#8797a9",8,30);

  constructor() {
    this.key.shadow.mapSize.set(1536,1536);
    this.key.shadow.bias=-.00018;
    this.key.shadow.normalBias=.018;
    this.key.shadow.intensity=.88;
    const shadowCamera=this.key.shadow.camera;
    shadowCamera.left=shadowCamera.bottom=-8;
    shadowCamera.right=shadowCamera.top=8;
    shadowCamera.near=.2;
    shadowCamera.far=25;
    shadowCamera.updateProjectionMatrix();
    this.fill.position.set(5,3,-2);
    this.root.add(...Object.values(this.sets),this.hemi,this.key,this.fill);
  }

  update(view:Shot,cam:T.PerspectiveCamera,scene:T.Scene) {
    const {s,t,pos,look,fov,roll}=view;
    const lights=LIGHTING[s.id];
    const street=s.id==="street";
    this.hemi.color.set(lights.sky);
    this.hemi.groundColor.set(lights.ground);
    this.hemi.intensity=lights.ambient;
    this.key.color.set(lights.key[0]);
    this.key.intensity=lights.key[1];
    this.key.position.set(...lights.key[2]);
    this.key.castShadow=s.light==="day";
    this.fill.color.set(lights.fill[0]);
    this.fill.intensity=lights.fill[1];
    this.fog.color.set(street?"#b9dcfa":"#5c80a5");
    this.fog.near=street?9.5:13;
    this.fog.far=street?28:35;
    scene.fog=this.fog;
    if (!(scene.background instanceof T.Color)) scene.background=new T.Color();
    scene.background.set(street?"#b9dcfa":s.light==="day"?"#7294b3":"#3a4768");
    Object.entries(this.sets).forEach(([id,root])=>{root.visible=id===s.id;});

    cam.position.set(...pos);
    cam.fov=fov;
    cam.lookAt(...look);
    cam.rotateZ(roll);
    cam.layers.enable(NOINK);
    cam.updateProjectionMatrix();

    switch(s.id) {
      case "cart":this.animateCart(t);break;
      case "desk":this.animateDesk(t,cam);break;
      case "checkout":this.animateCheckout(t);break;
      case "receipt":this.animateReceipt(t);break;
      case "street":this.animateStreet(t,cam);break;
      case "reward":this.animateReward(t,cam);break;
    }
    return cam.position.distanceTo(new T.Vector3(...look));
  }

  private animateCart(t:number) {
    const {cart,plaque,pivot,stars}=this.cart;
    const hit=CUES.hook+.03;
    const q=t-hit;
    const landing=clamp((t-.035)/(hit-.035))**1.75;
    const rebound=q>=0?.28*Math.sin(q*18)*Math.exp(-q*3.9):0;
    plaque.position.y=mix(3.16,1.24,landing)+rebound;
    plaque.rotation.z=mix(-.15,.065,landing)+rebound*.23;
    plaque.rotation.y=.06+Math.sin(t*2)*.045;
    const reveal=ease(CUES.price-.16,CUES.price+.10,t);
    pivot.rotation.z=mix(-1.22,.14,reveal)+Math.sin(Math.max(0,t-CUES.price)*12)*.35*Math.exp(-Math.max(0,t-CUES.price)*2.45);
    pivot.scale.setScalar(mix(.44,1,reveal));
    cart.position.x=mix(-.18,.24,ease(hit,hit+.53,t))-.08*ease(hit+.54,hit+3,t);
    cart.rotation.y=.23+rebound*.13;
    stars.forEach((spark,i)=>{
      const p=clamp(q/.35);
      spark.visible=q>=0&&p<1;
      const angle=.22+i*Math.PI/3.5;
      spark.position.set(Math.cos(angle)*(.84+p*.94),1.37+Math.sin(angle)*(.30+p*.62),.55);
      spark.rotation.z=angle+p*.7;
      spark.scale.setScalar((.16+i%3*.025)*(1-p));
    });
  }

  private animateDesk(t:number,cam:T.Camera) {
    const {sanmay,result,available,light,screenLight}=this.desk;
    const search=ease(CUES.search-.32,CUES.search+.25,t);
    result.scale.setScalar(mix(.001,1,search));
    const show=ease(CUES.available-.11,CUES.available+.15,t);
    available.scale.setScalar(mix(.001,1,show));
    const clock=CUES.desk+.8;
    const reaction=ease(CUES.available-.045,CUES.available+.12,t);
    sanmay.root.position.x=-.61+.095*search-.13*reaction;
    sanmay.root.position.y=.43-.041*search+.087*reaction;
    sanmay.pose(cam,t,t<CUES.search?"neutral":show<.1?"nervous":"shock","sit",mix(-.25,.63,ease(clock,CUES.search,t)),
      .49*ease(CUES.search-.58,CUES.search-.08,t)*(1-ease(CUES.available-.19,CUES.available+.18,t)));
    light.intensity=13.2+.14*Math.sin(t*1.9);
    screenLight.intensity=.85+search*.87+show*1.45;
  }

  private animateCheckout(t:number) {
    const {stamp,ticket,messages,scan,indicator,scanLight,statusLamps}=this.checkout;
    const moments=[CUES.cart+.08,CUES.paid,CUES.owner];
    let drop=0;
    let active=-1;
    moments.forEach((cue,i)=>{
      drop+=ease(cue-.14,cue,t)*(1-ease(cue+.045,cue+.35,t));
      if(t>=cue) active=i;
    });
    messages.forEach((message,i)=>{message.visible=active===i;});
    statusLamps.forEach((lamp,i)=>lamp.color.set(i<=active?"#a8daaa":"#ac786b"));
    const move=.73*ease(CUES.checkout,CUES.cart+.08,t)+.76*ease(CUES.cart+.55,CUES.paid,t)+.74*ease(CUES.paid+1.1,CUES.owner,t);
    ticket.position.x=-1.17+move;
    ticket.position.y=1.035-.063*drop;
    ticket.rotation.y=-.05+.063*Math.sin(t*1.6);
    stamp.position.x=ticket.position.x;
    stamp.position.y=2.19-.64*drop;
    stamp.rotation.z=-.06*drop;
    const checking=t>=CUES.payment && t<CUES.paid;
    const scanProgress=ease(CUES.payment,CUES.paid,t);
    scan.position.x=ticket.position.x-.80+1.6*scanProgress;
    scan.visible=checking;
    indicator.color.set(active>=1?"#aaffcd":checking?"#ffd48e":"#a9a8c2");
    scanLight.position.x=scan.position.x;
    scanLight.intensity=checking?.38+.75*Math.sin(scanProgress*Math.PI):0;
  }

  private animateReceipt(t:number) {
    const {receipt,voided}=this.receipt;
    const feed=ease(CUES.canceled-.56,CUES.canceled-.22,t);
    const drop=ease(CUES.canceled-.22,CUES.canceled,t);
    const tidy=ease(CUES.souvenir-.11,CUES.souvenir+.32,t);
    receipt.rotation.set(-1.51,0,.11-.14*tidy);
    receipt.position.x=-.61-.08*tidy;
    voided.visible=feed>.005;
    voided.scale.set(mix(.79,1,feed),mix(.06,1,feed),1);
    voided.position.set(.52-.06*drop-.03*tidy,.57+.22*feed-.66*drop,-.77+.17*feed+.97*drop);
    voided.rotation.set(mix(-.54,-1.51,drop),0,mix(.06,-.13,drop)+.11*tidy);
  }

  private animateStreet(t:number,cam:T.Camera) {
    const {address,door,pedestrian,pedestrianShadow,clerk,owner}=this.street;
    const walk=ease(CUES.street+.18,CUES.address+.67,t);
    const desk=ease(CUES.register-.4,CUES.register+.23,t);
    pedestrian.root.position.x=mix(-1.32,.70,walk);
    pedestrian.root.position.z=mix(1.52,-.55,walk);
    pedestrianShadow.position.x=pedestrian.root.position.x;
    pedestrianShadow.position.z=pedestrian.root.position.z;
    pedestrian.pose(cam,t,t<CUES.address?"neutral":"relief",walk<=.004||walk>.996?"stand":"stroll",.54);
    const signHit=ease(CUES.address-.27,CUES.address+.13,t)*(1-ease(CUES.address+.25,CUES.address+.75,t));
    address.scale.setScalar(1+signHit*.10);
    door.rotation.y=-.76*ease(CUES.address+.02,CUES.address+.47,t);
    clerk.pose(cam,t,"relief","stand",.44,.50*desk);
    owner.visible=desk>.005;
    owner.position.set(.24*(1-desk),mix(.56,.69,desk),mix(-.18,.45,desk));
    owner.rotation.y=-.38*(1-desk);
  }

  private animateReward(t:number,cam:T.Camera) {
    const {office,tabletop,envelope,card,final,price}=this.reward;
    office.visible=t<DONATION_AT/FPS;
    tabletop.visible=!office.visible;
    if (office.visible) {
      this.animateCheckHandoff(t,cam);
      return;
    }
    const charity=ease(CUES.charity-.29,CUES.charity+.32,t);
    const school=ease(CUES.school-.42,CUES.school+.22,t);
    const double=ease(CUES.double-.25,CUES.double+.18,t);
    const callback=ease(CUES.callback-.14,CUES.callback+.22,t);
    const punch=ease(CUES.finalPunch-.14,CUES.finalPunch+.18,t);
    envelope.visible=charity>.004;
    envelope.position.y=mix(-.67,.83,charity)-.40*punch;
    envelope.rotation.z=mix(-.18,-.022,charity)-.12*punch;
    card.visible=school>.005;
    card.position.x=.28*callback;
    card.position.y=mix(.47,1.84,school)-.29*punch;
    card.rotation.z=-.06+.035*Math.sin(t*3.3);
    final.visible=double>.001;
    final.position.y=mix(.18,1.08,double)-.11*punch;
    final.position.z=.56+.15*punch;
    final.scale.setScalar(mix(.65,.91,double)+.037*punch);
    final.rotation.z=mix(.155,-.03,double);
    price.visible=callback>.02;
    price.position.y=mix(2.72,2.22,callback)-.15*punch;
    price.scale.setScalar(callback);
    price.rotation.z=.12+Math.sin((t-CUES.callback)*8)*.29*Math.exp(-Math.max(0,t-CUES.callback)*1.5);
  }

  private animateCheckHandoff(t:number,cam:T.Camera) {
    const {check,executive,recipient,report,staff}=this.reward;
    const present=ease(CUES.present-.38,CUES.present+.14,t);
    const handoff=ease(CUES.offer-.70,CUES.offer-.11,t);
    const pull=ease(CUES.offer-.12,CUES.offer+.40,t);
    const close=rewardClose(t);
    const setDown=ease(CUES.charity-.36,CUES.charity+.015,t);
    report.visible=present<.98;
    report.position.y=mix(1.19,.49,present);
    report.position.z=mix(.57,.24,present);
    report.rotation.z=.07-.37*present;
    check.root.visible=present>.005;
    check.root.position.set(mix(-.28,-.02,handoff)+.20*pull+.12*close,
      mix(.30,1.25,present)+.035*pull+.315*close-.61*setDown,mix(.28,.57,present)+.77*close);
    check.root.rotation.set(-.10*(1-present),mix(-.22,0,handoff),mix(-.09,.028,handoff)+.14*setDown);
    check.draw(clamp((t-CUES.squint-.21)/(CUES.morphEnd-CUES.squint-.21)));

    const edge=check.width*.506;
    const left=check.root.localToWorld(new T.Vector3(-edge,.025,.023));
    const right=check.root.localToWorld(new T.Vector3(edge,-.045,.023));
    const release=ease(CUES.offer-.08,CUES.offer+.20,t);
    const take=ease(CUES.offer-.43,CUES.offer-.13,t);
    const give=present*(1-release);
    [give,take].forEach((grip,i)=>{
      const pinch=ease(.76,.97,grip);
      check.grips[i].visible=pinch>.005;
      check.grips[i].scale.set(.060*pinch,.043*pinch,.024*pinch);
    });
    executive.pose(cam,t,"smile","stand",.47,undefined,{side:1,target:left,amount:give});
    recipient.pose(cam,t,take<.7?"neutral":pull<.76?"shock":"smile","stand",-.57,undefined,{side:-1,target:right,amount:take});
    staff[0].pose(cam,t,"neutral","stand",.34+.18*Math.sin(t*1.15));
    staff[1].pose(cam,t,"neutral","sit",-.32+.16*Math.sin(t*.93));
  }
}
