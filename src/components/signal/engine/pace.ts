/** How much of the full sharpness is drawn, best first. */
export const SIZES = [1, 0.84, 0.7, 0.58];

/**
 * Trades sharpness for smooth motion. Late frames for two seconds: draw fewer pixels.
 * On time again for five: go back up, but not to a size that already failed twice.
 */
export class Pace {
  size = 0;
  private failed = SIZES.map(() => 0);
  private late = 0;
  private good = 0;

  /** Takes the seconds since the last frame. True when the size has changed. */
  frame(real: number): boolean {
    if (real > 0.25) return false; // the tab was asleep
    const late = real > 0.024;
    this.late = Math.max(0, this.late + (late ? real : -real));
    this.good = Math.max(0, this.good + (late ? -0.5 : real));
    if (this.late > 2 && this.size < SIZES.length - 1) this.failed[this.size++]++;
    else if (this.good > 5 && this.size > 0 && this.failed[this.size - 1] < 2) this.size--;
    else { this.late = Math.min(this.late, 2.5); this.good = Math.min(this.good, 5.5); return false; }
    this.late = this.good = 0;
    return true;
  }
}
