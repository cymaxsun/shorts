import {buildCaptionChunks, type WordTiming} from "../../lib/captions";
import type {TalkViseme} from "../../lib/stick2d";
import words from "./voice/words.json";

export const FPS = 30;
export const FRAMES = Math.ceil(words[words.length - 1].end * FPS);
export const frameAt = (seconds: number) => Math.round(seconds * FPS);

const spellings = (text: string) => text.toLowerCase().replace(/['’]/g, "").match(/[a-z0-9]+/g) ?? [];
const tokens = words.flatMap(({word, start}) => spellings(word).map((token) => ({token, start})));

function at(phrase: string) {
  const want = spellings(phrase);
  const index = tokens.findIndex((_, i) => want.every((token, j) => tokens[i + j]?.token === token));
  if (index < 0) throw new Error(`Missing narration cue: ${phrase}`);
  return tokens[index].start;
}

export const CUE = {
  drawing: at("drawing of a tiny blue bird"),
  fired: at("almost fired him"),
  legacy: at("you see japan"),
  approach: at("every time it enters"),
  boom: at("boom explodes") - 2 / FPS,
  windows: at("rattling windows") - 1 / FPS,
  dishes: at("knocking dishes") - 2 / FPS,
  neighbors: at("neighbors threaten"),
  hoods: at("giant tunnel hoods"),
  secondBoom: at("still booming") - 1 / FPS,
  brake: at("slow it down"),
  snap: at("boss snaps"),
  quote: at("if its slow"),
  lead: at("then the lead engineer"),
  sketch: at("slides a kingfisher sketch"),
  laugh: at("the room loses it"),
  heckle: at("weve got a sonic boom"),
  pivot: at("wait why a bird"),
  plunger: at("picture jamming a plunger"),
  press: at("jamming a plunger"),
  section: at("a flat nosed train"),
  wave: at("shoves a wall of air"),
  release: at("blasts out the far end") - 2 / FPS,
  perch: at("a kingfisher dives"),
  dive: at("dives into water"),
  splash: at("without a splash") + .05,
  beak: at("needle beak"),
  redesign: at("so they stretch"),
  test: at("on test day"),
  cover: at("covers his ears"),
  rockets: at("train rockets out"),
  quiet: at("dead silent"),
  teacup: at("not a teacup moves"),
  results: at("and it runs"),
};

const displayReplacements = [
  {text: ["two", "hundred"], value: "200"},
  {text: ["twenty", "five"], value: "25"},
  {text: ["fifty"], value: "50"},
  {text: ["ten", "percent"], value: "10%"},
  {text: ["fifteen", "percent"], value: "15%"},
  {text: ["flat", "nosed"], value: "flat-nosed"},
];

const displayWords: WordTiming[] = [];
for (let i = 0; i < words.length; i++) {
  const w = words[i];
  const replacement = displayReplacements.find(({text}) =>
    text.every((part, j) => spellings(words[i + j]?.word ?? "")[0] === part));
  if (!replacement) {
    displayWords.push(w);
    continue;
  }
  const last = words[i + replacement.text.length - 1];
  const punctuation = last.word.match(/[.!?,]$/)?.[0] ?? "";
  displayWords.push({word: replacement.value + punctuation, start: w.start, end: last.end});
  i += replacement.text.length - 1;
}

const captionUnits: WordTiming[] = [];
const soloWords = ["kingfisher", "boom", "syringe", "windows", "without", "not", "flat-nosed"];
for (let i = 0; i < displayWords.length; i++) {
  const word = displayWords[i];
  const next = displayWords[i + 1];
  // The caption builder sees the article and its next word as one timed display unit.
  if (next && /^(a|an|the)$/i.test(word.word) && next.start - word.end <= .22) {
    const phrase = `${word.word} ${next.word}`;
    if (phrase.length <= 14) {
      captionUnits.push({word: phrase, start: word.start, end: next.end});
      soloWords.push(phrase);
      i++;
      continue;
    }
  }
  captionUnits.push(word);
}

export const CAPTIONS = buildCaptionChunks(captionUnits, {
  maxWords: 2,
  maxChars: 14,
  soloWords,
});

export function bossVisemeAt(time: number): TalkViseme | undefined {
  const quote = time >= CUE.quote && time < CUE.lead - .07;
  const heckle = time >= CUE.heckle && time < CUE.pivot - .1;
  if (!quote && !heckle) return undefined;
  const word = words.find(({start, end}) => start <= time && time < end);
  if (!word) return "closed";
  const age = time - word.start;
  if (age > word.end - word.start - .037) return "closed";
  if (/boom|slow|brought|you/i.test(word.word)) return "o";
  return Math.sin(age * 19) > .59 ? "wide" : "mid";
}
