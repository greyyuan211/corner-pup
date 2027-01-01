import {
  countsAsTennisWin,
  createTennisState,
  setTennisPaused,
  startNewTennisMatch,
  stepTennis,
  toggleTennisPaused,
  triggerTennisAction,
  updateTennisConfig,
  type PersistedState,
  type TennisAction,
  type TennisConfig,
  type TennisEvent,
} from '@corner-pup/core';
import { drawTennisScene } from '@corner-pup/art';
import type { GameRuntime, PrefsView, RuntimeEnv } from './runtime.js';

function configFrom(app: PersistedState): TennisConfig {
  const p = app.tennisPrefs;
  return {
    mode: p.mode,
    cpuLevel: p.cpuLevel,
    scoring: p.scoring,
    raceToGames: p.raceToGames,
    raceToPoints: p.raceToPoints,
    surface: p.surface,
    youPlay: p.youPlay,
    littleSisterName: app.settings.littleSisterName,
    bigSisterName: app.settings.bigSisterName,
  };
}

const ACTIONS: ReadonlySet<string> = new Set(['jump', 'hit', 'smash']);

export function createTennisRuntime(env: RuntimeEnv): GameRuntime {
  const app = env.app();
  const game = createTennisState(configFrom(app), app.tennisStats.bestRally);

  function handleEvents(events: readonly TennisEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'serve' || ev.type === 'hit') {
        env.audio.playTennisHit(ev.kind);
      } else if (ev.type === 'bounce') {
        env.audio.playBounce();
      } else if (ev.type === 'cord') {
        env.audio.playCord();
      } else if (ev.type === 'net') {
        env.audio.playNet();
      } else if (ev.type === 'point') {
        env.audio.playPoint(game.config.mode === '2p' || ev.winner === 0);
        if (ev.bestRally > env.app().tennisStats.bestRally) {
          env.record({ game: 'tennis', bestRally: ev.bestRally });
        }
      } else if (ev.type === 'match_over') {
        env.audio.playMatchOver(ev.humanWon);
        env.record({
          game: 'tennis',
          bestRally: ev.bestRally,
          wonMatch: countsAsTennisWin(ev),
        });
      }
    }
  }

  return {
    id: 'tennis',
    titlePath: 'tennis.windowTitle',
    courtLabelPath: 'tennis.courtLabel',
    mode: () => game.config.mode,
    paused: () => game.paused,
    phase: () => game.phase,
    setPaused: (paused) => setTennisPaused(game, paused),
    togglePaused: () => toggleTennisPaused(game),
    newMatch: (fresh) => startNewTennisMatch(game, fresh),
    sync(next) {
      game.bestRally = Math.max(game.bestRally, next.tennisStats.bestRally);
      return updateTennisConfig(game, configFrom(next));
    },
    prefs(next): PrefsView {
      const p = next.tennisPrefs;
      return {
        mode: p.mode,
        cpuLevel: p.cpuLevel,
        youPlay: p.youPlay,
        raceToPoints: p.raceToPoints,
        scoring: p.scoring,
        raceToGames: p.raceToGames,
        surface: p.surface,
      };
    },
    wins: (next) => next.tennisStats.wins,
    step(dt, keys) {
      handleEvents(stepTennis(game, dt, keys));
    },
    act(player, action, keys) {
      if (!ACTIONS.has(action)) return;
      handleEvents(triggerTennisAction(game, action as TennisAction, keys, Math.random, player));
    },
    legend(labels, t) {
      const k = t.tennis.keys;
      return [
        [k.move, [labels.left, labels.right]],
        [k.jump, [labels.jump]],
        [k.hit, [labels.hit]],
        [k.smash, [labels.smash]],
      ];
    },
    draw(input) {
      drawTennisScene(input.ctx, {
        state: game,
        littlePalette: input.littlePalette,
        bigPalette: input.bigPalette,
        timeSec: input.timeSec,
        focused: input.focused,
        hoveredButton: input.hoveredButton,
        showPauseMessage: false,
        language: input.language,
        keyLabels: input.keyLabels,
      });
    },
  };
}
