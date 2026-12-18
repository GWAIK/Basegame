import { Application, BlurFilter, Container, Graphics, type Texture } from 'pixi.js';
import { AppPanel } from '../app/AppPanel';
import { AssetLoader } from '../assets/AssetLoader';
import { AudioPlayer } from '../audio/AudioPlayer';
import { Camera } from '../camera/Camera';
import type { ContentLibrary } from '../content/ContentLibrary';
import { ChapterCard } from '../chapter/ChapterCard';
import type { ActionDef, LevelDef, LevelLockDef, SceneDef, TriggerDef } from '../content/types';
import { devTools, setDevToolsEnabled } from '../debug/devTools';
import type { InkEffect } from '../dialogue/inkTags';
import { DialogueBox } from '../dialogue/DialogueBox';
import { DialogueManager } from '../dialogue/DialogueManager';
import { LockScreen, type LockCloseReason } from '../lock/LockScreen';
import { LockStore } from '../lock/LockStore';
import { isPauseKey, PAUSE_CONFIG } from '../pause/PauseConfig';
import { PauseMenu } from '../pause/PauseMenu';
import { StageScene } from '../scenes/StageScene';
import { FocusScreen } from '../focus/FocusScreen';
import { dayCompleteMessage, DAY_COINS } from '../popup/dayReward';
import { PermissionPrompt } from '../popup/PermissionPrompt';
import { Popup } from '../popup/Popup';
import { Progression } from '../progression/Progression';
import { shopItem } from '../shop/catalog';
import { ShopScreen } from '../shop/ShopScreen';
import { Wallet } from '../shop/Wallet';
import { meetsAll } from '../state/conditions';
import { GameState } from '../state/GameState';
import { bindInkState } from '../state/inkBridge';
import { LevelTimer } from '../timer/LevelTimer';
import { DEV_PRESETS, LEVEL_SCRIPTS } from '../levels/registry';
import { POMODORO_HELP } from '../popup/pomodoroHelp';
import type { LevelContext, LevelScript, SideArrow } from '../levels/LevelScript';
import { LoadingScreen } from '../load/LoadingScreen';
import { LookTransition } from '../hud/LookTransition';
import { ScreenFx } from '../hud/ScreenFx';
import { SideArrows } from '../hud/SideArrows';
import { Subtitle } from '../hud/Subtitle';
import { CoinBadge } from '../hud/CoinBadge';
import { Onboarding } from '../onboarding/Onboarding';
import { Toast, type ToastMessage } from '../hud/Toast';
import { EventBus } from './EventBus';
import type { GameEvents, SceneLocation } from './GameEvents';
import type { Scene } from './Scene';

/**
 * Owns the PixiJS application and everything that outlives a scene:
 * camera, dialogue, assets, content, the game state, and the event bus.
 * What a single level does on its own lives in src/levels, not here.
 *
 * stage
 *   play   <- blurred and frozen while paused
 *     world  <- camera moves this; the current scene's root lives here
 *     ui     <- dialogue and HUD, fixed on screen
 *   pause  <- resume, settings, main menu
 */

/** "allowed" or "denied" once the player has answered the camera alert. */
const CAMERA_KEY = 'permission.camera';
/** UI sounds (Assets/Audio/updated). */
const SFX = {
  click: '/shared/audio/click.wav',
  error: '/shared/audio/error.wav',
  popup: '/shared/audio/popup.wav',
} as const;
const CAMERA_REQUEST = {
  title: '“Focus Together” Would Like to Access the Camera',
  message: 'Your companion <g>uses the camera to see</g> when you’re at your desk, so you can focus together.',
  refuseDeny: true,
} as const;

export class Game {
  readonly events = new EventBus<GameEvents>();
  readonly assets = new AssetLoader();
  /** Everything the player has done. See GameState for the keys. */
  readonly state = new GameState();

  private readonly app = new Application();
  private readonly play = new Container({ label: 'play' });
  private readonly screen = new Container({ label: 'screen' });
  private readonly screenMask = new Graphics({ label: 'screen-mask' });
  private readonly world = new Container({ label: 'world' });
  private readonly ui = new Container({ label: 'ui' });
  private readonly pauseLayer = new Container({ label: 'pause-layer' });
  private readonly pauseMenu = new PauseMenu();
  private readonly levelTimer = new LevelTimer();
  private readonly sideArrows = new SideArrows();
  private readonly lookTransition = new LookTransition();
  private readonly progression: Progression;
  private readonly wallet = new Wallet(this.state);
  private readonly shop = new ShopScreen(this.wallet);
  private readonly focusScreen = new FocusScreen();
  private readonly chapterCard = new ChapterCard();
  private readonly popup = new Popup();
  /** Notifications from the app, or from Iris, sliding down from the top. */
  private readonly toast = new Toast();
  private readonly subtitle = new Subtitle();
  /** The wallet, always in the top-left corner. */
  private readonly coinBadge = new CoinBadge();
  /** First-run screens over the menu. */
  private readonly onboarding = new Onboarding();
  private readonly permission = new PermissionPrompt();
  /** Restores, words on the glass, cuts to black. Drawn over the scene for level scripts. */
  private readonly screenFx = new ScreenFx();
  /** The settings app a level script can open over the scene. */
  private readonly appPanel = new AppPanel();
  /** Wheels and solved flags of every lock, for this launch. */
  private readonly lockStore = new LockStore();
  private readonly lockScreen = new LockScreen(this.lockStore);
  /** The lock whose panel is up, so its close can run that level's onSolved. */
  private openLock: { level: LevelDef; lock: LevelLockDef } | null = null;
  private loading: LoadingScreen | null = new LoadingScreen();
  private readonly blur = new BlurFilter({ strength: PAUSE_CONFIG.blur, quality: 4 });
  private readonly camera = new Camera(this.world);
  private readonly portraitCache = new Map<string, Promise<Texture | null>>();
  private readonly dialogue = new DialogueManager(new DialogueBox(this.ui), (speaker) => this.portraitTexture(speaker));
  private readonly audio = new AudioPlayer();

  private scene: Scene | null = null;
  private currentLocation: SceneLocation | null = null;
  private loadToken = 0;
  private actionToken = 0;
  private focusToken = 0;
  private paused = false;
  private screenX = 0;
  private screenY = 0;
  private screenSide = 1;
  /** Game scene hidden while Settings was opened from the pause menu. */
  private returnToPause: { scene: StageScene; location: SceneLocation } | null = null;
  /** Settings opened from pause hides the level clock without resetting it. */
  private keepTimer = false;
  /** The minute ran out. Fade, narrate, then leave for the menu. */
  private sessionEnding = false;
  /** The next goTo() starts the level script again even if the level is already open. */
  private restartScript = false;
  /** Counts level script starts, so an old run can tell it is no longer the live one. */
  private scriptRun = 0;
  /** The script of the level being played, made fresh on each visit. */
  private levelScript: { levelId: string; script: LevelScript } | null = null;
  private dialogueToken = 0;
  /** Pending return of the music after a dialogue. A dialogue that follows soon cancels it. */
  private unduckTimer: ReturnType<typeof setTimeout> | null = null;
  private cursorNormal = 'auto';
  private cursorInteract = 'pointer';

