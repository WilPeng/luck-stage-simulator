const { enabled, loadRoundTwist, earnedVetoSeat, vetoRetryPlayer } = require('../roundTwists')
const express = require('express')
const router = express.Router()
const BBVetoRecord = require('../models/BBVetoRecord')
const BBHouseguest = require('../models/BBHouseguest')
const { generateId, logAction, getCurrentSeason, BB_ACTION_TYPES, hasTwist } = require('../helpers')
const { auth } = require('../../../middleware/auth')
const { broadcastBBGame } = require('../../../socket/bbGame')
const { postRoomMessage, moveAllToRoom } = require('../../../socket/bbHouse')
const { dealVetoCards, drawVetoCard } = require('../vetoCardService')

function shuffleArr(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function publicCardState(cd) {
  if (!cd) return null
  return {
    cards: (cd.cards || []).map(c => ({ id: c.id, flipped: c.flipped, playerId: c.flipped ? c.playerId : null, playerName: c.flipped ? c.playerName : null, avatar: c.flipped ? c.avatar : null, drawnBy: c.drawnBy || null })),
    drawerOrder: cd.drawerOrder || [],
    drawerIndex: cd.drawerIndex || 0,
    needDraw: cd.needDraw || 0,
    participants: cd.participants || [],
    canPick: cd.canPick || [],
    pickablePlayers: cd.pickablePlayers || []
  }
}

// GET /current - 获取当前轮次否决权记录
router.get('/current', async (req, res) => {
  try {
    const season = await getCurrentSeason()
    const roundConfigs = season.roundConfigs || []
    const record = await BBVetoRecord.findOne({ gameId: 'bigbrother', roundId: `round-${season.currentRound}` })
    let data = record ? record.toObject() : null
    // 补充 winnerAvatar
    if (data && data.winnerId) {
      const winner = await BBHouseguest.findOne({ id: data.winnerId })
      if (winner) data.winnerAvatar = winner.avatar || null
    }
    res.json({
      success: true,
      data,
      twists: {
        isBoomerangPendant: hasTwist(season.currentRound, 'boomerang_pendant', season.twistConfigs, roundConfigs),
        isNoPendantChallenge: hasTwist(season.currentRound, 'no_pendant_challenge', season.twistConfigs, roundConfigs)
      }
    })
  } catch (e) {
    console.error(e)
    res.status(500).json({ success: false, error: '获取否决权信息失败', code: 'SERVER_ERROR' })
  }
})

// POST /draw - 抽取否决权参与者（仅在 veto_competition 阶段可操作）
// 规则：HOH和被提名者必定参加，再从所有活跃房客中随机抽取补足至6人
// 若抽中HOH/提名者，他们可从其他未被选择的房客中自选1人
router.post('/draw', async (req, res) => {
  try {
    const { getCollection } = require('../../../config/db')
    const col = getCollection('BBHouseguest')
    const season = await getCurrentSeason()
    if (season.currentStage !== 'veto_competition') {
      return res.status(400).json({ success: false, error: '当前不是否决权竞争阶段，无法操作', code: 'WRONG_STAGE' })
    }
    const roundId = `round-${season.currentRound}`

    // 获取所有活跃房客
    const allActive = await col.find({ gameId: 'bigbrother', status: 'active', role: 'houseguest' }).toArray()

    // 获取当前 HOH 和被提名人
    const hohCol = getCollection('BBHohRecord')
    const nomCol = getCollection('BBNomination')
    const currentHoh = await hohCol.findOne({ gameId: 'bigbrother', roundId })
    const nominationDoc = await nomCol.findOne({ gameId: 'bigbrother', roundId })

    const hohId = currentHoh?.winnerId || null
    const nomineeIds = nominationDoc?.nomineeIds || []

    // HOH 和被提名者必定参加（标记 source='default'）
    const defaultIds = new Set()
    if (hohId) defaultIds.add(hohId)
    nomineeIds.forEach(id => defaultIds.add(id))
    const guaranteedSeat = await earnedVetoSeat(season)
    if (guaranteedSeat && allActive.some(g => g.id === guaranteedSeat)) defaultIds.add(guaranteedSeat)

    // 总参与人数目标 = 6
    const TARGET_COUNT = 6

    // 活跃房客不足或恰好 6 人时：无需抽取，全员参与 POV
    const everyoneParticipates = allActive.length <= TARGET_COUNT

    const defaultParticipants = allActive
      .filter(h => everyoneParticipates || defaultIds.has(h.id))
      .map(h => ({
        playerId: h.id,
        playerName: h.name,
        avatar: h.avatar || null,
        source: 'default'
      }))

    const defaultCount = defaultParticipants.length
    // 全员参与时无需再抽（needDraw=0）；人数>6 时补足至 6 人
    const needDraw = everyoneParticipates ? 0 : Math.max(0, TARGET_COUNT - defaultCount)

    // 从所有活跃房客中随机抽取 needDraw 人（不排除HOH/提名者）
    const shuffled = guaranteedSeat ? allActive.filter(h => !defaultIds.has(h.id)) : [...allActive]
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
    }
    const drawnPlayers = shuffled.slice(0, needDraw)
    const drawnParticipantList = drawnPlayers.map(p => ({
      playerId: p.id,
      playerName: p.name,
      avatar: p.avatar || null,
      source: 'drawn'
    }))

    // 完整参与者列表：默认参加 + 随机抽取（可能重复，去重以drawn为准覆盖default）
    const participantMap = new Map()
    for (const p of defaultParticipants) {
      participantMap.set(p.playerId, p)
    }
    for (const p of drawnParticipantList) {
      // 抽中的覆盖默认标记（以drawn为准）
      participantMap.set(p.playerId, p)
    }
    const participantList = Array.from(participantMap.values())

    // 已参与者ID集合
    const participantIds = new Set(participantList.map(p => p.playerId))

    // 判断哪些被抽中的HOH/提名者可以自选
    // 条件：在drawn中 且 是HOH或提名者（全员参与时无抽中者，自选列表为空）
    const canPick = []
    for (const p of drawnParticipantList) {
      if (p.playerId === hohId) {
        canPick.push({ playerId: p.playerId, playerName: p.playerName, role: 'hoh' })
      } else if (nomineeIds.includes(p.playerId)) {
        canPick.push({ playerId: p.playerId, playerName: p.playerName, role: 'nominee' })
      }
    }

    // 可选池：所有活跃房客中，未被选中的
    const pickablePlayers = allActive
      .filter(h => !participantIds.has(h.id))
      .map(h => ({ playerId: h.id, playerName: h.name }))

    // 保存抽选结果到否决权记录（暂不选赢家）
    await BBVetoRecord.deleteMany({ gameId: 'bigbrother', roundId })
    const record = new BBVetoRecord({
      id: generateId(),
      roundId,
      roundIndex: season.currentRound,
      winnerId: null,
      winnerName: '',
      used: false,
      status: 'pending',
      participants: participantList,
      gameId: 'bigbrother',
      createdAt: new Date().toISOString()
    })
    await record.save()

    res.json({
      success: true,
      data: {
        ...record.toObject(),
        participants: participantList,
        totalPlayers: allActive.length,
        defaultCount,
        drawCount: needDraw,
        drawMode: 'houseguest_choice',
        canPick,
        pickablePlayers,
        hohId,
        nomineeIds
      }
    })
  } catch (e) {
    console.error(e)
    res.status(500).json({ success: false, error: '抽取参与者失败', code: 'SERVER_ERROR' })
  }
})

