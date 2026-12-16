import type { FlowGraphState, FlowNode, FlowNodeKind, FlowPortType } from "../studio/types";

export type FlowNodeRole = "producer" | "processor" | "consumer";
export type FlowPortDirection = "input" | "output";
export type FlowExecutionState = "enabled" | "started" | "stopped" | "disabled";
export type FlowLifecyclePhase =
  | "enable"
  | "start"
  | "stop"
  | "disable";

export interface FlowPortDefinition {
  id: string;
  label: string;
  direction: FlowPortDirection;
  type: FlowPortType;
  required: boolean;
  allowMultiple?: boolean;
}

export interface FlowNodeDefinition {
  role: FlowNodeRole;
  inputs: FlowPortDefinition[];
  outputs: FlowPortDefinition[];
}

const port = (
  id: string,
  label: string,
  direction: FlowPortDirection,
  type: FlowPortType,
  required: boolean,
  allowMultiple = false
): FlowPortDefinition => ({
  id,
  label,
  direction,
  type,
  required,
  allowMultiple,
});

export const FLOW_NODE_DEFINITIONS: Record<FlowNodeKind, FlowNodeDefinition> = {
  source: {
    role: "producer",
    inputs: [port("image", "Image", "input", "image", false, true)],
    outputs: [
      port("image", "Image", "output", "image", true),
      port("source", "Source", "output", "source", false),
    ],
  },
  style: {
    role: "processor",
    inputs: [
      port("image", "Image", "input", "image", true, true),
      port("mask", "Mask", "input", "mask", false),
      port("source", "Source", "input", "source", false),
    ],
    outputs: [
      port("image", "Image", "output", "image", true),
      port("layer", "Layer", "output", "image", false),
    ],
  },
  effect: {
    role: "processor",
    inputs: [
      port("image", "Image", "input", "image", true, true),
      port("mask", "Mask", "input", "mask", false),
    ],
    outputs: [port("image", "Image", "output", "image", true)],
  },
  mask: {
    role: "processor",
    inputs: [port("image", "Image", "input", "image", false)],
    outputs: [
      port("mask", "Mask", "output", "mask", true),
      port("image", "Preview", "output", "image", false),
    ],
  },
  mix: {
    role: "processor",
    inputs: [
      port("A", "Image A", "input", "image", true),
      port("B", "Image B", "input", "image", true),
      port("mask", "Factor", "input", "mask", false),
    ],
    outputs: [port("image", "Image", "output", "image", true)],
  },
  multiMix: {
    role: "processor",
    inputs: [
      port("slot1", "Slot 1", "input", "image", true),
      port("slot2", "Slot 2", "input", "image", false),
      port("slot3", "Slot 3", "input", "image", false),
      port("slot4", "Slot 4", "input", "image", false),
      port("mask", "Driver", "input", "mask", false),
    ],
    outputs: [port("image", "Image", "output", "image", true)],
  },
  maskMath: {
    role: "processor",
    inputs: [
      port("A", "Mask A", "input", "mask", true),
      port("B", "Mask B", "input", "mask", false),
    ],
    outputs: [
      port("mask", "Mask", "output", "mask", true),
      port("image", "Preview", "output", "image", false),
    ],
  },
  output: {
    role: "consumer",
    inputs: [
      port("image", "Image", "input", "image", true, true),
      port("mask", "Mask", "input", "mask", false),
    ],
    outputs: [],
  },
};

export function arePortTypesCompatible(sourceType: FlowPortType, targetType: FlowPortType): boolean {
  if (sourceType === targetType) return true;
  // Image <-> Mask auto-converts (luminance extraction / grayscale visualization)
  if ((sourceType === "image" && targetType === "mask") || (sourceType === "mask" && targetType === "image")) {
    return true;
  }
  // Source <-> Image is compatible
  if ((sourceType === "source" && targetType === "image") || (sourceType === "image" && targetType === "source")) {
    return true;
  }
  return false;
}

export function getDefaultOutputPortId(kind: FlowNodeKind): string {
  return FLOW_NODE_DEFINITIONS[kind].outputs[0]?.id ?? "image";
}

export function getDefaultInputPortId(kind: FlowNodeKind): string {
  return FLOW_NODE_DEFINITIONS[kind].inputs[0]?.id ?? "image";
}

export class FlowGraphError extends Error {
  constructor(
    message: string,
    readonly code:
      | "missing-node"
      | "cycle"
      | "invalid-edge"
      | "multiple-inputs"
      | "multiple-outputs"
      | "incompatible-ports"
  ) {
    super(message);
    this.name = "FlowGraphError";
  }
}

