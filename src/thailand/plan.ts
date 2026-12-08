import type { City } from './types';

/** Per-city overview for the "Города" tab: intro, a short warning and the best places in a sensible order. */
export const GUIDE: Record<City, { title: string; text: string; picks: string[]; warn: string }> = {
  bkk: {
    title: 'Храмы, стрит-фуд и река',
    text: 'Утром — Большой дворец и Ват Пхо, пока не жарко, затем лодка через реку к Ват Аруну. Вечером — Чайнатаун: Яоварат превращается в улицу уличной еды. Между делом — массаж, рынки и руфтопы. Передвигайтесь на BTS, MRT и речных лодках: пробки съедают часы.',
    picks: ['Grand Palace & Wat Phra Kaew', 'Wat Pho (Reclining Buddha)', 'Wat Pho Thai Massage Pavilions', 'Supanniga Eating Room (Tha Tien)', 'Wat Arun', 'Golden Mount (Wat Saket)', 'Thipsamai Pad Thai (Pratu Phi)', 'Wat Traimit (Golden Buddha)', 'Yaowarat Road (Chinatown walk)', 'T&K Seafood', 'Jim Thompson House', 'Go-Ang Kaomunkai Pratunam', 'Chatuchak Weekend Market', 'Octave Rooftop Lounge & Bar'],
    warn: '15–19 декабря у Большого дворца церемонии королевской кремации: толпы и перекрытия, 16-го выходной. В храмы — плечи и колени закрыты. «Храм сегодня закрыт» от незнакомца на улице — начало аферы с тук-туком и ювелиркой.',
  },
  pty: {
    title: 'Море, морепродукты и остров Ко Лан',
    text: 'Городские пляжи Паттайи — для прогулки, купаться лучше на Ко Лан: паром от пирса Бали Хай идёт 30–45 минут. Утром — Храм Истины, на закате — смотровая Пратамнак. Ужинать — морепродуктами в Наклуа и на Джомтьене, вечером — ночной рынок Тепразит.',
    picks: ['Sanctuary of Truth', 'Lan Pho Naklua Seafood Market', 'Moom Aroi Naklua', 'Big Buddha Hill (Wat Phra Yai)', 'Pratumnak Viewpoint (Khao Phra Tamnak)', 'Ferry to Ko Lan from Bali Hai Pier', 'Tawaen Beach (Ko Lan)', 'Samae Beach (Ko Lan)', 'Thepprasit Night Market', 'Pupen Seafood', 'Nong Nooch Tropical Garden'],
    warn: 'Гидроцикл: до катания снимите его со всех сторон на видео и не оставляйте паспорт в залог — «царапины» потом оценивают в ฿10,000–50,000. Вызывайте туристическую полицию 1155.',
  },
  hkt: {
    title: 'Старый город, южные пляжи и острова',
    text: 'Живите на юге (Ката, Карон, Най Харн) — там пляжи чище и тише Патонга. День на Старый город: китайско-португальские дома, мишленовская еда, воскресная ярмарка Лард Яй. Закат — мыс Промтеп. Острова: Пхи-Пхи и залив Пханг Нга на лодке, Симиланы — отдельный день со спидботом от Као Лака.',
    picks: ['Phuket Old Town (Thalang Road & Soi Romanee)', 'One Chun', 'Mee Ton Poe', 'Lard Yai Sunday Walking Street', 'Wat Chalong', 'Phuket Big Buddha', 'Kata Noi Beach', 'Karon Viewpoint', 'Nai Harn Beach', 'Promthep Cape', 'Rawai Seafood Market', 'Phi Phi & Maya Bay day trip', 'Phang Nga Bay & James Bond Island'],
    warn: 'Тук-туки и такси на Пхукете — одни из самых дорогих в стране: берите Bolt или Grab. Красный флаг на пляже — не купаться: рип-течения уносят людей каждый сезон. В бухте Майя купаться нельзя.',
  },
  hhq: {
    title: 'Королевский курорт у Бангкока',
    text: 'Тихий семейный курорт в 3 часах от Бангкока: поезд до старого деревянного вокзала, дворец Мрикхадаяван у моря, закат на Кхао Такиап. Утром — утка и каша на рынке Чатчай, вечером — морепродукты на сваях и ночной рынок, по выходным — арт-рынки Cicada и Tamarind. Отдельный день — пещера Пхрая Након в нацпарке Сам Рой Йот.',
    picks: ['Hua Hin Railway Station (historic building)', 'Chatchai Market', 'Hia Chai Roast Duck (Chatchai Market)', 'Hua Hin Beach', 'Mrigadayavan Palace', 'Wat Khao Takiab (Monkey Mountain)', 'Khao Takiab Beach', 'Chao Lay Seafood', 'Hua Hin Night Market', 'Cicada Market', 'Tamarind Market', 'Phraya Nakhon Cave (Khao Sam Roi Yot NP)'],
    warn: 'Удобнее всего добираться дневным экспрессом в 7:30 из Бангкока (~3 ч, билеты за 30 дней). На ночном рынке морепродукты дороже, чем в ресторанах — уточняйте цену за кг. На Кхао Такиап обезьяны выхватывают еду и сумки. До конца декабря в море бывают медузы.',
  },
  phi: {
    title: 'Остров без машин',
    text: 'Тонсай — деревня на перешейке между двумя бухтами: еда, бары и пирс. Утром — смотровая над островом, днём — лонгтейл на Пхи-Пхи-Лей (Пиле, Майя, пещера Викингов) и Бамбуковый остров. Вечером — огненное шоу на Ло Даламе. Тише и чище — Лонг-Бич и Лаем Тонг.',
    picks: ['Phi Phi Viewpoint (1, 2, 3)', 'Garlic 1992', 'Phi Phi Leh longtail tour from Tonsai', 'Maya Bay', 'Bamboo Island (Koh Mai Phai)', 'Long Beach (Hat Yao)', 'Monkey Beach', 'The Mango Garden', 'Loh Dalum Beach', 'Slinky Beach Bar', 'Shark Point sunrise snorkel', 'Laem Tong Beach'],
    warn: 'На пирсе Тонсай берут сбор ฿20, а нацпарк (Майя, Пиле, Бамбу) — ฿400 в день: держите наличные, банкоматы берут ~฿220 за снятие. Машин и скутеров нет. У Ло Далама басы до 1–2 ночи — для сна выбирайте жильё подальше.',
  },
  cnx: {
    title: 'Храмы, кхао сой и прохладные ночи',
    text: 'Старый город обходится пешком за день: Ват Чеди Луанг, Ват Пхра Сингх, ворота Тхапхэ. Утром — красный сонгтэо на Дой Сутхеп, на обед — кхао сой. По субботам ночной рынок на Вуалай, по воскресеньям — на Ратчадамноен от ворот Тхапхэ. Ночи в декабре и январе прохладные: возьмите кофту.',
    picks: ['Wat Phra That Doi Suthep', 'Khao Soi Mae Sai', 'Wat Phra Singh', 'Wat Chedi Luang', 'Tha Phae Gate & Old City walls', 'Sunday Walking Street (Tha Phae)', 'Lila Thai Massage (Ratchadamnoen)', 'Wat Sri Suphan (Silver Temple)', 'Saturday Walking Street (Wualai)', 'Khao Kha Moo Chang Phueak (Cowboy Hat Lady)', 'Wat Umong', 'Doi Inthanon National Park', 'Elephant Nature Park'],
    warn: 'Слоны: только приюты без катания и шоу, бронируйте на официальном сайте заранее. В храмах плечи и колени закрыты. К концу января начинается сезон дыма от сжигания полей — следите за AQI.',
  },
  kbv: {
    title: 'Скалы, лонгтейлы и острова',
    text: 'Живите в Ао Нанге: оттуда лонгтейлы идут на Райли, Пхра Нанг и Тонсай (฿100 в одну сторону), а туры — на 4 острова и острова Хонг. Рассвет — на 1,260 ступенях Храма Тигровой пещеры. Вечером — ночной рынок у Ао Нанга, по выходным — Walking Street в Краби-тауне.',
    picks: ['Railay West', 'Phra Nang Cave Beach', 'Tonsai Beach', '4 Islands Tour', 'Hong Islands Tour', 'Tiger Cave Temple (Wat Tham Suea)', 'Emerald Pool (Sa Morakot)', 'Ao Nang Landmark Night Market', 'Krabi Town Walking Street', 'Phi Phi from Krabi (ferry)'],
    warn: 'Сборы нацпарков (฿200–400) в туры обычно не входят — держите наличные. Последняя общая лодка с Райли около 18:00. У устья ручья на Ао Нанге не купайтесь.',
  },
  usm: {
    title: 'Острова Сиамского залива',
    text: 'Самуи — это пляжи Чавенг, Ламай и Бопхут, Большой Будда и Фишерманс-Виллидж по пятницам. Панган — меньше часа на пароме — Full Moon Party на Хаад Рин и тихие пляжи на севере. Ангтхонг — лучший морской день: 40 островов и смотровая.',
    picks: ['Big Buddha (Wat Phra Yai)', 'Wat Plai Laem', 'Fisherman\'s Village Walking Street', 'Bophut Beach', 'Chaweng Beach', 'Lamai Beach', 'Hin Ta Hin Yai', 'Ang Thong Marine Park day tour', 'Samui – Koh Phangan ferry', 'Bottle Beach (Haad Khuat)', 'Thong Nai Pan Noi'],
    warn: 'Здесь, в отличие от Андаманского моря, декабрь — хвост сезона дождей: ливни, волны и качка на паромах. Стабильно сухо — с середины января. На Full Moon (24 дек, 31 дек, 22 янв) паромы и жильё раскупают заранее.',
  },
};
