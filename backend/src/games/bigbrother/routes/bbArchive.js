const express = require('express')
const router = express.Router()
const { auth } = require('../../../middleware/auth')
const { getCollection } = require('../../../config/db')
const BBSeasonArchive = require('../models/BBSeasonArchive')
const { generateId, getCurrentSeason } = require('../helpers')

// 归档时需要快照的集合（均为本局比赛产生的数据）
const ARCHIVE_COLLECTIONS = [
  'BBSeason',
  'BBHouseguest',
  'BBRoundTwist',
  'BBRound',
  'BBHohRecord',
  'BBNomination',
  'BBVetoRecord',
  'BBEvictionVote',
  'BBEviction',
  'BBChatMessage',
  'BBOperationLog',
  'BBSerpentMark',
  'BBChampionVote',
  'BBJuryQA',
  'BBSleepRecord',
  'BBLocationHistory',
  'BBMinigameReplay',
  'BBPlayerLocation',
  'BBBroadcast',
  'BBHouseRoom',
  'BBHousePassage',
  'BBHouseDoor'
]

const ARCHIVE_FILTERS = {
  // 管理员账号不进入归档，历史赛季登录只开放给选手
  BBHouseguest: { gameId: 'bigbrother', role: 'houseguest' }
}

function isAdmin(req) {
  return req.user?.role === 'admin' && !req.user?.historyMode
}

function canAccessArchive(req, archiveId) {
  if (isAdmin(req)) return true
  return !!req.user?.historyMode && String(req.user.archiveId) === String(archiveId)
}

function cleanDoc(doc) {
  const data = { ...doc }
  delete data._id
  return data
}

function safeGuest(doc) {
  const data = cleanDoc(doc)
  delete data.password
  delete data.walkUndo
  delete data.loginCode
  return data
}

async function loadRecords(archiveId, collection) {
  const docs = await getCollection('BBArchiveRecord')
    .find({ archiveId, collection })
    .toArray()
  return docs.map(d => d.data).filter(Boolean)
}

function roundNumber(roundId) {
  return Number(String(roundId || '').replace('round-', '')) || 0
}

function groupByRound(items) {
  const map = new Map()
  for (const item of items) {
    const n = roundNumber(item.roundId)
    if (!n) continue
    if (!map.has(n)) map.set(n, [])
    map.get(n).push(item)
  }
  return map
}

async function ensureArchive(req, res) {
  const archive = await BBSeasonArchive.findOne({ id: req.params.id, gameId: 'bigbrother' })
  if (!archive) {
    res.status(404).json({ success: false, error: '历史赛季不存在', code: 'ARCHIVE_NOT_FOUND' })
    return null
  }
  if (!canAccessArchive(req, archive.id)) {
    res.status(403).json({ success: false, error: '无权查看该历史赛季', code: 'FORBIDDEN' })
    return null
  }
  return archive
}

// GET / - 历史赛季列表（管理员 / 历史赛季登录用户）
router.get('/', auth, async (req, res) => {
  try {
    const archives = await BBSeasonArchive.find({ gameId: 'bigbrother' })
    const list = archives
      .sort((a, b) => String(b.archivedAt).localeCompare(String(a.archivedAt)))
      .map(a => a.toObject())
    if (req.user?.historyMode) {
      return res.json({ success: true, data: list.filter(a => String(a.id) === String(req.user.archiveId)) })
    }
    res.json({ success: true, data: list })
  } catch (e) {
    console.error('list archives error:', e)
    res.status(500).json({ success: false, error: '获取历史赛季列表失败', code: 'SERVER_ERROR' })
  }
})