export interface FlowLifecycleError {
  nodeId: string;
  phase: FlowLifecyclePhase;
  error: Error;
}

export type FlowLifecycleHandler = (
  node: FlowNode,
  phase: FlowLifecyclePhase
) => void;

function getNodeMap(graph: FlowGraphState): Map<string, FlowNode> {
  const nodes = new Map<string, FlowNode>();
  for (const node of graph.nodes) {
    if (nodes.has(node.id)) {
      throw new FlowGraphError(`Flow graph contains duplicate node "${node.id}".`, "invalid-edge");
    }
    nodes.set(node.id, node);
  }
  return nodes;
}

function getIncomingEdges(graph: FlowGraphState): Map<string, FlowGraphState["edges"]> {
  const incoming = new Map<string, FlowGraphState["edges"]>();
  for (const edge of graph.edges) {
    const edges = incoming.get(edge.target) ?? [];
    edges.push(edge);
    incoming.set(edge.target, edges);
  }
  return incoming;
}

function evaluatePlan<T>(
  graph: FlowGraphState,
  plan: FlowNode[],
  initialValue: T,
  evaluateNode: (node: FlowNode, input: T, hasInput: boolean) => T,
  mergeInputs?: (node: FlowNode, inputs: T[]) => T
): T {
  const incoming = getIncomingEdges(graph);
  const outputs = new Map<string, { value: T }>();
  const nodeY = new Map(graph.nodes.map((node) => [node.id, node.y]));
  const yOf = (nodeId: string) => nodeY.get(nodeId) ?? 0;
  for (const node of plan) {
    const edges = [...(incoming.get(node.id) ?? [])].sort((a, b) => yOf(a.source) - yOf(b.source));
    const inputs = edges.length
      ? edges.map((edge) => {
          const output = outputs.get(edge.source);
          if (!output) {
            throw new FlowGraphError(
              `Flow node "${edge.source}" was not evaluated before its downstream node.`,
              "invalid-edge"
            );
          }
          return output.value;
        })
      : [initialValue];
    const input =
      inputs.length > 1
        ? mergeInputs
          ? mergeInputs(node, inputs)
          : (() => {
              throw new FlowGraphError(
                `Node "${node.id}" has multiple inputs but no input compositor.`,
                "multiple-inputs"
              );
            })()
        : inputs[0];
    outputs.set(node.id, { value: evaluateNode(node, input, edges.length > 0) });
  }
  return plan.length ? outputs.get(plan[plan.length - 1].id)!.value : initialValue;
}

export function getFlowConnectionError(
  graph: FlowGraphState,
  sourceId: string,
  targetId: string,
  sourcePortId?: string,
  targetPortId?: string
): string | null {
  const nodes = getNodeMap(graph);
  const source = nodes.get(sourceId);
  const target = nodes.get(targetId);
  if (!source || !target || sourceId === targetId) return "That connection is not valid.";
  if (FLOW_NODE_DEFINITIONS[source.kind].role === "consumer") {
    return "That connection is not valid.";
  }

  const sourcePorts = FLOW_NODE_DEFINITIONS[source.kind].outputs;
  const targetPorts = FLOW_NODE_DEFINITIONS[target.kind].inputs;
  const resolvedSourcePort = sourcePortId
    ? sourcePorts.find((p) => p.id === sourcePortId)
    : sourcePorts[0];
  const resolvedTargetPort = targetPortId
    ? targetPorts.find((p) => p.id === targetPortId)
    : targetPorts[0];

  if (!resolvedSourcePort || !resolvedTargetPort) {
    return "That port does not exist on this node.";
  }
  if (!arePortTypesCompatible(resolvedSourcePort.type, resolvedTargetPort.type)) {
    return `Incompatible ports: ${resolvedSourcePort.type} cannot connect to ${resolvedTargetPort.type}.`;
  }

  const exactDuplicate = graph.edges.some(
    (edge) =>
      edge.source === sourceId &&
      edge.target === targetId &&
      (edge.sourcePort ?? getDefaultOutputPortId(source.kind)) === resolvedSourcePort.id &&
      (edge.targetPort ?? getDefaultInputPortId(target.kind)) === resolvedTargetPort.id
  );
  if (exactDuplicate) {
    return "These ports are already connected.";
  }

  if (wouldCreateCycle(graph.edges, sourceId, targetId)) {
    return "Cannot connect: this would create a cycle.";
  }
  return null;
}

