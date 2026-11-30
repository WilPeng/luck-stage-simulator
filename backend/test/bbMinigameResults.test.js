const assert = require('node:assert/strict')
const test = require('node:test')
const { getGame } = require('../src/games/bigbrother/minigames/loadAll')

test('实力大挑战将答对者的选手 ID 交给比赛房间结算', () => {
  const game = getGame('power-challenge')
  const players = [
    { playerId: 'p1', playerName: '选手甲' },
    { playerId: 'p2', playerName: '选手乙' }
  ]
  const state = game.init(players, {
    questions: [{ id: 'q1', text: '测试问题', options: ['A', 'B'], correctAnswer: 'A' }]
  })
  state.status = 'playing'

  assert.deepEqual(game.getWinners(state), [])
  const result = game.handleAction(state, 'p2', {
    type: 'answer', questionId: 'q1', selectedOption: 'A'
  })

  assert.equal(result.finished, true)
  assert.equal(game.computeWinner(state), 'p2')
  assert.deepEqual(game.getWinners(state), ['p2'])
  assert.deepEqual(game.getState(state, 'p1').winners, [
    { playerId: 'p2', playerName: '选手乙', questionId: 'q1' }
  ])
})
