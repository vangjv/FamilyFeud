import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { GameStateService } from '../../../services/game-state.service';

type TeamId = 'A' | 'B';

const MAX_NAME_LENGTH = 50;

/**
 * Setup: team names and buzzer keys.
 *
 * A name is applied as it is typed; an empty name is not applied (the previous
 * name stays in the game) and the field is restored when it loses focus.
 */
@Component({
  selector: 'app-team-setup',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './team-setup.component.html',
  styleUrl: './team-setup.component.scss',
})
export class TeamSetupComponent implements OnDestroy {
  private readonly gameStateService = inject(GameStateService);
  private readonly state = this.gameStateService.state;

  protected readonly maxNameLength = MAX_NAME_LENGTH;
  protected readonly teamIds: readonly TeamId[] = ['A', 'B'];

  /** What each name field shows (may briefly differ from the game while invalid). */
  protected readonly nameDraft = signal<Record<TeamId, string>>({ A: '', B: '' });
  private readonly editing = signal<TeamId | null>(null);

  protected readonly keys = computed<Record<TeamId, string>>(() => ({
    A: this.state()?.teamA.buzzerKey ?? '',
    B: this.state()?.teamB.buzzerKey ?? '',
  }));

  /** A rejected name (empty / too long). */
  protected readonly nameError = signal<string | null>(null);
  /** A rejected buzzer key (not a single printable character, or already taken). */
  protected readonly keyWarning = signal<string | null>(null);
  /** Brief confirmation after a key is accepted. */
  protected readonly keySaved = signal<string | null>(null);

  /** Same name on both teams is allowed, but confusing on the board. */
  protected readonly duplicateNames = computed(() => {
    const state = this.state();
    if (!state) return false;
    return state.teamA.name.trim().toLowerCase() === state.teamB.name.trim().toLowerCase();
  });

  private savedTimeout: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    // Follow the game state (new game, reset, restore) except in the field being typed in.
    effect(() => {
      const state = this.state();
      if (!state) return;
      const editing = this.editing();
      untracked(() =>
        this.nameDraft.update((draft) => ({
          A: editing === 'A' ? draft.A : state.teamA.name,
          B: editing === 'B' ? draft.B : state.teamB.name,
        }))
      );
    });
  }

  ngOnDestroy(): void {
    if (this.savedTimeout) clearTimeout(this.savedTimeout);
  }

  protected onNameFocus(teamId: TeamId): void {
    this.editing.set(teamId);
  }

  protected onNameInput(teamId: TeamId, name: string): void {
    this.editing.set(teamId);
    this.nameDraft.update((draft) => ({ ...draft, [teamId]: name }));
    // An empty or over-long name is not applied; the previous name stays in the game.
    const result = this.gameStateService.updateTeamName(teamId, name);
    this.nameError.set(result.ok ? null : `Team ${teamId}: ${result.error}. The previous name is kept.`);
  }

  protected onNameBlur(): void {
    // Leaving the field restores the name the game is actually using.
    this.editing.set(null);
    this.nameError.set(null);
  }

  /** Captures the next key pressed in a buzzer-key field. */
  protected onBuzzerKeyPress(teamId: TeamId, event: KeyboardEvent): void {
    const key = event.key;

    // Never trap keyboard navigation or browser shortcuts in the capture field:
    // Tab / Shift+Tab move focus, Escape leaves the field, and Ctrl/Alt/Meta
    // combinations keep their normal meaning.
    if (key === 'Tab' || event.ctrlKey || event.altKey || event.metaKey) {
      return;
    }
    if (key === 'Escape') {
      (event.target as HTMLElement).blur();
      return;
    }
    // Modifier keys on their own are the start of a combination, not a choice.
    if (key === 'Shift' || key === 'Control' || key === 'Alt' || key === 'Meta') {
      return;
    }

    event.preventDefault();

    // A rejected key leaves the previous key armed, and the field keeps showing it.
    const result = this.gameStateService.updateBuzzerKey(teamId, key);
    if (this.savedTimeout) clearTimeout(this.savedTimeout);

    if (result.hasConflict) {
      this.keySaved.set(null);
      this.keyWarning.set(
        `Team ${teamId}: ${(result.message ?? 'That key cannot be used').replace(/[.\s]*$/, '.')} The key is still "${this.keys()[teamId].toUpperCase()}".`
      );
      return;
    }

    this.keyWarning.set(null);
    this.keySaved.set(`Team ${teamId} buzzes with "${this.keys()[teamId].toUpperCase()}".`);
    this.savedTimeout = setTimeout(() => this.keySaved.set(null), 4000);
  }
}
