import type { Language, TalkCategory, TimeOfDay } from './types.js';

type TalkLineBank = Record<TalkCategory, readonly string[]>;

const EN_TALK_LINES: TalkLineBank = {
  morning: [
    'Good morning. Did you sleep okay?',
    'Morning. I saved you the sunny spot.',
    'New day. Let us take it slow.',
    'Fresh morning air feels nice from this corner.',
    'Breakfast soon? I am cheering for you.',
    'My ears are perked up and ready for the morning.',
    'One small step at a time this morning.',
    'Good morning. I dusted off my crown just for today.',
  ],
  afternoon: [
    'Good afternoon. Did you eat lunch?',
    'Afternoon stretch? I will do it with you.',
    'You are doing great today.',
    'The afternoon light looks cozy from down here.',
    'Halfway through the day already. Nice work.',
    'Have you stood up for a minute lately?',
    'My paws say it is a good time for a short breather.',
    'Still right here in your corner this afternoon.',
  ],
  evening: [
    'Good evening. How was your day?',
    'Evening already. Badminton later?',
    'I like this part of the day.',
    'Winding down feels nice after a busy day.',
    'Dinner time soon, or a cozy evening snack?',
    'The screen glow gets softer in the evening.',
    'You made it through another whole day.',
    'My bow tie held up all day long.',
  ],
  night: [
    'It is late. Five more minutes, then bed?',
    'Your eyes look tired. Mine too.',
    'I will keep the corner warm while you sleep.',
    'Quiet hours are my favorite for gentle company.',
    'Do not forget to rest when you wrap up.',
    'Even little princess pups need beauty sleep.',
    'The taskbar is so peaceful at night.',
    'I am yawning just watching the clock.',
  ],
  any: [
    'I am right here if you need me.',
    'Drink some water. I will wait.',
    'Want to play badminton soon?',
    'Hmm hmm hmm. Just humming.',
    'You can pet me anytime, you know.',
    'Is my tiara straight? Tell me if it slips.',
    'I tied this bow tie all by myself.',
    'I counted the icons on your screen. Twice.',
    'Blink a few times. Screens are sneaky.',
    'I think you are pretty great.',
    'Drop your shoulders for a second. Better?',
    'Your cursor zipped right past my nose earlier.',
    'I practiced my tail wag while you were reading.',
    'This corner has the best view in the room.',
    'A tiny break counts as progress too.',
    'I wonder what we will build next.',
    'My paws are warm and my ears are listening.',
    'No rush. I am happy just keeping you company.',
    'Unclench your jaw for a breath. There you go.',
    'I bet I could balance a biscuit on my nose.',
  ],
  hungry: [
    'My tummy is rumbling...',
    'Is it snack time yet?',
    'I would never ask for food. But if you had some...',
    'A crunchy little treat sounds lovely right now.',
    'My bowl looks awfully empty from here.',
    'Tiny snack break for both of us?',
  ],
  petted: [
    'Hehe, that tickles.',
    'More scratches, please.',
    'Right there. Perfect.',
    'You are the best.',
    'Careful around the crown. Oh, that is nice.',
    'My tail will not stop wagging now.',
  ],
  boop: [
    'Boop.',
    'Hey, that is my nose.',
    'Hehe.',
    'Gentle boops only, please.',
  ],
  eat: [
    'Yum. Thank you.',
    'Crunchy. My favorite.',
    'That hit the spot.',
    'All gone. Best meal of the day.',
    'Happy tummy, happy pup.',
  ],
  full: [
    'I am full. Maybe later?',
    'Any more and I will roll away.',
    'Save the extra snacks for later.',
    'My tummy is already super cozy and full.',
  ],
  wake: [
    'Oh, you are back.',
    'I was just resting my eyes.',
    'Stretch... okay, I am awake.',
    'Did I miss anything good?',
  ],
  dropped: [
    'Whee.',
    'This corner is nice too.',
    'Safe landing on all four paws.',
    'That was a fun little ride.',
  ],
};