  constructor(readonly content: ContentLibrary) {
    this.progression = new Progression(this.state, content);
    if (content.story) {
      bindInkState(content.story, this.state);
    }
    this.state.onChange((key, value) => {
      this.events.emit('state:change', { key, value });
      this.refreshGatedTriggers();
    });
  }

  get location(): SceneLocation | null {
    return this.currentLocation;
  }

  get isDialogueActive(): boolean {
    return this.dialogue.isActive;
  }

  get isPaused(): boolean {
    return this.paused;
  }

  /** Dimensions of the open scene in background pixels, if one is loaded. */
  get sceneDimensions(): { width: number; height: number } | null {
    return this.scene instanceof StageScene ? this.scene.dimensions : null;
  }

  async start(host: HTMLElement): Promise<void> {
    await this.app.init({
      resizeTo: host,
      background: 0x000000,
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
    });

    this.app.canvas.style.display = 'block';
    host.appendChild(this.app.canvas);
    const loading = this.loading;
    this.screen.addChild(
      this.world,
      this.lookTransition.root,
      this.levelTimer.root,
      this.screenFx.root,
      this.shop.root,
      this.appPanel.root,
      this.lockScreen.root,
      this.focusScreen.root,
      this.chapterCard.root,
      this.subtitle.root,
      // Under every card: popups and the intro cover the wallet.
      this.coinBadge.root,
      this.popup.root,
      this.onboarding.root,
      this.permission.root,
      this.toast.root,
    );
    if (loading) {
      this.screen.addChild(loading.root);
    }
    this.screen.mask = this.screenMask;
    this.play.addChild(this.screen, this.screenMask, this.ui);
    this.ui.addChildAt(this.sideArrows.root, 0);
    this.pauseLayer.addChild(this.pauseMenu.root);
    this.app.stage.addChild(this.play, this.pauseLayer);
    this.blur.repeatEdgePixels = true;
    this.pauseMenu.onSelect = (action) => this.onPauseSelect(action);
    this.levelTimer.onComplete = () => this.onTimerComplete();
    this.lockScreen.onSolved = () => this.onLockSolved();
    this.lockScreen.onClose = (_key, reason) => this.onLockClose(reason);
    this.levelTimer.onChange = (remaining, previous) => this.onLevelTimerChange(remaining, previous);
    this.popup.onDismiss = () => this.playSfx(SFX.click, 0.7);
    // Each card announces itself: the error sound for errors, the pop-up sound for the rest.
    this.popup.onPresent = (message) => {
      const error = message.tone === 'error' || message.glitch || message.alarm;
      this.playSfx(error ? SFX.error : SFX.popup, error ? 0.7 : 0.6);
    };
    this.screenFx.onError = () => this.playSfx(SFX.error, 0.7);
    this.shop.onPurchase = (itemId, bought) => {
      if (!bought) {
        return;
      }
      const url = this.content.contentAssetUrl('/shared/audio/click.wav');
      if (url) {
        this.audio.playSound(url, 0.55);
      }
      const message = shopItem(itemId)?.boughtMessage;
      if (message) {
        this.shop.close();
        void this.popup.show({ text: message });
      }
    };
    this.handleResize();

    this.app.ticker.add((ticker) => {
      if (!this.paused) {
        this.camera.update(ticker.deltaMS);
        // A card over the scene (the welcome card) holds the clock until it is closed.
        if (!this.popup.isOpen) {
          this.levelTimer.update(ticker.deltaMS);
        }
        this.sideArrows.update(ticker.deltaMS);
        this.lookTransition.update(ticker.deltaMS);
        this.focusScreen.update(ticker.deltaMS);
        this.chapterCard.update(ticker.deltaMS);
        this.toast.update(ticker.deltaMS);
        this.subtitle.update(ticker.deltaMS);
        this.coinBadge.update(ticker.deltaMS, this.wallet.coins, this.coinBadgeVisible());
        this.popup.update(ticker.deltaMS);
        this.onboarding.update(ticker.deltaMS);
        this.permission.update(ticker.deltaMS);
        this.screenFx.update(ticker.deltaMS);
        this.appPanel.tick(ticker.deltaMS);
        this.lockScreen.update(ticker.deltaMS);
        this.scene?.update(ticker.deltaMS);
        this.activeScript()?.update?.(ticker.deltaMS);
        this.dialogue.refresh();
        this.events.emit('update', { deltaMS: ticker.deltaMS });
      } else {
        this.blur.strength = PAUSE_CONFIG.blur;
        this.levelTimer.refresh();
        this.pauseMenu.update();
      }
    });
    this.app.renderer.on('resize', () => this.handleResize());
    document.addEventListener('fullscreenchange', () => this.refreshFullscreenLabel());
    await this.applyCursors();
    this.bindInput();
    await this.preloadAssets();

    const requested = this.requestedLevel();
    if (!requested) {
      await this.playChapterIntro();
    }
    if (requested) {
      await this.devJump(requested.id);
    } else {
      const level = this.content.level('menu') ?? this.content.firstLevel;
      if (level) {
        await this.goTo(level.id);
      }
    }
    this.focusScreen.close();
  }

  /**
   * The chapter's intro on black, once, before the menu shows for the first time.
   * The black stays up until the caller has opened the menu behind it.
   */
  private async playChapterIntro(): Promise<void> {
    const chapter = this.progression.chapter;
    if (!chapter?.intro || !this.progression.needsIntro(chapter)) {
      return;
    }
    await this.focusScreen.fadeToBlack(1);
    await wait(INTRO_BLACK_MS);
    await this.playDialogueAndWait(chapter.intro);
    this.progression.markIntroSeen(chapter);
  }

  /**
   * In development, ?level=level-sandbox-lock or ?level=chapter-1/level-3 opens that level
   * instead of the menu. A level name alone works when only one chapter has it.
   */
  private requestedLevel(): LevelDef | null {
    if (!import.meta.env.DEV) {
      return null;
    }
    const id = new URLSearchParams(window.location.search).get('level');
    if (!id) {
      return null;
    }
    const named = this.content.levels.filter((level) => level.localId === id);
    return this.content.level(id) ?? (named.length === 1 ? named[0] : null);
  }

