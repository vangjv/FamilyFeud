import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { GamePhase } from '../models/game-phase';
import { SyncEvent } from '../models/sync-event';
import { SyncEventType } from '../models/sync-event-type';
import { AudioService } from './audio.service';
import { GameStateService } from './game-state.service';
import { HostNotificationService } from './host-notification.service';
import { HOST_LOCK_NAME, HostSessionService } from './host-session.service';
import { PersistenceService, STORAGE_KEYS } from './persistence.service';
import { SyncService } from './sync.service';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('HostSessionService (single host + persistence)', () => {
  let session: HostSessionService;
  let gameState: GameStateService;
  let persistence: PersistenceService;
  let observer: BroadcastChannel;
  let received: SyncEvent[];

  /** Simulates another tab holding the host lock. Returns a function that releases it. */
  async function holdLockElsewhere(): Promise<() => void> {
    let release!: () => void;
    await new Promise<void>((held) => {
      navigator.locks
        .request(HOST_LOCK_NAME, () => {
          held();
          return new Promise<void>((resolve) => (release = resolve));
        })
        // Rejects with AbortError when the lock is stolen by a forced takeover.
        .catch(() => undefined);
    });
    return release;
  }

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        {
          provide: HostNotificationService,
          useValue: jasmine.createSpyObj('HostNotificationService', ['info', 'warn', 'error']),
        },
        {
          provide: AudioService,
          useValue: jasmine.createSpyObj('AudioService', ['play', 'resetSettings']),
        },
      ],
    });
    session = TestBed.inject(HostSessionService);
    gameState = TestBed.inject(GameStateService);
    persistence = TestBed.inject(PersistenceService);

    received = [];
    observer = new BroadcastChannel('family-feud-sync');
    observer.onmessage = (event) => received.push(event.data as SyncEvent);
  });

  afterEach(async () => {
    observer.close();
    session.ngOnDestroy();
    TestBed.inject(SyncService).ngOnDestroy();
    localStorage.clear();
    await wait(20);
  });

  it('becomes the active host, announces itself, broadcasts and saves the game', async () => {
    expect(session.hostRole()).toBe('pending');
    expect(await session.start()).toBe('active');
    expect(session.restoredFromSave()).toBeFalse();
    await wait(50);

    expect(received.map((event) => event.type).slice(0, 2)).toEqual([
      SyncEventType.HOST_HELLO,
      SyncEventType.STATE_UPDATE,
    ]);
    const hostId = TestBed.inject(SyncService).hostId;
    expect(received.every((event) => event.hostId === hostId)).toBeTrue();
    expect(persistence.loadGame()?.state.sessionId).toBe(gameState.getSessionId()!);

    gameState.updateTeamName('A', 'Hendersons');
    await wait(50);
    expect(persistence.loadGame()?.state.teamA.name).toBe('Hendersons');
    expect((received.at(-1)!.payload as { teamA: { name: string } }).teamA.name).toBe('Hendersons');
  });

  it('answers a board STATE_REQUEST with the current state', async () => {
    await session.start();
    await wait(30);
    received.length = 0;

    observer.postMessage({
      type: SyncEventType.STATE_REQUEST,
      payload: {},
      timestamp: Date.now(),
      sessionId: '',
      hostId: '',
    } satisfies SyncEvent);
    await wait(50);

    expect(received.map((event) => event.type)).toEqual([SyncEventType.STATE_UPDATE]);
  });

  it('restores the saved game on start instead of starting fresh', async () => {
    gameState.initializeGame();
    gameState.updateTeamName('B', 'Nakamura');
    gameState.updateTeamScore('B', 82);
    persistence.saveGame(gameState.getCurrentState()!, gameState.getHistory());
    const savedSession = gameState.getSessionId();
    gameState.initializeGame();

    expect(await session.start()).toBe('active');
    expect(session.restoredFromSave()).toBeTrue();
    expect(gameState.getSessionId()).toBe(savedSession);
    expect(gameState.getCurrentState()?.teamB).toEqual(
      jasmine.objectContaining({ name: 'Nakamura', totalScore: 82 })
    );
    expect(gameState.undoLabel()).toBe('Set score: Nakamura = 82');
  });

  it('goes standby when another host tab holds the lock: no state, no broadcast, no save', async () => {
    const release = await holdLockElsewhere();
    try {
      expect(await session.start()).toBe('standby');
      await wait(50);

      expect(session.hostRole()).toBe('standby');
      expect(gameState.getCurrentState()).toBeNull();
      expect(received).toEqual([]);
      expect(localStorage.getItem(STORAGE_KEYS.game)).toBeNull();
      expect(TestBed.inject(SyncService).isHostActive).toBeFalse();
    } finally {
      release();
    }
  });

  it('takeOver asks the active host to release, then continues the saved game', async () => {
    // The "other tab": holds the lock, has a saved game, releases on request.
    const release = await holdLockElsewhere();
    gameState.initializeGame();
    gameState.updateTeamScore('A', 292);
    persistence.saveGame(gameState.getCurrentState()!, gameState.getHistory());
    const savedSession = gameState.getSessionId();
    gameState.initializeGame();
    localStorage.setItem(STORAGE_KEYS.game, JSON.stringify(persistence.loadGame()));
    observer.onmessage = (event) => {
      received.push(event.data as SyncEvent);
      if ((event.data as SyncEvent).type === SyncEventType.HOST_TAKEOVER_REQUEST) {
        release();
      }
    };

    expect(await session.start()).toBe('standby');
    expect(await session.takeOver()).toBe('active');
    await wait(50);

    expect(received[0].type).toBe(SyncEventType.HOST_TAKEOVER_REQUEST);
    expect(received.map((event) => event.type)).toContain(SyncEventType.HOST_HELLO);
    expect(gameState.getSessionId()).toBe(savedSession);
    expect(gameState.getCurrentState()?.teamA.totalScore).toBe(292);
  });

  it('takes the lock by force when the old host never releases it', async () => {
    const release = await holdLockElsewhere();
    try {
      expect(await session.start()).toBe('standby');
      expect(await session.takeOver()).toBe('active');
    } finally {
      release();
    }
  }, 10000);

  it('an active host that receives a takeover request saves, stops broadcasting and goes standby', async () => {
    await session.start();
    gameState.updateTeamScore('A', 28);
    await wait(30);
    received.length = 0;

    observer.postMessage({
      type: SyncEventType.HOST_TAKEOVER_REQUEST,
      payload: {},
      timestamp: Date.now(),
      sessionId: '',
      hostId: 'host_other',
    } satisfies SyncEvent);
    await wait(50);

    expect(session.hostRole()).toBe('standby');
    expect(TestBed.inject(SyncService).isHostActive).toBeFalse();
    expect(persistence.loadGame()?.state.teamA.totalScore).toBe(28);

    // Nothing it does afterwards reaches the board or the saved game.
    gameState.updateTeamScore('A', 999);
    await wait(50);
    expect(received).toEqual([]);
    expect(persistence.loadGame()?.state.teamA.totalScore).toBe(28);

    // The lock is free again for the new host.
    const acquired = await navigator.locks.request(HOST_LOCK_NAME, { ifAvailable: true }, (lock) => !!lock);
    expect(acquired).toBeTrue();
  });

  it('resetEverything clears saved data and starts a default game', async () => {
    await session.start();
    gameState.updateTeamName('A', 'Hendersons');
    gameState.updateTeamScore('A', 50);
    persistence.saveAudio({ muted: true, volume: 0.1 });

    session.resetEverything();

    expect(gameState.getCurrentState()?.phase).toBe(GamePhase.SETUP);
    expect(gameState.getCurrentState()?.teamA).toEqual(
      jasmine.objectContaining({ name: 'Team A', totalScore: 0 })
    );
    expect(gameState.canUndo()).toBeFalse();
    expect(persistence.loadAudio()).toBeNull();
    expect(persistence.loadImportedQuestions()).toEqual([]);
    expect(persistence.loadGame()?.state.teamA.name).toBe('Team A');
  });
});
