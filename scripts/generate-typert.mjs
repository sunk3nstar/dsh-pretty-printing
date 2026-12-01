import { copyFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { WorkspaceTypertGenerator, writeWorkspaceArtifacts } from '@deepseek-ai/dsh-typert-generator'

const workspace = resolve('typert-workspace')
const artifacts = new WorkspaceTypertGenerator(workspace).generateContributors(['host'])
if (artifacts.length !== 1) throw new Error(`Expected one Host artifact, received ${artifacts.length}`)
writeWorkspaceArtifacts(workspace, artifacts)

const source = resolve(workspace, 'packages/pretty-printing/lib')
const destination = resolve('lib')
mkdirSync(destination, { recursive: true })
for (const name of [
  'typert.host.js',
  'typert.host.d.ts',
  'typert.remote-client.js',
  'typert.remote-client.d.ts',
  'typert.remote-client.d.ts.map',
]) copyFileSync(resolve(source, name), resolve(destination, name))