  /**
   * Opens a scene. Without sceneId, opens the level's start scene.
   * The previous scene stays on screen until the new one has loaded.
   * A newer call wins over one that is still loading.
   * levelId is the full id: "chapter-1/level-2" or "menu".
   */
  async goTo(levelId: string, sceneId?: string): Promise<void> {
    this.actionToken += 1;
    const previousLevelId = this.currentLocation?.levelId ?? null;
    const keepTimer = this.keepTimer;
    this.keepTimer = false;
    const restart = this.restartScript;
    this.restartScript = false;
    const level = this.content.level(levelId);
    if (!level) {
      console.warn(`Level "${levelId}" not found`);
      return;
    }
    const definition = this.content.scene(level, sceneId ?? level.startScene);
    if (!definition) {
      console.warn(`Scene "${sceneId}" not found in level "${levelId}"`);
      return;
    }

    if (this.returnToPause && !(level.id === 'menu' && definition.id === 'settings')) {
      this.returnToPause.scene.destroy();
      this.returnToPause = null;
    }

    let startingScript = false;
    const token = ++this.loadToken;
    const next = new StageScene(level, definition, this.content, this.assets, this.progression.shopUnlocked);
    next.setSpentTriggers(new Set([
      ...this.spentIds(level.id, definition.id),
      ...this.solvedLockTriggers(level, definition),
    ]));
    next.setGatedTriggers(this.gatedTriggerIds(definition));
    next.setTriggerHandler((trigger) => {
      if (trigger.once) {
        this.state.set(this.triggerKey(level.id, definition.id, trigger.id), true);
        next.consumeTrigger(trigger.id);
      }
      void this.runActions(level, trigger.actions, true);
    });
    next.resize(this.screenSide, this.screenSide);
    await next.load();
    if (token !== this.loadToken) {
      next.destroy();
      return;
    }

    this.dialogue.close();
    this.subtitle.clear();
    this.toast.clearGuide();
    this.lockScreen.close();
    this.appPanel.close();
    this.screenFx.clear();
    this.lookTransition.cancel();
    this.camera.setZoomed(false);
    if (this.scene && this.currentLocation) {
      this.events.emit('scene:exit', this.currentLocation);
      this.scene.destroy();
    }

    this.scene = next;
    this.camera.setLocked(level.id === 'menu');
    if (keepTimer) {
      this.levelTimer.setVisible(false);
    } else if (previousLevelId !== level.id || restart) {
      this.levelTimer.enter(level.timer);
      this.startLevelScript(level);
      startingScript = true;
    }
    if (this.focusScreen.isUpdateWall) {
      this.focusScreen.close();
      this.sessionEnding = false;
    }
    this.currentLocation = { levelId: level.id, sceneId: definition.id };
    this.syncSideArrows();
    this.shop.close();
    this.shop.setChapter(this.progression.chapter?.id ?? null);
    this.shop.setOnMenu(level.id === 'menu' && this.progression.shopUnlocked);
    this.app.canvas.style.cursor = this.cursorNormal;
    this.world.addChild(next.root);
    this.events.emit('scene:enter', this.currentLocation);
    this.refreshFullscreenLabel();
    if (previousLevelId !== level.id) {
      // An effect from the last level (a glitch, a long sting) must not bleed into this one.
      this.audio.stopSounds();
      this.cancelUnduck();
      this.audio.duck(1);
    }
    this.syncAmbience(level, definition);

    const entering = enterActions(definition);
    if (entering.length > 0) {
      void this.runActions(level, entering);
    }
    if (startingScript) {
      this.activeScript()?.start?.();
    }
  }

  /**
   * Dev tools only (editor dock, ?level=). Opens a level as if the player had just reached it:
   * the day count, the shop items its gates ask for, and the chapter's story flags are set to match,
   * and anything that level or a later one wrote is wiped. Without this, finishing a jumped-to
   * session would count from the old day and the next Start Focus would open the wrong one.
   * Any ending in progress (fade, report, popups) is dropped and the level script starts fresh.
   */
  async devJump(levelId: string): Promise<void> {
    const level = this.content.level(levelId);
    if (!level) {
      console.warn(`Level "${levelId}" not found`);
      return;
    }
    this.focusToken += 1;
    this.actionToken += 1;
    this.sessionEnding = false;
    this.setPaused(false);
    while (this.popup.isOpen) {
      this.popup.dismiss();
    }
    this.toast.clear();
    this.focusScreen.close();
    this.screenFx.clear();
    this.applyDevPreset(level.id);
    this.restartScript = true;
    await this.goTo(level.id);
  }

  private applyDevPreset(levelId: string): void {
    const chapter = this.content.chapters.find((entry) => entry.levels.some((step) => step.levelId === levelId));
    if (!chapter) {
      return;
    }
    const index = chapter.levels.findIndex((step) => step.levelId === levelId);
    this.state.set('chapter', chapter.id);
    this.state.set(`day.${chapter.id}`, index);
    chapter.levels.forEach((step, position) => {
      if (position >= index) {
        this.state.deletePrefix(`trigger.${step.levelId}/`);
        this.state.deletePrefix(`lock.${step.levelId}/`);
      }
      for (const gate of step.gates) {
        for (const requirement of gate.requires) {
          if (position <= index) {
            // A gate already passed: make it true.
            if (requirement.op === '==' || requirement.op === '>=' || requirement.op === '<=') {
              this.state.set(requirement.key, requirement.value);
            } else if (requirement.op === '!=' && this.state.get(requirement.key) === requirement.value) {
              this.state.delete(requirement.key);
            }
          } else if (requirement.key.startsWith('item.') && requirement.op === '==' && requirement.value === true) {
            // A purchase the story asks for later: not bought yet.
            this.state.delete(requirement.key);
          }
        }
      }
    });
    // Enough coins for what the story asks the player to buy next.
    this.state.set('coins', Math.max(this.wallet.coins, index * DAY_COINS));
    DEV_PRESETS[chapter.id]?.(this.state, index);
  }

