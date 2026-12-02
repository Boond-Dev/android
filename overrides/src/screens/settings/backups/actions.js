import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTheme } from 'styled-components/native'

// Boond: bottom action list. Android's Alert.alert shows at most three buttons, so a
// backup with several formats plus "Upload to S3" / "Delete remote copy" silently
// lost options. This list has no such limit.
//
//   actions: [{ text, onPress, destructive }]
export default function ActionList({ visible, title, message, actions = [], cancelLabel = 'Cancel', onClose }) {
	const theme = useTheme()
	const insets = useSafeAreaInsets()

	const run = action=>{
		onClose()
		action.onPress && action.onPress()
	}

	return (
		<Modal visible={visible} transparent animationType='fade' statusBarTranslucent onRequestClose={onClose}>
			<Pressable style={styles.backdrop} onPress={onClose}>
				<Pressable
					style={[styles.sheet, { backgroundColor: theme.background.alternative, paddingBottom: insets.bottom + 8 }]}
					onPress={()=>{}}>
					{title ? <Text style={[styles.title, { color: theme.text.regular }]}>{title}</Text> : null}
					{message ? <Text style={[styles.message, { color: theme.text.secondary }]}>{message}</Text> : null}

					<ScrollView bounces={false} style={styles.list}>
						{actions.map((action, i)=>(
							<Pressable
								key={i}
								android_ripple={{ color: theme.color.border }}
								onPress={()=>run(action)}
								style={styles.row}>
								<Text style={[styles.rowText, { color: action.destructive ? theme.color.danger : theme.text.regular }]}>
									{action.text}
								</Text>
							</Pressable>
						))}
					</ScrollView>

					<Pressable android_ripple={{ color: theme.color.border }} onPress={onClose} style={[styles.row, styles.cancel, { borderColor: theme.color.border }]}>
						<Text style={[styles.rowText, { color: theme.color.accent, fontWeight: '600' }]}>{cancelLabel}</Text>
					</Pressable>
				</Pressable>
			</Pressable>
		</Modal>
	)
}

const styles = StyleSheet.create({
	backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' },
	sheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: 16, maxHeight: '80%' },
	title: { fontSize: 17, fontWeight: '600', textAlign: 'center', paddingHorizontal: 20 },
	message: { fontSize: 13, textAlign: 'center', marginTop: 6, paddingHorizontal: 20 },
	list: { marginTop: 8, flexGrow: 0 },
	row: { paddingVertical: 15, paddingHorizontal: 24 },
	rowText: { fontSize: 17, textAlign: 'center' },
	cancel: { borderTopWidth: StyleSheet.hairlineWidth }
})
