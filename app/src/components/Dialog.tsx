import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { colors, hand, space } from '../theme';
import Button from './Button';
import { Body, kit } from './kit';

type Act = { label: string; onPress: () => void };
export type Dialog = {
  title: string;
  body?: string;
  // 닫기만 하는 버튼의 이름
  close?: string;
  // 그 버튼을 눌러 답했을 때 부른다. 바깥을 누르거나 뒤로 가서 닫으면 부르지 않는다
  onNo?: () => void;
  // 닫기 대신 다른 일을 하는 버튼
  other?: Act;
  action?: Act;
};

// 적던 것이 있을 때 취소하면 묻는 말
export const discardDialog = (onDiscard: () => void): Dialog => ({
  title: '적던 것을 버릴까요?',
  body: '버리면 방금 적은 내용이 사라져요.',
  close: '계속 적기',
  action: { label: '버리기', onPress: onDiscard },
});

const DialogContext = createContext<(dialog: Dialog) => void>(() => {});
// 떠 있는 물음과, 열려 있는 적는 창의 수를 바꾸는 함수
type Host = { dialog: Dialog | null; close: () => void; enter: (step: 1 | -1) => void };
const HostContext = createContext<Host>({ dialog: null, close: () => {}, enter: () => {} });

export const useDialog = () => useContext(DialogContext);

// 적는 창(Modal)이 떠 있으면 물음을 그 창이 대신 그린다
export function useHostedDialog() {
  const { dialog, close, enter } = useContext(HostContext);
  useEffect(() => {
    enter(1);
    return () => enter(-1);
  }, [enter]);
  return { dialog, close };
}

// 아이폰에서는 Modal 위에 다른 Modal을 띄울 수 없어, Modal 안에서 물을 때는 이것을 바로 그린다
export function DialogView({ dialog, onClose }: { dialog: Dialog; onClose: () => void }) {
  const after = (act?: Pick<Act, 'onPress'>) => () => {
    onClose();
    act?.onPress();
  };
  return (
    <View style={styles.root}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="창 닫기" />
      <View style={styles.card} accessibilityViewIsModal accessibilityRole="alert">
        <Body style={kit.title}>{dialog.title}</Body>
        {dialog.body && <Body style={kit.sub}>{dialog.body}</Body>}
        <View style={[styles.buttons, dialog.other && styles.stacked]}>
          <View style={!dialog.other && styles.fill}>
            <Button
              label={dialog.other?.label ?? dialog.close ?? (dialog.action ? '취소' : '확인')}
              kind={dialog.action ? 'secondary' : 'primary'}
              onPress={after(dialog.other ?? (dialog.onNo && { onPress: dialog.onNo }))}
            />
          </View>
          {dialog.action && (
            <View style={!dialog.other && styles.fill}>
              <Button label={dialog.action.label} onPress={after(dialog.action)} />
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

// 안드로이드 기본 창 대신 앱의 모양으로 묻거나 알린다
export function DialogProvider({ children }: { children: ReactNode }) {
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const show = useCallback((next: Dialog) => setDialog(next), []);
  const close = useCallback(() => setDialog(null), []);
  const [hosts, setHosts] = useState(0);
  const enter = useCallback((step: 1 | -1) => setHosts((now) => now + step), []);
  const host = useMemo(() => ({ dialog, close, enter }), [dialog, close, enter]);
  return (
    <DialogContext.Provider value={show}>
      <HostContext.Provider value={host}>{children}</HostContext.Provider>
      {dialog && hosts === 0 && (
        <Modal transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
          <DialogView dialog={dialog} onClose={close} />
        </Modal>
      )}
    </DialogContext.Provider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  root: { flex: 1, justifyContent: 'center', padding: space.xl, backgroundColor: colors.overlay },
  card: { gap: space.sm, padding: space.xl, ...hand.card, backgroundColor: colors.bg },
  buttons: { flexDirection: 'row', gap: space.sm, marginTop: space.lg },
  // 이름이 긴 두 버튼은 위아래로 놓고, 권하는 일을 위에 둔다
  stacked: { flexDirection: 'column-reverse' },
});
