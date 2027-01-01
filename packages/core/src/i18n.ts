import type {
  BigSisterLook,
  CpuLevel,
  Language,
  LittleSisterLook,
  TalkPace,
} from './types.js';

export const LANGUAGE_IDS: readonly Language[] = ['en', 'zh'];

/** Each language's name written in that language, so people can find their own. */
export const LANGUAGE_NAMES: Record<Language, string> = {
  en: 'English',
  zh: '中文',
};

/** Value for the HTML lang attribute. */
export const LANGUAGE_HTML_TAGS: Record<Language, string> = {
  en: 'en',
  zh: 'zh-CN',
};

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (LANGUAGE_IDS as readonly string[]).includes(value);
}

/** Picks the app language for a system locale such as "zh-CN" or "en-US". */
export function languageFromLocale(locale: string | null | undefined): Language {
  return typeof locale === 'string' && /^zh\b/i.test(locale.trim()) ? 'zh' : 'en';
}

const CJK_CHAR_RE = /[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF\u3000-\u303F]/;

/**
 * Joins text pieces with a space between them, except where both sides of the
 * join are CJK characters, which Chinese writes without spaces.
 */
export function joinWords(...parts: readonly string[]): string {
  let out = '';
  for (const part of parts) {
    if (!part) continue;
    if (!out) {
      out = part;
      continue;
    }
    const before = out[out.length - 1]!;
    const after = part[0]!;
    out += CJK_CHAR_RE.test(before) && CJK_CHAR_RE.test(after) ? part : ` ${part}`;
  }
  return out;
}

export interface SettingsStrings {
  windowTitle: string;
  littleSister: string;
  littleSisterDesign: string;
  recommended: string;
  name: string;
  littleSisterNamePresets: string;
  ownNamePlaceholder: string;
  littleSisterOwnName: string;
  colors: string;
  fur: string;
  ears: string;
  bowTie: string;
  resetColors: string;
  bigSister: string;
  bigSisterPreview: string;
  bigSisterNamePresets: string;
  bigSisterOwnName: string;
  look: string;
  bigSisterLook: string;
  desktop: string;
  corner: string;
  bottomLeft: string;
  bottomRight: string;
  talks: string;
  talkPace: string;
  sound: string;
  soundOn: string;
  soundMuted: string;
  language: string;
  badminton: string;
}

export interface TrayStrings {
  show: (name: string) => string;
  hide: (name: string) => string;
  feed: string;
  playBadminton: string;
  closeBadminton: string;
  talks: string;
  language: string;
  settings: string;
  startWithWindows: string;
  mute: string;
  quit: string;
}

export interface BadmintonStrings {
  windowTitle: string;
  courtLabel: string;
  computer: string;
  computerLevel: string;
  raceTo: string;
  pointsToWin: string;
  youPlay: string;
  yourPup: string;
  paused: string;
  wins: (count: number) => string;
  keyboardControls: string;
  keys: {
    move: string;
    jump: string;
    dive: string;
    smash: string;
    drop: string;
    clear: string;
  };
  resume: string;
  newMatch: string;
  close: string;
  hudYou: string;
  hudComputer: (level: CpuLevel) => string;
  hudRaceTo: string;
  hudRally: (count: number) => string;
  hudBest: (count: number) => string;
  pausedHint: string;
  matchWon: (name: string, high: number, low: number) => string;
  playAgainHint: string;
  scores: (name: string) => string;
  reasonOut: string;
  reasonNet: string;
  letsPlay: string;
  pressToServe: string;
  clickThenServe: string;
  firstServeHint: string;
  serveHint: string;
}

export interface UiStrings {
  settings: SettingsStrings;
  tray: TrayStrings;
  badminton: BadmintonStrings;
  talkPaces: Record<TalkPace, string>;
  cpuLevels: Record<CpuLevel, string>;
  littleSisterLooks: Record<LittleSisterLook, string>;
  bigSisterLooks: Record<BigSisterLook, string>;
}