// POST / - 将当前已结束赛季归档（管理员）
router.post('/', auth, async (req, res) => {
  let archiveId = null
  try {
    if (!isAdmin(req)) {
      return res.status(403).json({ success: false, error: '只有管理员可以归档赛季', code: 'FORBIDDEN' })
    }
    const season = await getCurrentSeason()
    if (!season) {
      return res.status(404).json({ success: false, error: '当前没有赛季', code: 'NO_SEASON' })
    }
    if (season.status !== 'finished' && !(season.championId && season.currentStage === 'champion_vote')) {
      return res.status(400).json({ success: false, error: '只能归档已经结束的赛季', code: 'SEASON_NOT_FINISHED' })
    }

    // 防止同一份已结束数据被重复归档（重置赛季后 updatedAt 会变化，可再次归档新赛季）
    const existingArchive = await BBSeasonArchive.findOne({
      gameId: 'bigbrother',
      seasonId: season.id,
      'summary.endedAt': season.updatedAt
    })
    if (existingArchive) {
      return res.status(409).json({ success: false, error: '该赛季已经归档过了，请勿重复归档', code: 'ALREADY_ARCHIVED' })
    }

    archiveId = generateId()
    const archivedAt = new Date().toISOString()
    const counts = {}
    const archiveCol = getCollection('BBArchiveRecord')

    for (const collection of ARCHIVE_COLLECTIONS) {
      const filter = ARCHIVE_FILTERS[collection] || { gameId: 'bigbrother' }
      const docs = await getCollection(collection).find(filter).toArray()
      counts[collection] = docs.length
      if (!docs.length) continue
      for (let i = 0; i < docs.length; i += 200) {
        const batch = docs.slice(i, i + 200).map(doc => ({
          archiveId,
          collection,
          data: cleanDoc(doc),
          createdAt: archivedAt
        }))
        await archiveCol.insertMany(batch)
      }
    }

    const playerCount = counts.BBHouseguest || 0
    const defaultName = `${season.name || 'Big Brother'} · ${archivedAt.slice(0, 10)}`
    const name = String(req.body?.name || '').trim() || defaultName

    const archive = new BBSeasonArchive({
      id: archiveId,
      name,
      seasonId: season.id,
      seasonName: season.name || 'Big Brother',
      archivedAt,
      archivedBy: req.user?.name || req.user?.userId || 'admin',
      summary: {
        championId: season.championId || null,
        championName: season.championName || '',
        runnerUpId: season.runnerUpId || null,
        runnerUpName: season.runnerUpName || '',
        finalTwo: season.finalTwo || [],
        final3Round: season.final3Round || null,
        championRound: season.championRound || null,
        totalRounds: season.totalRounds || 0,
        currentRound: season.currentRound || 0,
        playerCount,
        jurySize: season.jurySize ?? null,
        startedAt: season.createdAt || null,
        endedAt: season.updatedAt || archivedAt
      },
      counts,
      gameId: 'bigbrother'
    })
    await archive.save()

    const { logAction, BB_ACTION_TYPES } = require('../helpers')
    await logAction(req.user.userId, req.user.name || 'admin', 'admin',
      BB_ACTION_TYPES.SEASON_ARCHIVE_CREATE, 'season', season.id,
      `归档历史赛季：${name}`)

    res.json({ success: true, data: archive.toObject() })
  } catch (e) {
    console.error('archive season error:', e)
    if (archiveId) {
      try { await getCollection('BBArchiveRecord').deleteMany({ archiveId }) } catch {}
    }
    res.status(500).json({ success: false, error: '归档赛季失败', code: 'SERVER_ERROR' })
  }
})

