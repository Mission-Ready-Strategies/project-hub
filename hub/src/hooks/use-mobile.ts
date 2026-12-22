import {useMediaQuery} from './use-media-query'

export function useIsMobile() {
  return useMediaQuery('(width < 768px), (height < 480px) and (any-pointer: coarse)')
}
