import { App, CfnResource, NestedStack, Stack } from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { UserPool, UserPoolClient } from 'aws-cdk-lib/aws-cognito';
import { Code, Function, Runtime, RuntimeFamily } from 'aws-cdk-lib/aws-lambda';
import type { Construct } from 'constructs';
import { describe, expect, it } from 'vitest';
import { ArchiveResources } from '../amplify/archive-resources';
import { raiseNodeRuntime } from '../amplify/node-runtime';

const makeStack = () => new Stack(new App(), 'Backend', {
  env: { account: '123456789012', region: 'us-east-1' },
});

/** A Lambda function with an empty inline handler. */
function lambdaFn(scope: Construct, id: string, runtime: Runtime) {
  return new Function(scope, id, { runtime, handler: 'index.handler', code: Code.fromInline('exports.handler = async () => {}') });
}

/** A function made as a raw `AWS::Lambda::Function` resource, as the CDK's own providers make theirs. */
function rawLambda(scope: Construct, id: string, runtime: string) {
  return new CfnResource(scope, id, {
    type: 'AWS::Lambda::Function',
    properties: {
      Runtime: runtime,
      Handler: 'index.handler',
      Role: 'arn:aws:iam::123456789012:role/function',
      Code: { ZipFile: 'exports.handler = async () => {}' },
    },
  });
}

/** Each function's runtime in this stack's synthesized template, by the function's id without its hash. */
function runtimes(stack: Stack): Record<string, string> {
  const functions = Template.fromStack(stack).findResources('AWS::Lambda::Function');
  return Object.fromEntries(
    Object.entries(functions).map(([id, resource]) => [id.replace(/[0-9A-F]{8}$/, ''), resource.Properties.Runtime]),
  );
}

describe('the backend Node.js runtime', () => {
  it('raises a function on Node.js 22 to Node.js 24', () => {
    const stack = makeStack();
    lambdaFn(stack, 'Api', Runtime.NODEJS_22_X);
    raiseNodeRuntime(stack);
    expect(runtimes(stack)).toEqual({ Api: 'nodejs24.x' });
  });

  it('leaves a function on Node.js 24 or a newer Node.js as it is', () => {
    const stack = makeStack();
    lambdaFn(stack, 'Current', Runtime.NODEJS_24_X);
    lambdaFn(stack, 'Newer', new Runtime('nodejs26.x', RuntimeFamily.NODEJS, { supportsInlineCode: true }));
    raiseNodeRuntime(stack);
    expect(runtimes(stack)).toEqual({ Current: 'nodejs24.x', Newer: 'nodejs26.x' });
  });

  it('leaves a function on another language as it is', () => {
    const stack = makeStack();
    lambdaFn(stack, 'Python', Runtime.PYTHON_3_13);
    raiseNodeRuntime(stack);
    expect(runtimes(stack)).toEqual({ Python: 'python3.13' });
  });

  it('raises functions in nested stacks and functions made after the rule was applied', () => {
    const stack = makeStack();
    const archive = new NestedStack(stack, 'Archive');
    lambdaFn(archive, 'Processor', Runtime.NODEJS_22_X);
    raiseNodeRuntime(stack);
    // Amplify makes its branch linker after the backend is defined.
    lambdaFn(stack, 'BranchLinker', Runtime.NODEJS_22_X);
    const later = new NestedStack(stack, 'Later');
    lambdaFn(later, 'AddedLater', Runtime.NODEJS_20_X);
    expect(runtimes(stack)).toEqual({ BranchLinker: 'nodejs24.x' });
    expect(runtimes(archive)).toEqual({ Processor: 'nodejs24.x' });
    expect(runtimes(later)).toEqual({ AddedLater: 'nodejs24.x' });
  });

  it('raises a function made as a raw resource, as the CDK makes its own, and leaves one on another language', () => {
    const stack = makeStack();
    rawLambda(stack, 'AutoDelete', 'nodejs22.x');
    rawLambda(stack, 'Deployment', 'python3.13');
    raiseNodeRuntime(stack);
    expect(runtimes(stack)).toEqual({ AutoDelete: 'nodejs24.x', Deployment: 'python3.13' });
  });

  it('keeps every resource id and changes nothing but runtimes', () => {
    const backend = (withRule: boolean) => {
      const stack = makeStack();
      lambdaFn(stack, 'Old', Runtime.NODEJS_22_X);
      lambdaFn(stack, 'Current', Runtime.NODEJS_24_X);
      lambdaFn(stack, 'Python', Runtime.PYTHON_3_13);
      rawLambda(stack, 'Raw', 'nodejs22.x');
      if (withRule) raiseNodeRuntime(stack);
      return stack;
    };
    const before = backend(false);
    const after = backend(true);
    const withoutRuntimes = (stack: Stack) => {
      const template = structuredClone(Template.fromStack(stack).toJSON());
      for (const resource of Object.values<{ Type: string; Properties: Record<string, unknown> }>(template.Resources)) {
        if (resource.Type === 'AWS::Lambda::Function') delete resource.Properties.Runtime;
      }
      return template;
    };

    expect(Object.keys(Template.fromStack(after).toJSON().Resources))
      .toEqual(Object.keys(Template.fromStack(before).toJSON().Resources));
    expect(withoutRuntimes(after)).toEqual(withoutRuntimes(before));
    expect(runtimes(before)).toEqual({ Old: 'nodejs22.x', Current: 'nodejs24.x', Python: 'python3.13', Raw: 'nodejs22.x' });
    expect(runtimes(after)).toEqual({ Old: 'nodejs24.x', Current: 'nodejs24.x', Python: 'python3.13', Raw: 'nodejs24.x' });
  });
});

