<template>
  <div class="bb-houseguests wb-page">
    <header class="page-header wb-header">
      <div class="wb-heading">
        <h1>房客管理</h1>
      </div>
      <div class="wb-page-tools">
        <div class="header-actions">
          <button class="bb-btn" @click="exportCsv"><BBIcon name="upload" /> 导出表格</button>
          <label class="bb-btn upload-btn"><BBIcon name="download" /> 导入表格
            <input type="file" accept=".csv,text/csv" hidden @change="onImportFile" />
          </label>
          <button class="bb-btn bb-btn-primary" @click="showCreateModal = true">+ 新建房客</button>
        </div>
      </div>
    </header>

    <div class="wb-data-board roster-board">
      <div class="roster-toolbar-head">
        <h2>房客名单</h2>
        <span>{{ selectedIds.length ? '已选 ' + selectedIds.length + ' 人' : '本页 ' + list.length + ' 人' }}</span>
      </div>
      <div class="toolbar">
        <input v-model="searchKeyword" class="bb-input" aria-label="搜索房客名称或账号" placeholder="搜索房客名称/账号..." @input="onSearch" />
        <select v-model="roleFilter" class="bb-select" aria-label="按身份筛选" @change="onRoleChange">
          <option value="">全部身份</option>
          <option value="houseguest">房客</option>
          <option value="admin">管理员</option>
        </select>
        <select v-model="statusFilter" class="bb-select" aria-label="按状态筛选" @change="fetchData">
          <option value="">全部状态</option>
          <option value="active">活跃</option>
          <option value="evicted">已淘汰</option>
          <option value="jury">陪审团</option>
          <option value="walked">退赛</option>
        </select>
        <button v-if="selectedIds.length" class="bb-btn bb-btn-danger" @click="confirmBatchDelete"><BBIcon name="trash" /> 批量删除（{{ selectedIds.length }}）</button>
      </div>

      <div class="table-container">
        <table class="bb-table">
          <thead>
            <tr>
              <th class="check-col"><input type="checkbox" aria-label="全选本页房客" :checked="allSelected" @change="toggleAll" /></th>
              <th scope="col">房客 / 账号</th>
              <th>密码</th>
              <th>状态</th>
              <th>Have-Not</th>
              <th>在线</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="h in list" :key="h.id">
              <td class="check-col">
                <input type="checkbox" :aria-label="'选择 ' + h.name" :value="h.id" v-model="selectedIds" :disabled="h.isSuperAdmin" />
              </td>
              <td class="roster-identity">
                <div class="roster-person">
                  <BBAvatar :name="h.name" :avatar="h.avatar" size="md" />
                  <div><strong class="name-cell">{{ h.name }}</strong><code class="code-tag">{{ h.username }}</code></div>
                </div>
              </td>
              <td>
                <code v-if="h.password" class="code-tag">{{ h.password }}</code>
                <span v-else class="pwd-hidden">不可查看（请重置）</span>
              </td>
              <td>
                <span v-if="h.isSuperAdmin" class="status-tag super">总管理员</span>
                <span v-else class="status-tag" :class="h.role === 'admin' ? 'admin' : h.status">
                  {{ h.role === 'admin' ? '管理员' : statusText(h.status) }}
                </span>
              </td>
              <td>
                <span v-if="h.isHaveNot" class="havenot-tag">是</span>
                <button v-if="h.role !== 'admin' && h.status === 'active'" class="bb-btn bb-btn-xs" @click="toggleHaveNot(h)">
                  {{ h.isHaveNot ? '取消' : '设为贫民' }}
                </button>
              </td>
              <td>
                <span class="online-status" :class="{ online: h.isOnline }">
                  <span class="online-dot"></span>{{ h.isOnline ? '在线' : '离线' }}
                </span>
              </td>
              <td>
                <div class="actions">
                  <button class="bb-btn bb-btn-xs" @click="editHouseguest(h)">编辑</button>
                  <details v-if="!h.isSuperAdmin || (h.role !== 'admin' && ['active','f2','walked'].includes(h.status))" class="roster-secondary">
                    <summary>更多</summary>
                    <div class="roster-secondary-actions">
                      <button v-if="h.role !== 'admin' && (h.status === 'active' || h.status === 'f2')" class="bb-btn bb-btn-xs bb-btn-walk" @click="openWalkModal(h)">退赛</button>
                      <button v-if="h.role !== 'admin' && h.status === 'walked'" class="bb-btn bb-btn-xs" @click="undoWalk(h)">撤销退赛</button>
                      <button v-if="h.role === 'admin' && !h.isSuperAdmin" class="bb-btn bb-btn-xs" @click="setSuperAdmin(h)">设为总管理员</button>
                      <button v-if="!h.isSuperAdmin" class="bb-btn bb-btn-xs bb-btn-danger" @click="confirmDelete(h)">删除</button>
                    </div>
                  </details>
                </div>
              </td>
            </tr>
            <tr v-if="list.length === 0"><td colspan="7" class="empty-cell">暂无数据</td></tr>
          </tbody>
        </table>
      </div>

      <div v-if="totalPages > 1" class="pagination">
        <button class="bb-btn bb-btn-xs" :disabled="page <= 1" @click="changePage(page - 1)">上一页</button>
        <span class="page-info">{{ page }} / {{ totalPages }}</span>
        <button class="bb-btn bb-btn-xs" :disabled="page >= totalPages" @click="changePage(page + 1)">下一页</button>
      </div>
    </div>

    <!-- 新建弹窗 -->
    <Teleport to="body">
      <div v-if="showCreateModal" class="bb-modal-overlay" @click.self="showCreateModal = false">
        <div class="bb-modal">
          <div class="bb-modal-header">
            <h3>{{ editingId ? '编辑房客' : '新建房客' }}</h3>
            <button class="close-btn" @click="showCreateModal = false">✕</button>
          </div>
          <div class="bb-modal-body">
            <div class="form-group">
              <label>名称</label>
              <input v-model="formName" class="bb-input" placeholder="房客名称" />
            </div>
            <div class="form-group">
              <label>账号</label>
              <input v-model="formUsername" class="bb-input" placeholder="登录账号（唯一）" />
            </div>
            <div class="form-group">
              <label>密码</label>
              <input v-model="formPassword" class="bb-input" :placeholder="editingId ? '留空则不修改密码' : '登录密码'" />
            </div>
            <div class="form-group">
              <label>身份</label>
              <select v-model="formRole" class="bb-select" :disabled="editingSuperAdmin">
                <option value="houseguest">房客</option>
                <option value="admin">管理员</option>
              </select>
            </div>
            <div v-if="formRole === 'admin'" class="form-group">
              <label class="checkbox-row">
                <input type="checkbox" v-model="formIsSuperAdmin" :disabled="editingSuperAdmin" />
                <span>设为总管理员（唯一，拥有全部权限，不可删除）</span>
              </label>
              <p v-if="formIsSuperAdmin" class="form-hint">
                当前为总管理员。如需更换，请在其他管理员上点击「设为总管理员」。
              </p>
            </div>
            <div v-if="formRole === 'admin' && !formIsSuperAdmin" class="form-group">
              <label>权限（不勾选 = 拥有全部权限）</label>
              <div class="perm-grid">
                <label v-for="p in PERMISSIONS" :key="p.key" class="checkbox-row">
                  <input type="checkbox" :value="p.key" v-model="formPermissions" />
                  <span>{{ p.label }}</span>
                </label>
              </div>
            </div>
            <div v-if="editingId && formRole !== 'admin'" class="form-group">
              <label>状态</label>
              <select v-model="formStatus" class="bb-select" :disabled="editingWalked">
                <option value="active">活跃</option>
                <option value="evicted">已淘汰</option>
                <option value="jury">陪审团</option>
                <option value="f2">决赛二人</option>
                <option value="walked" disabled>退赛（请使用退赛/撤销退赛按钮）</option>
              </select>
              <p v-if="editingWalked" class="form-hint">退赛状态请使用列表中的「撤销退赛」按钮恢复，避免赛程不一致。</p>
            </div>
            <div v-if="editingId && formRole !== 'admin' && formStatus === 'active'" class="form-group">
              <label class="checkbox-row">
                <input type="checkbox" v-model="formIsHaveNot" />
                <span>Have-Not（可进入贫民屋）</span>
              </label>
            </div>
            <div v-if="editingId" class="form-group">
              <label>头像</label>
              <div class="avatar-edit-section">
                <BBAvatar :name="formName" :avatar="editingAvatar" size="lg" />
                <div class="avatar-buttons">
                  <label class="bb-btn bb-btn-xs upload-label">
                    上传头像
                    <input type="file" accept="image/*" hidden @change="onAdminAvatarFile" />
                  </label>
                  <button v-if="editingAvatar" class="bb-btn bb-btn-xs bb-btn-danger" @click="onAdminDeleteAvatar">删除头像</button>
                </div>
              </div>
            </div>
            <div class="form-actions">
              <button class="bb-btn" @click="showCreateModal = false">取消</button>
              <button class="bb-btn bb-btn-primary" @click="saveHouseguest">{{ editingId ? '保存' : '创建' }}</button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- 退赛弹窗 -->
    <Teleport to="body">
      <div v-if="showWalkModal" class="bb-modal-overlay" @click.self="closeWalkModal">
        <div class="bb-modal">
          <div class="bb-modal-header">
            <h3>选手退赛（walked）</h3>
            <button class="close-btn" @click="closeWalkModal">×</button>
          </div>
          <div class="bb-modal-body">
            <p class="walk-target">确定让 <strong>{{ walkTarget?.name }}</strong> 退赛吗？</p>

            <div class="form-group">
              <label>退赛轮次（结算表中从此轮起显示 walked）</label>
              <select v-model.number="walkRound" class="bb-select">
                <option v-for="r in walkRoundOptions" :key="r" :value="r">第 {{ r }} 轮</option>
              </select>
            </div>

            <div v-if="walkEndgame" class="form-group">
              <p class="form-hint warning">
                已进入 F3 / 冠军投票阶段，没有可删除的普通轮。退赛将仅标记状态，并在人数不足时自动进入冠军投票或结算。
              </p>
            </div>
            <div v-else class="form-group">
              <label>要删除的普通轮次</label>
              <select v-model.number="removeRound" class="bb-select">
                <option v-for="r in removeRoundOptions" :key="r" :value="r">
                  第 {{ r }} 轮{{ forceRemoveRound === r ? '（当前轮，强制删除）' : '' }}
                </option>
              </select>
              <p v-if="!removeRoundOptions.length" class="form-hint warning">
                当前没有可删除的普通轮（可能已进入最后一个普通轮或终局），无法按常规退赛调整赛程。
              </p>
              <p v-else class="form-hint">
                退赛会占用一个淘汰名额：系统将跳过你选择的这一轮，后续轮次整体前移，F3/冠军轮同步前移。
              </p>
            </div>

            <div class="form-group">
              <label>备注（可选）</label>
              <input v-model="walkNoteInput" class="bb-input" placeholder="退赛原因等" maxlength="200" />
            </div>

            <div class="form-actions">
              <button class="bb-btn" @click="closeWalkModal">取消</button>
              <button
                class="bb-btn bb-btn-danger"
                :disabled="walking || !walkRound || (!walkEndgame && !removeRound)"
                @click="confirmWalk"
              >{{ walking ? '处理中...' : '确认退赛' }}</button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useBbRefresh } from '../../../composables/useBbRefresh'
