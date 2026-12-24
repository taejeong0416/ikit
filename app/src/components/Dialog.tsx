import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { colors, hand, space } from '../theme';
import Button from './Button';
import { Body, kit } from './kit';

type Act = { label: string; onPress: () => void };
type Dialog = {
  title: string;
  body?: string;
  // 닫기만 하는 버튼의 이름
  close?: string;
  // 닫기 대신 다른 일을 하는 버튼
  other?: Act;
  action?: Act;
};

const DialogContext = createContext<(dialog: Dialog) => void>(() => {});

export const useDialog = () => useContext(DialogContext);

// 아이폰에서는 Modal 위에 다른 Modal을 띄울 수 없어, Modal 안에서 물을 때는 이것을 바로 그린다
export function DialogView({ dialog, onClose }: { dialog: Dialog; onClose: () => void }) {
  const after = ({ onPress }: Act) => () => {
    onClose();
    onPress();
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
              onPress={dialog.other ? after(dialog.other) : onClose}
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
  const close = () => setDialog(null);
  return (
    <DialogContext.Provider value={show}>
      {children}
      {dialog && (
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
