// This repository is public. Catch account-specific values before they are committed.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { encoding: 'utf8' })
  .split('\n')
  .filter((f) => f && existsSync(f) && !f.endsWith('package-lock.json'));

test('no account-specific values in the files Git would publish', () => {
  // Fixtures, plus Canonical's public account and image.
  const allowed = /^(0{11}[01]|099720109477|(vol|i|sg|subnet|vpc|ami)-(0123456789abcdef0|0{16}[01])|ami-05fbeb7d7a1df9950)$/;
  const patterns = {
    'AWS account number': /(?<![\da-f])\d{12}(?![\da-f])/g,
    'AWS resource ID': /\b(?:vol|i|sg|subnet|vpc|snap|ami|eipalloc)-[0-9a-f]{17}\b/g,
    'Tailscale address or name': /\b100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d+\.\d+\b|\b[\w-]+\.ts\.net\b/g,
    'email address': /\b[\w.+-]+@(?!example\.|pi-)[\w-]+\.[a-z]{2,}\b/gi,
  };
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    for (const [what, pattern] of Object.entries(patterns)) {
      const found = (text.match(pattern) ?? []).filter((v) => !allowed.test(v));
      // Report where, not what: test output may be public too.
      assert.equal(found.length, 0, `${file} contains an ${what}`);
    }
  }
});

test('private settings stay out of Git', () => {
  const ignored = spawnSync('git', ['check-ignore', '-q', 'mise.local.toml']);
  assert.equal(ignored.status, 0);
});

test('the IAM documents are complete once filled in', () => {
  const bin = mkdtempSync(join(tmpdir(), 'pi-roam-iam-'));
  try {
    writeFileSync(join(bin, 'aws'), '#!/bin/sh\necho 000000000001\n', { mode: 0o755 });
    const render = (...args: string[]) =>
      spawnSync('/bin/bash', ['iam/setup.sh', ...args], {
        encoding: 'utf8',
        env: { PATH: `${bin}:/usr/bin:/bin`, RENDER_ONLY: '1' },
      });
    const { stdout } = render('ann', 'eu-west-1');
    assert.match(stdout, /arn:aws:iam::000000000001:user\/ann"/);
    assert.match(stdout, /arn:aws:ec2:eu-west-1:/);
    assert.doesNotMatch(stdout, /ACCOUNT_ID|REGION|USER_NAME|us-west-2/);
    assert.equal(render().status, 2);
    assert.equal(render('a/b').status, 2);
  } finally {
    rmSync(bin, { recursive: true, force: true });
  }
});