// POST /pick - 被抽中的HOH/提名者自选1人加入POV（仅在 veto_competition 阶段可操作）
router.post('/pick', async (req, res) => {
  try {
    const { pickedByPlayerId, pickedPlayerId } = req.body
    if (!pickedByPlayerId || !pickedPlayerId) {
      return res.status(400).json({ success: false, error: '缺少参数', code: 'MISSING_PARAMS' })
    }

    const season = await getCurrentSeason()
    if (season.currentStage !== 'veto_competition') {
      return res.status(400).json({ success: false, error: '当前不是否决权竞争阶段，无法操作', code: 'WRONG_STAGE' })
    }
    const roundId = `round-${season.currentRound}`

    const { getCollection } = require('../../../config/db')
    const col = getCollection('BBHouseguest')

    // 读取已有的否决权记录
    const existingRecord = await BBVetoRecord.findOne({ gameId: 'bigbrother', roundId })
    if (!existingRecord || !existingRecord.participants || existingRecord.participants.length === 0) {
      return res.status(400).json({ success: false, error: '尚未抽取参与者，请先抽取', code: 'NO_PARTICIPANTS' })
    }

    // 获取当前 HOH 和被提名人
    const hohCol = getCollection('BBHohRecord')
    const nomCol = getCollection('BBNomination')
    const currentHoh = await hohCol.findOne({ gameId: 'bigbrother', roundId })
    const nominationDoc = await nomCol.findOne({ gameId: 'bigbrother', roundId })
    const hohId = currentHoh?.winnerId || null
    const nomineeIds = nominationDoc?.nomineeIds || []

    // 校验：pickedByPlayerId 必须是抽中的HOH或提名者
    const drawnParticipant = existingRecord.participants.find(
      p => p.playerId === pickedByPlayerId && (p.source === 'drawn' || p.selfPickEligible)
    )
    if (!drawnParticipant) {
      return res.status(400).json({ success: false, error: '该玩家不在抽中名单中', code: 'NOT_DRAWN' })
    }
    if (pickedByPlayerId !== hohId && !nomineeIds.includes(pickedByPlayerId)) {
      return res.status(400).json({ success: false, error: '该玩家不是HOH或被提名者，无权自选', code: 'NOT_ELIGIBLE' })
    }

    // 校验：该玩家是否已经自选过了
    const alreadyPicked = existingRecord.participants.find(
      p => p.source === 'picked' && p.pickedBy === pickedByPlayerId
    )
    if (alreadyPicked) {
      return res.status(400).json({ success: false, error: '该玩家已经自选过了', code: 'ALREADY_PICKED' })
    }

    // 校验：pickedPlayerId 不能是已有的参与者
    const existingIds = new Set(existingRecord.participants.map(p => p.playerId))
    if (existingIds.has(pickedPlayerId)) {
      return res.status(400).json({ success: false, error: '该房客已被选中，请选择其他人', code: 'ALREADY_IN_PARTICIPANTS' })
    }

    // 校验：pickedPlayerId 必须是活跃房客（且非管理员）
    const pickedPlayer = await col.findOne({ gameId: 'bigbrother', id: pickedPlayerId, status: 'active', role: 'houseguest' })
    if (!pickedPlayer) {
      return res.status(400).json({ success: false, error: '所选房客不存在或已淘汰', code: 'PLAYER_NOT_FOUND' })
    }

    // 添加自选玩家到参与者列表
    existingRecord.participants.push({
      playerId: pickedPlayerId,
      playerName: pickedPlayer.name,
      avatar: pickedPlayer.avatar || null,
      source: 'picked',
      pickedBy: pickedByPlayerId
    })
    existingRecord.updatedAt = new Date().toISOString()
    await existingRecord.save()

    res.json({
      success: true,
      data: {
        ...existingRecord.toObject(),
        drawMode: 'houseguest_choice'
      }
    })
  } catch (e) {
    console.error(e)
    res.status(500).json({ success: false, error: '自选失败', code: 'SERVER_ERROR' })
  }
})

