"""Rebuild Titan Factory's shared game assets; optionally render studies and export all GLBs."""
import argparse
from pathlib import Path
import subprocess
import sys

TOOLS=Path(__file__).resolve().parent

def run(name,*args):
    subprocess.run([sys.executable,str(TOOLS/name),*map(str,args)],check=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--kaykit',type=Path,help='Local pinned KayKit animation directory')
    parser.add_argument('--cmu',type=Path,help='Local pinned CMU mirror checkout')
    parser.add_argument('--review',action='store_true',help='Render ten studies and the original game comparison')
    parser.add_argument('--export',type=Path,metavar='DIRECTORY',help='Export the ten individual portable GLBs')
    args=parser.parse_args()
    sources=[]
    if args.kaykit:sources.extend(['--source',args.kaykit.resolve()])
    if args.cmu:sources.extend(['--cmu',args.cmu.resolve()])
    run('build_factory_motion.py',*sources)
    run('build_factory_skin.py')
    run('build_giant_forms.py')
    if args.review:
        run('review_factory.py')
        run('compare_factory.py')
    if args.export:run('export_factory.py',args.export.resolve())
    run('build_offline.py')
    run('verify_assets.py')
