export const BUILDING_TYPES = [
  "economic-house",
  "apartment",
  "tower",
  "shop",
  "school",
  "hospital",
  "police",
  "factory",
] as const;

export type BuildingType = (typeof BUILDING_TYPES)[number];

export const BUILDING_OPTIONS: {
  id: BuildingType;
  title: { ru: string; en: string };
  detail: { ru: string; en: string };
  category: { ru: string; en: string };
}[] = [
  { id: "economic-house", category: { ru: "Жильё", en: "Residential" }, title: { ru: "Экономичный дом", en: "Economy house" }, detail: { ru: "Небольшой одноэтажный дом", en: "Compact one-storey home" } },
  { id: "apartment", category: { ru: "Жильё", en: "Residential" }, title: { ru: "Многоквартирный дом", en: "Apartment building" }, detail: { ru: "Жильё для нескольких семей", en: "Homes for several families" } },
  { id: "tower", category: { ru: "Жильё", en: "Residential" }, title: { ru: "Высотный дом", en: "High-rise building" }, detail: { ru: "Высотный жилой дом", en: "High-rise residential building" } },
  { id: "shop", category: { ru: "Коммерция", en: "Commercial" }, title: { ru: "Магазин", en: "Small shop" }, detail: { ru: "Первый объект городской торговли", en: "A first local retail business" } },
  { id: "school", category: { ru: "Общественные здания", en: "Public services" }, title: { ru: "Школа", en: "School" }, detail: { ru: "Образовательное учреждение", en: "An education facility" } },
  { id: "hospital", category: { ru: "Общественные здания", en: "Public services" }, title: { ru: "Больница", en: "Hospital" }, detail: { ru: "Медицинское учреждение", en: "A healthcare facility" } },
  { id: "police", category: { ru: "Общественные здания", en: "Public services" }, title: { ru: "Полицейский участок", en: "Police station" }, detail: { ru: "Объект городской безопасности", en: "A public safety facility" } },
  { id: "factory", category: { ru: "Промышленность", en: "Industry" }, title: { ru: "Фабрика", en: "Factory" }, detail: { ru: "Промышленное здание", en: "An industrial building" } },
];