  private async toggleFullscreen(): Promise<void> {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      await this.showNotice('Fullscreen is not available here.');
    }
    this.refreshFullscreenLabel();
  }

  /** The settings button says whether the game fills the screen. Escape leaves fullscreen too. */
  private refreshFullscreenLabel(): void {
    const trigger = this.fullscreenTrigger();
    if (!trigger) {
      return;
    }
    trigger.label = document.fullscreenElement ? 'Fullscreen: On' : 'Fullscreen: Off';
  }

  private fullscreenTrigger(): TriggerDef | null {
    if (!this.currentLocation) {
      return null;
    }
    const level = this.content.level(this.currentLocation.levelId);
    const scene = level ? this.content.scene(level, this.currentLocation.sceneId) : null;
    return scene?.triggers.find((trigger) => trigger.actions.some((action) => action.type === 'fullscreen')) ?? null;
  }

  private async toggleDevTools(): Promise<void> {
    await setDevToolsEnabled(this, !devTools.enabled);
    if (this.currentLocation) {
      await this.goTo(this.currentLocation.levelId, this.currentLocation.sceneId);
    }
  }

  /** One load per speaker. "Iris" reads content/shared/portraits/iris.webp. */
  private portraitTexture(speaker: string): Promise<Texture | null> {
    const name = speaker.trim().toLowerCase();
    const cached = this.portraitCache.get(name);
    if (cached) {
      return cached;
    }
    const pending = this.loadPortrait(name);
    this.portraitCache.set(name, pending);
    return pending;
  }

  private async loadPortrait(name: string): Promise<Texture | null> {
    const url = this.content.portraitUrl(name);
    if (!url) {
      console.warn(`No portrait for "${name}". Add content/shared/portraits/${name}.webp`);
      return null;
    }
    const image = await this.assets.loadImage(url, { trim: false });
    return image?.texture ?? null;
  }

  /** Plays an Ink knot from content/story/story.ink. */
  playDialogue(dialogueId: string): void {
    void this.playDialogueAndWait(dialogueId);
  }

  /**
   * Dev tool. A one-time trigger disappears after it runs.
   * Turning it off brings a spent trigger back.
   */
  setTriggerOnce(trigger: TriggerDef, once: boolean): void {
    trigger.once = once;
    const location = this.currentLocation;
    if (!location || once) {
      return;
    }
    this.state.delete(this.triggerKey(location.levelId, location.sceneId, trigger.id));
    if (this.scene instanceof StageScene) {
      this.scene.releaseTrigger(trigger.id);
    }
  }

  private triggerKey(levelId: string, sceneId: string, triggerId: string): string {
    return `trigger.${levelId}/${sceneId}/${triggerId}`;
  }

  private spentIds(levelId: string, sceneId: string): Set<string> {
    const prefix = this.triggerKey(levelId, sceneId, '');
    return new Set(this.state.keys(prefix).map((key) => key.slice(prefix.length)));
  }

  /** Triggers whose "requires" fails right now. */
  private gatedTriggerIds(scene: SceneDef): Set<string> {
    return new Set(
      scene.triggers.filter((trigger) => !meetsAll(this.state, trigger.requires)).map((trigger) => trigger.id),
    );
  }

  /** A state change can show or hide a trigger of the open scene at once. */
  private refreshGatedTriggers(): void {
    if (this.scene instanceof StageScene) {
      this.scene.setGatedTriggers(this.gatedTriggerIds(this.scene.definition));
    }
  }

  /** Scales ambience and effects together. 1 is full, 0 is silent. */
  setMasterVolume(volume: number): void {
    this.audio.setMasterVolume(volume);
  }

  get masterVolume(): number {
    return this.audio.volume;
  }

  get isTimerHeld(): boolean {
    return this.levelTimer.isHeld;
  }

  /** Freezes the level clock without pausing the rest of the game. */
  holdTimer(held: boolean): void {
    this.levelTimer.setHeld(held);
  }

  /** Debug tool. Removes seconds from the level clock. */
  trimTimer(seconds: number): void {
    this.levelTimer.skip(seconds);
  }

  shakeCamera(intensity = 10, durationMs = 300): void {
    this.camera.shake(intensity, durationMs);
  }

  resetCamera(): void {
    this.camera.reset();
  }

  /** Dev tool. Every lock forgets its wheels and opens again. */
  resetLocks(): void {
    this.lockScreen.close();
    this.lockStore.reset();
    this.state.deletePrefix('lock.');
    if (this.currentLocation) {
      void this.goTo(this.currentLocation.levelId, this.currentLocation.sceneId);
    }
  }

  /** Decodes every image and sound before the menu appears. */
  private async preloadAssets(): Promise<void> {
    const files = this.content.preloadFiles();
    const loading = this.loading;
    loading?.setProgress(0, files.length);
    await paintFrame();
    for (let index = 0; index < files.length; index += 1) {
      const file = files[index];
      if (!file) {
        continue;
      }
      try {
        if (file.kind === 'image') {
          await this.assets.preload(file.url, file.trim);
        } else {
          await this.audio.preload(file.url);
        }
      } catch (error) {
        console.warn(`Could not preload ${file.url}`, error);
      }
      loading?.setProgress(index + 1, files.length);
      await paintFrame();
    }
    if (loading) {
      this.screen.removeChild(loading.root);
      loading.destroy();
      this.loading = null;
    }
  }

  private handleResize(): void {
    const { width, height } = this.app.screen;
    const marginY = 36;
    const side = Math.floor(Math.min(width, Math.max(1, height - marginY * 2)));
    this.screenSide = side;
    this.screenX = Math.floor((width - side) / 2);
    this.screenY = Math.floor((height - side) / 2);
    this.screen.position.set(this.screenX, this.screenY);
    this.ui.position.set(this.screenX, this.screenY);
    this.pauseLayer.position.set(this.screenX, this.screenY);
    this.screenMask.clear();
    this.screenMask.roundRect(this.screenX, this.screenY, side, side, side * 0.06).fill(0xffffff);

    this.camera.setViewport(side, side);
    this.dialogue.resize(side, side);
    this.pauseMenu.resize(side, side);
    this.scene?.resize(side, side);
    this.levelTimer.resize(side);
    this.sideArrows.resize(side);
    this.lookTransition.resize(side);
    this.shop.resize(side);
    this.lockScreen.resize(side);
    this.focusScreen.resize(side);
    this.chapterCard.resize(side);
    this.popup.resize(side);
    this.toast.resize(side);
    this.subtitle.resize(side);
    this.coinBadge.resize(side);
    this.onboarding.resize(side);
    this.permission.resize(side);
    this.screenFx.resize(side);
    this.appPanel.resize(side);
    this.loading?.resize(side);
    this.events.emit('resize', { width: side, height: side });
  }

  /** normal.png at rest, interact.png over a button. Editor resize handles stay system cursors. */
  private async applyCursors(): Promise<void> {
    const normal = this.content.contentAssetUrl('/shared/cursors/normal.png');
    const interact = this.content.contentAssetUrl('/shared/cursors/interact.png');
    const [normalCursor, interactCursor] = await Promise.all([
      normal ? scaleCursor(normal, CURSOR_SCALE) : null,
      interact ? scaleCursor(interact, CURSOR_SCALE) : null,
    ]);
    if (normalCursor) {
      this.cursorNormal = normalCursor;
    }
    if (interactCursor) {
      this.cursorInteract = interactCursor;
    }
    this.app.canvas.style.cursor = this.cursorNormal;
  }

  private gameCursor(cursor: string | null): string {
    if (cursor === 'pointer') {
      return this.cursorInteract;
    }
    if (cursor === null || cursor === '') {
      return this.cursorNormal;
    }
    return cursor;
  }

  private bindInput(): void {
    const canvas = this.app.canvas;
    const toScreen = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: event.clientX - rect.left - this.screenX,
        y: event.clientY - rect.top - this.screenY,
      };
    };

    window.addEventListener('pointerdown', () => {
      this.audio.unlock();
    });

    window.addEventListener('pointermove', (event) => {
      const point = toScreen(event);
      if (this.paused) {
        canvas.style.cursor = this.gameCursor(this.pauseMenu.hover(point.x, point.y) ? 'pointer' : '');
        return;
      }
      if (this.chapterCard.isOpen) {
        canvas.style.cursor = this.cursorNormal;
        return;
      }
      if (this.permission.isOpen) {
        canvas.style.cursor = this.gameCursor(this.inScreen(point) && this.permission.hoverAt(point.x, point.y) ? 'pointer' : '');
        return;
      }
      if (this.onboarding.isOpen) {
        canvas.style.cursor = this.gameCursor(this.inScreen(point) && this.onboarding.hoverAt(point.x, point.y) ? 'pointer' : '');
        return;
      }
      if (this.popup.isOpen) {
        canvas.style.cursor = this.gameCursor(this.inScreen(point) && this.popup.hoverAt(point.x, point.y) ? 'pointer' : '');
        return;
      }
      if (this.appPanel.isOpen && !this.dialogue.isActive) {
        canvas.style.cursor = this.gameCursor(this.inScreen(point) && this.appPanel.hoverAt(point.x, point.y) ? 'pointer' : '');
        return;
      }
      if (this.shop.isOpen) {
        canvas.style.cursor = this.gameCursor(this.inScreen(point) && this.shop.hoverAt(point.x, point.y) ? 'pointer' : '');
        return;
      }
      if (this.lockScreen.isOpen && !this.dialogue.isActive) {
        canvas.style.cursor = this.gameCursor(this.inScreen(point) && this.lockScreen.hoverAt(point.x, point.y) ? 'pointer' : '');
        return;
      }
      if (this.focusScreen.isChoosing) {
        canvas.style.cursor = this.gameCursor(this.inScreen(point) && this.focusScreen.hoverAt(point.x, point.y) ? 'pointer' : '');
        return;
      }
      if (!this.scene?.isCapturingPointer()) {
        this.camera.setPointer(point.x, point.y);
      }
      const cursor = this.dialogue.hasChoices
        ? (this.dialogue.hover(point.x, point.y) ? 'pointer' : '')
        : this.dialogue.isActive
          ? null
          : this.sideArrows.hitAt(point.x, point.y)
            || (this.inScreen(point) && this.activeScript()?.hoverAt?.(point.x, point.y))
            || (this.inScreen(point) && this.scene instanceof StageScene && this.scene.helpAt(point.x, point.y))
            ? 'pointer'
            : (this.inScreen(point) ? (this.scene?.onPointerMove(point.x, point.y) ?? null) : null);
      canvas.style.cursor = this.gameCursor(cursor);
    });

    canvas.addEventListener('pointerdown', (event) => {
      this.audio.unlock();
      const point = toScreen(event);
      if (this.paused) {
        this.pauseMenu.pointerDown(point.x, point.y);
        return;
      }
      if (this.chapterCard.isOpen) {
        this.chapterCard.skip();
        return;
      }
      if (this.dialogue.isActive) {
        this.dialogue.advance(point.x, point.y);
        return;
      }
      if (this.permission.isOpen) {
        if (this.inScreen(point)) {
          this.permission.pointerDown(point.x, point.y);
        }
        return;
      }
      if (this.onboarding.isOpen) {
        if (this.inScreen(point)) {
          this.onboarding.pointerDown(point.x, point.y);
        }
        return;
      }
      if (this.popup.isOpen) {
        if (this.inScreen(point)) {
          this.popup.pointerDown(point.x, point.y);
        }
        return;
      }
      if (this.focusScreen.isOpen) {
        if (this.focusScreen.isChoosing && this.inScreen(point)) {
          this.focusScreen.pointerDown(point.x, point.y);
        }
        return;
      }
      if (this.appPanel.isOpen) {
        if (this.inScreen(point)) {
          this.appPanel.pointerDown(point.x, point.y);
        }
        return;
      }
      if (this.shop.isOpen) {
        if (this.inScreen(point)) {
          this.shop.pointerDown(point.x, point.y);
        }
        return;
      }
      if (this.lockScreen.isOpen) {
        if (this.inScreen(point)) {
          this.lockScreen.pointerDown(point.x, point.y);
        }
        return;
      }
      if (this.isPlaying() && !this.sessionEnding && this.activeScript()?.pointerDown?.(point.x, point.y)) {
        return;
      }
      const arrow = this.sideArrows.hitAt(point.x, point.y);
      if (arrow) {
        void this.onSideArrow(arrow);
        return;
      }
      if (this.inScreen(point) && this.scene instanceof StageScene && this.scene.helpAt(point.x, point.y)) {
        const url = this.content.contentAssetUrl('/shared/audio/click.wav');
        if (url) {
          this.audio.playSound(url, 0.7);
        }
        void this.popup.show(POMODORO_HELP);
        return;
      }
      if (this.inScreen(point)) {
        this.scene?.onPointerDown(point.x, point.y);
      }
    });

    window.addEventListener('pointerup', (event) => {
      this.audio.unlock();
      if (
        this.paused
        || this.dialogue.isActive
        || this.popup.isOpen
        || this.permission.isOpen
        || this.onboarding.isOpen
        || this.appPanel.isOpen
        || this.shop.isOpen
        || this.focusScreen.isOpen
        || this.chapterCard.isOpen
        || this.lockScreen.isOpen
      ) {
        return;
      }
      const point = toScreen(event);
      this.scene?.onPointerUp(point.x, point.y);
    });

    window.addEventListener('click', () => {
      this.audio.unlock();
    });

    window.addEventListener('wheel', (event) => {
      if (this.appPanel.isOpen) {
        this.appPanel.wheel(event.deltaY);
      } else if (this.shop.isOpen) {
        this.shop.wheel(event.deltaY);
      }
    }, { passive: true });

    window.addEventListener('keydown', (event) => {
      if (event.repeat || isTypingTarget(event.target)) {
        return;
      }
      this.audio.unlock();
      if (event.code === 'F6' && event.shiftKey) {
        event.preventDefault();
        void this.toggleDevTools();
        return;
      }
      if (this.chapterCard.isOpen) {
        if (event.code === 'Enter' || event.code === 'Space' || event.code === 'Escape') {
          event.preventDefault();
          this.chapterCard.skip();
        }
        return;
      }
      if (this.permission.isOpen) {
        if (this.permission.keyDown(event.code)) {
          event.preventDefault();
        }
        return;
      }
      if (this.onboarding.isOpen) {
        if (this.onboarding.keyDown(event.code)) {
          event.preventDefault();
        }
        return;
      }
      if (this.popup.isOpen) {
        if (event.code === 'Enter' || event.code === 'Space' || event.code === 'Escape') {
          event.preventDefault();
          this.popup.dismiss();
        }
        return;
      }
      if (this.focusScreen.isChoosing && !this.dialogue.isActive) {
        if (event.code === 'ArrowUp' || event.code === 'ArrowDown') {
          event.preventDefault();
          this.focusScreen.nudge(event.code === 'ArrowUp' ? -1 : 1);
          return;
        }
        if (event.code === 'Enter' || event.code === 'Space') {
          event.preventDefault();
          this.focusScreen.confirm();
          return;
        }
        if (event.code === 'Escape') {
          event.preventDefault();
          this.focusScreen.cancel();
          return;
        }
      }
      if (this.shop.isOpen && event.code === 'Escape') {
        event.preventDefault();
        this.shop.close();
        return;
      }
      if (this.appPanel.isOpen && !this.dialogue.isActive && !this.paused) {
        if (this.appPanel.keyDown(event.code)) {
          event.preventDefault();
        }
        return;
      }
      if (event.code === 'Space') {
        event.preventDefault();
      }
      // A script that cares whether the player touches anything hears every key first.
      if (!this.paused && !this.sessionEnding && !this.dialogue.isActive && this.isPlaying()
        && this.activeScript()?.keyDown?.(event.code)) {
        event.preventDefault();
        return;
      }
      if (!this.sessionEnding && isPauseKey(event.code) && (this.paused || this.isPlaying())) {
        event.preventDefault();
        this.togglePause();
        return;
      }
      if (this.paused) {
        return;
      }

      if (this.dialogue.isActive) {
        if (this.dialogue.hasChoices && (event.code === 'ArrowUp' || event.code === 'ArrowDown')) {
          event.preventDefault();
          this.dialogue.moveChoice(event.code === 'ArrowUp' ? -1 : 1);
        } else if (this.dialogue.hasChoices && (event.code === 'Enter' || event.code === 'Space')) {
          event.preventDefault();
          this.dialogue.confirmChoice();
        } else {
          const digit = choiceNumber(event.code);
          if (digit !== null) {
            this.dialogue.pick(digit);
          } else if (!this.dialogue.hasChoices && (event.code === 'Space' || event.code === 'Enter')) {
            this.dialogue.advance();
          } else if (event.code === 'Escape') {
            this.dialogue.close();
    this.camera.setZoomed(false);
          }
        }
        return;
      }
      if (this.lockScreen.isOpen) {
        return;
      }
      this.scene?.onKeyDown(event.code);
    });
  }

  /** Menus are the menu level. Pause only applies once Play has opened a level. */
  private inScreen(point: { x: number; y: number }): boolean {
    return point.x >= 0 && point.x <= this.screenSide && point.y >= 0 && point.y <= this.screenSide;
  }

  private isPlaying(): boolean {
    return this.currentLocation !== null && this.currentLocation.levelId !== 'menu';
  }

  private togglePause(): void {
    if (!this.scene || (!this.paused && !this.isPlaying())) {
      return;
    }
    this.setPaused(!this.paused);
  }

  private setPaused(paused: boolean): void {
    if (this.paused === paused) {
      return;
    }
    this.paused = paused;
    this.audio.setPaused(paused);
    this.play.filters = paused ? [this.blur] : null;
    this.blur.strength = PAUSE_CONFIG.blur;
    this.pauseMenu.setOpen(paused);
    this.app.canvas.style.cursor = this.cursorNormal;
  }

  private onPauseSelect(action: 'resume' | 'settings' | 'menu'): void {
    const url = this.content.contentAssetUrl('/shared/audio/click.wav');
    if (url) {
      this.audio.playSound(url, 0.7);
    }
    if (action === 'settings' && this.scene instanceof StageScene && this.currentLocation) {
      const held = { scene: this.scene, location: this.currentLocation };
      this.world.removeChild(held.scene.root);
      this.scene = null;
      this.currentLocation = null;
      this.setPaused(false);
      void this.openSettingsFromPause(held);
      return;
    }
    this.setPaused(false);
    if (action === 'menu') {
      void this.goTo('menu');
    }
  }

  /** Settings stays the menu scene. Back returns to the paused scene instead of Main. */
  private async openSettingsFromPause(held: { scene: StageScene; location: SceneLocation }): Promise<void> {
    this.keepTimer = true;
    await this.goTo('menu', 'settings');
    if (this.returnToPause) {
      held.scene.destroy();
      return;
    }
    if (this.currentLocation?.levelId === 'menu' && this.currentLocation.sceneId === 'settings') {
      this.returnToPause = held;
      return;
    }
    if (!this.scene) {
      this.scene = held.scene;
      this.currentLocation = held.location;
      this.world.addChild(held.scene.root);
      if (!this.paused) {
        this.setPaused(true);
      }
      return;
    }
    held.scene.destroy();
  }

  private returnToPausedScene(): void {
    const held = this.returnToPause;
    this.returnToPause = null;
    if (!held) {
      return;
    }

    this.actionToken += 1;
    this.dialogue.close();
    this.camera.setZoomed(false);
    if (this.scene && this.currentLocation) {
      this.events.emit('scene:exit', this.currentLocation);
      this.scene.destroy();
    }

    this.scene = held.scene;
    this.currentLocation = held.location;
    this.camera.setLocked(false);
    this.levelTimer.setVisible(true);
    this.world.addChild(held.scene.root);
    this.syncSideArrows();
    this.events.emit('scene:enter', held.location);
    this.refreshFullscreenLabel();
    this.syncAmbience(held.scene.level, held.scene.definition);
    this.setPaused(true);
  }

  /** Runs steps in order. A newer list, or a scene change, abandons this one. */
  private async runActions(level: LevelDef, actions: readonly ActionDef[], fromTrigger = false): Promise<void> {
    const token = ++this.actionToken;
    for (const action of actions) {
      if (token !== this.actionToken) {
        return;
      }
      if (action.type === 'sound') {
        const url = this.content.assetUrl(level.id, action.file);
        if (url) {
          this.audio.playSound(url, action.volume);
        }
      } else if (action.type === 'dialogue') {
        await this.playDialogueAndWait(action.id, fromTrigger && level.id !== 'menu');
      } else if (action.type === 'shake') {
        this.shakeCamera(action.intensity, action.durationMs);
      } else if (action.type === 'go') {
        if (this.returnToPause && action.sceneId === 'main') {
          this.returnToPausedScene();
          return;
        }
        await this.goTo(level.id, action.sceneId);
        return;
      } else if (action.type === 'level') {
        const target = this.content.resolveLevel(action.levelId, level);
        if (target) {
          await this.goTo(target.id);
        } else {
          console.warn(`Level "${action.levelId}" not found from "${level.id}"`);
        }
        return;
      } else if (action.type === 'set') {
        for (const [key, value] of Object.entries(action.values)) {
          this.state.set(key, value);
        }
      } else if (action.type === 'chapter') {
        if (!this.progression.startChapter(action.chapterId)) {
          console.warn(`Chapter "${action.chapterId}" not found`);
        }
      } else if (action.type === 'dev') {
        await this.toggleDevTools();
      } else if (action.type === 'fullscreen') {
        await this.toggleFullscreen();
      } else if (action.type === 'shop') {
        this.shop.openShop();
      } else if (action.type === 'focus') {
        await this.runFocus();
      } else if (action.type === 'lock') {
        this.openLockPanel(level, action.lockId);
        return;
      } else {
        window.close();
        await this.showNotice('Close this tab to leave.');
        return;
      }
    }
  }

  /** Opens a combination lock of this level. A solved lock stays shut for good. */
  private openLockPanel(level: LevelDef, lockId: string): void {
    const lock = this.content.lock(level, lockId);
    if (!lock) {
      console.warn(`Lock "${lockId}" not found in level "${level.id}"`);
      return;
    }
    const opened = this.lockScreen.open({
      key: lockKey(level.id, lock.id),
      def: lock,
      playSound: (cue) => {
        const url = this.content.assetUrl(level.id, cue.file);
        if (url) {
          this.audio.playSound(url, cue.volume);
        }
      },
    });
    if (!opened) {
      return;
    }
    this.openLock = { level, lock };
    this.camera.setPointer(this.screenSide / 2, this.screenSide / 2);
    this.events.emit('lock:open', { levelId: level.id, lockId: lock.id });
  }

  /** The panel closed on a solved lock. Its triggers go away before anyone else hears of it. */
  private onLockSolved(): void {
    const open = this.openLock;
    if (!open) {
      return;
    }
    this.state.set(`lock.${lockKey(open.level.id, open.lock.id)}`, true);
    if (this.scene instanceof StageScene && this.scene.level.id === open.level.id) {
      for (const id of this.solvedLockTriggers(open.level, this.scene.definition)) {
        this.scene.consumeTrigger(id);
      }
    }
    this.events.emit('lock:solved', { levelId: open.level.id, lockId: open.lock.id });
  }

  /** onSolved only runs when the player saw the lock open, not when a scene change cut it short. */
  private onLockClose(reason: LockCloseReason): void {
    const open = this.openLock;
    this.openLock = null;
    if (!open) {
      return;
    }
    const solved = this.lockStore.isSolved(lockKey(open.level.id, open.lock.id));
    this.events.emit('lock:close', { levelId: open.level.id, lockId: open.lock.id, solved });
    if (reason === 'solved' && open.lock.onSolved.length > 0) {
      void this.runActions(open.level, open.lock.onSolved);
    }
  }

  /** Triggers that open a lock already solved. They are hidden like spent ones. */
  private solvedLockTriggers(level: LevelDef, scene: SceneDef): string[] {
    return scene.triggers
      .filter((trigger) => trigger.actions.some((action) =>
        action.type === 'lock' && this.lockStore.isSolved(lockKey(level.id, action.lockId))))
      .map((trigger) => trigger.id);
  }

  /**
   * The chapter's title card the first time, then the black screen, one minute only,
   * then the level the chapter is at.
   * The length cannot move. That is the story.
   */
  private async runFocus(): Promise<void> {
    const plan = this.progression.nextFocus();
    if (plan.kind === 'blocked') {
      await this.popup.show({ text: plan.message, glitch: plan.glitch, tone: 'error' });
      return;
    }
    if (plan.kind === 'none') {
      console.warn('Start Focus has no level to open. Check content/chapters');
      return;
    }
    // Asked once, as a phone does, and never before the first session: on day one the app
    // is still just a timer. Either answer lets the session start; the story can read it later.
    const firstId = plan.chapter.levels[0]?.levelId;
    const isFirstLevel = firstId === plan.level.id || firstId === plan.level.localId;
    if (!isFirstLevel && !this.state.text(CAMERA_KEY)) {
      const answer = await this.permission.ask(CAMERA_REQUEST);
      this.state.set(CAMERA_KEY, answer === 'allow' ? 'allowed' : 'denied');
    }
    const { chapter, level } = plan;
    const token = ++this.focusToken;
    if (!plan.picker) {
      // A level that opens at once: no title card, no timer to set.
      await this.goTo(level.id);
      return;
    }
    const firstTime = this.progression.needsTitleCard(chapter);
    if (firstTime) {
      await this.chapterCard.play(chapter.title, chapter.name);
      if (token !== this.focusToken) {
        this.chapterCard.close();
        return;
      }
    }
    const picked = this.focusScreen.open();
    this.chapterCard.close();
    const choice = await picked;
    if (token !== this.focusToken) {
      return;
    }
    if (choice !== 'ok') {
      this.focusScreen.close();
      return;
    }
    if (firstTime) {
      this.progression.markTitleCardSeen(chapter);
    }
    const url = this.content.contentAssetUrl('/shared/audio/click.wav');
    if (url) {
      this.audio.playSound(url, 0.7);
    }
    await this.goTo(level.id);
    if (token !== this.focusToken) {
      return;
    }
    this.focusScreen.close();
    if (this.progression.day(chapter) === 0 && this.currentLocation?.levelId === level.id) {
      this.events.emit('chapter:start', { chapterId: chapter.id });
    }
  }

  /** 00:00. The frame fades out, then the menu returns. */
  private onTimerComplete(): void {
    if (this.sessionEnding || !this.isPlaying()) {
      return;
    }
    if (this.activeScript()?.timerComplete?.()) {
      return;
    }
    void this.endSession();
  }

  private async endSession(): Promise<void> {
    if (this.sessionEnding) {
      return;
    }
    this.sessionEnding = true;
    const token = ++this.focusToken;
    this.actionToken += 1;
    while (this.dialogue.isActive && token === this.focusToken) {
      await wait(40);
    }
    if (token !== this.focusToken) {
      this.sessionEnding = false;
      return;
    }
    await this.focusScreen.fadeToBlack(900);
    if (token !== this.focusToken) {
      this.sessionEnding = false;
      return;
    }
    const unlockedShop = this.progression.completeDay();
    this.wallet.earn(DAY_COINS);
    // A level may sum up its own day, such as a session report. Read before the menu replaces it.
    const summary = this.activeScript()?.summary?.(unlockedShop) ?? dayCompleteMessage(unlockedShop);
    await this.goTo('menu');
    if (token !== this.focusToken) {
      return;
    }
    this.focusScreen.close();
    this.sessionEnding = false;
    if (this.currentLocation?.levelId !== 'menu') {
      return;
    }
    if (summary) {
      await this.popup.show(summary);
    }
  }

  /**
   * The coin badge lives on the menu only: never during a focus session.
   * It also hides behind full screens: loading, focus, the chapter card, the shop (it shows its own), the app and locks.
   */
  private coinBadgeVisible(): boolean {
    return this.currentLocation?.levelId === 'menu'
      && !this.loading
      && !this.onboarding.isOpen
      && !this.focusScreen.isOpen
      && !this.chapterCard.isOpen
      && !this.shop.isOpen
      && !this.appPanel.isOpen
      && !this.lockScreen.isOpen;
  }

  /** A notification. One from Iris wears her portrait. */
  private showToast(message: ToastMessage): void {
    if (message.from === 'iris') {
      void this.portraitTexture('Iris').then((texture) => this.toast.show(message, texture));
      return;
    }
    this.toast.show(message);
  }

  private showNotice(text: string): Promise<void> {
    return new Promise((resolve) => {
      this.dialogue.start([{ speaker: '', text }], () => resolve());
    });
  }

  private onLevelTimerChange(remaining: number, previous: number): void {
    this.activeScript()?.timerChange?.(remaining, previous);
  }

  /** HUD arrows live on the UI layer. A level script decides when they belong. */
  private syncSideArrows(): void {
    if (this.activeScript()?.wantsSideArrows?.()) {
      void this.sideArrows.show(this.content, this.assets);
      return;
    }
    this.sideArrows.hide();
  }

  private async onSideArrow(arrow: SideArrow): Promise<void> {
    if (this.lookTransition.busy || this.sessionEnding) {
      return;
    }
    await this.activeScript()?.sideArrow?.(arrow);
  }

  private startLevelScript(level: LevelDef): void {
    const create = LEVEL_SCRIPTS[level.id];
    const run = ++this.scriptRun;
    this.levelScript = create ? { levelId: level.id, script: create(this.levelContext(level.id, run)) } : null;
  }

  /** The script only hears the game while the player is in its level. */
  private activeScript(): LevelScript | null {
    const active = this.levelScript;
    return active && this.currentLocation?.levelId === active.levelId ? active.script : null;
  }

  private levelContext(levelId: string, run: number): LevelContext {
    const game = this;
    /** A script left behind by a restart of the same level must not touch the new run. */
    const here = () => game.currentLocation?.levelId === levelId && game.scriptRun === run;
    return {
      content: this.content,
      state: this.state,
      timer: this.levelTimer,
      lookTransition: this.lookTransition,
      focusScreen: this.focusScreen,
      get scene() {
        return here() && game.scene instanceof StageScene ? game.scene : null;
      },
      isHere: here,
      get sessionEnding() {
        return game.sessionEnding;
      },
      playSound: (path, volume = 1) => {
        const url = this.content.contentAssetUrl(path);
        if (url) {
          this.audio.playSound(url, volume);
        }
      },
      playAmbience: (path, volume = 1, fadeSeconds) => {
        this.audio.playAmbience(path ? this.content.contentAssetUrl(path) : null, volume, fadeSeconds);
      },
      playDialogue: (knot, options) => this.playDialogueAndWait(knot, false, options?.keepMusic),
      showPopup: (message) => this.popup.show(message),
      showOnboarding: (pages) => this.onboarding.show(pages),
      toast: (message) => this.showToast(message),
      say: (text, holdMs) => this.showToast({ from: 'iris', text, holdMs: holdMs ?? guideHoldMs(text), guide: true }),
      openApp: (doc, onAction) => this.appPanel.open(doc, (action) => {
        if (action.endsWith(':wrong')) {
          this.playSfx(SFX.error, 0.6);
        }
        onAction?.(action);
      }),
      updateApp: (doc) => this.appPanel.update(doc),
      closeApp: () => this.appPanel.close(),
      get appPage() {
        return game.appPanel.page;
      },
      fx: this.screenFx,
      get frameSide() {
        return game.screenSide;
      },
      preload: async (paths) => {
        await Promise.all(paths.map(async (path) => {
          const url = this.content.contentAssetUrl(path);
          if (url) {
            await this.assets.loadImage(url, { trim: false });
          }
        }));
      },
      titleCard: async (title, name) => {
        await this.chapterCard.play(title, name);
        this.chapterCard.close();
      },
      endDay: () => {
        void this.endSession();
      },
      goMenu: async () => {
        await this.goTo('menu');
        this.focusScreen.close();
        this.screenFx.clear();
        this.sessionEnding = false;
      },
      shake: (intensity, durationMs) => this.shakeCamera(intensity, durationMs),
      setZoomed: (zoomed) => this.camera.setZoomed(zoomed),
      setCameraLocked: (locked) => this.camera.setLocked(locked),
      cancelActions: () => {
        this.actionToken += 1;
      },
      openLock: (lockId) => {
        const level = this.content.level(levelId);
        if (level && this.currentLocation?.levelId === levelId) {
          this.openLockPanel(level, lockId);
        }
      },
      showSideArrows: () => this.sideArrows.show(this.content, this.assets),
      hideSideArrows: () => this.sideArrows.hide(),
      beginEnding: () => {
        this.sessionEnding = true;
        this.actionToken += 1;
        return ++this.focusToken;
      },
      isEnding: (token) => token === this.focusToken,
      abortEnding: () => {
        this.sessionEnding = false;
      },
    };
  }

  private cancelUnduck(): void {
    if (this.unduckTimer !== null) {
      clearTimeout(this.unduckTimer);
      this.unduckTimer = null;
    }
  }

  private async playDialogueAndWait(dialogueId: string, zoom = false, keepMusic = false): Promise<void> {
    const story = this.content.story;
    if (!story || !this.content.hasKnot(dialogueId)) {
      console.warn(`Dialogue "${dialogueId}" not found`);
      return;
    }

    const token = ++this.dialogueToken;
    if (zoom) {
      this.camera.setZoomed(true);
    }
    this.subtitle.clear();
    this.toast.clearGuide();
    this.events.emit('dialogue:start', { dialogueId });
    // The music steps back while someone talks, unless the scene wants it loud.
    this.cancelUnduck();
    this.audio.duck(keepMusic ? 1 : DIALOGUE_DUCK);
    const ending = await this.dialogue.play(story, dialogueId, (effect) => {
      this.applyInkEffect(effect);
    });
    if (token !== this.dialogueToken) {
      return;
    }
    // Not at once: scenes often chain dialogues around a short cut, and the music must not pump between them.
    this.cancelUnduck();
    this.unduckTimer = setTimeout(() => {
      this.unduckTimer = null;
      this.audio.duck(1);
    }, UNDUCK_DELAY_MS);
    if (zoom) {
      this.camera.setZoomed(false);
    }
    this.events.emit('dialogue:end', { dialogueId });
    await this.applyInkEnding(ending);
  }

  private applyInkEffect(effect: InkEffect): void {
    if (effect.type === 'sound') {
      const url = this.content.contentAssetUrl(effect.file);
      if (url) {
        this.audio.playSound(url, effect.volume);
      }
      return;
    }
    if (effect.type === 'shake') {
      this.shakeCamera(effect.intensity, effect.durationMs);
      return;
    }
    if (effect.type === 'event') {
      this.events.emit('dialogue:event', { name: effect.name });
      this.activeScript()?.inkEvent?.(effect.name);
    }
  }

  private async applyInkEnding(effect: InkEffect | null): Promise<void> {
    if (!effect || this.sessionEnding) {
      return;
    }
    if (effect.type === 'go' && this.currentLocation) {
      await this.goTo(this.currentLocation.levelId, effect.sceneId);
      return;
    }
    if (effect.type === 'level') {
      const from = this.currentLocation ? this.content.level(this.currentLocation.levelId) : null;
      const target = this.content.resolveLevel(effect.levelId, from);
      if (target) {
        await this.goTo(target.id);
      } else {
        console.warn(`Ink "# level: ${effect.levelId}" names no level`);
      }
      return;
    }
    if (effect.type === 'quit') {
      window.close();
      await this.showNotice('Close this tab to leave.');
    }
  }

  /** A short sound from content/shared/audio, if the file exists. */
  private playSfx(path: string, volume: number): void {
    const url = this.content.contentAssetUrl(path);
    if (url) {
      this.audio.playSound(url, volume);
    }
  }

  private syncAmbience(level: LevelDef, scene: SceneDef): void {
    const cue = scene.ambience ?? level.ambience;
    if (!cue) {
      this.audio.playAmbience(null, 0);
      return;
    }
    const url = this.content.assetUrl(level.id, cue.file);
    if (!url) {
      return;
    }
    this.audio.playAmbience(url, cue.volume);
  }
}

