import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import UsageGuideOverlay from '@/components/Guide/UsageGuideOverlay.vue'

const routerPush = vi.fn()

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: routerPush })
}))

vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t: (key: string, params?: Record<string, string>) =>
      params ? `${key} ${Object.values(params).join(' ')}` : key
  })
}))

describe('UsageGuideOverlay', () => {
  beforeEach(() => {
    routerPush.mockReset()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  it('shows Cherry Studio by default and switches to CC Switch tab', async () => {
    const wrapper = mount(UsageGuideOverlay, {
      props: { show: true },
      attachTo: document.body,
      global: {
        stubs: {
          Icon: true,
          Teleport: true
        }
      }
    })

    expect(document.body.textContent).toContain('usageGuide.cherry.title')
    expect(document.body.innerHTML).toContain('cherry-studio-guide')

    const nextButton = wrapper.findAll('button').find((button) => button.text().includes('usageGuide.next'))
    expect(nextButton).toBeTruthy()
    await nextButton!.trigger('click')
    expect(document.body.innerHTML).toContain('https://cherry-ai.com/download')

    const codingButton = wrapper.findAll('button').find((button) => button.text() === 'usageGuide.tabs.coding')
    expect(codingButton).toBeTruthy()
    await codingButton!.trigger('click')

    expect(document.body.textContent).toContain('usageGuide.ccswitch.title')
    expect(document.body.innerHTML).toContain('cc-switch-guide')
  })

  it('shows CC Switch release asset guidance based on the detected system', async () => {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')
    vi.spyOn(window.navigator, 'platform', 'get').mockReturnValue('Win32')

    const wrapper = mount(UsageGuideOverlay, {
      props: { show: true },
      attachTo: document.body,
      global: {
        stubs: {
          Icon: true,
          Teleport: true
        }
      }
    })

    const codingButton = wrapper.findAll('button').find((button) => button.text() === 'usageGuide.tabs.coding')
    expect(codingButton).toBeTruthy()
    await codingButton!.trigger('click')

    const nextButton = wrapper.findAll('button').find((button) => button.text().includes('usageGuide.next'))
    expect(nextButton).toBeTruthy()
    await nextButton!.trigger('click')

    expect(document.body.textContent).toContain('usageGuide.steps.ccswitchDetectedSystem')
    expect(document.body.textContent).toContain('Windows.msi')
    expect(document.body.innerHTML).toContain('https://github.com/farion1231/cc-switch/releases/latest')
  })

  it('emits skip and routes create-key actions with the active guide mode', async () => {
    const wrapper = mount(UsageGuideOverlay, {
      props: { show: true },
      attachTo: document.body,
      global: {
        stubs: {
          Icon: true,
          Teleport: true
        }
      }
    })

    const skipButton = wrapper.findAll('button').find((button) => button.text() === 'usageGuide.skip')
    expect(skipButton).toBeTruthy()
    await skipButton!.trigger('click')
    expect(wrapper.emitted('skip')).toHaveLength(1)

    const nextButtons = () => wrapper.findAll('button').filter((button) => button.text().includes('usageGuide.next'))
    await nextButtons()[0].trigger('click')
    const installedButton = wrapper.findAll('button').find((button) => button.text().includes('usageGuide.installedContinue'))
    expect(installedButton).toBeTruthy()
    await installedButton!.trigger('click')

    const createButton = wrapper.findAll('button').find((button) => button.text().includes('usageGuide.createKey'))
    expect(createButton).toBeTruthy()
    const createEvent = vi.fn()
    window.addEventListener('usage-guide:create-key', createEvent)
    await createButton!.trigger('click')

    expect(wrapper.emitted('close')).toBeTruthy()
    expect(createEvent).toHaveBeenCalled()
    window.removeEventListener('usage-guide:create-key', createEvent)
    expect(routerPush).toHaveBeenCalledWith({
      path: '/keys',
      query: {
        guide: 'cherry',
        action: 'create'
      }
    })
  })

  it('can open directly on the CC Switch tab', async () => {
    const wrapper = mount(UsageGuideOverlay, {
      props: { show: false, initialMode: 'ccswitch' },
      attachTo: document.body,
      global: {
        stubs: {
          Icon: true,
          Teleport: true
        }
      }
    })

    await wrapper.setProps({ show: true })
    expect(document.body.textContent).toContain('usageGuide.ccswitch.title')
    expect(document.body.innerHTML).toContain('cc-switch-guide')
  })
})
