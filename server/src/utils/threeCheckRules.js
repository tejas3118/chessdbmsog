import { ThreeCheck } from 'chessops/variant';
import { KingOfTheHillRules } from './kingOfTheHillRules.js';

export class ThreeCheckRules extends KingOfTheHillRules {
  constructor(fen) { super(fen, ThreeCheck); }

  checkCounts() {
    const remaining = this.position.remainingChecks;
    return { w: 3 - remaining.white, b: 3 - remaining.black };
  }

  positionKey() {
    return `${super.positionKey()} ${JSON.stringify(this.checkCounts())}`;
  }

  move(input) {
    const move = super.move(input);
    this.moves.at(-1).checkCounts = this.checkCounts();
    return move;
  }

  isInsufficientMaterial() { return this.position.isInsufficientMaterial(); }
}
