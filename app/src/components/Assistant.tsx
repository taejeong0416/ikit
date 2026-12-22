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

export default function Assistant({ mood, small = false }: { mood: Mood; small?: boolean }) {
  return (
    <Image
      source={PICTURES[mood]}
      style={small ? { width: 80, height: 68 } : { width: 112, height: 95 }}
      resizeMode="contain"
      fadeDuration={0}
      accessibilityLabel="비서 캐릭터"
    />
  );
}
