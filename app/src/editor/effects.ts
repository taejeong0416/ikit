// scripts/make-sounds.py로 합성한 효과음
export const EFFECTS = [
  { key: 'pop', label: '톡', asset: require('../../assets/sounds/pop.m4a') },
  { key: 'click', label: '딸깍', asset: require('../../assets/sounds/click.m4a') },
  { key: 'whoosh', label: '휙', asset: require('../../assets/sounds/whoosh.m4a') },
  { key: 'swish', label: '슥', asset: require('../../assets/sounds/swish.m4a') },
  { key: 'ding', label: '땡', asset: require('../../assets/sounds/ding.m4a') },
  { key: 'dingdong', label: '딩동', asset: require('../../assets/sounds/dingdong.m4a') },
  { key: 'sparkle', label: '반짝', asset: require('../../assets/sounds/sparkle.m4a') },
  { key: 'correct', label: '정답', asset: require('../../assets/sounds/correct.m4a') },
  { key: 'wrong', label: '오답', asset: require('../../assets/sounds/wrong.m4a') },
  { key: 'boom', label: '쿵', asset: require('../../assets/sounds/boom.m4a') },
  { key: 'dudung', label: '두둥', asset: require('../../assets/sounds/dudung.m4a') },
  { key: 'shutter', label: '찰칵', asset: require('../../assets/sounds/shutter.m4a') },
  { key: 'typing', label: '타자', asset: require('../../assets/sounds/typing.m4a') },
  { key: 'countdown', label: '3초 세기', asset: require('../../assets/sounds/countdown.m4a') },
  { key: 'riser', label: '점점 커지기', asset: require('../../assets/sounds/riser.m4a') },
] as const;
export type Effect = (typeof EFFECTS)[number];
