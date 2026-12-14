<template>
  <div class="bb-finale-player wb-page">
    <header class="page-header wb-header">
      <div class="wb-heading">
        <h1>终局</h1>
        <div class="wb-meta">
          <span v-if="isFinal3" class="stage-tag">F3 终局 · 第{{ roundNum }}周</span>
          <span v-else-if="isChampionVote" class="stage-tag champ">冠军投票</span>
        </div>
      </div>
    </header>

    <!-- 陪审团问答（FTC 确定后即可进行，决赛二人与陪审团参与） -->
    <div class="wb-endgame-board">

      <!-- F3：参与小游戏 -->
      <template v-if="isFinal3">
        <section class="finale-round-overview wb-panel">
          <h2>三场终局</h2>
          <ol class="f3-progress" aria-label="三场终局进度">
            <li v-for="r in [1, 2, 3]" :key="r" class="f3-round" :class="{ done: !!final3Winners[String(r)] }">
              <div class="f3-round-label">第 {{ r }} 场</div>
              <div class="f3-round-winner">{{ final3Winners[String(r)]?.name || '待决出' }}</div>
            </li>
          </ol>
        </section>
        <section class="finale-player-floor" aria-label="当前终局操作">
          <div v-if="iAmFhoh && round3Done && !finalTwo.length" class="fhoh-pick wb-panel">
            <div class="fhoh-title">你是最终 HOH（FHOH）</div>
            <p class="fhoh-desc">请选择一位选手与你一同进入决赛（另一位将成为最后一位陪审员）。</p>
            <div class="fhoh-candidates">
              <button v-for="p in pickCandidates" :key="p.playerId" class="fhoh-candidate" @click="pickPartner(p)">
                <span class="fhoh-avatar">{{ p.name.charAt(0) }}</span>
                <span class="fhoh-name">{{ p.name }}</span>
              </button>
            </div>
          </div>
          <div v-else-if="iAmFhoh && finalTwo.length === 2" class="fhoh-pick done wb-panel">
            <div class="fhoh-title">你已选择进入决赛</div>
            <p class="fhoh-desc">决赛二人：{{ finalTwo.map(f => f.playerName).join(' vs ') }}</p>
          </div>
          <div v-if="showLobby" class="minigame-section">
            <MinigameLobby :roomId="activeRoom.roomId" :gameTitle="activeRoom.minigameName"
              :rules="activeRoom.options?.rules || ''"
              :participants="activeRoom.participants" :myId="myId" />
          </div>
          <div v-else-if="activeRoom && inMe(activeRoom)" class="minigame-section">
            <div class="game-stage-tip">第 {{ currentGameStageText }} 场挑战</div>
            <component :is="gameComponent" :roomId="activeRoom.roomId"
              :participants="activeRoom.participants" :gameTitle="activeRoom.minigameName" @finished="onMinigameFinished" />
          </div>
          <MinigameSpectatorPanel v-else-if="activeRoom?.spectatorState"
            :title="activeRoom.minigameName" :game-id="activeRoom.minigameId"
            :status="activeRoom.status" :players="activeRoom.spectatorState" />
          <div v-else-if="!iAmFhoh || (round3Done && finalTwo.length)" class="pending-card">
            <div class="pending-icon"><BBIcon name="game" /></div>
            <div class="pending-title">等待下一场挑战</div>
            <div class="pending-desc">管理员正在安排 F3 小游戏，请耐心等待</div>
          </div>
        </section>
      </template>

      <!-- 冠军投票 / 冠军揭晓 -->
      <template v-else-if="isChampionVote">
        <section class="finale-player-floor" aria-label="冠军投票和结果">
          <div v-if="championWinner" class="champion-result">
            <BBIcon name="trophy" /> 冠军：{{ championWinner.name }}
          </div>
          <div v-else-if="finalTwo.length === 2" class="vote-section wb-panel">
            <h2 class="vote-title">陪审团冠军投票</h2>
            <template v-if="!eg?.championVotingOpen">
              <p class="note">投票尚未开启。符合条件的选手可以先参与陪审团问答。</p>
            </template>
            <template v-else>
              <p v-if="isFinalist" class="note">你是决赛选手，无需投票。</p>
              <p v-else-if="!isJury" class="note">只有陪审团成员可以投冠军票。</p>

              <div class="finalist-cards">
                <button type="button" v-for="p in finalTwo" :key="p.playerId"
                  class="finalist-card" :aria-pressed="myVote?.targetId === p.playerId" :class="{ chosen: myVote?.targetId === p.playerId }"
                  @click="askVote(p)">
                  <div class="finalist-avatar">{{ p.playerName.charAt(0) }}</div>
                  <div class="finalist-name">{{ p.playerName }}</div>
                  <div class="finalist-action">
                    {{ myVote?.targetId === p.playerId ? '已投给该选手' : myVote ? '投票已提交' : isJury ? '投给这位选手' : '决赛选手' }}
                  </div>
                </button>
              </div>
            </template>
          </div>
          <div v-else class="pending-card">
            <div class="pending-title">决赛二人尚未确定</div>
          </div>
          <div v-if="revealSegments.length" class="reveal-panel wb-panel">
            <div class="reveal-title"><BBIcon name="trophy" /> 冠军揭晓</div>
            <TransitionGroup name="reveal" tag="div" class="reveal-lines">
              <div v-for="(seg, i) in revealSegments" :key="seg.juryId || `champ-${i}`"
                class="reveal-line" :class="{ champion: seg.kind === 'champion' }">
                {{ seg.text }}
              </div>
            </TransitionGroup>
          </div>
        </section>
      </template>

      <div v-else class="pending-card">
        <div class="pending-title">当前不是终局阶段</div>
      </div>

      <JuryQA v-if="finalTwo.length === 2 && (isJury || isFinalist)" :isJury="isJury" :isFinalist="isFinalist" :large="true" />
    </div>

    <!-- 投票确认弹窗 -->
    <div v-if="confirmTarget" class="confirm-mask" @click.self="confirmTarget = null">
      <div class="confirm-box">
        <div class="confirm-text">确定要把冠军票投给 <b>{{ confirmTarget.playerName }}</b> 吗？</div>
        <div class="confirm-note">投票后不可更改。</div>
        <div class="confirm-actions">
          <button class="btn-cancel" @click="confirmTarget = null">取消</button>
          <button class="btn-ok" @click="confirmVote">确认投票</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, markRaw, type Component } from 'vue'
