import type {CSSProperties} from "react";
import {AbsoluteFill} from "remotion";
import {CUT, ease, EV} from "./story";

const line = "#ead8d5", text = "#33243b", rose = "#a43d61";
const type: CSSProperties = {fontFamily: "Arial, sans-serif", color: text};
const row: CSSProperties = {
  display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 42,
  fontWeight: 600, padding: "32px 0", borderBottom: "2px solid " + line,
};

function Fee({label, value, active}: {label: string; value: string; active: number}) {
  return <div style={{...row, position: "relative", isolation: "isolate"}}>
    <span style={{position: "absolute", inset: "10px -14px", zIndex: -1, borderRadius: 13,
      background: "#f8e2e9", opacity: active}}/>
    <span>{label}</span><span style={{color: active > .42 ? rose : text}}>{value}</span>
  </div>;
}

function StickHand({x, y, angle = -53, small = false}: {x: number; y: number; angle?: number; small?: boolean}) {
  return <div style={{position: "absolute", left: x, top: y, width: 85, height: 660,
    transformOrigin: "43px 43px", transform: `rotate(${angle}deg) scale(${small ? .75 : 1})`,
    pointerEvents: "none", filter: "drop-shadow(11px 15px 11px #2e183e58)"}}>
    <div style={{position: "absolute", top: 45, left: 30, width: 27, height: 620, borderRadius: 24,
      background: "linear-gradient(90deg,#322436,#4c3346 49%,#302236)"}}/>
    <div style={{position: "absolute", left: 0, top: 0, width: 85, height: 85, borderRadius: "50%",
      background: "radial-gradient(circle at 30% 22%,#5b3b50,#302132 81%)"}}/>
  </div>;
}