// POST /competition - 模拟否决权竞争（基于已抽取的参与者选赢家，仅在 veto_competition 阶段可操作）
router.post('/competition', async (req, res) => {
  try {
    const { minigameResult } = req.body || {}
    const season = await getCurrentSeason()
    if (season.currentStage !== 'veto_competition') {
      return res.status(400).json({ success: false, error: '当前不是否决权竞争阶段，无法操作', code: 'WRONG_STAGE' })
    }
    if (minigameResult && !minigameResult.winnerId) {
      return res.status(400).json({ success: false, error: '小游戏未产生胜者', code: 'INVALID_WINNER' })
    }
    const roundId = `round-${season.currentRound}`

    // 读取已有的否决权记录（必须已通过 /draw 抽取了参与者）
    const existingRecord = await BBVetoRecord.findOne({ gameId: 'bigbrother', roundId })
    if (!existingRecord || !existingRecord.participants || existingRecord.participants.length === 0) {
      return res.status(400).json({ success: false, error: '尚未抽取参与者，请先抽取', code: 'NO_PARTICIPANTS' })
    }
    if (existingRecord.winnerId) {
      return res.status(400).json({ success: false, error: '已经产生获胜者，无需重复竞争', code: 'ALREADY_COMPLETED' })
    }

    if (await vetoRetryPlayer(season)) {
      const { getCollection } = require('../../../config/db')
      const replay = await getCollection('BBMinigameReplay').findOne({
        gameId: 'bigbrother', roundIndex: season.currentRound, gameType: 'veto', minigameId: 'quick-math',
        status: 'finished', 'winner.playerId': minigameResult?.winnerId || null
      })
      const room = minigameResult?.roomId ? req.app.get('io')?.of('/bigbrother-minigame').getRoom(minigameResult.roomId) : null
      const confirmed = room?.status === 'finished' && room.roundIndex === season.currentRound
        && room.gameType === 'veto' && room.minigameId === 'quick-math' && room.winner?.playerId === minigameResult?.winnerId
      if (!minigameResult?.winnerId || (!replay?.winner && !confirmed)) {
        return res.status(400).json({ success: false, error: '本轮须完成快速算术 POV 后才能确定胜者' })
      }
    }
    // 如果有小游戏结果，使用小游戏产生的获胜者
    let winner
    if (minigameResult) {
      winner = existingRecord.participants.find(p => p.playerId === minigameResult.winnerId)
      if (!winner) {
        return res.status(400).json({ success: false, error: '小游戏获胜者不在参与者列表中', code: 'INVALID_WINNER' })
      }
      const { getAllGames } = require('../minigames/loadAll')
      const games = getAllGames()
      const game = games.find(g => g.id === minigameResult.minigameId)
      existingRecord.competitionName = game ? `${game.name}` : '小游戏竞争'
    } else {
      // 从已有参与者中随机选赢家
      winner = existingRecord.participants[Math.floor(Math.random() * existingRecord.participants.length)]
    }

    // 更新记录
    existingRecord.winnerId = winner.playerId
    existingRecord.winnerName = winner.playerName
    existingRecord.status = 'pending'
    existingRecord.updatedAt = new Date().toISOString()
    await existingRecord.save()

    res.json({
      success: true,
      data: {
        ...existingRecord.toObject(),
        participants: existingRecord.participants,
        drawMode: 'houseguest_choice'
      }
    })
  } catch (e) {
    console.error(e)
    res.status(500).json({ success: false, error: '否决权竞争失败', code: 'SERVER_ERROR' })
  }
})