// PATCH /:id - 修改历史赛季名称（管理员）
router.patch('/:id', auth, async (req, res) => {
  try {
    if (!isAdmin(req)) {
      return res.status(403).json({ success: false, error: '只有管理员可以修改历史赛季', code: 'FORBIDDEN' })
    }
    const archive = await BBSeasonArchive.findOne({ id: req.params.id, gameId: 'bigbrother' })
    if (!archive) {
      return res.status(404).json({ success: false, error: '历史赛季不存在', code: 'ARCHIVE_NOT_FOUND' })
    }
    const name = String(req.body?.name || '').trim()
    if (!name) {
      return res.status(400).json({ success: false, error: '名称不能为空', code: 'INVALID_NAME' })
    }
    if (name.length > 80) {
      return res.status(400).json({ success: false, error: '名称不能超过 80 个字符', code: 'NAME_TOO_LONG' })
    }
    archive.name = name
    await archive.save()
    res.json({ success: true, data: archive.toObject() })
  } catch (e) {
    console.error('rename archive error:', e)
    res.status(500).json({ success: false, error: '修改历史赛季名称失败', code: 'SERVER_ERROR' })
  }
})

// DELETE /:id - 删除历史赛季（管理员）
router.delete('/:id', auth, async (req, res) => {
  try {
    if (!isAdmin(req)) {
      return res.status(403).json({ success: false, error: '只有管理员可以删除历史赛季', code: 'FORBIDDEN' })
    }
    const archive = await BBSeasonArchive.findOne({ id: req.params.id, gameId: 'bigbrother' })
    if (!archive) {
      return res.status(404).json({ success: false, error: '历史赛季不存在', code: 'ARCHIVE_NOT_FOUND' })
    }
    await getCollection('BBArchiveRecord').deleteMany({ archiveId: archive.id })
    await BBSeasonArchive.deleteOne({ id: archive.id, gameId: 'bigbrother' })
    res.json({ success: true, data: { id: archive.id } })
  } catch (e) {
    console.error('delete archive error:', e)
    res.status(500).json({ success: false, error: '删除历史赛季失败', code: 'SERVER_ERROR' })
  }
})

// GET /:id - 历史赛季详情
router.get('/:id', auth, async (req, res) => {
  try {
    const archive = await ensureArchive(req, res)
    if (!archive) return
    const rooms = await loadRecords(archive.id, 'BBHouseRoom')
    res.json({
      success: true,
      data: {
        ...archive.toObject(),
        rooms: rooms.map(r => ({ id: r.id, name: r.name, icon: r.icon, type: r.type }))
      }
    })
  } catch (e) {
    console.error('get archive error:', e)
    res.status(500).json({ success: false, error: '获取历史赛季失败', code: 'SERVER_ERROR' })
  }
})

// GET /:id/players - 历史赛季选手
router.get('/:id/players', auth, async (req, res) => {
  try {
    const archive = await ensureArchive(req, res)
    if (!archive) return
    const guests = await loadRecords(archive.id, 'BBHouseguest')
    res.json({ success: true, data: guests.map(safeGuest) })
  } catch (e) {
    console.error('get archive players error:', e)
    res.status(500).json({ success: false, error: '获取历史选手失败', code: 'SERVER_ERROR' })
  }
})

