import { useRef, useState } from 'react'
import t from 't'
import PropTypes from 'prop-types'
import { Alert } from 'react-native'
import { useDispatch } from 'react-redux'
import { appendTagsSelected } from 'data/actions/bookmarks'

import TagPicker from 'co/tags/picker'
import Header from 'co/navigation/header'

function BookmarksTagSelected({ route: { params={} }, navigation }) {
	const dispatch = useDispatch()
	const picker = useRef(null)
	const [selected, setSelected] = useState([])
	const [saving, setSaving] = useState(false)
	const count = selected.length

	const onSubmit = ()=>{
		if (saving)
			return

		//a tag typed into the field but not added yet would be dropped
		const pending = picker.current?.pending?.() || ''
		const tags = pending ?
			[...new Set([...selected, ...pending.split(',').map(tag=>tag.trim()).filter(Boolean)])] :
			selected

		if (!tags.length)
			return

		setSaving(true)
		dispatch(appendTagsSelected(
			params.spaceId,
			tags,
			()=>navigation.goBack(),
			error=>{
				setSaving(false)
				Alert.alert(t.s('error'), error?.message || t.s('server'))
			}
		))
	}

	return (
		<>
			<Header.Buttons a>
				<Header.Cancel onPress={navigation.goBack} />
			</Header.Buttons>

			<Header.Buttons count={count}>
				<Header.Button 
					title={t.s('add')}
					bold
					disabled={!count || saving}
					onPress={onSubmit} />
			</Header.Buttons>

			<TagPicker
				ref={picker}
				selected={selected}
				onChange={setSelected}
				onSubmit={onSubmit} />
		</>
	)
}

BookmarksTagSelected.propTypes = {
	route:  PropTypes.shape({
		params: PropTypes.shape({
			spaceId: PropTypes.number
		})
	})
}

BookmarksTagSelected.options = {
	title: t.s('tags')
}

export default BookmarksTagSelected