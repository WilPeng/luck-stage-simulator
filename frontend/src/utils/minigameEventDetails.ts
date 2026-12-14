const labels = {
  round: '回合',
  answer: '提交答案',
  expectedAnswer: '正确答案',
  correctAnswer: '正确答案',
  estimate: '估算',
  decision: '决定',
  score: '得分',
  points: '本次得分',
  totalScore: '累计得分',
  hp: '剩余生命',
  lives: '剩余生命',
  elapsed: '用时（毫秒）',
  timeMs: '用时（毫秒）',
} as const

export function minigameEventDetails(data: unknown) {
  if (!data || typeof data !== 'object') return []
  const event = data as Record<string, unknown>

  return Object.entries(labels).flatMap(([key, label]) => {
    const value = event[key]
    return typeof value === 'number' || (typeof value === 'string' && value.trim())
      ? [{ key, label, value }]
      : []
  })
}
