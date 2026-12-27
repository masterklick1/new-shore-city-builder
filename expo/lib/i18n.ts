import type { ActionKind } from "./game/engine";
import type { ObjectiveKind } from "./game/story";
import type { VehicleId } from "./game/vehicles";

export type Lang = "ru" | "en";

const ru = {
  name: "Новый Берег",
  note: "«Построй здесь город, о котором я мечтал»",
  act: "Акт",
  chapterOf: (n: number) => `глава ${n} из 20`,
  toCab: "В кабину",
  garage: "Гараж",
  story: "Сюжет",
  allMachines: "Вся техника",
  owned: "В гараже",
  coins: "монет",
  buy: "Купить",
  short: (n: number) => `Не хватает ${n} монет`,
  upgrade: "Форсировать двигатель",
  engine: (n: number) => `Двигатель ${n}/3`,
  engineMax: "Двигатель на максимуме",
  bought: (name: string) => `${name} теперь в гараже`,
  upgraded: "Двигатель стал мощнее",
  free: "Свободное строительство",
  freeText: "Сюжет пройден. Долина твоя — строй что хочешь.",
  work: "Работать",
  noJob: "Здесь нет работы",
  gas: "Газ",
  brake: "Тормоз",
  left: "Влево",
  right: "Вправо",
  back: "В долину",
  chapterDone: "Глава пройдена",
  reward: "Награда",
  next: "Дальше",
  nextChapter: "Следующая глава",
  timeUp: "Время вышло — глава начинается заново",
  needMachine: (name: string) => `Нужен ${name.toLowerCase()} — купи в гараже`,
  switchTo: (name: string) => `Пересядь: ${name.toLowerCase()}`,
  speed: "км/ч",
  full: "Кузов полон",
  empty: "Кузов пуст",
} as const;

const en: Record<keyof typeof ru, unknown> = {
  name: "New Shore",
  note: "“Build the city I dreamed of here”",
  act: "Act",
  chapterOf: (n: number) => `chapter ${n} of 20`,
  toCab: "Into the cab",
  garage: "Garage",
  story: "Story",
  allMachines: "All machines",
  owned: "In the garage",
  coins: "coins",
  buy: "Buy",
  short: (n: number) => `${n} coins short`,
  upgrade: "Tune the engine",
  engine: (n: number) => `Engine ${n}/3`,
  engineMax: "Engine at its best",
  bought: (name: string) => `${name} is in the garage now`,
  upgraded: "The engine got stronger",
  free: "Free building",
  freeText: "The story is finished. The valley is yours — build what you like.",
  work: "Work",
  noJob: "No job here",
  gas: "Gas",
  brake: "Brake",
  left: "Left",
  right: "Right",
  back: "To the valley",
  chapterDone: "Chapter complete",
  reward: "Reward",
  next: "Continue",
  nextChapter: "Next chapter",
  timeUp: "Time is up — the chapter starts over",
  needMachine: (name: string) => `You need the ${name.toLowerCase()} — buy it in the garage`,
  switchTo: (name: string) => `Switch to the ${name.toLowerCase()}`,
  speed: "km/h",
  full: "Bed is full",
  empty: "Bed is empty",
};

export const STRINGS = { ru, en: en as typeof ru } as const;

export const MACHINE_NAME: Record<VehicleId, Record<Lang, string>> = {
  tractor: { ru: "Трактор", en: "Tractor" },
  excavator: { ru: "Экскаватор", en: "Excavator" },
  bulldozer: { ru: "Бульдозер", en: "Bulldozer" },
  crane: { ru: "Автокран", en: "Truck crane" },
  dump: { ru: "Самосвал", en: "Dump truck" },
  roller: { ru: "Каток", en: "Road roller" },
};

export const MACHINE_JOB: Record<VehicleId, Record<Lang, string>> = {
  tractor: { ru: "Валит лес", en: "Fells trees" },
  excavator: { ru: "Копает болото, ломает камень, бьёт тоннели", en: "Digs swamp, breaks rock, bores tunnels" },
  bulldozer: { ru: "Корчует пни и ровняет землю", en: "Pulls stumps and levels ground" },
  crane: { ru: "Строит дома и мосты", en: "Builds houses and bridges" },
  dump: { ru: "Возит грунт и камень на базу", en: "Hauls soil and stone to the camp" },
  roller: { ru: "Укатывает дороги", en: "Compacts roads" },
};

export const OBJECTIVE: Record<ObjectiveKind, Record<Lang, string>> = {
  fell: { ru: "Свалить деревья", en: "Fell trees" },
  level: { ru: "Разровнять участки", en: "Level plots" },
  dig: { ru: "Выкопать каналы в болоте", en: "Dig channels in the swamp" },
  quarry: { ru: "Разбить камни", en: "Break boulders" },
  tunnel: { ru: "Пробить тоннель в горе", en: "Bore the tunnel into the ridge" },
  haul: { ru: "Привезти грунт на базу", en: "Haul loads to the camp" },
  pave: { ru: "Укатать дорогу", en: "Compact road tiles" },
  build: { ru: "Построить дома", en: "Build houses" },
  bridge: { ru: "Уложить пролёты моста", en: "Lay bridge spans" },
};

export const ACTION: Record<ActionKind, Record<Lang, string>> = {
  fell: { ru: "Валить дерево", en: "Fell the tree" },
  level: { ru: "Ровнять", en: "Level it" },
  dig: { ru: "Копать канал", en: "Dig a channel" },
  quarry: { ru: "Ломать камень", en: "Break the rock" },
  tunnel: { ru: "Бить тоннель", en: "Bore the tunnel" },
  load: { ru: "Грузить", en: "Load up" },
  haul: { ru: "Разгрузить", en: "Unload" },
  pave: { ru: "Укатать", en: "Compact it" },
  build: { ru: "Строить дом", en: "Build a house" },
  bridge: { ru: "Класть пролёт", en: "Lay a span" },
};

/** Where Mikhalych sends you for each kind of job. */
export const HINT: Record<ObjectiveKind, Record<Lang, string>> = {
  fell: { ru: "Подъедь носом к лесу на западе и жми «Работать»", en: "Drive nose-first up to the forest in the west and press Work" },
  level: { ru: "Встань перед пнём или травой и жми «Работать»", en: "Stop in front of a stump or grass and press Work" },
  dig: { ru: "Болото на юге: встань у края и копай", en: "The swamp is in the south: stop at its edge and dig" },
  quarry: { ru: "Камни на севере, у гор", en: "The boulders are in the north, by the mountains" },
  tunnel: { ru: "Упрись в северный хребет и бей насквозь", en: "Drive up to the northern ridge and bore through" },
  haul: { ru: "Грузись у кучи грунта, разгружайся у флага базы", en: "Load at a heap of soil, unload at the camp flag" },
  pave: { ru: "Катку нужна ровная земля — её готовит бульдозер", en: "The roller needs level ground — the bulldozer makes it" },
  build: { ru: "Крану нужна ровная площадка — её готовит бульдозер", en: "The crane needs a level plot — the bulldozer makes it" },
  bridge: { ru: "Река на востоке: подъедь краном к воде", en: "The river is in the east: bring the crane to the water" },
};
