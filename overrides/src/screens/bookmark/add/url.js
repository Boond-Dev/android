import t from 't'
import { useState, useEffect, useRef } from 'react'
import { Clipboard } from 'react-native'
import { InputURL } from 'co/form'
import Button, { Buttons } from 'co/button'
import { Form } from 'co/form'

const validateURL = (link='')=>/\D+:\/\//.test(link)

export default function BookmarkAddURL({ navigation, collectionId }) {
	const [link, setLink] = useState('')
	const [selection, setSelection] = useState(undefined)
	const typed = useRef(false)
	const mounted = useRef(true)

	useEffect(()=>{
		mounted.current = true

		Clipboard.getString()
			.then(clip=>{
				//only prefill while the field is untouched, and never after unmount
				if (!mounted.current || typed.current || !validateURL(clip))
					return

				setLink(clip)
				setSelection(clip.length ? { start: 0, end: clip.length } : undefined)
			})
			.catch(()=>{})

		return ()=>{ mounted.current = false }
	}, [])

	const onChangeLink = (link)=>{
		typed.current = true
		setLink(link)
		setSelection(undefined)
	}

	const onSubmitLink = ()=>{
		let url = link.trim()

		if (!validateURL(url))
			url = 'http://'+url

		navigation.replace('create', {
			type: 'url',
			values: [{ link: url, collectionId }],
		})
	}

	const disabled = !link.trim()

	return (
		<>
			<Form>
				<InputURL
					autoFocus
					last
					returnKeyType='send'
					selection={selection}
					placeholder={t.s('enterUrl')}
					value={link}
					onChangeText={onChangeLink}
					onSubmitEditing={onSubmitLink} />
			</Form>

			<Buttons vertical>
				<Button 
					background='color.accent'
					disabled={disabled}
					title={t.s('addBookmark')}
					bold
					onPress={onSubmitLink} />
			</Buttons>
		</>
	)
}