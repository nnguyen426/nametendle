import { vi } from 'vitest'

export class MockCSSAnimation {
  readonly animationName: string
  readonly finished: Promise<void>

  constructor(
    animationName: string,
    finished: Promise<void>
  ) {
    this.animationName = animationName
    this.finished = finished
  }
}

export function installDialogMocks() {
  const prototype = HTMLDialogElement.prototype

  const originalDescriptors = new Map<
    string,
    PropertyDescriptor | undefined
  >()

  function replaceMethod(
    name: string,
    implementation: unknown
  ) {
    originalDescriptors.set(
      name,
      Object.getOwnPropertyDescriptor(prototype, name)
    )

    Object.defineProperty(prototype, name, {
      configurable: true,
      writable: true,
      value: implementation
    })
  }

  const showModal = vi.fn(function (
    this: HTMLDialogElement
  ) {
    this.open = true
  })

  const close = vi.fn(function (
    this: HTMLDialogElement
  ) {
    this.open = false
  })

  const getAnimations = vi.fn<() => unknown[]>()
    .mockReturnValue([])

  replaceMethod('showModal', showModal)
  replaceMethod('close', close)
  replaceMethod('getAnimations', getAnimations)

  vi.stubGlobal('CSSAnimation', MockCSSAnimation)

  function restore() {
    for (const [name, descriptor] of originalDescriptors) {
      if (descriptor === undefined) {
        Reflect.deleteProperty(prototype, name)
      } else {
        Object.defineProperty(
          prototype,
          name,
          descriptor
        )
      }
    }
  }

  return {
    showModal,
    close,
    getAnimations,
    restore
  }
}