import { useBbAuthStore } from '../../../stores/bbAuthStore'
import { useBbSeasonStore } from '../../../stores/bbSeasonStore'
import { useBbRefresh } from '../../../composables/useBbRefresh'
import { bbGetEndgameStatus, bbChampionVote, bbFhohPick } from '../../../services/bbApi'
import { bbGetActiveMinigameRoom } from '../../../services/bbApi'
import ClickSpeedGame from '../../../components/bigbrother/minigames/ClickSpeedGame.vue'
import MemoryMatchGame from '../../../components/bigbrother/minigames/MemoryMatchGame.vue'
import QuickMathGame from '../../../components/bigbrother/minigames/QuickMathGame.vue'
import BalanceBarGame from '../../../components/bigbrother/minigames/BalanceBarGame.vue'
import DiceDuelGame from '../../../components/bigbrother/minigames/DiceDuelGame.vue'
import KlotskiGame from '../../../components/bigbrother/minigames/KlotskiGame.vue'
import SwingPointerGame from '../../../components/bigbrother/minigames/SwingPointerGame.vue'
import MinorityGame from '../../../components/bigbrother/minigames/MinorityGame.vue'
import SpotDifferenceGame from '../../../components/bigbrother/minigames/SpotDifferenceGame.vue'
import ReactionGame from '../../../components/bigbrother/minigames/ReactionGame.vue'
import SequenceMemoryGame from '../../../components/bigbrother/minigames/SequenceMemoryGame.vue'
import JigsawGame from '../../../components/bigbrother/minigames/JigsawGame.vue'
import MissingNumberGame from '../../../components/bigbrother/minigames/MissingNumberGame.vue'
import AbracaGame from '../../../components/bigbrother/minigames/AbracaGame.vue'
import DescribeGuessGame from '../../../components/bigbrother/minigames/DescribeGuessGame.vue'
import StayOrFoldGame from '../../../components/bigbrother/minigames/StayOrFold.vue'
import CatchMistressGame from '../../../components/bigbrother/minigames/CatchMistress.vue'
import GermanHeartGame from '../../../components/bigbrother/minigames/GermanHeartGame.vue'
import NumberDivinationGame from '../../../components/bigbrother/minigames/NumberDivinationGame.vue'
import Poker17Game from '../../../components/bigbrother/minigames/Poker17Game.vue'
import PoisonDrinkGame from '../../../components/bigbrother/minigames/PoisonDrinkGame.vue'
import MarbleScoreGame from '../../../components/bigbrother/minigames/MarbleScoreGame.vue'
import OtevGame from '../../../components/bigbrother/minigames/OtevGame.vue'
import HideAndGoVetoGame from '../../../components/bigbrother/minigames/HideAndGoVeto.vue'
import CustomGamePlayer from '../../../components/bigbrother/minigames/CustomGamePlayer.vue'
import MinigameLobby from '../../../components/bigbrother/MinigameLobby.vue'
import MinigameSpectatorPanel from '../../../components/bigbrother/MinigameSpectatorPanel.vue'
import JuryQA from '../../../components/bigbrother/JuryQA.vue'
import type { MinigameRoom, BBEndgameStatus } from '../../../types/bigbrother'

