import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync('assets/js/app.accessibility-20261202.js', 'utf8');
const parseMatch = source.match(/function parseISO\(s\)\{[\s\S]*?\n\}/);
assert.ok(parseMatch, 'parseISO doit exister');
const parseISO = new Function('s', parseMatch[0] + '; return parseISO(s);');
const validMatch = source.match(/function isValidISODate\(s\)\{[\s\S]*?\n\}/);
assert.ok(validMatch, 'isValidISODate doit exister');
const isValidISODate = new Function('parseISO', 's', validMatch[0] + '; return isValidISODate(s);').bind(null, parseISO);

assert.deepEqual(parseISO('2024-02-29'), { y: 2024, m: 1, d: 29 });
assert.equal(isValidISODate('2024-02-29'), true);
assert.equal(isValidISODate('2025-02-29'), false);
assert.equal(isValidISODate('2026-02-31'), false);
assert.equal(isValidISODate(''), false);
assert.equal(isValidISODate('01/12/2026'), false);
assert.ok(Number.isNaN(parseISO('not-a-date').y), 'une date invalide ne doit jamais devenir 01/01/2000');

const tzMatch = source.match(/function dateInTimeZoneISO\(date, timeZone\)\{[\s\S]*?\n\}/);
assert.ok(tzMatch, 'dateInTimeZoneISO doit exister');
const dateInTimeZoneISO = new Function('date', 'timeZone', tzMatch[0] + '; return dateInTimeZoneISO(date,timeZone);');
assert.equal(dateInTimeZoneISO(new Date('2026-12-02T02:30:00Z'), 'America/Guadeloupe'), '2026-12-01');
assert.equal(dateInTimeZoneISO(new Date('2026-12-02T06:30:00Z'), 'America/Guadeloupe'), '2026-12-02');

assert.ok(source.includes('function alert(message){ showNotice(message); }'), 'les alertes natives sont remplacées par une modale PWA');
assert.match(source, /function voiceContextAgenda[\s\S]*?dateInTimeZoneISO\(new Date\(\),'America\/Guadeloupe'\)/);
console.log('Tests robustesse dates/fuseau : OK');

assert.ok(source.includes('function askConfirm(message)'), 'les confirmations utilisent la modale PWA');
assert.ok(source.includes('function askText(message'), 'les saisies utilisent la modale PWA');
assert.equal(source.includes('window.prompt('), false, 'aucun prompt natif restant');
assert.equal(source.includes('window.confirm('), false, 'aucun confirm natif restant');

assert.ok(source.includes('function reportNonFatalError(error)'), 'les erreurs récupérées sont journalisées');
