/** {x} in ru/ja/ro is replaced by the chosen option of `pick`. */
export interface Phrase {
  ru: string;
  ja: string;
  ro: string;
  pick?: keyof typeof PICKS;
}

/** [ru, ja, romaji] */
export const PICKS = {
  people: [['2', '二人', 'futari'], ['3', '三人', 'sannin'], ['4', '四人', 'yonin'], ['5', '五人', 'gonin'], ['6', '六人', 'rokunin']],
  count: [['1', '一つ', 'hitotsu'], ['2', '二つ', 'futatsu'], ['3', '三つ', 'mittsu'], ['4', '四つ', 'yottsu'], ['5', '五つ', 'itsutsu']],
  allergy: [['креветки', 'えび', 'ebi'], ['краб', 'かに', 'kani'], ['арахис', 'ピーナッツ', 'pīnattsu'], ['орехи', 'ナッツ', 'nattsu'], ['гречка', 'そば', 'soba'], ['яйца', '卵', 'tamago'], ['молоко', '乳製品', 'nyūseihin'], ['пшеница', '小麦', 'komugi']],
} satisfies Record<string, [string, string, string][]>;

export const PHRASES: [string, Phrase[]][] = [
  ['В ресторане', [
    { ru: 'Нас {x}', ja: '{x}です', ro: '{x} desu', pick: 'people' },
    { ru: 'Мы без брони', ja: '予約していません', ro: 'Yoyaku shite imasen' },
    { ru: 'Сколько ждать?', ja: 'どのくらい待ちますか？', ro: 'Dono kurai machimasu ka?' },
    { ru: 'Есть меню на английском?', ja: '英語のメニューはありますか？', ro: 'Eigo no menyū wa arimasu ka?' },
    { ru: 'Что посоветуете?', ja: 'おすすめは何ですか？', ro: 'Osusume wa nan desu ka?' },
    { ru: 'Вот это, пожалуйста', ja: 'これをください', ro: 'Kore o kudasai' },
    { ru: 'Разливное пиво — {x}', ja: '生ビールを{x}ください', ro: 'Nama bīru o {x} kudasai', pick: 'count' },
    { ru: 'Не острое, пожалуйста', ja: '辛くしないでください', ro: 'Karaku shinaide kudasai' },
    { ru: 'Я не ем свинину', ja: '豚肉が食べられません', ro: 'Butaniku ga taberaremasen' },
    { ru: 'Я не ем мясо и рыбу', ja: '肉と魚が食べられません', ro: 'Niku to sakana ga taberaremasen' },
    { ru: 'У меня аллергия: {x}', ja: '{x}のアレルギーがあります', ro: '{x} no arerugī ga arimasu', pick: 'allergy' },
    { ru: 'Счёт, пожалуйста', ja: 'お会計お願いします', ro: 'Okaikei onegaishimasu' },
    { ru: 'Можно оплатить картой?', ja: 'カードで払えますか？', ro: 'Kādo de haraemasu ka?' },
    { ru: 'Можно заплатить раздельно?', ja: '別々に払えますか？', ro: 'Betsubetsu ni haraemasu ka?' },
    { ru: 'Можно с собой?', ja: '持ち帰りできますか？', ro: 'Mochikaeri dekimasu ka?' },
    { ru: 'Спасибо, было очень вкусно', ja: 'ごちそうさまでした', ro: 'Gochisōsama deshita' },
  ]],
  ['В магазине', [
    { ru: 'Сколько стоит?', ja: 'いくらですか？', ro: 'Ikura desu ka?' },
    { ru: 'Можно оформить tax-free?', ja: '免税できますか？', ro: 'Menzei dekimasu ka?' },
    { ru: 'Есть другой размер?', ja: '他のサイズはありますか？', ro: 'Hoka no saizu wa arimasu ka?' },
    { ru: 'Можно примерить?', ja: '試着してもいいですか？', ro: 'Shichaku shite mo ii desu ka?' },
    { ru: 'Пакет не нужен', ja: '袋はいりません', ro: 'Fukuro wa irimasen' },
  ]],
  ['В городе', [
    { ru: 'Где туалет?', ja: 'トイレはどこですか？', ro: 'Toire wa doko desu ka?' },
    { ru: 'Где урна?', ja: 'ゴミ箱はどこですか？', ro: 'Gomibako wa doko desu ka?' },
    { ru: 'Где можно курить?', ja: '喫煙所はどこですか？', ro: 'Kitsuenjo wa doko desu ka?' },
    { ru: 'Мне нужно сюда', ja: 'ここに行きたいです', ro: 'Koko ni ikitai desu' },
    { ru: 'Можно сфотографировать?', ja: '写真を撮ってもいいですか？', ro: 'Shashin o totte mo ii desu ka?' },
    { ru: 'Извините', ja: 'すみません', ro: 'Sumimasen' },
    { ru: 'Спасибо', ja: 'ありがとうございます', ro: 'Arigatō gozaimasu' },
    { ru: 'Я не говорю по-японски', ja: '日本語が話せません', ro: 'Nihongo ga hanasemasen' },
  ]],
  ['Помощь', [
    { ru: 'Помогите, пожалуйста', ja: '助けてください', ro: 'Tasukete kudasai' },
    { ru: 'Вызовите скорую', ja: '救急車を呼んでください', ro: 'Kyūkyūsha o yonde kudasai' },
    { ru: 'Вызовите полицию', ja: '警察を呼んでください', ro: 'Keisatsu o yonde kudasai' },
    { ru: 'Мне плохо', ja: '気分が悪いです', ro: 'Kibun ga warui desu' },
    { ru: 'Где ближайшая аптека?', ja: '近くに薬局はありますか？', ro: 'Chikaku ni yakkyoku wa arimasu ka?' },
    { ru: 'Я потерял кошелёк', ja: '財布をなくしました', ro: 'Saifu o nakushimashita' },
  ]],
];
