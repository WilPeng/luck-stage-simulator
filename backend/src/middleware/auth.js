const jwt = require('jsonwebtoken')

const auth = async (req, res, next) => {
  try {
    const authHeader = req.header('Authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, error: '未提供认证令牌', code: 'NO_TOKEN' })
    }

    const token = authHeader.replace('Bearer ', '')
    const decoded = jwt.verify(token, process.env.JWT_SECRET)

    // 历史赛季登录令牌只允许访问归档只读接口，避免误写入当前赛季数据
    if (decoded.historyMode) {
      const url = req.originalUrl || req.url || ''
      const allowed = url.startsWith('/api/bigbrother/archive')
        || url.startsWith('/api/bigbrother/auth/me')
        || url.startsWith('/api/bigbrother/auth/logout')
        || url.startsWith('/api/bigbrother/auth/history/')
      if (!allowed) {
        return res.status(403).json({ success: false, error: '历史赛季账号仅可查看历史记录', code: 'HISTORY_READONLY' })
      }
    }

    req.user = decoded
    next()
  } catch (error) {
    return res.status(401).json({ success: false, error: '令牌无效或已过期', code: 'INVALID_TOKEN' })
  }
}

const requireAdmin = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ success: false, error: '需要管理员权限', code: 'FORBIDDEN' })
  }
  next()
}

module.exports = { auth, requireAdmin }
