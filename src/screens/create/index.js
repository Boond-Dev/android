import { useEffect, useRef } from 'react'
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useDispatch } from 'react-redux'
import { oneRemove } from 'data/actions/bookmarks'
import PropTypes from 'prop-types'
import PreventClose from 'co/navigation/preventClose'
import t from 't'

import useSave from './types'
import Loading from './loading'

function Create({ type, values, transparent, navigation, cancel, feedback=false }) {
    const dispatch = useDispatch()
    const [status, items, error] = useSave(type, values)

    //what to do on saved
    const closing = useRef(false)
    const closeTimer = useRef(null)
    const savedItem = (status == 'new' || status == 'loaded') ? (items || [])[0] : null

    //react to status change
    useEffect(()=>{
        switch(status) {
            case 'error':
            case 'errorSaving':
                Alert.alert(t.s('error'), error?.message)
                navigation.goBack()
            break

            case 'new':
            case 'loaded':
            case 'removed': {
                if (closing.current) return
                closing.current = true
                //the share sheet keeps the confirmation on screen long enough to undo
                closeTimer.current = setTimeout(navigation.goBack, feedback ? 6000 : 1500)
            }
            break
        }
    }, [status, error, navigation, feedback])

    //cancel
    useEffect(()=>{
        if (cancel)
            navigation.goBack()
    }, [cancel, navigation])

    //a back press inside the confirmation window must not also pop the next screen
    useEffect(()=>()=>{
        if (closeTimer.current)
            clearTimeout(closeTimer.current)
    }, [])

    return (
        <>
            {!!((status == 'loading' || status == 'saving') && !cancel) && <PreventClose />}
            <Loading
                status={status}
                transparent={transparent}
                navigation={navigation} />

            {feedback && savedItem && !!savedItem._id ? (
                <View style={styles.feedback} accessibilityLiveRegion='polite'>
                    <Text style={styles.feedbackText} numberOfLines={1}>{t.s('boondSaved')}</Text>
                    <TouchableOpacity
                        accessibilityRole='button'
                        accessibilityLabel={t.s('boondUndo')}
                        onPress={()=>dispatch(oneRemove(savedItem._id, ()=>navigation.goBack()))}>
                        <Text style={styles.feedbackAction}>{t.s('boondUndo')}</Text>
                    </TouchableOpacity>
                </View>
            ) : null}
        </>
    )
}

Create.propTypes = {
    type:       PropTypes.oneOf(['url', 'file']),
    values:     PropTypes.arrayOf(
        PropTypes.shape({
            link:           PropTypes.string,
            file:           PropTypes.shape({
                name:           PropTypes.string.isRequired,
                uri:            PropTypes.string.isRequired,
                type:           PropTypes.string.isRequired,
            }),

            collectionId:   PropTypes.number,
            //+any other item params
        }),
    ).isRequired
}

const styles = StyleSheet.create({
    feedback: {
        position: 'absolute',
        left: 16,
        right: 16,
        bottom: 28,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 12,
        paddingHorizontal: 16,
        borderRadius: 12,
        backgroundColor: '#1f1f24'
    },
    feedbackText: { color: '#fff', fontSize: 14, flex: 1 },
    feedbackAction: { color: '#7cc4ff', fontSize: 14, fontWeight: '700' }
})

function CreateScreen({ route: {params={}}, ...etc }) {
    return <Create {...etc} {...params} />
}

CreateScreen.options = {
    presentation: 'transparentModal',
    animation: 'fade',
    headerShown: false
}

export default CreateScreen