import { bbGetHouseguests, bbCreateHouseguest, bbUpdateHouseguest, bbDeleteHouseguest, bbBatchDeleteHouseguests, bbUploadHouseguestAvatar, bbDeleteHouseguestAvatar, bbWalkHouseguest, bbUndoWalkHouseguest, bbGetSeasonProgress, bbGetSeasonConfig } from '../../../services/bbApi'
import BBAvatar from '../../../components/bigbrother/BBAvatar.vue'
import type { BBHouseguest } from '../../../types/bigbrother'

const list = ref<BBHouseguest[]>([])
const page = ref(1)
const totalPages = ref(1)
const searchKeyword = ref('')
const statusFilter = ref('')
const roleFilter = ref('')
const showCreateModal = ref(false)
const editingId = ref<string | null>(null)
const formName = ref('')
const formUsername = ref('')
const formPassword = ref('')
const formRole = ref<'houseguest' | 'admin'>('houseguest')
const formIsSuperAdmin = ref(false)
const formPermissions = ref<string[]>([])
const formStatus = ref('active')
const formIsHaveNot = ref(false)
const editingAvatar = ref<string | null>(null)
const selectedIds = ref<string[]>([])

// ===== 退赛（walked） =====
const showWalkModal = ref(false)
const walkTarget = ref<BBHouseguest | null>(null)
const walkRound = ref<number | null>(null)
const removeRound = ref<number | null>(null)
const walkNoteInput = ref('')
const walkRoundOptions = ref<number[]>([])
const removeRoundOptions = ref<number[]>([])
const forceRemoveRound = ref<number | null>(null)
const walkCurrentStage = ref('')
const walkEndgame = ref(false)
const walking = ref(false)

