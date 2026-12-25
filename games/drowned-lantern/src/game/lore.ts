export interface LoreEntry {
  id: string;
  title: string;
  kicker: string;
  body: string[];
}

export const LORE: LoreEntry[] = [
  {
    id: 'shift-notes',
    title: 'Shift Notes — Read Before Midnight',
    kicker: 'BRINEHOOK SALVAGE CO. // NIGHT WATCH ORIENTATION',
    body: [
      'Welcome to The Drowned Lantern, a chowder house built into the shell of the Gannet Rock lighthouse. The restaurant has been closed since 1994. The building has not.',
      'Your job is simple: sit in the security office until 6 AM, keep the salvage inventory intact, and do not let the old show machines wander into the office. They were never designed to power down.',
      'OLD WICK walks the west rooms. If you hear a bell, check the left door and close it until he leaves. MUR lives in the ductwork and moves when the camera system hums. Seal the right vent when you hear clicking. BELLOW waits in The Hold. Watch CAM 08 often enough to keep his pressure gauge wound; if it empties, get the right door shut.',
      'Doors, lights, the vent seal, and the camera rig all draw from the same reserve. At 0% you are defenseless. The lantern above you is not on our grid. It will keep turning.',
      'Controls: A / D toggle the left and right doors. F toggles the vent seal. Hold Q / E for the door lights. Space raises and lowers the cameras. Click a camera on the map to switch feeds.',
    ],
  },
  {
    id: 'low-tide',
    title: 'Incident Report — Low Tide',
    kicker: 'RECOVERED FROM THE MANAGER’S OFFICE // 11/04/1994',
    body: [
      'At 03:12 the tide withdrew farther than any chart predicted. The kitchen staff reported that the floor drains were breathing. At 03:14 every show machine on the Chowder Stage turned toward the lamp room at once.',
      'The official report cites an electrical fault and a flooded service level. Three employees are listed as “transferred.” Their time cards were never collected.',
      'A handwritten addendum reads: “Wick was not on the stage when the lights came back. He was at the top of the stairs, facing the lens. He said the light was pointed the wrong way.”',
      'The restaurant never reopened. Brinehook Salvage purchased the structure in 2004 and has maintained a night watch ever since.',
    ],
  },
  {
    id: 'lamp-memo',
    title: 'Memo — Do Not Cover the Lamp',
    kicker: 'FROM THE DESK OF E. VOSS, OPTICAL ENGINEER',
    body: [
      'The Fresnel lens is not decorative. The original keeper mechanism is still wound into the show-control bus, and the machines calm down when the beam passes over them.',
      'Do not cover the lamp. Do not paint the lamp room black. Do not let the salvage crew tell you the beam is “just for tourists.”',
      'If the power goes out, the lamp will continue on its counterweight. That is the only reason we still have a night watch instead of a memorial.',
    ],
  },
  {
    id: 'first-keeper',
    title: 'Recovered Tape — 03:12',
    kicker: 'TRANSCRIPT FOUND BEHIND THE TIDE CHART',
    body: [
      'The tape is mostly surf and a music-box waltz. At 03:12 a child’s voice says: “The man with the lantern head is not the one who winds it.”',
      'A second voice, much closer to the microphone, answers: “Then who is?”',
      'The remainder of the tape is a bell rung six times, although the transcript notes only five were recorded on the building’s service log.',
      'On the back of the transcript, in pencil: “There was a keeper before the keeper. He is still in the supply closet when the beam passes.”',
    ],
  },
];

export const LORE_BY_ID: Record<string, LoreEntry> = LORE.reduce(
  (acc, entry) => {
    acc[entry.id] = entry;
    return acc;
  },
  {} as Record<string, LoreEntry>,
);

export const ANIMATRONIC_NAMES: Record<string, string> = {
  keeper: 'Old Wick',
  mur: 'Mur',
  bellow: 'Bellow',
};

export const DEATH_LINES: Record<string, string> = {
  keeper: 'Old Wick found you in the dark. His lantern is still lit.',
  mur: 'Mur came through the duct. The camera hum covered the sound.',
  bellow: 'Bellow reached the office. The pressure door never opened again.',
};