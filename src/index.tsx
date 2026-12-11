import { BlenderWorkbench } from "./videos/blender-workbench/BlenderWorkbench";
import { BlenderEeveeWorkbench } from "./videos/blender-workbench/BlenderEeveeWorkbench";
import { ActingLab, ActingSheet, calculateActingLabMetadata, calculateStickCardMetadata, StickCardSequence } from "./lib/blender";
import { FPS as WORKBENCH_FPS, FRAMES as WORKBENCH_FRAMES } from "./videos/blender-workbench/direction";
import { UpsideDownCryoPod } from "./videos/upside-down-cryo-pod/UpsideDownCryoPod";
import { UpsideDownCryoPodEevee } from "./videos/upside-down-cryo-pod/UpsideDownCryoPodEevee";
import { calculateCryoScreenMetadata, CryoScreenSequence } from "./videos/upside-down-cryo-pod/CryoScreens";
import { CRYO_FPS, CRYO_FRAMES } from "./videos/upside-down-cryo-pod/direction";
import { FrozenOrchard, FRAMES as ORCHARD_FRAMES } from "./videos/frozen-orchard/FrozenOrchard";
import { HoldingHands } from "./videos/holding-hands-add-on/HoldingHands";
import { FPS as HANDS_FPS, FRAMES as HANDS_FRAMES } from "./videos/holding-hands-add-on/story";
import { GoogleDomain } from "./videos/google-domain/GoogleDomain";
import { FPS as GOOGLE_DOMAIN_FPS, FRAMES as GOOGLE_DOMAIN_FRAMES } from "./videos/google-domain/story";
import { Composition, registerRoot } from "remotion";
import { BRIDGE_FRAMES, BridgeShort } from "../templates/bridge/Bridge";
import { FPS } from "../templates/bridge/story";
import { AquaLineShort } from "./videos/aqua-line/AquaLine";
import { TOTAL as AQUA_LINE_FRAMES, FPS as AQUA_LINE_FPS } from "./videos/aqua-line/story";

import { JENSEN_FPS, JENSEN_FRAMES, PrimeJensenShort } from "./videos/prime-jensen/PrimeJensen";

import { CursedShort } from "./videos/im-actually-cursed/CursedShort";
import { END as CURSED_FRAMES, FPS as CURSED_FPS } from "./videos/im-actually-cursed/story";
import { ParachutingBeavers } from "./videos/parachuting-beavers/ParachutingBeavers";
import { FRAMES as BEAVER_FRAMES, FPS as BEAVER_FPS } from "./videos/parachuting-beavers/story";

