import type { Object3D } from 'three';
import { findPart } from '../render/ModelLibrary';
import type { EnemiesTuning } from './Enemies';
import { ANCHOR_UP } from './HarpoonerView';
import { DRAWN, NinjaRig } from './ninjaPoses';
import { LUNGE, RAISED, SamuraiRig } from './samuraiPoses';

type Pose = (model: Object3D, modelName: string) => void;

/** How dummies stand that look like these enemies: as if they were about to attack. Others need no pose. */
export const FIGHTING_POSES: Partial<Record<keyof EnemiesTuning, Pose>> = {
  samurai(model, modelName) {
    const rig = new SamuraiRig(model, modelName);
    rig.pose(RAISED, 1);
    rig.poseLegs(LUNGE, 1);
  },
  ninja(model, modelName) {
    new NinjaRig(model, modelName).pose(DRAWN, 1);
  },
  harpooner(model, modelName) {
    const find = (name: string) => findPart(model, name, modelName);
    find('body').rotation.x = 0.12;
    find('anchor_arm').rotation.x = ANCHOR_UP;
    find('left_leg').rotation.x = 0.3;
    find('right_leg').rotation.x = -0.3;
  },
};