/** Share of the music's volume left under a dialogue. */
const DIALOGUE_DUCK = 0.4;
/** Milliseconds the music stays low after a dialogue, in case another one follows. */
const UNDUCK_DELAY_MS = 5500;
const CURSOR_SCALE = 2;
/** Silence on black before the chapter intro's first line. */
const INTRO_BLACK_MS = 1200;

/** A custom cursor image. The tip sits on the top-left pixel. */
function cursorUrl(url: string): string {
  return `url("${url}") 0 0, auto`;
}

/** Draws the cursor bigger without blurring its pixels. Browsers ignore a CSS scale on cursor images. */
async function scaleCursor(url: string, scale: number): Promise<string> {
  try {
    const image = await loadCursorImage(url);
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth * scale;
    canvas.height = image.naturalHeight * scale;
    const context = canvas.getContext('2d');
    if (!context || canvas.width === 0) {
      return cursorUrl(url);
    }
    context.imageSmoothingEnabled = false;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) {
      return cursorUrl(url);
    }
    return cursorUrl(URL.createObjectURL(blob));
  } catch {
    return cursorUrl(url);
  }
}

function loadCursorImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load cursor ${url}`));
    image.src = url;
  });
}

/** One name per lock across the whole game, as the LockStore keeps it. */
function lockKey(levelId: string, lockId: string): string {
  return `${levelId}/${lockId}`;
}

/** The dialogue field is the first step, then anything listed in onEnter. */
function enterActions(scene: SceneDef): readonly ActionDef[] {
  if (!scene.dialogue) {
    return scene.onEnter;
  }
  return [{ type: 'dialogue', id: scene.dialogue }, ...scene.onEnter];
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

/** Lets the loading counter paint before the next file is decoded. */
function paintFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => resolve());
  });
}

function choiceNumber(code: string): number | null {
  if (!/^Digit[1-9]$/.test(code)) {
    return null;
  }
  return Number(code.slice(5)) - 1;
}

function isTypingTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement;
}

/** How long one of Iris's guide lines stays up: long enough to read, never a flash. */
function guideHoldMs(text: string): number {
  return Math.min(6500, Math.max(3200, 1400 + text.length * 55));
}