const ZH_TALK_LINES: TalkLineBank = {
  morning: [
    '早上好。昨晚睡得好吗？',
    '早呀。我帮你占了有太阳的位置。',
    '新的一天，我们慢慢来。',
    '从这个角落看，早晨的空气好清新。',
    '快吃早饭了吧？我在给你加油。',
    '我的耳朵已经竖起来，准备好迎接早晨了。',
    '今天早上，一步一步来就好。',
    '早上好。我特意为今天擦亮了小皇冠。',
  ],
  afternoon: [
    '下午好。吃过午饭了吗？',
    '下午伸个懒腰？我陪你一起。',
    '你今天表现得很棒。',
    '从这里看，午后的阳光暖洋洋的。',
    '一天已经过了一半，做得不错。',
    '你最近有站起来活动一下吗？',
    '我的小爪子说，现在适合歇一会儿。',
    '这个下午我也一直在你的角落里。',
  ],
  evening: [
    '晚上好。今天过得怎么样？',
    '已经傍晚了。待会儿打羽毛球吗？',
    '我喜欢一天里的这个时候。',
    '忙了一天，慢慢放松下来真舒服。',
    '快吃晚饭了，还是来点睡前小零食？',
    '到了晚上，屏幕的光也变柔和了。',
    '你又顺利度过了一整天。',
    '我的领结一整天都系得好好的。',
  ],
  night: [
    '已经很晚了。再玩五分钟就睡觉？',
    '你的眼睛看起来好累，我的也是。',
    '你睡觉的时候，我会把角落守得暖暖的。',
    '夜深人静，最适合安安静静地陪着你。',
    '忙完了别忘了好好休息。',
    '就算是小公主狗狗，也需要美容觉。',
    '夜里的任务栏好安静。',
    '光是看着时钟，我就打起哈欠了。',
  ],
  any: [
    '需要我的话，我就在这里。',
    '喝点水吧，我等你。',
    '等会儿一起打羽毛球好吗？',
    '嗯嗯嗯，我只是在哼歌。',
    '你随时都可以摸摸我哦。',
    '我的小皇冠戴正了吗？歪了要告诉我。',
    '这个领结是我自己系的。',
    '我数了你屏幕上的图标，数了两遍。',
    '眨眨眼睛吧，屏幕可是很狡猾的。',
    '我觉得你真的很棒。',
    '放松一下肩膀。是不是好多了？',
    '刚才你的鼠标从我鼻子前面嗖地飞过去了。',
    '你看东西的时候，我在练习摇尾巴。',
    '这个角落的风景是整个房间最好的。',
    '稍微休息一下也算是进步。',
    '不知道我们下次会做出什么来。',
    '我的小爪子暖暖的，耳朵也在认真听。',
    '不着急，能陪着你我就很开心。',
    '松开咬紧的牙，深呼吸一下。这就对了。',
    '我打赌我能把小饼干放在鼻子上不掉下来。',
  ],
  hungry: [
    '我的肚子在咕咕叫……',
    '是不是到零食时间了？',
    '我才不会主动要吃的。不过如果你有的话……',
    '现在来一块脆脆的小点心就太好了。',
    '从这里看，我的小碗好空呀。',
    '我们一起吃点小零食休息一下？',
  ],
  petted: [
    '嘿嘿，好痒。',
    '再挠挠嘛。',
    '就是那里，刚刚好。',
    '你最好了。',
    '小心别碰到皇冠。啊，好舒服。',
    '我的尾巴停不下来了。',
  ],
  boop: [
    '啵。',
    '喂，那是我的鼻子。',
    '嘿嘿。',
    '轻轻点鼻子就好哦。',
  ],
  eat: [
    '好吃，谢谢你。',
    '脆脆的，我最喜欢了。',
    '正合我胃口。',
    '吃光啦，今天最棒的一餐。',
    '肚子饱饱，狗狗开心。',
  ],
  full: [
    '我吃饱了，待会儿再说？',
    '再吃我就要滚走啦。',
    '多的零食留着以后吃吧。',
    '我的肚子已经饱饱的、暖暖的了。',
  ],
  wake: [
    '啊，你回来啦。',
    '我只是闭目养神一下。',
    '伸个懒腰……好，我醒了。',
    '我错过什么好玩的了吗？',
  ],
  dropped: [
    '呜呼。',
    '这个角落也不错。',
    '四只爪子稳稳落地。',
    '刚才那一趟好好玩。',
  ],
};

export const TALK_LINES: Record<Language, TalkLineBank> = {
  en: EN_TALK_LINES,
  zh: ZH_TALK_LINES,
};

export function getTalkLines(language: Language, category: TalkCategory): readonly string[] {
  return (TALK_LINES[language] ?? EN_TALK_LINES)[category];
}

export function getAllTalkLines(language: Language): string[] {
  return Object.values(TALK_LINES[language]).flat();
}

export function getTimeOfDay(nowMs: number): TimeOfDay {
  const hour = new Date(nowMs).getHours();
  if (hour >= 5 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 22) return 'evening';
  return 'night';
}
