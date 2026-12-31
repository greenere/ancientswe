import { execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Pin a single tree before any network operation. No checkout or stash, and
// both the static site and optional Fly build use this same isolated tree.
export async function withRevision(ref,run,cwd=process.cwd()) {
  const sha=execFileSync('git',['rev-parse','--verify','--end-of-options',ref+'^{commit}'],{cwd,encoding:'utf8'}).trim();
  const temp=await mkdtemp(join(tmpdir(),'mase-source-'));
  try {
    const archive=join(temp,'source.tar');
    execFileSync('git',['archive','--format=tar','--prefix=source/','--output',archive,sha],{cwd});
    execFileSync('tar',['-xf',archive,'-C',temp]);
    return await run(join(temp,'source'),sha);
  } finally {
    await rm(temp,{recursive:true,force:true});
  }
}
