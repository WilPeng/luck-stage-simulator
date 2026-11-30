const express = require('express')
const router = express.Router()
const jwt = require('jsonwebtoken')
const BBHouseguest = require('../models/BBHouseguest')
const BBSeasonArchive = require('../models/BBSeasonArchive')
const { getCollection } = require('../../../config/db')
const { auth } = require('../../../middleware/auth')
const { logAction, BB_ACTION_TYPES } = require('../helpers')
const { checkPassword, hashPassword, isBcryptHash, isEncryptedPassword } = require('../password')

function issueToken(user, extra = {}) {
  return jwt.sign(
    { userId: user.id, role: user.role, name: user.name, ...extra },
    process.env.JWT_SECRET,
    { expiresIn: '24h' }
  )
}

async function doLogin(req, res, { requireRole, forbiddenHint }) {
  const { username, password } = req.body || {}
  if (!username || !password) {
    return res.status(400).json({ success: false, error: '账号和密码不能为空', code: 'INVALID_INPUT' })
  }
  const user = await BBHouseguest.findOne({ username: String(username).trim(), gameId: 'bigbrother' })
  if (!user || !checkPassword(password, user.password)) {
    // 诊断日志：帮助排查远程登录问题
    if (!user) {
      console.warn(`[BB Auth] login failed: username "${String(username).trim()}" not found`)
    } else {
      const ptype = !user.password ? 'empty' : (isEncryptedPassword(user.password) ? 'encrypted' : (isBcryptHash(user.password) ? 'bcrypt' : 'plaintext'))
      console.warn(`[BB Auth] login failed: username "${user.username}" password mismatch (stored: ${ptype})`)
    }
    return res.status(401).json({ success: false, error: '账号或密码错误', code: 'INVALID_CREDENTIALS' })
  }
  if (requireRole && user.role !== requireRole) {
    return res.status(403).json({ success: false, error: forbiddenHint || '无权登录', code: 'FORBIDDEN' })
  }
  // 老库明文密码：登录成功后自动升级为可逆加密（管理员端仍可查看）
  if (!isEncryptedPassword(user.password) && !isBcryptHash(user.password)) {
    user.password = hashPassword(password)
  }
  user.hasLogin = true
  await user.save()
  const token = issueToken(user)
  const userObj = user.toSafeObject()
  await logAction(user.id, user.name, user.role, BB_ACTION_TYPES.LOGIN, 'user', user.id, `用户 ${user.name} 登录`)
  return res.json({ success: true, data: userObj, token })
}

// POST /auth/login - 选手登录（账号 + 密码）
router.post('/login', async (req, res) => {
  try {
    return await doLogin(req, res, {
      requireRole: 'houseguest',
      forbiddenHint: '管理员请从管理员登录入口登录'
    })
  } catch (error) {
    console.error('BB Login error:', error)
    res.status(500).json({ success: false, error: '登录失败', code: 'SERVER_ERROR' })
  }
})

// POST /auth/admin/login - 管理员登录（独立入口，仅管理员）
router.post('/admin/login', async (req, res) => {
  try {
    return await doLogin(req, res, {
      requireRole: 'admin',
      forbiddenHint: '该账号不是管理员'
    })
  } catch (error) {
    console.error('BB Admin login error:', error)
    res.status(500).json({ success: false, error: '登录失败', code: 'SERVER_ERROR' })
  }
})

// GET /auth/admin/status - 诊断：是否存在可用管理员账号（不返回密码）
router.get('/admin/status', async (req, res) => {
  try {
    const admin = await BBHouseguest.findOne({ gameId: 'bigbrother', username: 'admin' })
    const passwordType = !admin ? null : (!admin.password ? 'empty' : (isEncryptedPassword(admin.password) ? 'encrypted' : (isBcryptHash(admin.password) ? 'bcrypt' : 'plaintext')))
    res.json({ success: true, data: { hasAdmin: !!admin, username: admin ? admin.username : null, role: admin ? admin.role : null, passwordType } })
  } catch (e) {
    console.error(e)
    res.status(500).json({ success: false, error: '诊断失败' })
  }
})

// GET /auth/history/archives - 历史赛季列表（登录页公开）
router.get('/history/archives', async (req, res) => {
  try {
    const archives = await BBSeasonArchive.find({ gameId: 'bigbrother' })
    const list = archives
      .sort((a, b) => String(b.archivedAt).localeCompare(String(a.archivedAt)))
      .map(a => ({
        id: a.id,
        name: a.name,
        archivedAt: a.archivedAt,
        seasonName: a.seasonName,
        championName: a.summary?.championName || '',
        playerCount: a.summary?.playerCount || a.counts?.BBHouseguest || 0,
        totalRounds: a.summary?.totalRounds || 0
      }))
    res.json({ success: true, data: list })
  } catch (e) {
    console.error('BB history archives error:', e)
    res.status(500).json({ success: false, error: '获取历史赛季失败', code: 'SERVER_ERROR' })
  }
})