const authStore = useBbAuthStore()
const seasonStore = useBbSeasonStore()

const myId = computed(() => authStore.currentUser?.id || '')
const activeRoom = ref<MinigameRoom | null>(null)
const gameComponent = ref<Component | null>(null)
const eg = ref<BBEndgameStatus | null>(null)
const myVote = ref<{ targetId: string; targetName: string } | null>(null)
const confirmTarget = ref<{ playerId: string; playerName: string } | null>(null)

const roundNum = computed(() => seasonStore.currentRoundNumber)
const isFinal3 = computed(() => seasonStore.currentStage === 'final3')
const isChampionVote = computed(() => seasonStore.currentStage === 'champion_vote')
const finalTwo = computed(() => eg.value?.finalTwo || [])
const final3Winners = computed(() => (eg.value?.final3Winners || {}) as Record<string, { playerId: string; name: string }>)
const isFinalist = computed(() => finalTwo.value.some(f => f.playerId === myId.value))
const isJury = computed(() => (eg.value?.juryPlayers || []).some(j => j.playerId === myId.value))
const round3Done = computed(() => !!final3Winners.value['3'])
const iAmFhoh = computed(() => !!eg.value?.fhoh && eg.value.fhoh.playerId === myId.value)
const pickCandidates = computed(() => {
  const fhohId = eg.value?.fhoh?.playerId
  return (eg.value?.activePlayers || []).filter(p => p.playerId !== fhohId)
})

const reveal = computed(() => eg.value?.championReveal || null)
const revealSegments = computed(() => reveal.value ? reveal.value.segments.slice(0, reveal.value.released) : [])
const championRevealed = computed(() => !!reveal.value && reveal.value.released >= reveal.value.segments.length && !!reveal.value.championId)
const championWinner = computed(() => {
  if (eg.value?.champion) return eg.value.champion
  if (championRevealed.value && reveal.value) return { playerId: reveal.value.championId!, name: reveal.value.championName }
  return null
})

const gameComponentMap: Record<string, Component> = {
  'click-speed': markRaw(ClickSpeedGame),
  'memory-match': markRaw(MemoryMatchGame),
  'quick-math': markRaw(QuickMathGame),
  'balance-bar': markRaw(BalanceBarGame),
  'dice-duel': markRaw(DiceDuelGame),
  'klotski': markRaw(KlotskiGame),
  'swing-pointer': markRaw(SwingPointerGame),
  'minority': markRaw(MinorityGame),
  'spot-difference': markRaw(SpotDifferenceGame),
  'reaction': markRaw(ReactionGame),
  'sequence-memory': markRaw(SequenceMemoryGame),
  'jigsaw': markRaw(JigsawGame),
  'missing-number': markRaw(MissingNumberGame),
  'abraca': markRaw(AbracaGame),
  'describe-guess': markRaw(DescribeGuessGame),
  'stay-or-fold': markRaw(StayOrFoldGame),
  'catch-mistress': markRaw(CatchMistressGame),
  'german-heart': markRaw(GermanHeartGame),
  'number-divination': markRaw(NumberDivinationGame),
  'poker17': markRaw(Poker17Game),
  'poison-drink': markRaw(PoisonDrinkGame),
  'marble-score': markRaw(MarbleScoreGame),
  'otev': markRaw(OtevGame),
  'hide-and-go-veto': markRaw(HideAndGoVetoGame)
}

function inMe(room: MinigameRoom): boolean {
  return (room.participants || []).some(p => p.playerId === myId.value)
}