const PERMISSIONS = [
  { key: 'dashboard', label: '总览' },
  { key: 'houseguests', label: '房客管理' },
  { key: 'house', label: 'BB House' },
  { key: 'chat', label: '聊天记录' },
  { key: 'guest-states', label: '睡眠/洗澡记录' },
  { key: 'game-library', label: '游戏库' },
  { key: 'power-challenge', label: '实力大挑战' },
  { key: 'stage', label: '赛程控制' },
  { key: 'round', label: '轮次环节' },
  { key: 'endgame', label: '终局 F3/冠军' },
  { key: 'season-result', label: '赛季结果' },
  { key: 'minigame', label: '小游戏实况/复盘' },
  { key: 'logs', label: '操作日志' }
]

const editingSuperAdmin = computed(() => {
  const h = list.value.find(x => x.id === editingId.value)
  return !!h?.isSuperAdmin
})

const editingWalked = computed(() => {
  const h = list.value.find(x => x.id === editingId.value)
  return h?.status === 'walked'
})

const selectableList = computed(() => list.value.filter(h => !h.isSuperAdmin))
const allSelected = computed(() => selectableList.value.length > 0 && selectableList.value.every(h => selectedIds.value.includes(h.id)))

function toggleAll(e: Event) {
  const checked = (e.target as HTMLInputElement).checked
  selectedIds.value = checked ? selectableList.value.map(h => h.id) : []
}