// POST /use - 使用否决权（仅在 veto_ceremony 阶段可操作）
router.post('/use', auth, async (req, res) => {
  try {
    const { targetPlayerId, targetPlayerName } = req.body
    const season = await getCurrentSeason()
    if (season.currentStage !== 'veto_ceremony') {
      return res.status(400).json({ success: false, error: '当前不是否决权会议阶段，无法操作', code: 'WRONG_STAGE' })
    }
    const roundId = `round-${season.currentRound}`
    const { getCollection } = require('../../../config/db')
    // 更新否决权记录
    const vetoCol = getCollection('BBVetoRecord')
    const record = await vetoCol.findOne({ gameId: 'bigbrother', roundId })
    if (!record) return res.status(404).json({ success: false, error: '否决权记录不存在', code: 'NOT_FOUND' })
    if (enabled(season, 'veto_trustee')) {
      const holder = (await loadRoundTwist(season)).trusteeId || record?.winnerId
      if (!holder || (req.user.role !== 'admin' && req.user.userId !== holder)) {
        return res.status(403).json({ success: false, error: '只有本轮 POV 决定权持有者可以操作' })
      }
      if (['used', 'skipped'].includes(record?.status)) return res.status(409).json({ success: false, error: 'POV 决定已提交' })
    }
    if (!record.ceremony?.started) {
      return res.status(400).json({ success: false, error: '请等待管理员点击「仪式开始」', code: 'CEREMONY_NOT_STARTED' })
    }

    if (enabled(season, 'veto_trustee')) {
      const currentNominees = await getCollection('BBNomination').findOne({ gameId: 'bigbrother', roundId })
      if (!currentNominees?.nomineeIds?.includes(targetPlayerId)) {
        return res.status(400).json({ success: false, error: 'POV 只能救下当前提名者' })
      }
    }

    // Twist #1 回旋镖护符：使用时所有被提名者全救
    const roundConfigs = season.roundConfigs || []
    const isBoomerang = hasTwist(season.currentRound, 'boomerang_pendant', season.twistConfigs, roundConfigs)

    await vetoCol.updateOne(
      { gameId: 'bigbrother', roundId },
      { $set: { used: true, status: 'used', usedOnPlayerId: targetPlayerId, usedOnPlayerName: targetPlayerName, updatedAt: new Date().toISOString() } }
    )

    // POV 获得者发言：决定使用否决权 + 提示 HOH 选择替补
    try {
      const vetoRec = await vetoCol.findOne({ gameId: 'bigbrother', roundId })
      if (vetoRec) {
        const ceremony = ensureCeremony(vetoRec)
        if (!ceremony.messages.some(m => m.type === 'decision')) {
          const nm = targetPlayerName || '被提名者'
          const draftUse = (ceremony.drafts?.use || '').trim()
          if (draftUse) {
            const speech = draftUse.replace(/\{name\}|\{nominee\}|\{被提名者\}/g, nm)
            ceremony.messages.push({ playerId: vetoRec.winnerId, playerName: vetoRec.winnerName, text: speech, type: 'decision', at: new Date().toISOString() })
            await vetoCol.updateOne({ gameId: 'bigbrother', roundId }, { $set: { ceremony, updatedAt: new Date().toISOString() } })
            try { await postRoomMessage('living_room', { senderId: vetoRec.winnerId, senderName: vetoRec.winnerName, content: speech }) } catch (e) { /* ignore */ }
          } else {
            ceremony.messages.push({ playerId: vetoRec.winnerId, playerName: vetoRec.winnerName, text: `我决定对${nm}使用POV`, type: 'decision', at: new Date().toISOString() })
            ceremony.messages.push({ playerId: vetoRec.winnerId, playerName: vetoRec.winnerName, text: `因为我对${nm}使用了POV，所以HOH需要选择1名其他房客进行替补。`, type: 'decision', at: new Date().toISOString() })
            await vetoCol.updateOne({ gameId: 'bigbrother', roundId }, { $set: { ceremony, updatedAt: new Date().toISOString() } })
            try { await postRoomMessage('living_room', { senderId: vetoRec.winnerId, senderName: vetoRec.winnerName, content: `我决定对${nm}使用POV。因为我对${nm}使用了POV，所以HOH需要选择1名其他房客进行替补。` }) } catch (e) { /* ignore */ }
          }
          broadcastBBGame('bb:veto-ceremony', { roundId, ceremony })
        }
      }
    } catch (e) { /* ignore */ }

    const nomCol = getCollection('BBNomination')
    const nominationDoc = await nomCol.findOne({ gameId: 'bigbrother', roundId })

    // 记录使用前的提名名单，供「撤销 POV 决策」还原
    if (nominationDoc) {
      await vetoCol.updateOne(
        { gameId: 'bigbrother', roundId },
        { $set: { priorNomineeIds: nominationDoc.nomineeIds || [], priorNomineeNames: nominationDoc.nomineeNames || [], updatedAt: new Date().toISOString() } }
      )
    }

    if (nominationDoc) {
      if (isBoomerang) {
        // 回旋镖护符：清空所有被提名人，HOH 需重新提名全部人
        await nomCol.updateOne(
          { gameId: 'bigbrother', roundId },
          { $set: { nomineeIds: [], nomineeNames: [], vetoUsed: true, updatedAt: new Date().toISOString() } }
        )
        res.json({
          success: true,
          data: { used: true, targetPlayerId, targetPlayerName, saved: true, boomerang: true, message: '回旋镖护符生效！所有被提名者全部获救，HOH 需重新提名全部人' }
        })
      } else {
        // 普通否决权：从提名名单中移除被拯救者
        if (nominationDoc.nomineeIds) {
          const savedIdx = nominationDoc.nomineeIds.indexOf(targetPlayerId)
          if (savedIdx !== -1) {
            const newNomineeIds = nominationDoc.nomineeIds.filter(id => id !== targetPlayerId)
            const newNomineeNames = nominationDoc.nomineeNames.filter((_, i) => i !== savedIdx)
            await nomCol.updateOne(
              { gameId: 'bigbrother', roundId },
              { $set: { nomineeIds: newNomineeIds, nomineeNames: newNomineeNames, vetoUsed: true, updatedAt: new Date().toISOString() } }
            )
          }
        }
        res.json({ success: true, data: { used: true, targetPlayerId, targetPlayerName, saved: true } })
      }
    } else {
      res.json({ success: true, data: { used: true, targetPlayerId, targetPlayerName, saved: false, message: '提名记录不存在' } })
    }
  } catch (e) {
    console.error(e)
    res.status(500).json({ success: false, error: '使用否决权失败', code: 'SERVER_ERROR' })
  }
})

