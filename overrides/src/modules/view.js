import {Dimensions} from 'react-native'
import _ from 'lodash-es'

const getListViewParamsByHeight = _.memoize(
	(key)=>{
		const itemHeight = parseFloat(String(key).split(':')[0])
		const screenSize = Math.max(
			Dimensions.get('screen').width, 
			Dimensions.get('screen').height,
			Dimensions.get('window').width, 
			Dimensions.get('window').height,
		)
		const fillRate = Math.max(1, parseInt(screenSize/itemHeight))
	
		return {
			initialNumToRender: fillRate,
			windowSize: fillRate,
			maxToRenderPerBatch: fillRate,
			updateCellsBatchingPeriod: 150
		}
	}
)

// The window size is part of the result, so it is part of the cache key: after a
// rotation or a fold the old window was reused.
export const getListViewParams = (itemHeight)=>{
	const { width, height } = Dimensions.get('window')

	return getListViewParamsByHeight(`${itemHeight}:${width}x${height}`)
}
