import { Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import { GAME_FONTS } from '../theme/fonts';
import { DIALOGUE_CONFIG } from './DialogueConfig';
import { COLOR, CSS, RADIUS } from '../theme/palette';

const CHOICE_WIDTH = 820;
/** Darkens the whole scene while the replies are up, so white text reads on any background. */
const CHOICE_DIM_ALPHA = 0.45;
/** Plate under the replies that are not highlighted. */
const CHOICE_PLATE = 0x120d0b;
const CHOICE_PLATE_ALPHA = 0.72;
/** Soft dark plate behind a spoken line, so white words read on a bright room. */
const LINE_PLATE = 0x0d0907;
const LINE_PLATE_ALPHA = 0.58;
const LINE_PLATE_PAD_X = 26;
const LINE_PLATE_PAD_Y = 18;
const NAME_GAP = 10;
const TEXT_GAP = 12;

/**
 * Screen-space dialogue. Parent it to the UI layer, not the camera world.
 * A spoken line is a portrait, a name, a rule, and the text, on a soft dark plate.
 * Choices stay as their own list. The game hit-tests them from the click position.
 */
export class DialogueBox {
  private readonly root = new Container();
  private readonly portrait = new Container();
  private readonly portraitFrame = new Graphics();
  private readonly portraitMask = new Graphics();
  private readonly portraitSprite = new Sprite(Texture.EMPTY);
  private readonly rule = new Graphics();
  private readonly plate = new Graphics();
  private readonly choiceDim = new Graphics();
  private readonly speaker: Text;
  private readonly body: Text;
  private readonly choiceRows: Container[] = [];
  /** The replies as written, for typing them out. The buttons show them in capitals. */
  private choiceLabels: readonly string[] = [];
  private selectedChoice = 0;
  /** The reply being typed out, or null while the list is up. */
  private typing: { label: string; typed: number; error: boolean } | null = null;
  private readonly typeRow = new Container();
  private readonly typePlate = new Graphics();
  private readonly typeGhost: Text;
  private readonly typeDone: Text;
  private readonly typeCaret = new Graphics();
  private readonly typeHint: Text;
  private portraitKey = '';
  private viewWidth = 800;
  private viewHeight = 600;

  constructor(ui: Container) {
    this.speaker = new Text({
      text: '',
      style: {
        fill: CSS.speaker,
        fontFamily: GAME_FONTS.display,
        fontStyle: 'italic',
        fontWeight: '700',
        fontSize: DIALOGUE_CONFIG.nameSize,
      },
    });

    this.body = new Text({
      text: '',
      style: {
        fill: '#ffffff',
        fontFamily: GAME_FONTS.cozy,
        fontWeight: '600',
        fontSize: DIALOGUE_CONFIG.textSize,
        wordWrap: true,
        wordWrapWidth: 400,
      },
    });

    const typeStyle = {
      fill: '#ffffff',
      fontFamily: GAME_FONTS.cozy,
      fontWeight: '700' as const,
      fontSize: 24,
      letterSpacing: 0.4,
    };
    this.typeGhost = new Text({ text: '', style: { ...typeStyle } });
    this.typeGhost.alpha = 0.28;
    this.typeDone = new Text({ text: '', style: { ...typeStyle } });
    this.typeHint = new Text({
      text: 'Type your reply.  Enter to send.  Esc to go back.',
      style: { fill: '#d9d2c6', fontFamily: GAME_FONTS.mono, fontWeight: '500', fontSize: 13, letterSpacing: 0.8 },
    });
    this.typeRow.addChild(this.typePlate, this.typeGhost, this.typeDone, this.typeCaret, this.typeHint);
    this.typeRow.visible = false;

    this.portraitSprite.anchor.set(0.5);
    this.portraitSprite.visible = false;
    this.portraitSprite.mask = this.portraitMask;
    this.portrait.addChild(this.portraitFrame, this.portraitSprite, this.portraitMask);
    this.portrait.visible = false;
    this.portrait.eventMode = 'none';

    this.choiceDim.visible = false;
    this.root.addChild(this.choiceDim, this.plate, this.portrait, this.speaker, this.rule, this.body, this.typeRow);
    this.root.visible = false;
    this.root.eventMode = 'none';
    ui.addChild(this.root);
  }

  /**
   * Fills the square for the line currently on screen.
   * A late load for a previous speaker is ignored.
   */
  setPortrait(speaker: string, texture: Texture | null): void {
    if (speaker.trim().toLowerCase() !== this.portraitKey) {
      return;
    }
    this.portraitSprite.texture = texture ?? Texture.EMPTY;
    this.portraitSprite.visible = texture !== null;
    if (this.root.visible) {
      this.layout();
    }
  }

  show(speaker: string, text: string): void {
    this.clearChoices();
    const key = speaker.trim().toLowerCase();
    if (key !== this.portraitKey) {
      this.portraitKey = key;
      this.portraitSprite.texture = Texture.EMPTY;
      this.portraitSprite.visible = false;
    }
    this.speaker.text = speaker.toLocaleUpperCase('en-US');
    this.body.text = text;
    this.root.visible = true;
    this.layout();
  }

  get selection(): number {
    return this.selectedChoice;
  }

  /** Draws every reply at once. The first one starts highlighted. */
  setChoices(labels: readonly string[]): void {
    this.clearChoices();
    this.selectedChoice = 0;
    this.choiceLabels = labels;
    labels.forEach((label, index) => {
      this.choiceRows.push(createChoice(label, index));
      this.root.addChild(this.choiceRows[this.choiceRows.length - 1]);
    });
    this.root.visible = true;
    this.layout();
  }

  get isTyping(): boolean {
    return this.typing !== null;
  }

  /** Swaps the list for one reply to type out: its words in faint letters, filled in as they are typed. */
  startTyping(index: number): void {
    const row = this.choiceRows[index];
    if (!row) {
      return;
    }
    this.selectedChoice = index;
    this.typing = { label: this.choiceLabels[index] ?? '', typed: 0, error: false };
    this.layout();
  }

  /** Back to the list, nothing typed. */
  stopTyping(): void {
    this.typing = null;
    this.layout();
  }

  /** How much of the reply is typed, and whether the last key was wrong. */
  setTyped(typed: number, error: boolean): void {
    if (!this.typing) {
      return;
    }
    this.typing.typed = typed;
    this.typing.error = error;
    this.layout();
  }

  highlight(index: number): void {
    if (index === this.selectedChoice || index < 0 || index >= this.choiceRows.length) {
      return;
    }
    this.selectedChoice = index;
    this.layout();
  }

  moveSelection(delta: number): void {
    const count = this.choiceRows.length;
    if (count === 0) {
      return;
    }
    this.selectedChoice = (this.selectedChoice + delta + count) % count;
    this.layout();
  }

  /** Screen point. Returns the choice index, or null when the point misses every button. */
  choiceAt(x: number, y: number): number | null {
    for (let index = 0; index < this.choiceRows.length; index += 1) {
      const local = this.choiceRows[index].toLocal({ x, y }, this.root.parent ?? this.root);
      const plate = this.choiceRows[index].getChildAt(0);
      if (local.x >= 0 && local.x <= plate.width && local.y >= 0 && local.y <= plate.height) {
        return index;
      }
    }
    return null;
  }

  hide(): void {
    this.clearChoices();
    this.root.visible = false;
  }

  resize(width: number, height: number): void {
    this.viewWidth = width;
    this.viewHeight = height;
    if (this.root.visible) {
      this.layout();
    }
  }

  /** Reads font, position, and the rule, so the editor dock applies while a line is up. */
  refresh(): void {
    if (this.root.visible) {
      this.layout();
    }
  }

  private clearChoices(): void {
    for (const row of this.choiceRows) {
      row.destroy({ children: true });
    }
    this.choiceRows.length = 0;
    this.typing = null;
    this.typeRow.visible = false;
  }

  private layout(): void {
    if (this.choiceRows.length > 0) {
      this.layoutChoices();
      return;
    }
    this.choiceDim.visible = false;
    this.typeRow.visible = false;

    this.speaker.style.fontSize = DIALOGUE_CONFIG.nameSize;
    this.body.style.fontSize = DIALOGUE_CONFIG.textSize;
    this.body.style.wordWrapWidth = Math.max(160, DIALOGUE_CONFIG.lineLength);

    const hasSpeaker = this.speaker.text.trim().length > 0;
    this.speaker.visible = hasSpeaker;
    const hasBody = this.body.text.trim().length > 0;
    this.body.visible = hasBody;

    const portraitSize = Math.max(1, DIALOGUE_CONFIG.portraitSize);
    const textX = hasSpeaker ? portraitSize + DIALOGUE_CONFIG.portraitGap : 0;
    const lineLength = Math.max(1, DIALOGUE_CONFIG.lineLength);

    let cursor = 0;
    this.speaker.position.set(textX, 0);
    if (hasSpeaker) {
      cursor = this.speaker.height + NAME_GAP;
    }
    this.rule.clear();
    this.rule.visible = hasSpeaker;
    if (hasSpeaker) {
      const thickness = Math.max(1, DIALOGUE_CONFIG.lineThickness);
      this.rule.rect(textX, cursor, lineLength, thickness).fill(DIALOGUE_CONFIG.lineColor);
      cursor += thickness + TEXT_GAP;
    }
    this.body.position.set(textX, cursor);
    if (hasBody) {
      cursor += this.body.height;
    }

    this.portrait.visible = hasSpeaker;
    if (hasSpeaker) {
      const nameMid = this.speaker.height / 2;
      this.portrait.position.set(0, nameMid - portraitSize / 2 + portraitSize * 0.22);
      this.drawPortrait(portraitSize);
    }

    const boxWidth = textX + lineLength;
    const top = hasSpeaker ? Math.min(0, this.portrait.y) : 0;
    this.plate.clear();
    this.plate
      .roundRect(-LINE_PLATE_PAD_X, top - LINE_PLATE_PAD_Y, boxWidth + LINE_PLATE_PAD_X * 2, cursor - top + LINE_PLATE_PAD_Y * 2, RADIUS)
      .fill({ color: LINE_PLATE, alpha: LINE_PLATE_ALPHA });
    this.plate.visible = true;
    this.root.position.set((this.viewWidth - boxWidth) / 2, this.viewHeight - DIALOGUE_CONFIG.bottom - cursor);
  }

  /** Square plate. A photo, when there is one, is cropped to fill it. */
  private drawPortrait(size: number): void {
    this.portraitFrame.clear();
    this.portraitFrame.rect(0, 0, size, size).fill(0x141414);
    if (!this.portraitSprite.visible) {
      this.portraitFrame.rect(0, 0, size, size).stroke({ width: 1, color: 0x8a8a8a });
    }
    this.portraitMask.clear();
    this.portraitMask.rect(0, 0, size, size).fill(0xffffff);

    const texture = this.portraitSprite.texture;
    if (!this.portraitSprite.visible || texture === Texture.EMPTY || texture.width <= 0 || texture.height <= 0) {
      return;
    }
    const scale = Math.max(size / texture.width, size / texture.height);
    this.portraitSprite.scale.set(scale);
    this.portraitSprite.position.set(size / 2, size / 2);
  }

  /** Every reply is on screen. The highlighted one wears the red bar. */
  private layoutChoices(): void {
    this.speaker.visible = false;
    this.body.visible = false;
    this.rule.visible = false;
    this.plate.visible = false;
    this.rule.clear();
    this.portrait.visible = false;

    const width = Math.min(CHOICE_WIDTH, Math.max(320, this.viewWidth - 160));
    if (this.typing) {
      this.layoutTyping(width);
      return;
    }
    this.typeRow.visible = false;
    const gap = 22;
    let cursor = 0;
    this.choiceRows.forEach((row, index) => {
      row.visible = true;
      cursor += layoutChoice(row, width, cursor, index === this.selectedChoice) + gap;
    });
    const height = Math.max(0, cursor - gap);
    const left = (this.viewWidth - width) / 2;
    const top = (this.viewHeight - height) / 2;
    this.root.position.set(left, top);
    this.choiceDim.clear().rect(-left, -top, this.viewWidth, this.viewHeight).fill({ color: 0x000000, alpha: CHOICE_DIM_ALPHA });
    this.choiceDim.visible = true;
  }

  /** One wide yellow-edged field: the reply ghosted in, the typed part in white, a caret after it. */
  private layoutTyping(width: number): void {
    const typing = this.typing;
    if (!typing) {
      return;
    }
    for (const row of this.choiceRows) {
      row.visible = false;
    }
    const padX = 26;
    const fieldH = 64;
    this.typeGhost.text = typing.label;
    this.typeDone.text = typing.label.slice(0, typing.typed);
    const textY = (fieldH - this.typeGhost.height) / 2;
    this.typeGhost.position.set(padX, textY);
    this.typeDone.position.set(padX, textY);
    this.typeDone.style.fill = typing.error ? '#ff6b5e' : '#ffffff';
    const caretX = padX + (typing.typed > 0 ? this.typeDone.width : 0) + 2;
    this.typeCaret.clear().rect(caretX, textY + 2, 3, this.typeGhost.height - 4).fill({ color: COLOR.action });
    this.typePlate.clear();
    this.typePlate.rect(0, 0, width, fieldH).fill({ color: CHOICE_PLATE, alpha: 0.92 });
    this.typePlate.rect(0, 0, 4, fieldH).fill({ color: typing.error ? 0xff6b5e : COLOR.action });
    this.typePlate.rect(0, fieldH - 2, width, 2).fill({ color: typing.error ? 0xff6b5e : COLOR.action, alpha: 0.8 });
    this.typeHint.position.set(4, fieldH + 12);
    this.typeRow.visible = true;
    this.typeRow.position.set(0, 0);
    const height = fieldH + 12 + this.typeHint.height;
    const left = (this.viewWidth - width) / 2;
    const top = (this.viewHeight - height) / 2;
    this.root.position.set(left, top);
    this.choiceDim.clear().rect(-left, -top, this.viewWidth, this.viewHeight).fill({ color: 0x000000, alpha: CHOICE_DIM_ALPHA });
    this.choiceDim.visible = true;
  }
}

function createChoice(label: string, index: number): Container {
  const row = new Container();
  row.label = `choice-${index}`;
  const plate = new Graphics();
  const text = new Text({
    text: label.toLocaleUpperCase('en-US'),
    style: {
      fill: '#ffffff',
      fontFamily: GAME_FONTS.cozy,
      fontWeight: '700',
      fontSize: 18,
      letterSpacing: 0.6,
      wordWrap: true,
      wordWrapWidth: 400,
    },
  });
  row.addChild(plate, text);
  return row;
}

function layoutChoice(row: Container, width: number, y: number, selected: boolean): number {
  const plate = row.getChildAt(0);
  const text = row.getChildAt(1);
  if (!(plate instanceof Graphics) || !(text instanceof Text)) {
    return 0;
  }
  const textX = 36;
  text.style.wordWrapWidth = width - textX - 16;
  const height = Math.max(46, text.height + 16);
  plate.clear();
  // Every reply is clickable, so every reply wears yellow: a bar when idle, the whole plate when picked.
  if (selected) {
    plate.rect(0, 0, width, height).fill({ color: COLOR.action });
    const mid = height / 2;
    plate.poly([14, mid - 7, 14, mid + 7, 26, mid]).fill(COLOR.night);
  } else {
    plate.rect(0, 0, width, height).fill({ color: CHOICE_PLATE, alpha: CHOICE_PLATE_ALPHA });
    plate.rect(0, 0, 4, height).fill({ color: COLOR.action });
  }
  text.style.fill = selected ? CSS.ink : CSS.white;
  text.position.set(textX, (height - text.height) / 2);
  row.position.set(0, y);
  return height;
}
