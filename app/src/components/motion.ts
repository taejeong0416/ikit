import { Children, Fragment, isValidElement, type ReactElement, type ReactNode } from 'react';

// 밀리초
export const RISE = { ms: 260, step: 45, shift: 18 } as const;
export const PRESS = { inMs: 90, outMs: 260, button: 0.95, card: 0.97 } as const;

// 긴 목록의 뒤쪽이 늦게 나오지 않게 간격이 쌓이는 횟수
const MAX_STEPS = 6;

export const riseDelay = (order: number) => Math.min(order, MAX_STEPS) * RISE.step;

type Piece = { key: string; node: ReactNode };

// Fragment를 풀어 덩어리를 한 줄로 편다
export const piecesOf = (children: ReactNode): Piece[] =>
  Children.toArray(children).flatMap((node, i) => {
    const key = isValidElement(node) ? String(node.key) : String(i);
    if (!isValidElement(node) || node.type !== Fragment) return [{ key, node }];
    const inside = (node as ReactElement<{ children?: ReactNode }>).props.children;
    return piecesOf(inside).map((piece) => ({ ...piece, key: key + piece.key }));
  });
