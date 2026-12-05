<script lang="ts">
  // ============================================================================
  // CAPA VISUAL DE PARTÍCULAS, ONDA EXPANSIVA Y CALLOUTS ARCANOS FLOTANTES
  // Se dispara mediante `effectSeq` usando únicamente transform/opacity por GPU.
  // ============================================================================
  import { FRUITS_CLASSIC_DECK } from '@memory-flip-chess/shared';
  import type { EngineEffect } from '@memory-flip-chess/shared';

  interface Props {
    lastEffect: EngineEffect | null;
    effectSeq: number;
    resetColorHex: string;
    resetCount: number;
  }

  let { lastEffect, effectSeq, resetColorHex, resetCount }: Props = $props();

  interface ParticleSpec {
    id: number;
    tx: string;
    ty: string;
    sizePx: number;
    color: string;
  }

  let burstId = $state(0);
  let particles = $state<ParticleSpec[]>([]);
  let showShockwave = $state(false);
  let shockwaveColor = $state('#facc15');
  let calloutText = $state<string | null>(null);
  let calloutColor = $state('#fde68a');
  let clearTimer: ReturnType<typeof setTimeout> | null = null;

  const MYTHIC_PALETTE = ['#ec4899', '#facc15', '#22d3ee', '#a855f7', '#34d399'];

  $effect(() => {
    const seq = effectSeq;
    if (seq === 0 || !lastEffect || lastEffect.type !== 'PAIR_MATCHED') return;

    const fruitColor =
      FRUITS_CLASSIC_DECK.items.find((i) => i.itemCode === lastEffect.itemCode)?.accentColor ??
      resetColorHex;

    const isMythic = resetCount >= 10;
    const particleCount = isMythic ? 24 : lastEffect.comboStreak >= 2 ? 18 : 12;

    const generated: ParticleSpec[] = [];
    for (let i = 0; i < particleCount; i += 1) {
      const angle = (Math.PI * 2 * i) / particleCount + (Math.random() * 0.25 - 0.125);
      const distance = 68 + Math.random() * 96;
      const color = isMythic
        ? MYTHIC_PALETTE[i % MYTHIC_PALETTE.length] ?? '#ec4899'
        : i % 2 === 0
          ? fruitColor
          : resetColorHex;

      generated.push({
        id: i,
        tx: `${Math.round(Math.cos(angle) * distance)}px`,
        ty: `${Math.round(Math.sin(angle) * distance)}px`,
        sizePx: 6 + Math.round(Math.random() * 6),
        color
      });
    }

    burstId += 1;
    particles = generated;
    showShockwave = lastEffect.comboStreak >= 2 || resetCount >= 5 || lastEffect.stolenFromOpponent;
    shockwaveColor = lastEffect.stolenFromOpponent ? '#f43f5e' : resetColorHex;

    if (lastEffect.stolenFromOpponent) {
      calloutText = '🔥 ¡ROBO ARCANO!';
      calloutColor = '#fda4af';
    } else if (lastEffect.comboStreak >= 2) {
      calloutText = `⚡ COMBO x${lastEffect.comboStreak}`;
      calloutColor = '#fde68a';
    } else if (isMythic) {
      calloutText = '✨ PAR MÍTICO';
      calloutColor = '#f0abfc';
    } else {
      calloutText = null;
    }

    if (clearTimer) clearTimeout(clearTimer);
    clearTimer = setTimeout(() => {
      particles = [];
      showShockwave = false;
      calloutText = null;
    }, 780);
  });
</script>

{#if particles.length > 0 || showShockwave || calloutText !== null}
  {#key burstId}
    <div class="pointer-events-none absolute inset-0 z-20 flex items-center justify-center overflow-hidden">
      {#if showShockwave}
        <div
          class="match-shockwave"
          style="border-color: {shockwaveColor}; box-shadow: 0 0 24px {shockwaveColor};"
        ></div>
      {/if}

      {#each particles as p (p.id)}
        <span
          class="match-particle"
          style="--tx: {p.tx}; --ty: {p.ty}; width: {p.sizePx}px; height: {p.sizePx}px; background-color: {p.color}; box-shadow: 0 0 10px {p.color};"
        ></span>
      {/each}

      {#if calloutText !== null}
        <div
          class="arcane-callout rounded-full border border-amber-200/40 bg-slate-950/80 px-4 py-1.5 text-sm sm:text-base font-black tracking-wider uppercase backdrop-blur-md"
          style="color: {calloutColor}; box-shadow: 0 0 28px {shockwaveColor}66;"
        >
          {calloutText}
        </div>
      {/if}
    </div>
  {/key}
{/if}

<style>
  .arcane-callout {
    animation: arcane-pop 0.76s cubic-bezier(0.22, 1, 0.36, 1) forwards;
  }

  @keyframes arcane-pop {
    0% {
      opacity: 0;
      transform: translateY(14px) scale(0.72);
    }
    24% {
      opacity: 1;
      transform: translateY(-6px) scale(1.08);
    }
    70% {
      opacity: 1;
      transform: translateY(-16px) scale(1);
    }
    100% {
      opacity: 0;
      transform: translateY(-32px) scale(0.94);
    }
  }
</style>