import { DictionaryBet } from "./videos/dictionary-bet/DictionaryBet";
import { FPS as DICTIONARY_FPS, frames as DICTIONARY_FRAMES } from "./videos/dictionary-bet/story";
import { LadderExperimentPreview } from "./videos/the-ladder-experiment/LadderExperimentPreview";
import { PREVIEW_FPS, PREVIEW_FRAMES } from "./videos/the-ladder-experiment/previewShots";
import { LadderExperiment } from "./videos/the-ladder-experiment/LadderExperiment";
import { FPS as LADDER_FPS, FRAMES as LADDER_FRAMES } from "./videos/the-ladder-experiment/story";
import { FakeFlush } from "./videos/fake-flush/FakeFlush";
import { FakeFlushV2 } from "./videos/fake-flush-v2/FakeFlushV2";
import { OPENING_PREVIEW_FRAMES } from "./videos/fake-flush/openingPreview";
import { FPS as FAKE_FLUSH_FPS, FRAMES as FAKE_FLUSH_FRAMES } from "./videos/fake-flush/story";
import { SHOWCASE_FPS, SHOWCASE_FRAMES, UpgradeShowcase } from "./videos/upgrade-showcase/UpgradeShowcase";
import { BulletTrainBeak } from "./videos/bullet-train-beak/BulletTrainBeak";
import { BulletTrainPbrTest } from "./videos/bullet-train-beak/PbrTest";
import { FPS as BULLET_TRAIN_FPS, FRAMES as BULLET_TRAIN_FRAMES } from "./videos/bullet-train-beak/story";
import { TaipeiDamper } from "./videos/taipei-101-damper/TaipeiDamper";
import { FRAMES as DAMPER_FRAMES } from "./videos/taipei-101-damper/storyDirection";
import { TaipeiDamperOpening } from "./videos/taipei-101-damper/TaipeiDamperOpening";
import { OPENING_FPS as DAMPER_FPS, OPENING_FRAMES as DAMPER_OPENING_FRAMES } from "./videos/taipei-101-damper/openingDirection";
import { RjukanSunMirrors } from "./videos/rjukan-sun-mirrors/RjukanSunMirrors";
import { FPS as RJUKAN_FPS, FRAMES as RJUKAN_FRAMES } from "./videos/rjukan-sun-mirrors/direction";
import { HammeredGolfBalls } from "./videos/hammered-golf-balls/HammeredGolfBalls";
import { FPS as GOLF_FPS, FRAMES as GOLF_FRAMES } from "./videos/hammered-golf-balls/direction";
import { AgloePaperTown } from "./videos/agloe-paper-town/AgloePaperTown";
import { FPS as AGLOE_FPS, FRAMES as AGLOE_FRAMES } from "./videos/agloe-paper-town/direction";
import {
  MotelDraft, MOTEL_DRAFT_FPS, MOTEL_DRAFT_FRAMES, MOTEL_POV_FRAMES,
} from "./videos/motel-room-he-never-entered/MotelDraft";
import { MotelDoorway } from "./videos/motel-room-he-never-entered/MotelDoorway";
import { DOORWAY_FPS, DOORWAY_FRAMES } from "./videos/motel-room-he-never-entered/direction";