const showLobby = computed(() => !!activeRoom.value && activeRoom.value.status === 'waiting' && inMe(activeRoom.value))

const currentGameStageText = computed(() => {
  const w = final3Winners.value
  if (w['1'] && w['2']) return '3'
  if (w['1']) return '2'
  return '1'
})

async function refreshStatus() {
  try { eg.value = await bbGetEndgameStatus() } catch {}
  myVote.value = (eg.value as any)?.myChampionVote || null
}

function askVote(p: { playerId: string; playerName: string }) {
  if (!eg.value?.championVotingOpen) { alert('管理员尚未开启冠军投票'); return }
  if (myVote.value) { alert('你已经投过票'); return }
  if (!isJury.value) { alert('只有陪审团成员可以投票'); return }
  confirmTarget.value = p
}

async function confirmVote() {
  const p = confirmTarget.value
  if (!p) return
  confirmTarget.value = null
  try {
    await bbChampionVote(p.playerId, p.playerName)
    myVote.value = { targetId: p.playerId, targetName: p.playerName }
    await refreshStatus()
  } catch (e: any) { alert(e.message) }
}

async function pickPartner(p: { playerId: string; name: string }) {
  if (!confirm(`确定选择 ${p.name} 与你一同进入决赛吗？另一位将成为最后一位陪审员。`)) return
  try {
    await bbFhohPick(p.playerId, p.name)
    await refreshStatus()
  } catch (e: any) { alert(e.message) }
}

async function onMinigameFinished(_winner: { playerId: string; playerName: string }) {
  // 结果由管理员在小游戏结束后登记，玩家无需处理
  activeRoom.value = null
}

let pollTimer: ReturnType<typeof setInterval> | null = null

useBbRefresh(refreshStatus,
  '/season/endgame', '/season/set', '/season/next', '/season/reset', '/houseguests'
)

onMounted(async () => {
  await seasonStore.fetchProgress()
  await refreshStatus()

  const checkRoom = async () => {
    if (!isFinal3.value) return
    try {
      const room = await bbGetActiveMinigameRoom('finale')
      if (room) {
        activeRoom.value = room
        gameComponent.value = room.minigameId?.startsWith('custom-')
          ? markRaw(CustomGamePlayer)
          : (gameComponentMap[room.minigameId] || null)
      } else {
        activeRoom.value = null
      }
    } catch {}
  }
  await checkRoom()
  pollTimer = setInterval(async () => {
    await seasonStore.fetchProgress()
    await refreshStatus()
    await checkRoom()
  }, 3000)
})

onUnmounted(() => { if (pollTimer) clearInterval(pollTimer) })
</script>

