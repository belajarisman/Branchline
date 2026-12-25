// The eight interventional cases, in playing order.
import { locate } from './cases.js';
import { hemoptysis, toilet } from './proc-bleed.js';
import { coneBeam } from './proc-fluoro.js';
import { cao } from './proc-cao.js';
import { ebusTb } from './proc-ebus.js';
import { valves, denervation, spigot } from './proc-devices.js';
locate(coneBeam);
export const PROCS = [hemoptysis, coneBeam, cao, ebusTb, toilet, valves, denervation, spigot];
