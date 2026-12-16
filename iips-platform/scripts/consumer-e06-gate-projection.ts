/** Validate a Consumer E-06 observation projection using the actual gate executor. */
import {readFileSync} from 'node:fs';
import {e06Shortfalls,OBSERVATION_FLOORS} from './lib/w11deGate';
const observation=JSON.parse(readFileSync(0,'utf8'));
const floor=OBSERVATION_FLOORS.find(x=>x.engineId==='sector.consumer');
const shortfalls=e06Shortfalls('sector.consumer',floor,observation);
console.log(JSON.stringify({engineId:'sector.consumer',shortfalls}));
if(shortfalls.length)process.exitCode=1;
