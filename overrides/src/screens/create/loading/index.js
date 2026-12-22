import t from 't'
import { Backdrop, Text } from './style'
import { ActivityIndicator } from 'co/native'

export default function CreateLoading({ status, children }) {
    const busy = status == 'loading' || status == 'saving'
    const label = {
        loading: 'loading',
        saving: 'boondSaving',
        existing: 'boondAlreadySaved',
        removed: 'boondAlreadyTrashed',
        loaded: 'boondSaved',
        partial: 'saveError'
    }[status]
    return (
        <Backdrop>
            {busy && <ActivityIndicator />}
            <Text accessibilityLiveRegion='polite'>{t.s(label || 'saveError')}</Text>
            {children}
        </Backdrop>
    )
}
