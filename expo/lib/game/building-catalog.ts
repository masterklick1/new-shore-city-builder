export const BUILDING_TYPES = ["economic-house", "apartment", "tower"] as const;
export type BuildingType = (typeof BUILDING_TYPES)[number];

export const BUILDING_OPTIONS: { id: BuildingType; title: { ru: string; en: string }; detail: { ru: string; en: string } }[] = [
  { id: "economic-house", title: { ru: "Экономичный дом", en: "Economy house" }, detail: { ru: "Небольшой одноэтажный дом", en: "Compact one-storey home" } },
  { id: "apartment", title: { ru: "Многоквартирный дом", en: "Apartment building" }, detail: { ru: "Жильё для нескольких семей", en: "Homes for several families" } },
  { id: "tower", title: { ru: "Высотный дом", en: "High-rise building" }, detail: { ru: "Больше этажей и жителей", en: "More floors and residents" } },
];