describe("the Archive's functions", () => {
  /** Each function's runtime in the real Archive resources, synthesized with bundling off, by template id. */
  function archiveRuntimes({ withRule }: { withRule: boolean }): Record<string, string> {
    // Bundling off: no esbuild or Docker, and the template is the same apart from code assets.
    const app = new App({ context: { 'aws:cdk:bundling-stacks': [] } });
    const stack = new Stack(app, 'Archive', { env: { account: '123456789012', region: 'us-east-1' } });
    new ArchiveResources(stack, 'Archive', {
      userPool: UserPool.fromUserPoolId(stack, 'Pool', 'us-east-1_example'),
      userPoolClient: UserPoolClient.fromUserPoolClientId(stack, 'Client', 'exampleclient'),
    });
    // The backend applies the rule to its root stack, which the Archive's nested stack is under.
    if (withRule) raiseNodeRuntime(stack);
    const functions = Template.fromStack(stack).findResources('AWS::Lambda::Function');
    return Object.fromEntries(Object.entries(functions).map(([id, resource]) => [id, resource.Properties.Runtime]));
  }

  it('are the same six as deployed, all synthesized on Node.js 24 by the backend rule', () => {
    // Ids as deployed in production (spec, "The deployed inventory").
    expect(archiveRuntimes({ withRule: true })).toEqual({
      ArchiveApiE2B73998: 'nodejs24.x',
      ArchiveProcessorF7074B7D: 'nodejs24.x',
      ArchiveTaggerA3187EC5: 'nodejs24.x',
      ArchiveJanitor4BEE921D: 'nodejs24.x',
      ArchiveCdnKeyFn12286A0F: 'nodejs24.x',
      ArchiveCdnKeyProviderframeworkonEventF56CB728: 'nodejs24.x',
    });
  });

  it('keep their original Node.js 22 build input, so their code assets do not change; the rule is what moves them', () => {
    // The definitions' runtime is a bundling input of the CDK, kept as on main (spec, decision of 2026-12-01).
    // The CDK makes its provider on Node.js 24 by itself.
    expect(archiveRuntimes({ withRule: false })).toEqual({
      ArchiveApiE2B73998: 'nodejs22.x',
      ArchiveProcessorF7074B7D: 'nodejs22.x',
      ArchiveTaggerA3187EC5: 'nodejs22.x',
      ArchiveJanitor4BEE921D: 'nodejs22.x',
      ArchiveCdnKeyFn12286A0F: 'nodejs22.x',
      ArchiveCdnKeyProviderframeworkonEventF56CB728: 'nodejs24.x',
    });
  });
});
