const BaseModel = require('../../../models/BaseModel')

/**
 * 历史赛季归档元数据。
 * 归档的完整数据按文档拆分存放在 BBArchiveRecord 集合中（archiveId + collection + data），
 * 避免单个文档超过 MongoDB 16MB 限制。
 */
class BBSeasonArchive extends BaseModel {
  constructor(data) {
    super('BBSeasonArchive')
    this.id = data?.id || null
    this.name = data?.name || ''
    this.seasonId = data?.seasonId || null
    this.seasonName = data?.seasonName || ''
    this.archivedAt = data?.archivedAt || new Date().toISOString()
    this.archivedBy = data?.archivedBy || ''
    // 赛季概要：冠军、亚军、轮次、人数等
    this.summary = data?.summary || {}
    // 各集合归档数量
    this.counts = data?.counts || {}
    this.gameId = data?.gameId || 'bigbrother'
    this.createdAt = data?.createdAt || new Date().toISOString()
    this.updatedAt = data?.updatedAt || new Date().toISOString()
  }

  toObject() {
    const obj = { ...this }
    delete obj._id
    delete obj.collectionName
    return obj
  }

  save() { return super.save(this) }

  static findOne(query) { return new BBSeasonArchive().findOne(query) }
  static find(query = {}) { return new BBSeasonArchive().find(query) }
  static deleteOne(query = {}) { return new BBSeasonArchive().deleteOne(query) }
  static deleteMany(query = {}) { return new BBSeasonArchive().deleteMany(query) }
  static countDocuments(query = {}) { return new BBSeasonArchive().countDocuments(query) }
}

module.exports = BBSeasonArchive