function wouldCreateCycle(
  edges: FlowGraphState["edges"],
  sourceId: string,
  targetId: string
): boolean {
  const stack = [targetId];
  const visited = new Set<string>();
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current || visited.has(current)) continue;
    if (current === sourceId) return true;
    visited.add(current);
    for (const edge of edges) {
      if (edge.source === current) stack.push(edge.target);
    }
  }
  return false;
}

export function validateFlowGraph(graph: FlowGraphState): void {
  const nodes = getNodeMap(graph);
  const edgeIds = new Set<string>();

  for (const edge of graph.edges) {
    if (edgeIds.has(edge.id)) {
      throw new FlowGraphError(`Flow graph contains duplicate edge "${edge.id}".`, "invalid-edge");
    }
    edgeIds.add(edge.id);

    const source = nodes.get(edge.source);
    const target = nodes.get(edge.target);
    if (!source || !target || source.id === target.id) {
      throw new FlowGraphError(`Flow graph contains an invalid edge "${edge.id}".`, "invalid-edge");
    }
    const sourcePorts = FLOW_NODE_DEFINITIONS[source.kind].outputs;
    const targetPorts = FLOW_NODE_DEFINITIONS[target.kind].inputs;
    const srcPort = edge.sourcePort
      ? sourcePorts.find((p) => p.id === edge.sourcePort)
      : sourcePorts[0];
    const tgtPort = edge.targetPort
      ? targetPorts.find((p) => p.id === edge.targetPort)
      : targetPorts[0];
    if (!srcPort || !tgtPort || !arePortTypesCompatible(srcPort.type, tgtPort.type)) {
      throw new FlowGraphError(`Flow edge "${edge.id}" connects incompatible ports.`, "incompatible-ports");
    }
  }

  const indegree = new Map<string, number>();
  const outgoing = new Map<string, string[]>();
  for (const id of nodes.keys()) indegree.set(id, 0);
  for (const edge of graph.edges) {
    indegree.set(edge.target, (indegree.get(edge.target) ?? 0) + 1);
    const targets = outgoing.get(edge.source) ?? [];
    targets.push(edge.target);
    outgoing.set(edge.source, targets);
  }

  const ready = [...indegree].filter(([, degree]) => degree === 0).map(([id]) => id);
  let visitedCount = 0;
  while (ready.length > 0) {
    const id = ready.pop();
    if (!id) continue;
    visitedCount += 1;
    for (const target of outgoing.get(id) ?? []) {
      const degree = (indegree.get(target) ?? 0) - 1;
      indegree.set(target, degree);
      if (degree === 0) ready.push(target);
    }
  }
  if (visitedCount !== nodes.size) {
    throw new FlowGraphError("Flow graph contains a cycle.", "cycle");
  }
}

export function getFlowExecutionPlan(
  graph: FlowGraphState,
  targetNodeId: string
): FlowNode[] {
  const nodes = getNodeMap(graph);
  const incoming = getIncomingEdges(graph);
  if (!nodes.has(targetNodeId)) {
    throw new FlowGraphError(`Flow graph contains missing node "${targetNodeId}".`, "missing-node");
  }

  const ancestors = new Set<string>();
  const stack = [targetNodeId];
  while (stack.length > 0) {
    const currentId = stack.pop();
    if (!currentId || ancestors.has(currentId)) continue;
    ancestors.add(currentId);
    for (const edge of incoming.get(currentId) ?? []) {
      stack.push(edge.source);
    }
  }

  const relevantNodes = graph.nodes.filter((node) => ancestors.has(node.id));
  const indegree = new Map<string, number>();
  const outgoing = new Map<string, string[]>();
  for (const node of relevantNodes) {
    indegree.set(node.id, 0);
  }
  for (const edge of graph.edges) {
    if (!ancestors.has(edge.source) || !ancestors.has(edge.target)) continue;
    indegree.set(edge.target, (indegree.get(edge.target) ?? 0) + 1);
    const targets = outgoing.get(edge.source) ?? [];
    targets.push(edge.target);
    outgoing.set(edge.source, targets);
  }

  const ready = relevantNodes
    .filter((node) => indegree.get(node.id) === 0)
    .map((node) => node.id);
  const plan: FlowNode[] = [];
  while (ready.length > 0) {
    const id = ready.shift();
    if (!id) continue;
    const node = nodes.get(id);
    if (!node) {
      throw new FlowGraphError(`Flow graph contains missing node "${id}".`, "missing-node");
    }
    plan.push(node);
    for (const target of outgoing.get(id) ?? []) {
      const degree = (indegree.get(target) ?? 0) - 1;
      indegree.set(target, degree);
      if (degree === 0) ready.push(target);
    }
  }
  if (plan.length !== relevantNodes.length) {
    throw new FlowGraphError("Flow graph contains a cycle.", "cycle");
  }
  return plan;
}

