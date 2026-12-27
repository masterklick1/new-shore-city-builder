import type { VehicleId } from "./vehicles";

export type ObjectiveKind = "fell" | "level" | "dig" | "quarry" | "tunnel" | "haul" | "pave" | "build" | "bridge";

export interface Objective {
  kind: ObjectiveKind;
  count: number;
}

export interface Chapter {
  act: 1 | 2 | 3 | 4;
  title: { ru: string; en: string };
  text: { ru: string; en: string };
  objectives: Objective[];
  /** Coins paid when the chapter is finished. */
  reward: number;
  /** Seconds; the chapter restarts when they run out. */
  timeLimit?: number;
}

export const ACTS = {
  1: { ru: "Дикая долина", en: "The Wild Valley" },
  2: { ru: "Земля и вода", en: "Earth and Water" },
  3: { ru: "Город растёт", en: "The City Grows" },
  4: { ru: "Испытания", en: "Trials" },
} as const;

/** Which machine does each kind of job. */
export const MACHINE_FOR: Record<ObjectiveKind, VehicleId> = {
  fell: "tractor",
  level: "bulldozer",
  dig: "excavator",
  quarry: "excavator",
  tunnel: "excavator",
  haul: "dump",
  pave: "roller",
  build: "crane",
  bridge: "crane",
};