// POST /skip - 不使用否决权（仅在 veto_ceremony 阶段可操作）
router.post('/skip', auth, async (req, res) => {
  try {
    const season = await getCurrentSeason()
    if (season.currentStage !== 'veto_ceremony') {
      return res.status(400).json({ success: false, error: '当前不是否决权会议阶段，无法操作', code: 'WRONG_STAGE' })
    }
    const record = await BBVetoRecord.findOne({ gameId: 'bigbrother', roundId: `round-${season.currentRound}` })
    if (enabled(season, 'veto_trustee')) {
      const holder = (await loadRoundTwist(season)).trusteeId || record?.winnerId
      if (!holder || (req.user.role !== 'admin' && req.user.userId !== holder)) {
        return res.status(403).json({ success: false, error: '只有本轮 POV 决定权持有者可以操作' })
      }
      if (['used', 'skipped'].includes(record?.status)) return res.status(409).json({ success: false, error: 'POV 决定已提交' })
    }
    if (record && !record.ceremony?.started) {
      return res.status(400).json({ success: false, error: '请等待管理员点击「仪式开始」', code: 'CEREMONY_NOT_STARTED' })
    }
    if (record) {
      record.used = false
      record.status = 'skipped'
      // 未使用否决权：POV 获得者先发言「我决定不使用POV」
      const ceremony = ensureCeremony(record)
      if (!ceremony.messages.some(m => m.type === 'decision')) {
        const speech = (ceremony.drafts?.skip || '').trim() || '我决定不使用POV'
        ceremony.messages.push({ playerId: record.winnerId, playerName: record.winnerName, text: speech, type: 'decision', at: new Date().toISOString() })
        try { await postRoomMessage('living_room', { senderId: record.winnerId, senderName: record.winnerName, content: speech }) } catch (e) { /* ignore */ }
      }
      record.updatedAt = new Date().toISOString()
      await record.save()
      broadcastBBGame('bb:veto-ceremony', { roundId: `round-${season.currentRound}`, ceremony: record.ceremony })
    }
    res.json({ success: true, data: record ? record.toObject() : null })
  } catch (e) {
    console.error(e)
    res.status(500).json({ success: false, error: '跳过否决权失败', code: 'SERVER_ERROR' })
  }
})