export function evaluateFlowGraph<T>(
  graph: FlowGraphState,
  targetNodeId: string,
  initialValue: T,
  evaluateNode: (node: FlowNode, input: T, hasInput: boolean) => T,
  mergeInputs?: (node: FlowNode, inputs: T[]) => T
): T {
  return evaluatePlan(
    graph,
    getFlowExecutionPlan(graph, targetNodeId),
    initialValue,
    evaluateNode,
    mergeInputs
  );
}

export class FlowGraphRuntime {
  private graph: FlowGraphState;
  private rendererState: FlowExecutionState = "disabled";
  private readonly nodeStates = new Map<string, FlowExecutionState>();
  private readonly executionPlans = new Map<string, string[]>();
  private readonly lifecycleHandler?: FlowLifecycleHandler;

  constructor(graph: FlowGraphState, lifecycleHandler?: FlowLifecycleHandler) {
    this.graph = { nodes: [], edges: [] };
    this.lifecycleHandler = lifecycleHandler;
    this.setGraph(graph);
  }

  getExecutionState(nodeId: string): FlowExecutionState {
    return this.nodeStates.get(nodeId) ?? "disabled";
  }

  getExecutionPlan(targetNodeId: string): FlowNode[] {
    let nodeIds = this.executionPlans.get(targetNodeId);
    if (!nodeIds) {
      nodeIds = getFlowExecutionPlan(this.graph, targetNodeId).map((node) => node.id);
      this.executionPlans.set(targetNodeId, nodeIds);
    }
    const nodes = new Map(this.graph.nodes.map((node) => [node.id, node]));
    return nodeIds.map((id) => {
      const node = nodes.get(id);
      if (!node) {
        throw new FlowGraphError(`Flow graph contains missing node "${id}".`, "missing-node");
      }
      return node;
    });
  }

  startExecution(): FlowLifecycleError[] {
    this.rendererState = "started";
    return this.reconcileNodes(this.graph.nodes);
  }

  stopExecution(): FlowLifecycleError[] {
    this.rendererState = "stopped";
    return this.reconcileNodes(this.graph.nodes);
  }

  disableExecution(): FlowLifecycleError[] {
    this.rendererState = "disabled";
    return this.reconcileNodes(this.graph.nodes);
  }

  enableExecution(): FlowLifecycleError[] {
    this.rendererState = "enabled";
    return this.reconcileNodes(this.graph.nodes);
  }

  setGraph(nextGraph: FlowGraphState): FlowLifecycleError[] {
    validateFlowGraph(nextGraph);
    const previousNodes = new Map(this.graph.nodes.map((node) => [node.id, node]));
    const nextNodes = new Map(nextGraph.nodes.map((node) => [node.id, node]));
    const touchedIds = new Set<string>();

    for (const id of nextNodes.keys()) {
      const previous = previousNodes.get(id);
      if (!previous || previous.kind !== nextNodes.get(id)?.kind) touchedIds.add(id);
    }

    const edgeKey = (edge: FlowGraphState["edges"][number]) =>
      `${edge.source}\u0000${edge.sourcePort ?? ""}\u0000${edge.target}\u0000${edge.targetPort ?? ""}`;
    const previousEdges = new Map(this.graph.edges.map((edge) => [edgeKey(edge), edge]));
    const nextEdges = new Map(nextGraph.edges.map((edge) => [edgeKey(edge), edge]));
    for (const [key, edge] of previousEdges) {
      if (!nextEdges.has(key)) {
        touchedIds.add(edge.source);
        touchedIds.add(edge.target);
      }
    }
    for (const [key, edge] of nextEdges) {
      if (!previousEdges.has(key)) {
        touchedIds.add(edge.source);
        touchedIds.add(edge.target);
      }
    }
    if (touchedIds.size > 0) this.executionPlans.clear();

    this.graph = nextGraph;
    const errors: FlowLifecycleError[] = [];

    for (const [id, node] of previousNodes) {
      if (nextNodes.has(id)) continue;
      errors.push(...this.reconcileNode(node, true));
      this.nodeStates.delete(id);
    }
    errors.push(
      ...this.reconcileNodes(
        nextGraph.nodes.filter((node) => touchedIds.has(node.id))
      )
    );
    return errors;
  }