const EN: UiStrings = {
  settings: {
    windowTitle: 'Corner Pup settings',
    littleSister: 'Little sister',
    littleSisterDesign: 'Little sister design',
    recommended: 'Recommended',
    name: 'Name',
    littleSisterNamePresets: 'Little sister name presets',
    ownNamePlaceholder: 'Or type one',
    littleSisterOwnName: 'Little sister own name',
    colors: 'Colors',
    fur: 'Fur',
    ears: 'Ears',
    bowTie: 'Bow tie',
    resetColors: 'Reset colors',
    bigSister: 'Big sister',
    bigSisterPreview: 'Big sister preview',
    bigSisterNamePresets: 'Big sister name presets',
    bigSisterOwnName: 'Big sister own name',
    look: 'Look',
    bigSisterLook: 'Big sister look',
    desktop: 'Desktop',
    corner: 'Corner',
    bottomLeft: 'Bottom left',
    bottomRight: 'Bottom right',
    talks: 'Talks',
    talkPace: 'Talk pace',
    sound: 'Sound',
    soundOn: 'On',
    soundMuted: 'Muted',
    language: 'Language',
    badminton: 'Badminton',
  },
  tray: {
    show: (name) => `Show ${name}`,
    hide: (name) => `Hide ${name}`,
    feed: 'Feed',
    playBadminton: 'Play badminton',
    closeBadminton: 'Close badminton',
    talks: 'Talks',
    language: 'Language',
    settings: 'Settings',
    startWithWindows: 'Start with Windows',
    mute: 'Mute',
    quit: 'Quit',
  },
  badminton: {
    windowTitle: 'Corner Pup badminton',
    courtLabel:
      'Badminton court. Use A and D to move, W to jump, S to dive, J to smash, K to drop, L to clear, P or Esc to pause.',
    computer: 'Computer',
    computerLevel: 'Computer level',
    raceTo: 'Race to',
    pointsToWin: 'Points to win',
    youPlay: 'You play',
    yourPup: 'Your pup',
    paused: 'Paused',
    wins: (count) => `${count} ${count === 1 ? 'win' : 'wins'}`,
    keyboardControls: 'Keyboard controls',
    keys: {
      move: 'Move',
      jump: 'Jump',
      dive: 'Dive',
      smash: 'Smash',
      drop: 'Drop',
      clear: 'Clear',
    },
    resume: 'Resume',
    newMatch: 'New match',
    close: 'Close',
    hudYou: 'You',
    hudComputer: (level) => `${EN.cpuLevels[level]} computer`,
    hudRaceTo: 'Race to',
    hudRally: (count) => `Rally ${count}`,
    hudBest: (count) => `Best ${count}`,
    pausedHint: 'Press P or click the court to go on',
    matchWon: (name, high, low) => `${name} wins ${high} to ${low}`,
    playAgainHint: 'Press L to play again',
    scores: (name) => `${name} scores`,
    reasonOut: 'Out',
    reasonNet: 'Into the net',
    letsPlay: "Let's play",
    pressToServe: 'Press L to serve',
    clickThenServe: 'Click the court, then press L to serve',
    firstServeHint: 'K serves short, J serves a drive. A and D move.',
    serveHint: 'Your serve: L high, K short, J drive',
  },
  talkPaces: {
    quiet: 'Quiet',
    sometimes: 'Sometimes',
    chatty: 'Chatty',
  },
  cpuLevels: {
    easy: 'Easy',
    normal: 'Normal',
    hard: 'Hard',
  },
  littleSisterLooks: {
    rosebud: 'Rosebud',
    lilac: 'Lilac',
    seafoam: 'Seafoam',
    truffle: 'Truffle',
  },
  bigSisterLooks: {
    taro: 'Taro',
    silver: 'Silver',
    hazel: 'Hazel',
  },
};

