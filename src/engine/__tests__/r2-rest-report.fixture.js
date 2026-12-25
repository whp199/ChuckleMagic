// What the coverage report says about a printed card: one true or false for each of its lines.
import { classifyPerAbility } from '../../../scripts/coverage-report.mjs';
import { card } from './r2-rest.fixture';
import * as abilities from '../abilities';
import * as abilityTriggers from '../abilityTriggers';
import * as asEnters from '../asEnters';
import * as auras from '../auras';
import * as battles from '../battles';
import * as castFaces from '../castFaces';
import * as castingTiming from '../castingTiming';
import * as effects from '../effects';
import * as equipment from '../equipment';
import * as eventAmount from '../eventAmount';
import * as events from '../events';
import * as gift from '../gift';
import * as landEntry from '../landEntry';
import * as mutations from '../mutations';
import * as planeswalkers from '../planeswalkers';
import * as prepare from '../prepare';
import * as replacements from '../replacements';
import * as splitFaces from '../splitFaces';
import * as statics from '../statics';
import * as targeting from '../targeting';
import * as transform from '../transform';
import * as unreadEffects from '../unreadEffects';
import * as rules from '../../services/rules';
import * as triggers from '../../services/triggers';

const engine = { abilities, abilityTriggers, asEnters, auras, battles, castFaces, castingTiming, effects, equipment, eventAmount, events, gift, landEntry, mutations, planeswalkers, prepare, replacements, splitFaces, statics, targeting, transform, unreadEffects, rules, triggers };

export const servedLines = name => { const r = classifyPerAbility(card(name), engine); return (r.rows || r).map(row => !!row.served); };
