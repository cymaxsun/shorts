import words from "./voice/words.json";
import type {Point} from "./props";

export const FPS=30;
export const FRAMES=Math.ceil((words[words.length-1].e+.10)*FPS);
export {words};

const clean=(text:string)=>text.toLowerCase().replace(/[^a-z0-9']/g,"");
const script=words.map(({word})=>clean(word));

export function at(phrase:string) {
  const match=phrase.split(" ").map(clean);
  const index=script.findIndex((_,i)=>match.every((word,j)=>script[i+j]===word));
  if(index<0) throw new Error(`Missing narration cue: ${phrase}`);
  return words[index].s;
}

export const CUES={
  hook:at("Google dot com for")-.055,
  price:at("twelve dollars Google was")-.055,
  desk:at("It's one twenty")-.067,
  search:at("the first address"),
  available:at("available")-.055,
  checkout:at("Okay surely")-.06,
  cart:at("the cart takes it")-.052,
  paid:at("charged twelve")-.056,
  payment:at("the payment will fail"),
  owner:at("owner About a minute")-.05,
  receipt:at("About a minute later")-.067,
  canceled:at("cancels the order")-.06,
  souvenir:at("it's already a souvenir")-.055,
  street:at("You see a domain")-.067,
  address:at("street number")-.05,
  register:at("started treating him")-.067,
  reward:at("Sanmay reports the glitch")-.067,
  present:at("Google offers him")-.067,
  offer:at("six thousand and six")-.067,
  squint:at("Squint at the digits")-.055,
  morphEnd:at("Google Sanmay asks for")-1/FPS,
  charity:at("Sanmay asks for")-.067,
  school:at("education charity")-.05,
  double:at("doubles it")-.055,
  callback:at("for twelve dollars was")+.06,
  finalPunch:at("twelve thousand")-.05,
};
export const DONATION_AT=Math.round(CUES.charity*FPS);

type Camera={pos:Point; look:Point; fov:number; roll:number};
type Shot={
  id:"cart"|"desk"|"checkout"|"receipt"|"street"|"reward";
  a:number;
  light:"night"|"day";
  start:Camera;
  end:Camera;
  blur:number;
};
const cam=(pos:Point,look:Point,fov:number,roll=0):Camera=>({pos,look,fov,roll});
const awardWide=cam([.16,2.18,7.15],[0,1.57,.08],48,-.036);
const awardClose=cam([.30,1.95,5.04],[.30,1.60,1.33],51,.023);
export const rewardClose=(t:number)=>ease(CUES.offer+.27,CUES.offer+1.07,t);
export const SHOTS:Shot[]=[
  {id:"cart",a:0,light:"day",start:cam([1.0,2.13,7.02],[-.12,1.50,0],48,-.071),end:cam([.79,2.29,6.53],[.28,1.15,0],48,-.027),blur:10},
  {id:"desk",a:CUES.desk,light:"night",start:cam([-1.53,1.75,4.89],[-.98,1.43,.10],42,.042),end:cam([.96,1.98,4.62],[.33,1.65,.02],43,-.032),blur:13},
  {id:"checkout",a:CUES.checkout,light:"night",start:cam([-.68,2.39,6.75],[-1.02,1.40,.13],46,-.057),end:cam([1.28,2.28,6.25],[1.02,1.48,.18],47,.047),blur:11},
  {id:"receipt",a:CUES.receipt,light:"night",start:cam([-.59,4.44,3.54],[-.15,.26,-.16],49,.075),end:cam([-.15,3.98,3.72],[.00,.15,.17],48,-.034),blur:9},
  {id:"street",a:CUES.street,light:"day",start:cam([-1.00,2.43,8.65],[.53,1.65,-1.03],44,-.046),end:cam([-2.64,1.87,5.55],[-2.44,1.19,.43],42,.039),blur:8},
  {id:"reward",a:CUES.reward,light:"night",start:cam([.63,2.28,6.08],[0,1.09,.09],47,-.057),end:cam([-.20,1.98,5.80],[0,1.36,.20],48,.022),blur:13},
];

export const KICKS=[CUES.hook+.03,CUES.cart+.08,CUES.paid,CUES.owner,CUES.canceled,CUES.double].map(t=>Math.round(t*FPS));
export const FLASH_AT=Math.round(CUES.desk*FPS);
export const XFADE=[CUES.street,CUES.reward].map(t=>Math.round(t*FPS));

export const clamp=(x:number)=>Math.min(1,Math.max(0,x));
export function ease(a:number,b:number,t:number) {
  const x=clamp((t-a)/(b-a));
  return x*x*x*(x*(x*6-15)+10);
}
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const posMix=(a:Point,b:Point,t:number):Point=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];

export function shotAt(frame:number) {
  const t=frame/FPS;
  const i=SHOTS.filter(s=>Math.round(s.a*FPS)<=frame).length-1;
  const s=SHOTS[i];
  const next=SHOTS[i+1]?.a ?? FRAMES/FPS;
  const p=clamp((t-s.a)/(next-s.a));
  let move=.34*p+.66*ease(0,1,p);
  if(s.id==="desk") move=.22*p+.34*ease(CUES.desk+.61,CUES.desk+2.65,t)+.44*ease(CUES.search-.85,CUES.available+.24,t);
  if(s.id==="street") move=.18*p+.82*ease(CUES.register-.96,CUES.register+.32,t);
  if(s.id==="checkout") {
    move=.20*p+.25*ease(CUES.checkout+.14,CUES.cart+.29,t)
      +.27*ease(CUES.payment,CUES.paid+.25,t)+.28*ease(CUES.paid+1.07,CUES.owner+.15,t);
  }
  let pos=posMix(s.start.pos,s.end.pos,move);
  let look=posMix(s.start.look,s.end.look,move);
  let fov=mix(s.start.fov,s.end.fov,move);
  let roll=mix(s.start.roll,s.end.roll,move);
  let blur=s.blur;
  if(s.id==="cart") {
    const reveal=ease(.09,CUES.hook+.06,t);
    fov=mix(27,fov,reveal);
    look[0]+=.18*(1-reveal);
    look[1]-=.68*(1-reveal);
    pos[1]-=.25*(1-reveal);
  }
  if(s.id==="reward" && frame<DONATION_AT) {
    const insert=.10*p+.90*rewardClose(t);
    const wide=1-ease(CUES.reward+.19,CUES.present+.03,t);
    pos=posMix(awardWide.pos,awardClose.pos,insert);
    look=posMix(awardWide.look,awardClose.look,insert);
    fov=mix(awardWide.fov,awardClose.fov,insert);
    roll=mix(awardWide.roll,awardClose.roll,insert);
    pos[0]+=.79*wide;
    pos[1]+=.40*wide;
    pos[2]+=1.22*wide;
    look[1]+=.37*wide;
    look[2]-=.53*wide;
    blur=mix(5,s.blur,insert);
    pos[2]-=.10*ease(CUES.squint-.09,CUES.squint+.83,t);
  } else if(s.id==="reward") {
    const punch=ease(CUES.finalPunch-.17,CUES.finalPunch+.22,t);
    pos[2]-=.22*punch;
    look[1]-=.12*punch;
  }
  const hit=KICKS.find(f=>f<=frame && frame-f<7);
  const kick=hit===undefined?0:(-1)**(frame-hit)*(1-(frame-hit)/7)**2;
  pos[0]+=.047*kick;
  pos[1]+=.030*kick;
  return {s,t,pos,look,fov,blur,roll:roll+kick*.014};
}
