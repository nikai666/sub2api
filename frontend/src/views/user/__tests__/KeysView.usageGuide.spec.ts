import { defineComponent, h, nextTick } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import KeysView from '@/views/user/KeysView.vue'
import { useAuthStore } from '@/stores/auth'
import type { ApiKey, Group, PublicSettings, User } from '@/types'

const routeMock = vi.hoisted(() => ({
  query: {
    guide: 'cherry',
    action: 'create'
  } as Record<string, string>
}))

vi.mock('vue-router', () => ({
  useRoute: () => routeMock
}))

vi.mock('vue-i18n', async (importOriginal) => {
  const actual = await importOriginal<typeof import('vue-i18n')>()
  return {
    ...actual,
    useI18n: () => ({
      t: (key: string, params?: Record<string, string>) =>
        params ? `${key} ${Object.values(params).join(' ')}` : key
    })
  }
})

const apiMocks = vi.hoisted(() => ({
  keysList: vi.fn(),
  keysCreate: vi.fn(),
  keysUpdate: vi.fn(),
  keysDelete: vi.fn(),
  keysToggleStatus: vi.fn(),
  getPublicSettings: vi.fn(),
  getAvailableGroups: vi.fn(),
  getUserGroupRates: vi.fn(),
  getUsage: vi.fn()
}))

const openMock = vi.hoisted(() => vi.fn())

vi.mock('@/api', () => ({
  keysAPI: {
    list: apiMocks.keysList,
    create: apiMocks.keysCreate,
    update: apiMocks.keysUpdate,
    delete: apiMocks.keysDelete,
    toggleStatus: apiMocks.keysToggleStatus
  },
  authAPI: {
    getPublicSettings: apiMocks.getPublicSettings
  },
  usageAPI: {
    getDashboardApiKeysUsage: apiMocks.getUsage
  },
  userGroupsAPI: {
    getAvailable: apiMocks.getAvailableGroups,
    getUserGroupRates: apiMocks.getUserGroupRates
  }
}))

const AppLayoutStub = defineComponent({
  name: 'AppLayoutStub',
  setup(_, { slots }) {
    return () => h('div', slots.default?.())
  }
})

const TablePageLayoutStub = defineComponent({
  name: 'TablePageLayoutStub',
  setup(_, { slots }) {
    return () => h('div', [
      slots.actions?.(),
      slots.filters?.(),
      slots.table?.(),
      slots.pagination?.()
    ])
  }
})

const DataTableStub = defineComponent({
  name: 'DataTableStub',
  props: {
    data: {
      type: Array,
      default: () => []
    }
  },
  emits: ['sort'],
  setup(props, { slots }) {
    return () => h('div', [
      ...(props.data as ApiKey[]).map((row) => h('div', { 'data-testid': 'key-row', key: row.id }, [
        slots['cell-actions']?.({ row, value: undefined, expanded: false })
      ])),
      (props.data as ApiKey[]).length === 0 ? slots.empty?.() : null
    ])
  }
})

const BaseDialogStub = defineComponent({
  name: 'BaseDialogStub',
  props: {
    show: Boolean,
    title: String
  },
  emits: ['close'],
  setup(props, { slots }) {
    return () => props.show ? h('section', { 'data-testid': 'dialog' }, [
      h('h2', props.title),
      slots.default?.(),
      slots.footer?.()
    ]) : null
  }
})

const SelectStub = defineComponent({
  name: 'SelectStub',
  props: {
    modelValue: {
      default: null
    },
    options: {
      type: Array,
      default: () => []
    }
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    return () => h('select', {
      'data-testid': 'select',
      value: props.modelValue ?? '',
      onChange: (event: Event) => {
        const value = (event.target as HTMLSelectElement).value
        emit('update:modelValue', value === '' ? null : Number(value))
      }
    }, [
      h('option', { value: '' }, 'empty'),
      ...(props.options as Array<{ value: number | string; label: string }>).map((option) =>
        h('option', { value: option.value }, option.label)
      )
    ])
  }
})

const SimpleStub = defineComponent({
  name: 'SimpleStub',
  setup(_, { slots }) {
    return () => h('div', slots.default?.())
  }
})

const IconStub = defineComponent({
  name: 'IconStub',
  setup() {
    return () => h('span')
  }
})

