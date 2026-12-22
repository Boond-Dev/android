import t from 't'
import { useEffect } from 'react'
import { Alert } from 'react-native'
import { useSelector } from 'react-redux'

import useAuth from './auth'
import Button from 'co/button'
import { ActivityIndicator } from 'co/native'
import { Wrap, Message } from '../auth/style'
import { useData } from 'modules/extension'

function ExtensionInit({ navigation }) {
    const [authorized, retry] = useAuth()
    const data = useData()

    //auto save and collectionId
    const { mobile_add_auto_save, add_default_collection, last_collection } = useSelector(state=>state.config)
    const collectionId = add_default_collection || last_collection

    useEffect(()=>{
        //not autorized
        if (authorized == 'no'){
            navigation.replace('extension/auth')
            return
        }

        //not loaded yet...
        if (authorized != 'yes') return
        if (!data) return

        //provider load failed
        if (data instanceof Error || !data.values?.length){
            Alert.alert(
                t.s('error'), 
                data?.message || t.s('somethingWentWrong'),
                [{ text: 'OK', style: 'cancel', onPress: ()=>navigation.goBack() }],
                {
                    cancelable: true,
                    onDismiss: ()=>navigation.goBack()
                }
            )
            return
        }

        //show edit screen right away for link and when auto save is off
        if (data.type == 'url' && !mobile_add_auto_save){
            const item = data.values[0]

            navigation.replace('bookmark/edit', {
                _id: item.link,
                new: {
                    item: {
                        ...item,
                        collectionId
                    },
                    autoCreate: false
                },
                animation: 'fade_from_bottom'
            })
            return
        }

        //create or edit
        navigation.replace('create', {
            ...data,
            feedback: true,
            values: (data.values||[]).map(val=>({
                ...val,
                collectionId
            }))
        })
    }, [ data, authorized, collectionId, mobile_add_auto_save, navigation ])

    return (
        <Wrap>
            {authorized == 'error' ? (
                <>
                    <Message>{t.s('boondCheckSessionFailed')}</Message>
                    <Button title={t.s('tryAgain')} onPress={retry} />
                </>
            ) : <ActivityIndicator accessibilityLabel={t.s('loading')} />}
            <Button title={t.s('close')} onPress={navigation.goBack} />
        </Wrap>
    )
}

ExtensionInit.options = {
    headerShown: false,
    presentation: 'transparentModal',
    animation: 'none',
    animationTypeForReplace: 'push',
    contentStyle: {
        backgroundColor: 'transparent'
    }
}

export default ExtensionInit