// GET /history - 获取否决权历史
router.get('/history', async (req, res) => {
  try {
    const { getCollection } = require('../../../config/db')
    const col = getCollection('BBVetoRecord')
    const docs = await col.find({ gameId: 'bigbrother' }).sort({ createdAt: -1 }).toArray()
    const records = docs.map(d => new BBVetoRecord(d).toObject())
    res.json({ success: true, data: records })
  } catch (e) {
    console.error(e)
    res.status(500).json({ success: false, error: '获取否决权历史失败', code: 'SERVER_ERROR' })
  }
})

// GET /pickable - 获取当前用户可自选的房客列表（仅 veto_competition 阶段）
router.get('/pickable', auth, async (req, res) => {
  try {
    const season = await getCurrentSeason()
    if (season.currentStage !== 'veto_competition') {
      return res.json({ success: true, data: { canPick: false, pickablePlayers: [] } })
    }
    const roundId = `round-${season.currentRound}`

    const { getCollection } = require('../../../config/db')
    const col = getCollection('BBHouseguest')

    // 获取当前否决权记录
    const existingRecord = await BBVetoRecord.findOne({ gameId: 'bigbrother', roundId })
    if (!existingRecord || !existingRecord.participants || existingRecord.participants.length === 0) {
      return res.json({ success: true, data: { canPick: false, pickablePlayers: [] } })
    }

    // 获取 HOH 和提名者
    const hohCol = getCollection('BBHohRecord')
    const nomCol = getCollection('BBNomination')
    const currentHoh = await hohCol.findOne({ gameId: 'bigbrother', roundId })
    const nominationDoc = await nomCol.findOne({ gameId: 'bigbrother', roundId })
    const hohId = currentHoh?.winnerId || null
    const nomineeIds = nominationDoc?.nomineeIds || []

    // 当前用户
    const userId = req.user?.userId
    if (!userId) {
      return res.json({ success: true, data: { canPick: false, pickablePlayers: [] } })
    }

    // 检查当前用户是否为可自选的 HOH/被抽中的提名者
    const myPart = existingRecord.participants.find(p => p.playerId === userId)
    if (!myPart || (myPart.source !== 'drawn' && !myPart.selfPickEligible)) {
      return res.json({ success: true, data: { canPick: false, pickablePlayers: [] } })
    }
    if (userId !== hohId && !nomineeIds.includes(userId)) {
      return res.json({ success: true, data: { canPick: false, pickablePlayers: [] } })
    }
    // 已经自选过了
    const alreadyPicked = existingRecord.participants.find(p => p.source === 'picked' && p.pickedBy === userId)
    if (alreadyPicked) {
      return res.json({ success: true, data: { canPick: false, pickablePlayers: [] } })
    }
    // 已有获胜者
    if (existingRecord.winnerId) {
      return res.json({ success: true, data: { canPick: false, pickablePlayers: [] } })
    }
    // 抽卡模式下：必须等全部抽卡结束，才进入房客自选环节
    if (existingRecord.cardDraw) {
      const cd = existingRecord.cardDraw
      const done = (cd.drawerIndex || 0) >= (cd.drawerOrder || []).length
      if (!done) {
        return res.json({ success: true, data: { canPick: false, pickablePlayers: [], waitingDraw: true } })
      }
    }

    // 可选池：活跃房客 - 已参与者
    const allActive = await col.find({ gameId: 'bigbrother', status: 'active', role: 'houseguest' }).toArray()
    const participantIds = new Set(existingRecord.participants.map(p => p.playerId))
    const pickablePlayers = allActive
      .filter(h => !participantIds.has(h.id))
      .map(h => ({ playerId: h.id, playerName: h.name }))

    res.json({
      success: true,
      data: {
        canPick: true,
        role: userId === hohId ? 'hoh' : 'nominee',
        pickablePlayers
      }
    })
  } catch (e) {
    console.error(e)
    res.status(500).json({ success: false, error: '获取可选房客失败', code: 'SERVER_ERROR' })
  }
})

// ===== POV 抽卡环节（存活人数 > 6 时） =====
// 实际逻辑在 vetoCardService，同时供 WebSocket 事件调用，保证实时同步无需刷新

// POST /card-deal - 发牌
router.post('/card-deal', auth, async (req, res) => {
  const result = await dealVetoCards()
  if (!result.success) return res.status(400).json(result)
  res.json(result)
})

// POST /card-draw - 当前抽卡者翻一张牌
router.post('/card-draw', auth, async (req, res) => {
  const isAdmin = req.user?.role === 'admin'
  const result = await drawVetoCard(req.user?.userId, isAdmin)
  if (!result.success) return res.status(400).json(result)
  res.json(result)
})

// ===== POV 仪式（否决权会议） =====

