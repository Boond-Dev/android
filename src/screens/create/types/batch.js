// Wait for every sibling, so one failure never hides successful uploads.
export async function uploadBatch(values, upload, active) {
    const items = [], failed = []
    for (let i=0; i<values.length && active(); i+=10) {
        const chunk = values.slice(i, i+10)
        const results = await Promise.allSettled(chunk.map(upload))
        results.forEach((result, index)=>{
            if (result.status == 'fulfilled' && result.value?.[0]?._id)
                items.push(...result.value)
            else
                failed.push(chunk[index])
        })
    }
    return { items, failed }
}
