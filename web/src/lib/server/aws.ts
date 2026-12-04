import "server-only";
import {
  DescribeInstancesCommand,
  EC2Client,
  StartInstancesCommand,
} from "@aws-sdk/client-ec2";

const instanceId = process.env.AWS_INSTANCE_ID!;

const ec2 = new EC2Client({
  region: process.env.AWS_REGION!,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID_PAINEL!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY_PAINEL!,
  },
});

export type VmState =
  | "pending"
  | "running"
  | "shutting-down"
  | "terminated"
  | "stopping"
  | "stopped"
  | "unknown";

export async function getVmState(): Promise<VmState> {
  const out = await ec2.send(new DescribeInstancesCommand({ InstanceIds: [instanceId] }));
  return (out.Reservations?.[0]?.Instances?.[0]?.State?.Name as VmState) ?? "unknown";
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Liga a VM se estiver desligada. Se estiver desligando, espera terminar e liga de novo. */
export async function ensureVmRunning(): Promise<{ state: VmState; started: boolean }> {
  let state = await getVmState();
  for (let i = 0; state === "stopping" && i < 12; i++) {
    await sleep(5000);
    state = await getVmState();
  }
  if (state === "stopped") {
    await ec2.send(new StartInstancesCommand({ InstanceIds: [instanceId] }));
    return { state: "pending", started: true };
  }
  return { state, started: false };
}