// POST /auth/history/login - 历史赛季选手登录
router.post('/history/login', async (req, res) => {
  try {
    const { archiveId, username, password } = req.body || {}
    if (!archiveId || !username || !password) {
      return res.status(400).json({ success: false, error: '请选择历史赛季并填写账号密码', code: 'INVALID_INPUT' })
    }
    const archive = await BBSeasonArchive.findOne({ id: String(archiveId), gameId: 'bigbrother' })
    if (!archive) {
      return res.status(404).json({ success: false, error: '该历史赛季不存在或已被删除', code: 'ARCHIVE_NOT_FOUND' })
    }
    const record = await getCollection('BBArchiveRecord').findOne({
      archiveId: archive.id,
      collection: 'BBHouseguest',
      'data.username': String(username).trim()
    })
    const user = record?.data
    if (!user || !checkPassword(password, user.password)) {
      return res.status(401).json({ success: false, error: '账号或密码错误', code: 'INVALID_CREDENTIALS' })
    }
    const token = issueToken(user, {
      historyMode: true,
      archiveId: archive.id,
      archiveName: archive.name
    })
    const safe = { ...user }
    delete safe.password
    delete safe.walkUndo
    delete safe.loginCode
    safe.historyMode = true
    safe.archiveId = archive.id
    safe.archiveName = archive.name
    return res.json({ success: true, data: safe, token })
  } catch (e) {
    console.error('BB history login error:', e)
    res.status(500).json({ success: false, error: '历史赛季登录失败', code: 'SERVER_ERROR' })
  }
})

router.get('/me', async (req, res) => {
  try {
    const authHeader = req.header('Authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, error: '未提供认证令牌', code: 'NO_TOKEN' })
    }
    const token = authHeader.replace('Bearer ', '')
    const decoded = jwt.verify(token, process.env.JWT_SECRET)

    if (decoded.historyMode) {
      const archive = await BBSeasonArchive.findOne({ id: decoded.archiveId, gameId: 'bigbrother' })
      if (!archive) {
        return res.status(404).json({ success: false, error: '历史赛季不存在', code: 'ARCHIVE_NOT_FOUND' })
      }
      const record = await getCollection('BBArchiveRecord').findOne({
        archiveId: archive.id,
        collection: 'BBHouseguest',
        'data.id': decoded.userId
      })
      if (!record?.data) {
        return res.status(404).json({ success: false, error: '历史选手不存在', code: 'USER_NOT_FOUND' })
      }
      const safe = { ...record.data }
      delete safe.password
      delete safe.walkUndo
      delete safe.loginCode
      safe.historyMode = true
      safe.archiveId = archive.id
      safe.archiveName = archive.name
      return res.json({ success: true, data: safe })
    }

    const user = await BBHouseguest.findOne({ id: decoded.userId })
    if (!user) {
      return res.status(404).json({ success: false, error: '用户不存在', code: 'USER_NOT_FOUND' })
    }
    res.json({ success: true, data: user.toSafeObject() })
  } catch (error) {
    res.status(401).json({ success: false, error: '令牌无效或已过期', code: 'INVALID_TOKEN' })
  }
})

// POST /auth/change-password - 选手自助修改密码（不可修改账号）
router.post('/change-password', auth, async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body || {}
    if (!newPassword || String(newPassword).length < 4) {
      return res.status(400).json({ success: false, error: '新密码至少需要 4 位', code: 'WEAK_PASSWORD' })
    }
    const user = await BBHouseguest.findOne({ id: req.user.userId, gameId: 'bigbrother' })
    if (!user) return res.status(404).json({ success: false, error: '用户不存在', code: 'USER_NOT_FOUND' })
    if (!checkPassword(oldPassword, user.password)) {
      return res.status(401).json({ success: false, error: '原密码错误', code: 'INVALID_OLD_PASSWORD' })
    }
    user.password = hashPassword(String(newPassword))
    await user.save()
    await logAction(user.id, user.name, user.role, BB_ACTION_TYPES.UPDATE || 'UPDATE', 'user', user.id, `用户 ${user.name} 修改密码`)
    res.json({ success: true, data: null })
  } catch (error) {
    console.error('BB change password error:', error)
    res.status(500).json({ success: false, error: '修改密码失败', code: 'SERVER_ERROR' })
  }
})

router.post('/logout', async (req, res) => {
  try {
    const authHeader = req.header('Authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, error: '未提供认证令牌', code: 'NO_TOKEN' })
    }
    const token = authHeader.replace('Bearer ', '')
    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    if (!decoded.historyMode) {
      const user = await BBHouseguest.findOne({ id: decoded.userId })
      if (user) {
        user.hasLogin = false
        await user.save()
      }
    }
    res.json({ success: true, data: null })
  } catch (error) {
    res.json({ success: true, data: null })
  }
})

module.exports = router
