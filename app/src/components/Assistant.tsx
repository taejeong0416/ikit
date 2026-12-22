import { Image } from 'react-native';

import type { Mood } from '../data/dialogs';

const PICTURES: Record<Mood, number> = {
  smile: require('../../assets/assistant/smile.png'),
  write: require('../../assets/assistant/write.png'),
  think: require('../../assets/assistant/think.png'),
  idea: require('../../assets/assistant/idea.png'),
  happy: require('../../assets/assistant/happy.png'),
  worry: require('../../assets/assistant/worry.png'),
  sleep: require('../../assets/assistant/sleep.png'),
};

// face는 말풍선 옆에 붙이는 얼굴이다
export default function Assistant({ mood, small = false, face = false }: { mood: Mood; small?: boolean; face?: boolean }) {
  return (
    <Image
      source={PICTURES[mood]}
      style={face ? { width: 40, height: 34 } : small ? { width: 80, height: 68 } : { width: 112, height: 95 }}
      resizeMode="contain"
      fadeDuration={0}
      accessible={!face}
      accessibilityLabel={face ? undefined : '비서 캐릭터'}
    />
  );
}