// GET /:id/events - 逐轮赛程事件（HOH / 提名 / POV / 淘汰 / 终局）
router.get('/:id/events', auth, async (req, res) => {
  try {
    const archive = await ensureArchive(req, res)
    if (!archive) return
    const [seasons, guests, hohs, noms, vetos, evictions, votes, championVotes] = await Promise.all([
      loadRecords(archive.id, 'BBSeason'),
      loadRecords(archive.id, 'BBHouseguest'),
      loadRecords(archive.id, 'BBHohRecord'),
      loadRecords(archive.id, 'BBNomination'),
      loadRecords(archive.id, 'BBVetoRecord'),
      loadRecords(archive.id, 'BBEviction'),
      loadRecords(archive.id, 'BBEvictionVote'),
      loadRecords(archive.id, 'BBChampionVote')
    ])
    const season = seasons[0] || {}
    const hohByRound = groupByRound(hohs)
    const nomByRound = groupByRound(noms)
    const vetoByRound = groupByRound(vetos)
    const evictByRound = groupByRound(evictions)
    const voteByRound = groupByRound(votes)

    const totalRounds = Number(season.totalRounds) || Number(archive.summary?.totalRounds) || 0
    const f3Round = Number(season.final3Round) || null
    const champRound = Number(season.championRound) || null
    const cfgById = new Map((season.roundConfigs || []).map(c => [c.round, c.twists || []]))
    const winnerById = new Map(guests.map(g => [g.id, g.name]))
    const nameOf = (id) => winnerById.get(id) || id || ''

    const rounds = []
    for (let r = 1; r <= Math.max(totalRounds, f3Round || 0, champRound || 0); r++) {
      if (f3Round && r === f3Round) {
        rounds.push({
          round: r,
          kind: 'final3',
          twists: cfgById.get(r) || [],
          final3Winners: season.final3Winners || {},
          fhoh: season.fhohId ? { id: season.fhohId, name: season.fhohName || nameOf(season.fhohId) } : null,
          finalTwo: season.finalTwo || [],
          eliminated: season.lastJuryId
            ? { id: season.lastJuryId, name: season.lastJuryName || nameOf(season.lastJuryId) }
            : null
        })
        continue
      }
      if (champRound && r === champRound) {
        rounds.push({
          round: r,
          kind: 'champion',
          twists: cfgById.get(r) || [],
          champion: season.championId
            ? { id: season.championId, name: season.championName || nameOf(season.championId) }
            : null,
          runnerUp: season.runnerUpId
            ? { id: season.runnerUpId, name: season.runnerUpName || nameOf(season.runnerUpId) }
            : null,
          juryVotes: championVotes.map(v => ({
            voterId: v.voterId,
            voterName: v.voterName || nameOf(v.voterId),
            targetId: v.targetId,
            targetName: v.targetName || nameOf(v.targetId)
          }))
        })
        continue
      }

      const hohDoc = (hohByRound.get(r) || [])[0]
      const nomDoc = (nomByRound.get(r) || [])[0]
      const vetoDoc = (vetoByRound.get(r) || [])[0]
      const evicts = evictByRound.get(r) || []
      const roundVotes = voteByRound.get(r) || []
      rounds.push({
        round: r,
        kind: 'normal',
        twists: cfgById.get(r) || [],
        hoh: hohDoc && hohDoc.winnerId
          ? { id: hohDoc.winnerId, name: hohDoc.winnerName || nameOf(hohDoc.winnerId), competitionName: hohDoc.competitionName || '' }
          : null,
        nominees: (nomDoc?.nomineeIds || []).map(id => ({ id, name: nameOf(id) })),
        replacementNomineeId: nomDoc?.replacementNomineeId || null,
        replacementNomineeName: nomDoc?.replacementNomineeName || '',
        veto: vetoDoc && vetoDoc.winnerId
          ? {
              id: vetoDoc.winnerId,
              name: vetoDoc.winnerName || nameOf(vetoDoc.winnerId),
              used: !!vetoDoc.used,
              usedOnId: vetoDoc.usedOnPlayerId || null,
              usedOnName: vetoDoc.usedOnPlayerName || ''
            }
          : null,
        evicted: evicts.map(e => ({
          id: e.evictedId,
          name: e.evictedName || nameOf(e.evictedId),
          votes: e.voteCount ?? 0
        })),
        votes: roundVotes.map(v => ({
          voterId: v.voterId,
          voterName: v.voterName || nameOf(v.voterId),
          targetId: v.targetId,
          targetName: v.targetName || nameOf(v.targetId)
        }))
      })
    }

    res.json({
      success: true,
      data: {
        season: {
          ...season,
          name: season.name || archive.seasonName,
          championId: season.championId || archive.summary?.championId || null,
          championName: season.championName || archive.summary?.championName || '',
          runnerUpId: season.runnerUpId || archive.summary?.runnerUpId || null,
          runnerUpName: season.runnerUpName || archive.summary?.runnerUpName || ''
        },
        players: guests.map(safeGuest),
        rounds
      }
    })
  } catch (e) {
    console.error('get archive events error:', e)
    res.status(500).json({ success: false, error: '获取历史赛程失败', code: 'SERVER_ERROR' })
  }
})

