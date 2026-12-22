import Svg, { Path } from 'react-native-svg';

import { colors, size } from '../theme';

export type Tab = 'home' | 'create' | 'deals' | 'stats';

// 네 아이콘의 크기와 선 굵기를 맞춘다. 고른 탭은 body를 채우고 mark를 흰색으로 두며, body가 없으면 선을 굵게 한다
const SHAPES: Record<Tab, { body?: string; line?: string; mark?: string }> = {
  home: {
    body: 'M3.8 11.2c0-.8.35-1.5.95-2l5.6-4.75a2.55 2.55 0 0 1 3.3 0l5.6 4.75c.6.5.95 1.2.95 2v6.3a2.9 2.9 0 0 1-2.9 2.9H6.7a2.9 2.9 0 0 1-2.9-2.9z',
    mark: 'M9.4 15.9h5.2',
  },
  create: {
    body: 'M8.6 3.7h6.9a4.8 4.8 0 0 1 4.8 4.8v6.9a4.9 4.9 0 0 1-4.9 4.9H8.5a4.8 4.8 0 0 1-4.8-4.8V8.6a4.9 4.9 0 0 1 4.9-4.9z',
    mark: 'M12 8.4v7.2M8.4 12h7.2',
  },
  deals: {
    line: 'M8.4 7.6V6.3a2.6 2.6 0 0 1 2.6-2.6h2a2.6 2.6 0 0 1 2.6 2.6v1.3',
    body: 'M6.9 7.6h10.2a3.3 3.3 0 0 1 3.3 3.3V17a3.3 3.3 0 0 1-3.3 3.3H6.9A3.3 3.3 0 0 1 3.6 17v-6.1a3.3 3.3 0 0 1 3.3-3.3z',
    mark: 'M9.4 13.4h5.2',
  },
  stats: { line: 'M4 4.4v11.8a3.6 3.6 0 0 0 3.6 3.6H20M8.4 14l3.2-3.9 3 2.5 4.9-6' },
};

export default function TabIcon({ tab, selected }: { tab: Tab; selected: boolean }) {
  const { body, line, mark } = SHAPES[tab];
  const color = selected ? colors.text : colors.sub;
  const stroke = { strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;
  return (
    <Svg width={size.tabIcon} height={size.tabIcon} viewBox="0 0 24 24">
      {line && <Path {...stroke} strokeWidth={selected && !body ? 2.6 : 1.9} d={line} stroke={color} />}
      {body && <Path {...stroke} d={body} stroke={color} fill={selected ? color : 'none'} />}
      {mark && <Path {...stroke} d={mark} stroke={selected ? colors.bg : color} />}
    </Svg>
  );
}
