import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ink, mutedInk, useUnits } from '../theme';
import { formatBalance, type Operation, useWorkspace } from '../workspace';

export function BalanceDialog({ operation, onClose }: { operation: Operation; onClose: () => void }) {
  const u = useUnits();
  const { balance, updateBalance } = useWorkspace();
  const [input, setInput] = useState('');
  const [error, setError] = useState('');

  function submit() {
    const normalized = input.trim().replace(',', '.');
    const cents = Math.round(Number(normalized) * 100);
    if (!/^\d+(?:\.\d{1,2})?$/.test(normalized) || cents <= 0 || !Number.isSafeInteger(cents)) {
      setError('Enter a positive amount with up to two decimal places.');
      return;
    }
    if (operation === 'Send' && cents > balance) {
      setError('The amount exceeds your available balance.');
      return;
    }
    if (operation === 'Top Up' && !Number.isSafeInteger(balance + cents)) {
      setError('Enter a smaller amount.');
      return;
    }
    updateBalance(operation === 'Send' ? -cents : cents);
    onClose();
  }

  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'web' ? undefined : 'padding'}
        style={styles.overlay}
      >
        <ScrollView
          style={styles.viewport}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <Pressable accessibilityRole="button" accessibilityLabel="Close dialog" onPress={onClose} style={StyleSheet.absoluteFill} />
          <View accessibilityViewIsModal style={[styles.dialog, { borderRadius: u(16), padding: u(16), gap: u(10) }]}>
            <Text accessibilityRole="header" style={[styles.title, { fontSize: u(18) }]}>{operation}</Text>
            <Text style={[styles.secondary, { fontSize: u(11) }]}>
              Available {formatBalance.format(balance / 100)}
            </Text>
            <TextInput
              accessibilityLabel="Amount"
              autoFocus
              inputMode="decimal"
              maxLength={16}
              value={input}
              placeholder="0.00"
              placeholderTextColor={mutedInk}
              onChangeText={(value) => {
                setInput(value);
                setError('');
              }}
              onSubmitEditing={submit}
              style={[styles.input, { fontSize: u(16), padding: u(9) }]}
            />
            {error ? <Text accessibilityRole="alert" style={{ color: '#ffb0b5' }}>{error}</Text> : null}
            <View style={[styles.buttons, { gap: u(8) }]}>
              <Pressable accessibilityRole="button" onPress={onClose} style={styles.button}>
                <Text style={styles.title}>Cancel</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={submit} style={[styles.button, styles.primary]}>
                <Text style={styles.title}>{operation}</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: '#05071bbd' },
  viewport: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 16 },
  dialog: { width: '90%', maxWidth: 360, backgroundColor: '#262346', borderWidth: 1, borderColor: '#8570b983' },
  title: { color: ink, fontWeight: '600' },
  secondary: { color: mutedInk },
  input: { backgroundColor: '#171730', borderRadius: 9, color: ink, borderWidth: 1, borderColor: '#b6a5dc57' },
  buttons: { flexDirection: 'row' },
  button: { flex: 1, backgroundColor: '#494166', borderRadius: 9, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  primary: { backgroundColor: '#7359aa' },
});
