import type { TalkCategory, TimeOfDay } from './types.js';

export const TALK_LINES: Record<TalkCategory, readonly string[]> = {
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

export function getAllTalkLines(): string[] {
  return Object.values(TALK_LINES).flat();
}

export function getTimeOfDay(nowMs: number): TimeOfDay {
  const hour = new Date(nowMs).getHours();
  if (hour >= 5 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 22) return 'evening';
  return 'night';
}
