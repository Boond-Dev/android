import t from 't'
import PropTypes from 'prop-types'
import { useState, useEffect, useEffectEvent, useRef } from 'react'
import { useDispatch } from 'react-redux'
import { oneRename, oneRemove } from 'data/actions/tags'

import Form from './form'

function EditTagScreen({ route: { params }, navigation }) {
	const dispatch = useDispatch()

	const [tagName, setTagName] = useState(params.tagName)
	const removed = useRef(false)
	const name = useRef(params.tagName)

	useEffect(()=>{ name.current = tagName }, [tagName])

	//rename on unmount, but only a real change and never after a removal: a PUT
	//racing the DELETE could bring the tag back
	const save = useEffectEvent(()=>{
		const next = (name.current || '').trim()

		if (removed.current || !next || next == params.tagName)
			return

		dispatch(oneRename(params.tagName, next))
	})

	useEffect(()=>()=>save(), [])

	const onClose = ()=>
		navigation.goBack()

	const onRemove = ()=>{
		removed.current = true
		dispatch(oneRemove(params.tagName, onClose))
	}

	const onChange = ({ tagName })=>
		setTagName(tagName)

	return (
		<Form
			tagName={tagName}
			onSave={onClose}
			onChange={onChange}
			onRemove={onRemove} />
	)
}

EditTagScreen.propTypes = {
	route:  PropTypes.shape({
		params: PropTypes.shape({
			tagName: PropTypes.string
		})
	})
}

EditTagScreen.options = {
	title: t.s('edit') + ' ' + t.s('tag').toLowerCase()
}

export default EditTagScreen