function ensureCeremony(record) {
  if (!record.ceremony) {
    record.ceremony = { started: false, openingSpoken: false, closingSpoken: false, messages: [] }
  }
  if (!Array.isArray(record.ceremony.messages)) record.ceremony.messages = []
  if (!record.ceremony.drafts || typeof record.ceremony.drafts !== 'object') {
    record.ceremony.drafts = { opening: '', use: '', skip: '', closing: '' }
  }
  for (const key of ['opening', 'use', 'skip', 'closing']) {
    if (typeof record.ceremony.drafts[key] !== 'string') record.ceremony.drafts[key] = ''
  }
  return record.ceremony
}

// POST /drafts - POV 获得者编辑自己的仪式发言稿（仪式开始前后均可修改）
router.post('/drafts', auth, async (req, res) => {
  try {
    const season = await getCurrentSeason()
    const roundId = `round-${season.currentRound}`
    const record = await BBVetoRecord.findOne({ gameId: 'bigbrother', roundId })
    if (!record) return res.status(404).json({ success: false, error: '否决权记录不存在', code: 'NOT_FOUND' })
    const isAdmin = req.user?.role === 'admin'
    if (!isAdmin && req.user?.userId !== record.winnerId) {
      return res.status(403).json({ success: false, error: '只有 POV 获得者可以编辑发言稿' })
    }
    if (!record.winnerId) {
      return res.status(400).json({ success: false, error: '尚未产生 POV 获得者', code: 'NO_WINNER' })
    }
    const { drafts } = req.body || {}
    const ceremony = ensureCeremony(record)
    for (const key of ['opening', 'use', 'skip', 'closing']) {
      if (typeof drafts?.[key] === 'string') ceremony.drafts[key] = drafts[key]
    }
    record.updatedAt = new Date().toISOString()
    await record.save()
    broadcastBBGame('bb:veto-ceremony', { roundId, ceremony })
    res.json({ success: true, data: record.toObject() })
  } catch (e) {
    console.error(e)
    res.status(500).json({ success: false, error: '保存发言稿失败', code: 'SERVER_ERROR' })
  }
})

// POST /ceremony-start - 开始 POV 仪式：把在线玩家移动到客厅
router.post('/ceremony-start', auth, async (req, res) => {
  try {
    const season = await getCurrentSeason()
    const roundId = `round-${season.currentRound}`
    const record = await BBVetoRecord.findOne({ gameId: 'bigbrother', roundId })
    if (!record) return res.status(404).json({ success: false, error: '否决权记录不存在', code: 'NOT_FOUND' })
    if (req.user?.role !== 'admin') {
      return res.status(403).json({ success: false, error: '只有管理员可以开始仪式', code: 'ADMIN_ONLY' })
    }
    const ceremony = ensureCeremony(record)
    ceremony.started = true
    record.updatedAt = new Date().toISOString()
    await record.save()
    try { await moveAllToRoom('living_room', 'POV 仪式开始') } catch (e) { /* ignore */ }
    broadcastBBGame('bb:veto-ceremony', { roundId, ceremony })
    res.json({ success: true, data: record.toObject() })
  } catch (e) {
    console.error(e)
    res.status(500).json({ success: false, error: '开始 POV 仪式失败', code: 'SERVER_ERROR' })
  }
})

// POST /speech - POV 获得者发言（opening 开场 / closing 结束）
router.post('/speech', auth, async (req, res) => {
  try {
    const { phase, text } = req.body || {}
    const season = await getCurrentSeason()
    const roundId = `round-${season.currentRound}`
    const record = await BBVetoRecord.findOne({ gameId: 'bigbrother', roundId })
    if (!record) return res.status(404).json({ success: false, error: '否决权记录不存在', code: 'NOT_FOUND' })
    const isAdmin = req.user?.role === 'admin'
    if (!isAdmin && req.user?.userId !== record.winnerId) {
      return res.status(403).json({ success: false, error: '只有 POV 获得者可以发言' })
    }
    const ceremony = ensureCeremony(record)
    if (!ceremony.started) {
      return res.status(400).json({ success: false, error: '请等待管理员点击「仪式开始」', code: 'CEREMONY_NOT_STARTED' })
    }
    if (phase === 'opening' && ceremony.openingSpoken) {
      return res.status(400).json({ success: false, error: '开场发言已发表', code: 'ALREADY_SPOKEN' })
    }
    if (phase === 'closing' && ceremony.closingSpoken) {
      return res.status(400).json({ success: false, error: '结束发言已发表', code: 'ALREADY_SPOKEN' })
    }
    let content = text && String(text).trim() ? String(text).trim() : ''
    if (!content) {
      const draft = phase === 'opening' ? ceremony.drafts?.opening : ceremony.drafts?.closing
      content = (draft || '').trim() || (phase === 'opening'
        ? '现在是POV仪式，我作为否决权获得者，将决定是否使用否决权。'
        : 'POV仪式结束。')
    }
    ceremony.messages.push({ playerId: record.winnerId, playerName: record.winnerName, text: content, type: phase || 'speech', at: new Date().toISOString() })
    if (phase === 'opening') ceremony.openingSpoken = true
    if (phase === 'closing') ceremony.closingSpoken = true
    record.updatedAt = new Date().toISOString()
    await record.save()
    try { await postRoomMessage('living_room', { senderId: record.winnerId, senderName: record.winnerName, content }) } catch (e) { /* ignore */ }
    broadcastBBGame('bb:veto-ceremony', { roundId, ceremony })
    res.json({ success: true, data: record.toObject() })
  } catch (e) {
    console.error(e)
    res.status(500).json({ success: false, error: '发言失败', code: 'SERVER_ERROR' })
  }
})

