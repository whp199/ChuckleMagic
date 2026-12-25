// Run in each native packaging job before anything can reach GitHub Releases.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { open, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { load } from 'js-yaml';
import pkg from '../package.json' with { type: 'json' };

const [platform, dir = pkg.build.directories.output] = process.argv.slice(2);
assert.ok(['linux', 'win'].includes(platform), 'Usage: node scripts/verify-release.mjs linux|win [output directory]');
const { version } = pkg;
const windows = platform === 'win';
const installer = windows ? `ChuckleMagic-Setup-${version}.exe` : `ChuckleMagic-${version}.AppImage`;
const expected = windows ? [installer] : [installer, `chucklemagic_${version}_amd64.deb`];
const yaml = async path => load(await readFile(join(dir, path), 'utf8'));

const config = await yaml(`${platform}-unpacked/resources/app-update.yml`);
const { owner, repo } = pkg.build.publish;
assert.equal(config.provider, 'github');
assert.equal(config.owner, owner);
assert.equal(config.repo, repo);
assert.equal(pkg.homepage, `https://github.com/${owner}/${repo}`);
assert.ok(!config.private && !config.token, 'The packaged feed must work anonymously');

const manifest = await yaml(windows ? 'latest.yml' : 'latest-linux.yml');
assert.equal(manifest.version, version);
assert.deepEqual(manifest.files.map(f => f.url).sort(), expected.sort());
assert.equal(manifest.path, installer);
assert.equal(manifest.sha512, manifest.files.find(f => f.url === installer).sha512);
for (const { url, size, sha512 } of manifest.files) {
  const file = join(dir, url);
  assert.ok(size > 0 && (await stat(file)).size === size, `Size mismatch for ${url}`);
  const hash = createHash('sha512');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  assert.equal(hash.digest('base64'), sha512, `SHA-512 mismatch for ${url}`);
  console.log(`Verified ${url}`);
}
if (windows) assert.ok((await stat(join(dir, installer + '.blockmap'))).size > 0);
else {
  // An AppImage is unpacked piece by piece at every start. Packed as xz, which
  // "compression": "maximum" does, it took 46 s to its first screen; as gzip 2 s.
  const file = await open(join(dir, installer));
  const at = async (offset, length) => (await file.read(Buffer.alloc(length), 0, length, offset)).buffer;
  const elf = await at(0, 64);
  const image = await at(Number(elf.readBigUInt64LE(40)) + elf.readUInt16LE(58) * elf.readUInt16LE(60), 22);
  await file.close();
  assert.equal(image.toString('latin1', 0, 4), 'hsqs', 'No file system found behind the AppImage runtime');
  const packing = { 1: 'gzip', 4: 'xz', 6: 'zstd' }[image.readUInt16LE(20)];
  assert.ok(['gzip', 'zstd'].includes(packing), `The AppImage is packed with ${packing}, which makes it slow to open`);
  console.log(`The AppImage is packed with ${packing}`);
}
