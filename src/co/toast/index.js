import { useEffect, useMemo, useRef } from 'react'
import { Animated, StyleSheet, Text } from 'react-native'

// Boond: success feedback that does not need a tap. Screens render it while
// `message` is set and clear it from onHide.
export default function Toast({ message, onHide, duration = 2800 }) {
	const opacity = useMemo(()=>new Animated.Value(0), [])
	const hide = useRef(onHide)

	//the callback is inline at the call site: keeping it in a ref stops every
	//parent render from restarting the countdown
	useEffect(()=>{ hide.current = onHide }, [onHide])

	useEffect(()=>{
		if (!message)
			return

		opacity.setValue(0)
		Animated.timing(opacity, { toValue: 1, duration: 160, useNativeDriver: true }).start()

		const timer = setTimeout(()=>{
			Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true })
				.start(({ finished })=>{
					//a cancelled animation belongs to an older message
					if (finished && typeof hide.current == 'function')
						hide.current()
				})
		}, duration)

		return ()=>clearTimeout(timer)
	}, [message, duration, opacity])

	if (!message)
		return null

	return (
		<Animated.View style={[styles.wrap, { opacity }]} pointerEvents='none' accessibilityLiveRegion='polite'>
			<Text style={styles.text}>{message}</Text>
		</Animated.View>
	)
}

const styles = StyleSheet.create({
	wrap: {
		position: 'absolute',
		left: 16,
		right: 16,
		bottom: 28,
		borderRadius: 12,
		paddingVertical: 12,
		paddingHorizontal: 16,
		backgroundColor: '#1f1f24'
	},
	text: { color: '#fff', fontSize: 14, lineHeight: 19, textAlign: 'center' }
})