// POST /undo-competition - 撤销 POV 产生（清空获胜者，回到否决权竞争阶段）
router.post('/undo-competition', auth, async (req, res) => {
  try {
    const season = await getCurrentSeason()
    const roundId = `round-${season.currentRound}`
    const { getCollection } = require('../../../config/db')
    const vetoCol = getCollection('BBVetoRecord')
    const rec = await vetoCol.findOne({ gameId: 'bigbrother', roundId })
    if (!rec) return res.status(404).json({ success: false, error: '否决权记录不存在', code: 'NOT_FOUND' })
    // 若已使用否决权，先还原提名名单
    if (rec.used && Array.isArray(rec.priorNomineeIds)) {
      await getCollection('BBNomination').updateOne(
        { gameId: 'bigbrother', roundId },
        { $set: { nomineeIds: rec.priorNomineeIds, nomineeNames: rec.priorNomineeNames || [], vetoUsed: false, replacementNomineeId: null, replacementNomineeName: '', updatedAt: new Date().toISOString() } }
      )
    }
    await vetoCol.updateOne(
      { gameId: 'bigbrother', roundId },
      { $set: { winnerId: null, winnerName: '', status: 'pending', used: false, usedOnPlayerId: null, usedOnPlayerName: '', ceremony: null, priorNomineeIds: null, priorNomineeNames: null, updatedAt: new Date().toISOString() } }
    )
    season.currentStage = 'veto_competition'
    season.updatedAt = new Date().toISOString()
    await season.save()
    res.json({ success: true, data: null })
  } catch (e) {
    console.error(e)
    res.status(500).json({ success: false, error: '撤销 POV 产生失败', code: 'SERVER_ERROR' })
  }
})

// POST /undo-decision - 撤销 POV 决策（使用/不使用），回到否决权会议阶段
router.post('/undo-decision', auth, async (req, res) => {
  try {
    const season = await getCurrentSeason()
    const roundId = `round-${season.currentRound}`
    const { getCollection } = require('../../../config/db')
    const vetoCol = getCollection('BBVetoRecord')
    const rec = await vetoCol.findOne({ gameId: 'bigbrother', roundId })
    if (!rec) return res.status(404).json({ success: false, error: '否决权记录不存在', code: 'NOT_FOUND' })
    const nomCol = getCollection('BBNomination')
    if (Array.isArray(rec.priorNomineeIds)) {
      await nomCol.updateOne(
        { gameId: 'bigbrother', roundId },
        { $set: { nomineeIds: rec.priorNomineeIds, nomineeNames: rec.priorNomineeNames || [], vetoUsed: false, replacementNomineeId: null, replacementNomineeName: '', updatedAt: new Date().toISOString() } }
      )
    } else if (rec.usedOnPlayerId) {
      await nomCol.updateOne(
        { gameId: 'bigbrother', roundId },
        { $push: { nomineeIds: rec.usedOnPlayerId, nomineeNames: rec.usedOnPlayerName }, $set: { vetoUsed: false, replacementNomineeId: null, replacementNomineeName: '', updatedAt: new Date().toISOString() } }
      )
    }
    const ceremony = rec.ceremony || {}
    ceremony.messages = (ceremony.messages || []).filter(m => m.type !== 'decision' && m.type !== 'closing' && m.type !== 'hoh')
    ceremony.closingSpoken = false
    await vetoCol.updateOne(
      { gameId: 'bigbrother', roundId },
      { $set: { used: false, status: 'pending', usedOnPlayerId: null, usedOnPlayerName: '', ceremony, priorNomineeIds: null, priorNomineeNames: null, updatedAt: new Date().toISOString() } }
    )
    season.currentStage = 'veto_ceremony'
    season.updatedAt = new Date().toISOString()
    await season.save()
    res.json({ success: true, data: null })
  } catch (e) {
    console.error(e)
    res.status(500).json({ success: false, error: '撤销 POV 决策失败', code: 'SERVER_ERROR' })
  }
})

module.exports = router
