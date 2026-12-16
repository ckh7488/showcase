'use strict';
// Preserve previously shared section and part URLs after splitting the report.
function openTopic() {
  const key = location.hash.slice(1);
  let target;
  if (/^(parts|bom|downloads|BALUN-SMA|SHARED-FLUX|TIP-1\.6D|TIP-2\.4D|group-[0-4]|[PEFRT]\d{2}((?:\+|%2B)[PEFRT]\d{2})?)$/i.test(key)) target = 'bom';
  if (key==='sweep' || key==='bench') target = 'resonance';
  if (key==='use') target = 'use';
  if (target) location.replace('../rf-probe-'+target+'/'+location.search+location.hash);
}
addEventListener('hashchange',openTopic);
openTopic();
