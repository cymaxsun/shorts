import * as T from "three";
import {ctex} from "../../../templates/bridge/paint";
import {NOINK} from "../../../templates/bridge/ink";
import {Actor, type Expression} from "./actors";
import {buildKitchen, shadow} from "./kitchen";
import {CARD_L, DIE, card, cardStack, die, hand, outs, tray} from "./props";
import {at, cameraAt, clamp, FLASH_TIME, lerp, mixPoint, pulse, smooth, TABLE_Y, type Point} from "./story";

const lineZ = .27;
const lineY = TABLE_Y + .009;
const lineX = (i:number) => (i-2)*.254;
const deckPosition:Point = [.66,TABLE_Y+.003,-.13];
const trayAnchor:Point = [.92,TABLE_Y,-.52];
const stackZ = -.035;
const hitX = -.37;
const missX = .35;
const closingPileX = .045;
const closingPileZ = .15;
const queenOnPile:Point = [closingPileX,TABLE_Y+39*.0087+.011,closingPileZ];
const mugOnTable:Point = [1.33,TABLE_Y,-.66];
const dieX = (i:number) => (i-1)*.36;
const alternative = [
  [-Math.PI/2,0,0],[0,0,-Math.PI/2],[Math.PI,0,0],
] as const;

const normalDie = (i:number) => new T.Quaternion().setFromEuler(new T.Euler(0,(i-1)*.079,0));
const changedDie = (i:number) => new T.Quaternion().setFromEuler(new T.Euler(...alternative[i]));
const up = new T.Vector3(0,1,0);
const topDownUp = new T.Vector3(0,1,-.0001);

