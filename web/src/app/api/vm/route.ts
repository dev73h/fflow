import { NextResponse, connection } from "next/server";
import { getVmState } from "@/lib/server/aws";


export async function GET() {
  await connection();
  try {
    return NextResponse.json({ state: await getVmState() });
  } catch (e) {
    return NextResponse.json({ state: "unknown", error: (e as Error).message }, { status: 502 });
  }
}
