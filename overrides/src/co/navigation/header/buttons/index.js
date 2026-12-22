/*
    Place inside of render()!
    <Buttons>
        <Button
            icon='star'
            title=''
            bold={false}
            disabled={false}
            onPress={} />
    </Buttons>
*/
import { Fragment, useLayoutEffect, useMemo } from 'react';
import t from 't'
import { useNavigation } from '@react-navigation/native'
import { ButtonsWrap, Button } from './style'

// A screen can put more than one <Buttons> on the same side (Cancel + Done).
// Each instance used to call setOptions with only its own children, so the last
// one won and the others disappeared. Registries keep every instance's node and
// render them together.
const registries = new WeakMap()

function registryFor(navigation) {
    let registry = registries.get(navigation)

    if (!registry) {
        registry = { left: new Map(), right: new Map(), handlers: {} }
        registries.set(navigation, registry)
    }

    return registry
}

export function Buttons({ children, left=false }) {
    const navigation = useNavigation()
    const side = left ? 'left' : 'right'
    const headerKey = left ? 'headerLeft' : 'headerRight'
    //a stable identity for this instance, so it can register and unregister
    const owner = useMemo(()=>({}), [])

    // Register this instance once. The header element itself is stable and reads
    // the registry, so later renders only refresh the stored node.
    useLayoutEffect(()=>{
        const registry = registryFor(navigation)

        if (!registry.handlers[side]) {
            registry.handlers[side] = ()=>{
                const items = []
                registry[side].forEach(node=>{
                    if (node)
                        items.push(node)
                })

                if (!items.length)
                    return null

                return (
                    <ButtonsWrap>
                        {items.map((node, index)=><Fragment key={index}>{node}</Fragment>)}
                    </ButtonsWrap>
                )
            }
        }

        navigation.setOptions({
            [headerKey]: registry[side].size ? registry.handlers[side] : undefined
        })

        return ()=>{
            const current = registryFor(navigation)
            current[side].delete(owner)

            navigation.setOptions({
                [headerKey]: current[side].size ? current.handlers[side] : undefined
            })
        }
    }, [navigation, side, headerKey, owner])

    // Keep the stored node in step with the render. No cleanup here: unregistering
    // and re-registering on every render was two setOptions calls per keystroke.
    useLayoutEffect(()=>{
        const registry = registryFor(navigation)

        if (children)
            registry[side].set(owner, children)
        else
            registry[side].delete(owner)

        navigation.setOptions({
            [headerKey]: registry[side].size ? registry.handlers[side] : undefined
        })
    })

    return null
}

export { Button, ButtonsWrap }

export const Back = (props)=>(
    <Button
        icon='arrow-left'
        accessibilityLabel={t.s('back')}
        color='text.secondary'
        {...props} />
)

export const Cancel = function(props) {
    return (
        <Button
            title={t.s('cancel')}
            color='text.secondary'
            {...props} />
    )
}

export const Done = function(props) {
    return (
        <Button
            icon='close-circle'
            accessibilityLabel={t.s('close')}
            variant='fill'
            color='text.secondary'
            {...props} />
    )
}