<style scoped>
.bb-finale-player { max-width: 960px; margin: 0 auto; padding: 16px; }
.page-header { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; }
.page-header h1 { font-size: 24px; font-weight: 600; color: var(--e-ink-text); margin: 0; }
.stage-tag { background: var(--e-ink-panel); color: var(--e-ink-text); padding: 2px 12px; border-radius: 0; font-size: 12px; border: 1px solid var(--e-ink-rule); }
.stage-tag.champ { background: var(--e-ink-panel); color: var(--e-ink-text); border-color: var(--e-ink-rule); }
.f3-progress { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 16px; }
.f3-round { background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 12px; text-align: center; }
.f3-round.done { border-color: var(--e-ink-rule); background: var(--e-ink-paper-tint); }
.f3-round-label { font-size: 12px; color: var(--e-ink-muted); }
.f3-round-winner { font-size: 15px; font-weight: 600; color: var(--e-ink-text); margin-top: 4px; }
.f3-round.done .f3-round-winner { color: var(--e-ink-text); }
.fhoh-pick { background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 20px; margin-bottom: 16px; }
.fhoh-pick.done { border-color: var(--e-ink-rule); }
.fhoh-title { font-size: 17px; font-weight: 700; color: var(--e-ink-text); }
.fhoh-pick.done .fhoh-title { color: var(--e-ink-text); }
.fhoh-desc { font-size: 13px; color: var(--e-ink-muted); margin: 6px 0 14px; }
.fhoh-candidates { display: flex; gap: 12px; flex-wrap: wrap; }
.fhoh-candidate {
  display: flex; flex-direction: column; align-items: center; gap: 6px; min-width: 96px;
  background: var(--e-ink-panel); border: 2px solid var(--e-ink-rule); border-radius: 0; padding: 14px 18px;
  color: var(--e-ink-text); cursor: pointer; transition: all 0.2s;
}
.fhoh-candidate:hover { border-color: var(--e-ink-rule); transform: translateY(-2px); }
.fhoh-avatar { width: 44px; height: 44px; border-radius: 50%; background: var(--e-ink-panel); color: var(--e-ink-text); font-size: 20px; font-weight: 700; display: flex; align-items: center; justify-content: center; }
.fhoh-name { font-size: 14px; font-weight: 600; }
.minigame-section { background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; overflow: hidden; margin-top: 8px; }
.game-stage-tip { padding: 10px 16px; font-size: 14px; color: var(--e-ink-text); background: var(--e-ink-paper-tint); border-bottom: 1px solid var(--e-ink-rule-soft); font-weight: 600; }
.pending-card {
  background: var(--e-ink-panel); border: 1px dashed var(--e-ink-rule); border-radius: 0;
  padding: 48px 24px; text-align: center; margin-top: 8px;
}
.pending-icon { font-size: 40px; }
.pending-title { font-size: 17px; color: var(--e-ink-text); margin-top: 10px; }
.pending-desc { font-size: 13px; color: var(--e-ink-muted); margin-top: 6px; }
.reveal-panel { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 20px; margin-bottom: 16px; }
.reveal-title { font-size: 18px; font-weight: 700; color: var(--e-ink-text); margin-bottom: 12px; }
.reveal-lines { display: flex; flex-direction: column; gap: 10px; }
.reveal-line { font-size: 16px; color: var(--e-ink-text); padding: 10px 14px; background: var(--e-ink-paper); border-radius: 0; border-left: 3px solid var(--e-ink-rule); }
.reveal-line.champion { font-size: 20px; font-weight: 700; color: var(--e-ink-text); background: var(--e-ink-paper-tint); border-left-color: var(--e-ink-rule); }
.reveal-enter-active { transition: all 0.5s ease; }
.reveal-enter-from { opacity: 0; transform: translateY(-8px); }
.vote-section { background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 24px; }
.vote-title { font-size: 18px; font-weight: 700; color: var(--e-ink-text); margin-bottom: 6px; }
.note { font-size: 13px; color: var(--e-ink-muted); margin: 0 0 14px; }
.finalist-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 14px; }
.finalist-card {
  background: var(--e-ink-panel); border: 2px solid var(--e-ink-rule); border-radius: 0; padding: 20px;
  text-align: center; cursor: pointer; transition: all 0.2s;
}
.finalist-card:hover { border-color: var(--e-ink-rule); transform: translateY(-2px); }
.finalist-card.chosen { border-color: var(--e-ink-rule); background: var(--e-ink-paper-tint); }
.finalist-avatar {
  width: 56px; height: 56px; margin: 0 auto 10px; border-radius: 50%;
  background: var(--e-ink-panel); color: var(--e-ink-text); font-size: 24px; font-weight: 700;
  display: flex; align-items: center; justify-content: center;
}
.finalist-name { font-size: 17px; color: var(--e-ink-text); font-weight: 600; margin-bottom: 12px; }
.finalist-action { font-size: 13px; color: var(--e-ink-muted); }
.finalist-card.chosen .finalist-action { color: var(--e-ink-text); }
.champion-result {
  margin-top: 16px; text-align: center; font-size: 22px; font-weight: 700;
  color: var(--e-ink-text); padding: 14px; background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule); border-radius: 0;
}
.confirm-mask { position: fixed; inset: 0; background: var(--e-ink-scrim); display: flex; align-items: center; justify-content: center; z-index: 1000; }
.confirm-box { background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 24px; width: min(360px, 90vw); }
.confirm-text { font-size: 16px; color: var(--e-ink-text); }
.confirm-text b { color: var(--e-ink-text); }
.confirm-note { font-size: 12px; color: var(--e-ink-muted); margin-top: 8px; }
.confirm-actions { display: flex; gap: 12px; justify-content: flex-end; margin-top: 20px; }
.confirm-actions button { padding: 8px 18px; border-radius: 0; font-size: 14px; cursor: pointer; border: 1px solid var(--e-ink-rule); }
.btn-cancel { background: var(--e-ink-panel); color: var(--e-ink-text); }
.btn-ok { background: var(--e-ink-paper); color: var(--e-ink-text); border-color: var(--e-ink-rule); font-weight: 600; }
</style>
