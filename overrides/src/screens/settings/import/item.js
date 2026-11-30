import t from 't'

import Goto from 'co/goto'

export default function ImportItem({ last, navigation }) {
    return (
        <Goto
            last={last}
            label={t.s('import')}
            icon='upload-cloud'
            color='purple'
            onPress={()=>navigation.navigate('settings/import')} />
    )
}
