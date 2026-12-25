import { Container, Sprite, type Texture } from 'pixi.js';

/**
 * 「每影格重擺」的 Sprite 池：begin() → 需要幾個就 next() 幾次 → end() 把多的藏起來。
 * 模擬層的物件不用持有 Sprite，兩邊完全解耦。
 */
export class SpriteBank {
  readonly layer: Container;
  private readonly sprites: Sprite[] = [];
  private used = 0;
  private lastUsed = 0;

  constructor(parent: Container) {
    this.layer = new Container();
    this.layer.eventMode = 'none';
    parent.addChild(this.layer);
  }

  begin(): void {
    this.lastUsed = this.used;
    this.used = 0;
  }

  next(tex: Texture, x: number, y: number, rotation = 0, sx = 1, sy = sx, alpha = 1, tint = 0xffffff): Sprite {
    let s = this.sprites[this.used];
    if (!s) {
      s = new Sprite(tex);
      s.anchor.set(0.5);
      this.sprites.push(s);
      this.layer.addChild(s);
    }
    this.used++;
    if (s.texture !== tex) s.texture = tex;
    s.visible = true;
    s.position.set(x, y);
    s.rotation = rotation;
    s.scale.set(sx, sy);
    s.alpha = alpha;
    s.tint = tint;
    return s;
  }

  end(): void {
    for (let i = this.used; i < this.lastUsed; i++) this.sprites[i]!.visible = false;
  }
}
