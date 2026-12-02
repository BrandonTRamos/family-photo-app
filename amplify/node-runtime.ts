import { AspectPriority, Aspects, CfnResource, type Stack } from 'aws-cdk-lib';
import { CfnFunction, Runtime, RuntimeFamily } from 'aws-cdk-lib/aws-lambda';
import type { IConstruct } from 'constructs';

/** The Node.js major version every backend function runs on. The next upgrade is this one edit. */
export const BACKEND_NODE_VERSION = 24;

/** The Lambda runtime name of a Node.js major version, such as `nodejs24.x`. */
const runtimeName = (major: number) => `nodejs${major}.x`;

/** The backend's Node.js version as a Lambda runtime, for the function definitions. */
export const BACKEND_NODE_RUNTIME = new Runtime(runtimeName(BACKEND_NODE_VERSION), RuntimeFamily.NODEJS, {
  supportsInlineCode: true,
});

/** The Node.js major version of a Lambda runtime name such as `nodejs22.x`; undefined for anything else. */
function nodeMajor(runtime: unknown): number | undefined {
  const major = Number(/^nodejs(\d+)\.x$/.exec(String(runtime))?.[1]);
  return Number.isInteger(major) ? major : undefined;
}

/** A Lambda function resource's runtime, to read and to set; undefined for any other construct. */
function runtimeAccessor(node: IConstruct): { value: unknown; set(runtime: string): void } | undefined {
  if (node instanceof CfnFunction) return { value: node.runtime, set: (runtime) => (node.runtime = runtime) };
  if (CfnResource.isCfnResource(node) && node.cfnResourceType === 'AWS::Lambda::Function') {
    // The CDK's own providers make raw resources, which keep the properties they were made with. CfnResource has
    // no public getter for them, so this reads its protected `_cfnProperties` on purpose; the raw-resource tests
    // fail if a CDK upgrade renames it.
    const properties = (node as unknown as { _cfnProperties: { Runtime?: unknown } })._cfnProperties;
    return { value: properties.Runtime, set: (runtime) => node.addPropertyOverride('Runtime', runtime) };
  }
  return undefined;
}

/**
 * The backend's one rule for its functions' runtime. At synthesis, every Lambda function under `stack` on a
 * Node.js older than `BACKEND_NODE_VERSION` is raised to it: the Archive's, Amplify's own (its branch linker is
 * fixed at an older Node.js inside Amplify) and the CDK's, in nested stacks too, and ones made after this is
 * called. A function on that version or newer, or on another language, is left alone; nothing is lowered.
 * Once Amplify's default catches up, this finds nothing to do.
 */
export function raiseNodeRuntime(stack: Stack) {
  Aspects.of(stack).add(
    {
      visit(node) {
        const runtime = runtimeAccessor(node);
        if (!runtime) return;
        const major = nodeMajor(runtime.value);
        if (major !== undefined && major < BACKEND_NODE_VERSION) runtime.set(runtimeName(BACKEND_NODE_VERSION));
      },
    },
    { priority: AspectPriority.MUTATING },
  );
}
