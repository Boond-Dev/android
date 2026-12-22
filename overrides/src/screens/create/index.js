import { useEffect, useRef, useState } from 'react'
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useDispatch } from 'react-redux'
import { oneRemove } from 'data/actions/bookmarks'
import { getSessionId } from 'data/modules/session'
import PropTypes from 'prop-types'
import PreventClose from 'co/navigation/preventClose'
import t from 't'

import useSave from './types'
import Loading from './loading'

function Create({ type, values, navigation, cancel, feedback=false }) {
    const dispatch = useDispatch()
    const [status, items, error, partial] = useSave(type, values)
    const [undoing, setUndoing] = useState(false)
    const [session] = useState(getSessionId)
    const undoStarted = useRef(false)
    const active = useRef(true)

    //what to do on saved
    const closing = useRef(false)
    const closeTimer = useRef(null)
    const undoLabel = items.length > 1
        ? t.s('boondUndoCount').replace('{count}', items.length)
        : t.s('boondUndo')

    const undo = async ()=>{
        if (undoStarted.current || session !== getSessionId()) return
        undoStarted.current = true
        clearTimeout(closeTimer.current)
        setUndoing(true)
        const results = await Promise.allSettled(items.map(item=>new Promise((resolve, reject)=>
            dispatch(oneRemove(item._id, resolve, reject)))))
        if (!active.current) return
        const failed = results.filter(result=>result.status == 'rejected')
        if (failed.length)
            Alert.alert(t.s('error'), t.s('boondUndoFailed').replace('{count}', failed.length))
        navigation.goBack()
    }

    //react to status change
    useEffect(()=>{
        switch(status) {
            case 'error':
            case 'errorSaving':
                Alert.alert(t.s('error'), error?.message || t.s('saveError'))
                navigation.goBack()
            break

            case 'existing':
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
        active.current = false
        if (closeTimer.current)
            clearTimeout(closeTimer.current)
    }, [])

    return (
        <>
            {!!((status == 'loading' || status == 'saving') && !cancel) && <PreventClose />}
            <Loading status={undoing ? 'loading' : status}>
                {partial && !undoing && (
                    <ScrollView style={styles.failures}>
                        <Text style={styles.feedbackText}>
                            {t.s('uploadProgressCount').replace('{0}', items.length).replace('{1}', values.length)}
                        </Text>
                        {partial.failed.map(({ file }, index)=>(
                            <Text key={index} style={styles.feedbackText}>{file.name}</Text>
                        ))}
                        <TouchableOpacity accessibilityRole='button' onPress={partial.retry}>
                            <Text style={styles.feedbackAction}>{t.s('boondRetryFailed').replace('{count}', partial.failed.length)}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity accessibilityRole='button' onPress={navigation.goBack}>
                            <Text style={styles.feedbackAction}>{t.s('close')}</Text>
                        </TouchableOpacity>
                    </ScrollView>
                )}
            </Loading>

            {feedback && items.length > 0 && !undoing ? (
                <View style={styles.feedback} accessibilityLiveRegion='polite'>
                    <Text style={styles.feedbackText}>{t.s('boondSaved')} ({items.length})</Text>
                    <TouchableOpacity
                        accessibilityRole='button'
                        onPress={undo}>
                        <Text style={styles.feedbackAction}>{undoLabel}</Text>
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
    failures: { maxHeight: '50%', width: '90%', backgroundColor: '#1f1f24', borderRadius: 12, paddingHorizontal: 16 },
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
    feedbackAction: { color: '#7cc4ff', fontSize: 14, fontWeight: '700', paddingVertical: 14 }
})

function CreateScreen({ route: {params={}}, ...etc }) {
    return <Create key={params.values?.[0]?.link} {...etc} {...params} />
}

CreateScreen.options = {
    presentation: 'transparentModal',
    animation: 'fade',
    headerShown: false
}

export default CreateScreen
