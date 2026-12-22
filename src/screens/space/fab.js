import t from 't'
import { useSelector } from 'react-redux'
import { selectModeEnabled } from 'data/selectors/bookmarks/selectMode'

import { Fab } from 'co/button'

export default function SpaceFab({ navigation, spaceId }) {
    //per space: the global flag hid the FAB in spaces that were not selecting
    const selecting = useSelector(state=>selectModeEnabled(state, spaceId))

    const onFabTap = ()=>
        navigation.navigate('bookmark/add', { collectionId: spaceId||-1 })

    if (selecting)
        return null

    return (
        <Fab accessibilityLabel={t.s('addBookmark')} icon='add' onPress={onFabTap} />
    )
}