const Root = () => (
  <>
    <Composition
      id="ActingLab"
      component={ActingLab}
      durationInFrames={1}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{ labSrc: "acting-lab/tsunami-bathroom.json" }}
      calculateMetadata={calculateActingLabMetadata}
    />
    <Composition id="ActingSheetFaces" component={ActingSheet} durationInFrames={1} fps={30} width={1080} height={1920} defaultProps={{ page: "faces" as const }} />
    <Composition id="ActingSheetArms" component={ActingSheet} durationInFrames={1} fps={30} width={1080} height={1920} defaultProps={{ page: "arms" as const }} />
    <Composition id="ActingSheetBodies" component={ActingSheet} durationInFrames={1} fps={30} width={1080} height={1920} defaultProps={{ page: "bodies" as const }} />
    <Composition id="ActingSheetOutfits" component={ActingSheet} durationInFrames={1} fps={30} width={1080} height={1920} defaultProps={{ page: "outfits" as const }} />
    <Composition
      id="UpsideDownCryoPod"
      component={UpsideDownCryoPodEevee}
      durationInFrames={CRYO_FRAMES}
      fps={CRYO_FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="UpsideDownCryoPodWebGL"
      component={UpsideDownCryoPod}
      durationInFrames={CRYO_FRAMES}
      fps={CRYO_FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="CryoCard"
      component={StickCardSequence}
      durationInFrames={1}
      fps={CRYO_FPS}
      width={750}
      height={1250}
      defaultProps={{ trackSrc: "upside-down-cryo-pod/cards/visitor.json" }}
      calculateMetadata={calculateStickCardMetadata}
    />
    <Composition
      id="CryoScreen"
      component={CryoScreenSequence}
      durationInFrames={1}
      fps={CRYO_FPS}
      width={512}
      height={340}
      defaultProps={{ kind: "ecg" as const, from: 0, count: 1 }}
      calculateMetadata={calculateCryoScreenMetadata}
    />
    <Composition
      id="BlenderWorkbench"
      component={BlenderWorkbench}
      durationInFrames={WORKBENCH_FRAMES}
      fps={WORKBENCH_FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="BlenderEeveeWorkbench"
      component={BlenderEeveeWorkbench}
      durationInFrames={WORKBENCH_FRAMES}
      fps={WORKBENCH_FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="BlenderWorkbenchCard"
      component={StickCardSequence}
      durationInFrames={WORKBENCH_FRAMES}
      fps={WORKBENCH_FPS}
      width={750}
      height={1250}
      defaultProps={{ trackSrc: "blender-workbench/card_track.json" }}
      calculateMetadata={calculateStickCardMetadata}
    />
    <Composition
      id="MotelDoorway"
      component={MotelDoorway}
      durationInFrames={DOORWAY_FRAMES}
      fps={DOORWAY_FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="MotelFirstDraft"
      component={MotelDraft}
      defaultProps={{variant: "motel" as const}}
      durationInFrames={MOTEL_DRAFT_FRAMES}
      fps={MOTEL_DRAFT_FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="MotelDoorwayDraft"
      component={MotelDraft}
      defaultProps={{variant: "pov" as const}}
      durationInFrames={MOTEL_POV_FRAMES}
      fps={MOTEL_DRAFT_FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="AgloePaperTown"
      component={AgloePaperTown}
      durationInFrames={AGLOE_FRAMES}
      fps={AGLOE_FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="HammeredGolfBalls"
      component={HammeredGolfBalls}
      durationInFrames={GOLF_FRAMES}
      fps={GOLF_FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="RjukanSunMirrors"
      component={RjukanSunMirrors}
      durationInFrames={RJUKAN_FRAMES}
      fps={RJUKAN_FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="TaipeiDamper"
      component={TaipeiDamper}
      durationInFrames={DAMPER_FRAMES}
      fps={DAMPER_FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="TaipeiDamperOpening"
      component={TaipeiDamperOpening}
      durationInFrames={DAMPER_OPENING_FRAMES}
      fps={DAMPER_FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="FrozenOrchard"
      component={FrozenOrchard}
      durationInFrames={ORCHARD_FRAMES}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="BulletTrainPbrTest"
      component={BulletTrainPbrTest}
      durationInFrames={3}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="BulletTrainBeak"
      component={BulletTrainBeak}
      durationInFrames={BULLET_TRAIN_FRAMES}
      fps={BULLET_TRAIN_FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="FakeFlushV2"
      component={FakeFlushV2}
      durationInFrames={FAKE_FLUSH_FRAMES}
      fps={FAKE_FLUSH_FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="FakeFlush"
      component={FakeFlush}
      durationInFrames={FAKE_FLUSH_FRAMES}
      fps={FAKE_FLUSH_FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="FakeFlushOpeningPreview"
      component={FakeFlush}
      durationInFrames={OPENING_PREVIEW_FRAMES}
      fps={FAKE_FLUSH_FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="HoldingHandsAddOn"
      component={HoldingHands}
      durationInFrames={HANDS_FRAMES}
      fps={HANDS_FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="GoogleDomain"
      component={GoogleDomain}
      durationInFrames={GOOGLE_DOMAIN_FRAMES}
      fps={GOOGLE_DOMAIN_FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="BridgeShort"
      component={BridgeShort}
      durationInFrames={BRIDGE_FRAMES}
      fps={FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="AquaLineShort"
      component={AquaLineShort}
      durationInFrames={AQUA_LINE_FRAMES}
      fps={AQUA_LINE_FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="PrimeJensenShort"
      component={PrimeJensenShort}
      durationInFrames={JENSEN_FRAMES}
      fps={JENSEN_FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="ImActuallyCursed"
      component={CursedShort}
      durationInFrames={CURSED_FRAMES}
      fps={CURSED_FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="ParachutingBeavers"
      component={ParachutingBeavers}
      durationInFrames={BEAVER_FRAMES}
      fps={BEAVER_FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="DictionaryBet"
      component={DictionaryBet}
      durationInFrames={DICTIONARY_FRAMES}
      fps={DICTIONARY_FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="LadderExperimentPreview"
      component={LadderExperimentPreview}
      durationInFrames={PREVIEW_FRAMES}
      fps={PREVIEW_FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="LadderExperiment"
      component={LadderExperiment}
      durationInFrames={LADDER_FRAMES}
      fps={LADDER_FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="UpgradeShowcase"
      component={UpgradeShowcase}
      durationInFrames={SHOWCASE_FRAMES}
      fps={SHOWCASE_FPS}
      width={1080}
      height={1920}
    />
  </>
);

registerRoot(Root);