export function Booking({time, payment}: {time: number; payment: boolean}) {
  const list = ease(CUT.price - .78, EV.listed - .10, time);
  const detail = ease(EV.condition - .08, EV.condition + .52, time);
  const together = ease(CUT.screen + .16, CUT.screen + .47, time) * (1 - ease(19.20, 19.61, time));
  const travel = ease(19.64, 19.94, time) * (1 - ease(21.30, CUT.scroll, time));
  const highlight = ease(EV.listed - .18, EV.listed + .18, time);
  const picked = time >= EV.select;
  const paid = time >= EV.tap;
  const tapStart = payment ? EV.tap : EV.select;
  const finger = ease(tapStart - .49, tapStart - .04, time) * (1 - ease(tapStart + .14, tapStart + .55, time));
  const scrollFinger = ease(EV.listed - 2.85, EV.listed - 2.33, time) * (1 - ease(EV.listed - .36, EV.listed + .03, time));
  const confirm = ease(EV.tap, EV.tap + .17, time);
  const angle = payment ? -2 + ease(EV.payment, EV.tap, time) : -6 + list * 5;
  const scale = payment ? 1.09 + (time - EV.payment) * .044 : .91 + list * .085 + detail * .095 + Math.sin(time * .72) * .008;
  const buttonY = 839;
  return <AbsoluteFill style={{
    ...type, background: "radial-gradient(ellipse at 87% 20%,#52425b 0%,#2d3b59 48%,#1e2b43 88%)", overflow: "hidden",
  }}>
    <div style={{position: "absolute", inset: "-30%", transform: "rotate(-22deg) scaleX(1.15)",
      background: "repeating-conic-gradient(#406177 0% 25%,#497084 0% 50%) 0 0 / 216px 216px",
      opacity: .43, filter: "blur(3px)"}}/>
    <div style={{position: "absolute", inset: "-8%",
      background: "radial-gradient(ellipse at 4% 15%,#db9c745e 0%,transparent 42%),radial-gradient(ellipse at 51% 41%,transparent 42%,#15182db5 92%)"}}/>
    <div style={{position: "absolute", left: 124, top: payment ? 174 : 158, width: 832, height: 1474,
      transform: `rotate(${angle}deg) scale(${scale})`, transformOrigin: "50% 35%"}}>
      <div style={{position: "absolute", inset: 0, borderRadius: 103, background: "#30273d",
        border: "7px solid #665366", boxShadow: "35px 48px 82px #151121aa,inset 0 0 0 6px #211e32"}}/>
      <div style={{position: "absolute", left: -7, top: 350, height: 157, width: 12,
        borderRadius: 14, background: "#745b6b"}}/>
      <div style={{position: "absolute", inset: "26px 27px", borderRadius: 80, background: "#fff9f3", overflow: "hidden"}}>
        <div style={{position: "absolute", top: 20, left: 296, width: 184, height: 41,
          borderRadius: 31, background: "#2f263a", zIndex: 2}}/>
        <div style={{position: "absolute", left: 69, right: 68, bottom: 30, height: 4, background: "#bb9db0"}}/>
        <div style={{position: "absolute", left: 0, right: 0, top: 75, height: 116,
          display: "flex", alignItems: "center", paddingLeft: 45, gap: 22, borderBottom: "2px solid " + line,
          background: "#fff9f3", zIndex: 1, fontSize: 50, color: rose, fontFamily: "Georgia,serif", fontWeight: 700}}>
          <span style={{display: "grid", placeItems: "center", borderRadius: 28, color: "#fff0e7",
            background: rose, width: 68, height: 68, font: "54px Georgia,serif"}}>✿</span> Rent-Kano
        </div>
        {payment ? <>
          <div style={{position: "absolute", top: 333, left: 62, right: 62, textAlign: "center"}}>
            <div style={{fontSize: 45, fontWeight: 700, color: "#6d5271"}}>Booking payment</div>
            <div style={{fontSize: 130, fontWeight: 800, fontStyle: "italic", letterSpacing: -9,
              color: "#273d7f", margin: "88px 0 65px"}}>PayPal</div>
            <div style={{fontSize: 43, color: "#6d5271"}}>Spring date</div>
          </div>
          <div style={{position: "absolute", top: buttonY, left: 65, right: 65, height: 126, borderRadius: 38,
            display: "grid", placeItems: "center", background: paid ? "#267969" : "#ffcf5a",
            color: paid ? "#fff9f3" : "#332644", fontSize: 49, fontWeight: 900,
            transform: `scale(${.95 + Math.abs(confirm - .5) * .1})`}}>
            {paid ? "Payment confirmed" : "Confirm payment"}
          </div>
        </> : <div style={{position: "absolute", inset: "191px 0 50px", overflow: "hidden"}}>
          <div style={{position: "absolute", top: 45 - list * 645 - detail * 120, left: 52, right: 52}}>
            <div style={{fontSize: 75, fontFamily: "Georgia,serif", fontWeight: 700, lineHeight: 1.03}}>Your spring date</div>
            <div style={{width: "100%", height: 160, margin: "32px 0 20px", borderRadius: 30,
              background: "radial-gradient(ellipse at 92% 14%,#fdd0d5 0 13%,transparent 50%),radial-gradient(ellipse at 16% 43%,#f5b2c4 0 18%,transparent 49%),linear-gradient(160deg,#a9b9ce,#f4d2c4 72%,#a6ad8e)"}}/>
            <Fee label="Time together" value="2 hours" active={together}/>
            <Fee label="Companion travel" value="Tokyo" active={travel}/>
            <Fee label="Office fee" value="Included" active={0}/>
            <div style={{visibility: time >= CUT.price ? "visible" : "hidden"}}>
              <div style={{fontSize: 65, fontFamily: "Georgia,serif", fontWeight: 700, margin: "46px 0 29px"}}>Options</div>
              <div style={{padding: "29px 29px 26px", position: "relative", border: "5px solid " + (picked ? "#a54162" : "#d89eae"),
                borderRadius: 30, background: picked ? "#f8dce3" : "#fff4f5",
                transform: `scale(${1 + Math.sin(highlight * Math.PI) * .045})`}}>
                <div style={{position: "absolute", right: 28, top: 28, width: 57, height: 57, borderRadius: 15,
                  border: "5px solid #ba738e", color: "#fff7ed", background: picked ? "#a54162" : "#fff7ed",
                  textAlign: "center", lineHeight: "54px", fontSize: 51, fontWeight: 800}}>{picked ? "✓" : ""}</div>
                <div style={{fontSize: 48, fontWeight: 700, width: "83%", lineHeight: 1.04}}>Holding hands /<br/>linking arms</div>
                <div style={{fontSize: 79, color: rose, fontWeight: 900, letterSpacing: -2, marginTop: 13}}>¥5,500
                  <span style={{fontSize: 38, color: "#774c68", fontWeight: 700, letterSpacing: 0}}> per day</span>
                </div>
              </div>
              <div style={{fontSize: 36, lineHeight: 1.22, fontWeight: 600, padding: "19px 22px", marginTop: 22, borderRadius: 22, color: "#714e64",
                background: "#fae8ef", opacity: detail}}>While walking or moving.<br/>Companion's consent required.</div>
              <div style={{...row, padding: "27px 3px", color: "#775e75", opacity: .72}}><span>Photos together</span><span>¥2,200</span></div>
            </div>
          </div>
        </div>}
      </div>
      {!payment && scrollFinger > 0 && <StickHand x={768 - scrollFinger * 76} y={879 - list * 522} small/>}
      {finger > 0 && <StickHand x={(payment ? 589 : 694) + 170 * (1 - finger)}
        y={(payment ? 882 : 437) + 287 * (1 - finger)} small={!payment}/>}
    </div>
  </AbsoluteFill>;
}