function label(parent:T.Group, phrase:string, width:number, length:number, accent="#4d3548") {
  const map = ctex("cursed-label-" + phrase + accent,280,88,(g) => {
    g.fillStyle="#ebd1a8";
    g.strokeStyle="#9c785f";
    g.lineWidth=4;
    g.beginPath(); g.roundRect(6,7,268,74,14); g.fill(); g.stroke();
    g.fillStyle=accent;
    g.font="800 50px Arial";
    g.textAlign="center"; g.textBaseline="middle";
    g.fillText(phrase,140,46);
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(width,length),
    new T.MeshBasicMaterial({map,transparent:true,alphaTest:.12,color:"#fff3de"}));
  mesh.layers.set(NOINK);
  mesh.rotation.x=-Math.PI/2;
  parent.add(mesh);
  return mesh;
}

function dampKick(t:number, when:number) {
  const time=t-when;
  return time>=0 && time<.23 ? Math.sin(94*time)*Math.exp(-22*time) : 0;
}

export class KitchenWorld {
  private readonly kitchen = buildKitchen();
  readonly root = this.kitchen.root;
  private readonly player = new Actor("player",this.root);
  private readonly friend = new Actor("friend",this.root);
  private readonly tray = tray(this.root);
  private readonly dice = Array.from({length:3},(_,index) => die(this.tray,index));
  private readonly diceShadows = this.dice.map(() => shadow(this.tray,.37,.36,.4));
  private readonly comparison = new T.Group();
  private readonly examples = [0,1].map(() => this.dice.map((_,i) => die(this.comparison,i)));
  private readonly probabilities = [0,1].map(() => label(this.comparison,"1 in 216",.47,.15));
  private readonly cards = hand.map(([rank,suit]) => card(this.root,rank,suit));
  private readonly cardShadows = this.cards.map(() => shadow(this.root,.29,.37,.28));
  private readonly deck = cardStack(this.root,26,["Q","clubs"],true);
  private readonly secondHalf = cardStack(this.root,26,["6","spades"],true);
  private readonly hits = outs(this.root);
  private readonly hitPile = cardStack(this.root,8,["4","hearts"]);
  private readonly missPile = cardStack(this.root,40,["Q","clubs"]);
  private readonly closingPile = cardStack(this.root,39,["J","diamonds"]);
  private readonly closingQueen = card(this.root,"Q","clubs");
  private readonly counts = [
    label(this.root,"8",.215,.102,"#4d604f"),
    label(this.root,"40",.215,.102,"#8b4550"),
  ];

  constructor() {
    this.root.add(this.comparison);
    this.comparison.position.set(.73,TABLE_Y,-.234);
    this.examples.forEach((row,r) => row.forEach((mesh,i) => {
      mesh.position.set((i-1)*.286,.097,r === 0 ? -.375 : .125);
      mesh.quaternion.copy(r === 0 ? normalDie(i) : changedDie(i));
    }));
    this.probabilities.forEach((mesh,i) => mesh.position.set(0,.011,i === 0 ? -.177 : .324));
    this.hitPile.position.set(hitX,TABLE_Y,stackZ);
    this.missPile.position.set(missX,TABLE_Y,stackZ);
    this.hitPile.rotation.y = .045;
    this.missPile.rotation.y = -.095;
    this.closingPile.position.set(closingPileX,TABLE_Y,closingPileZ);
    this.closingPile.rotation.y = -.095;
    this.counts.forEach((mesh,i) => mesh.position.set(i === 0 ? hitX : missX,TABLE_Y+.012,stackZ+.225));
  }

  private moveDice(t:number) {
    const sliding = smooth(t,at.slide-.11,at.slide+.71);
    this.tray.position.set(lerp(-.22,trayAnchor[0],sliding),TABLE_Y,lerp(.05,trayAnchor[2],sliding));
    this.tray.rotation.y=lerp(-.055,.17,sliding);
    const comparing = t >= at.exact+.14 && t < at.callback-.24;
    const offscreen = t >= at.deck+.9 && t < at.diceOdds-.27;
    this.tray.visible = t >= FLASH_TIME && t < at.callback-.24 && !comparing && !offscreen;
    const rolling = t >= at.roll+.02;
    const rollingArc = (phase:number) =>
      Math.abs(Math.sin(phase*Math.PI*2.82)) * (1-phase) ** 1.12 * .35;

    this.dice.forEach((mesh,i) => {
      const stop=at.sixes[i]-.044;
      const start=Math.min(stop-.58,at.roll+.08+i*.10);
      const phase=clamp((t-start)/(stop-start));
      const turn=smooth(t,at.alternative[i]-.24,at.alternative[i]+.01);
      const drift=(1-phase)**2;
      mesh.visible=rolling && t>=start;
      mesh.position.set(
        dieX(i)+drift*(i===2 ? -.20 : .26),
        .062+DIE/2 + rollingArc(phase)+.012*Math.sin(26*phase)*(1-phase),
        .02+drift*(.24+i*.025),
      );
      mesh.quaternion.copy(normalDie(i)).slerp(changedDie(i),turn);
      if (phase < 1) {
        const spin = new T.Quaternion().setFromEuler(new T.Euler(
          drift*(6.283+i*3.15),drift*(4+i*.95),drift*(3+i*.60)
        ));
        mesh.quaternion.multiply(spin);
      }
      const soft = lerp(.47,1,phase);
      const contact=this.diceShadows[i];
      contact.visible=mesh.visible;
      contact.position.set(mesh.position.x,.063,mesh.position.z);
      contact.scale.setScalar(soft);
    });

    this.comparison.visible = comparing;
    const shown = smooth(t,at.exact+.13,at.exact+.51);
    this.examples.forEach((row,r) => row.forEach((mesh,i) => {
      mesh.scale.setScalar(.78*(.85+.15*shown));
      mesh.position.y=.096+.19*(1-shown);
      mesh.visible=shown>0 || r===1;
    }));
    this.probabilities.forEach((mesh,i) => {
      const appear=smooth(t,at.fraction-.07+i*.12,at.fraction+.16+i*.12);
      mesh.scale.setScalar(Math.max(.001,appear));
      mesh.visible=appear>0;
    });
    return sliding;
  }

  private moveCards(t:number) {
    const hook = t < at.dice-.21;
    const deckReady = t >= at.deck-.09 && t < at.replace+.28;
    this.deck.visible=deckReady;
    this.secondHalf.visible=deckReady && t<at.deal[0]-.1;
    const firstShuffle=pulse(t,at.deck,at.deck+.39,at.deck+.82);
    const secondShuffle=pulse(t,at.shuffle-.25,at.shuffle+.10,at.shuffle+.37);
    const spread=Math.max(firstShuffle,secondShuffle);
    this.deck.position.set(deckPosition[0]+.12*spread,TABLE_Y,.02-.11*spread);
    this.deck.rotation.y=.09+.20*spread;
    this.secondHalf.position.set(deckPosition[0]-.25*spread,TABLE_Y+.226*(1-spread)+.105*spread,-.005+.06*spread);
    this.secondHalf.rotation.set(.10*spread,-.22*spread,.11*spread);

    const peel = smooth(t,at.peel-.035,at.queen-.11);
    const reveal = smooth(t,at.queen-.23,at.queen+.13);
    const putBack = smooth(t,at.replace-.005,at.replace+.34);
    const side = smooth(t,at.fan-.39,at.fan+.2);
    const dropped:CardPose = {x:lineX(4),z:lineZ,y:lineY};
    this.cards.forEach((mesh,i) => {
      const contact = this.cardShadows[i];
      if(i<4) {
        const deal = hook ? 1 : smooth(t,at.deal[i]-.34,at.deal[i]-.045);
        mesh.visible=hook || (deal>0 && t < at.diceOdds+.20);
        mesh.position.set(lerp(deckPosition[0],lineX(i),deal),
          lineY+.071*Math.sin(Math.PI*deal),lerp(deckPosition[2],lerp(lineZ,-.66,side),deal));
        mesh.rotation.set(Math.PI*(1-deal),(.08-i*.047)*(1-deal) + [-.035,.025,-.02,.027][i]*deal,0);
        contact.visible=mesh.visible;
      } else {
        const hookSlide=smooth(t,at.openerSlide-.33,at.openerSlide+.17);
        const prep=smooth(t,at.nine+.04,at.nine+.42);
        const drag=peel*(1-reveal);
        const hookY = .09*Math.sin(Math.PI*hookSlide);
        const x=hook ? lerp(.95,lineX(i),hookSlide) : lerp(lineX(i)-.78*drag,.64,putBack);
        const z=hook ? lerp(-.09,lineZ,hookSlide) : lerp(lineZ-.27*drag,-.13,putBack);
        const y=lineY+(hook ? hookY :
          .125*drag + .14*Math.sin(Math.PI*reveal) + .14*Math.sin(Math.PI*putBack) + .032*(1-prep));
        const flip=hook ? Math.PI : Math.PI*(1-reveal)-.44*drag;
        mesh.visible=(hook && hookSlide>0) || (t>=at.nine+.04 && putBack<1);
        mesh.position.set(x,y,z);
        mesh.rotation.set(flip,-.035-.25*drag,0);
        contact.visible=mesh.visible;
        Object.assign(dropped,{x,z,y});
      }
      contact.position.set(mesh.position.x,TABLE_Y+.005,mesh.position.z);
    });

    const fanEnd=at.forty+.27;
    this.hits.forEach((mesh,i) => {
      const show=smooth(t,at.fan-.02+i*.13,at.fan+.27+i*.13);
      const stack=smooth(t,at.forty-.25,fanEnd);
      const fx=(i%4-1.5)*.252;
      const fz=i<4 ? -.305 : .066;
      mesh.visible=show>0 && stack<1;
      mesh.position.set(lerp(lerp(.45,fx,show),hitX,stack),
        lineY+.08*Math.sin(Math.PI*show)+.06*Math.sin(Math.PI*stack),
        lerp(lerp(-.34,fz,show),stackZ,stack));
      mesh.rotation.set((1-show)*Math.PI,(-.05+(i%4)*.028)*(1-stack),0);
    });
    const piles=t>=at.forty-.32 && t<at.diceOdds+.25;
    this.hitPile.visible=piles && t>=fanEnd-.03;
    this.missPile.visible=piles;
    const pileEnter=smooth(t,at.forty-.32,at.forty+.22);
    this.missPile.position.set(lerp(.91,missX,pileEnter),TABLE_Y,lerp(-.24,stackZ,pileEnter));
    this.counts.forEach((mesh,i) => {
      const progress=smooth(t,i===0 ? fanEnd-.05 : at.forty-.02,i===0 ? fanEnd+.19 : at.forty+.20);
      mesh.visible=piles && progress>0;
      mesh.scale.setScalar(progress);
    });
    return dropped;
  }

  private moveClosingProps(t:number) {
    const closing = t >= at.callback-.14;
    this.closingPile.visible = closing;
    this.closingQueen.visible = closing;

    const drop = smooth(t,at.drop-.09,at.land+.019);
    const take = smooth(t,at.fish-.032,at.fish+.68);
    const queenHome:Point = [-.46,1.39,-.51];
    const dropStart:Point = [.48,1.59,-.44];
    const [x,y,z] = mixPoint(mixPoint(dropStart,queenOnPile,drop),queenHome,take);
    this.closingQueen.position.set(x,y+.128*Math.sin(take*Math.PI),z);
    this.closingQueen.rotation.set(lerp(.25,0,drop)+1.18*take,lerp(-.17,-.095,drop)-.12*take,-.10*(1-drop)+.09*take);
    const grip = (offset:Point):Point => {
      const p = new T.Vector3(...offset).applyEuler(this.closingQueen.rotation).add(this.closingQueen.position);
      return [p.x,p.y,p.z];
    };
    const approaches = t >= at.fish-.36;
    const reaches = smooth(t,at.fish-.36,at.fish-.032);
    const playerHand = approaches ? mixPoint([-.54,.92,-.63],grip([-.103,.023,.062]),reaches) : undefined;

    const sip = smooth(t,at.sip-.44,at.sip+.06) *
      (1-smooth(t,Math.max(at.sip+.18,at.tag-.37),Math.max(at.sip+.49,at.tag+.02)));
    const cup = mixPoint(mugOnTable,[.73,1.35,-.74],sip);
    this.kitchen.tableMug.position.set(...cup);
    this.kitchen.tableMug.rotation.set(-.37*sip,-.70,.06*sip);

    let friendHand:Point | undefined;
    if (closing && t <= at.land+.27) {
      const release = smooth(t,at.land-.015,at.land+.27);
      friendHand = mixPoint(grip([.098,.029,-.08]),[.86,.97,-.61],release);
    }
    if (t >= at.sip-.72 && t <= at.tag+.40) {
      const grasp:Point = [cup[0]+.094,cup[1]+.103,cup[2]+.053];
      const reach = smooth(t,at.sip-.72,at.sip-.44) * (1-smooth(t,at.tag+.12,at.tag+.40));
      friendHand = mixPoint([.86,.97,-.61],grasp,reach);
    }
    return {playerHand,friendHand};
  }

  update(t:number, camera:T.PerspectiveCamera) {
    const pose = cameraAt(t);
    const kick = at.sixes.reduce((sum,s) => sum + dampKick(t,s-.04)*.011,0) + dampKick(t,at.queen)*.009;
    camera.position.set(pose.pos[0]+kick,pose.pos[1]+kick*.64,pose.pos[2]);
    camera.up.copy(camera.position.z === pose.look[2] ? topDownUp : up);
    camera.fov=pose.fov;
    camera.lookAt(...pose.look);
    camera.rotateZ(pose.roll + kick);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    const sliding=this.moveDice(t);
    const queen=this.moveCards(t);
    const {playerHand,friendHand}=this.moveClosingProps(t);
    const recoil=pulse(t,at.react-.09,at.react+.30,at.slide+.56);
    const lean=pulse(t,at.peel-.25,at.peel+.46,at.queen+.44);
    const slouch=smooth(t,at.queen+.30,at.queen+.90) * (1 - smooth(t,at.why,at.why+.42));
    const endLean = smooth(t,at.callback-.17,at.callback+.27);
    const playerX=-.66-.055*recoil+.11*lean-.045*endLean;
    const playerZ=-.92-.25*recoil+.15*lean;
    this.kitchen.playerChair.position.z=-1.12-.23*recoil;

    let playerExpr:Expression="calm";
    if(t>=at.react-.11 && t<at.slide+.7) playerExpr="alarm";
    if(t>=at.deal[0] && t<at.queen-.075) playerExpr="hope";
    if(t>=at.queen-.075) playerExpr="flat";
    let playerReach:Point | undefined;
    if(t>at.slide-.20 && t<at.slide+.64) {
      playerReach=[lerp(-.47,.12,sliding),TABLE_Y+.087,-.17-.24*sliding];
    }
    if(t>at.peel-.14 && t<at.queen+.10) {
      playerReach=[queen.x-.058,queen.y+.041,queen.z-CARD_L*.43];
    }
    playerReach = playerHand ?? playerReach;
    const playerGaze=lerp(.65,-.06,lean);
    this.player.pose(camera,t,playerX,playerZ,-.18*recoil+.105*lean+.13*slouch,
      playerExpr,playerGaze,[playerX+.225,1.31,playerZ+.048],playerReach,.16*slouch+.05*endLean);

    const friendX=.62,friendZ=-.90;
    let friendReach:Point | undefined;
    if(t>=at.deck-.26 && t<at.deal[3]+.22) {
      friendReach=[.65+.09*Math.sin(t*14),TABLE_Y+.19,-.15+.07*Math.sin(t*9)];
    }
    if(t>=at.turn-.09 && t<at.alternative[2]+.32) {
      const shift=smooth(t,at.turn,at.alternative[2]+.04);
      friendReach=[.52+.72*shift,TABLE_Y+.30,-.53];
    }
    friendReach = friendHand ?? friendReach;
    const turnsToViewer=smooth(t,at.tag-.12,at.cope-.03);
    this.friend.pose(camera,t,friendX,friendZ,-.025-.075*turnsToViewer,
      turnsToViewer>.62 ? "smirk" : "calm",lerp(-.72,.04,turnsToViewer),[friendX+.22,1.31,friendZ+.051],friendReach);
    return {blur:pose.blur, focus: new T.Vector3(...pose.look)};
  }
}

type CardPose = {x:number;y:number;z:number};