async function confirmBatchDelete() {
  if (!selectedIds.value.length) return
  if (!confirm(`确定删除选中的 ${selectedIds.value.length} 位房客吗？此操作不可恢复。`)) return
  try {
    const res = await bbBatchDeleteHouseguests(selectedIds.value)
    selectedIds.value = []
    await fetchData()
    alert(`已删除 ${res.deleted} 位房客${res.skipped ? `，跳过 ${res.skipped} 位（总管理员不可删除）` : ''}`)
  } catch (e: any) {
    alert(e?.message || '批量删除失败')
  }
}

async function fetchData() {
  try {
    const result = await bbGetHouseguests({
      keyword: searchKeyword.value,
      status: statusFilter.value || undefined,
      role: roleFilter.value || undefined,
      page: page.value,
      pageSize: 20
    })
    list.value = result.list
    totalPages.value = result.totalPages
    // 清空选择，避免跨页误删
    selectedIds.value = selectedIds.value.filter(id => list.value.some(h => h.id === id))
  } catch {}
}

function onSearch() { page.value = 1; fetchData() }
function onRoleChange() { page.value = 1; fetchData() }
function changePage(p: number) { page.value = p; fetchData() }

function statusText(status: string): string {
  const map: Record<string, string> = { active: '活跃', evicted: '已淘汰', jury: '陪审团', f2: '决赛二人', walked: '退赛' }
  return map[status] || status
}

function editHouseguest(h: BBHouseguest) {
  editingId.value = h.id
  formName.value = h.name
  formUsername.value = h.username
  // 管理员可见密码；不可查看（历史 bcrypt）时留空表示不修改
  formPassword.value = h.password || ''
  formRole.value = h.role === 'admin' ? 'admin' : 'houseguest'
  formIsSuperAdmin.value = !!h.isSuperAdmin
  formPermissions.value = Array.isArray(h.permissions) ? [...h.permissions] : []
  formStatus.value = h.status
  formIsHaveNot.value = !!h.isHaveNot
  editingAvatar.value = h.avatar
  showCreateModal.value = true
}

async function setSuperAdmin(h: BBHouseguest) {
  if (!confirm(`确定将 ${h.name} 设为总管理员吗？当前总管理员将降为普通管理员。`)) return
  try {
    await bbUpdateHouseguest(h.id, { role: 'admin', isSuperAdmin: true })
    await fetchData()
  } catch (e: any) { alert(e.message || '设置失败') }
}

async function toggleHaveNot(h: BBHouseguest) {
  try {
    await bbUpdateHouseguest(h.id, { isHaveNot: !h.isHaveNot })
    await fetchData()
  } catch (e: any) { alert(e.message) }
}

