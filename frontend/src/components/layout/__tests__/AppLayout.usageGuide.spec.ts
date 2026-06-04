import { defineComponent, h, nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AppLayout from '@/components/layout/AppLayout.vue'
import { useAuthStore } from '@/stores/auth'
import { buildUsageGuideSeenKey } from '@/utils/usageGuide'
import type { User } from '@/types'

const routeMock = vi.hoisted(() => ({
  path: '/',
  query: {} as Record<string, string>
}))

vi.mock('vue-router', () => ({
  useRoute: () => routeMock
}))

vi.mock('@/composables/useOnboardingTour', () => ({
  useOnboardingTour: () => ({
    replayTour: vi.fn()
  })
}))

vi.mock('@/components/layout/AppSidebar.vue', () => ({
  default: defineComponent({
    name: 'AppSidebarStub',
    setup: () => () => h('aside')
  })
}))

vi.mock('@/components/layout/AppHeader.vue', () => ({
  default: defineComponent({
    name: 'AppHeaderStub',
    setup: () => () => h('button', {
      'data-testid': 'open-guide',
      onClick: () => window.dispatchEvent(new CustomEvent('usage-guide:open'))
    }, 'open guide')
  })
}))

vi.mock('@/components/Guide/UsageGuideOverlay.vue', () => ({
  default: defineComponent({
    name: 'UsageGuideOverlayStub',
    props: {
      show: {
        type: Boolean,
        required: true
      },
      initialMode: String
    },
    emits: ['close', 'skip'],
    setup(props, { emit }) {
      return () => props.show
        ? h('div', { 'data-testid': 'usage-guide-overlay' }, [
          h('button', { onClick: () => emit('close') }, 'close'),
          h('button', {
            onClick: () => {
              window.dispatchEvent(new CustomEvent('usage-guide:create-key'))
              emit('close')
            }
          }, 'create key')
        ])
        : null
    }
  })
}))

function fakeUser(): User {
  return {
    id: 77,
    username: 'test',
    email: 'test@example.com',
    role: 'user',
    balance: 0,
    concurrency: 1,
    status: 'active',
    allowed_groups: null,
    balance_notify_enabled: false,
    balance_notify_threshold: null,
    balance_notify_extra_emails: [],
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z'
  }
}

describe('AppLayout usage guide integration', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    useAuthStore().user = fakeUser()
    routeMock.path = '/'
    routeMock.query = {}
  })

  it('auto-opens for unseen users, marks seen on close, and header event can reopen it', async () => {
    const wrapper = mount(AppLayout, {
      slots: {
        default: '<main />'
      }
    })
    await nextTick()

    expect(wrapper.find('[data-testid="usage-guide-overlay"]').exists()).toBe(true)

    await wrapper.find('[data-testid="usage-guide-overlay"] button').trigger('click')
    await nextTick()

    expect(localStorage.getItem(buildUsageGuideSeenKey(77))).toBe('1')
    expect(wrapper.find('[data-testid="usage-guide-overlay"]').exists()).toBe(false)

    await wrapper.find('[data-testid="open-guide"]').trigger('click')
    await nextTick()

    expect(wrapper.find('[data-testid="usage-guide-overlay"]').exists()).toBe(true)
  })

  it('does not mark the guide seen when the overlay routes into key creation', async () => {
    const wrapper = mount(AppLayout, {
      slots: {
        default: '<main />'
      }
    })
    await nextTick()

    await wrapper.findAll('[data-testid="usage-guide-overlay"] button')[1].trigger('click')
    await nextTick()

    expect(localStorage.getItem(buildUsageGuideSeenKey(77))).toBeNull()
    expect(wrapper.find('[data-testid="usage-guide-overlay"]').exists()).toBe(false)
  })

  it('does not auto-open the first-use overlay on guided key creation routes', async () => {
    routeMock.path = '/keys'
    routeMock.query = { guide: 'ccswitch', action: 'create' }

    const wrapper = mount(AppLayout, {
      slots: {
        default: '<main />'
      }
    })
    await nextTick()

    expect(wrapper.find('[data-testid="usage-guide-overlay"]').exists()).toBe(false)
    expect(localStorage.getItem(buildUsageGuideSeenKey(77))).toBeNull()
  })
})
