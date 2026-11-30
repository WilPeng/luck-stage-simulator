const mongoose = require('mongoose')

// Big Brother 集合列表
const COLLECTIONS = [
  'BBHouseguest',     // 房客/管理员
  'BBSeason',         // 赛季
  'BBRoundTwist',     // 每轮追加赛制状态
  'BBRound',          // 轮次
  'BBHohRecord',      // HOH 记录
  'BBNomination',     // 提名
  'BBVetoRecord',     // 否决权记录
  'BBEvictionVote',   // 淘汰投票
  'BBEviction',       // 淘汰结果
  'BBChatMessage',    // 聊天消息
  'BBOperationLog',   // 操作日志
  'BBSerpentMark',    // 毒蛇标记 twist
  'BBChampionVote',   // 冠军投票（终局）
  'BBHouseRoom',      // House 房间配置
  'BBHousePassage',   // House 通道配置
  'BBHouseDoor',      // House 门状态
  'BBPlayerLocation', // 玩家当前位置
  'BBLocationHistory',// 玩家位置历史（消息可见性核心）
  'BBSleepRecord',    // 睡眠时间段记录（睡眠期间聊天不可见）
  'BBCustomGame',     // 自定义游戏
  'BBGameLibrary',    // 游戏库排序 / 文件夹
  'BBPowerChallenge', // 实力大挑战题目池
  'BBMinigameReplay', // 小游戏对局回放/复盘
  'BBBroadcast',      // 管理员广播记录
  'BBJuryQA',         // 陪审团问答（冠军投票前）
  'BBSeasonArchive',  // 历史赛季归档元数据
  'BBArchiveRecord'   // 历史赛季归档数据（按文档拆分存储）
]

let connected = false

const initStore = async () => {
  const mongoUri = process.env.MONGODB_URI

  if (!mongoUri) {
    throw new Error('MONGODB_URI is required')
  }

  if (connected) return mongoose.connection

  await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 5000
  })
  connected = true
  console.log(`Connected to MongoDB: ${mongoose.connection.name}`)

  return mongoose.connection
}

const getCollection = (collectionName) => {
  if (!COLLECTIONS.includes(collectionName)) {
    throw new Error(`Unknown collection: ${collectionName}`)
  }

  if (!mongoose.connection.db) {
    throw new Error('Database is not connected. Call initStore() before using models.')
  }

  return mongoose.connection.db.collection(collectionName)
}

const saveStore = async () => {}

const closeStore = async () => {
  if (connected) {
    await mongoose.connection.close()
    connected = false
  }
}

module.exports = {
  initStore,
  saveStore,
  closeStore,
  getCollection
}
