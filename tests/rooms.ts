import { readFileSync } from 'node:fs';
import { completeRoom, type RoomData, type RoomFile } from '../src/world/roomData';

export const readAsset = <T>(path: string) => JSON.parse(readFileSync(`assets/${path}`, 'utf8')) as T;

const order = readAsset<{ levels: string[]; sandbox: string }>('data/levels.json');
export const LEVELS = order.levels;
export const SANDBOX = order.sandbox;

export const readRoom = (name: string): RoomData => completeRoom(readAsset<RoomFile>(`rooms/${name}.json`));
