import { Injectable, OnDestroy, inject, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { SyncEventType } from '../models/sync-event-type';
import { AudioService } from './audio.service';
import { GameStateService } from './game-state.service';
import { HostNotificationService } from './host-notification.service';
import { PersistenceService } from './persistence.service';
import { QuestionService } from './question.service';
import { SyncService } from './sync.service';

/**
 * 'pending' – start() has not resolved yet (a few ms while the lock is requested)
 * 'active'  – this tab is THE host: it owns the game state, saves it and broadcasts it
 * 'standby' – another tab is the host; this tab broadcasts nothing and shows only
 *             the take-over screen
 */
export type HostRole = 'pending' | 'active' | 'standby';

/** Name of the Web Lock held by the active host tab for as long as it is active. */
export const HOST_LOCK_NAME = 'family-feud-host';

/**
 * Single-host coordination, persistence and broadcasting for the /host window.
 *
 * SINGLE-HOST PROTOCOL
 * 1. `start()` asks for the Web Lock HOST_LOCK_NAME with `ifAvailable`.
 *    - Granted  → this tab becomes ACTIVE and keeps the lock until it releases it
 *                 (takeover) or the tab closes/reloads (the browser frees the lock).
 *    - Refused  → STANDBY. Nothing is initialised, saved or broadcast, so a second
 *                 /host tab can never blank or overwrite the board.
 * 2. Becoming active: load the saved game from localStorage (or create a fresh
 *    one if none exists), open the host channel (HOST_HELLO → boards follow this
 *    tab's hostId), broadcast the state, then save + broadcast on every change.
 * 3. `takeOver()` (standby tab): posts HOST_TAKEOVER_REQUEST on the channel and
 *    queues for the lock. The active tab reacts by saving its state, closing its
 *    channel, going STANDBY and releasing the lock; the requester then gets the
 *    lock and performs step 2, so it continues the same game. If the lock is not
 *    released within 1.5 s (the old tab is frozen) the lock is taken with
 *    `steal: true`; the old tab notices and goes standby.
 * 4. Fallback when `navigator.locks` is missing: the starting tab posts HOST_PROBE
 *    and goes standby if an active host answers HOST_PRESENT within 300 ms.
 *    Takeover then relies on the HOST_TAKEOVER_REQUEST message alone.
 *
 * The board side of the protocol (which hostId a board follows) is documented in
 * SyncService.
 */
@Injectable({ providedIn: 'root' })
export class HostSessionService implements OnDestroy {
  private readonly gameState = inject(GameStateService);
  private readonly sync = inject(SyncService);
  private readonly persistence = inject(PersistenceService);
  private readonly questions = inject(QuestionService);
  private readonly audio = inject(AudioService);
  private readonly notifications = inject(HostNotificationService);

  private readonly roleSignal = signal<HostRole>('pending');
  /** Role of this tab. Render the host console only when it is 'active'. */
  readonly hostRole = this.roleSignal.asReadonly();

  private readonly restoredSignal = signal(false);
  /** True when the current activation restored a saved game (vs. starting fresh). */
  readonly restoredFromSave = this.restoredSignal.asReadonly();

  private started = false;
  private releaseLock: (() => void) | null = null;
  private subscriptions: Subscription[] = [];
  private saveFailedNotified = false;

  private get locks(): LockManager | null {
    return typeof navigator !== 'undefined' && 'locks' in navigator && navigator.locks
      ? navigator.locks
      : null;
  }

  /**
   * Call once from the host page. Idempotent. Resolves when the role is known.
   */
  async start(): Promise<HostRole> {
    if (this.started) {
      return this.roleSignal();
    }
    this.started = true;

    const locks = this.locks;
    if (locks) {
      let acquired = await this.tryAcquire(locks, { ifAvailable: true });
      if (!acquired) {
        // A reloading host tab can still be letting go of its lock: look once more
        // before deciding that another tab really is the host.
        await new Promise((resolve) => setTimeout(resolve, 250));
        acquired = await this.tryAcquire(locks, { ifAvailable: true });
      }
      if (!acquired) {
        this.roleSignal.set('standby');
      }
    } else {
      const hostExists = await this.sync.postControl(
        SyncEventType.HOST_PROBE,
        SyncEventType.HOST_PRESENT
      );
      if (hostExists) {
        this.roleSignal.set('standby');
      } else {
        this.becomeActive();
      }
    }

    return this.roleSignal();
  }

  /**
   * Standby tab: take control from the active host tab and continue its game.
   * Resolves once this tab is active. No-op when already active.
   */
  async takeOver(): Promise<HostRole> {
    if (this.roleSignal() === 'active') {
      return 'active';
    }
    this.started = true;

    await this.sync.postControl(SyncEventType.HOST_TAKEOVER_REQUEST);

    const locks = this.locks;
    if (!locks) {
      // Give the old host a moment to save and shut down.
      await new Promise((resolve) => setTimeout(resolve, 300));
      this.becomeActive();
      return this.roleSignal();
    }

    // Queue for the lock; the old host releases it on HOST_TAKEOVER_REQUEST.
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 1500);
    let acquired = await this.tryAcquire(locks, { signal: abort.signal });
    clearTimeout(timer);

    if (!acquired) {
      // The old host did not answer (frozen tab): take the lock by force.
      acquired = await this.tryAcquire(locks, { steal: true });
    }
    if (!acquired) {
      this.notifications.error('Could not take over hosting. Close the other host tab and try again.');
    }
    return this.roleSignal();
  }

  /**
   * "Reset everything": deletes all saved data (game, audio settings, imported
   * questions) and starts a brand-new default session. Active host only.
   */
  resetEverything(): void {
    if (this.roleSignal() !== 'active') {
      return;
    }
    this.persistence.clearAll();
    this.questions.clearImportedQuestions();
    this.audio.resetSettings();
    this.persistence.clearAll();
    this.gameState.initializeGame();
    this.notifications.info('All saved data was cleared. A new game is ready.');
  }

  ngOnDestroy(): void {
    this.goStandby();
  }

  /**
   * Requests the host lock. Resolves true as soon as the lock is granted (the lock
   * itself stays held until `releaseLock` is called), false if it was not granted.
   */
  private tryAcquire(locks: LockManager, options: LockOptions): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      let granted = false;
      locks
        .request(HOST_LOCK_NAME, options, (lock) => {
          if (!lock) {
            resolve(false);
            return undefined;
          }
          granted = true;
          this.becomeActive();
          resolve(true);
          // Hold the lock until this tab gives up hosting.
          return new Promise<void>((release) => {
            this.releaseLock = release;
          });
        })
        .catch(() => {
          // AbortError: either our queued request timed out (never granted), or
          // the lock we held was stolen by a takeover (we must stop hosting).
          if (granted) {
            this.releaseLock = null;
            this.goStandby();
          } else {
            resolve(false);
          }
        });
    });
  }

  private becomeActive(): void {
    if (this.roleSignal() === 'active') {
      return;
    }

    const saved = this.persistence.loadGame();
    if (saved) {
      this.gameState.restore(saved);
    } else {
      this.gameState.initializeGame();
    }
    this.restoredSignal.set(!!saved);

    this.roleSignal.set('active');
    this.sync.initializeHost(this.gameState.getSessionId() ?? '');

    this.subscriptions.push(
      // Emits the current state immediately, then on every change.
      this.gameState.gameState$.subscribe((state) => {
        if (!state || this.roleSignal() !== 'active') {
          return;
        }
        this.sync.sendStateUpdate(state);
        if (!this.persistence.saveGame(state, this.gameState.getHistory()) && !this.saveFailedNotified) {
          this.saveFailedNotified = true;
          this.notifications.warn(
            'The game could not be saved in this browser. Reloading the host page would lose it.'
          );
        }
      }),
      this.sync.incomingEvents$.subscribe((event) => {
        if (this.roleSignal() !== 'active') {
          return;
        }
        switch (event.type) {
          case SyncEventType.STATE_REQUEST: {
            const state = this.gameState.getCurrentState();
            if (state) {
              this.sync.sendStateUpdate(state);
            }
            break;
          }
          case SyncEventType.HOST_PROBE:
            this.sync.sendEvent(SyncEventType.HOST_PRESENT, {});
            break;
          case SyncEventType.HOST_TAKEOVER_REQUEST:
            this.goStandby();
            break;
        }
      })
    );
  }

  /** Stops hosting: saves, stops broadcasting, disarms buzzers and frees the lock. */
  private goStandby(): void {
    const wasActive = this.roleSignal() === 'active';
    if (wasActive) {
      const state = this.gameState.getCurrentState();
      if (state) {
        this.persistence.saveGame(state, this.gameState.getHistory());
      }
    }

    this.subscriptions.forEach((subscription) => subscription.unsubscribe());
    this.subscriptions = [];
    this.sync.shutdownHost();

    if (wasActive) {
      this.roleSignal.set('standby');
      // Leaving FACE_OFF armed in a tab that no longer hosts would swallow key presses.
      this.gameState.suspend();
    }

    this.releaseLock?.();
    this.releaseLock = null;
  }
}