export const CHAPTERS: readonly Chapter[] = [
  {
    act: 1,
    title: { ru: "Наследство", en: "The Inheritance" },
    text: {
      ru: "Дед оставил тебе кусок дикой земли между горами: лес, болота, камни и ржавый гараж. В гараже — экскаватор, трактор и записка: «Построй здесь город, о котором я мечтал». Трактор чихнул, но завёлся. Проверь его в деле — свали первые деревья у опушки.",
      en: "Grandpa left you a piece of wild land between the mountains: forest, swamps, boulders and a rusty garage. Inside — an excavator, a tractor and a note: “Build the city I dreamed of here.” The tractor coughed, but it started. Try it out — fell the first trees at the forest edge.",
    },
    objectives: [{ kind: "fell", count: 3 }],
    reward: 120,
  },
  {
    act: 1,
    title: { ru: "Просека", en: "The Clearing" },
    text: {
      ru: "На шум мотора из-за деревьев вышел седой мужик в каске. «Михалыч, прораб. С твоим дедом тридцать лет строил. Руки помнят — научу». Первое дело: прорубить просеку, чтобы было где развернуться.",
      en: "The engine noise brought a grey-haired man in a hard hat out of the trees. “Mikhalych, site foreman. Built things with your grandpa for thirty years. I’ll teach you.” First job: cut a clearing so there is room to turn around.",
    },
    objectives: [{ kind: "fell", count: 8 }],
    reward: 160,
  },
  {
    act: 1,
    title: { ru: "Ровная площадка", en: "Level Ground" },
    text: {
      ru: "«Пни сами не уйдут, — говорит Михалыч. — Нужен бульдозер. Купи в гараже, выкорчуй пни и разровняй землю под стройку».",
      en: "“Stumps won’t leave on their own,” says Mikhalych. “You need a bulldozer. Buy one in the garage, pull the stumps and level the ground for building.”",
    },
    objectives: [{ kind: "level", count: 6 }],
    reward: 220,
  },
  {
    act: 1,
    title: { ru: "Лагерь строителей", en: "The Builders’ Camp" },
    text: {
      ru: "Михалыч позвал свою старую бригаду. Людям нужна крыша над головой. Возьми автокран и поставь два первых дома на ровной площадке.",
      en: "Mikhalych called in his old crew. People need a roof over their heads. Take a truck crane and put up the first two houses on the levelled ground.",
    },
    objectives: [{ kind: "build", count: 2 }],
    reward: 260,
  },
  {
    act: 1,
    title: { ru: "Первая лесопилка", en: "The First Sawmill" },
    text: {
      ru: "Свой лес — свои доски. Заготовь брёвна и собери лесопилку. С этого дня долина строит себя сама.",
      en: "Our own timber, our own planks. Bring in logs and raise a sawmill. From today the valley builds itself.",
    },
    objectives: [
      { kind: "fell", count: 6 },
      { kind: "build", count: 1 },
    ],
    reward: 300,
  },
  {
    act: 2,
    title: { ru: "Осушение болота", en: "Draining the Swamp" },
    text: {
      ru: "Южное болото съедает половину долины. «Копай каналы, — показывает Михалыч на карту. — Экскаватор вынет грунт, вода уйдёт в реку».",
      en: "The southern swamp eats half the valley. “Dig channels,” Mikhalych points at the map. “The excavator takes the soil out and the water runs off to the river.”",
    },
    objectives: [{ kind: "dig", count: 6 }],
    reward: 340,
  },
  {
    act: 2,
    title: { ru: "Грунт на базу", en: "Soil to the Camp" },
    text: {
      ru: "Кучи грунта перегородили всё вокруг. Купи самосвал: грузись у кучи и вези на базу — этот грунт пойдёт на насыпь для дороги.",
      en: "Heaps of soil are blocking everything. Buy a dump truck: load up at a heap and haul it to the camp — that soil will become the road embankment.",
    },
    objectives: [{ kind: "haul", count: 4 }],
    reward: 380,
  },
  {
    act: 2,
    title: { ru: "Дорога к трассе", en: "Road to the Highway" },
    text: {
      ru: "Без дороги сюда никто не приедет. Разровняй полосу и пройдись катком — каждая утрамбованная клетка приближает долину к большой земле.",
      en: "Without a road nobody will come. Level a strip and run the roller over it — every compacted tile brings the valley closer to the mainland.",
    },
    objectives: [{ kind: "pave", count: 8 }],
    reward: 420,
  },
  {
    act: 2,
    title: { ru: "Карьер", en: "The Quarry" },
    text: {
      ru: "По новой дороге приехали первые семьи — и чёрный джип. Человек в костюме протянул визитку: «МегаСтрой. Мы выкупим долину. Зальём бетоном — будет красиво». Ты отказался. Теперь нужен свой камень: ломай скалы в горах.",
      en: "The new road brought the first families — and a black SUV. A man in a suit handed you a card: “MegaStroy. We will buy the valley out and pour concrete over it.” You refused. Now you need stone of your own: break the rock up in the mountains.",
    },
    objectives: [{ kind: "quarry", count: 6 }],
    reward: 460,
  },
  {
    act: 2,
    title: { ru: "Мост через реку", en: "Bridge over the River" },
    text: {
      ru: "За рекой — лучшая земля в долине. Подгони кран к берегу и уложи пролёты моста, один за другим, до другого берега.",
      en: "The best land in the valley lies across the river. Bring the crane to the bank and lay the bridge spans one after another until you reach the far side.",
    },
    objectives: [{ kind: "bridge", count: 2 }],
    reward: 520,
  },
  {
    act: 3,
    title: { ru: "Башенный кран", en: "The Tower Crane" },
    text: {
      ru: "Посёлок стал тесен. Жители проголосовали: строим вверх. Каждый новый дом — это доверие людей, а доверие сейчас важнее денег.",
      en: "The settlement has grown tight. The residents voted: we build upward. Every new house is people’s trust, and trust matters more than money now.",
    },
    objectives: [{ kind: "build", count: 3 }],
    reward: 560,
  },
  {
    act: 3,
    title: { ru: "Школа и больница", en: "School and Hospital" },
    text: {
      ru: "«Город — это не дома, а дети и врачи», — сказала учительница на собрании. Поставь школу и больницу и подведи к ним дорогу.",
      en: "“A city is not houses, it is children and doctors,” the teacher said at the meeting. Build the school and the hospital and pave a road to them.",
    },
    objectives: [
      { kind: "build", count: 2 },
      { kind: "pave", count: 4 },
    ],
    reward: 600,
  },
  {
    act: 3,
    title: { ru: "Многоэтажки", en: "Apartment Blocks" },
    text: {
      ru: "Очередь из желающих переехать растянулась на год вперёд. Готовь площадки и поднимай кварталы.",
      en: "The waiting list of people who want to move in stretches a year ahead. Prepare the sites and raise the blocks.",
    },
    objectives: [
      { kind: "level", count: 4 },
      { kind: "build", count: 4 },
    ],
    reward: 660,
  },
  {
    act: 3,
    title: { ru: "Железная дорога", en: "The Railway" },
    text: {
      ru: "Мэрия вдруг отозвала разрешение на станцию — говорят, «МегаСтрой» постарался. Михалыч махнул рукой: «Насыпь — это ещё не станция. Утрамбуем, а там посмотрим».",
      en: "City hall suddenly pulled the permit for the station — word is MegaStroy had a hand in it. Mikhalych shrugged: “An embankment is not a station yet. We compact it and then we’ll see.”",
    },
    objectives: [{ kind: "pave", count: 10 }],
    reward: 720,
  },
  {
    act: 3,
    title: { ru: "Саботаж", en: "Sabotage" },
    text: {
      ru: "Утром в баках нашли песок, а склад камня оказался пуст. Кто-то очень хочет, чтобы стройка встала. Добудь камень заново и вывези его на базу.",
      en: "In the morning there was sand in the fuel tanks and the stone yard was empty. Somebody badly wants the site to stop. Quarry the stone again and haul it to the camp.",
    },
    objectives: [
      { kind: "quarry", count: 4 },
      { kind: "haul", count: 4 },
    ],
    reward: 780,
  },
  {
    act: 4,
    title: { ru: "Буря", en: "The Storm" },
    text: {
      ru: "Ночью пришла буря, и река пошла на город. Времени мало: вези грунт на базу для насыпи и ровняй берег, пока вода не дошла до домов.",
      en: "A storm came in the night and the river turned on the city. Time is short: haul soil to the camp for the levee and level the bank before the water reaches the houses.",
    },
    objectives: [
      { kind: "haul", count: 3 },
      { kind: "level", count: 3 },
    ],
    reward: 860,
    timeLimit: 360,
  },
  {
    act: 4,
    title: { ru: "Землетрясение", en: "The Earthquake" },
    text: {
      ru: "Горы тряхнуло. Обвал перекрыл путь к карьеру. Разбей завалы и вывези обломки — людям наверху нужна дорога.",
      en: "The mountains shook. A rockfall cut the way to the quarry. Break up the debris and haul it away — the people up there need a road.",
    },
    objectives: [
      { kind: "quarry", count: 5 },
      { kind: "haul", count: 3 },
    ],
    reward: 920,
  },
  {
    act: 4,
    title: { ru: "Тоннель через хребет", en: "Tunnel through the Ridge" },
    text: {
      ru: "Есть только один способ связать город с миром, который «МегаСтрой» не сможет перекрыть, — пройти сквозь северный хребет.",
      en: "There is only one way to link the city to the world that MegaStroy cannot block — straight through the northern ridge.",
    },
    objectives: [{ kind: "tunnel", count: 3 }],
    reward: 1000,
  },
  {
    act: 4,
    title: { ru: "Суд за долину", en: "The Trial for the Valley" },
    text: {
      ru: "«МегаСтрой» подал в суд: будто город построен незаконно. Судья едет смотреть сам. Покажи ему живой город — новые дома и дороги.",
      en: "MegaStroy went to court, claiming the city was built illegally. The judge is coming to see for himself. Show him a living city — new houses and roads.",
    },
    objectives: [
      { kind: "build", count: 3 },
      { kind: "pave", count: 4 },
    ],
    reward: 1100,
  },
  {
    act: 4,
    title: { ru: "Город мечты", en: "The Dream City" },
    text: {
      ru: "Суд выигран, чёрные джипы уехали. Остался последний квартал — тот самый, что дед нарисовал на обороте записки. Дострой его.",
      en: "The trial is won and the black SUVs are gone. One last quarter remains — the one Grandpa drew on the back of his note. Finish it.",
    },
    objectives: [{ kind: "build", count: 5 }],
    reward: 1500,
  },
];

export const FINALE = {
  ru: "«МегаСтрой» ушёл. Над долиной горят окна — в каждом кто-то дома. Михалыч снял каску: «Дед бы гордился». Теперь долина твоя: строй дальше без заданий и ограничений.",
  en: "MegaStroy is gone. Windows glow across the valley — somebody is home behind each one. Mikhalych took off his hard hat: “Your grandpa would be proud.” The valley is yours now: keep building with no tasks and no limits.",
} as const;
