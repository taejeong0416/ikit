import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { File, Paths } from 'expo-file-system';
import {
  addNotificationResponseReceivedListener,
  AndroidImportance,
  cancelScheduledNotificationAsync,
  clearLastNotificationResponse,
  dismissNotificationAsync,
  getAllScheduledNotificationsAsync,
  getLastNotificationResponse,
  getPermissionsAsync,
  getPresentedNotificationsAsync,
  requestPermissionsAsync,
  SchedulableTriggerInputTypes,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
  type NotificationResponse,
} from 'expo-notifications';

import type { Dialog, useDialog } from '../components/Dialog';
import { noticeId, toSchedule, type Choice, type Notice, type NoticeOpen } from './notices';

const CHANNEL = 'deadlines';
// 앱을 보고 있을 때도 알림을 띄운다
setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});
// 협찬을 적던 창이 닫힌 뒤에 묻는다. 아이폰은 닫히는 Modal 위에 새 Modal을 띄우지 못한다
const ASK_MS = 600;

const choiceFile = () => new File(Paths.document, 'notices.txt');
const readChoice = (): Choice => (!choiceFile().exists ? null : choiceFile().textSync() === 'on' ? 'on' : 'off');
function writeChoice(on: boolean) {
  choiceFile().create({ overwrite: true });
  choiceFile().writeSync(on ? 'on' : 'off');
}

const openChannel = () => setNotificationChannelAsync(CHANNEL, { name: '마감과 입금', importance: AndroidImportance.HIGH });

let running = Promise.resolve();
let latest = 0;

// 휴대폰은 정한 때보다 이만큼 늦게 울리기도 한다
const LATE_MS = 60 * 60 * 1000;
const warn = (error: unknown) => console.warn('알림을 예약하지 못했다', error);

// 새 것을 먼저 넣고 남는 것만 지운다. 이름이 같으면 휴대폰이 바꿔 넣는다. 새로 부르면 앞의 것은 그만둔다
// alive는 아직 끝내지 않은 일이고, 여기에 없는 일의 알림은 알림창에서도 치운다
export function scheduleNotices(notices: Notice[], alive: string[] = []) {
  const mine = ++latest;
  const isAlive = (data: unknown) => {
    const keys = (data as { keys?: unknown } | null | undefined)?.keys;
    return Array.isArray(keys) ? keys.some((key) => alive.includes(key)) : null;
  };
  const run = async () => {
    if (mine !== latest) return;
    if (notices.length > 0) await openChannel();
    for (const { id, at, title, body, open, keys } of notices) {
      if (mine !== latest) return;
      await scheduleNotificationAsync({
        identifier: id,
        content: { title, body: body || null, data: { ...open, keys }, sound: true },
        trigger: { type: SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
      }).catch(warn);
    }
    const [now, late] = [noticeId(new Date()), noticeId(new Date(Date.now() - LATE_MS))];
    for (const { identifier, content } of await getAllScheduledNotificationsAsync()) {
      if (mine !== latest) return;
      // 때가 지났는데 아직 울리지 않은 것은 끝낸 일이 아니면 남긴다
      const coming = identifier > late && identifier <= now && isAlive(content.data);
      if (!coming && !notices.some(({ id }) => id === identifier)) await cancelScheduledNotificationAsync(identifier).catch(warn);
    }
    for (const { request } of await getPresentedNotificationsAsync()) {
      if (isAlive(request.content.data) === false) await dismissNotificationAsync(request.identifier).catch(warn);
    }
  };
  running = running.then(run).catch(warn);
  return running;
}

// 그냥 닫으면 고른 것을 적지 않아 다음에 저장할 때 다시 묻는다
export const askNotices = (answer: (on: boolean) => void): Dialog => ({
  title: '마감 전에 알려 줄까요?',
  body: '답장과 초안 마감, 올릴 날, 방문하는 날, 입금이 늦어질 때 알려요. 마이페이지에서 언제든지 끌 수 있어요.',
  close: '괜찮아요',
  onNo: () => answer(false),
  action: { label: '알려 주세요', onPress: () => answer(true) },
});

// 앱을 켤 때는 같은 누름이 두 길로 올 수 있어 마지막으로 연 것을 적어 둔다
let opened = '';

export function useNotices(notices: Notice[], alive: string[], onOpen: (to: NoticeOpen) => void, dialog: ReturnType<typeof useDialog>) {
  const [choice, setChoice] = useState(readChoice);
  // 휴대폰의 알림 권한. 읽기 전에는 null이다
  const [system, setSystem] = useState<{ granted: boolean; denied: boolean } | null>(null);
  const asking = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openRef = useRef(onOpen);
  openRef.current = onOpen;

  const take = async (reading: ReturnType<typeof getPermissionsAsync>) => {
    const { granted, status } = await reading;
    setSystem({ granted, denied: status === 'denied' });
  };

  // 앱으로 돌아올 때마다 새로 그려서, 그사이 지난 알림과 바뀐 시간대도 맞춘다
  useEffect(() => {
    take(getPermissionsAsync());
    const subscription = AppState.addEventListener('change', (state) => state === 'active' && take(getPermissionsAsync()));
    return () => {
      subscription.remove();
      if (asking.current) clearTimeout(asking.current);
    };
  }, []);

  const on = choice === 'on' && system?.granted === true;
  const planned = toSchedule(notices, choice, on);
  const kept = on ? alive : [];
  const ready = system !== null;
  useEffect(() => {
    if (ready) scheduleNotices(planned, kept);
  }, [ready, JSON.stringify([planned, kept])]);

  useEffect(() => {
    const open = (response: NotificationResponse | null) => {
      if (!response) return;
      clearLastNotificationResponse();
      const { date, request } = response.notification;
      const key = `${request.identifier} ${date}`;
      if (key === opened) return;
      opened = key;
      openRef.current(request.content.data as NoticeOpen);
    };
    open(getLastNotificationResponse());
    const subscription = addNotificationResponseReceivedListener(open);
    return () => subscription.remove();
  }, []);

  const choose = (on: boolean) => {
    writeChoice(on);
    setChoice(on ? 'on' : 'off');
  };
  const turn = async (on: boolean) => {
    if (on) {
      // 안드로이드 13부터는 채널이 있어야 권한 창이 나온다
      await openChannel();
      await take(requestPermissionsAsync());
    }
    choose(on);
  };

  return {
    on,
    // 켜 두었는데 휴대폰 설정에서 막혔는지
    blocked: choice === 'on' && system?.denied === true,
    turn,
    // 알릴 것을 저장했을 때 아직 답하지 않았으면 묻는다
    offer: () => {
      if (choice !== null) return;
      if (asking.current) clearTimeout(asking.current);
      asking.current = setTimeout(() => dialog(askNotices((on) => (on ? turn(true) : choose(false)))), ASK_MS);
    },
  };
}

export type Notices = ReturnType<typeof useNotices>;
