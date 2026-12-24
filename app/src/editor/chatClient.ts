import { askRelay } from '../data/relay';
import { parseAnswer, type chatInput } from './chatEdit';

export type Turn = { me: string; reply: string };
type Input = ReturnType<typeof chatInput> & { request: string; history: Turn[] };

export const askChat = (input: Input) => askRelay('chat', input, parseAnswer);
