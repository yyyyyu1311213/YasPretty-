"""Prepare PRNet sources and user-supplied official checkpoint in ignored .runtime/prnet."""
import argparse, hashlib, json, shutil, subprocess
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]; RUNTIME=ROOT/'.runtime'/'prnet'; UPSTREAM=RUNTIME/'upstream'; MODELS=RUNTIME/'models'
parser=argparse.ArgumentParser(); parser.add_argument('--checkpoint-dir',required=True); args=parser.parse_args()
checkpoint=Path(args.checkpoint_dir).resolve()
names=['256_256_resfcn256_weight.data-00000-of-00001']
missing=[name for name in names if not (checkpoint/name).is_file()]
if missing: raise SystemExit('Missing PRNet checkpoint files: '+', '.join(missing))
UPSTREAM.parent.mkdir(parents=True,exist_ok=True)
subprocess.run(['git','clone','--depth','1','https://github.com/yfeng95/PRNet.git',str(UPSTREAM)],check=True)
for item in ['api.py','predictor.py','utils','Data/uv-data/face_ind.txt','Data/uv-data/triangles.txt','Data/uv-data/uv_kpt_ind.txt','Data/net-data/256_256_resfcn256_weight.index']:
    if not (UPSTREAM/item).exists(): raise SystemExit('Unexpected PRNet source layout: '+item)
MODELS.mkdir(parents=True,exist_ok=True)
for name in names:
    shutil.copy2(checkpoint/name,MODELS/name)
    shutil.copy2(checkpoint/name,UPSTREAM/'Data'/'net-data'/name)
manifest={'source':'https://github.com/yfeng95/PRNet','sourceRevision':subprocess.check_output(['git','-C',str(UPSTREAM),'rev-parse','HEAD'],text=True).strip(),
          'codeLicense':'MIT','weightTerms':'Research only per upstream issue #28; verify rights before use/distribution.',
          'sha256':{name:hashlib.sha256((MODELS/name).read_bytes()).hexdigest() for name in names}}
(MODELS/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf-8')
print('PRNet source and checkpoint prepared under ignored .runtime/prnet.')