  evaluate<T>(
    targetNodeId: string,
    initialValue: T,
    evaluateNode: (node: FlowNode, input: T, hasInput: boolean) => T,
    mergeInputs?: (node: FlowNode, inputs: T[]) => T
  ): T {
    return evaluatePlan(
      this.graph,
      this.getExecutionPlan(targetNodeId),
      initialValue,
      (node, input, hasInput) =>
        this.getExecutionState(node.id) === "started"
          ? evaluateNode(node, input, hasInput)
          : input,
      mergeInputs
    );
  }

  /**
   * Port-aware DAG evaluator for Blender/Unreal-style multi-socket nodes.
   * Each node receives a map of `{ [targetPortId]: T[] }` and produces `{ [sourcePortId]: T }`.
   */
  evaluatePorts<T>(
    targetNodeId: string,
    evaluateNode: (
      node: FlowNode,
      inputsByPort: Record<string, { value: T; sourcePort: string }[]>,
      hasAnyInput: boolean
    ) => Record<string, T>
  ): Record<string, T> {
    const plan = this.getExecutionPlan(targetNodeId);
    const incoming = getIncomingEdges(this.graph);
    const nodeY = new Map(this.graph.nodes.map((node) => [node.id, node.y]));
    const yOf = (nodeId: string) => nodeY.get(nodeId) ?? 0;
    const nodeMap = getNodeMap(this.graph);
    const outputs = new Map<string, Record<string, T>>();

    for (const node of plan) {
      const edges = [...(incoming.get(node.id) ?? [])].sort((a, b) => yOf(a.source) - yOf(b.source));
      const inputsByPort: Record<string, { value: T; sourcePort: string }[]> = {};
      for (const edge of edges) {
        const srcNode = nodeMap.get(edge.source);
        const srcOutputs = outputs.get(edge.source);
        if (!srcNode || !srcOutputs) continue;
        const srcPort = edge.sourcePort ?? getDefaultOutputPortId(srcNode.kind);
        const tgtPort = edge.targetPort ?? getDefaultInputPortId(node.kind);
        const val = srcOutputs[srcPort] ?? srcOutputs[getDefaultOutputPortId(srcNode.kind)];
        if (val === undefined) continue;
        if (!inputsByPort[tgtPort]) inputsByPort[tgtPort] = [];
        inputsByPort[tgtPort].push({ value: val, sourcePort: srcPort });
      }
      outputs.set(node.id, evaluateNode(node, inputsByPort, edges.length > 0));
    }
    return plan.length ? (outputs.get(plan[plan.length - 1].id) ?? {}) : {};
  }

  private reconcileNodes(nodes: FlowNode[]): FlowLifecycleError[] {
    const errors: FlowLifecycleError[] = [];
    for (const node of nodes) {
      errors.push(...this.reconcileNode(node));
    }
    return errors;
  }

  private reconcileNode(node: FlowNode, removed = false): FlowLifecycleError[] {
    const current = this.getExecutionState(node.id);
    const connected =
      this.graph.edges.some(
        (edge) => edge.source === node.id || edge.target === node.id
      ) || FLOW_NODE_DEFINITIONS[node.kind].role === "consumer";

    let target: FlowExecutionState;
    if (removed || this.rendererState === "disabled") {
      target = "disabled";
    } else if (this.rendererState === "started") {
      target = connected ? "started" : "stopped";
    } else if (this.rendererState === "stopped") {
      target = "stopped";
    } else {
      target = "enabled";
    }

    const transitions = this.getTransitions(current, target);
    const errors: FlowLifecycleError[] = [];
    for (const phase of transitions) {
      try {
        this.lifecycleHandler?.(node, phase);
        this.nodeStates.set(node.id, this.stateAfterPhase(phase));
      } catch (error) {
        errors.push({
          nodeId: node.id,
          phase,
          error: error instanceof Error ? error : new Error(String(error)),
        });
        if (!removed) break;
      }
    }
    return errors;
  }

  private getTransitions(
    current: FlowExecutionState,
    target: FlowExecutionState
  ): FlowLifecyclePhase[] {
    if (current === target) return [];
    if (target === "started") {
      if (current === "disabled") return ["enable", "start"];
      return ["start"];
    }
    if (target === "stopped") {
      if (current === "disabled") return ["enable", "stop"];
      if (current === "started" || current === "enabled") return ["stop"];
      return [];
    }
    if (target === "enabled") {
      return current === "disabled" ? ["enable"] : [];
    }
    if (current === "started") return ["stop", "disable"];
    if (current === "disabled") return [];
    return ["disable"];
  }

  private stateAfterPhase(phase: FlowLifecyclePhase): FlowExecutionState {
    switch (phase) {
      case "enable":
        return "enabled";
      case "start":
        return "started";
      case "stop":
        return "stopped";
      case "disable":
        return "disabled";
    }
  }
}
