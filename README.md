# New Shore: City Builder

Build me an iPhone and Android app for симулятор игры построй город! Там короче сюжет надо делать в игре: построишь город, там лес, болота, горы, камни и т.д. Ты там экскаватор, трактор, кран и т.д. — всю технику водишь, и так же могут присоединиться твои друзья вместе с тобой построить и т.д.!

Должна быть очень длинная игра, потому что будем монетизацию делать — покупка там техники и т.д., вообще много чего! Чтобы было всем интересно, и на английском языке, и на русском (переключение языка RU/EN). То есть настоящий долгий сюжет и с реалистичным вождением техники и т.д. — короче полный фарш!

Сюжет (пользователь попросил его написать — использовать его):

«Новый Берег» / "New Shore"
Пролог: Дед оставил тебе в наследство кусок дикой земли в долине между горами — лес, болота, камни и старый ржавый гараж. В гараже экскаватор, трактор и записка: «Построй здесь город, о котором я мечтал».

Акт I — Дикая долина (гл. 1–5): ремонт трактора, вырубка леса, расчистка площадки, лагерь строителей во главе с прорабом Михалычем (наставник/обучение), первая лесопилка.
Акт II — Земля и вода (гл. 6–10): осушение болота (экскаватор копает каналы, самосвал возит грунт, каток утрамбовывает дорогу), дорога к трассе, приезд первых семей, карьер в горах (добыча камня, взрыв скал), мост через реку. Появляется соперник — корпорация «МегаСтрой», которая хочет выкупить долину и залить её бетоном.
Акт III — Город растёт (гл. 11–15): башенный кран, школа и больница, многоэтажки, железная дорога; жители голосуют за развитие, каждое здание повышает доверие; интриги «МегаСтроя» (саботаж техники, подкуп мэрии).
Акт IV — Испытания (гл. 16–20): буря и прорыв дамбы (на время: укрепить берег, эвакуировать технику, спасти районы), землетрясение в горах, тоннель через хребет, суд за долину, финал «Город мечты» — «МегаСтрой» уходит.
После финала: свободный режим строительства без ограничений, ежедневные задания, сезонные события.

С друзьями: приглашаешь друзей по коду комнаты, каждый водит свою технику (один копает, другой возит, третий работает краном), совместные задания (например, построить мост вдвоём за 10 минут).

Монетизация: гараж/магазин с покупкой техники (экскаваторы, бульдозеры, самосвалы, краны, катки, тягачи и т.д.), улучшения, покраска, ускорения.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/1603bc67-1ab2-450d-a7ce-bdff5fa56e98).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Current development notes

- Vehicle visual pass: procedural 3D models for the tractor, excavator, bulldozer, dump truck, road roller and crane are being refined in a focused branch.
- The visual pass must preserve vehicle dimensions, tool pivots, steering/wheel animation, game physics, purchases and saved-game data.
- Browser Preview continues to use the existing painted-sprite fallback; 3D scene changes must not be described as visible in Preview until verified there.
- Changes are kept in a separate pull request and are not deployed or merged automatically.