// GET /:id/chats - 历史聊天记录（分页）
router.get('/:id/chats', auth, async (req, res) => {
  try {
    const archive = await ensureArchive(req, res)
    if (!archive) return
    const { roomId, chatType, keyword } = req.query
    const page = Math.max(1, Number(req.query.page) || 1)
    const pageSize = Math.min(500, Math.max(20, Number(req.query.pageSize) || 100))
    const filter = { archiveId: archive.id, collection: 'BBChatMessage' }
    if (roomId) filter['data.roomId'] = String(roomId)
    if (chatType) filter['data.chatType'] = String(chatType)
    if (keyword) {
      const escaped = String(keyword).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      filter.$or = [
        { 'data.content': { $regex: escaped, $options: 'i' } },
        { 'data.senderName': { $regex: escaped, $options: 'i' } }
      ]
    }
    const col = getCollection('BBArchiveRecord')
    const [total, docs] = await Promise.all([
      col.countDocuments(filter),
      col.find(filter)
        .sort({ 'data.createdAt': -1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .toArray()
    ])
    const messages = docs.map(d => d.data).filter(Boolean).reverse()
    res.json({ success: true, data: { messages, total, page, pageSize } })
  } catch (e) {
    console.error('get archive chats error:', e)
    res.status(500).json({ success: false, error: '获取历史聊天记录失败', code: 'SERVER_ERROR' })
  }
})

// GET /:id/replays - 历史小游戏复盘列表
router.get('/:id/replays', auth, async (req, res) => {
  try {
    const archive = await ensureArchive(req, res)
    if (!archive) return
    const { gameType, minigameId, limit } = req.query
    const pageSize = Math.min(200, Number(limit) || 100)
    const filter = { archiveId: archive.id, collection: 'BBMinigameReplay' }
    if (gameType) filter['data.gameType'] = String(gameType)
    if (minigameId) filter['data.minigameId'] = String(minigameId)
    const docs = await getCollection('BBArchiveRecord')
      .find(filter)
      .sort({ 'data.startedAt': -1 })
      .limit(pageSize)
      .toArray()
    const list = docs.map(d => d.data).filter(Boolean).map(o => ({
      id: o.id,
      roomId: o.roomId,
      gameType: o.gameType,
      minigameId: o.minigameId,
      minigameName: o.minigameName,
      category: o.category,
      roundIndex: o.roundIndex,
      targetScore: o.targetScore,
      participants: o.participants,
      status: o.status,
      startedAt: o.startedAt,
      endedAt: o.endedAt,
      winner: o.winner,
      winners: o.winners,
      scores: o.scores,
      eventCount: (o.events || []).length
    }))
    res.json({ success: true, data: list })
  } catch (e) {
    console.error('get archive replays error:', e)
    res.status(500).json({ success: false, error: '获取历史复盘失败', code: 'SERVER_ERROR' })
  }
})

// GET /:id/replay/:replayId - 历史复盘详情
router.get('/:id/replay/:replayId', auth, async (req, res) => {
  try {
    const archive = await ensureArchive(req, res)
    if (!archive) return
    const doc = await getCollection('BBArchiveRecord').findOne({
      archiveId: archive.id,
      collection: 'BBMinigameReplay',
      'data.id': req.params.replayId
    })
    if (!doc?.data) {
      return res.status(404).json({ success: false, error: '复盘记录不存在', code: 'REPLAY_NOT_FOUND' })
    }
    res.json({ success: true, data: doc.data })
  } catch (e) {
    console.error('get archive replay error:', e)
    res.status(500).json({ success: false, error: '获取历史复盘失败', code: 'SERVER_ERROR' })
  }
})

module.exports = router
