import { GameState, EntityType, WeaponType, Vector, Bullet, Loot, Player } from './types';
import { MAP_SIZE, INITIAL_PLAYER_COUNT, WEAPONS, ZONE_DAMAGE, PLAYER_SPEED, BOT_SPEED } from './constants';

export class GameEngine {
  state: GameState;
  private lastUpdate: number = 0;
  private keys: Set<string> = new Set();
  private mousePos: Vector = { x: 0, y: 0 };
  private onStateChange: (state: GameState) => void;

  constructor(playerName: string, onStateChange: (state: GameState) => void) {
    this.onStateChange = onStateChange;
    this.state = this.initializeGame(playerName);
  }

  private initializeGame(playerName: string): GameState {
    const player: Player = {
      id: 'player_1',
      name: playerName,
      pos: { x: MAP_SIZE / 2, y: MAP_SIZE / 2 },
      angle: 0,
      health: 200,
      maxHealth: 200,
      armor: 100,
      weapon: WeaponType.PISTOL,
      kills: 0,
      isDead: false,
      type: EntityType.PLAYER,
    };

    const bots: Player[] = Array.from({ length: INITIAL_PLAYER_COUNT - 1 }).map((_, i) => ({
      id: `bot_${i}`,
      name: `Survivor ${i + 1}`,
      pos: { 
        x: Math.random() * (MAP_SIZE - 200) + 100, 
        y: Math.random() * (MAP_SIZE - 200) + 100 
      },
      angle: Math.random() * Math.PI * 2,
      health: 100,
      maxHealth: 100,
      armor: 0,
      weapon: WeaponType.PISTOL,
      kills: 0,
      isDead: false,
      type: EntityType.BOT,
    }));

    const loot: Loot[] = Array.from({ length: 100 }).map((_, i) => ({
      id: `loot_${i}`,
      pos: { x: Math.random() * MAP_SIZE, y: Math.random() * MAP_SIZE },
      type: [WeaponType.AK47, WeaponType.MP40][Math.floor(Math.random() * 2)],
    }));

    return {
      player,
      bots,
      bullets: [],
      loot,
      zone: {
        pos: { x: MAP_SIZE / 2, y: MAP_SIZE / 2 },
        currentRadius: MAP_SIZE / 1.5,
        targetRadius: MAP_SIZE / 1.5,
      },
      aliveCount: INITIAL_PLAYER_COUNT,
      killFeed: [],
    };
  }

  handleKeyDown(key: string) { this.keys.add(key.toLowerCase()); }
  handleKeyUp(key: string) { this.keys.delete(key.toLowerCase()); }
  handleMouseMove(pos: Vector) { this.mousePos = pos; }

  handleShoot() {
    if (this.state.player.isDead) return;
    this.spawnBullet(this.state.player);
  }

  private spawnBullet(shooter: Player) {
    const weapon = WEAPONS[shooter.weapon];
    const id = Math.random().toString(36).substr(2, 9);
    
    this.state.bullets.push({
      id,
      pos: { ...shooter.pos },
      velocity: {
        x: Math.cos(shooter.angle) * weapon.bulletSpeed,
        y: Math.sin(shooter.angle) * weapon.bulletSpeed,
      },
      damage: weapon.damage,
      ownerId: shooter.id,
      rangeRemaining: weapon.range,
    });
  }

  update(timestamp: number) {
    const dt = timestamp - (this.lastUpdate || timestamp);
    this.lastUpdate = timestamp;

    if (this.state.player.isDead) {
      this.onStateChange({ ...this.state });
      return;
    }

    this.updatePlayer(dt);
    this.updateBots(dt);
    this.updateBullets(dt);
    this.updateZone(dt);
    this.checkCollisions();

    this.state.aliveCount = this.state.bots.filter(b => !b.isDead).length + (this.state.player.isDead ? 0 : 1);
    
    this.onStateChange({ ...this.state });
  }

  private updatePlayer(dt: number) {
    const p = this.state.player;
    let dx = 0;
    let dy = 0;

    if (this.keys.has('w')) dy -= 1;
    if (this.keys.has('s')) dy += 1;
    if (this.keys.has('a')) dx -= 1;
    if (this.keys.has('d')) dx += 1;

    if (dx !== 0 || dy !== 0) {
      const length = Math.sqrt(dx * dx + dy * dy);
      p.pos.x += (dx / length) * PLAYER_SPEED;
      p.pos.y += (dy / length) * PLAYER_SPEED;
    }

    // Keep in bounds
    p.pos.x = Math.max(0, Math.min(MAP_SIZE, p.pos.x));
    p.pos.y = Math.max(0, Math.min(MAP_SIZE, p.pos.y));

    // Update angle based on mouse
    const centerX = window.innerWidth / 2;
    const centerY = window.innerHeight / 2;
    p.angle = Math.atan2(this.mousePos.y - centerY, this.mousePos.x - centerX);

    // Looting
    this.state.loot = this.state.loot.filter(l => {
      const dist = Math.hypot(p.pos.x - l.pos.x, p.pos.y - l.pos.y);
      if (dist < 30) {
        p.weapon = l.type;
        return false;
      }
      return true;
    });
  }

