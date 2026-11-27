import { NextResponse } from "next/server";
import { banco } from "@/lib/banco";

export async function GET() {
  try {
    await banco().query("SELECT 1");
    return NextResponse.json({status:"ok"},{headers:{"Cache-Control":"no-store"}});
  } catch {
    return NextResponse.json({status:"indisponivel"},{status:503,headers:{"Cache-Control":"no-store"}});
  }
}