async function openWalkModal(h: BBHouseguest) {
  walkTarget.value = h
  walkNoteInput.value = ''
  walkRound.value = null
  removeRound.value = null
  walkRoundOptions.value = []
  removeRoundOptions.value = []
  forceRemoveRound.value = null
  walkCurrentStage.value = ''
  walkEndgame.value = false
  showWalkModal.value = true

  try {
    const [progress, config] = await Promise.all([bbGetSeasonProgress(), bbGetSeasonConfig()])
    const current = progress.currentRound || 1
    const lastNormal = progress.final3Round
      ? progress.final3Round - 1
      : Math.max(current, (progress.totalRounds || 2) - 2)
    walkCurrentStage.value = progress.currentStage || ''
    // 已进入 F3 / 冠军投票：没有可删除的普通轮，仅标记退赛并自动处理终局
    walkEndgame.value = !!(
      (progress.final3Round && current >= progress.final3Round) ||
      progress.currentStage === 'final3' ||
      progress.currentStage === 'champion_vote'
    )

    walkRoundOptions.value = []
    if (walkEndgame.value) {
      walkRoundOptions.value.push(current)
      walkRound.value = current
      removeRound.value = null
      return
    }

    for (let r = current; r <= lastNormal; r++) walkRoundOptions.value.push(r)

    const evictByRound = new Map<number, number>()
    for (const cfg of (config.roundConfigs || [])) {
      evictByRound.set(cfg.round, (cfg as any).evictCount ?? 1)
    }
    const canDelete = (r: number) => r >= current && r <= lastNormal && (evictByRound.get(r) ?? 1) <= 1

    removeRoundOptions.value = []
    for (let r = current + 1; r <= lastNormal; r++) {
      if (canDelete(r)) removeRoundOptions.value.push(r)
    }
    // 当前轮：未开始时可直接删除；已开始时标记为强制删除
    if (canDelete(current)) {
      if (progress.currentStage === 'hoh_competition') {
        removeRoundOptions.value.unshift(current)
      } else {
        forceRemoveRound.value = current
        removeRoundOptions.value.push(current)
      }
    }

    walkRound.value = walkRoundOptions.value[0] ?? current
    removeRound.value = removeRoundOptions.value.length
      ? removeRoundOptions.value[removeRoundOptions.value.length - 1]
      : null
  } catch (e: any) {
    alert(e?.message || '获取赛程信息失败')
  }
}

function closeWalkModal() {
  if (walking.value) return
  showWalkModal.value = false
}

async function confirmWalk() {
  const target = walkTarget.value
  if (!target || !walkRound.value) return
  if (!walkEndgame.value && !removeRound.value) return
  const forced = !walkEndgame.value && forceRemoveRound.value === removeRound.value && walkCurrentStage.value !== 'hoh_competition'
  const extra = forced ? '\n注意：当前轮次已开始，将强制删除该轮并清空本轮比赛数据。' : ''
  const removeText = walkEndgame.value ? '' : `\n将删除第 ${removeRound.value} 轮。`
  if (!confirm(`确定让 ${target.name} 退赛吗？${removeText}${extra}`)) return

  walking.value = true
  try {
    const res: any = await bbWalkHouseguest(target.id, {
      walkedRound: walkRound.value,
      ...(walkEndgame.value ? {} : { removeRound: removeRound.value as number }),
      note: walkNoteInput.value,
      force: forced
    })
    showWalkModal.value = false
    await fetchData()
    const warningText = res.warnings?.length ? `\n\n注意：\n${res.warnings.join('\n')}` : ''
    alert(`已将 ${target.name} 标记为退赛${res.removedRound ? `，并删除第 ${res.removedRound} 轮` : ''}${warningText}`)
  } catch (e: any) {
    alert(e?.message || '退赛失败')
  } finally {
    walking.value = false
  }
}

async function undoWalk(h: BBHouseguest) {
  if (!confirm(`确定撤销 ${h.name} 的退赛吗？被删除的轮次会恢复。`)) return
  try {
    await bbUndoWalkHouseguest(h.id)
    await fetchData()
    alert(`已撤销 ${h.name} 的退赛`)
  } catch (e: any) {
    alert(e?.message || '撤销退赛失败')
  }
}

async function onAdminAvatarFile(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file || !editingId.value) return
  try {
    const result = await bbUploadHouseguestAvatar(editingId.value, file)
    editingAvatar.value = result.avatar
    await fetchData()
  } catch (err: any) { alert(err.message) }
  input.value = ''
}

async function onAdminDeleteAvatar() {
  if (!editingId.value) return
  try {
    await bbDeleteHouseguestAvatar(editingId.value)
    editingAvatar.value = null
    await fetchData()
  } catch (err: any) { alert(err.message) }
}

async function saveHouseguest() {
  try {
    const base: any = {
      name: formName.value,
      username: formUsername.value,
      role: formRole.value,
      isSuperAdmin: formRole.value === 'admin' ? formIsSuperAdmin.value : false,
      permissions: formRole.value === 'admin' && !formIsSuperAdmin.value ? formPermissions.value : []
    }
    // 编辑时密码留空表示不修改
    if (!editingId.value || formPassword.value) base.password = formPassword.value
    if (editingId.value) {
      const payload: any = { ...base, status: formRole.value === 'admin' ? 'active' : formStatus.value }
      if (formRole.value !== 'admin' && formStatus.value === 'active') payload.isHaveNot = formIsHaveNot.value
      await bbUpdateHouseguest(editingId.value, payload)
    } else {
      const created: any = await bbCreateHouseguest(base)
      if (created?.password) {
        alert(`房客创建成功\n账号：${created.username}\n密码：${created.password}\n请保存密码。关闭此窗口后将无法再次查看。`)
      }
    }
    showCreateModal.value = false
    editingId.value = null
    formName.value = ''
    formUsername.value = ''
    formPassword.value = ''
    formRole.value = 'houseguest'
    formIsSuperAdmin.value = false
    formPermissions.value = []
    formIsHaveNot.value = false
    await fetchData()
  } catch (e: any) { alert(e.message) }
}