const ZH: UiStrings = {
  settings: {
    windowTitle: 'Corner Pup 设置',
    littleSister: '妹妹',
    littleSisterDesign: '妹妹的造型',
    recommended: '推荐',
    name: '名字',
    littleSisterNamePresets: '妹妹的预设名字',
    ownNamePlaceholder: '或自己起一个',
    littleSisterOwnName: '妹妹的自定义名字',
    colors: '颜色',
    fur: '毛色',
    ears: '耳朵',
    bowTie: '领结',
    resetColors: '恢复默认颜色',
    bigSister: '姐姐',
    bigSisterPreview: '姐姐预览',
    bigSisterNamePresets: '姐姐的预设名字',
    bigSisterOwnName: '姐姐的自定义名字',
    look: '外观',
    bigSisterLook: '姐姐的外观',
    desktop: '桌面',
    corner: '位置',
    bottomLeft: '左下角',
    bottomRight: '右下角',
    talks: '说话',
    talkPace: '说话频率',
    sound: '声音',
    soundOn: '开',
    soundMuted: '静音',
    language: '语言',
    badminton: '羽毛球',
  },
  tray: {
    show: (name) => joinWords('显示', name),
    hide: (name) => joinWords('隐藏', name),
    feed: '喂食',
    playBadminton: '打羽毛球',
    closeBadminton: '关闭羽毛球',
    talks: '说话',
    language: '语言',
    settings: '设置',
    startWithWindows: '开机时启动',
    mute: '静音',
    quit: '退出',
  },
  badminton: {
    windowTitle: 'Corner Pup 羽毛球',
    courtLabel:
      '羽毛球场。A 和 D 移动，W 跳跃，S 扑救，J 扣杀，K 吊球，L 高远球，P 或 Esc 暂停。',
    computer: '电脑',
    computerLevel: '电脑难度',
    raceTo: '目标分',
    pointsToWin: '获胜所需分数',
    youPlay: '你操控',
    yourPup: '你的狗狗',
    paused: '已暂停',
    wins: (count) => `赢了 ${count} 场`,
    keyboardControls: '键盘操作',
    keys: {
      move: '移动',
      jump: '跳跃',
      dive: '扑救',
      smash: '扣杀',
      drop: '吊球',
      clear: '高远球',
    },
    resume: '继续',
    newMatch: '新比赛',
    close: '关闭',
    hudYou: '你',
    hudComputer: (level) => `电脑 · ${ZH.cpuLevels[level]}`,
    hudRaceTo: '目标分',
    hudRally: (count) => `拍数 ${count}`,
    hudBest: (count) => `最佳 ${count}`,
    pausedHint: '按 P 或点击球场继续',
    matchWon: (name, high, low) => joinWords(name, `以 ${high} 比 ${low} 获胜`),
    playAgainHint: '按 L 再来一局',
    scores: (name) => joinWords(name, '得分'),
    reasonOut: '出界',
    reasonNet: '下网',
    letsPlay: '开始吧',
    pressToServe: '按 L 发球',
    clickThenServe: '先点击球场，再按 L 发球',
    firstServeHint: 'K 发短球，J 发平快球，A 和 D 移动。',
    serveHint: '你发球：L 高远球，K 短球，J 平快球',
  },
  talkPaces: {
    quiet: '安静',
    sometimes: '偶尔',
    chatty: '话多',
  },
  cpuLevels: {
    easy: '简单',
    normal: '普通',
    hard: '困难',
  },
  littleSisterLooks: {
    rosebud: '花苞',
    lilac: '丁香',
    seafoam: '海沫',
    truffle: '松露',
  },
  bigSisterLooks: {
    taro: '香芋',
    silver: '银灰',
    hazel: '榛褐',
  },
};

export const UI_STRINGS: Record<Language, UiStrings> = {
  en: EN,
  zh: ZH,
};

export function getUiStrings(language: Language): UiStrings {
  return UI_STRINGS[language] ?? EN;
}
