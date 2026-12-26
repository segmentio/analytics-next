import type {
  DestinationMiddlewareFunction,
  MiddlewareFunction,
} from '../index'

describe('public type exports', () => {
  it('exports MiddlewareFunction and DestinationMiddlewareFunction', () => {
    const sourceMiddleware: MiddlewareFunction = ({ payload, next }) => {
      next(payload)
    }
    const destinationMiddleware: DestinationMiddlewareFunction = ({
      payload,
      integration,
      next,
    }) => {
      expect(typeof integration).toBe('string')
      next(payload)
    }

    expect(typeof sourceMiddleware).toBe('function')
    expect(typeof destinationMiddleware).toBe('function')
  })
})
