import {
  countsAsComputerWin,
  createBadmintonState,
  setBadmintonPaused,
  startNewMatch,
  stepBadminton,
  toggleBadmintonPaused,
  triggerBadmintonAction,
  updateBadmintonConfig,
  type BadmintonConfig,
  type BadmintonEvent,
  type GameAction,
  type PersistedState,
} from '@corner-pup/core';
import { drawBadmintonScene } from '@corner-pup/art';
import type { GameRuntime, PrefsView, RuntimeEnv } from './runtime.js';

function configFrom(app: PersistedState): BadmintonConfig {
  return {
    mode: app.gamePrefs.mode,
    cpuLevel: app.gamePrefs.cpuLevel,
    raceToPoints: app.gamePrefs.raceToPoints,
    youPlay: app.gamePrefs.youPlay,
    littleSisterName: app.settings.littleSisterName,
    bigSisterName: app.settings.bigSisterName,
  };
}

const ACTIONS: ReadonlySet<string> = new Set(['jump', 'dive', 'clear', 'drop', 'smash']);

export function createBadmintonRuntime(env: RuntimeEnv): GameRuntime {
  const app = env.app();
  const game = createBadmintonState(configFrom(app), app.stats.bestRally);

  function handleEvents(events: readonly BadmintonEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'serve' || ev.type === 'hit') {
        env.audio.playHit(ev.kind);
      } else if (ev.type === 'net') {
        env.audio.playNet();
      } else if (ev.type === 'point') {
        // In 2 players both winners are people, so either gets the happy tone.
        env.audio.playPoint(game.config.mode === '2p' || ev.winner === 0);
        if (ev.bestRally > env.app().stats.bestRally) {
          env.record({ game: 'badminton', bestRally: ev.bestRally });
        }
      } else if (ev.type === 'match_over') {
        env.audio.playMatchOver(ev.humanWon);
        env.record({
          game: 'badminton',
          bestRally: ev.bestRally,
          wonMatch: countsAsComputerWin(ev),
        });
      }
    }
  }

  return {
    id: 'badminton',
    titlePath: 'badminton.windowTitle',
    courtLabelPath: 'badminton.courtLabel',
    mode: () => game.config.mode,
    paused: () => game.paused,
    phase: () => game.phase,
    setPaused: (paused) => setBadmintonPaused(game, paused),
    togglePaused: () => toggleBadmintonPaused(game),
    newMatch: (fresh) => startNewMatch(game, fresh),
    sync(next) {
      game.bestRally = Math.max(game.bestRally, next.stats.bestRally);
      return updateBadmintonConfig(game, configFrom(next));
    },
    prefs(next): PrefsView {
      return {
        mode: next.gamePrefs.mode,
        cpuLevel: next.gamePrefs.cpuLevel,
        youPlay: next.gamePrefs.youPlay,
        raceToPoints: next.gamePrefs.raceToPoints,
      };
    },
    wins: (next) => next.stats.wins,
    step(dt, keys) {
      handleEvents(stepBadminton(game, dt, keys));
    },
    act(player, action, keys) {
      if (!ACTIONS.has(action)) return;
      handleEvents(triggerBadmintonAction(game, action as GameAction, keys, Math.random, player));
    },
    legend(labels, t) {
      const k = t.badminton.keys;
      return [
        [k.move, [labels.left, labels.right]],
        [k.jump, [labels.jump]],
        [k.dive, [labels.dive]],
        [k.smash, [labels.smash]],
        [k.drop, [labels.drop]],
        [k.clear, [labels.clear]],
      ];
    },
    draw(input) {
      drawBadmintonScene(input.ctx, {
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
