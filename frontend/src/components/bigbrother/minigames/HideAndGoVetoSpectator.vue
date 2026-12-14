<template>
  <div class="hgv-admin-board">
    <div class="hgvab-head">
      <span class="hgvab-phase">{{ board.phaseLabel || board.phase }}</span>
      <span v-if="board.currentTurnName" class="hgvab-turn">
        行动：{{ board.currentTurnName }}
        <i v-if="board.actionsLeft">（剩 {{ board.actionsLeft }} 次）</i>
      </span>
      <span>存活 {{ board.aliveCount }} 人</span>
      <span>隐藏卡牌 {{ board.hiddenCount }} 张</span>
      <span class="hgvab-destruction">破坏度 {{ board.destruction || 0 }}%</span>
    </div>

    <div class="hgvab-players">
      <span
        v-for="p in board.players || []"
        :key="p.playerId"
        class="hgvab-player"
        :class="{ out: p.eliminated, winner: p.playerId === board.winnerId }"
      >
        <b>{{ p.playerName }}</b>
        <i v-if="showOwners"><BBIcon name="cards" /> {{ p.hideSpotName }}</i>
        <i>翻 {{ p.searches }} · 找到 {{ p.finds }}</i>
        <em v-if="p.playerId === board.winnerId"><BBIcon name="trophy" /></em>
        <em v-else-if="p.eliminated">被 {{ p.foundByName || '?' }} 找到</em>
      </span>
    </div>

    <label v-if="replay">查看房间 <select v-model="roomId"><option value="">全屋</option><option v-for="r in board.rooms" :key="r.id" :value="r.id">{{ r.name }}</option></select></label>
    <label v-if="replay"><input v-model="revealOwners" type="checkbox"> 揭晓藏牌点</label>
    <div class="hgvab-house">
      <section v-for="room in (board.rooms || []).filter((r:any)=>!roomId || roomId===r.id)" :key="room.id" class="hgvab-room">
        <div class="hgvab-room-head">
          <span><BBIcon :name="room.icon" /> {{ room.name }}</span>
          <span class="hgvab-room-tip">{{ showOwners ? '全屋藏牌' : '搜索记录' }}</span>
        </div>
        <div class="hgvab-spots">
          <div
            v-for="spot in room.spots"
            :key="spot.id"
            class="hgvab-spot"
            :class="{
              hidden: showOwners && !spot.searched && spot.owners && spot.owners.length,
              empty: spot.searched && !(spot.found && spot.found.length),
              found: spot.searched && spot.found && spot.found.length
            }"
          >
            <div class="hgvab-spot-name"><BBIcon :name="spot.icon" /> {{ spot.name }}</div>
            <div v-if="showOwners && !spot.searched && spot.owners && spot.owners.length" class="hgvab-owners">
              <BBIcon name="cards" /> {{ spot.owners.join('、') }}
            </div>
            <div v-else-if="!spot.searched" class="hgvab-note dim">{{ showOwners ? '空' : '未搜索' }}</div>
            <div v-else-if="spot.found && spot.found.length" class="hgvab-note found">
              已翻出：{{ spot.found.join('、') }}
              <i v-if="spot.searchedByName">（{{ spot.searchedByName }}）</i>
            </div>
            <div v-else class="hgvab-note dim">已翻空</div>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
const roomId = ref('')
const props = defineProps<{ board: any; replay?: boolean }>()
const revealOwners = ref(false)
const showOwners = computed(() => !props.replay || revealOwners.value)
</script>

<style scoped>
.hgv-admin-board { background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 10px; }
.hgvab-head { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; font-size: 12px; color: var(--e-ink-text); }
.hgvab-phase { color: var(--e-ink-text); font-weight: 700; }
.hgvab-turn { color: var(--e-ink-text); }
.hgvab-turn i { font-style: normal; color: var(--e-ink-muted); }
.hgvab-destruction { margin-left: auto; color: var(--e-ink-muted); }
.hgvab-players { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 8px; }
.hgvab-player { display: inline-flex; align-items: center; gap: 5px; padding: 3px 7px; border-radius: 0; background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); font-size: 10.5px; color: var(--e-ink-text); }
.hgvab-player b { color: var(--e-ink-text); font-weight: 600; }
.hgvab-player i { font-style: normal; color: var(--e-ink-muted); }
.hgvab-player em { font-style: normal; color: var(--e-ink-muted); }
.hgvab-player.out { opacity: 0.6; }
.hgvab-player.winner { border-color: var(--e-ink-rule); background: var(--e-ink-paper-tint); }
.hgvab-player.winner em { color: var(--e-ink-text); }
.hgvab-house { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.hgvab-room { background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 7px; }
.hgvab-room-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 12px; font-weight: 600; color: var(--e-ink-text); margin-bottom: 6px; }
.hgvab-room-tip { font-size: 9.5px; color: var(--e-ink-muted); font-weight: 400; }
.hgvab-spots { display: grid; grid-template-columns: repeat(auto-fill, minmax(90px, 1fr)); gap: 4px; }
.hgvab-spot { padding: 5px 6px; border-radius: 0; background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); font-size: 10.5px; color: var(--e-ink-text); }
.hgvab-spot.hidden { border-color: var(--e-ink-rule); background: var(--e-ink-paper); }
.hgvab-spot.found { border-color: var(--e-ink-rule); background: var(--e-ink-paper); }
.hgvab-spot.empty { opacity: 0.6; }
.hgvab-spot-name { color: var(--e-ink-text); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.hgvab-owners { color: var(--e-ink-text); margin-top: 2px; word-break: break-word; }
.hgvab-note { margin-top: 2px; color: var(--e-ink-muted); word-break: break-word; }
.hgvab-note i { font-style: normal; color: var(--e-ink-muted); }
.hgvab-note.dim { color: var(--e-ink-muted); }
@media (max-width: 640px) {
  .hgvab-house { grid-template-columns: 1fr; }
}
</style>
