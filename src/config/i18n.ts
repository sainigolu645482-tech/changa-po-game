import { LanguageCode } from '../config/gameConfig';

export interface UILocaleStrings {
  title: string;
  subtitle: string;
  openBtn: string;
  rollBtn: string;
  rolling: string;
  selectToken: string;
  moving: string;
  noMove: string;
  yourTurn: string;
  bonusCut: string;
  bonusGoal: string;
  bonusRoll: (val: number) => string;
  winsTitle: (playerName: string) => string;
  winsSubtitle: string;
  playAgain: string;
  newGame: string;
  pausedTitle: string;
  resume: string;
  restartGame: string;
  soundEffects: string;
  bgMusic: string;
  volume: string;
  playerCountLabel: string;
  playerCountOption: (count: 2 | 3 | 4) => string;
  playerNamesLabel: string;
  sideLabels: readonly [string, string, string, string];
  rules: readonly string[];
}

export const LOCALE_STRINGS: Record<LanguageCode, UILocaleStrings> = {
  en: {
    title: 'CHANGA PO 3D',
    subtitle: '5×5 Desi Board Game (1, 2, 3, 5, 9)',
    openBtn: 'PLAY',
    rollBtn: 'ROLL',
    rolling: 'Rolling…',
    selectToken: 'Tap Token',
    moving: 'Moving…',
    noMove: 'No Move',
    yourTurn: 'Your Turn',
    bonusCut: 'Cut! +1 Roll',
    bonusGoal: 'Goal! +1 Roll',
    bonusRoll: (val: number) => `${val}! +1 Roll`,
    winsTitle: (playerName: string) => `${playerName} Wins!`,
    winsSubtitle: 'All 4 tokens reached the Golden Winner X!',
    playAgain: 'New Game',
    newGame: 'New Game',
    pausedTitle: 'Game Paused',
    resume: 'Resume',
    restartGame: 'Restart Match',
    soundEffects: 'Sound Effects',
    bgMusic: 'Background Music',
    volume: 'Volume',
    playerCountLabel: 'Select Players',
    playerCountOption: (count: 2 | 3 | 4) => `${count} Players`,
    playerNamesLabel: 'Player Names (Optional)',
    sideLabels: ['Left · Red', 'Top · Green', 'Right · Yellow', 'Bottom · Blue'],
    rules: [
      'Play with 2, 3, or 4 players. Each starts inside their colored X Home.',
      'Dice values are 1, 2, 3, 5, and 9 (no 4 or 6): Roll 1 or 5 to exit X Home.',
      'Rolling 5 or 9, capturing an opponent, or finishing a token grants a Bonus Roll. 1, 2, 3 give no extra turn.',
      '8 Safe Zones (4 outer X + 4 inner ◎). Exact roll enters Center Trophy X; overshooting loops clockwise inside.',
    ],
  },
  hi: {
    title: 'चंगा पो 3D',
    subtitle: '5×5 देसी बोर्ड गेम (पासा: 1, 2, 3, 5, 9)',
    openBtn: 'खेलें',
    rollBtn: 'चलें',
    rolling: 'पासा…',
    selectToken: 'गोटी चुनें',
    moving: 'चाल…',
    noMove: 'कोई चाल नहीं',
    yourTurn: 'आपकी बारी',
    bonusCut: 'काटा! +1 चाल',
    bonusGoal: 'जीत घर! +1 चाल',
    bonusRoll: (val: number) => `${val}! +1 चाल`,
    winsTitle: (playerName: string) => `${playerName} जीत गए!`,
    winsSubtitle: 'सभी 4 गोटियाँ गोल्डन Winner X घर में पहुँच गईं।',
    playAgain: 'नया खेल',
    newGame: 'नया खेल',
    pausedTitle: 'खेल रुका है',
    resume: 'जारी रखें',
    restartGame: 'फिर से शुरू करें',
    soundEffects: 'ध्वनि प्रभाव (SFX)',
    bgMusic: 'पार्श्व संगीत (Music)',
    volume: 'आवाज़ (Volume)',
    playerCountLabel: 'खिलाड़ी चुनें',
    playerCountOption: (count: 2 | 3 | 4) => `${count} खिलाड़ी`,
    playerNamesLabel: 'खिलाड़ियों के नाम (वैकल्पिक)',
    sideLabels: ['बाएं · लाल', 'ऊपर · हरा', 'दाएं · पीला', 'नीचे · नीला'],
    rules: [
      '2, 3 या 4 खिलाड़ियों के साथ खेलें। हर खिलाड़ी अपने X घर में शुरू करता है।',
      'पासे के अंक 1, 2, 3, 5 और 9 हैं: X घर से गोटी खोलने के लिए 1 या 5 लाएँ (6 नहीं होता)।',
      '5 या 9 आने, गोटी काटने या पक्की होने पर बोनस चाल मिलती है। 1, 2, 3 पर बारी बदल जाती है।',
      '8 सेफ ज़ोन (4 बाहरी X + 4 अंदरूनी ◎)। ओवरशूट होने पर गोटी अंदर के घेरे में चक्कर लगाकर वापस आती है।',
    ],
  },
};
