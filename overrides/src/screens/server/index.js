import { useCallback, useState } from 'react'
import { Image, Text, TextInput, TouchableOpacity, View, StyleSheet, ActivityIndicator } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { normalizeServerUrl } from 'local/server'

export default function ServerSetup({ onDone, initial = '', title = 'Welcome to Boond', subtitle = 'Connect to your self-hosted Boond server.', submitLabel = 'Continue' }) {
	const insets = useSafeAreaInsets()
	const [value, setValue] = useState(initial)
	const [error, setError] = useState('')
	const [loading, setLoading] = useState(false)

	const onContinue = useCallback(()=>{
		try {
			const url = normalizeServerUrl(value)
			setLoading(true)
			setError('')
			onDone(url)
		} catch (e) {
			setError(e.message || 'Invalid server URL')
		}
	}, [value, onDone])

	return (
		<View style={[styles.wrap, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 }]}>
			<View style={styles.hero}>
				<Image source={require('screens/auth/home/assets/logoBig.png')} style={styles.logo} resizeMode='contain' />
				<Text style={styles.title}>{title}</Text>
				<Text style={styles.subtitle}>{subtitle}</Text>
			</View>

			<View style={styles.form}>
				<Text style={styles.label}>Server URL</Text>
				<TextInput
					value={value}
					onChangeText={setValue}
					onSubmitEditing={onContinue}
					autoCapitalize='none'
					autoCorrect={false}
					keyboardType='url'
					placeholder='https://boond.example.com'
					placeholderTextColor='#777'
					style={styles.input}
					returnKeyType='go'
				/>
				{error ? <Text style={styles.error}>{error}</Text> : null}
				<TouchableOpacity style={styles.button} onPress={onContinue} disabled={loading} activeOpacity={0.85}>
					{loading ? <ActivityIndicator color='#fff' /> : <Text style={styles.buttonText}>{submitLabel}</Text>}
				</TouchableOpacity>
				<Text style={styles.hint}>Your server URL is stored only on this device.</Text>
			</View>
		</View>
	)
}

const styles = StyleSheet.create({
	wrap:{flex:1,backgroundColor:'#151515',paddingHorizontal:24,justifyContent:'center'},
	hero:{alignItems:'center',marginBottom:34},
	logo:{width:110,height:110,marginBottom:18},
	title:{color:'#f1f1f1',fontSize:26,fontWeight:'700'},
	subtitle:{color:'#9a9a9a',fontSize:15,marginTop:8,textAlign:'center'},
	form:{width:'100%',maxWidth:420,alignSelf:'center'},
	label:{color:'#bdbdbd',fontSize:12,textTransform:'uppercase',letterSpacing:0.7,marginBottom:7,fontWeight:'600'},
	input:{backgroundColor:'#242424',borderWidth:1,borderColor:'#3a3a3a',borderRadius:10,color:'#f1f1f1',paddingHorizontal:14,paddingVertical:13,fontSize:16},
	error:{color:'#ff9b95',marginTop:9,fontSize:13},
	button:{backgroundColor:'#0087ea',borderRadius:10,paddingVertical:14,alignItems:'center',marginTop:16},
	buttonText:{color:'#fff',fontWeight:'700',fontSize:16},
	hint:{color:'#777',fontSize:12,textAlign:'center',marginTop:14}
})