  private updateBots(dt: number) {
    this.state.bots.forEach(bot => {
      if (bot.isDead) return;

      // Simple AI: Move towards center if outside zone, otherwise wander
      const distToCenter = Math.hypot(bot.pos.x - this.state.zone.pos.x, bot.pos.y - this.state.zone.pos.y);
      if (distToCenter > this.state.zone.currentRadius * 0.8) {
        const angle = Math.atan2(this.state.zone.pos.y - bot.pos.y, this.state.zone.pos.x - bot.pos.x);
        bot.pos.x += Math.cos(angle) * BOT_SPEED;
        bot.pos.y += Math.sin(angle) * BOT_SPEED;
        bot.angle = angle;
      } else {
        // Wandering logic
        if (Math.random() < 0.02) bot.angle += (Math.random() - 0.5) * 1;
        bot.pos.x += Math.cos(bot.angle) * BOT_SPEED;
        bot.pos.y += Math.sin(bot.angle) * BOT_SPEED;
      }

      // Keep in bounds
      bot.pos.x = Math.max(0, Math.min(MAP_SIZE, bot.pos.x));
      bot.pos.y = Math.max(0, Math.min(MAP_SIZE, bot.pos.y));

      // Bot shooting at player
      if (Math.hypot(bot.pos.x - this.state.player.pos.x, bot.pos.y - this.state.player.pos.y) < 500) {
        if (Math.random() < 0.01) {
          bot.angle = Math.atan2(this.state.player.pos.y - bot.pos.y, this.state.player.pos.x - bot.pos.x);
          this.spawnBullet(bot);
        }
      }
    });
  }

  private updateBullets(dt: number) {
    this.state.bullets = this.state.bullets.filter(b => {
      b.pos.x += b.velocity.x;
      b.pos.y += b.velocity.y;
      b.rangeRemaining -= Math.sqrt(b.velocity.x**2 + b.velocity.y**2);
      return b.rangeRemaining > 0;
    });
  }

  private updateZone(dt: number) {
    const z = this.state.zone;
    if (z.currentRadius > z.targetRadius) {
      z.currentRadius -= 0.1;
    } else {
       // Periodically shrink further
       if (Math.random() < 0.0005 && z.targetRadius > 200) {
         z.targetRadius *= 0.7;
       }
    }

    // Zone damage
    const checkZone = (entity: Player) => {
      const dist = Math.hypot(entity.pos.x - z.pos.x, entity.pos.y - z.pos.y);
      if (dist > z.currentRadius) {
        entity.health -= 0.1; // Tick damage
        if (entity.health <= 0) {
          entity.isDead = true;
          this.addToKillFeed(`${entity.name} eliminated by zone`);
        }
      }
    };

    if (!this.state.player.isDead) checkZone(this.state.player);
    this.state.bots.forEach(b => !b.isDead && checkZone(b));
  }

  private checkCollisions() {
    this.state.bullets = this.state.bullets.filter(bullet => {
      let hit = false;

      // Check player hit
      if (bullet.ownerId !== this.state.player.id && !this.state.player.isDead) {
        const dist = Math.hypot(bullet.pos.x - this.state.player.pos.x, bullet.pos.y - this.state.player.pos.y);
        if (dist < 20) {
          this.state.player.health -= bullet.damage;
          if (this.state.player.health <= 0) {
            this.state.player.isDead = true;
            this.addToKillFeed(`You were eliminated`);
          }
          hit = true;
        }
      }

      // Check bot hits
      this.state.bots.forEach(bot => {
        if (!hit && bullet.ownerId !== bot.id && !bot.isDead) {
          const dist = Math.hypot(bullet.pos.x - bot.pos.x, bullet.pos.y - bot.pos.y);
          if (dist < 20) {
            bot.health -= bullet.damage;
            if (bot.health <= 0) {
              bot.isDead = true;
              if (bullet.ownerId === 'player_1') {
                this.state.player.kills++;
                this.addToKillFeed(`You eliminated ${bot.name}`);
              } else {
                const killer = this.state.bots.find(b => b.id === bullet.ownerId);
                this.addToKillFeed(`${bot.name} eliminated by ${killer?.name || 'Someone'}`);
              }
            }
            hit = true;
          }
        }
      });

      return !hit;
    });
  }

  private addToKillFeed(msg: string) {
    this.state.killFeed.unshift(msg);
    if (this.state.killFeed.length > 5) this.state.killFeed.pop();
  }
}
