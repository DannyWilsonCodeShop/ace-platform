#!/usr/bin/env python3
"""Gate for scripts/deploy-backend.sh: compare synthesized templates with the deployed stack.

Usage: backend-diff-gate.py <synth-dir> <root-stack-name>
Exit 0 only when, across the root stack and every nested stack:
  - no resource is added or removed, no resource type changes,
  - DeletionPolicy / UpdateReplacePolicy are unchanged,
  - the only changed properties are S3 asset references (nested TemplateURL, resolver and
    function mapping-template locations, GraphQL schema location, bucket-deployment source keys).
Anything else (user pool, API, tables, IAM, ...) aborts the deploy. An enum value added to the
GraphQL schema shows up only through DefinitionS3Location.
"""
import glob
import json
import os
import re
import subprocess
import sys

synth_dir, root = sys.argv[1], sys.argv[2]
ALLOWED_PROPS = re.compile(
    r'^(TemplateURL|DefinitionS3Location|SourceObjectKeys|'
    r'(Request|Response)MappingTemplateS3Location|CodeS3Location)$')
ALLOWED_TYPES = {
    'AWS::CloudFormation::Stack', 'AWS::AppSync::GraphQLSchema', 'AWS::AppSync::Resolver',
    'AWS::AppSync::FunctionConfiguration', 'Custom::CDKBucketDeployment',
}


def aws(*a):
    return json.loads(subprocess.check_output(['aws', 'cloudformation', *a, '--output', 'json']))


def strip(res):
    # CDKMetadata is added by the CDK CLI at deploy time and is absent from a plain synth.
    return {k: v for k, v in res.items() if v.get('Type') != 'AWS::CDK::Metadata'}


deployed = {}


def walk(stack):
    deployed[stack] = aws('get-template', '--stack-name', stack)['TemplateBody']
    for r in aws('describe-stack-resources', '--stack-name', stack)['StackResources']:
        if r['ResourceType'] == 'AWS::CloudFormation::Stack' and r.get('PhysicalResourceId'):
            walk(r['PhysicalResourceId'])


walk(root)

new = {os.path.basename(f): json.load(open(f)) for f in glob.glob(os.path.join(synth_dir, '*.template.json'))}
print('deployed stacks: %d, synthesized templates: %d' % (len(deployed), len(new)))
problems, used = [], set()
tot_add = tot_rem = tot_chg = 0
for fn, nt in sorted(new.items()):
    nres = strip(nt.get('Resources', {}))
    best, bs = None, -1e9
    for s, dt in deployed.items():
        if s in used:
            continue
        dres = set(strip(dt.get('Resources', {})))
        sc = len(set(nres) & dres) - 0.01 * len(set(nres) ^ dres)
        if sc > bs:
            best, bs = s, sc
    if best is None:
        problems.append('no deployed stack for %s (would create a new stack)' % fn)
        continue
    used.add(best)
    dres = strip(deployed[best].get('Resources', {}))
    add, rem = sorted(set(nres) - set(dres)), sorted(set(dres) - set(nres))
    tot_add += len(add)
    tot_rem += len(rem)
    for k in add:
        problems.append('%s: resource added: %s' % (fn, k))
    for k in rem:
        problems.append('%s: resource removed: %s' % (fn, k))
    for k in set(dres) & set(nres):
        a, b = dres[k], nres[k]
        if a.get('Type') != b.get('Type'):
            problems.append('%s: %s type %s -> %s' % (fn, k, a.get('Type'), b.get('Type')))
            continue
        for p in ('DeletionPolicy', 'UpdateReplacePolicy'):
            if a.get(p) != b.get(p):
                problems.append('%s: %s %s changed' % (fn, k, p))
        pa, pb = a.get('Properties', {}), b.get('Properties', {})
        for p in sorted(x for x in set(pa) | set(pb) if pa.get(x) != pb.get(x)):
            tot_chg += 1
            if a['Type'] not in ALLOWED_TYPES or not ALLOWED_PROPS.match(p):
                problems.append('%s: %s (%s) property %s changed' % (fn, k, a['Type'], p))
for s in deployed:
    if s not in used:
        problems.append('deployed stack with no synthesized counterpart (would be removed): %s' % s)

print('SUMMARY: resources added=%d removed=%d asset-reference property changes=%d' % (tot_add, tot_rem, tot_chg))
if problems:
    print('GATE FAILED:')
    for p in problems:
        print('  -', p)
    sys.exit(1)
print('GATE PASSED: only S3 asset references differ.')
