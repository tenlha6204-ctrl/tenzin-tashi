export type Vector = { x: number; y: number };

export enum EntityType {
  PLAYER = 'PLAYER',
  BOT = 'BOT',
}

export enum WeaponType {
  PISTOL = 'PISTOL',
  AK47 = 'AK47',
  MP40 = 'MP40',
}

export interface Bullet {
  id: string;
  pos: Vector;
  velocity: Vector;
  damage: number;
  ownerId: string;
  rangeRemaining: number;
}

export interface Loot {
  id: string;
  pos: Vector;
  type: WeaponType;
}

export interface Player {
  id: string;
  name: string;
  pos: Vector;
  angle: number;
  health: number;
  maxHealth: number;
  armor: number;
  weapon: WeaponType;
  kills: number;
  isDead: boolean;
  type: EntityType;
}

export interface GameState {
  player: Player;
  bots: Player[];
  bullets: Bullet[];
  loot: Loot[];
  zone: {
    pos: Vector;
    currentRadius: number;
    targetRadius: number;
  };
  aliveCount: number;
  killFeed: string[];
}