function confirmDelete(h: BBHouseguest) {
  if (!confirm(`确定删除房客 ${h.name} 吗？`)) return
  bbDeleteHouseguest(h.id).then(fetchData).catch((e: any) => alert(e.message))
}

// ===== 导出全部房客为表格(CSV，Excel 可打开) =====
async function fetchAllHouseguests(): Promise<BBHouseguest[]> {
  const all: BBHouseguest[] = []
  let pageNum = 1
  for (;;) {
    const r = await bbGetHouseguests({ page: pageNum, pageSize: 100 })
    all.push(...r.list)
    if (pageNum >= r.totalPages) break
    pageNum++
  }
  return all
}

function statusLabel(s: string): string {
  const map: Record<string, string> = { active: '活跃', evicted: '已淘汰', jury: '陪审团', f2: '决赛二人', walked: '退赛' }
  return map[s] || s
}

async function exportCsv() {
  try {
    const rows = await fetchAllHouseguests()
    const header = ['名称', '账号', '密码', '角色', '状态', '在线']
    const lines = rows.map(h => [
      h.name,
      h.username,
      h.password || '',
      h.isSuperAdmin ? '总管理员' : (h.role === 'admin' ? '管理员' : '房客'),
      statusLabel(h.status),
      h.isOnline ? '在线' : '离线'
    ])
    const csv = [header, ...lines].map(row => row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\r\n')
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `BigBrother房客_${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  } catch (e: any) {
    alert(e.message || '导出失败')
  }
}

// ===== 导入表格：CSV 列名 名称/姓名 + 登录码（可带 状态/角色）=====
const importBusy = ref(false)

// 兼容 UTF-8 / UTF-16 / GBK / GB18030 编码，避免中文姓名乱码
async function readTextFileCompat(file: File): Promise<string> {
  const buf = await file.arrayBuffer()
  const bytes = new Uint8Array(buf)
  if (bytes.length >= 2 && bytes[0] === 0xFF && bytes[1] === 0xFE) {
    return new TextDecoder('utf-16le').decode(bytes)
  }
  if (bytes.length >= 2 && bytes[0] === 0xFE && bytes[1] === 0xFF) {
    return new TextDecoder('utf-16be').decode(bytes)
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^\uFEFF/, '')
  } catch { /* not UTF-8 */ }
  for (const enc of ['gb18030', 'gbk']) {
    try {
      return new TextDecoder(enc).decode(bytes).replace(/^\uFEFF/, '')
    } catch { /* try next */ }
  }
  return new TextDecoder('utf-8').decode(bytes).replace(/^\uFEFF/, '')
}

function detectDelimiter(text: string): string {
  const firstLine = text.split(/\r?\n/).find(line => line.trim() !== '') || ''
  const candidates = [',', '\t', ';', '，']
  let best = ','
  let bestCount = -1
  for (const d of candidates) {
    const count = firstLine.split(d).length - 1
    if (count > bestCount) { bestCount = count; best = d }
  }
  return best
}

function parseCsv(text: string, delimiter = ','): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cur = ''
  let inQuote = false
  const src = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (inQuote) {
      if (ch === '"') {
        if (src[i + 1] === '"') { cur += '"'; i++ } else inQuote = false
      } else cur += ch
    } else if (ch === '"') {
      inQuote = true
    } else if (ch === delimiter) {
      row.push(cur); cur = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++
      row.push(cur); cur = ''
      if (row.some(c => c.trim() !== '')) rows.push(row)
      row = []
    } else {
      cur += ch
    }
  }
  row.push(cur)
  if (row.some(c => c.trim() !== '')) rows.push(row)
  return rows
}

function cleanCell(v: string | undefined): string {
  return String(v == null ? '' : v).replace(/[\u200B-\u200D\uFEFF]/g, '').trim()
}

async function onImportFile(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  if (importBusy.value) return
  importBusy.value = true
  try {
    const text = await readTextFileCompat(file)
    const rows = parseCsv(text, detectDelimiter(text))
    if (rows.length === 0) { alert('文件为空或格式错误'); return }
    // 找表头/列位置（兼容中文表头：姓名/名字/名称/账号/登录码/密码/状态/角色）
    let nameIdx = 0, usernameIdx = 1, passwordIdx = 2, statusIdx = -1, roleIdx = -1
    const first = rows[0].map(c => cleanCell(c).toLowerCase())
    const hasHeader = first.some(c =>
      ['姓名', '名字', '名称', '房客', '昵称', '账号', '登录', '密码', '状态', '角色', 'username', 'name'].some(k => c.includes(k))
    )
    if (hasHeader) {
      const find = (...keys: string[]) => first.findIndex(c => keys.some(k => c.includes(k)))
      const ni = find('姓名', '名字', '名称', '房客', '昵称', 'name', '名')
      const ui = find('账号', '登录码', '登录', '用户名', 'username')
      nameIdx = ni >= 0 ? ni : 0
      usernameIdx = ui >= 0 ? ui : -1
      passwordIdx = find('密码', 'password')
      statusIdx = find('状态', 'status')
      roleIdx = find('角色', 'role')
      rows.shift()
    }
    if (usernameIdx < 0) {
      alert('未找到账号列，请确认表格包含「账号」或「登录码」列')
      return
    }
    const existing = await fetchAllHouseguests()
    const existingUsers = new Set(existing.map(h => h.username))
    let ok = 0, skip = 0, fail = 0
    const messages: string[] = []
    for (const r of rows) {
      const name = cleanCell(r[nameIdx])
      const username = cleanCell(r[usernameIdx])
      const password = passwordIdx >= 0 ? cleanCell(r[passwordIdx]) : ''
      if (!name) { skip++; continue }
      if (!username) { fail++; messages.push(`「${name}」缺少账号`); continue }
      if (existingUsers.has(username)) { skip++; messages.push(`账号 ${username} 已存在，跳过 ${name}`); continue }
      try {
        await bbCreateHouseguest({ name, username, password })
        existingUsers.add(username)
        ok++
      } catch (err: any) {
        fail++
        messages.push(`${name}: ${err.message || '创建失败'}`)
      }
    }
    await fetchData()
    alert(`导入完成：成功 ${ok} 条，跳过 ${skip} 条，失败 ${fail} 条${messages.length ? '\n' + messages.slice(0, 8).join('\n') : ''}`)
  } catch (err: any) {
    alert('导入失败：' + (err.message || err))
  } finally {
    importBusy.value = false
    input.value = ''
  }
}

useBbRefresh(fetchData,
  '/houseguests', '/hoh/assign', '/eviction/result', '/eviction/night/start', '/eviction/restore', '/round-twist', '/season/reset', '/season/endgame/fhoh-pick', '/season/endgame/champion-result', '/season/endgame/champion-reveal/next'
)
let onlineTimer: ReturnType<typeof setInterval> | null = null
onMounted(() => {
  fetchData()
  // 在线状态来自 Socket 连接，定时刷新让上下线变化能自动显示
  onlineTimer = setInterval(() => {
    if (typeof document !== 'undefined' && document.hidden) return
    fetchData()
  }, 15000)
})
onUnmounted(() => {
  if (onlineTimer) { clearInterval(onlineTimer); onlineTimer = null }
})
</script>

<style scoped>
.bb-houseguests { max-width: 1200px; margin: 0 auto; }
.page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; gap: 12px; flex-wrap: wrap; }
.page-header h1 { font-size: 24px; font-weight: 600; color: var(--e-ink-text); margin: 0; }
.header-actions { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
.upload-btn { position: relative; display: inline-flex; align-items: center; cursor: pointer; }
.upload-btn input[type="file"] { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
.bb-btn {
  background: transparent; border: 1px solid var(--e-ink-rule); color: var(--e-ink-text);
  padding: 8px 20px; border-radius: 0; cursor: pointer; font-size: 14px; transition: all 0.2s;
}
.bb-btn:hover { background: var(--e-ink-panel); }
.bb-btn-primary { background: var(--e-ink-text); border-color: var(--e-ink-text); color: var(--e-ink-paper); }
.bb-btn-danger { border-color: var(--e-ink-text); color: var(--e-ink-text); }
.bb-btn-xs { padding: 4px 12px; font-size: 12px; }
.bb-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.toolbar { display: flex; gap: 12px; margin-bottom: 16px; }
.bb-input {
  background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); color: var(--e-ink-text);
  padding: 8px 12px; border-radius: 0; font-size: 14px; flex: 1; outline: none;
}
.bb-input:focus { border-color: var(--e-ink-text); }
.bb-select {
  background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); color: var(--e-ink-text);
  padding: 8px 12px; border-radius: 0; font-size: 14px; outline: none; cursor: pointer;
}
.table-container { overflow-x: auto; }
.bb-table { width: 100%; border-collapse: collapse; }
.bb-table th, .bb-table td {
  padding: 12px 16px; text-align: left; border-bottom: 1px solid var(--e-ink-rule-soft);
  font-size: 14px; color: var(--e-ink-text);
}
.bb-table th { color: var(--e-ink-muted); font-weight: 500; font-size: 12px; text-transform: uppercase; }
.bb-table tr:hover td { background: var(--e-ink-paper-tint); }
.name-cell { color: var(--e-ink-text); font-weight: 500; }
.code-tag { background: var(--e-ink-paper-tint); color: var(--e-ink-text); padding: 2px 8px; border-radius: 0; font-size: 12px; }
.pwd-hidden { color: var(--e-ink-muted); font-size: 12px; }
.online-status { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: var(--e-ink-muted); }
.online-status.online { color: var(--e-ink-muted); }
.online-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--e-ink-text); }
.online-status.online .online-dot { background: var(--e-ink-text); }
.status-tag { padding: 2px 10px; border-radius: 0; font-size: 12px; }
.status-tag.active { background: var(--e-ink-panel); color: var(--e-ink-text); }
.status-tag.evicted { background: var(--e-ink-panel); color: var(--e-ink-muted); }
.status-tag.jury { background: var(--e-ink-panel); color: var(--e-ink-text); }
.status-tag.f2 { background: var(--e-ink-panel); color: var(--e-ink-muted); }
.status-tag.walked { background: var(--e-ink-panel); color: var(--e-ink-muted); }
.status-tag.admin { background: var(--e-ink-panel); color: var(--e-ink-muted); }
.status-tag.super { background: var(--e-ink-panel); color: var(--e-ink-text); font-weight: 600; }
.form-hint { margin: 8px 0 0; font-size: 12px; color: var(--e-ink-muted); line-height: 1.4; }
.form-hint.warning { color: var(--e-ink-text); }
.walk-target { margin: 0 0 16px; color: var(--e-ink-text); font-size: 14px; }
.walk-target strong { color: var(--e-ink-muted); }
.bb-btn-walk { border-color: var(--e-ink-rule); color: var(--e-ink-muted); }
.bb-btn-walk:hover { background: var(--e-ink-panel); }
.perm-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px 12px; }
.havenot-tag { padding: 2px 10px; border-radius: 0; font-size: 12px; background: var(--e-ink-panel); color: var(--e-ink-muted); margin-right: 6px; }
.checkbox-row { display: flex; align-items: center; gap: 8px; color: var(--e-ink-text); cursor: pointer; }
.checkbox-row input { width: 16px; height: 16px; accent-color: var(--e-ink-text); }
.actions { display: flex; gap: 6px; }
.check-col { width: 40px; text-align: center; }
.check-col input { width: 16px; height: 16px; accent-color: var(--e-ink-text); cursor: pointer; }
.empty-cell { text-align: center; color: var(--e-ink-muted); padding: 40px; }
.pagination { display: flex; align-items: center; justify-content: center; gap: 12px; margin-top: 16px; }
.page-info { font-size: 13px; color: var(--e-ink-muted); }
.bb-modal-overlay {
  position: fixed; inset: 0; background: var(--e-ink-scrim);
  display: flex; align-items: center; justify-content: center; z-index: 1000;
}
.bb-modal {
  background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule);
  border-radius: 0; width: 400px; max-width: 90vw;
}
.bb-modal-header {
  display: flex; justify-content: space-between; align-items: center;
  padding: 16px 20px; border-bottom: 1px solid var(--e-ink-rule-soft);
}
.bb-modal-header h3 { margin: 0; color: var(--e-ink-text); font-size: 16px; }
.close-btn { background: none; border: none; color: var(--e-ink-muted); cursor: pointer; font-size: 18px; }
.bb-modal-body { padding: 20px; }
.form-group { margin-bottom: 16px; }
.form-group label { display: block; font-size: 13px; color: var(--e-ink-muted); margin-bottom: 6px; }
.form-group .bb-input, .form-group .bb-select { width: 100%; }
.avatar-edit-section { display: flex; align-items: center; gap: 16px; }
.avatar-buttons { display: flex; flex-direction: column; gap: 6px; }
.upload-label { position: relative; display: inline-block; text-align: center; }
.upload-label input[type="file"] { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
.form-actions { display: flex; gap: 12px; justify-content: flex-end; margin-top: 20px; }
</style>
