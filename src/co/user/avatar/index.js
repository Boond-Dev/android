import { useMemo } from 'react'
import { Image } from './style'
import Icon from 'co/icon'

export default ({ avatar, width=24 })=>{
    //a new {uri} object per render re-runs image resolution
    const source = useMemo(()=>({ uri: avatar }), [avatar])
    if (!avatar)
        return (
            <Icon
                name='user-smile'
                variant='fill'
                size={width}
                />
        )

    return (
        <Image 
            source={source}
            width={width} />
    )
}