function fakeUser(): User {
  return {
    id: 88,
    username: 'user',
    email: 'user@example.com',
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

function fakeGroup(): Group {
  return {
    id: 1,
    name: 'OpenAI',
    description: null,
    platform: 'openai',
    rate_multiplier: 1.2,
    is_exclusive: false,
    status: 'active',
    subscription_type: 'standard',
    daily_limit_usd: null,
    weekly_limit_usd: null,
    monthly_limit_usd: null,
    allow_image_generation: false,
    image_rate_independent: false,
    image_rate_multiplier: 1,
    image_price_1k: null,
    image_price_2k: null,
    image_price_4k: null,
    claude_code_only: false,
    fallback_group_id: null,
    fallback_group_id_on_invalid_request: null,
    require_oauth_only: false,
    require_privacy_set: false,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z'
  }
}

function fakeKey(group: Group = fakeGroup()): ApiKey {
  return {
    id: 10,
    user_id: 88,
    key: 'sk-created',
    name: 'Cherry Studio',
    group_id: group.id,
    status: 'active',
    ip_whitelist: [],
    ip_blacklist: [],
    last_used_at: null,
    quota: 0,
    quota_used: 0,
    expires_at: null,
    created_at: '2026-01-02T00:00:00Z',
    updated_at: '2026-01-02T00:00:00Z',
    group,
    rate_limit_5h: 0,
    rate_limit_1d: 0,
    rate_limit_7d: 0,
    usage_5h: 0,
    usage_1d: 0,
    usage_7d: 0,
    window_5h_start: null,
    window_1d_start: null,
    window_7d_start: null,
    reset_5h_at: null,
    reset_1d_at: null,
    reset_7d_at: null
  }
}

function publicSettings(overrides: Partial<PublicSettings> = {}): PublicSettings {
  return {
    registration_enabled: true,
    email_verify_enabled: false,
    force_email_on_third_party_signup: false,
    registration_email_suffix_whitelist: [],
    promo_code_enabled: false,
    password_reset_enabled: false,
    invitation_code_enabled: false,
    turnstile_enabled: false,
    turnstile_site_key: '',
    site_name: 'Sub2API',
    site_logo: '',
    site_subtitle: '',
    api_base_url: 'https://api.example.com/v1',
    contact_info: '',
    doc_url: '',
    home_content: '',
    hide_ccs_import_button: false,
    payment_enabled: false,
    risk_control_enabled: false,
    table_default_page_size: 20,
    table_page_size_options: [10, 20],
    custom_menu_items: [],
    custom_endpoints: [],
    linuxdo_oauth_enabled: false,
    wechat_oauth_enabled: false,
    oidc_oauth_enabled: false,
    oidc_oauth_provider_name: 'OIDC',
    github_oauth_enabled: false,
    google_oauth_enabled: false,
    backend_mode_enabled: false,
    version: '',
    balance_low_notify_enabled: false,
    account_quota_notify_enabled: false,
    balance_low_notify_threshold: 0,
    channel_monitor_enabled: false,
    channel_monitor_default_interval_seconds: 60,
    available_channels_enabled: false,
    affiliate_enabled: false,
    ...overrides
  }
}

async function mountKeysView() {
  const wrapper = mount(KeysView, {
    global: {
      stubs: {
        AppLayout: AppLayoutStub,
        TablePageLayout: TablePageLayoutStub,
        DataTable: DataTableStub,
        BaseDialog: BaseDialogStub,
        Select: SelectStub,
        Pagination: SimpleStub,
        ConfirmDialog: SimpleStub,
        EmptyState: defineComponent({
          name: 'EmptyStateStub',
          emits: ['action'],
          setup(_, { emit }) {
            return () => h('button', { onClick: () => emit('action') }, 'empty')
          }
        }),
        SearchInput: SimpleStub,
        UseKeyModal: SimpleStub,
        EndpointPopover: SimpleStub,
        GroupBadge: SimpleStub,
        GroupOptionItem: SimpleStub,
        Icon: IconStub,
        Teleport: true
      }
    }
  })
  await flushPromises()
  return wrapper
}

describe('KeysView usage guide query flow', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    useAuthStore().user = fakeUser()
    routeMock.query = { guide: 'cherry', action: 'create' }
    apiMocks.keysList.mockReset()
    apiMocks.keysCreate.mockReset()
    apiMocks.keysUpdate.mockReset()
    apiMocks.keysDelete.mockReset()
    apiMocks.keysToggleStatus.mockReset()
    apiMocks.getPublicSettings.mockReset()
    apiMocks.getAvailableGroups.mockReset()
    apiMocks.getUserGroupRates.mockReset()
    apiMocks.getUsage.mockReset()
    apiMocks.getAvailableGroups.mockResolvedValue([fakeGroup()])
    apiMocks.getUserGroupRates.mockResolvedValue({})
    apiMocks.getUsage.mockResolvedValue({ stats: {} })
    apiMocks.getPublicSettings.mockResolvedValue(publicSettings())
    Element.prototype.scrollIntoView = vi.fn()
    vi.stubGlobal('open', openMock)
    openMock.mockReset()
  })

  it('does not show guide copy during normal API key creation', async () => {
    routeMock.query = {}
    apiMocks.keysList.mockResolvedValue({ items: [], total: 0, page: 1, page_size: 20, pages: 0 })

    const wrapper = await mountKeysView()
    const createButton = wrapper.findAll('button').find((button) => button.text().includes('keys.createKey'))
    expect(createButton).toBeTruthy()
    await createButton!.trigger('click')

    expect(wrapper.find('[data-testid="dialog"]').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('keys.guide.stepCreate')
  })

  it('opens the create dialog from Cherry guide query and pre-fills the name', async () => {
    apiMocks.keysList.mockResolvedValue({ items: [], total: 0, page: 1, page_size: 20, pages: 0 })

    const wrapper = await mountKeysView()

    expect(wrapper.find('[data-testid="dialog"]').exists()).toBe(true)
    expect((wrapper.find('input[data-tour="key-form-name"]').element as HTMLInputElement).value).toBe('Cherry Studio')
    expect(wrapper.text()).toContain('keys.guide.stepCreate')
    expect(wrapper.text()).toContain('keys.guide.create.group.title')
  })

  it('highlights the Cherry Studio import button after guided key creation', async () => {
    const createdKey = fakeKey()
    apiMocks.keysList
      .mockResolvedValueOnce({ items: [], total: 0, page: 1, page_size: 20, pages: 0 })
      .mockResolvedValueOnce({ items: [createdKey], total: 1, page: 1, page_size: 20, pages: 1 })
    apiMocks.keysCreate.mockResolvedValue(createdKey)

    const wrapper = await mountKeysView()

    await wrapper.find('[data-testid="dialog"] select[data-testid="select"]').setValue('1')
    await wrapper.find('form#key-form').trigger('submit')
    await flushPromises()
    await flushPromises()

    expect(apiMocks.keysCreate).toHaveBeenCalledWith(
      'Cherry Studio',
      1,
      undefined,
      [],
      [],
      0,
      undefined,
      { rate_limit_5h: 0, rate_limit_1d: 0, rate_limit_7d: 0 }
    )
    expect(wrapper.find('[data-guide-import="cherry"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('keys.guide.stepImport')
    expect(wrapper.text()).toContain('keys.guide.import.cherry.title')
  })

  it('shows client-side guide overlay after Cherry Studio import', async () => {
    routeMock.query = {}
    const createdKey = fakeKey()
    apiMocks.keysList.mockResolvedValue({ items: [createdKey], total: 1, page: 1, page_size: 20, pages: 1 })

    const wrapper = await mountKeysView()
    const importButton = wrapper.find('[data-testid="key-row"] button[data-guide-import="cherry"]')
    expect(importButton.exists()).toBe(false)

    await wrapper.findAll('[data-testid="key-row"] button').find((button) =>
      button.text().includes('keys.importToCherryStudio')
    )!.trigger('click')
    await flushPromises()

    expect(openMock).toHaveBeenCalled()
    expect(wrapper.text()).toContain('keys.clientGuide.afterImport')
    expect(wrapper.text()).toContain('keys.clientGuide.cherry.title')
    expect(wrapper.text()).toContain('keys.clientGuide.progress')
    expect(wrapper.text()).toContain('keys.clientGuide.cherry.steps.open.title')
  })

  it('shows CC Switch target and usage notices from the current key group', async () => {
    routeMock.query = {}
    const createdKey = fakeKey()
    apiMocks.keysList.mockResolvedValue({ items: [createdKey], total: 1, page: 1, page_size: 20, pages: 1 })

    const wrapper = await mountKeysView()
    await wrapper.findAll('[data-testid="key-row"] button').find((button) =>
      button.text().includes('keys.importToCcSwitch')
    )!.trigger('click')
    await flushPromises()

    for (let i = 0; i < 3; i += 1) {
      await wrapper.findAll('button').find((button) => button.text().includes('keys.clientGuide.next'))!.trigger('click')
      await flushPromises()
    }

    expect(wrapper.text()).toContain('keys.clientGuide.ccswitch.targetNotice.eyebrow')
    expect(wrapper.text()).toContain('keys.clientGuide.ccswitch.targetNotice.body')
    expect(wrapper.text()).toContain('keys.clientGuide.ccswitch.targetNotice.platforms.openai')
    expect(wrapper.text()).toContain('keys.clientGuide.ccswitch.targetNotice.targets.openai')

    await wrapper.findAll('button').find((button) => button.text().includes('keys.clientGuide.next'))!.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('keys.clientGuide.ccswitch.usageNotice.eyebrow')
    expect(wrapper.text()).toContain('keys.clientGuide.ccswitch.usageNotice.apps.openai')
  })

  it('clears guide state after completing the client-side guide', async () => {
    routeMock.query = {}
    const createdKey = fakeKey()
    apiMocks.keysList.mockResolvedValue({ items: [createdKey], total: 1, page: 1, page_size: 20, pages: 1 })

    const wrapper = await mountKeysView()
    await wrapper.findAll('[data-testid="key-row"] button').find((button) =>
      button.text().includes('keys.importToCherryStudio')
    )!.trigger('click')
    await flushPromises()

    for (let i = 0; i < 4; i += 1) {
      await wrapper.findAll('button').find((button) => button.text().includes('keys.clientGuide.next'))!.trigger('click')
      await flushPromises()
    }

    const seenEvent = vi.fn()
    window.addEventListener('usage-guide:seen', seenEvent)
    const doneButtons = wrapper.findAll('button').filter((button) => button.text().includes('keys.clientGuide.done'))
    expect(doneButtons.length).toBeGreaterThan(0)
    await doneButtons[doneButtons.length - 1].trigger('click')
    await flushPromises()
    await nextTick()
    await new Promise((resolve) => window.setTimeout(resolve, 220))
    await nextTick()

    expect(seenEvent).toHaveBeenCalled()
    expect(wrapper.find('[role="dialog"][aria-modal="true"]').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('keys.guide.stepImport')
    window.removeEventListener('usage-guide:seen', seenEvent)
  })

  it('can continue from Cherry Studio setup to the CC Switch usage guide', async () => {
    routeMock.query = {}
    const createdKey = fakeKey()
    apiMocks.keysList.mockResolvedValue({ items: [createdKey], total: 1, page: 1, page_size: 20, pages: 1 })

    const wrapper = await mountKeysView()
    await wrapper.findAll('[data-testid="key-row"] button').find((button) =>
      button.text().includes('keys.importToCherryStudio')
    )!.trigger('click')
    await flushPromises()

    for (let i = 0; i < 4; i += 1) {
      await wrapper.findAll('button').find((button) => button.text().includes('keys.clientGuide.next'))!.trigger('click')
      await flushPromises()
    }

    const openGuideEvent = vi.fn()
    window.addEventListener('usage-guide:open', openGuideEvent)
    await wrapper.findAll('button').find((button) => button.text().includes('keys.clientGuide.addCcswitch'))!.trigger('click')
    await flushPromises()

    expect(wrapper.find('[data-testid="dialog"]').exists()).toBe(false)
    expect(openGuideEvent).toHaveBeenCalled()
    expect((openGuideEvent.mock.calls[0][0] as CustomEvent).detail).toEqual({ mode: 'ccswitch' })
    window.removeEventListener('usage-guide:open', openGuideEvent)
  })

  it('shows manual config guidance when CC Switch one-click import is hidden', async () => {
    routeMock.query = { guide: 'ccswitch', action: 'create' }
    const createdKey = fakeKey()
    apiMocks.getPublicSettings.mockResolvedValue(publicSettings({ hide_ccs_import_button: true }))
    apiMocks.keysList
      .mockResolvedValueOnce({ items: [], total: 0, page: 1, page_size: 20, pages: 0 })
      .mockResolvedValueOnce({ items: [createdKey], total: 1, page: 1, page_size: 20, pages: 1 })
    apiMocks.keysCreate.mockResolvedValue(createdKey)

    const wrapper = await mountKeysView()

    expect((wrapper.find('input[data-tour="key-form-name"]').element as HTMLInputElement).value).toBe('CC Switch')
    await wrapper.find('[data-testid="dialog"] select[data-testid="select"]').setValue('1')
    await wrapper.find('form#key-form').trigger('submit')
    await flushPromises()
    await flushPromises()

    expect(wrapper.find('[data-guide-import="ccswitch"]').text()).toContain('keys.manualConfig')
  })
})
