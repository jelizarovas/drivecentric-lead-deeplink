import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseDriveCentricUrl } from '../extension/shared/deeplink-parser.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const popupHtml = fs.readFileSync(path.join(ROOT, 'extension/popup.html'), 'utf8');
const popupCss = fs.readFileSync(path.join(ROOT, 'extension/popup.css'), 'utf8');
const popupJs = fs.readFileSync(path.join(ROOT, 'extension/popup.js'), 'utf8');

test('deeplink parser extracts UUID leadId and optional storeId across all formats', () => {
  const lead = '11111111-1111-4111-8111-111111111111';
  const store = '22222222-2222-4222-8222-222222222222';

  assert.equal(parseDriveCentricUrl(`drivecentric://lead/${lead}`)?.leadId, lead);
  assert.equal(parseDriveCentricUrl(`drivecentric:/${lead}`)?.leadId, lead);
  assert.equal(parseDriveCentricUrl(`drivecentric://${lead}`)?.leadId, lead);
  assert.equal(parseDriveCentricUrl(`drivecentric:${lead}`)?.leadId, lead);

  const withQuery = parseDriveCentricUrl(`drivecentric://lead/${lead}?storeId=${store}`);
  assert.equal(withQuery?.leadId, lead);
  assert.equal(withQuery?.storeId, store);

  const withPath = parseDriveCentricUrl(`drivecentric://store/${store}/lead/${lead}`);
  assert.equal(withPath?.leadId, lead);
  assert.equal(withPath?.storeId, store);

  assert.equal(parseDriveCentricUrl('not-a-deeplink'), null);
  assert.equal(parseDriveCentricUrl('drivecentric://'), null);
});

test('popup markup enforces accessibility and single-task hierarchy', () => {
  assert.match(popupHtml, /<label[^>]*for="lead-id-input"[^>]*>Lead ID<\/label>/);
  assert.match(popupHtml, /id="paste-btn"[^>]*aria-label="Paste lead ID from clipboard"/);
  assert.match(popupHtml, /id="settings-toggle"[^>]*aria-label="Settings"[^>]*aria-expanded="false"/);
  assert.match(popupHtml, /id="status-dot"[^>]*aria-label="/);
  assert.match(popupHtml, /id="open-btn"[^>]*disabled/);
  assert.match(popupHtml, /id="tabs-disclosure-panel"[^>]*inert/);
  assert.match(popupHtml, /id="tools-disclosure-panel"[^>]*inert/);
  assert.match(popupHtml, /id="activity-disclosure-panel"[^>]*inert/);
  assert.doesNotMatch(popupHtml, /Quick Open Lead/);
});

test('popup stylesheet enforces 400px fluid width, 48px/52px targets, 0fr/1fr disclosure, focus, and reduced motion', () => {
  assert.match(popupCss, /inline-size:\s*400px;\s*max-inline-size:\s*100%;/);
  assert.match(popupCss, /--control-min-h:\s*48px;/);
  assert.match(popupCss, /@media\s*\(pointer:\s*coarse\)[\s\S]*--control-min-h:\s*52px;/);
  assert.match(popupCss, /\.joined-input[\s\S]*min-inline-size:\s*0;/);
  assert.match(popupCss, /grid-template-rows:\s*0fr;/);
  assert.match(popupCss, /grid-template-rows:\s*1fr;/);
  assert.match(popupCss, /:focus-visible/);
  assert.match(popupCss, /\.feedback-row:empty\s*\{\s*display:\s*none;\s*\}/);
  assert.match(popupCss, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
});

test('popup script enforces Escape close, inert toggling, late clipboard guard, and failure ID preservation', () => {
  assert.match(popupJs, /event\.key === 'Escape'/);
  assert.match(popupJs, /panel\.inert = !open;/);
  assert.match(popupJs, /if \(inputVersion !== versionAtClick\) return;/);
  assert.match(popupJs, /Your lead ID was kept so you can retry/);
});
